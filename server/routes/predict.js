const express = require("express");
const multer  = require("multer");
const { requireAuth } = require("./auth");

// pdf-parse@2.x uses a class-based API, not the v1 plain-function call:
//   v1: const pdf = require('pdf-parse'); pdf(buffer)
//   v2: const { PDFParse } = require('pdf-parse'); new PDFParse({ data: buffer }).getText()
const { PDFParse } = require("pdf-parse");

async function extractPdfText(buffer) {
  const parser = new PDFParse({ data: buffer });
  const result = await parser.getText();
  return { text: result.text || "", numpages: result.total ?? result.pages?.length ?? 0 };
}

const router = express.Router();

// ── Multer: accept up to 10 PDFs in memory, field name "files" ───────────────
// Must match App.jsx: files.forEach(f => form.append("files", f))
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB per file
  fileFilter: (_, file, cb) => {
    if (file.mimetype === "application/pdf" || file.originalname.endsWith(".pdf")) {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are supported right now."));
    }
  },
});

// ── Lazy-load the Anthropic SDK only if a key is configured ──────────────────
// Lets the rest of the app work (signup/login/PDF extraction) even before
// billing is finished on console.anthropic.com.
let anthropicClient = null;
function getClient() {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  if (!anthropicClient) {
    const Anthropic = require("@anthropic-ai/sdk");
    anthropicClient = new Anthropic.default({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return anthropicClient;
}

function noKeyResponse(res, extra = {}) {
  return res.status(503).json({
    error:
      "ANTHROPIC_API_KEY is not set in .env yet, so AI predictions are unavailable. " +
      "Add a key from console.anthropic.com to enable this feature.",
    ...extra,
  });
}

function parseClaudeJSON(message) {
  const raw = message.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("")
    .replace(/```json|```/g, "")
    .trim();
  return JSON.parse(raw);
}

/* ──────────────────────────────────────────────────────────────────────────
   POST /api/predict/upload   (protected)
   Form-data: files[] (PDF, up to 10), numQuestions, examName, subject
   Matches App.jsx UploadPage's analyse() call exactly.
────────────────────────────────────────────────────────────────────────── */
router.post("/upload", requireAuth, upload.array("files", 10), async (req, res) => {
  try {
    const files        = req.files || [];
    const numQuestions = parseInt(req.body.numQuestions) || 15;
    const examName      = req.body.examName || "General";
    const subject        = req.body.subject || "";

    if (!files.length) {
      return res.status(400).json({ error: "No PDF files were uploaded." });
    }

    const extracted = await Promise.all(
      files.map(async (file) => {
        try {
          const parsed = await extractPdfText(file.buffer);
          return { name: file.originalname, text: parsed.text, pages: parsed.numpages, error: null };
        } catch (e) {
          console.warn(`Could not parse ${file.originalname}:`, e.message);
          return { name: file.originalname, text: "", pages: 0, error: e.message };
        }
      })
    );

    const usable = extracted.filter((r) => r.text.trim().length > 50);

    if (!usable.length) {
      const firstError = extracted.find((r) => r.error)?.error;
      return res.status(422).json({
        error: firstError
          ? `PDF parsing failed: ${firstError}. This usually means a package or setup issue, not a problem with your file.`
          : "Could not extract readable text from the uploaded files. " +
            "Make sure the PDFs aren't scanned images — try copy-pasting a page to check.",
      });
    }

    const client = getClient();
    if (!client) {
      return noKeyResponse(res, {
        meta: {
          filesProcessed: usable.map((r) => r.name),
          totalPages: usable.reduce((s, r) => s + r.pages, 0),
          examName,
          subject,
        },
      });
    }

    const MAX_CHARS_PER_FILE = 6000;
    const combinedText = usable
      .map((r) => `=== FILE: ${r.name} (${r.pages} pages) ===\n${r.text.replace(/\s+/g, " ").trim().slice(0, MAX_CHARS_PER_FILE)}`)
      .join("\n\n");
    const filesSummary = usable.map((r) => `${r.name} (${r.pages} pages)`).join(", ");

    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 2048,
      system: `You are an expert exam analyst specialising in ${examName}${subject ? `, focusing specifically on the ${subject} section` : ""}.
Analyse the question patterns, topic frequencies, and difficulty distribution in the uploaded papers,
then predict the most probable questions for the next exam sitting.

${subject ? `IMPORTANT: every question must belong to ${subject} only — do not mix in other subjects.` : ""}

Return ONLY a valid JSON array — no markdown fences, no preamble.
Exactly ${numQuestions} objects, each with:
  "question"    : string
  "topic"       : string
  "probability" : integer (60-98)
  "difficulty"  : "Easy" | "Medium" | "Hard"
  "type"        : "Theory" | "Numerical" | "MCQ" | "Essay"
  "hint"        : string (≤15 words)`,
      messages: [
        {
          role: "user",
          content:
            `I have uploaded ${usable.length} paper(s): ${filesSummary}.\n\n` +
            `Exam: ${examName}${subject ? `\nSubject: ${subject} (predict ONLY this subject)` : ""}\n\n` +
            `Extracted text:\n\n${combinedText}\n\n` +
            `Generate ${numQuestions} most probable questions based on the patterns above.`,
        },
      ],
    });

    let questions;
    try {
      questions = parseClaudeJSON(message);
      if (!Array.isArray(questions)) throw new Error("Not an array");
    } catch {
      console.error("Claude response parse error (upload route)");
      return res.status(502).json({ error: "AI returned an unexpected format. Please try again." });
    }

    return res.json({
      questions,
      meta: {
        filesProcessed: usable.map((r) => r.name),
        totalPages: usable.reduce((s, r) => s + r.pages, 0),
        examName,
        subject,
      },
    });
  } catch (error) {
    console.error("Upload predict error:", error);
    return res.status(500).json({ error: error.message || "Server error during prediction." });
  }
});

/* ──────────────────────────────────────────────────────────────────────────
   POST /api/predict/ai   (protected)
   Body: { examName, subject, year, difficulty, numQuestions }
   Matches App.jsx AISelectPage's generate() call exactly.
────────────────────────────────────────────────────────────────────────── */
router.post("/ai", requireAuth, async (req, res) => {
  try {
    const {
      examName     = "General",
      subject      = "",
      year         = new Date().getFullYear(),
      difficulty   = "Mixed",
      numQuestions = 15,
    } = req.body;

    if (!examName || !subject) {
      return res.status(400).json({ error: "examName and subject are required." });
    }

    const client = getClient();
    if (!client) return noKeyResponse(res);

    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 2048,
      system: `You are an elite exam strategist with deep knowledge of ${examName} historical question patterns.
Return ONLY a valid JSON array — no markdown fences, no preamble.
Exactly ${numQuestions} objects, each with:
  "question"    : string
  "topic"       : string
  "probability" : integer (60-98)
  "difficulty"  : "Easy" | "Medium" | "Hard"
  "type"        : "Theory" | "Numerical" | "MCQ" | "Essay"
  "hint"        : string (≤15 words)`,
      messages: [
        {
          role: "user",
          content:
            `Generate ${numQuestions} most probable questions for:\n` +
            `Exam: ${examName}\nSubject: ${subject}\nYear: ${year}\nDifficulty filter: ${difficulty}\n\n` +
            `Base predictions on real historical frequency data for ${examName}.`,
        },
      ],
    });

    let questions;
    try {
      questions = parseClaudeJSON(message);
      if (!Array.isArray(questions)) throw new Error("Not an array");
    } catch {
      return res.status(502).json({ error: "AI returned an unexpected format. Please try again." });
    }

    return res.json({ questions, meta: { examName, subject, year, difficulty } });
  } catch (error) {
    console.error("AI predict error:", error);
    return res.status(500).json({ error: error.message || "Server error during prediction." });
  }
});

/* ──────────────────────────────────────────────────────────────────────────
   POST /api/predict/explain   (protected)
   Body: { question, topic, type, examName }
   Matches App.jsx ResultsPage's getExplanation() call exactly.
────────────────────────────────────────────────────────────────────────── */
router.post("/explain", requireAuth, async (req, res) => {
  try {
    const { question, topic, type, examName = "General" } = req.body;
    if (!question) return res.status(400).json({ error: "question is required." });

    const client = getClient();
    if (!client) return noKeyResponse(res);

    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 512,
      system: "You are a brilliant teacher. Explain and give a model answer for the exam question. Keep it under 180 words. Plain text only — no markdown symbols.",
      messages: [{ role: "user", content: `Explain and answer this ${examName} question (${topic}, ${type}): "${question}"` }],
    });

    const explanation = message.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();

    return res.json({ explanation });
  } catch (error) {
    console.error("Explain error:", error);
    return res.status(500).json({ error: "Could not generate explanation." });
  }
});

module.exports = router;