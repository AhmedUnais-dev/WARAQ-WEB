import { useState } from "react";
import { getSubjectsForUser, getChaptersForSubject } from "./curriculum";
import "./Subjects.css";

const TIERS = {
  hot: { label: "Hot", bg: "#FFE8D9", fg: "#C2410C" },
  medium: { label: "Medium", bg: "#FEF3C7", fg: "#B45309" },
  low: { label: "Low", bg: "#E5E7EB", fg: "#4B5563" },
};

function tierFromFreq(freq) {
  if (freq >= 88) return "hot";
  if (freq >= 78) return "medium";
  return "low";
}

// Subject icons (SVG paths) and chip colors
const SUBJECT_STYLES = {
  "Mathematics": { chip: { bg: "#EDE9FE", fg: "#7C3AED" }, icon: <path d="M4 4l16 16M20 4L4 20M4 4h6v6" /> },
  "Physics": { chip: { bg: "#FFE8D9", fg: "#EA580C" }, icon: (<><circle cx="12" cy="12" r="1.6" /><ellipse cx="12" cy="12" rx="9" ry="3.6" /><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)" /><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)" /></>) },
  "Chemistry": { chip: { bg: "#CCFBF1", fg: "#0D9488" }, icon: <path d="M9 3v6.2L4.5 18a2 2 0 001.8 3h11.4a2 2 0 001.8-3L15 9.2V3M9 3h6" /> },
  "Biology": { chip: { bg: "#DCFCE7", fg: "#16A34A" }, icon: (<><path d="M5 21c9-1 13-8 13-17-9 0-13 8-13 17z" /><path d="M8 18c3-4 5-7 6-11" /></>) },
  "English": { chip: { bg: "#FCE7F3", fg: "#DB2777" }, icon: (<><path d="M4 5.5A2.5 2.5 0 016.5 3H12v18H6.5A2.5 2.5 0 014 18.5v-13z" /><path d="M20 5.5A2.5 2.5 0 0017.5 3H12v18h5.5a2.5 2.5 0 002.5-2.5v-13z" /></>) },
  "Urdu": { chip: { bg: "#FEF3C7", fg: "#D97706" }, icon: <path d="M4 20l14-14M14 4h6v6" /> },
  "Islamiyat": { chip: { bg: "#E0E7FF", fg: "#4F46E5" }, icon: <path d="M12 3l2.2 4.6L19 8.3l-3.5 3.4.8 4.8L12 14.3 7.7 16.5l.8-4.8L5 8.3l4.8-.7z" /> },
  "Computer Science": { chip: { bg: "#DBEAFE", fg: "#2563EB" }, icon: (<><rect x="3" y="4" width="18" height="12" rx="1" /><path d="M8 20h8M12 16v4" /></>) },
  "Pakistan Studies": { chip: { bg: "#CFFAFE", fg: "#0891B2" }, icon: <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" /> },
  "Economics": { chip: { bg: "#D1FAE5", fg: "#059669" }, icon: <><path d="M12 1v22M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" /></> },
  "Statistics": { chip: { bg: "#FEF3C7", fg: "#D97706" }, icon: <><path d="M18 20V10M12 20V4M6 20v-6" /></> },
};

