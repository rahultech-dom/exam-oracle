import { useState, useEffect, useRef, useCallback, memo } from "react";

// ─── CONFIG ───────────────────────────────────────────────────────────────────
const BASE_URL = "http://localhost:5000/api";

// ─── TOKEN (in-memory, never localStorage) ────────────────────────────────────
const _tok = { v: null };
const getToken   = ()  => _tok.v;
const setToken   = (t) => { _tok.v = t; };
const clearToken = ()  => { _tok.v = null; };

async function authFetch(path, opts = {}) {
  const token = getToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...opts,
    headers: {
      ...(opts.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Server error (${res.status})`);
  return data;
}

// ─── INJECT STYLES ONCE (not as a component — avoids re-injection) ────────────
// Called at module load time so it runs exactly once.
(function injectStyles() {
  if (document.getElementById("eo-styles")) return;
  const el = document.createElement("style");
  el.id = "eo-styles";
  el.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;600;700;800&display=swap');

    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    html{scroll-behavior:smooth;-webkit-font-smoothing:antialiased}
    body{background:#F5F4FF;font-family:'Plus Jakarta Sans',sans-serif;color:#0F0E17;overflow-x:hidden}
    ::-webkit-scrollbar{width:5px}
    ::-webkit-scrollbar-track{background:#F5F4FF}
    ::-webkit-scrollbar-thumb{background:#3D2BFF;border-radius:10px}

    @keyframes pageIn  {from{opacity:0;transform:translateX(28px)}to{opacity:1;transform:translateX(0)}}
    @keyframes fadeUp  {from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
    @keyframes scaleIn {from{opacity:0;transform:scale(0.94)}to{opacity:1;transform:scale(1)}}
    @keyframes cardPop {from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
    @keyframes spin    {to{transform:rotate(360deg)}}
    @keyframes shake   {0%,100%{transform:translateX(0)}25%{transform:translateX(-7px)}75%{transform:translateX(7px)}}
    @keyframes popIn   {0%{opacity:0;transform:translateY(-8px) scale(0.96)}100%{opacity:1;transform:translateY(0) scale(1)}}
    @keyframes fadeInUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}

    /* one-shot fill for word counter — no infinite loops */
    @keyframes countUp {from{opacity:0}to{opacity:1}}

    .page-enter{animation:pageIn .38s cubic-bezier(.22,1,.36,1) both}
    .fade-up   {animation:fadeUp .42s cubic-bezier(.22,1,.36,1) both}
    .card-pop  {animation:cardPop .36s cubic-bezier(.22,1,.36,1) both}

    input,select,textarea{font-family:'Plus Jakarta Sans',sans-serif;outline:none}
    button{cursor:pointer;font-family:'Plus Jakarta Sans',sans-serif}

    .btn-p{background:#3D2BFF;color:#fff;border:none;border-radius:50px;padding:13px 30px;font-size:15px;font-weight:700;transition:background .2s,transform .18s,box-shadow .18s}
    .btn-p:hover:not(:disabled){background:#2A1CE8;transform:translateY(-2px);box-shadow:0 8px 22px rgba(61,43,255,.32)}
    .btn-p:active:not(:disabled){transform:translateY(0)}
    .btn-p:disabled{opacity:.48;cursor:not-allowed}

    .btn-lime{background:#C8FF00;color:#0F0E17;border:none;border-radius:50px;padding:13px 30px;font-size:15px;font-weight:800;transition:background .2s,transform .18s,box-shadow .18s}
    .btn-lime:hover:not(:disabled){background:#b8ef00;transform:translateY(-2px);box-shadow:0 8px 22px rgba(200,255,0,.38)}
    .btn-lime:disabled{opacity:.4;cursor:not-allowed}

    .btn-out{background:transparent;color:#3D2BFF;border:2px solid #3D2BFF;border-radius:50px;padding:11px 26px;font-size:15px;font-weight:700;transition:background .2s,color .2s,transform .18s}
    .btn-out:hover{background:#3D2BFF;color:#fff;transform:translateY(-2px)}

    .btn-ghost{background:transparent;color:#6B6880;border:none;font-size:14px;font-weight:500;padding:8px 14px;border-radius:8px;transition:background .16s,color .16s}
    .btn-ghost:hover{background:rgba(61,43,255,.07);color:#3D2BFF}

    .field{width:100%;padding:13px 17px;background:#fff;border:2px solid #E8E6FF;border-radius:13px;font-size:15px;color:#0F0E17;transition:border-color .18s,box-shadow .18s}
    .field:focus{border-color:#3D2BFF;box-shadow:0 0 0 4px rgba(61,43,255,.1)}
    .field::placeholder{color:#A5A3B8}
    .field.err{border-color:#FF3B30;box-shadow:0 0 0 4px rgba(255,59,48,.1)}

    .card{background:#fff;border-radius:22px;border:1px solid rgba(61,43,255,.08);transition:transform .24s cubic-bezier(.22,1,.36,1),box-shadow .24s,border-color .24s}
    .card-hover:hover{transform:translateY(-3px);box-shadow:0 14px 44px rgba(61,43,255,.11);border-color:rgba(61,43,255,.18)}

    .exam-card{border-radius:18px;border:2px solid transparent;cursor:pointer;transition:all .22s cubic-bezier(.22,1,.36,1);animation:cardPop .35s ease both}
    .exam-card:hover{transform:translateY(-4px) scale(1.015);box-shadow:0 18px 44px rgba(0,0,0,.1)}

    /* popup toast */
    .toast{position:fixed;top:24px;left:50%;transform:translateX(-50%);z-index:9999;
      background:#fff;border:1.5px solid #FFD0D0;border-radius:14px;
      padding:14px 20px;display:flex;align-items:flex-start;gap:10px;
      box-shadow:0 8px 32px rgba(0,0,0,.12);min-width:280px;max-width:440px;
      animation:popIn .28s cubic-bezier(.22,1,.36,1) both}
    .toast.success{border-color:#A7F3D0}
    .toast-icon{font-size:18px;line-height:1;flex-shrink:0;margin-top:1px}
    .toast-msg{font-size:14px;font-weight:600;color:#0F0E17;line-height:1.5}
    .toast-close{margin-left:auto;background:none;border:none;color:#A5A3B8;font-size:18px;line-height:1;padding:0 0 0 10px;cursor:pointer}

    @media(max-width:768px){
      .hero-grid{grid-template-columns:1fr!important}
      .hero-vis{display:none!important}
      .mode-grid{grid-template-columns:1fr!important}
    }
    @media(prefers-reduced-motion:reduce){
      *,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}
    }
  `;
  document.head.appendChild(el);
})();

// ─── TOAST SYSTEM ─────────────────────────────────────────────────────────────
// Renders a popup at top-center; auto-dismisses after 4 s.
function Toast({ msg, type = "error", onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 4000);
    return () => clearTimeout(t);
  }, [onClose]);
  return (
    <div className={`toast${type === "success" ? " success" : ""}`}>
      <span className="toast-icon">{type === "success" ? "✅" : "⚠️"}</span>
      <span className="toast-msg">{msg}</span>
      <button className="toast-close" onClick={onClose}>×</button>
    </div>
  );
}

function useToast() {
  const [toast, setToast] = useState(null);
  const show = useCallback((msg, type = "error") => setToast({ msg, type, key: Date.now() }), []);
  const hide = useCallback(() => setToast(null), []);
  const node = toast ? <Toast key={toast.key} msg={toast.msg} type={toast.type} onClose={hide} /> : null;
  return [node, show];
}

