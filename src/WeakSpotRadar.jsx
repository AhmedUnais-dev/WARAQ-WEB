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

// Calculate per-subject accuracy from quiz history
function analyzePerformance(history) {
  const subjects = {};
  history.forEach((h) => {
    if (!subjects[h.subject]) {
      subjects[h.subject] = { correct: 0, total: 0, attempts: 0 };
    }
    subjects[h.subject].correct += h.score;
    subjects[h.subject].total += h.total;
    subjects[h.subject].attempts += 1;
  });

  return Object.entries(subjects).map(([name, data]) => ({
    name,
    value: data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0,
    correct: data.correct,
    total: data.total,
    attempts: data.attempts,
    color: SUBJECT_COLORS[name] || "#6c63ff",
  }));
}

function CustomTick({ payload, x, y, textAnchor, subjects }) {
  const subject = subjects.find((s) => s.name === payload.value);
  return (
    <text
      x={x}
      y={y}
      textAnchor={textAnchor}
      dominantBaseline="middle"
      fontSize={12}
      fontWeight={700}
      fill={subject?.color || "#8b8b9a"}
    >
      {payload.value}
    </text>
  );
}

function SubjectRow({ subject, tone, withButton, onPractice }) {
  return (
    <div className="wsr-row">
      <div className="wsr-row-top">
        <span className="wsr-row-name">{subject.name}</span>
        <span className="wsr-row-pct">{subject.value}%</span>
      </div>
      <div className="wsr-bar-track">
        <div className="wsr-bar-fill" style={{ width: `${subject.value}%` }} />
      </div>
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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (user?.uid) {
      getQuizHistory(user.uid, 200)
        .then((data) => { if (active) { setHistory(data); setLoading(false); } })
        .catch(() => { if (active) { setHistory([]); setLoading(false); } });
    } else {
      setLoading(false);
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
    ? radarData.filter((r) => r.value < NEEDS_WORK_THRESHOLD)
    : performance.filter((s) => s.value < NEEDS_WORK_THRESHOLD);
  const strongAreas = isEmpty
    ? []
    : performance.filter((s) => s.value >= NEEDS_WORK_THRESHOLD);

  const handlePractice = (subject) => {
    onNavigate?.("mcq");
  };

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: 60 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: "#1c1d27" }}>Analyzing your performance...</div>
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
            {isEmpty
              ? "Take quizzes to see your performance radar fill up with real data."
              : "Based on your quiz history — here's exactly where you need more practice."}
          </p>
        </div>

        {/* Radar card */}
        <div className="wsr-card">
          <h2 className="wsr-card-title">Performance Radar</h2>
          {radarData.length >= 3 ? (
            <div className="wsr-radar-wrap" style={{ width: "100%", height: 440 }}>
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart
                  cx="50%"
                  cy="50%"
                  outerRadius="62%"
                  data={radarData}
                  margin={{ top: 24, right: 40, bottom: 24, left: 40 }}
                >
                  <PolarGrid stroke="#eceef5" />
                  <PolarAngleAxis
                    dataKey="name"
                    tickLine={false}
                    tick={(props) => <CustomTick {...props} subjects={radarData} />}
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
          {isEmpty && (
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
