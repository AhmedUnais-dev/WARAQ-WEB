// src/WeakSpotRadar.jsx — Real quiz performance radar
import { useState, useEffect } from "react";
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  ResponsiveContainer,
} from "recharts";
import { getQuizHistory } from "./firebase";
import { getSubjectsForUser } from "./curriculum";
import { useTheme } from "./theme";
import { useIsMobile } from "./useIsMobile";
import "./weak-spot-radar.css";

const SUBJECT_COLORS = {
  "Physics": "#6c63ff",
  "Chemistry": "#22b573",
  "Biology": "#14b8a6",
  "Mathematics": "#f59e0b",
  "English": "#ef4453",
  "Urdu": "#ec4899",
  "Islamiyat": "#8b5cf6",
  "Pakistan Studies": "#06b6d4",
  "Computer Science": "#3b82f6",
  "Economics": "#10b981",
  "Statistics": "#f97316",
  "Accounting": "#6366f1",
};

const NEEDS_WORK_THRESHOLD = 65;

// Calculate per-subject accuracy from quiz history.
// When chapter data is present, also returns chapter-level breakdowns.
function analyzePerformance(history) {
  const subjects = {};
  const chapters = {}; // { "Physics::Dynamics": { correct, total, attempts } }
  let hasChapterData = false;

  history.forEach((h) => {
    // Legacy rows may carry missing/NaN score/total — coerce so one bad row
    // can't turn the whole subject's accuracy into NaN.
    const score = Number(h.score) || 0;
    const total = Number(h.total) || 0;
    if (!subjects[h.subject]) {
      subjects[h.subject] = { correct: 0, total: 0, attempts: 0 };
    }
    subjects[h.subject].correct += score;
    subjects[h.subject].total += total;
    subjects[h.subject].attempts += 1;

    // Chapter-level tracking
    if (h.chapter && h.chapter !== "General") {
      hasChapterData = true;
      const key = `${h.subject}::${h.chapter}`;
      if (!chapters[key]) chapters[key] = { subject: h.subject, chapter: h.chapter, correct: 0, total: 0, attempts: 0 };
      chapters[key].correct += score;
      chapters[key].total += total;
      chapters[key].attempts += 1;
    }
  });

  const subjectResults = Object.entries(subjects).map(([name, data]) => {
    const result = {
      name,
      value: data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0,
      correct: data.correct,
      total: data.total,
      attempts: data.attempts,
      color: SUBJECT_COLORS[name] || "#6c63ff",
      chapters: [],
    };

    // Attach chapter breakdowns if available
    if (hasChapterData) {
      result.chapters = Object.values(chapters)
        .filter((c) => c.subject === name)
        .map((c) => ({
          name: c.chapter,
          value: c.total > 0 ? Math.round((c.correct / c.total) * 100) : 0,
          correct: c.correct,
          total: c.total,
          attempts: c.attempts,
        }))
        .sort((a, b) => a.value - b.value); // weakest first
    }

    return result;
  });

  return subjectResults;
}

function CustomTick({ payload, x, y, textAnchor, subjects, fallbackFill }) {
  const subject = subjects.find((s) => s.name === payload.value);
  return (
    <text
      x={x}
      y={y}
      textAnchor={textAnchor}
      dominantBaseline="middle"
      fontSize={12}
      fontWeight={700}
      fill={subject?.color || fallbackFill || "#565a6d"}
    >
      {payload.value}
    </text>
  );
}

function SubjectRow({ subject, withButton, onPractice }) {
  const [expanded, setExpanded] = useState(false);
  const hasChapters = subject.chapters && subject.chapters.length > 0;

  return (
    <div className="wsr-row">
      <div className="wsr-row-top" onClick={() => hasChapters && setExpanded(!expanded)} style={{ cursor: hasChapters ? "pointer" : "default" }}>
        <span className="wsr-row-name">
          {subject.name}
          {hasChapters && <span className="wsr-expand-icon">{expanded ? "▾" : "▸"}</span>}
        </span>
        <span className="wsr-row-pct">{subject.value}%</span>
      </div>
      <div className="wsr-bar-track">
        <div className="wsr-bar-fill" style={{ width: `${subject.value}%` }} />
      </div>
      {hasChapters && expanded && (
        <div className="wsr-chapters">
          {subject.chapters.map((ch) => (
            <div className="wsr-chapter-row" key={ch.name}>
              <div className="wsr-chapter-top">
                <span className="wsr-chapter-name">{ch.name}</span>
                <span className="wsr-chapter-pct" style={{ color: ch.value >= NEEDS_WORK_THRESHOLD ? "#22b573" : "#ef4453" }}>{ch.value}%</span>
              </div>
              <div className="wsr-chapter-bar-track">
                <div className="wsr-chapter-bar-fill" style={{ width: `${ch.value}%`, background: ch.value >= NEEDS_WORK_THRESHOLD ? "#22b573" : "#ef4453" }} />
              </div>
            </div>
          ))}
        </div>
      )}
      {withButton && (
        <button className="wsr-practice-btn" onClick={() => onPractice?.(subject)}>
          Practice {subject.name} →
        </button>
      )}
    </div>
  );
}

