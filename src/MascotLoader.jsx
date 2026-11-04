import { useEffect, useState } from "react";
import "./MascotLoader.css";

const CAPTIONS = [
  "Reading your syllabus…",
  "Matching board exam patterns…",
  "Almost ready…",
];

export default function MascotLoader({
  subject,
  difficulty,
  total = 5,
  generated = 0,
  statusText,
  progressPercent,
  onCancel,
}) {
  const [captionIndex, setCaptionIndex] = useState(0);
  const isDone = generated >= total;

  // Rotate fallback captions only when no real phase text is provided.
  useEffect(() => {
    if (isDone || statusText) return;
    const id = setInterval(() => {
      setCaptionIndex((i) => (i + 1) % CAPTIONS.length);
    }, 2400);
    return () => clearInterval(id);
  }, [isDone, statusText]);

  const hurdleCount = Math.min(total, 5);
  const hurdles = Array.from({ length: hurdleCount }, (_, i) => {
    const questionNumber = i + 1;
    const mappedIndex =
      hurdleCount === total
        ? questionNumber
        : Math.round((questionNumber / hurdleCount) * total);
    return {
      label: mappedIndex,
      cleared: generated >= mappedIndex,
      leftPct: 14 + (i * (70 / Math.max(hurdleCount - 1, 1))),
    };
  });

  // Real progress from props; optional smooth override keeps the bar creeping
  // between slow AI questions (still capped at the true generated/total).
  const realPct = total > 0 ? Math.min(100, Math.round((generated / total) * 100)) : 0;
  const progressPct = Math.max(realPct, Math.min(100, Math.round(progressPercent ?? 0)));

  return (
    <div className="ml-card" role="status" aria-live="polite">
      <div className="ml-title">
        {isDone ? "Questions ready!" : "Generating questions…"}
      </div>
      <div className="ml-meta">
        {subject} · {difficulty} · {total} questions
      </div>

      <div className="ml-track">
        <div className="ml-parallax">
          <span style={{ top: 0, animationDelay: "0s" }} />
          <span style={{ top: 18, animationDelay: "0.6s" }} />
          <span style={{ top: 8, animationDelay: "1.2s" }} />
          <span style={{ top: 24, animationDelay: "1.8s" }} />
        </div>

        {hurdles.map((h, i) => (
          <div
            key={i}
            className={`ml-hurdle ${h.cleared ? "ml-cleared" : ""}`}
            style={{ left: `${h.leftPct}%` }}
          >
            <div className="ml-q">{h.label}</div>
            <div className="ml-post" />
          </div>
        ))}

        <div className={`ml-ground-shadow ${isDone ? "ml-paused" : ""}`}>
          <svg width="44" height="8">
            <ellipse cx="22" cy="4" rx="13" ry="3" fill="#1A1A2E" />
          </svg>
        </div>
        <div className={`ml-dustpuff ${isDone ? "ml-paused" : ""}`}>
          <span />
          <span />
          <span />
        </div>

        <div className={`ml-mascot ${isDone ? "ml-paused" : ""}`}>
          <div className="ml-body">
            <svg viewBox="0 0 44 52" fill="none" overflow="visible">
              <path className="ml-cape" d="M6 14 C -2 20, -2 30, 6 34 C 4 26, 4 20, 6 14 Z" fill="#FFD166">
                <animate
                  attributeName="d"
                  dur="2.4s"
                  repeatCount="indefinite"
                  values="
                    M6 14 C -2 20, -2 30, 6 34 C 4 26, 4 20, 6 14 Z;
                    M6 14 C -10 18, -12 24, 4 30 C 2 24, 4 18, 6 14 Z;
                    M6 14 C -2 20, -2 30, 6 34 C 4 26, 4 20, 6 14 Z;
                    M6 14 C -10 18, -12 24, 4 30 C 2 24, 4 18, 6 14 Z;
                    M6 14 C -2 20, -2 30, 6 34 C 4 26, 4 20, 6 14 Z"
                />
              </path>
              <rect x="4" y="6" width="36" height="36" rx="12" fill="#5B4FE5" />
              <path
                d="M12 18l4 12 6-9 6 9 4-12"
                stroke="white"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <g className="ml-blink">
                <circle cx="15" cy="14" r="2.2" fill="white" />
                <circle cx="29" cy="14" r="2.2" fill="white" />
              </g>
              <rect x="10" y="41" width="6" height="8" rx="3" fill="#3E33B8" />
              <rect x="28" y="41" width="6" height="8" rx="3" fill="#3E33B8" />
            </svg>
          </div>
        </div>

        {isDone && (
          <div className="ml-confetti">
            <i /><i /><i /><i /><i />
          </div>
        )}
      </div>

      <div className="ml-genbar">
        <div className="ml-fill" style={{ width: `${progressPct}%` }} />
      </div>

      <div className="ml-caption" key={isDone ? "done" : statusText || CAPTIONS[captionIndex]}>
        {isDone ? "All set — starting your practice…" : statusText || CAPTIONS[captionIndex]}
      </div>

      {!isDone && onCancel && (
        <button type="button" className="ml-cancel" onClick={onCancel}>
          Cancel
        </button>
      )}
    </div>
  );
}