function SubjectCard({ subject, index, isOpen, onToggle, chapters, freq }) {
  const tier = TIERS[tierFromFreq(freq)];
  const style = SUBJECT_STYLES[subject] || { chip: { bg: "#F1F2F6", fg: "#6B7280" }, icon: <path d="M4 19.5A2.5 2.5 0 016.5 17H20M4 4.5A2.5 2.5 0 016.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15z" /> };

  return (
    <div className={`subject-card${isOpen ? " open" : ""}`}>
      <div className="card-top" onClick={onToggle}>
        <div className="icon-chip" style={{ background: style.chip.bg, color: style.chip.fg }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {style.icon}
          </svg>
        </div>
        <div className="rank-badge">{String(index + 1).padStart(2, "0")}</div>
      </div>

      <div className="card-body" onClick={onToggle}>
        <div className="subj-name-row">
          <span className="subj-name">{subject}</span>
        </div>
        <div className="subj-meta">{chapters.length} chapters</div>

        <div className="tier-row">
          <span className="tier-pill" style={{ background: tier.bg, color: tier.fg }}>
            {tier.label}
          </span>
          <div className="tier-track">
            <div className="tier-fill" style={{ width: `${freq}%`, background: tier.fg }} />
          </div>
        </div>

        <button className="expand-toggle" aria-label="Toggle chapters">
          <span>Chapters</span>
          <svg className="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </div>

      <div className="chapters-panel">
        <div className="chapters-inner">
          {chapters.map((c, idx) => (
            <div className="chap-row" key={idx}>
              <span className="chap-num">{idx + 1}</span>
              <span className="chap-name">{c.name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Subjects({ user, onNavigate, onHome }) {
  const [openIndex, setOpenIndex] = useState(null);
  const toggle = (i) => setOpenIndex((prev) => (prev === i ? null : i));

  const initials = (user.name || "Student").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  // Build subject data from curriculum
  // Use MIN frequency to differentiate — shows which subjects have weaker chapters
  const subjects = getSubjectsForUser(user.grade, user.stream);
  const subjectData = subjects.map((s) => {
    const name = s.name || s;
    const chapters = getChaptersForSubject(name, user.grade) || [];
    if (chapters.length === 0) return { name, chapters, freq: 50 };
    const freqs = chapters.map((c) => c.freq || 50);
    const minFreq = Math.min(...freqs);
    return { name, chapters, freq: minFreq };
  }).sort((a, b) => b.freq - a.freq);

  const totalChapters = subjectData.reduce((sum, s) => sum + s.chapters.length, 0);
  const hotCount = subjectData.filter((s) => tierFromFreq(s.freq) === "hot").length;
  const mediumCount = subjectData.filter((s) => tierFromFreq(s.freq) === "medium").length;
  const topSubject = subjectData[0];

  return (
    <div className="subjects-page">
      <header className="topbar">
        <div className="identity">
          <div className="avatar">{initials}</div>
          <div>
            <div className="page-title">Subjects</div>
            <div className="pills">
              <span className="pill">{user.board}</span>
              <span className="pill">Class {user.grade}</span>
            </div>
          </div>
        </div>
        <button className="home-btn" onClick={() => onHome?.() || onNavigate?.("home")}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
          Home
        </button>
      </header>

      <p className="lede">
        <b>{subjectData.length} subjects</b> — grouped by exam priority. Tap one to see its chapters.
      </p>

      <section className="hero-panel">
        <div className="hero-left">
          <div className="eyebrow">Grouped by exam priority</div>
          <h2>{topSubject.name} tops the Hot list</h2>
          <p>Priority reflects how often each subject's topics appeared across the last five years of {user.board} past papers.</p>
        </div>
        <div className="hero-stats">
          <div className="stat">
            <div className="stat-num">{totalChapters}</div>
            <div className="stat-label">Chapters</div>
          </div>
          <div className="stat">
            <div className="stat-num" style={{ color: TIERS.hot.fg }}>{hotCount}</div>
            <div className="stat-label">Hot</div>
          </div>
          <div className="stat">
            <div className="stat-num" style={{ color: TIERS.medium.fg }}>{mediumCount}</div>
            <div className="stat-label">Medium</div>
          </div>
        </div>
      </section>

      <div className="subject-grid">
        {subjectData.map((s, i) => (
          <SubjectCard
            key={s.name}
            subject={s.name}
            index={i}
            isOpen={openIndex === i}
            onToggle={() => toggle(i)}
            chapters={s.chapters}
            freq={s.freq}
          />
        ))}
      </div>
    </div>
  );
}
