import { useState, useEffect } from "react";
import { T } from "./theme";
import { getQuizHistory } from "./firebase";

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
    accuracy: data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0,
    correct: data.correct,
    total: data.total,
    attempts: data.attempts,
  })).sort((a, b) => a.accuracy - b.accuracy);
}

// SVG Radar Chart
function RadarChart({ subjects, size = 260 }) {
  const center = size / 2;
  const radius = (size / 2) - 40;
  const levels = 5;
  const count = subjects.length;
  if (count < 1) return null;

  const angleStep = (2 * Math.PI) / count;
  const getPoint = (index, value) => {
    const angle = angleStep * index - Math.PI / 2;
    const r = (value / 100) * radius;
    return {
      x: center + r * Math.cos(angle),
      y: center + r * Math.sin(angle),
    };
  };

  // Grid polygons
  const gridPolygons = [];
  for (let l = 1; l <= levels; l++) {
    const pts = [];
    for (let i = 0; i < count; i++) {
      const p = getPoint(i, (l / levels) * 100);
      pts.push(`${p.x},${p.y}`);
    }
    gridPolygons.push(pts.join(" "));
  }

  // Data polygon
  const dataPts = subjects.map((s, i) => {
    const p = getPoint(i, s.accuracy);
    return `${p.x},${p.y}`;
  }).join(" ");

  // Axis lines
  const axes = subjects.map((_, i) => {
    const p = getPoint(i, 100);
    return { x1: center, y1: center, x2: p.x, y2: p.y };
  });

  // Label positions
  const labels = subjects.map((s, i) => {
    const p = getPoint(i, 118);
    return { ...s, lx: p.x, ly: p.y };
  });

  // Color based on accuracy
  const getColor = (acc) => {
    if (acc >= 80) return T.success;
    if (acc >= 60) return T.gold;
    return T.danger;
  };

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {/* Grid */}
      {gridPolygons.map((pts, i) => (
        <polygon key={i} points={pts} fill="none" stroke="#B8BCC8" strokeWidth="1.2" opacity={0.85} />
      ))}

      {/* Axes */}
      {axes.map((a, i) => (
        <line key={i} x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} stroke="#B8BCC8" strokeWidth="1" opacity={0.7} />
      ))}

      {/* Data polygon */}
      <polygon points={dataPts} fill={T.primary} fillOpacity={0.15} stroke={T.primary} strokeWidth="2" />

      {/* Data points */}
      {subjects.map((s, i) => {
        const p = getPoint(i, s.accuracy);
        return (
          <circle key={i} cx={p.x} cy={p.y} r={5} fill={getColor(s.accuracy)} stroke="#fff" strokeWidth="2" />
        );
      })}

      {/* Labels */}
      {labels.map((l, i) => (
        <text
          key={i}
          x={l.lx}
          y={l.ly}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={10}
          fontWeight={600}
          fill={getColor(l.accuracy)}
        >
          {l.name.length > 10 ? l.name.slice(0, 9) + "…" : l.name}
        </text>
      ))}
    </svg>
  );
}

