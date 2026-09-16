// src/MascotLoader.jsx — jumping WARAQ mascot generation/loading screen
import "./MascotLoader.css";

export default function MascotLoader({ progressPercent, statusText, totalQuestions, doneQuestions, onCancel }) {
  const done = totalQuestions > 0 && doneQuestions >= totalQuestions;
  const jumping = !done;

  const completed = Math.min(100, Math.max(0, progressPercent));

  return (
    <div className="jml-scene">
      <div className={`jml-mascot${jumping ? " jumping" : ""}${done ? " done" : ""}`}>
        <svg width="100%" height="100%" viewBox="-4 0 44 50" fill="none">
          <path d="M6 14 C -2 20, -2 30, 6 34 C 4 26, 4 20, 6 14 Z" fill="#FFD166">
            <animate
              attributeName="d"
              dur="0.6s"
              repeatCount="indefinite"
              values="
                M6 14 C -2 20, -2 30, 6 34 C 4 26, 4 20, 6 14 Z;
                M6 14 C -6 18, -8 24, 5 32 C 3 24, 4 18, 6 14 Z;
                M6 14 C -2 20, -2 30, 6 34 C 4 26, 4 20, 6 14 Z"
            />
          </path>
          <rect x="4" y="6" width="36" height="36" rx="12" fill="#5B4FE5" />
          <path d="M12 18l4 12 6-9 6 9 4-12" stroke="white" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <g className="jml-blink">
            <circle cx="15" cy="14" r="2.2" fill="white" />
            <circle cx="29" cy="14" r="2.2" fill="white" />
          </g>
          <rect x="10" y="41" width="6" height="8" rx="3" fill="#3E33B8" />
          <rect x="28" y="41" width="6" height="8" rx="3" fill="#3E33B8" />
        </svg>
      </div>

      <div className="jml-ground" />

      {/* Dust particles after each landed question (key remount replays the animation) */}
      {doneQuestions > 0 && (
        <div key={doneQuestions} className="jml-dustpuff active">
          <div className="jml-dust-particle"></div>
          <div className="jml-dust-particle"></div>
          <div className="jml-dust-particle"></div>
        </div>
      )}

      {/* Celebration confetti at the end */}
      <div className={`jml-confetti${done ? " active" : ""}`}>
        <i></i><i></i><i></i><i></i><i></i>
      </div>

      <div className="jml-genbar">
        <div className="jml-genbar-fill" style={{ width: `${completed}%` }}></div>
      </div>
      <div className="jml-caption">
        {/* Keying by text forces a re-mount which triggers our CSS fade-in animation */}
        <div key={statusText} className="jml-caption-text">{statusText}</div>
      </div>

      {onCancel && (
        <div style={{ marginTop: "14px" }}>
          <button className="jml-cancel" onClick={onCancel}>Cancel</button>
        </div>
      )}
    </div>
  );
}