// ─── APP SHELL ─────────────────────────────────────────────────────────────────
export default function ExamOracle() {
  const [page,         setPage]         = useState("landing");
  const [authMode,     setAuthMode]     = useState("login");
  const [user,         setUser]         = useState(null);
  const [selectedExam, setSelectedExam] = useState(null);
  const [results,      setResults]      = useState(null);
  const [resultsMeta,  setResultsMeta]  = useState(null);

  const go = useCallback((p) => setPage(p), []);

  const handleAuth      = useCallback((u) => { setUser(u); go("exam-select"); }, [go]);
  const handleExamSel   = useCallback((e) => { setSelectedExam(e); go("mode-select"); }, [go]);
  const handleResults   = useCallback((qs, meta) => { setResults(qs); setResultsMeta(meta); go("results"); }, [go]);
  const handleLogout    = useCallback(() => { clearToken(); setUser(null); setSelectedExam(null); setResults(null); go("landing"); }, [go]);

  // ── RENDER ONLY THE ACTIVE PAGE (lazy switch) ──────────────────────────────
  const renderPage = () => {
    switch (page) {
      case "landing":     return <LandingPage     onGetStarted={() => { setAuthMode("signup"); go("auth"); }} onLogin={() => { setAuthMode("login"); go("auth"); }} />;
      case "auth":        return <AuthPage         mode={authMode} setMode={setAuthMode} onAuth={handleAuth} />;
      case "exam-select": return <ExamSelectPage   user={user} onSelect={handleExamSel} onLogout={handleLogout} />;
      case "mode-select": return <ModeSelectPage   exam={selectedExam} onUpload={() => go("upload")} onAI={() => go("ai-select")} onBack={() => go("exam-select")} />;
      case "upload":      return <UploadPage       exam={selectedExam} onResults={handleResults} onBack={() => go("mode-select")} />;
      case "ai-select":   return <AISelectPage     exam={selectedExam} onResults={handleResults} onBack={() => go("mode-select")} />;
      case "results":     return <ResultsPage      results={results} meta={resultsMeta} exam={selectedExam} onBack={() => go("mode-select")} onLogout={handleLogout} />;
      default:            return <LandingPage      onGetStarted={() => { setAuthMode("signup"); go("auth"); }} onLogin={() => { setAuthMode("login"); go("auth"); }} />;
    }
  };

  return (
    <div key={page} className="page-enter" style={{ minHeight: "100vh" }}>
      {renderPage()}
    </div>
  );
}

// ─── LANDING ───────────────────────────────────────────────────────────────────
const WORD_LIST = ["JEE", "NEET", "UPSC", "SAT", "IELTS", "CS Exams"];
const STATS = [
  { end: 94,  suffix: "%",  label: "Prediction Accuracy", color: "#3D2BFF" },
  { end: 10,  suffix: "K+", label: "Top-Notch Papers",    color: "#FF7043" },
  { end: 600, suffix: "+",  label: "World-Class Mentors", color: "#00BFA5" },
  { end: 2,   suffix: "M+", label: "Questions Analysed",  color: "#3D2BFF" },
];

function useCounter(end, duration, delay = 0) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let raf;
    const timer = setTimeout(() => {
      let start = null;
      const step = (ts) => {
        if (!start) start = ts;
        const p = Math.min((ts - start) / duration, 1);
        setVal(Math.floor(p * end));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, delay);
    return () => { clearTimeout(timer); cancelAnimationFrame(raf); };
  }, []); // intentionally empty — runs once
  return val;
}

function StatCounter({ end, suffix, label, color }) {
  const val = useCounter(end, end > 100 ? 1400 : 1000, 500);
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: "clamp(2rem,4vw,2.8rem)", fontWeight: 800, color, letterSpacing: "-.03em" }}>
        {val}{suffix}
      </div>
      <div style={{ fontSize: 14, color: "#6B6880", marginTop: 4, fontWeight: 500 }}>{label}</div>
    </div>
  );
}

