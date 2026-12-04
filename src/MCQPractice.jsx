import { useState, useEffect, useRef } from "react";
import { G, STREAMS as THEME_STREAMS, IconClock, IconCheck, IconX } from "./theme";
import { Arrow, Icon } from "./WaraqShared";
import { getSubjectsForUser, getChaptersForSubject } from "./curriculum";
import { saveQuizResult, getAuthIdToken, getSharedPool, backfillSharedPool, getUserProfile } from "./firebase";
import { timeoutSignal } from "./timeoutSignal";
import { MCQ_POOL } from "./mcqPool";
import MascotLoader from "./MascotLoader";
import { getJob, subscribeJob, startJob, patchJob, consumeJob, clearJob } from "./mcqJob";
import "./MCQPractice.css";

const STREAMS = THEME_STREAMS.map((id) => {
  const meta = {
    "Pre-Engineering": { desc: "Physics · Chemistry · Mathematics", emoji: "\uD83D\uDEE0\uFE0F" },
    "Pre-Medical": { desc: "Physics · Chemistry · Biology", emoji: "\uD83E\uDEC0" },
    "Computer Science": { desc: "CS · Mathematics · Physics", emoji: "\uD83D\uDCBB" },
    "Commerce": { desc: "Accounting · Economics · Commerce", emoji: "\uD83D\uDCCA" },
  }[id] || { desc: "", emoji: "\uD83D\uDCDA" };
  return { id, label: id, ...meta };
});

const STEPS_BASE = ["Class", "Subject", "Difficulty", "Questions"];

const POINTS_PER_Q = { easy: 5, medium: 10, hard: 20 };

// Per-question answer time. Was 30s — too rushed for board-style questions.
const QUESTION_SECONDS = 120;

const SUBJECT_ICONS = {
  "Physics": "\u26A1", "Chemistry": "\uD83E\uDDEA", "Biology": "\uD83E\uDDEC",
  "Mathematics": "\uD83D\uDCD0", "English": "\uD83D\uDCD6", "Urdu": "\u270D\uFE0F",
  "Islamiyat": "\uD83D\uDD4C", "Pakistan Studies": "\uD83C\uDDF5\uD83C\uDDF0",
  "Computer Science": "\uD83D\uDCBB", "Economics": "\uD83D\uDCC8", "Statistics": "\uD83D\uDCCA",
  "Accounting": "\uD83D\uDCB0", "Commerce": "\uD83C\uDFEA", "Banking": "\uD83C\uDFE6",
  "Business Mathematics": "\uD83D\uDCCA", "Commercial Geography": "\uD83D\uDDFA\uFE0F", "Business Statistics": "\uD83D\uDCCA",
  "Sindhi": "\uD83D\uDCD9",
};

// Subject accent colors for the step buttons (mirrors Subjects.jsx palette);
// the redesign styles .op.sm b with color:var(--c).
const SUBJECT_COLORS = {
  "Mathematics": "#F59E0B", "Physics": "#7C5CFF", "Chemistry": "#16A34A",
  "Biology": "#14B8A6", "English": "#E5384D", "Urdu": "#EC4899",
  "Islamiyat": "#8B5CF6", "Pakistan Studies": "#06B6D4", "Sindhi": "#0F9D8A",
  "Computer Science": "#3B82F6", "Economics": "#10B981", "Statistics": "#F97316",
  "Accounting": "#6366F1", "Commerce": "#F59E0B", "Banking": "#0EA5E9",
  "Business Mathematics": "#F97316", "Commercial Geography": "#14B8A6",
  "Business Statistics": "#6366F1",
};

const DIFFICULTY_OPTIONS = [
  { id: "easy", label: "Easy", desc: "5 pts/q", color: "#22C77A", bg: "#EEFBF3" },
  { id: "medium", label: "Medium", desc: "10 pts/q", color: "#F5A623", bg: "#FFF8E1" },
  { id: "hard", label: "Hard", desc: "20 pts/q", color: "#F04A4A", bg: "#FEF0EE" },
];

const QUESTION_COUNTS = [5, 10, 15, 20];

const MCQ_MODELS = {
  flare: {
    name: "Flare",
    desc: "Quick, varied questions — good for daily practice",
    color: "#e85d2c",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2c1 4-3 5-3 9a3 3 0 006 0c1.2 1 2 2.6 2 4.2A5.2 5.2 0 0112 20.4a5.2 5.2 0 01-5-5.2c0-4.6 4-6 5-13z" />
      </svg>
    ),
  },
  apex: {
    name: "Apex",
    desc: "More rigorous, exam-style questions",
    color: "#5b6ee8",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 3l9 18H3L12 3zm0 5.5L7.2 18h2.1l1.1-2.4h3.2L14.7 18h2.1L12 8.5z" />
      </svg>
    ),
  },
};
const MCQ_MODEL_KEY = "waraq_mcq_model";
function loadMcqModel() {
  try {
    const saved = localStorage.getItem(MCQ_MODEL_KEY);
    return saved === "apex" || saved === "flare" ? saved : "flare";
  } catch { return "flare"; }
}

const TIPS = [
  { title: "Tip: mix your difficulty", text: "Students who practice a blend of easy and hard questions each session tend to retain topics longer than those who stick to one level." },
  { title: "Tip: review your mistakes", text: "Reading the explanation after each wrong answer helps you remember the correct concept next time." },
  { title: "Tip: consistency beats cramming", text: "10 questions daily beats 100 questions the night before. Your streak matters!" },
];

// --- AI generation + pool fallback ---
function cleanOptionText(opt) {
  return String(opt).replace(/^[A-D][.)]\s*/i, "").trim();
}

function normalizeQuestion(parsed, source, difficulty) {
  if (!parsed || !parsed.question) return null;
  const options = (parsed.options || []).map(cleanOptionText);
  if (options.length !== 4) return null;
  const correct = parsed.correct;
  if (!Number.isInteger(correct) || correct < 0 || correct > 3) return null;
  return { question: parsed.question, options, correct, explanation: parsed.explanation || "", source, difficulty: difficulty || "medium" };
}

