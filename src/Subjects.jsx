// src/Subjects.jsx — Nov 28 redesign grid + side detail panel.
// Real curriculum chapters with our heat dots and hot/medium/low grouping.
import { useState } from "react";
import { getSubjectsForUser, getChaptersForSubject } from "./curriculum";
import { Arrow, SubjectGlyph, useGrow } from "./WaraqShared";
import "./Subjects.css";

const SUBJECT_META = {
  "Mathematics": { emoji: "📐", color: "#F59E0B", bg: "#fff3e0" },
  "Physics": { emoji: "⚡", color: "#7C5CFF", bg: "#eef0ff" },
  "Chemistry": { emoji: "🧪", color: "#16A34A", bg: "#e9fbf2" },
  "Biology": { emoji: "🧬", color: "#14B8A6", bg: "#e8fbf9" },
  "English": { emoji: "📖", color: "#E5384D", bg: "#fdeef0" },
  "Urdu": { emoji: "✏️", color: "#EC4899", bg: "#fce7f3" },
  "Islamiyat": { emoji: "☪️", color: "#8B5CF6", bg: "#f3eefe" },
  "Pakistan Studies": { emoji: "🇵🇰", color: "#06B6D4", bg: "#cffafe" },
  "Sindhi": { emoji: "🪶", color: "#0F9D8A", bg: "#e6fffb" },
  "Computer Science": { emoji: "💻", color: "#3B82F6", bg: "#eaf2ff" },
  "Economics": { emoji: "📈", color: "#10B981", bg: "#ecfdf5" },
  "Statistics": { emoji: "📊", color: "#F97316", bg: "#fff7ed" },
  "Accounting": { emoji: "📒", color: "#6366F1", bg: "#eef2ff" },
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
    <div className="sub-heat-dots" aria-hidden="true">
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={`sub-heat-dot ${i < filled ? `filled ${tier}` : ""}`} />
      ))}
    </div>
  );
}

export default function Subjects({ user, onNavigate, scores }) {
  const userGrade = String(user?.grade || "9");
  const [activeGrade, setActiveGrade] = useState(
    GRADES.includes(`${userGrade}th`) ? `${userGrade}th` : GRADES[0]
  );
  const [sel, setSel] = useState(null);
  const grow = useGrow();

  const gradeNum = activeGrade.replace("th", "");
  const subjectNames = getSubjectsForUser(gradeNum, user?.stream) || [];

  // Real curriculum: subjects → chapters with exam-frequency scores.
  const SUBJECTS = subjectNames.map((name) => {
    const s = typeof name === "string" ? name : name.name || name;
    const chapters = getChaptersForSubject(s, gradeNum) || [];
    const meta = SUBJECT_META[s] || { emoji: "📚", color: "#7C5CFF", bg: "#eef0ff" };
    return {
      name: s,
      color: meta.color,
      chapters: chapters.map((c) => ({ name: c.name, score: c.freq || 50 })),
    };
  });

  const current = SUBJECTS.find((x) => x.name === sel) || SUBJECTS[0] || null;
  const pct = current ? scores?.[current.name] ?? null : null;
  const tiers = { hot: [], medium: [], low: [] };
  if (current) current.chapters.forEach((c) => tiers[tierFor(c.score)].push(c));

  return (
    <>
      <div className="sbar">
        <div className="seg">
          {GRADES.map((c) => (
            <button
              key={c}
              className={c === activeGrade ? "on" : ""}
              onClick={() => { setActiveGrade(c); setSel(null); }}
            >
              {c}
            </button>
          ))}
        </div>
      </div>
      <div className="sgl">
        <div className="sgrid">
          {SUBJECTS.map((x) => {
            const p = scores?.[x.name] ?? null;
            return (
              <button
                key={x.name}
                className={"sj" + (current && current.name === x.name ? " on" : "")}
                style={{ "--c": x.color }}
                onClick={() => setSel(x.name)}
              >
                <span className="ic2"><SubjectGlyph name={x.name} /></span>
                <div><h4>{x.name}</h4><p>{x.chapters.length} chapters</p></div>
                <span className={"sc" + (p == null ? " nw" : p < 50 ? " w" : "")}>
                  {p == null ? "new" : p + "%"}
                </span>
              </button>
            );
          })}
        </div>

        {current && (
          <aside className="card sdet" style={{ "--c": current.color }}>
            <div className="sh1">
              <span className="ic2"><SubjectGlyph name={current.name} /></span>
              <div><h3>{current.name}</h3><p>{current.chapters.length} chapters · Class {gradeNum}</p></div>
            </div>
            <div className="sbig">
              <b>{pct == null ? "New" : pct + "%"}</b>
              <span>{pct == null ? "No quiz taken yet" : "Your score so far"}</span>
            </div>
            <div className="mb"><i style={{ width: grow ? (pct || 0) + "%" : 0 }} /></div>
            <button className="btn" onClick={() => onNavigate && onNavigate("mcq")}>
              Practice {current.name} <Arrow />
            </button>
            <div className="chl">
              {["hot", "medium", "low"].map((tier) =>
                tiers[tier].length ? (
                  <div className={`g2 g-${tier}`} key={tier}>
                    <h5>{TIER_META[tier].icon} {TIER_META[tier].label} ({tiers[tier].length})</h5>
                    {tiers[tier].map((c) => (
                      <div className="r2" key={c.name}>
                        <div>
                          <b>{c.name}</b>
                          <small>Exam frequency: {c.score}%</small>
                        </div>
                        <HeatDots score={c.score} tier={tier} />
                      </div>
                    ))}
                  </div>
                ) : null
              )}
              {current.chapters.length === 0 && (
                <div className="r2"><div><b>No chapters listed</b><small>Check back soon.</small></div></div>
              )}
            </div>
          </aside>
        )}
      </div>
    </>
  );
}