function LandingPage({ onGetStarted, onLogin }) {
  const [wIdx, setWIdx] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setWIdx(i => (i + 1) % WORD_LIST.length), 2200);
    return () => clearInterval(t);
  }, []);

  return (
    <div style={{ minHeight: "100vh", background: "#F5F4FF" }}>
      {/* NAV */}
      <nav style={{ display:"flex",alignItems:"center",justifyContent:"space-between",padding:"0 clamp(24px,5vw,80px)",height:70,background:"#fff",borderBottom:"1px solid #EEECFF",position:"sticky",top:0,zIndex:100 }}>
        <Logo />
        <div style={{ display:"flex",gap:8 }}>
          <button className="btn-ghost" onClick={onLogin}>Sign In</button>
          <button className="btn-p" style={{ padding:"10px 22px",fontSize:14 }} onClick={onGetStarted}>Get Started Free</button>
        </div>
      </nav>

      {/* HERO */}
      <div className="hero-grid" style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:"clamp(32px,4vw,64px)",alignItems:"center",padding:"clamp(48px,8vh,88px) clamp(24px,5vw,80px)",maxWidth:1200,margin:"0 auto" }}>
        <div>
          <div style={{ display:"inline-flex",alignItems:"center",gap:8,background:"#EDE9FF",color:"#3D2BFF",borderRadius:50,padding:"6px 16px",fontSize:13,fontWeight:600,marginBottom:26,animation:"fadeUp .4s ease both" }}>
            <span style={{ width:7,height:7,borderRadius:"50%",background:"#3D2BFF",display:"inline-block" }} />
            #1 Exam Prediction Platform
          </div>
          <h1 style={{ fontSize:"clamp(2.4rem,5.5vw,3.8rem)",fontWeight:800,lineHeight:1.1,letterSpacing:"-.03em",marginBottom:18,fontFamily:"'Space Grotesk',sans-serif",animation:"fadeUp .48s ease .05s both" }}>
            Crack{" "}
            <span key={wIdx} style={{ display:"inline-block",minWidth:160,background:"#3D2BFF",color:"#C8FF00",borderRadius:10,padding:"3px 16px",fontStyle:"italic",animation:"scaleIn .3s ease both" }}>
              {WORD_LIST[wIdx]}
            </span>
            <br />with AI-Predicted<br />Questions
          </h1>
          <p style={{ fontSize:"clamp(.95rem,1.8vw,1.1rem)",color:"#6B6880",lineHeight:1.75,maxWidth:480,marginBottom:36,animation:"fadeUp .48s ease .1s both" }}>
            Upload past papers or let our AI pick for you. Get a ranked list of the most probable questions — study what actually shows up.
          </p>
          <div style={{ display:"flex",gap:12,flexWrap:"wrap",animation:"fadeUp .48s ease .14s both" }}>
            <button className="btn-lime" style={{ fontSize:16,padding:"15px 34px" }} onClick={onGetStarted}>Start Predicting →</button>
            <button className="btn-out" onClick={onLogin}>Sign In</button>
          </div>
          <div style={{ display:"flex",alignItems:"center",gap:12,marginTop:32,animation:"fadeUp .48s ease .18s both" }}>
            <div style={{ display:"flex" }}>
              {["#FF7043","#3D2BFF","#00BFA5","#FF6B9D"].map((c,i) => (
                <div key={i} style={{ width:34,height:34,borderRadius:"50%",background:c,border:"3px solid #F5F4FF",marginLeft:i?-9:0,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:12,fontWeight:700 }}>
                  {["R","A","S","M"][i]}
                </div>
              ))}
            </div>
            <div>
              <div style={{ fontSize:14,fontWeight:700 }}>12,000+ students</div>
              <div style={{ fontSize:12,color:"#6B6880" }}>joined this month</div>
            </div>
          </div>
        </div>

        {/* Right card — static, no infinite animation */}
        <div className="hero-vis" style={{ position:"relative" }}>
          <div style={{ background:"#3D2BFF",borderRadius:24,padding:"36px 32px",color:"#fff",position:"relative",overflow:"hidden",animation:"fadeUp .5s ease .18s both" }}>
            {/* Static decorative blob — NO animation to avoid GPU thrash */}
            <div style={{ position:"absolute",width:180,height:180,borderRadius:"50%",background:"rgba(200,255,0,.1)",top:-50,right:-50,pointerEvents:"none" }} />
            <div style={{ fontSize:12,fontWeight:600,opacity:.7,marginBottom:6,letterSpacing:".05em" }}>PREDICTED FOR YOU</div>
            <div style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:"clamp(1.3rem,2.5vw,1.8rem)",fontWeight:700,marginBottom:22 }}>Most Probable<br />Questions — Ready</div>
            {[{topic:"Thermodynamics",prob:94,c:"#C8FF00"},{topic:"Organic Chemistry",prob:87,c:"#A78BFF"},{topic:"Modern Physics",prob:82,c:"#FF7043"}].map((q,i) => (
              <div key={i} style={{ background:"rgba(255,255,255,.1)",borderRadius:10,padding:"11px 14px",marginBottom:9,display:"flex",alignItems:"center",justifyContent:"space-between",animation:`fadeUp .38s ease ${.28+i*.09}s both` }}>
                <span style={{ fontSize:14,fontWeight:600 }}>{q.topic}</span>
                <span style={{ background:q.c,color:"#0F0E17",borderRadius:50,padding:"3px 11px",fontSize:13,fontWeight:800 }}>{q.prob}%</span>
              </div>
            ))}
          </div>
          <div className="card" style={{ position:"absolute",top:-16,right:-16,padding:"13px 17px",minWidth:130,animation:"fadeUp .5s ease .3s both" }}>
            <div style={{ fontSize:20 }}>🏆</div>
            <div style={{ fontSize:13,fontWeight:700,marginTop:4 }}>All Exams</div>
            <div style={{ fontSize:11,color:"#6B6880" }}>Covered</div>
          </div>
          <div className="card" style={{ position:"absolute",bottom:-18,left:-18,padding:"12px 18px",display:"flex",alignItems:"center",gap:9,animation:"fadeUp .5s ease .34s both" }}>
            <div style={{ width:38,height:38,borderRadius:10,background:"#C8FF00",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18 }}>⚡</div>
            <div>
              <div style={{ fontSize:17,fontWeight:800 }}>20%</div>
              <div style={{ fontSize:11,color:"#6B6880" }}>less study time</div>
            </div>
          </div>
        </div>
      </div>

      {/* STATS — each counter animates independently, no shared setState loop */}
      <div style={{ background:"#fff",borderRadius:24,margin:"0 clamp(24px,5vw,80px) 72px",padding:"36px clamp(24px,4vw,56px)",display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:28,border:"1px solid #EEECFF" }}>
        {STATS.map(s => <StatCounter key={s.label} {...s} />)}
      </div>

      {/* HOW IT WORKS */}
      <div style={{ padding:"0 clamp(24px,5vw,80px) 88px",maxWidth:1100,margin:"0 auto" }}>
        <div style={{ textAlign:"center",marginBottom:48 }}>
          <div style={{ fontSize:12,fontWeight:700,color:"#3D2BFF",letterSpacing:".1em",textTransform:"uppercase",marginBottom:10 }}>Simple Process</div>
          <h2 style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:"clamp(1.7rem,3.5vw,2.6rem)",fontWeight:800,letterSpacing:"-.02em" }}>From zero to exam-ready in 4 steps</h2>
        </div>
        <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))",gap:18 }}>
          {[
            {s:"01",icon:"🔐",title:"Create an account",      desc:"Sign up free and set up your profile in under a minute."},
            {s:"02",icon:"🎯",title:"Pick your exam",         desc:"Choose from JEE, NEET, UPSC, SAT, IELTS, and more."},
            {s:"03",icon:"📤",title:"Upload or let AI pick",  desc:"Drop past papers or let our AI pull from its knowledge base."},
            {s:"04",icon:"✅",title:"Study smart",            desc:"Get ranked probable questions with AI explanations on demand."},
          ].map((s,i) => (
            <div key={i} className="card card-hover" style={{ padding:"26px 22px",animation:`cardPop .38s ease ${i*.07}s both` }}>
              <div style={{ width:46,height:46,borderRadius:13,fontSize:22,background:i%2===0?"#EDE9FF":"#F0FFF0",display:"flex",alignItems:"center",justifyContent:"center",marginBottom:14 }}>{s.icon}</div>
              <div style={{ fontSize:11,fontWeight:700,color:"#3D2BFF",letterSpacing:".08em",marginBottom:7 }}>STEP {s.s}</div>
              <h3 style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:16,fontWeight:700,marginBottom:7 }}>{s.title}</h3>
              <p style={{ fontSize:13,color:"#6B6880",lineHeight:1.65 }}>{s.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <div style={{ background:"#3D2BFF",padding:"44px clamp(24px,5vw,80px)",textAlign:"center",color:"#fff" }}>
        <Logo light />
        <p style={{ marginTop:14,fontSize:13,opacity:.55 }}>© {new Date().getFullYear()} ExamOracle · AI-powered exam intelligence</p>
      </div>
    </div>
  );
}

