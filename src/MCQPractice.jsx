import { useState, useEffect, useRef } from "react";
import { T, G, IconClock, IconCheck, IconX } from "./theme";
import { getSubjectsForUser, getChaptersForSubject } from "./curriculum";

// Gemini -> Groq -> pool fallback for MCQ generation
async function generateMCQ(subject, chapter, grade) {
  const prompt = `Generate exactly 1 multiple choice question for a Class ${grade} Sindh Board student on the topic "${chapter}" in ${subject}. Return ONLY valid JSON with this exact format: {"question":"...","options":["A)...","B)...","C)...","D)..."],"correct":0,"explanation":"..."} where correct is the 0-based index of the right answer. No markdown, no extra text.`;

  // Try Gemini
  try {
    const key = import.meta.env.VITE_GEMINI_KEY;
    if (key) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
          signal: AbortSignal.timeout(5000),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text.replace(/```json\n?/g, "").replace(/```/g, "").trim());
          if (parsed.question && parsed.options?.length === 4) return { ...parsed, source: "gemini" };
        }
      }
    }
  } catch (e) { /* try groq */ }

  // Try Groq
  try {
    const key = import.meta.env.VITE_GROQ_KEY;
    if (key) {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.8,
          max_tokens: 512,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data.choices?.[0]?.message?.content;
        if (text) {
          const parsed = JSON.parse(text.replace(/```json\n?/g, "").replace(/```/g, "").trim());
          if (parsed.question && parsed.options?.length === 4) return { ...parsed, source: "groq" };
        }
      }
    }
  } catch (e) { /* use pool */ }

  // Fallback: pull from local pool
  return null;
}

// Local question pool stored in localStorage
function getPool() {
  try {
    return JSON.parse(localStorage.getItem("waraq_mcq_pool") || "[]");
  } catch { return []; }
}

function saveToPool(q) {
  const pool = getPool();
  // Avoid exact duplicates
  if (!pool.some((p) => p.question === q.question)) {
    pool.push({ ...q, savedAt: Date.now() });
    localStorage.setItem("waraq_mcq_pool", JSON.stringify(pool));
  }
}

function getFromPool(subject, chapter) {
  const pool = getPool();
  const filtered = pool.filter((q) => q.subject === subject && q.chapter === chapter);
  if (filtered.length === 0) {
    // Try same subject, any chapter
    return pool.filter((q) => q.subject === subject);
  }
  return filtered;
}

function pickRandom(arr, n) {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}

