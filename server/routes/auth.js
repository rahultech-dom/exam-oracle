const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const router = express.Router();

const SEVEN_DAYS = 7 * 24 * 60 * 60; // seconds

function signToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, { expiresIn: SEVEN_DAYS });
}

/* SIGNUP  — matches the App.jsx call to POST /api/auth/signup */
router.post("/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email and password are all required." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password: hashedPassword,
    });

    const token = signToken(user._id);

    return res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (error) {
    console.error("Signup error:", error);
    return res.status(500).json({ error: "Server error during signup. Please try again." });
  }
});

/* LOGIN — now issues a JWT, since App.jsx's authFetch needs data.token */
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    // Run bcrypt.compare even when no user is found, so response timing
    // doesn't reveal whether the email exists (basic timing-attack guard).
    const dummyHash = "$2b$12$invaliddummyhashtopreventtimingattacks000000000000000";
    const match = await bcrypt.compare(password, user ? user.password : dummyHash);

    if (!user || !match) {
      return res.status(401).json({ error: "Incorrect email or password." });
    }

    const token = signToken(user._id);

    return res.status(200).json({
      token,
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ error: "Server error during login. Please try again." });
  }
});

/* GET CURRENT USER — protected, used to verify a token is still valid */
router.get("/me", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found." });
    return res.json({ user: { id: user._id, name: user.name, email: user.email } });
  } catch (error) {
    return res.status(500).json({ error: "Server error." });
  }
});

/* AUTH MIDDLEWARE — exported so other route files (e.g. routes/upload.js)
   can protect their endpoints the same way. Usage:
     const { requireAuth } = require("./routes/auth");
     router.post("/something", requireAuth, handler);          */
function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "No token provided." });
  }
  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = payload.sub;
    next();
  } catch (err) {
    return res.status(401).json({
      error: err.name === "TokenExpiredError" ? "Session expired. Please sign in again." : "Invalid token.",
    });
  }
}

module.exports = router;
module.exports.requireAuth = requireAuth;