// ─── AUTH PAGE ─────────────────────────────────────────────────────────────────
function AuthPage({ mode, setMode, onAuth }) {
  const [name,    setName]    = useState("");
  const [email,   setEmail]   = useState("");
  const [pass,    setPass]    = useState("");
  const [loading, setLoading] = useState(false);
  const [toastNode, showToast] = useToast();
  const [shake,   setShake]   = useState(false);

  // Clear fields when switching tabs
  useEffect(() => { setName(""); setEmail(""); setPass(""); }, [mode]);

  const triggerShake = useCallback(() => {
    setShake(true);
    setTimeout(() => setShake(false), 450);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();

    // ── Client-side validation first ──────────────────────────────
    if (!email.trim()) {
      showToast("Please enter your email address.");
      triggerShake();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      showToast("That doesn't look like a valid email address.");
      triggerShake();
      return;
    }
    if (!pass) {
      showToast("Please enter your password.");
      triggerShake();
      return;
    }
    if (mode === "signup" && !name.trim()) {
      showToast("Please enter your full name.");
      triggerShake();
      return;
    }
    if (mode === "signup" && pass.length < 6) {
      showToast("Password must be at least 6 characters.");
      triggerShake();
      return;
    }

    setLoading(true);
    try {
      const endpoint = mode === "signup" ? "/auth/signup" : "/auth/login";
      const body = mode === "signup"
        ? { name: name.trim(), email: email.trim(), password: pass }
        : { email: email.trim(), password: pass };

      const data = await authFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      setToken(data.token);
      onAuth(data.user);
    } catch (err) {
      // Show the server's exact error as a popup toast
      showToast(err.message || "Something went wrong. Please try again.");
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight:"100vh",background:"linear-gradient(135deg,#F5F4FF 0%,#EDE9FF 100%)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"40px 20px" }}>
      {toastNode}
      <div style={{ marginBottom:32 }}><Logo /></div>

      <div style={{ width:"100%",maxWidth:430,background:"#fff",borderRadius:26,padding:"38px 34px",boxShadow:"0 20px 70px rgba(61,43,255,.1)",animation:"scaleIn .38s cubic-bezier(.22,1,.36,1) both",transform:shake?"translateX(0)":"none",animationName:shake?"shake":undefined }}>

        {/* Mode toggle */}
        <div style={{ display:"flex",background:"#F5F4FF",borderRadius:12,padding:3,marginBottom:28 }}>
          {["login","signup"].map(m => (
            <button key={m} onClick={() => setMode(m)} style={{ flex:1,padding:"10px",border:"none",borderRadius:9,fontWeight:700,fontSize:14,transition:"all .18s ease",background:mode===m?"#fff":"transparent",color:mode===m?"#3D2BFF":"#6B6880",boxShadow:mode===m?"0 2px 10px rgba(0,0,0,.07)":"none" }}>
              {m === "login" ? "Sign In" : "Sign Up"}
            </button>
          ))}
        </div>

        <h2 style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:24,fontWeight:700,marginBottom:6,letterSpacing:"-.02em" }}>
          {mode === "login" ? "Welcome back 👋" : "Join ExamOracle 🚀"}
        </h2>
        <p style={{ fontSize:14,color:"#6B6880",marginBottom:26 }}>
          {mode === "login" ? "Sign in with your registered email and password." : "Create a free account — takes less than a minute."}
        </p>

        <form onSubmit={handleSubmit} noValidate>
          {mode === "signup" && (
            <div style={{ marginBottom:14 }}>
              <label style={{ fontSize:13,fontWeight:600,display:"block",marginBottom:5 }}>Full Name</label>
              <input className="field" placeholder="Your name" value={name} onChange={e => setName(e.target.value)} autoComplete="name" disabled={loading} />
            </div>
          )}
          <div style={{ marginBottom:14 }}>
            <label style={{ fontSize:13,fontWeight:600,display:"block",marginBottom:5 }}>Email</label>
            <input className="field" type="email" placeholder="you@email.com" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" disabled={loading} />
          </div>
          <div style={{ marginBottom:24 }}>
            <label style={{ fontSize:13,fontWeight:600,display:"block",marginBottom:5 }}>Password</label>
            <input className="field" type="password" placeholder={mode==="signup"?"Min. 6 characters":"Your password"} value={pass} onChange={e => setPass(e.target.value)} autoComplete={mode==="login"?"current-password":"new-password"} disabled={loading} />
          </div>

          <button type="submit" className="btn-p" style={{ width:"100%",padding:"15px",fontSize:16 }} disabled={loading}>
            {loading ? <InlineSpinner /> : mode === "login" ? "Sign In →" : "Create Account →"}
          </button>
        </form>

        <div style={{ textAlign:"center",marginTop:16 }}>
          <span style={{ fontSize:13,color:"#6B6880" }}>{mode==="login"?"No account? ":"Already have one? "}</span>
          <button className="btn-ghost" style={{ fontSize:13,padding:"4px 8px" }} onClick={() => setMode(mode==="login"?"signup":"login")}>
            {mode==="login"?"Sign up free":"Sign in"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── EXAM SELECT ───────────────────────────────────────────────────────────────
const EXAMS = [
  { id:"jee-neet",   name:"JEE / NEET",       emoji:"⚗️",  color:"#FF6B6B", bg:"#FFF0F0", desc:"Engineering & Medical entrance (India)",   tag:"India"  },
  { id:"upsc-ssc",   name:"UPSC / SSC",        emoji:"🏛️",  color:"#3D2BFF", bg:"#EDE9FF", desc:"Civil services & Government jobs (India)", tag:"India"  },
  { id:"sat-act",    name:"SAT / ACT",          emoji:"🇺🇸",  color:"#FF9500", bg:"#FFF5E6", desc:"US college admissions standardised tests", tag:"USA"    },
  { id:"ielts",      name:"IELTS / TOEFL",      emoji:"🌐",  color:"#00BFA5", bg:"#E6FAF7", desc:"English proficiency — study abroad",       tag:"Global" },
  { id:"university", name:"University Finals",  emoji:"🎓",  color:"#8B5CF6", bg:"#F3EEFF", desc:"End-semester for any stream",              tag:"Generic"},
  { id:"cs-coding",  name:"Competitive CS",     emoji:"💻",  color:"#3D2BFF", bg:"#F5F4FF", desc:"DSA, System Design, tech interviews",      tag:"Tech"   },
];

function ExamSelectPage({ user, onSelect, onLogout }) {
  const [selected, setSelected] = useState(null);
  const [toastNode, showToast]  = useToast();

  const confirm = () => {
    if (!selected) { showToast("Please select an exam first."); return; }
    onSelect(EXAMS.find(e => e.id === selected));
  };

  return (
    <div style={{ minHeight:"100vh",background:"#F5F4FF" }}>
      {toastNode}
      <div style={{ background:"#fff",borderBottom:"1px solid #EEECFF",padding:"0 clamp(24px,5vw,60px)",height:66,display:"flex",alignItems:"center",justifyContent:"space-between",position:"sticky",top:0,zIndex:100 }}>
        <Logo />
        <div style={{ display:"flex",alignItems:"center",gap:10 }}>
          <div style={{ width:34,height:34,borderRadius:"50%",background:"#3D2BFF",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:14 }}>
            {user?.name?.[0]?.toUpperCase() || "S"}
          </div>
          <span style={{ fontSize:14,fontWeight:600 }}>{user?.name}</span>
          <button className="btn-ghost" style={{ fontSize:13 }} onClick={onLogout}>Sign out</button>
        </div>
      </div>

      <div style={{ maxWidth:880,margin:"0 auto",padding:"52px clamp(20px,4vw,40px)" }}>
        <div style={{ textAlign:"center",marginBottom:44,animation:"fadeUp .4s ease both" }}>
          <div style={{ fontSize:12,fontWeight:700,color:"#3D2BFF",letterSpacing:".1em",textTransform:"uppercase",marginBottom:10 }}>Step 1 of 3</div>
          <h1 style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:"clamp(1.7rem,4vw,2.6rem)",fontWeight:800,letterSpacing:"-.03em",marginBottom:10 }}>Which exam are you preparing for?</h1>
          <p style={{ color:"#6B6880",fontSize:16 }}>Pick one to get started. You can always switch later.</p>
        </div>

        <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(250px,1fr))",gap:14,marginBottom:36 }}>
          {EXAMS.map((exam, i) => (
            <div key={exam.id} className="exam-card"
              style={{ background:selected===exam.id?exam.bg:"#fff",padding:"22px 20px",animationDelay:`${i*.05}s`,border:`2px solid ${selected===exam.id?exam.color:"transparent"}`,boxShadow:selected===exam.id?`0 0 0 4px ${exam.color}20,0 14px 40px ${exam.color}1A`:"0 2px 14px rgba(0,0,0,.05)" }}
              onClick={() => setSelected(exam.id)}>
              <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:12 }}>
                <div style={{ width:48,height:48,borderRadius:14,fontSize:24,background:exam.bg,display:"flex",alignItems:"center",justifyContent:"center" }}>{exam.emoji}</div>
                <span style={{ fontSize:11,fontWeight:700,background:exam.bg,color:exam.color,padding:"3px 9px",borderRadius:50,letterSpacing:".06em" }}>{exam.tag}</span>
              </div>
              <h3 style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:16,fontWeight:700,marginBottom:5 }}>{exam.name}</h3>
              <p style={{ fontSize:13,color:"#6B6880",lineHeight:1.6 }}>{exam.desc}</p>
              {selected === exam.id && (
                <div style={{ marginTop:12,display:"flex",alignItems:"center",gap:5,color:exam.color,fontSize:13,fontWeight:700,animation:"scaleIn .25s ease both" }}>
                  ✓ Selected
                </div>
              )}
            </div>
          ))}
        </div>

        <div style={{ display:"flex",justifyContent:"center" }}>
          <button className="btn-lime" style={{ fontSize:16,padding:"15px 48px" }} onClick={confirm}>Continue →</button>
        </div>
      </div>
    </div>
  );
}