export default function MCQPractice({ user }) {
  const [phase, setPhase] = useState("select"); // select | quiz | result
  const [subject, setSubject] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [generating, setGenerating] = useState(false);
  const timerRef = useRef(null);
  const subjects = getSubjectsForUser(user.grade, user.stream);

  const QUIZ_LENGTH = 10;

  // Timer
  useEffect(() => {
    if (phase !== "quiz") return;
    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          // Auto move to next
          setTimeout(() => nextQuestion(), 500);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [phase, current]);

  const startQuiz = async (sub) => {
    setSubject(sub);
    setGenerating(true);
    setPhase("quiz");
    setCurrent(0);
    setScore(0);
    setSelected(null);

    const chapters = getChaptersForSubject(sub, user.grade);
    const generated = [];

    // Try to generate QUIZ_LENGTH questions
    for (let i = 0; i < QUIZ_LENGTH; i++) {
      const ch = chapters[i % chapters.length];
      const q = await generateMCQ(sub, ch.name, user.grade);
      if (q) {
        q.subject = sub;
        q.chapter = ch.name;
        generated.push(q);
        saveToPool(q); // Auto-save to pool
      }
    }

    // If not enough generated, fill from pool
    if (generated.length < QUIZ_LENGTH) {
      const poolQs = getFromPool(sub, chapters[0]?.name || sub);
      const needed = QUIZ_LENGTH - generated.length;
      const extra = pickRandom(poolQs, needed);
      generated.push(...extra);
    }

    // If still not enough, use fallback questions
    while (generated.length < 5) {
      generated.push({
        question: `Sample question for ${sub} — review your textbook for this topic.`,
        options: ["Option A", "Option B", "Option C", "Option D"],
        correct: 0,
        explanation: "Please study this topic from your textbook.",
        subject: sub,
        chapter: chapters[0]?.name || "General",
        source: "fallback",
      });
    }

    setQuestions(pickRandom(generated, Math.min(QUIZ_LENGTH, generated.length)));
    setGenerating(false);
    setTimeLeft(30);
  };

  const nextQuestion = () => {
    clearInterval(timerRef.current);
    setSelected(null);
    setTimeLeft(30);
    if (current + 1 >= questions.length) {
      setPhase("result");
    } else {
      setCurrent((prev) => prev + 1);
    }
  };

  const handleAnswer = (idx) => {
    if (selected !== null) return; // Already answered
    clearInterval(timerRef.current);
    setSelected(idx);
    if (idx === questions[current].correct) setScore((prev) => prev + 1);
    setTimeout(() => nextQuestion(), 1500);
  };

  // Select phase
  if (phase === "select") {
    return (
      <div>
        <div style={{ fontSize: 13, color: T.sub, marginBottom: 16 }}>Pick a subject to start a {QUIZ_LENGTH}-question quiz</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10 }}>
          {subjects.map((s) => (
            <div
              key={s}
              onClick={() => startQuiz(s)}
              style={{
                background: T.card, border: `1px solid ${T.border}`, borderRadius: 10, padding: "16px 18px",
                cursor: "pointer", transition: "border-color 0.15s",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = T.primary; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = T.border; }}
            >
              <div style={{ fontSize: 14, fontWeight: 700, color: T.text }}>{s}</div>
              <div style={{ fontSize: 11.5, color: T.sub, marginTop: 4 }}>Start quiz →</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Generating
  if (generating) {
    return (
      <div style={{ textAlign: "center", padding: 60 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: T.text }}>Generating questions...</div>
        <div style={{ fontSize: 12, color: T.sub, marginTop: 6 }}>Preparing your {subject} quiz</div>
        <div style={{ width: 200, height: 4, background: T.bg, borderRadius: 2, margin: "16px auto", overflow: "hidden" }}>
          <div style={{ width: "60%", height: "100%", background: G, borderRadius: 2, animation: "pulse 1.5s infinite" }} />
        </div>
      </div>
    );
  }

  // Result phase
  if (phase === "result") {
    const pct = Math.round((score / questions.length) * 100);
    return (
      <div style={{ maxWidth: 480, margin: "0 auto", textAlign: "center", padding: "40px 0" }}>
        <div style={{ fontSize: 48, fontWeight: 800, color: pct >= 70 ? T.success : T.danger }}>{pct}%</div>
        <div style={{ fontSize: 16, fontWeight: 600, color: T.text, marginTop: 8 }}>
          {score}/{questions.length} correct
        </div>
        <div style={{ fontSize: 13, color: T.sub, marginTop: 4 }}>
          {pct >= 90 ? "Excellent work!" : pct >= 70 ? "Good job!" : pct >= 50 ? "Keep practicing!" : "Review the topic and try again."}
        </div>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 24 }}>
          <div onClick={() => { setPhase("select"); setSubject(null); }} style={{ padding: "10px 20px", borderRadius: 8, border: `1px solid ${T.border}`, background: "#fff", color: T.text, fontSize: 13, fontWeight: 500, cursor: "pointer" }}>
            Try another subject
          </div>
          <div onClick={() => { setCurrent(0); setScore(0); setSelected(null); setPhase("quiz"); setTimeLeft(30); }} style={{ padding: "10px 20px", borderRadius: 8, background: G, color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
            Retry {subject}
          </div>
        </div>
      </div>
    );
  }

  // Quiz phase
  const q = questions[current];
  if (!q) return null;

  return (
    <div style={{ maxWidth: 600 }}>
      {/* Progress bar */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
        <div style={{ fontSize: 12, color: T.sub, fontWeight: 500, minWidth: 60 }}>
          {current + 1}/{questions.length}
        </div>
        <div style={{ flex: 1, height: 4, background: T.bg, borderRadius: 2, overflow: "hidden" }}>
          <div style={{ width: `${((current + 1) / questions.length) * 100}%`, height: "100%", background: G, borderRadius: 2, transition: "width 0.3s" }} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 13, fontWeight: 600, color: timeLeft <= 10 ? T.danger : T.text }}>
          <IconClock /> {timeLeft}s
        </div>
      </div>

      {/* Question */}
      <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 12, padding: "20px 24px", marginBottom: 16 }}>
        <div style={{ fontSize: 11, color: T.sub, marginBottom: 8 }}>{q.chapter}</div>
        <div style={{ fontSize: 15, fontWeight: 600, color: T.text, lineHeight: 1.6 }}>{q.question}</div>
      </div>

      {/* Options */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {q.options.map((opt, idx) => {
          const isCorrect = idx === q.correct;
          const isSelected = idx === selected;
          let bg = T.card;
          let border = T.border;
          let color = T.text;
          if (selected !== null) {
            if (isCorrect) { bg = "#EEFBF3"; border = T.success; color = T.success; }
            else if (isSelected && !isCorrect) { bg = "#FEF0EE"; border = T.danger; color = T.danger; }
          }
          return (
            <div
              key={idx}
              onClick={() => handleAnswer(idx)}
              style={{
                display: "flex", alignItems: "center", gap: 12, padding: "14px 16px",
                borderRadius: 10, border: `1px solid ${border}`, background: bg, cursor: selected !== null ? "default" : "pointer",
                fontSize: 13.5, color, fontWeight: 500, transition: "all 0.15s",
              }}
            >
              <div style={{ width: 24, height: 24, borderRadius: 6, border: `1px solid ${border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
                {selected !== null && isCorrect ? <IconCheck /> : selected !== null && isSelected ? <IconX /> : String.fromCharCode(65 + idx)}
              </div>
              {opt}
            </div>
          );
        })}
      </div>

      {/* Explanation */}
      {selected !== null && (
        <div style={{ marginTop: 14, padding: "12px 16px", borderRadius: 8, background: "#F8F9FA", border: `1px solid ${T.border}`, fontSize: 12.5, color: T.sub, lineHeight: 1.6 }}>
          {q.explanation}
        </div>
      )}
    </div>
  );
}