// --- Auto-tag questions missing difficulty or grades ---
const SUBJECT_GRADE_MAP = {
  "Physics": [9], "Chemistry": [9], "Biology": [9], "Mathematics": [9],
  "English": [9], "Urdu": [9], "Islamiyat": [9], "Computer Science": [9],
  "Sindhi": [10], "Pakistan Studies": [10, 12], "Economics": [11, 12], "Statistics": [11, 12],
};
function autoTag(q, grade, difficulty) {
  if (!q) return q;
  const out = { ...q };
  if (!out.difficulty) {
    out.difficulty = difficulty || "medium";
  }
  if (!out.grades) {
    const g = parseInt(grade);
    if (g) {
      out.grades = [g];
    } else if (out.subject && SUBJECT_GRADE_MAP[out.subject]) {
      out.grades = SUBJECT_GRADE_MAP[out.subject];
    } else {
      out.grades = [9];
    }
  }
  return out;
}

// Sentinel returned when the server answers 429 (per-minute AI limit) — the
// caller must NOT burn its one silent retry on a limit that won't clear in
// the next second.
const RATE_LIMITED = Object.freeze({ rateLimited: true });

async function generateMCQ(subject, chapter, grade, difficulty, board = "BSEK", avoidTexts = [], model = "flare") {
  const diffLabel = difficulty === "easy" ? "easy (basic concept recall)" : difficulty === "hard" ? "hard (application-level, tricky options)" : "medium (standard board exam level)";
  // avoidTexts is kept NEWEST-FIRST by the caller (this quiz's own questions
  // are unshifted to the front), so slice(0, 8) = the 8 most recent questions.
  const avoidSection = avoidTexts.length
    ? `\n\nDO NOT generate any question that repeats these previously-seen questions:\n${avoidTexts.slice(0, 8).map((t) => `- ${String(t).slice(0, 120)}`).join("\n")}`
    : "";
  const scriptRule = ["Urdu", "Sindhi"].includes(subject)
    ? `- Write the question, ALL four options AND the explanation in ${subject === "Sindhi" ? "Sindhi" : "Urdu"} (Nastaliq/Arabic script). No English words and no Roman Urdu anywhere in the JSON values.`
    : "";
  const engRule =
    subject === "Islamiyat"
      ? "- Write the question, ALL four options AND the explanation in plain ENGLISH (Islamic terms like Quran, Hadith, Salah stay in normal English spellings). Never write in Urdu script."
      : "";
  const mathRule =
    subject === "Mathematics"
      ? "- Solve the problem yourself, step by step, BEFORE writing the options, and re-check the arithmetic. Only use topics from the Class " + grade + " Sindh Board textbook — never university-level or other-board concepts."
      : "";
  const prompt = `You are a ${subject} exam question generator for the ${board} (Sindh Board) Class ${grade} curriculum. Generate exactly 1 multiple-choice question that is STRICTLY about ${subject}, specifically about the topic "${chapter}". Do NOT generate a question about any other subject or topic.\n\nSyllabus rules:\n- Use ONLY topics from the Class ${grade} Sindh Board (STBB/BSEK) textbook. Never use out-of-syllabus, advanced, or other boards' topics.\n- Board-exam style MCQ that a Class ${grade} student would actually face in the board paper.\n${mathRule}\n${scriptRule}\n${engRule}\n\nRequirements:\n- Exactly 4 options, and exactly ONE must be the single correct answer.\n- The options must be plausible and not obviously wrong.\n- The correct answer index must be an integer 0-3, placed at a RANDOM position (never always A or C).\n- Include a brief 1-2 sentence explanation.\n- Difficulty: ${diffLabel}.\n\nReturn ONLY valid JSON, with no extra text:\n${JSON.stringify({ question: "...", options: ["A)...", "B)...", "C)...", "D)..."], correct: 0, explanation: "..." })}
${avoidSection}`;

  const token = await getAuthIdToken();
  if (!token) return null;

  try {
    const res = await fetch("/api/ai-mcq", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ prompt, subject, grade, difficulty, chapter, model }),
      // Server may try primary AI (8s) + fallback provider (8s); 10s would
      // abort mid-fallback and waste the generation.
      signal: timeoutSignal(18000),
    });
    if (res.status === 429) return RATE_LIMITED;
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.ok || !data.text) return null;
    const raw = data.text.replace(/```json\n?/g, "").replace(/```/g, "").trim();
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // Salvage: models sometimes wrap the JSON in extra prose.
      const m = raw.match(/\{[\s\S]*\}/);
      if (!m) return null;
      try { parsed = JSON.parse(m[0]); } catch { return null; }
    }
    const out = normalizeQuestion(parsed, "ai", difficulty);
    // Keep Islamiyat quizzes consistently in English (old Urdu generations
    // are already saved in the pools; see isMostlyUrduScript).
    if (out && subject === "Islamiyat" && isMostlyUrduScript(`${out.question} ${out.options.join(" ")}`)) return null;
    return out;
  } catch {
    return null;
  }
}

function getPool() { try { return JSON.parse(localStorage.getItem("waraq_mcq_pool") || "[]"); } catch { return []; } }
function saveToPool(q, grade) {
  const pool = getPool();
  if (!pool.some((p) => p.question === q.question)) {
    // Pass the class along — autoTag without a grade tagged every locally
    // saved AI question as class 9.
    pool.push({ ...autoTag(q, grade), savedAt: Date.now() });
    localStorage.setItem("waraq_mcq_pool", JSON.stringify(pool));
  }
}
function normText(s) { return String(s || "").trim().toLowerCase(); }

// Shuffle a question's options per serve: LLMs put the correct answer at A/C
// far too often (~70% by observation) and static pool questions repeat the
// same slot. Stats are unaffected — saveQuizResult only stores aggregates.
function shuffleOptions(q) {
  if (!q || !Array.isArray(q.options) || q.options.length < 2) return q;
  const order = q.options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const correct = order.indexOf(q.correct);
  return { ...q, options: order.map((i) => q.options[i]), correct: correct < 0 ? 0 : correct };
}

// True when a string is mostly Urdu/Arabic script. Used to keep Islamiyat
// quizzes consistently in English even though Urdu AI generations from the
// past are already saved in the shared/local pools.
function isMostlyUrduScript(s) {
  const t = String(s || "");
  const arabic = (t.match(/[\u0600-\u06FF\u0750-\u077F]/g) || []).length;
  const letters = (t.match(/[A-Za-z\u0600-\u06FF\u0750-\u077F]/g) || []).length;
  return letters > 0 && arabic / letters > 0.4;
}