// ─── MODE SELECT ───────────────────────────────────────────────────────────────
function ModeSelectPage({ exam, onUpload, onAI, onBack }) {
  return (
    <div style={{ minHeight:"100vh",background:"#F5F4FF",display:"flex",flexDirection:"column" }}>
      <TopBar onBack={onBack} step="2" />
      <div style={{ flex:1,display:"flex",alignItems:"center",justifyContent:"center",padding:"36px 20px" }}>
        <div style={{ maxWidth:780,width:"100%" }}>
          <div style={{ textAlign:"center",marginBottom:48,animation:"fadeUp .38s ease both" }}>
            <ExamBadge exam={exam} />
            <h1 style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:"clamp(1.7rem,4vw,2.6rem)",fontWeight:800,letterSpacing:"-.03em",marginBottom:10,marginTop:18 }}>How do you want your questions?</h1>
            <p style={{ color:"#6B6880",fontSize:16 }}>Two ways to get your predicted questions.</p>
          </div>
          <div className="mode-grid" style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:20 }}>
            <ModeCard icon="📄" iconBg="#EDE9FF" title="Upload Your Papers" desc="Drop past exam PDFs. Our AI reads them, finds recurring patterns, and predicts what's most likely to appear next." highlights={["Personalised to your papers","Real pattern detection","Higher accuracy"]} cta="Upload Papers" ctaColor="#3D2BFF" onClick={onUpload} delay={0} />
            <ModeCard icon="⚡" iconBg="#FFFBE6" title="AI Picks For You" desc="No papers? Pick your subject and year — our AI draws from historical exam knowledge to build your list." highlights={["No uploads needed","Instant results","Covers all subjects"]} cta="Let AI Decide" ctaColor="#FF9500" onClick={onAI} delay={0.06} />
          </div>
        </div>
      </div>
    </div>
  );
}

function ModeCard({ icon, iconBg, title, desc, highlights, cta, ctaColor, onClick, delay }) {
  const [hov, setHov] = useState(false);
  return (
    <div className="card" style={{ padding:"28px 24px",cursor:"pointer",border:`2px solid ${hov?ctaColor:"rgba(61,43,255,.08)"}`,boxShadow:hov?`0 18px 56px ${ctaColor}1E`:"0 4px 18px rgba(0,0,0,.04)",transform:hov?"translateY(-4px)":"none",transition:"all .22s cubic-bezier(.22,1,.36,1)",animation:`cardPop .4s ease ${delay}s both` }}
      onClick={onClick} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}>
      <div style={{ width:56,height:56,borderRadius:16,fontSize:26,background:iconBg,display:"flex",alignItems:"center",justifyContent:"center",marginBottom:20 }}>{icon}</div>
      <h2 style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:20,fontWeight:800,marginBottom:10 }}>{title}</h2>
      <p style={{ fontSize:14,color:"#6B6880",lineHeight:1.7,marginBottom:18 }}>{desc}</p>
      <ul style={{ listStyle:"none",marginBottom:24 }}>
        {highlights.map(h => (
          <li key={h} style={{ display:"flex",alignItems:"center",gap:7,fontSize:13,fontWeight:600,color:"#0F0E17",marginBottom:7 }}>
            <span style={{ color:ctaColor }}>✓</span> {h}
          </li>
        ))}
      </ul>
      <button style={{ width:"100%",padding:"12px",border:"none",borderRadius:10,background:ctaColor,color:ctaColor==="#FF9500"?"#0F0E17":"#fff",fontWeight:800,fontSize:14,transition:"filter .18s",filter:hov?"brightness(1.08)":"none" }}>
        {cta} →
      </button>
    </div>
  );
}

