// src/Subjects.jsx — Exact design from provided files + real curriculum data
import { useState } from "react";
import { getSubjectsForUser, getChaptersForSubject } from "./curriculum";
import "./Subjects.css";

const SUBJECT_META = {
  "Mathematics": { emoji: "📐", color: "#f59e0b", bg: "#fff3e0" },
  "Physics": { emoji: "⚡", color: "#6c63ff", bg: "#eef0ff" },
  "Chemistry": { emoji: "🧪", color: "#22b573", bg: "#e9fbf2" },
  "Biology": { emoji: "🧬", color: "#14b8a6", bg: "#e8fbf9" },
  "English": { emoji: "📖", color: "#ef4453", bg: "#fdeef0" },
  "Urdu": { emoji: "✏️", color: "#ec4899", bg: "#fce7f3" },
  "Islamiyat": { emoji: "☪️", color: "#8b5cf6", bg: "#f3eefe" },
  "Pakistan Studies": { emoji: "🇵🇰", color: "#06b6d4", bg: "#cffafe" },
  "Sindhi": { emoji: "🪶", color: "#0d9488", bg: "#e6fffb" },
  "Computer Science": { emoji: "💻", color: "#3b82f6", bg: "#eaf2ff" },
  "Economics": { emoji: "📈", color: "#10b981", bg: "#ecfdf5" },
  "Statistics": { emoji: "📊", color: "#f97316", bg: "#fff7ed" },
  "Accounting": { emoji: "📒", color: "#6366f1", bg: "#eef2ff" },
};

const GRADES = ["9th", "10th", "11th", "12th"];

function tierFor(score) {
  if (score >= 80) return "hot";
  if (score >= 65) return "medium";
  return "low";
}

const TIER_META = {
  hot: { label: "Hot Topics", icon: "🔥" },
  medium: { label: "Medium", icon: "🟡" },
  low: { label: "Low", icon: "🟢" },
};

function HeatDots({ score, tier }) {
  const filled = Math.round(score / 20);
  return (
    <div className="sub-heat-dots">
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={`sub-heat-dot ${i < filled ? `filled ${tier}` : ""}`} />
      ))}
    </div>
  );
}

export default function Subjects({ user, onHome }) {
  const userGrade = String(user?.grade || "9");
  const [activeGrade, setActiveGrade] = useState(
    GRADES.includes(`${userGrade}th`) ? `${userGrade}th` : GRADES[0]
  );
  const [selectedId, setSelectedId] = useState(null);

  const gradeNum = activeGrade.replace("th", "");
  const subjectNames = getSubjectsForUser(gradeNum, user?.stream) || [];

  // Build subject data with real chapters and freq scores
  const SUBJECTS = subjectNames.map((name) => {
    const s = typeof name === "string" ? name : name.name || name;
    const chapters = getChaptersForSubject(s, gradeNum) || [];
    const meta = SUBJECT_META[s] || { emoji: "📚", color: "#6c63ff", bg: "#eef2ff" };
    return {
      id: s.toLowerCase().replace(/\s+/g, ""),
      name: s,
      ...meta,
      chapters: chapters.map((c) => ({ name: c.name, score: c.freq || 50 })),
    };
  });

  const selected = SUBJECTS.find((s) => s.id === selectedId || s.name === selectedId);

  // ---------- Chapter drilldown view ----------
  if (selected) {
    const tiers = { hot: [], medium: [], low: [] };
    selected.chapters.forEach((c) => tiers[tierFor(c.score)].push(c));

    return (
      <div className="sub-content">
        <div className="sub-header">
          <button className="sub-back-btn sub-drill-back" onClick={() => setSelectedId(null)} aria-label="Go back">←</button>
          <h1 className="sub-title">{selected.emoji} {selected.name} — {activeGrade}</h1>
        </div>

        {["hot", "medium", "low"].map((tier) => {
          if (tiers[tier].length === 0) return null;
          const meta = TIER_META[tier];
          return (
            <div className="sub-section" key={tier}>
              <p className={`sub-section-heading ${tier}`}>
                {meta.icon} {meta.label} ({tiers[tier].length})
              </p>
              {tiers[tier].map((c) => (
                <div className={`sub-chapter-row ${tier}`} key={c.name}>
                  <div>
                    <p className="sub-chapter-name">{c.name}</p>
                    <p className="sub-chapter-score">Exam frequency: {c.score}%</p>
                  </div>
                  <HeatDots score={c.score} tier={tier} />
                </div>
              ))}
            </div>
          );
        })}
      </div>
    );
  }

  // ---------- Subjects grid view ----------
  return (
    <div className="sub-content">
      <div className="sub-header">
        <button className="sub-back-btn" onClick={onHome} aria-label="Go home">←</button>
        <h1 className="sub-title">📚 Subjects</h1>
      </div>

      <div className="sub-grade-tabs">
        {GRADES.map((g) => (
          <button
            key={g}
            className={`sub-grade-tab ${g === activeGrade ? "active" : ""}`}
            onClick={() => { setActiveGrade(g); setSelectedId(null); }}
          >
            {g}
          </button>
        ))}
      </div>

      <p className="sub-legend">
        {SUBJECTS.length} subjects — grouped by exam priority. Tap one to see its chapters.
      </p>

      <div className="sub-grid">
        {SUBJECTS.map((s) => (
          <div key={s.id} className="sub-card" onClick={() => setSelectedId(s.id)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setSelectedId(s.id); }}>
            <div className="sub-icon" style={{ background: s.bg }}>{s.emoji}</div>
            <p className="sub-name">{s.name}</p>
            <p className="sub-count" style={{ color: s.color }}>{s.chapters.length} chapters</p>
          </div>
        ))}
      </div>
    </div>
  );
}