// ── Per-user "already seen" memory (localStorage) so quizzes avoid repeats. ──
const SEEN_KEY = (uid) => `waraq_seen_questions_${uid || "anon"}`;
const SEEN_CAP = 400;
function getSeenTexts(uid) {
  try {
    const arr = JSON.parse(localStorage.getItem(SEEN_KEY(uid)) || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}
function getSeenNorm(uid) {
  return getSeenTexts(uid).map(normText);
}
function rememberSeen(uid, questionText) {
  try {
    const arr = getSeenTexts(uid);
    const norm = normText(questionText);
    if (!norm) return;
    if (!arr.some((t) => normText(t) === norm)) {
      arr.push(questionText.trim().slice(0, 300));
      if (arr.length > SEEN_CAP) arr.splice(0, arr.length - SEEN_CAP);
      localStorage.setItem(SEEN_KEY(uid), JSON.stringify(arr));
    }
  } catch { /* storage full/unavailable */ }
}
async function getFromPool(subject, grade, difficulty, seenNorm = []) {
  const g = parseInt(grade);
  const byGrade = (q) => !q.grades || q.grades.includes(g);
  // Missing difficulty means "unrated" — treat it as medium so 19 legacy
  // entries stop leaking into every difficulty tier.
  const byDifficulty = (q) => String(q.difficulty || "medium").toLowerCase() === String(difficulty).toLowerCase();
  const bySubject = (q) => q.subject === subject;
  const unseen = (q) => !seenNorm.includes(normText(q.question));
  // Entries from localStorage / the shared pool are never re-validated on the
  // way in — a malformed row (wrong `correct` index, <4 options) would break
  // answer checking mid-quiz.
  const valid = (q) => !!q && typeof q.question === "string" && q.question.trim() !== ""
    && Array.isArray(q.options) && q.options.length === 4
    && Number.isInteger(q.correct) && q.correct >= 0 && q.correct <= 3;
  // Islamiyat must stay English-only even if Urdu AI questions linger in the
  // shared pool (they were generated before the language rule existed).
  const langOK = (q) => subject !== "Islamiyat" || !isMostlyUrduScript(`${q.question} ${String(q.options || []).join(" ")}`);

  // Shared pool (Firestore) first — grows over time across all users.
  let shared = [];
  try { shared = await getSharedPool(subject, grade, difficulty); } catch { }
  const localFiltered = getPool().filter((q) => bySubject(q) && byGrade(q) && byDifficulty(q));
  const staticFiltered = MCQ_POOL.filter((q) => bySubject(q) && byGrade(q) && byDifficulty(q));

  // Dedup across sources by normalized question text.
  const byText = new Map();
  [...shared, ...localFiltered, ...staticFiltered].filter((q) => valid(q) && langOK(q)).forEach((q) => {
    const key = normText(q.question);
    if (!byText.has(key)) byText.set(key, q);
  });
  const combined = [...byText.values()].filter((q) => unseen(q));
  if (combined.length === 0) {
    // Relaxed: try subject + grade only (ignore difficulty) — INCLUDING the
    // shared pool, which was previously only ever fetched with difficulty baked
    // into its key, so a hard quiz with an empty local bank never saw the
    // plenty-of-medium shared content.
    let relaxedShared = [];
    try { relaxedShared = await getSharedPool(subject, grade, null); } catch { }
    const relaxedSet = new Map();
    [...relaxedShared.filter(byGrade), ...getPool().filter((q) => bySubject(q) && byGrade(q)), ...MCQ_POOL.filter((q) => bySubject(q) && byGrade(q))].filter((q) => valid(q) && langOK(q)).forEach((q) => {
      const key = normText(q.question);
      if (!relaxedSet.has(key)) relaxedSet.set(key, q);
    });
    const relaxed = [...relaxedSet.values()].filter((q) => unseen(q));
    // No ultra-relaxed fallback — returning wrong-grade content is worse than showing an error
    return pickRandom(relaxed, relaxed.length);
  }
  return pickRandom(combined, combined.length);
}
function pickRandom(arr, n) { return [...arr].sort(() => Math.random() - 0.5).slice(0, n); }

function GradeCircle({ pct }) {
  let grade, color, bg;
  if (pct >= 90) { grade = "A+"; color = "#22C77A"; bg = "#EEFBF3"; }
  else if (pct >= 80) { grade = "A"; color = "#22C77A"; bg = "#EEFBF3"; }
  else if (pct >= 70) { grade = "B"; color = "#5b4ef4"; bg = "#EEF0FF"; }
  else if (pct >= 60) { grade = "C"; color = "#F5A623"; bg = "#FFF8E1"; }
  else if (pct >= 50) { grade = "D"; color = "#F04A4A"; bg = "#FEF0EE"; }
  else { grade = "F"; color = "#F04A4A"; bg = "#FEF0EE"; }
  return (
    <div style={{ width: 80, height: 80, borderRadius: "50%", background: bg, display: "flex", alignItems: "center", justifyContent: "center", border: `3px solid ${color}`, margin: "0 auto" }}>
      <div style={{ fontSize: 28, fontWeight: 800, color }}>{grade}</div>
    </div>
  );
}

export default function MCQPractice({ user, onNavigate, onHome, onUserUpdate }) {
  const [step, setStep] = useState("class");
  const [selectedClass, setSelectedClass] = useState(null);
  const [selectedStream, setSelectedStream] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState(null);
  const [selectedCount, setSelectedCount] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(QUESTION_SECONDS);
  const [answers, setAnswers] = useState([]);
  const [saveStatus, setSaveStatus] = useState(null);
  const [genError, setGenError] = useState(""); // why generation bounced back to the count step
  const [shortfall, setShortfall] = useState(0); // requested − served questions on the last quiz
  const [selectedModel, setSelectedModel] = useState(loadMcqModel);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [genProgress, setGenProgress] = useState(0);
  const [genText, setGenText] = useState("");
  const [genDone, setGenDone] = useState(0);
  const [genTotal, setGenTotal] = useState(0);
  const timerRef = useRef(null);
  const pendingTimeRef = useRef(null);
  const cancelRef = useRef(false);
  const runIdRef = useRef(0); // generation run token — stale runs must not touch state
  const nextQuestionRef = useRef(null);
  const scheduleNextRef = useRef(null);
  const modelPillRef = useRef(null);
  const modelMenuRef = useRef(null);

  const needsStream = selectedClass && parseInt(selectedClass) >= 11;
  const effectiveStream = needsStream ? (selectedStream || user.stream) : user.stream;
  const subjects = selectedClass ? getSubjectsForUser(selectedClass, effectiveStream) : [];
  const initials = (user.name || "Student").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  // Pick once per mount — a render-time Math.random() would change the tip on
  // every re-render (timer ticks) and is flagged as impure.
  const [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)]);

  // One-time backfill: push this user's existing localStorage pool into the
  // shared /mcqPool collection (no fresh start needed). Fires once per user.
  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;
    try {
      const flagKey = `waraq_pool_backfilled_${uid}`;
      if (localStorage.getItem(flagKey)) return;
      const local = getPool();
      if (local.length === 0) { localStorage.setItem(flagKey, "empty"); return; }
      backfillSharedPool(local.map((q) => autoTag(q, user?.grade))).then((saved) => {
        localStorage.setItem(flagKey, String(saved));
      }).catch(() => { /* retry next mount */ });
    } catch { /* ignore */ }
  }, [user?.uid, user?.grade]);

  // Close the model dropdown when clicking outside
  useEffect(() => {
    function onDown(e) {
      if (
        modelPillRef.current && !modelPillRef.current.contains(e.target) &&
        modelMenuRef.current && !modelMenuRef.current.contains(e.target)
      ) {
        setModelMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const chooseModel = (key) => {
    setSelectedModel(key);
    setModelMenuOpen(false);
    try { localStorage.setItem(MCQ_MODEL_KEY, key); } catch { /* storage unavailable */ }
  };

  // Timer — the updater stays PURE: React may double-invoke it (StrictMode),
  // so clearInterval/scheduleNext belong out here, not inside setState.
  useEffect(() => {
    if (step !== "quiz") return;
    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [step, current]);

  // Expiry: timeLeft hit 0 → stop ticking and advance (counts as unanswered).
  // scheduleNextRef clears any prior pending advance, so an answer landing in
  // the same window can't double-advance.
  useEffect(() => {
    if (step === "quiz" && timeLeft === 0) {
      clearInterval(timerRef.current);
      scheduleNextRef.current?.(500);
    }
  }, [timeLeft, step]);

  // Unmount: kill any scheduled nextQuestion (the 800ms celebration or an
  // answer's 1.5s delay) so it can't fire into a dead component.
  useEffect(() => () => {
    if (pendingTimeRef.current) clearTimeout(pendingTimeRef.current);
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  // Smooth progress creep during generation — the bar moves with wall-clock
  // time but never passes the questions actually generated (genDone/genTotal).
  useEffect(() => {
    if (step !== "generating") return;
    const id = setInterval(() => {
      setGenProgress((p) => {
        const cap = genTotal > 0 ? (Math.min(genDone, genTotal) / genTotal) * 100 : 0;
        return p < cap ? Math.min(cap, p + 1.5) : p;
      });
    }, 300);
    return () => clearInterval(id);
  }, [step, genDone, genTotal]);

  // Adopt a run that outlived an unmount (the student opened another tab while
  // the questions were still being written). Runs once, on mount.
  useEffect(() => {
    const adopt = (j) => {
      if (!j || !j.params) return false;
      if (j.status === 'error') return false; // a dead run must not reopen a loading screen
      const p = j.params;
      setSelectedClass(p.classId);
      setSelectedSubject(p.subject);
      setSelectedDifficulty(p.difficulty);
      setSelectedCount(p.count);
      if (j.status === 'ready' && j.questions?.length) {
        setQuestions(j.questions);
        setShortfall(j.shortfall || 0);
        setGenProgress(100);
        setCurrent(0); setScore(0); setSelected(null); setAnswers([]); setTimeLeft(QUESTION_SECONDS);
        setStep("quiz");
        return true;
      }
      setGenTotal(j.genTotal || p.count || 0);
      setGenDone(j.genDone || 0);
      setGenText(j.genText || "Still writing your questions…");
      setGenProgress(j.progress || 0);
      setStep("generating");
      return j.status === 'ready';
    };

    const j = getJob();
    if (j && j.uid && user?.uid && j.uid !== user.uid) clearJob();
    else if (adopt(j)) consumeJob();
    // Progress from the old (now unmounted) component keeps arriving here.
    return subscribeJob((next) => {
      if (!next) return;
      if (next.status === 'ready' && next.questions?.length) {
        adopt(next);
        consumeJob();
        return;
      }
      if (next.status === 'running') {
        setGenDone(next.genDone || 0);
        setGenTotal(next.genTotal || next.params?.count || 0);
        if (next.genText) setGenText(next.genText);
      }
    });
  }, [user?.uid]);

  const startQuiz = async (count) => {
    const numQ = count ?? selectedCount;
    // Run-scoped cancel token: cancelRef alone was reset by the NEXT startQuiz,
    // so a cancelled generation could wake up mid-new-quiz and push questions
    // into the wrong run's UI.
    const runId = ++runIdRef.current;
    const cancelled = () => cancelRef.current || runId !== runIdRef.current;
    setStep("generating");
    cancelRef.current = false;
    setSaveStatus(null);
    setGenError("");
    setShortfall(0);
    setGenProgress(0);
    setGenDone(0);
    setGenTotal(numQ);
    // Publish the run so a tab switch does not throw the work away.
    startJob({
      uid: user?.uid,
      params: { classId: selectedClass, subject: selectedSubject, difficulty: selectedDifficulty, count: numQ, board: user?.board || "BSEK" },
      genTotal: numQ,
      genDone: 0,
      genText: `Contacting ${MCQ_MODELS[selectedModel]?.name || "AI"}…`,
    });
    setGenText(`Contacting ${MCQ_MODELS[selectedModel]?.name || "AI"}…`);
    const chapters = getChaptersForSubject(selectedSubject, selectedClass);
    const noChapters = !chapters || chapters.length === 0;
    let generated = [];

    // Anti-repeat: feed previously-seen questions to the AI + pool reader so a
    // user never gets the same question twice.
    const seenNorm = getSeenNorm(user?.uid);
    const avoidRecently = [...getSeenTexts(user?.uid)].slice(-6);

    try {
      // Start the question-bank fetch NOW — it used to wait until after all AI
      // generation (a serial waterfall). It only depends on subject/class/
      // difficulty/seenNorm, all known upfront, so it runs in parallel.
      const poolPromise = getFromPool(selectedSubject, selectedClass, selectedDifficulty, seenNorm).catch(() => []);

      // Generate in small parallel batches: ~4× faster than one-by-one while
      // staying well inside /api/ai-mcq's burst limit (60/min) and quotas.
      const BATCH = 4;
      let sawRateLimit = false;
      setGenText(`Writing question 1 of ${numQ}…`);
      for (let i = 0; i < numQ && !sawRateLimit; i += BATCH) {
        if (cancelled()) return;
        const batch = [];
        for (let k = i; k < Math.min(i + BATCH, numQ); k++) {
          const ch = noChapters ? { name: "General" } : chapters[k % chapters.length];
          // One silent retry per question: a single flaky AI response used to
          // shrink the whole quiz (e.g. 5 Sindhi questions → 2) because
          // normalizeQuestion drops anything malformed. Never retry a 429 —
          // the per-minute limit won't clear inside the retry window.
          const ask = () =>
            generateMCQ(selectedSubject, ch.name, selectedClass, selectedDifficulty, user?.board || "BSEK", avoidRecently, selectedModel);
          batch.push(ask().then((q) => {
            if (q && q.rateLimited) return { rl: true, ch };
            if (q) return { q, ch };
            return ask().then((q2) => (q2 && q2.rateLimited ? { rl: true, ch } : { q: q2, ch }));
          }));
        }
        const results = await Promise.all(batch);
        if (cancelled()) return;
        for (const { q, ch, rl } of results) {
          if (rl) { sawRateLimit = true; continue; }
          if (q) {
            q.subject = selectedSubject;
            q.chapter = ch.name;
            generated.push(q);
            setGenDone(generated.length);
            patchJob({ genDone: generated.length });
            // No rememberSeen here — questions are only marked seen when they
            // are actually served (nextQuestion), so cancelling a generation
            // no longer burns them out of the rotation forever.
            // Newest-first: the avoid list handed to the AI is slice(0, 8), so
            // this quiz's own questions must stay at the FRONT. Previously they
            // were appended past the slice window — later batches/beyond question
            // 3 never saw them and could happily repeat the same question.
            avoidRecently.unshift(q.question);
            try { saveToPool(q, selectedClass); } catch { /* storage full */ }
          }
        }
        setGenText(`Writing question ${Math.min(i + BATCH, numQ)} of ${numQ}…`);
        patchJob({ genText: `Writing question ${Math.min(i + BATCH, numQ)} of ${numQ}…` });
      }
      if (sawRateLimit) {
        setGenText("AI rate limit hit — finishing from the question bank…");
        patchJob({ genText: "AI rate limit hit — finishing from the question bank…" });
      }

      // Self-dedup: questions inside one parallel batch can't see each other
      // in the avoid list (they resolve together), so the AI can still hand
      // back the same question twice in a single quiz. Drop duplicates by
      // normalized text before counting the shortfall.
      const genTexts = new Set(generated.map((q) => normText(q.question)));
      if (genTexts.size < generated.length) {
        const kept = new Set();
        generated = generated.filter((q) => {
          const t = normText(q.question);
          if (kept.has(t)) return false;
          kept.add(t);
          return true;
        });
      }

      if (generated.length < numQ) {
        setGenText("Topping up from the question bank…");
        patchJob({ genText: "Topping up from the question bank…" });
        const poolQs = await poolPromise; // usually already resolved by now
        if (cancelled()) return; // the await above is another yield point
        const available = poolQs.filter((q) => !genTexts.has(normText(q.question)));
        const fill = pickRandom(available, numQ - generated.length);
        fill.forEach((q) => {
          // Copy — pool entries come by reference from the static/local pools,
          // and rotating in a chapter the question was never written for fed
          // fake chapter attribution into WeakSpotRadar.
          const filled = { ...q, chapter: q.chapter || "General" };
          generated.push(filled);
          genTexts.add(normText(filled.question));
        });
      }

      if (generated.length === 0) {
        // Nothing from AI or the bank — bounce back with the reason instead of
        // showing a fake "No questions available" question as question 1.
        setGenError(sawRateLimit
          ? "You've hit the AI rate limit and the question bank is empty for this subject/class. Try again in a minute."
          : `Couldn't get any ${selectedSubject} questions for Class ${selectedClass}. Check your connection and try again.`);
        clearJob();
        setStep("count");
        return;
      }

      if (cancelled()) return;
      // Brief celebration so the mascot can land + confetti before the quiz.
      setGenDone(numQ);
      setGenProgress(100);
      setGenText("Questions ready!");
      await new Promise((resolve) => setTimeout(resolve, 800));
      if (cancelled()) return; // cancelled during the celebration — don't swap into a dead quiz

      const served = Math.min(numQ, generated.length);
      const ready = pickRandom(generated.map(shuffleOptions), served);
      setShortfall(numQ - served);
      // Keep the finished quiz in the job so a remount can show it.
      patchJob({ status: 'ready', progress: 100, questions: ready, shortfall: numQ - served });
      setQuestions(ready);
      setCurrent(0); setScore(0); setSelected(null); setAnswers([]); setTimeLeft(QUESTION_SECONDS);
      setStep("quiz");
    } catch (err) {
      if (cancelled()) return;
      console.error("[MCQPractice] startQuiz failed:", err?.code || err?.message || err);
      setGenError("Something went wrong while writing your questions. Check your connection and try again.");
      clearJob();
      setStep("count");
    }
  };

  const cancelGeneration = () => { cancelRef.current = true; clearJob(); setStep("count"); };

  const persistResult = async (uid, finalScore, earnedPoints) => {
    setSaveStatus("saving");
    // Fresh ID per persist call — a plain local beats the old ref: no state
    // left behind between quizzes (Retry could reuse the previous result's ID).
    const quizId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    
    for (let tries = 2; tries > 0; tries--) {
      try {
        // Find the most common chapter in this quiz for WeakSpotRadar
        const chapCounts = {};
        questions.forEach((q) => { if (q.chapter) chapCounts[q.chapter] = (chapCounts[q.chapter] || 0) + 1; });
        const mainChapter = Object.entries(chapCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "General";
        // Streak fields are written inside saveQuizResult's transaction —
        // rules reject standalone streak updates (permission-denied).
        await saveQuizResult(uid, selectedSubject, finalScore, questions.length, selectedClass, earnedPoints, mainChapter, quizId);
        // Refresh user profile so leaderboard points update immediately
        if (onUserUpdate) {
          try {
            const fresh = await getUserProfile(uid);
            if (fresh) onUserUpdate(fresh);
          } catch { /* ignore */ }
        }
        setSaveStatus("saved");
        return;
      } catch (err) {
        const code = err?.code || err?.message || String(err);
        console.error("[WARAQ] Quiz save failed (tries left=" + (tries - 1) + "):", code, err);
        if (tries > 1) await new Promise((r) => setTimeout(r, 3000));
      }
    }
    setSaveStatus("error");
  };

  const nextQuestion = () => {
    clearInterval(timerRef.current);
    const q = questions[current];
    if (!q) return;
    rememberSeen(user?.uid, q.question);
    const newAnswers = [...answers, { question: q.question, selected, correct: q.correct, options: q.options, explanation: q.explanation, chapter: q.chapter }];
    setAnswers(newAnswers);
    if (selected === q.correct) setScore((prev) => prev + 1);
    setSelected(null); setTimeLeft(QUESTION_SECONDS);
    if (current + 1 >= questions.length) {
      setStep("result");
      if (user?.uid) {
        const finalScore = score + (selected === q.correct ? 1 : 0);
        const ptsPerQ = POINTS_PER_Q[selectedDifficulty] || 10;
        persistResult(user.uid, finalScore, finalScore * ptsPerQ);
      } else {
        // Guest practice — nothing to save; not an error.
        setSaveStatus("guest");
      }
    } else setCurrent((prev) => prev + 1);
  };

  useEffect(() => {
    nextQuestionRef.current = nextQuestion;
    scheduleNextRef.current = (delay) => {
      if (pendingTimeRef.current) clearTimeout(pendingTimeRef.current);
      pendingTimeRef.current = setTimeout(() => { pendingTimeRef.current = null; nextQuestionRef.current?.(); }, delay);
    };
  });

  const handleAnswer = (idx) => {
    if (selected !== null) return;
    clearInterval(timerRef.current);
    setSelected(idx);
    scheduleNextRef.current?.(1500);
  };

  const reset = () => {
    if (pendingTimeRef.current) clearTimeout(pendingTimeRef.current);
    runIdRef.current++; // invalidate any straggling generation run
    setStep("class"); setSelectedClass(null); setSelectedStream(null); setSelectedSubject(null);
    setSelectedDifficulty(null); setSelectedCount(null); setQuestions([]);
    setCurrent(0); setSelected(null); setScore(0); setAnswers([]); setSaveStatus(null);
    setGenError(""); setShortfall(0);
  };

  const STEPS = needsStream ? ["Class", "Stream", "Subject", "Difficulty", "Questions"] : STEPS_BASE;
  const stepNum = { class: 1, stream: 2, subject: needsStream ? 3 : 2, difficulty: needsStream ? 4 : 3, count: needsStream ? 5 : 4, generating: needsStream ? 5 : 4, quiz: needsStream ? 5 : 4, result: needsStream ? 5 : 4 };
  const currentStepNum = stepNum[step] || 1;
  // Stepper label → step id (clicking a finished step jumps back to it), and
  // the step id each step's "Back" button returns to.
  const STEP_ID = { Class: "class", Stream: "stream", Subject: "subject", Difficulty: "difficulty", Questions: "count" };
  const STEP_BACK = { stream: "class", subject: needsStream ? "stream" : "class", difficulty: "subject", count: "difficulty" };

  // Summary data
  const summaryItems = [
    { label: "Class", value: selectedClass ? `${selectedClass}th` : null },
    ...(needsStream ? [{ label: "Stream", value: selectedStream }] : []),
    { label: "Subject", value: selectedSubject },
    { label: "Difficulty", value: selectedDifficulty ? selectedDifficulty.charAt(0).toUpperCase() + selectedDifficulty.slice(1) : null },
    { label: "Questions", value: selectedCount ? String(selectedCount) : null },
  ];

  // --- QUIZ PHASE ---
  if (step === "quiz") {
    const q = questions[current];
    if (!q) return null;
    return (
      <div className="mcq-card">
        <div className="mcq-content">
          <div className="mcq-topbar">
            <div className="mcq-identity">
              <div className="mcq-avatar">{initials}</div>
              <div>
                <h1>MCQ Practice</h1>
                <div className="mcq-tag-row">
                  <span className="mcq-tag">{user.board}</span>
                  <span className="mcq-tag">Class {user.grade}</span>
                </div>
              </div>
            </div>
            <button className="mcq-home-btn" onClick={() => onHome ? onHome() : (onNavigate?.("home") || reset())}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M15 6l-6 6 6 6" /></svg>
              Home
            </button>
          </div>

          {/* Progress bar */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
            <div style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 500, minWidth: 60 }}>{current + 1}/{questions.length}</div>
            <div style={{ flex: 1, height: 4, background: "var(--line)", borderRadius: 2, overflow: "hidden" }}>
              <div style={{ width: `${((current + 1) / questions.length) * 100}%`, height: "100%", background: G, borderRadius: 2, transition: "width 0.3s" }} />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 13, fontWeight: 600, color: timeLeft <= 10 ? "#F04A4A" : "var(--text)" }}>
              <IconClock /> {timeLeft}s
            </div>
          </div>

          {/* Question */}
          <div style={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 12, padding: "20px 24px", marginBottom: 16 }}>
            <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 8 }}>{q.chapter}</div>
            <div style={{ fontSize: 15, fontWeight: 600, color: "var(--text)", lineHeight: 1.6 }}>{q.question}</div>
          </div>

          {/* Options */}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {q.options.map((opt, idx) => {
              const isCorrect = idx === q.correct;
              const isSelected = idx === selected;
              let bg = "var(--card)", border = "var(--line)", color = "var(--text)";
              if (selected !== null) {
                if (isCorrect) { bg = "#EEFBF3"; border = "#22C77A"; color = "#22C77A"; }
                else if (isSelected) { bg = "#FEF0EE"; border = "#F04A4A"; color = "#F04A4A"; }
              }
              return (
                <div key={idx} onClick={() => handleAnswer(idx)}
                  role="button" tabIndex={selected !== null ? -1 : 0}
                  onKeyDown={(e) => {
                    if (selected !== null) return;
                    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleAnswer(idx); }
                    else if (e.key === "ArrowDown" || e.key === "ArrowRight") e.currentTarget.parentElement?.children[(idx + 1) % q.options.length]?.focus();
                    else if (e.key === "ArrowUp" || e.key === "ArrowLeft") e.currentTarget.parentElement?.children[(idx + q.options.length - 1) % q.options.length]?.focus();
                  }}
                  style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", borderRadius: 10, border: `1px solid ${border}`, background: bg, cursor: selected !== null ? "default" : "pointer", fontSize: 13.5, color, fontWeight: 500, transition: "all 0.15s" }}>
                  <div style={{ width: 24, height: 24, borderRadius: 6, border: `1px solid ${border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
                    {selected !== null && isCorrect ? <IconCheck /> : selected !== null && isSelected ? <IconX /> : String.fromCharCode(65 + idx)}
                  </div>
                  {opt}
                </div>
              );
            })}
          </div>

          {selected !== null && q.explanation && (
            <div style={{ marginTop: 14, padding: "12px 16px", borderRadius: 8, background: "var(--paper)", border: "1px solid var(--line)", fontSize: 12.5, color: "var(--text-muted)", lineHeight: 1.6 }}>
              {q.explanation}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- RESULT PHASE ---
  if (step === "result") {
    const pct = Math.round((score / questions.length) * 100);
    const ptsPerQ = POINTS_PER_Q[selectedDifficulty] || 10;
    const pts = score * ptsPerQ;
    const getMessage = (p) => {
      if (p >= 90) return "Excellent!";
      if (p >= 70) return "Good Job!";
      if (p >= 50) return "Keep Studying!";
      return "Needs Improvement";
    };

    return (
      <div className="mcq-card">
        <div className="mcq-content">
          <div className="mcq-topbar">
            <div className="mcq-identity">
              <div className="mcq-avatar">{initials}</div>
              <div>
                <h1>MCQ Practice</h1>
                <div className="mcq-tag-row">
                  <span className="mcq-tag">{user.board}</span>
                  <span className="mcq-tag">Class {user.grade}</span>
                </div>
              </div>
            </div>
            <button className="mcq-home-btn" onClick={() => onHome ? onHome() : (onNavigate?.("home") || reset())}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M15 6l-6 6 6 6" /></svg>
              Home
            </button>
          </div>

          <div style={{ textAlign: "center", marginBottom: 24 }}>
            <GradeCircle pct={pct} />
            <div style={{ fontSize: 20, fontWeight: 800, color: "var(--text)", marginTop: 14 }}>{getMessage(pct)}</div>
            <div style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 4 }}>{selectedSubject} · {selectedClass}th · {selectedDifficulty} ({ptsPerQ} pts/q)</div>
          </div>

          {shortfall > 0 && (
            <div style={{ background: "#FFF8E1", border: "1px solid #F5E6B8", borderRadius: 10, padding: "10px 14px", marginBottom: 16, fontSize: 12, color: "#8A6D1A", textAlign: "center" }}>
              The AI and your question bank only had {questions.length} of {selectedCount} questions for this selection — a shorter quiz, scored the same way.
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 20 }}>
            {[
              { label: "Correct", value: score, color: "#22C77A", bg: "#EEFBF3" },
              { label: "Wrong", value: questions.length - score, color: "#F04A4A", bg: "#FEF0EE" },
              { label: "Points", value: `+${pts}`, color: "#F5A623", bg: "#FFF8E1" },
            ].map((s) => (
              <div key={s.label} style={{ background: s.bg, borderRadius: 10, padding: "14px 12px", textAlign: "center" }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: s.color }}>{s.value}</div>
                <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>{s.label}</div>
              </div>
            ))}
          </div>

          <div style={{ background: "#FFF8E1", border: "1px solid #F5E6B8", borderRadius: 10, padding: "12px 16px", marginBottom: 20, display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 18 }}>{String.fromCodePoint(0x1F3C6)}</span>
            <div>
              {saveStatus === "error" ? (
                <div style={{ fontSize: 13, fontWeight: 600, color: "#F04A4A" }}>Couldn't save your result. Please try again.</div>
              ) : saveStatus === "guest" ? (
                <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-muted)" }}>Practice mode — sign in to save your score and points.</div>
              ) : saveStatus === "saving" ? (
                <div style={{ fontSize: 13, fontWeight: 600, color: "#F5A623" }}>+{pts} points saving...</div>
              ) : (
                <div style={{ fontSize: 13, fontWeight: 600, color: "#F5A623" }}>+{pts} points added to Leaderboard!</div>
              )}
            </div>
          </div>

          <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text)", marginBottom: 12 }}>Review Answers</div>
          {answers.map((a, i) => (
            <div key={i} style={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 10, padding: "14px 16px", marginBottom: 10 }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 8 }}>
                <div style={{ width: 20, height: 20, borderRadius: 4, background: a.selected === a.correct ? "#EEFBF3" : "#FEF0EE", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}>
                  {a.selected === a.correct ? <IconCheck /> : <IconX />}
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)" }}>Q{i + 1}. {a.question}</div>
              </div>
              <div style={{ marginLeft: 28, fontSize: 12, lineHeight: 1.6 }}>
                <div style={{ color: "#22C77A", marginBottom: 2 }}>&#10003; {a.options[a.correct]}</div>
                {a.selected !== a.correct && a.selected !== null && (
                  <div style={{ color: "#F04A4A", marginBottom: 2 }}>&#10007; Your answer: {a.options[a.selected]}</div>
                )}
                {a.explanation && <div style={{ color: "var(--text-muted)", marginTop: 4 }}>{a.explanation}</div>}
              </div>
            </div>
          ))}

          <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 20 }}>
            <div onClick={reset} style={{ padding: "10px 20px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--card)", color: "var(--text)", fontSize: 13, fontWeight: 500, cursor: "pointer" }}>
              Try another subject
            </div>
            <div onClick={() => startQuiz()} style={{ padding: "10px 20px", borderRadius: 8, background: G, color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
              Retry {selectedSubject}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- GENERATING PHASE ---
  if (step === "generating") {
    return (
      <div className="mcq-card">
        <div className="mcq-content" style={{ padding: 0 }}>
          <MascotLoader
            subject={selectedSubject}
            difficulty={selectedDifficulty}
            total={genTotal}
            generated={genDone}
            statusText={genText}
            progressPercent={genProgress}
            onCancel={cancelGeneration}
          />
        </div>
      </div>
    );
  }

  // --- SETUP STEPS (class / subject / difficulty / count) ---
  const SUBJECT_CHIPS = subjects.map(s => ({ name: s.name || s, icon: SUBJECT_ICONS[s.name || s] || "\uD83D\uDCDA" }));

  return (
    <div className="mcq-card" style={{ "--ac": MCQ_MODELS[selectedModel].color }}>
      {/* Top strip */}
      <div className="mcq-top-strip">
        <span className="mcq-strip-label">SUBJECTS COVERED</span>
        <div className="mcq-subject-chips">
          {SUBJECT_CHIPS.map((s) => (
            <span className="mcq-chip" key={s.name}>
              <span>{s.icon}</span> {s.name}
            </span>
          ))}
        </div>
      </div>

      <div className="mhead">
        <h2>Build your quiz</h2>
        <div className="by">
          Questions by
          <div className="dd" ref={modelPillRef}>
            <button
              type="button"
              onClick={() => setModelMenuOpen((v) => !v)}
              aria-haspopup="listbox"
              aria-expanded={modelMenuOpen}
            >
              {MCQ_MODELS[selectedModel].name}
              <Icon n="chev" />
            </button>
            <div className={`menu${modelMenuOpen ? " o" : ""}`} ref={modelMenuRef} role="listbox">
              {Object.entries(MCQ_MODELS).map(([key, m]) => (
                <button
                  key={key}
                  type="button"
                  className={selectedModel === key ? "on" : ""}
                  onClick={() => chooseModel(key)}
                >
                  <span style={{ color: m.color }}>{m.name}</span>
                  <small>{m.desc}</small>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Stepper */}
      <div className="stp" data-n={STEPS.length}>
        {STEPS.map((label, i) => {
          const num = i + 1;
          const isActive = num === currentStepNum;
          const isDone = num < currentStepNum;
          return (
            <div
              className={`sp${isActive ? " on" : ""}${isDone ? " dn" : ""}`}
              key={label}
              onClick={isDone ? () => setStep(STEP_ID[label]) : undefined}
            >
              <i>{isDone ? "\u2713" : num}</i>
              <span>{label}</span>
            </div>
          );
        })}
      </div>

      <div className="mbody">
        <div className="q">
          {/* Step 1: Class */}
          {step === "class" && (
            <>
              <h3>Step 1 — <b>Select your class</b></h3>
              <div className="opts">
                {["9", "10", "11", "12"].map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={`op${selectedClass === g ? " on" : ""}`}
                    onClick={() => { setSelectedClass(g); setSelectedStream(null); setSelectedSubject(null); setStep(parseInt(g) >= 11 ? "stream" : "subject"); }}
                  >
                    <div>
                      <b>{g}th</b>
                      <span>{g === user.grade ? "Your current class" : `Grade ${g}`}</span>
                    </div>
                    <span className="ar"><Arrow /></span>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Step 2 (11/12 only): Stream */}
          {step === "stream" && (
            <>
              <h3>Step 2 — <b>Select your stream</b></h3>
              <div className="opts">
                {STREAMS.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    className={`op${selectedStream === st.id ? " on" : ""}`}
                    onClick={() => { setSelectedStream(st.id); setStep("subject"); }}
                  >
                    <div>
                      <b>{st.label}</b>
                      <span>{st.emoji} {st.desc}</span>
                    </div>
                    <span className="ar"><Arrow /></span>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Step 3: Subject */}
          {step === "subject" && (
            <>
              <h3>Step {(needsStream ? 3 : 2)} — <b>Select subject</b></h3>
              <div className="opts s3">
                {subjects.map((s) => {
                  const name = s.name || s;
                  return (
                    <button
                      key={name}
                      type="button"
                      className={`op sm${selectedSubject === name ? " on" : ""}`}
                      style={{ "--c": SUBJECT_COLORS[name] || "#7C5CFF" }}
                      onClick={() => { setSelectedSubject(name); setStep("difficulty"); }}
                    >
                      <b>{name}</b>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Step 4 (or 3): Difficulty */}
          {step === "difficulty" && (
            <>
              <h3>Step {(needsStream ? 4 : 3)} — <b>Select difficulty</b></h3>
              <div className="opts s3">
                {DIFFICULTY_OPTIONS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className={`op${selectedDifficulty === d.id ? " on" : ""}`}
                    onClick={() => { setSelectedDifficulty(d.id); setStep("count"); }}
                  >
                    <div>
                      <b style={{ color: d.color }}>{d.label}</b>
                      <span>{d.desc}</span>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Step 5 (or 4): Count */}
          {step === "count" && (
            <>
              <h3>Step {(needsStream ? 5 : 4)} — <b>Number of questions</b></h3>
              {genError && (
                <div style={{ background: "#FEF0EE", border: "1px solid #F5C6C0", borderRadius: 10, padding: "10px 14px", marginBottom: 14, fontSize: 12.5, fontWeight: 500, color: "#F04A4A" }}>
                  {genError}
                </div>
              )}
              <div className="opts s4">
                {QUESTION_COUNTS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`op${selectedCount === n ? " on" : ""}`}
                    onClick={() => { setSelectedCount(n); startQuiz(n); }}
                  >
                    <div>
                      <b>{n}</b>
                      <span>questions</span>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}

          {step !== "class" && (
            <button type="button" className="back" onClick={() => setStep(STEP_BACK[step] || "class")}>
              ← Back
            </button>
          )}
        </div>

        {/* Live summary */}
        <div className="sumy">
          <h4>Your quiz so far</h4>
          {summaryItems.map((s) => (
            <div className="sr" key={s.label}>
              <span>{s.label}</span>
              <b className={s.value ? "" : "no"}>{s.value || "Not set"}</b>
            </div>
          ))}
          <p>
            {selectedClass && selectedSubject && selectedDifficulty && selectedCount
              ? "All set — your quiz starts as soon as you pick a question count."
              : selectedClass
                ? "Great, pick a subject next!"
                : "Pick a class to continue — each choice fills in here as you go."}
          </p>
        </div>
      </div>

      {/* Footer tip */}
      <div className="mcq-footer">
        <div className="mcq-footer-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.5.5.8 1.1.8 1.8V16h6.4v-.7c0-.7.3-1.3.8-1.8A6 6 0 0012 3z" />
          </svg>
        </div>
        <div className="mcq-footer-text">
          <strong>{tip.title}</strong>
          <span>{tip.text}</span>
        </div>
      </div>
    </div>
  );
}