// ─── UPLOAD PAGE ───────────────────────────────────────────────────────────────
function UploadPage({ exam, onResults, onBack }) {
  const [files,    setFiles]    = useState([]);
  const [drag,     setDrag]     = useState(false);
  const [subject,  setSubject]  = useState("");
  const [numQ,     setNumQ]     = useState(15);
  const [loading,  setLoading]  = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage,    setStage]    = useState("");
  const [toastNode, showToast]  = useToast();
  const fileRef  = useRef(null);
  const timerRef = useRef(null);

  const subjects = SUBJECTS[exam.id] || SUBJECTS["university"];

  const STAGES = ["Uploading papers…","Extracting text from PDFs…","Analysing question patterns…","Ranking by probability…","Almost done…"];

  // Cleanup timer on unmount
  useEffect(() => () => clearInterval(timerRef.current), []);

  const addFiles = (list) => {
    const valid = Array.from(list).filter(f => f.type === "application/pdf" || f.name.endsWith(".pdf"));
    const invalid = list.length - valid.length;
    if (invalid > 0) showToast(`${invalid} file(s) skipped — only PDF files are supported.`);
    if (valid.length) setFiles(p => [...p, ...valid].slice(0, 10));
  };

  const handleDrop = (e) => {
    e.preventDefault(); setDrag(false);
    addFiles(e.dataTransfer.files);
  };

  const analyse = async () => {
    if (!files.length) { showToast("Please upload at least one PDF file first."); return; }
    if (!subject) { showToast("Please select which subject these papers are for."); return; }
    setLoading(true); setProgress(0);

    let tick = 0;
    timerRef.current = setInterval(() => {
      tick = Math.min(tick + 7, 84);
      setProgress(tick);
      setStage(STAGES[Math.floor((tick / 84) * (STAGES.length - 1))]);
    }, 380);

    try {
      const form = new FormData();
      files.forEach(f => form.append("files", f));
      form.append("numQuestions", String(numQ));
      form.append("examName", exam.name);
      form.append("subject", subject);

      const data = await authFetch("/predict/upload", { method: "POST", body: form });

      clearInterval(timerRef.current);
      setProgress(100);
      setStage("Done!");
      setTimeout(() => onResults(data.questions, { mode:"upload", ...data.meta }), 420);
    } catch (err) {
      clearInterval(timerRef.current);
      setLoading(false); setProgress(0);
      showToast(err.message || "Upload failed — please try again.");
    }
  };

  if (loading) return <LoadingScreen progress={progress} stage={stage} exam={exam} />;

  return (
    <div style={{ minHeight:"100vh",background:"#F5F4FF" }}>
      {toastNode}
      <TopBar onBack={onBack} step="3" />
      <div style={{ maxWidth:640,margin:"0 auto",padding:"44px clamp(20px,4vw,40px)" }}>
        <div style={{ animation:"fadeUp .38s ease both",marginBottom:36,textAlign:"center" }}>
          <ExamBadge exam={exam} />
          <h1 style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:"clamp(1.5rem,3.5vw,2.2rem)",fontWeight:800,letterSpacing:"-.03em",marginTop:16,marginBottom:8 }}>Upload your question papers</h1>
          <p style={{ color:"#6B6880",fontSize:14 }}>PDF only · Up to 10 files · More papers = better predictions</p>
        </div>

        {/* Drop zone */}
        <div onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={handleDrop} onClick={()=>fileRef.current?.click()}
          style={{ border:`2px dashed ${drag?"#3D2BFF":"#CCCAF5"}`,borderRadius:18,padding:"50px 28px",textAlign:"center",cursor:"pointer",background:drag?"rgba(61,43,255,.04)":"#fff",transition:"all .18s ease",marginBottom:18,boxShadow:drag?"0 0 0 4px rgba(61,43,255,.1)":"none" }}>
          <input ref={fileRef} type="file" accept=".pdf,application/pdf" multiple style={{ display:"none" }} onChange={e=>{ addFiles(e.target.files); e.target.value=""; }} />
          <div style={{ fontSize:44,marginBottom:10 }}>{drag?"🎯":"📁"}</div>
          <div style={{ fontWeight:700,fontSize:16,color:drag?"#3D2BFF":"#0F0E17",marginBottom:5 }}>{drag?"Drop here!":"Drag & drop your PDFs"}</div>
          <div style={{ fontSize:13,color:"#6B6880" }}>or <span style={{ color:"#3D2BFF",fontWeight:600 }}>browse files</span></div>
        </div>

        {/* File list */}
        {files.length > 0 && (
          <div style={{ display:"flex",flexDirection:"column",gap:8,marginBottom:18 }}>
            {files.map((f,i) => (
              <div key={i} style={{ background:"#fff",borderRadius:11,padding:"11px 15px",display:"flex",justifyContent:"space-between",alignItems:"center",border:"1px solid #EEECFF",animation:"fadeInUp .28s ease both" }}>
                <div style={{ display:"flex",gap:9,alignItems:"center" }}>
                  <span style={{ fontSize:18 }}>📄</span>
                  <div>
                    <div style={{ fontSize:14,fontWeight:600 }}>{f.name}</div>
                    <div style={{ fontSize:11,color:"#6B6880" }}>{(f.size/1024).toFixed(0)} KB · PDF</div>
                  </div>
                </div>
                <button onClick={()=>setFiles(p=>p.filter((_,j)=>j!==i))} style={{ background:"#FFF0F0",border:"none",borderRadius:7,width:28,height:28,fontSize:14,color:"#D00",cursor:"pointer" }}>✕</button>
              </div>
            ))}
          </div>
        )}

        {/* Subject — keeps Physics/Chemistry/UPSC sections separate */}
        <div style={{ background:"#fff",borderRadius:18,padding:"20px",border:"1px solid #EEECFF",marginBottom:18 }}>
          <label style={{ fontSize:13,fontWeight:700,display:"block",marginBottom:9 }}>Which subject are these papers for? *</label>
          <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(140px,1fr))",gap:8 }}>
            {subjects.map(s => (
              <button key={s} onClick={()=>setSubject(s)} style={{ padding:"9px 12px",borderRadius:9,border:`2px solid ${subject===s?"#3D2BFF":"#EEECFF"}`,background:subject===s?"#EDE9FF":"#F5F4FF",color:subject===s?"#3D2BFF":"#6B6880",fontWeight:600,fontSize:13,cursor:"pointer",transition:"all .14s",textAlign:"left" }}>
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Num questions */}
        <div style={{ background:"#fff",borderRadius:18,padding:"20px",border:"1px solid #EEECFF",marginBottom:18 }}>
          <label style={{ fontSize:13,fontWeight:700,display:"block",marginBottom:9 }}>How many questions to predict?</label>
          <div style={{ display:"flex",gap:7,flexWrap:"wrap" }}>
            {[10,15,20,30].map(n => (
              <button key={n} onClick={()=>setNumQ(n)} style={{ padding:"7px 17px",borderRadius:8,border:`2px solid ${numQ===n?"#3D2BFF":"#EEECFF"}`,background:numQ===n?"#EDE9FF":"#F5F4FF",color:numQ===n?"#3D2BFF":"#6B6880",fontWeight:700,fontSize:14,cursor:"pointer",transition:"all .14s" }}>{n}</button>
            ))}
          </div>
        </div>

        <button className="btn-p" style={{ width:"100%",padding:"15px",fontSize:16 }} onClick={analyse}>
          Analyse {files.length > 0 ? `${files.length} Paper${files.length>1?"s":""}` : "Papers"} →
        </button>
      </div>
    </div>
  );
}

// ─── AI SELECT PAGE ────────────────────────────────────────────────────────────
const SUBJECTS = {
  "jee-neet":   ["Physics","Chemistry","Mathematics","Biology"],
  "upsc-ssc":   ["General Studies","Current Affairs","History","Polity","Economy","Geography"],
  "sat-act":    ["Math","Reading & Writing","Science Reasoning","Essay"],
  "ielts":      ["Listening","Reading","Writing","Speaking"],
  "university": ["Engineering","Medical","Business","Law","Arts & Science","Computer Science"],
  "cs-coding":  ["Data Structures","Algorithms","System Design","DBMS","Operating Systems","Computer Networks"],
};

function AISelectPage({ exam, onResults, onBack }) {
  const [subject,  setSubject]  = useState("");
  const [year,     setYear]     = useState(new Date().getFullYear());
  const [diff,     setDiff]     = useState("Mixed");
  const [numQ,     setNumQ]     = useState(15);
  const [loading,  setLoading]  = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage,    setStage]    = useState("");
  const [toastNode, showToast]  = useToast();
  const timerRef = useRef(null);

  useEffect(() => () => clearInterval(timerRef.current), []);

  const STAGES = ["Connecting to AI…","Scanning historical patterns…","Applying probability model…","Ranking questions…","Finalising…"];

  const generate = async () => {
    if (!subject) { showToast("Please select a subject first."); return; }
    setLoading(true); setProgress(0);

    let tick = 0;
    timerRef.current = setInterval(() => {
      tick = Math.min(tick + 12, 84);
      setProgress(tick);
      setStage(STAGES[Math.floor((tick / 84) * (STAGES.length - 1))]);
    }, 300);

    try {
      const data = await authFetch("/predict/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examName: exam.name, subject, year, difficulty: diff, numQuestions: numQ }),
      });
      clearInterval(timerRef.current);
      setProgress(100); setStage("Done!");
      setTimeout(() => onResults(data.questions, { mode:"ai", ...data.meta }), 420);
    } catch (err) {
      clearInterval(timerRef.current);
      setLoading(false); setProgress(0);
      showToast(err.message || "Prediction failed — please try again.");
    }
  };

  if (loading) return <LoadingScreen progress={progress} stage={stage} exam={exam} />;

  const subjects = SUBJECTS[exam.id] || SUBJECTS["university"];

  return (
    <div style={{ minHeight:"100vh",background:"#F5F4FF" }}>
      {toastNode}
      <TopBar onBack={onBack} step="3" />
      <div style={{ maxWidth:640,margin:"0 auto",padding:"44px clamp(20px,4vw,40px)" }}>
        <div style={{ animation:"fadeUp .38s ease both",marginBottom:36,textAlign:"center" }}>
          <ExamBadge exam={exam} />
          <h1 style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:"clamp(1.5rem,3.5vw,2.2rem)",fontWeight:800,letterSpacing:"-.03em",marginTop:16,marginBottom:8 }}>Tell us what to predict</h1>
          <p style={{ color:"#6B6880",fontSize:14 }}>We'll handle the rest — no papers needed.</p>
        </div>

        <div style={{ marginBottom:20 }}>
          <label style={{ fontSize:14,fontWeight:700,display:"block",marginBottom:10 }}>Subject *</label>
          <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(148px,1fr))",gap:9 }}>
            {subjects.map(s => (
              <button key={s} onClick={()=>setSubject(s)} style={{ padding:"11px 13px",borderRadius:10,border:`2px solid ${subject===s?"#3D2BFF":"#EEECFF"}`,background:subject===s?"#EDE9FF":"#fff",color:subject===s?"#3D2BFF":"#0F0E17",fontWeight:600,fontSize:13,cursor:"pointer",transition:"all .16s",textAlign:"left" }}>
                {s}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:12,marginBottom:22 }}>
          <div>
            <label style={{ fontSize:13,fontWeight:700,display:"block",marginBottom:5 }}>Target Year</label>
            <input className="field" type="number" min={2020} max={2030} value={year} onChange={e=>setYear(e.target.value)} style={{ padding:"11px 13px" }} />
          </div>
          <div>
            <label style={{ fontSize:13,fontWeight:700,display:"block",marginBottom:5 }}>Difficulty</label>
            <select className="field" value={diff} onChange={e=>setDiff(e.target.value)} style={{ padding:"11px 13px" }}>
              {["Mixed","Easy","Medium","Hard"].map(d=><option key={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize:13,fontWeight:700,display:"block",marginBottom:5 }}># Questions</label>
            <select className="field" value={numQ} onChange={e=>setNumQ(+e.target.value)} style={{ padding:"11px 13px" }}>
              {[10,15,20,25,30].map(n=><option key={n}>{n}</option>)}
            </select>
          </div>
        </div>

        <button className="btn-p" style={{ width:"100%",padding:"15px",fontSize:16 }} onClick={generate}>
          Generate Questions →
        </button>
      </div>
    </div>
  );
}

