// src/WeakSpotRadar.jsx — Real quiz performance radar (Nov 28 redesign render).
// Plain SVG radar + grouped subject lists; all numbers come from quiz history.
import { useState, useEffect } from "react";
import { getQuizHistory } from "./firebase";
import { getSubjectsForUser } from "./curriculum";

const SUBJECT_COLORS = {
  "Physics": "#7C5CFF",
  "Chemistry": "#16A34A",
  "Biology": "#14B8A6",
  "Mathematics": "#F59E0B",
  "English": "#E5384D",
  "Urdu": "#EC4899",
  "Islamiyat": "#8B5CF6",
  "Pakistan Studies": "#06B6D4",
  "Computer Science": "#3B82F6",
  "Economics": "#10B981",
  "Statistics": "#F97316",
  "Accounting": "#6366F1",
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
      color: SUBJECT_COLORS[name] || "#7C5CFF",
      chapters: [],
    };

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

const C = { x: 340, y: 278, R: 186 };
const ang = (i, n) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
const pt = (i, n, r) => [C.x + r * Math.cos(ang(i, n)), C.y + r * Math.sin(ang(i, n))];

/** Plain-SVG radar from the redesign — p == null renders as "not started". */
function Radar({ axes, k, hover, setHover }) {
  const n = axes.length;
  if (!n) return null;
  const poly = axes
    .map((s, i) => pt(i, n, C.R * ((s.p == null ? 0 : s.p) / 100) * k).join(","))
    .join(" ");
  return (
    <svg viewBox="0 0 680 560" role="img" aria-label="Radar of your score in each subject" style={{ width: "100%", height: "auto", display: "block" }}>
      {[25, 50, 75, 100].map((v) => (
        <polygon
          key={v}
          points={axes.map((_, i) => pt(i, n, (C.R * v) / 100).join(",")).join(" ")}
          fill="none"
          stroke={v === 50 ? "var(--crim)" : "var(--line)"}
          strokeWidth={v === 50 ? 1.6 : 1.3}
          opacity={v === 50 ? 0.55 : undefined}
        />
      ))}
      {axes.map((s, i) => {
        const [x, y] = pt(i, n, C.R);
        return (
          <line
            key={s.n}
            x1={C.x} y1={C.y} x2={x} y2={y}
            stroke={s.n === hover ? s.c : "var(--line)"}
            strokeWidth={s.n === hover ? 3 : 1.2}
          />
        );
      })}
      <polygon points={poly} fill="rgba(79,70,229,.14)" stroke="#6C63FF" strokeWidth="3" strokeLinejoin="round" />
      <g className="rl">
        {axes.map((s, i) => {
          const a = ang(i, n), c = Math.cos(a), sn = Math.sin(a);
          const [lx, ly] = pt(i, n, C.R + 24);
          const an = c > 0.3 ? "start" : c < -0.3 ? "end" : "middle";
          const dy = sn > 0.5 ? 16 : sn < -0.5 ? -12 : 5;
          return (
            <g key={s.n} style={{ cursor: "pointer" }} onMouseEnter={() => setHover(s.n)} onMouseLeave={() => setHover(-1)}>
              <text x={lx} y={ly + dy} textAnchor={an} fill={s.c} style={{ fontWeight: s.n === hover ? 800 : 700 }}>{s.n}</text>
              <text x={lx} y={ly + dy + 16} textAnchor={an} fill="var(--mute)" style={{ font: "500 11.5px 'IBM Plex Mono', monospace", letterSpacing: ".04em" }}>
                {s.p == null ? "not started" : s.p + "%"}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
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
  const [k, setK] = useState(0);
  const [hover, setHover] = useState(-1);
  const [grow, setGrow] = useState(false);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    let active = true;
    if (user?.uid) {
      getQuizHistory(user.uid, 200)
        .then((data) => { if (active) { setHistory(data); setLoadError(false); setLoading(false); } })
        .catch(() => { if (active) { setHistory([]); setLoadError(true); setLoading(false); } });
    }
    return () => { active = false; };
  }, [user?.uid]);

  // Grow-in animation for the radar polygon + the little bars.
  useEffect(() => {
    const red = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf;
    const t0 = globalThis.performance.now() + 150;
    const f = (t) => {
      const p = red ? 1 : Math.min(1, Math.max(0, (t - t0) / 1100));
      setK(1 - Math.pow(1 - p, 3));
      if (p < 1) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    const g = setTimeout(() => setGrow(true), 60);
    return () => { cancelAnimationFrame(raf); clearTimeout(g); };
  }, []);

  const performance = analyzePerformance(history);
  const isEmpty = performance.length === 0;

  const allSubjects = getSubjectsForUser(user?.grade, user?.stream) || [];
  const allSubjectNames = allSubjects.map((s) => s.name || s);

  const perfMap = {};
  performance.forEach((p) => { perfMap[p.name] = p; });

  // Radar axes: every subject of this grade, plus any historical subject
  // outside the current grade list. p == null means "never quizzed".
  const axes = allSubjectNames.map((name) => ({
    n: name,
    c: SUBJECT_COLORS[name] || "#7C5CFF",
    p: perfMap[name] ? perfMap[name].value : null,
  }));
  performance.forEach((p) => {
    if (!axes.find((r) => r.n === p.name)) axes.push({ n: p.name, c: p.color, p: p.value });
  });

  const attempted = axes.filter((a) => a.p != null);
  const notStarted = axes.filter((a) => a.p == null);
  const needsWork = attempted.filter((a) => a.p < NEEDS_WORK_THRESHOLD).sort((a, b) => a.p - b.p);
  const doingWell = attempted.filter((a) => a.p >= NEEDS_WORK_THRESHOLD).sort((a, b) => b.p - a.p);

  const handlePractice = () => onNavigate?.("mcq");

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: "60px 20px" }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: "var(--ink)" }}>Analyzing your performance...</div>
        <div style={{ fontSize: 12, color: "var(--mute)", marginTop: 6 }}>Crunching quiz data</div>
      </div>
    );
  }

  const group = (cls, title, list) =>
    list.length === 0 ? null : (
      <div className={"grp " + cls}>
        <h4>{title} ({list.length})</h4>
        {list.map((item) => {
          const chapters = perfMap[item.n]?.chapters || [];
          const expanded = open === item.n;
          const toggle = () => { if (chapters.length) setOpen(expanded ? null : item.n); };
          return (
            <div
              key={item.n}
              className={"it2" + (hover === item.n ? " on" : "")}
              style={{ "--c": item.c }}
              tabIndex={0}
              onClick={toggle}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } }}
              onMouseEnter={() => setHover(item.n)}
              onMouseLeave={() => setHover(-1)}
              onFocus={() => setHover(item.n)}
              onBlur={() => setHover(-1)}
            >
              <b>{item.n}{chapters.length > 0 && <span style={{ color: "var(--mute)", fontWeight: 500, fontSize: 12 }}> · {chapters.length} chapters</span>}</b>
              <span className={"v" + (item.p == null ? " no" : "")}>{item.p == null ? "no quiz yet" : item.p + "%"}</span>
              {item.p != null && <div className="mb"><i style={{ width: grow ? item.p + "%" : 0 }} /></div>}
              <button
                className="go2"
                onClick={(e) => { e.stopPropagation(); handlePractice(); }}
              >
                {item.p == null ? "Take first quiz" : "Practice"} →
              </button>
              {expanded && chapters.length > 0 && (
                <div className="chs" onClick={(e) => e.stopPropagation()}>
                  {chapters.map((ch) => (
                    <div className="ch3" key={ch.name}>
                      <div className="ch3-top">
                        <span>{ch.name}</span>
                        <span style={{ color: ch.value >= NEEDS_WORK_THRESHOLD ? "var(--ok)" : "var(--crim)", fontWeight: 700 }}>
                          {ch.value}%
                        </span>
                      </div>
                      <div className="mb">
                        <i style={{ width: grow ? ch.value + "%" : 0, background: ch.value >= NEEDS_WORK_THRESHOLD ? "var(--ok)" : "var(--crim)" }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );

  return (
    <div className="rgrid">
      <div className="card rcard">
        {loadError ? (
          <div className="empty">Couldn't load your quiz history — check your connection and try again.</div>
        ) : axes.length >= 3 ? (
          // A brand-new account sees its own empty radar (every axis "not
          // started") instead of a placeholder — the shape fills in per quiz.
          <Radar axes={axes} k={k} hover={hover} setHover={setHover} />
        ) : (
          <div className="empty">Pick your subjects to see your radar chart.</div>
        )}
        {!loadError && axes.length >= 3 && (
          <div className="legend">Red ring = <b>50%</b>. Hover a subject to find it.</div>
        )}
        {isEmpty && !loadError && (
          <div className="empty">Take your first quiz to see your radar fill up — each quiz updates it with your real performance per subject.</div>
        )}
      </div>
      <div className="card wl">
        {group("w", "Needs work", needsWork)}
        {group("n", "Not started", notStarted)}
        {group("s", "Doing well", doingWell)}
        {!loadError && !isEmpty && needsWork.length === 0 && (
          <div className="empty">Nothing needs work right now — keep the pace up.</div>
        )}
      </div>
    </div>
  );
}