export default function WeakSpotRadar({ user }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (user?.uid) {
      getQuizHistory(user.uid, 100)
        .then((data) => { if (active) { setHistory(data); setLoading(false); } })
        .catch(() => { if (active) { setHistory([]); setLoading(false); } });
    } else {
      setLoading(false);
    }
    return () => { active = false; };
  }, [user?.uid]);

  const performance = analyzePerformance(history);

  // Show empty radar with all subjects at 0% when no data (declared early to
  // avoid TDZ — radarSubjects must exist before needsWork/strongAreas render)
  const emptySubjects = [
    { name: "Physics", accuracy: 0, correct: 0, total: 0, attempts: 0 },
    { name: "Chemistry", accuracy: 0, correct: 0, total: 0, attempts: 0 },
    { name: "Biology", accuracy: 0, correct: 0, total: 0, attempts: 0 },
    { name: "Mathematics", accuracy: 0, correct: 0, total: 0, attempts: 0 },
    { name: "English", accuracy: 0, correct: 0, total: 0, attempts: 0 },
    { name: "Urdu", accuracy: 0, correct: 0, total: 0, attempts: 0 },
  ];

  // The radar chart needs >= 3 axes. When the user only has quiz history for
  // 1-2 subjects, pad with 0% filler subjects so the graph always renders.
  // The filler data is only used for the chart — never shown in the lists below.
  const realNames = new Set(performance.map((p) => p.name));
  const radarSubjects = performance.length === 0
    ? emptySubjects
    : performance.length >= 3
      ? performance
      : [...performance, ...emptySubjects.filter((s) => !realNames.has(s.name))].slice(0, 3);

  const needsWork = performance.filter((p) => p.accuracy < 70);
  const strongAreas = performance.filter((p) => p.accuracy >= 70);
  const isEmpty = performance.length === 0;

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: 60 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: T.text }}>Analyzing your performance...</div>
        <div style={{ fontSize: 12, color: T.sub, marginTop: 6 }}>Crunching quiz data</div>
      </div>
    );
  }

  return (
    <div style={{ width: "100%" }}>
      <div style={{ fontSize: 13, color: T.sub, marginBottom: 20 }}>
        {isEmpty ? "Your radar will fill up as you take quizzes — here's a preview of all subjects." : "Based on your quiz history — here's exactly where you need more practice."}
      </div>

      {/* Radar Chart — fills available space */}
      <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 12, padding: "32px 24px", marginBottom: 20, display: "flex", justifyContent: "center" }}>
        <div style={{ width: "100%", maxWidth: 520 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: T.text, marginBottom: 20, textAlign: "center" }}>
            {isEmpty ? "Your Performance Radar" : "Performance Radar"}
          </div>
          <RadarChart subjects={radarSubjects} size={420} />
          {isEmpty && (
            <div style={{ textAlign: "center", marginTop: 20, padding: "16px 20px", background: `${T.primary}08`, borderRadius: 10, border: `1px dashed ${T.primary}44` }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: T.primary, marginBottom: 4 }}>Take your first quiz to see your radar fill up!</div>
              <div style={{ fontSize: 12, color: T.sub }}>Each quiz updates this radar with your real performance per subject.</div>
            </div>
          )}
        </div>
      </div>

      {/* Needs Work */}
      {needsWork.length > 0 && (
        <div style={{ background: "#FEF0EE", border: `1px solid #F5C6C0`, borderRadius: 12, padding: "18px 20px", marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: T.danger }} />
            <div style={{ fontSize: 14, fontWeight: 700, color: T.danger }}>Needs Work ({needsWork.length})</div>
          </div>
          {needsWork.map((s) => (
            <div key={s.name} style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: T.text }}>{s.name}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: T.danger }}>{s.accuracy}%</div>
              </div>
              <div style={{ width: "100%", height: 6, background: "#F5C6C0", borderRadius: 3, overflow: "hidden" }}>
                <div style={{ width: `${s.accuracy}%`, height: "100%", background: T.danger, borderRadius: 3 }} />
              </div>
              <div style={{ fontSize: 11, color: T.sub, marginTop: 4 }}>{s.correct}/{s.total} correct · {s.attempts} quiz{s.attempts !== 1 ? "zes" : ""}</div>
            </div>
          ))}
        </div>
      )}

      {/* Strong Areas */}
      {strongAreas.length > 0 && (
        <div style={{ background: "#EEFBF3", border: `1px solid #B8E6C8`, borderRadius: 12, padding: "18px 20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: T.success }} />
            <div style={{ fontSize: 14, fontWeight: 700, color: T.success }}>Strong Areas ({strongAreas.length})</div>
          </div>
          {strongAreas.map((s) => (
            <div key={s.name} style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: T.text }}>{s.name}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: T.success }}>{s.accuracy}%</div>
              </div>
              <div style={{ width: "100%", height: 6, background: "#B8E6C8", borderRadius: 3, overflow: "hidden" }}>
                <div style={{ width: `${s.accuracy}%`, height: "100%", background: T.success, borderRadius: 3 }} />
              </div>
              <div style={{ fontSize: 11, color: T.sub, marginTop: 4 }}>{s.correct}/{s.total} correct · {s.attempts} quiz{s.attempts !== 1 ? "zes" : ""}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