// ─── LOADING SCREEN ────────────────────────────────────────────────────────────
function LoadingScreen({ progress, stage, exam }) {
  return (
    <div style={{ minHeight:"100vh",background:"#F5F4FF",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"40px 20px" }}>
      <div style={{ position:"relative",width:110,height:110,marginBottom:36 }}>
        <div style={{ width:110,height:110,borderRadius:"50%",border:"3px solid #EEECFF" }} />
        <div style={{ position:"absolute",inset:0,borderRadius:"50%",border:"3px solid transparent",borderTopColor:"#3D2BFF",borderRightColor:"#C8FF00",animation:"spin 1s linear infinite" }} />
        <div style={{ position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'Space Grotesk',sans-serif",fontSize:20,fontWeight:800,color:"#3D2BFF" }}>{progress}%</div>
      </div>
      <ExamBadge exam={exam} />
      <h2 style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:22,fontWeight:800,marginTop:18,marginBottom:8,letterSpacing:"-.02em" }}>Predicting your questions</h2>
      <p style={{ fontSize:15,color:"#6B6880",marginBottom:32 }}>{stage}</p>
      <div style={{ width:"100%",maxWidth:360,height:5,background:"#EEECFF",borderRadius:10,overflow:"hidden" }}>
        <div style={{ height:"100%",borderRadius:10,background:"linear-gradient(90deg,#3D2BFF,#C8FF00)",width:`${progress}%`,transition:"width .35s ease" }} />
      </div>
    </div>
  );
}

