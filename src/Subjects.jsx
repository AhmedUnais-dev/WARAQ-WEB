// src/Subjects.jsx — Real curriculum data with new UI
import { useState } from "react";
import { getSubjectsForUser, getChaptersForSubject } from "./curriculum";
import "./Subjects.css";

const SUBJECT_META = {
  "Mathematics": { emoji: "📐", color: "#f59e0b", bg: "#fff3e0" },
  "Physics": { emoji: "⚡", color: "#f59e0b", bg: "#fff3e0" },
  "Chemistry": { emoji: "🧪", color: "#22b573", bg: "#e9fbf2" },
  "Biology": { emoji: "🧬", color: "#ef4453", bg: "#fdeef0" },
  "English": { emoji: "📖", color: "#3b82f6", bg: "#eaf2ff" },
  "Urdu": { emoji: "✏️", color: "#ef4453", bg: "#fdeef0" },
  "Islamiyat": { emoji: "☪️", color: "#8b5cf6", bg: "#f3eefe" },
  "Pakistan Studies": { emoji: "🇵🇰", color: "#14b8a6", bg: "#e8fbf9" },
  "Computer Science": { emoji: "💻", color: "#3b82f6", bg: "#eaf2ff" },
  "Economics": { emoji: "📈", color: "#10b981", bg: "#ecfdf5" },
  "Statistics": { emoji: "📊", color: "#f97316", bg: "#fff7ed" },
  "Accounting": { emoji: "📒", color: "#6366f1", bg: "#eef2ff" },
  "Business Mathematics": { emoji: "🔢", color: "#f59e0b", bg: "#fff3e0" },
  "Commercial Geography": { emoji: "🌍", color: "#14b8a6", bg: "#e8fbf9" },
  "Banking & Business Statistics": { emoji: "🏦", color: "#3b82f6", bg: "#eaf2ff" },
};

const GRADES = ["9th", "10th", "11th", "12th"];

function tierFor(freq) {
  if (freq >= 80) return "hot";
  if (freq >= 65) return "medium";
  return "low";
}

const TIER_META = {
  hot: { label: "Hot Topics", icon: "🔥" },
  medium: { label: "Medium", icon: "🟡" },
  low: { label: "Low", icon: "🟢" },
};

function HeatDots({ score, tier }) {
  const filled = Math.max(1, Math.round(score / 20));
  return (
    <div className="sub-heat-dots">
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={`sub-heat-dot ${i < filled ? `filled ${tier}` : ""}`} />
      ))}
    </div>
  );
}

export default function Subjects({ user, onNavigate, onHome }) {
  const userGrade = String(user?.grade || "9");
  const [activeGrade, setActiveGrade] = useState(
    GRADES.includes(`${userGrade}th`) ? `${userGrade}th` : GRADES[0]
  );
  const [selectedId, setSelectedId] = useState(null);

  const gradeNum = activeGrade.replace("th", "");
  const subjects = getSubjectsForUser(gradeNum, user?.stream) || [];
  const selected = selectedId ? subjects.find((s) => s === selectedId || s.name === selectedId) : null;

  // Build subject data with chapters and freq scores
  const subjectData = subjects.map((name) => {
    const s = typeof name === "string" ? name : name.name || name;
    const chapters = getChaptersForSubject(s, gradeNum) || [];
    const meta = SUBJECT_META[s] || { emoji: "📚", color: "#6c63ff", bg: "#eef2ff" };
    const avgFreq = chapters.length > 0
      ? Math.round(chapters.reduce((sum, c) => sum + (c.freq || 50), 0) / chapters.length)
      : 50;
    return { name: s, chapters, ...meta, avgFreq, tier: tierFor(avgFreq) };
  }).sort((a, b) => b.avgFreq - a.avgFreq);

  const totalChapters = subjectData.reduce((sum, s) => sum + s.chapters.length, 0);
  const hotCount = subjectData.filter((s) => s.tier === "hot").length;
  const mediumCount = subjectData.filter((s) => s.tier === "medium").length;
  const topSubject = subjectData[0];

  // ---------- Chapter drilldown view ----------
  if (selected) {
    const sData = subjectData.find((s) => s.name === selected) || subjectData[0];
    if (!sData) return null;

    const tiers = { hot: [], medium: [], low: [] };
    sData.chapters.forEach((c) => {
      const t = tierFor(c.freq || 50);
      tiers[t].push({ ...c, score: c.freq || 50 });
    });

    return (
      <div className="sub-content">
        <div className="sub-header">
          <button className="sub-back-btn" onClick={() => setSelectedId(null)}>←</button>
          <h1 className="sub-title">{sData.emoji} {sData.name} — {activeGrade}</h1>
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
        <button className="sub-back-btn" onClick={onHome}>←</button>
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
        {subjectData.length} subjects — grouped by exam priority. Tap one to see its chapters.
      </p>

      {/* Hero panel */}
      {topSubject && (
        <div className="sub-hero-panel">
          <div className="sub-hero-left">
            <div className="sub-hero-eyebrow">Grouped by exam priority</div>
            <h2 className="sub-hero-title">{topSubject.name} tops the Hot list</h2>
            <p className="sub-hero-desc">
              Priority reflects how often each subject's topics appeared across the last five years of {user?.board || "BSEK"} past papers.
            </p>
          </div>
          <div className="sub-hero-stats">
            <div className="sub-hero-stat">
              <div className="sub-hero-stat-num">{totalChapters}</div>
              <div className="sub-hero-stat-label">Chapters</div>
            </div>
            <div className="sub-hero-stat hot">
              <div className="sub-hero-stat-num">{hotCount}</div>
              <div className="sub-hero-stat-label">Hot</div>
            </div>
            <div className="sub-hero-stat medium">
              <div className="sub-hero-stat-num">{mediumCount}</div>
              <div className="sub-hero-stat-label">Medium</div>
            </div>
          </div>
        </div>
      )}

      <div className="sub-grid">
        {subjectData.map((s, i) => (
          <div key={s.name} className="sub-card" onClick={() => setSelectedId(s.name)}>
            <div className="sub-card-top">
              <div className="sub-icon" style={{ background: s.bg }}>{s.emoji}</div>
              <div className="sub-rank-badge">{String(i + 1).padStart(2, "0")}</div>
            </div>
            <p className="sub-name">{s.name}</p>
            <p className="sub-count" style={{ color: s.color }}>{s.chapters.length} chapters</p>
            <div className="sub-tier-row">
              <span className={`sub-tier-pill ${s.tier}`}>{s.tier === "hot" ? "🔥 Hot" : s.tier === "medium" ? "🟡 Medium" : "🟢 Low"}</span>
              <div className="sub-tier-track">
                <div className="sub-tier-fill" style={{ width: `${s.avgFreq}%`, background: s.tier === "hot" ? "#ef4453" : s.tier === "medium" ? "#f59e0b" : "#22b573" }} />
              </div>
            </div>
            <div className="sub-expand-toggle">Chapters <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 9l6 6 6-6" /></svg></div>
          </div>
        ))}
      </div>
    </div>
  );
}