export default function WeakSpotRadar({ user, onNavigate }) {
  const [history, setHistory] = useState([]);
  // Distinguish "load failed" from "no quizzes yet" — otherwise a network
  // error rendered the misleading "Take your first quiz" empty state.
  const [loadError, setLoadError] = useState(false);
  // Starts in the loading state only when there is actually something to fetch;
  // the no-uid case renders the empty state immediately (no sync setState in an effect).
  const [loading, setLoading] = useState(() => !!user?.uid);
  const mobile = useIsMobile(600);
  const dark = useTheme();

  useEffect(() => {
    let active = true;
    if (user?.uid) {
      getQuizHistory(user.uid, 200)
        .then((data) => { if (active) { setHistory(data); setLoadError(false); setLoading(false); } })
        .catch(() => { if (active) { setHistory([]); setLoadError(true); setLoading(false); } });
    }
    return () => { active = false; };
  }, [user?.uid]);

  const performance = analyzePerformance(history);
  const isEmpty = performance.length === 0;

  // Get all subjects for this user's grade (for radar axes)
  const allSubjects = getSubjectsForUser(user?.grade, user?.stream) || [];
  const allSubjectNames = allSubjects.map((s) => s.name || s);

  // Build radar data: use real data if available, else 0 for all subjects
  const perfMap = {};
  performance.forEach((p) => { perfMap[p.name] = p; });

  const radarData = allSubjectNames.map((name) => ({
    name,
    value: perfMap[name]?.value ?? 0,
    color: SUBJECT_COLORS[name] || "#6c63ff",
  }));

  // If user has quiz data for subjects not in their grade, add them too
  performance.forEach((p) => {
    if (!radarData.find((r) => r.name === p.name)) {
      radarData.push({ name: p.name, value: p.value, color: p.color });
    }
  });

  const needsWork = isEmpty
    ? []
    : performance.filter((s) => s.value < NEEDS_WORK_THRESHOLD);
  const strongAreas = isEmpty
    ? []
    : performance.filter((s) => s.value >= NEEDS_WORK_THRESHOLD);

  const handlePractice = () => {
    onNavigate?.("mcq");
  };

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: 60 }}>
        <div className="wsr-loading-title" style={{ fontSize: 14, fontWeight: 600, color: "#1c1d27" }}>Analyzing your performance...</div>
        <div style={{ fontSize: 12, color: "#8a8d9f", marginTop: 6 }}>Crunching quiz data</div>
      </div>
    );
  }

  return (
    <main className="wsr-main">
      <div className="wsr-content">
        <div className="wsr-header">
          <h1 className="wsr-title">📊 Weak Spot Radar</h1>
          <p className="wsr-subtitle">
            {loadError
              ? "Couldn't load your quiz history — check your connection and try again."
              : isEmpty
                ? "Take quizzes to see your performance radar fill up with real data."
                : "Based on your quiz history — here's exactly where you need more practice."}
          </p>
        </div>

        {/* Radar card */}
        <div className="wsr-card">
          <h2 className="wsr-card-title">Performance Radar</h2>
          {/* Gate on QUIZZES taken, not axes: radarData is built from the
              grade's subject list, so it always had ≥3 entries even for a
              brand-new account — the chart rendered all-zero instead of the
              "take 3 quizzes" hint. */}
          {history.length >= 3 && radarData.length >= 3 ? (
            <div className="wsr-radar-wrap" style={{ width: "100%", height: mobile ? 300 : 440 }}>
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart
                  cx="50%"
                  cy="50%"
                  outerRadius="72%"
                  data={radarData}
                  margin={mobile ? { top: 12, right: 12, bottom: 12, left: 12 } : { top: 20, right: 28, bottom: 20, left: 28 }}
                >
                  <PolarGrid stroke={dark ? "#262b33" : "#d7dae9"} />
                  <PolarAngleAxis
                    dataKey="name"
                    tickLine={false}
                    tick={(props) => (
                      <CustomTick
                        {...props}
                        subjects={radarData}
                        fallbackFill={dark ? "#8a8d9f" : "#565a6d"}
                      />
                    )}
                  />
                  <Radar
                    dataKey="value"
                    stroke="#6c63ff"
                    strokeWidth={2.5}
                    fill="#6c63ff"
                    fillOpacity={0.2}
                    dot={{ r: 5.5, strokeWidth: 2, stroke: "#fff" }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: 40, color: "#8a8d9f", fontSize: 13 }}>
              Take at least 3 quizzes to see your radar chart.
            </div>
          )}
          {isEmpty && !loadError && (
            <div className="wsr-empty-card" style={{ marginTop: 16 }}>
              <h3>Take your first quiz to see your radar fill up!</h3>
              <p>Each quiz updates this radar with your real performance per subject.</p>
            </div>
          )}
        </div>

        {/* Needs Work */}
        {needsWork.length > 0 && (
          <div className="wsr-section-card needs">
            <div className="wsr-section-heading">
              <span className="wsr-dot needs" />
              Needs Work ({needsWork.length})
            </div>
            {needsWork.map((s) => (
              <SubjectRow key={s.name} subject={s} withButton onPractice={handlePractice} />
            ))}
          </div>
        )}

        {/* Strong Areas */}
        {strongAreas.length > 0 && (
          <div className="wsr-section-card strong">
            <div className="wsr-section-heading">
              <span className="wsr-dot strong" />
              Strong Areas ({strongAreas.length})
            </div>
            {strongAreas.map((s) => (
              <SubjectRow key={s.name} subject={s} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