// ─── RESULTS PAGE ──────────────────────────────────────────────────────────────
function ResultsPage({ results, meta, exam, onBack, onLogout }) {
  const [filter,       setFilter]       = useState("All");
  const [expandedIdx,  setExpandedIdx]  = useState(null);
  const [explanations, setExplanations] = useState({});
  const [loadingExp,   setLoadingExp]   = useState({});
  const [toastNode,    showToast]       = useToast();

  const filtered   = filter === "All" ? results : results.filter(q => q.difficulty === filter);
  const diffColor  = { Easy:"#00BFA5", Medium:"#FF9500", Hard:"#FF3B30" };
  const diffBg     = { Easy:"#E6FAF7", Medium:"#FFF5E6", Hard:"#FFF0F0" };

  const getExplanation = async (q, idx) => {
    if (expandedIdx === idx) { setExpandedIdx(null); return; }
    setExpandedIdx(idx);
    if (explanations[idx]) return;
    setLoadingExp(p => ({ ...p, [idx]: true }));
    try {
      const data = await authFetch("/predict/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q.question, topic: q.topic, type: q.type, examName: exam.name }),
      });
      setExplanations(p => ({ ...p, [idx]: data.explanation }));
    } catch (err) {
      showToast("Could not load explanation — " + (err.message || "please try again."));
      setExplanations(p => ({ ...p, [idx]: null }));
    }
    setLoadingExp(p => ({ ...p, [idx]: false }));
  };

  const download = () => {
    const text = results.map((q,i) =>
      `${i+1}. [${q.topic}] ${q.question}\n   Probability: ${q.probability}% | ${q.difficulty} | ${q.type}${q.hint?`\n   Tip: ${q.hint}`:""}\n`
    ).join("\n");
    const blob = new Blob([`ExamOracle — ${exam.name}\n${meta?.subject?`Subject: ${meta.subject} | `:""}${meta?.year?`Year: ${meta.year}`:""}\n${"─".repeat(50)}\n\n${text}`],{type:"text/plain"});
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `ExamOracle_${exam.name.replace(/\s/g,"_")}.txt`; a.click();
  };

  return (
    <div style={{ minHeight:"100vh",background:"#F5F4FF" }}>
      {toastNode}
      <div style={{ background:"#fff",borderBottom:"1px solid #EEECFF",padding:"0 clamp(20px,5vw,60px)",position:"sticky",top:0,zIndex:100 }}>
        <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",height:66 }}>
          <div style={{ display:"flex",alignItems:"center",gap:10 }}>
            <button className="btn-ghost" style={{ padding:"8px 12px",fontSize:18 }} onClick={onBack}>←</button>
            <Logo />
          </div>
          <div style={{ display:"flex",gap:9 }}>
            <button className="btn-out" style={{ padding:"9px 20px",fontSize:14 }} onClick={download}>⬇ Download</button>
            <button className="btn-ghost" onClick={onLogout}>Sign out</button>
          </div>
        </div>
        <div style={{ display:"flex",gap:7,paddingBottom:12,overflowX:"auto" }}>
          {["All","Easy","Medium","Hard"].map(d => (
            <button key={d} onClick={()=>setFilter(d)} style={{ padding:"5px 16px",borderRadius:50,border:"2px solid",borderColor:filter===d?"#3D2BFF":"#EEECFF",background:filter===d?"#3D2BFF":"#fff",color:filter===d?"#fff":"#6B6880",fontWeight:600,fontSize:13,cursor:"pointer",transition:"all .14s",whiteSpace:"nowrap" }}>
              {d} {d!=="All"&&<span style={{opacity:.7}}>({results.filter(q=>q.difficulty===d).length})</span>}
            </button>
          ))}
        </div>
      </div>

      <div style={{ maxWidth:800,margin:"0 auto",padding:"36px clamp(20px,4vw,40px)" }}>
        {/* Summary */}
        <div style={{ background:"#3D2BFF",borderRadius:18,padding:"24px 26px",color:"#fff",display:"flex",flexWrap:"wrap",gap:22,alignItems:"center",justifyContent:"space-between",marginBottom:32,animation:"fadeUp .38s ease both" }}>
          <div>
            <div style={{ opacity:.7,fontSize:13,marginBottom:3 }}>{exam.name}</div>
            <div style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:24,fontWeight:800 }}>{results.length} Predicted Questions</div>
            {meta?.subject && <div style={{ opacity:.8,fontSize:13,marginTop:3 }}>{meta.subject}{meta.year?` · ${meta.year}`:""}</div>}
            {meta?.filesProcessed && <div style={{ opacity:.55,fontSize:12,marginTop:2 }}>From: {meta.filesProcessed.join(", ")}</div>}
          </div>
          <div style={{ display:"flex",gap:22,flexWrap:"wrap" }}>
            <div>
              <div style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:22,fontWeight:800,color:"#C8FF00" }}>{Math.round(results.reduce((s,q)=>s+q.probability,0)/results.length)}%</div>
              <div style={{ fontSize:12,opacity:.65 }}>Avg Probability</div>
            </div>
            <div>
              <div style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:22,fontWeight:800 }}>{results.filter(q=>q.probability>=85).length}</div>
              <div style={{ fontSize:12,opacity:.65 }}>High Prob (≥85%)</div>
            </div>
          </div>
        </div>

        {/* Question cards */}
        <div style={{ display:"flex",flexDirection:"column",gap:10 }}>
          {filtered.map((q, i) => {
            const idx   = results.indexOf(q);
            const isOpen = expandedIdx === idx;
            const leftColor = q.probability >= 85 ? "#3D2BFF" : q.probability >= 70 ? "#FF9500" : "#00BFA5";
            return (
              <div key={idx} className="card" style={{ padding:"20px 22px",cursor:"pointer",borderLeft:`4px solid ${leftColor}`,border:`1px solid ${isOpen?"#3D2BFF":"rgba(61,43,255,.07)"}`,boxShadow:isOpen?"0 6px 28px rgba(61,43,255,.1)":"0 2px 6px rgba(0,0,0,.04)",animation:`cardPop .35s ease ${i*.035}s both`,transition:"box-shadow .18s,border-color .18s" }}
                onClick={() => getExplanation(q, idx)}>
                <div style={{ display:"flex",gap:14,alignItems:"flex-start" }}>
                  <div style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:20,fontWeight:800,color:i<3?"#3D2BFF":"#D0CEEE",minWidth:32,lineHeight:1.2,flexShrink:0 }}>{String(idx+1).padStart(2,"0")}</div>
                  <div style={{ flex:1,minWidth:0 }}>
                    <div style={{ display:"flex",flexWrap:"wrap",gap:5,marginBottom:9 }}>
                      <Chip label={q.topic} color="#3D2BFF" bg="#EDE9FF" />
                      <Chip label={q.type}  color="#6B6880" bg="#F5F4FF" />
                      <Chip label={q.difficulty} color={diffColor[q.difficulty]} bg={diffBg[q.difficulty]} />
                    </div>
                    <p style={{ fontSize:15,lineHeight:1.65,color:"#0F0E17",fontWeight:500 }}>{q.question}</p>
                    {q.hint && <p style={{ fontSize:12,color:"#6B6880",marginTop:7,paddingLeft:10,borderLeft:"2px solid #C8FF00",lineHeight:1.5 }}>💡 {q.hint}</p>}
                    <div style={{ fontSize:12,color:"#3D2BFF",marginTop:9,fontWeight:600 }}>{isOpen?"▲ Hide explanation":"▼ Show AI explanation"}</div>
                    {isOpen && (
                      <div style={{ marginTop:14,padding:"14px",background:"#F5F4FF",borderRadius:10,animation:"fadeInUp .25s ease both" }}>
                        <div style={{ fontSize:11,fontWeight:700,color:"#3D2BFF",letterSpacing:".08em",marginBottom:9 }}>AI EXPLANATION</div>
                        {loadingExp[idx]
                          ? <div style={{ color:"#6B6880",fontSize:14 }}>Generating…</div>
                          : explanations[idx]
                            ? <p style={{ fontSize:14,lineHeight:1.75,color:"#0F0E17" }}>{explanations[idx]}</p>
                            : <p style={{ fontSize:14,color:"#D00" }}>Could not load. Click to retry.</p>
                        }
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign:"center",minWidth:58,flexShrink:0 }}>
                    <div style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:19,fontWeight:800,color:leftColor }}>{q.probability}%</div>
                    <div style={{ fontSize:10,color:"#A5A3B8",letterSpacing:".06em" }}>PROB</div>
                    <div style={{ height:3,borderRadius:3,background:"#EEECFF",marginTop:5,overflow:"hidden" }}>
                      <div style={{ height:"100%",borderRadius:3,background:leftColor,width:`${q.probability}%` }} />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {filtered.length === 0 && (
          <div style={{ textAlign:"center",padding:"70px 20px",color:"#6B6880" }}>
            <div style={{ fontSize:44,marginBottom:14 }}>🔍</div>
            <p style={{ fontSize:16 }}>No questions at this difficulty level.</p>
          </div>
        )}

        <div style={{ marginTop:36,padding:"28px",background:"#fff",borderRadius:18,border:"1px solid #EEECFF",textAlign:"center" }}>
          <p style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:17,fontWeight:700,marginBottom:7 }}>Ready to study smarter?</p>
          <p style={{ fontSize:14,color:"#6B6880",marginBottom:18 }}>Download this list and start revising what actually matters.</p>
          <div style={{ display:"flex",gap:10,justifyContent:"center",flexWrap:"wrap" }}>
            <button className="btn-lime" style={{ padding:"11px 28px",fontSize:15 }} onClick={download}>⬇ Download Questions</button>
            <button className="btn-out" style={{ padding:"11px 28px",fontSize:15 }} onClick={onBack}>Try Another Mode</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── SHARED ATOMS ──────────────────────────────────────────────────────────────
function Logo({ light }) {
  return (
    <div style={{ display:"flex",alignItems:"center",gap:8 }}>
      <div style={{ width:32,height:32,borderRadius:9,background:light?"#C8FF00":"#3D2BFF",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'Space Grotesk',sans-serif",fontWeight:900,fontSize:15,color:light?"#0F0E17":"#fff" }}>E</div>
      <span style={{ fontFamily:"'Space Grotesk',sans-serif",fontWeight:800,fontSize:17,color:light?"#fff":"#0F0E17",letterSpacing:"-.02em" }}>Exam<span style={{ color:light?"#C8FF00":"#3D2BFF" }}>Oracle</span></span>
    </div>
  );
}
function TopBar({ onBack, step }) {
  return (
    <div style={{ background:"#fff",borderBottom:"1px solid #EEECFF",padding:"0 clamp(20px,5vw,60px)",height:66,display:"flex",alignItems:"center",justifyContent:"space-between",position:"sticky",top:0,zIndex:100 }}>
      <button className="btn-ghost" onClick={onBack} style={{ display:"flex",alignItems:"center",gap:5,fontWeight:600 }}>← Back</button>
      <Logo />
      <div style={{ fontSize:13,color:"#6B6880",fontWeight:600 }}>Step {step} of 3</div>
    </div>
  );
}
function ExamBadge({ exam }) {
  if (!exam) return null;
  return (
    <span style={{ display:"inline-flex",alignItems:"center",gap:6,background:exam.bg||"#EDE9FF",color:exam.color||"#3D2BFF",borderRadius:50,padding:"5px 14px",fontSize:13,fontWeight:700 }}>
      {exam.emoji} {exam.name}
    </span>
  );
}
function Chip({ label, color, bg }) {
  return <span style={{ fontSize:11,fontWeight:700,color,background:bg,borderRadius:50,padding:"3px 9px",letterSpacing:".04em" }}>{label}</span>;
}
function InlineSpinner() {
  return <span style={{ display:"inline-block",width:17,height:17,borderRadius:"50%",border:"2px solid rgba(255,255,255,.3)",borderTopColor:"#fff",animation:"spin .7s linear infinite",verticalAlign:"middle" }} />;
}
