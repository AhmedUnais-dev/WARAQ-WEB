import React from "react";
import "./DailyStreak.css";

/**
 * DailyStreak — accepts pre-computed props from Dashboard.
 * Rendering only — all data computed by the parent.
 */
export default function DailyStreak({
  streak = 0,
  today = "Tue",
  week = [
    { label: "Mon", short: "M", done: false },
    { label: "Tue", short: "T", done: false },
    { label: "Wed", short: "W", done: false },
    { label: "Thu", short: "T", done: false },
    { label: "Fri", short: "F", done: false },
    { label: "Sat", short: "S", done: false },
    { label: "Sun", short: "S", done: false },
  ],
  bestStreak = 0,
  quizzesThisMonth = 0,
  nextBadgeDays = 7,
  onStartQuiz = () => {},
}) {
  const RADIUS = 64;
  const CIRC = 2 * Math.PI * RADIUS;
  const progress = Math.min(streak / nextBadgeDays, 1);
  const dashOffset = CIRC * (1 - progress);

  const daysToNext = Math.max(nextBadgeDays - streak, 0);

  return (
    <div className="streak-page">
      {/* ---------- Hero ---------- */}
      <section className="streak-hero">
        <div className="hero-left">
          <div className="ring-wrap">
            <svg width="150" height="150" viewBox="0 0 150 150">
              <circle cx="75" cy="75" r={RADIUS} fill="none" stroke="#2a2b3a" strokeWidth="10" />
              <circle
                cx="75" cy="75" r={RADIUS}
                fill="none" stroke="#ff7a45" strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={CIRC}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 75 75)"
              />
            </svg>
            <div className="ring-center">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="#ff7a45">
                <path d="M12 2c-1 4-6 6.5-6 11.5A6 6 0 0012 20a6 6 0 006-6.5C18 9 15 8 14.5 4c-.6 2-2 3-2.5 5-.7-2-1-4.5 0-7z" />
              </svg>
              <div className="ring-number">{streak}</div>
              <div className="ring-caption">day streak</div>
            </div>
          </div>

          <div className="hero-copy">
            <h1>
              {streak === 0
                ? `${today}'s streak is still unclaimed`
                : `${streak} day${streak > 1 ? "s" : ""} strong — keep it going`}
            </h1>
            <p>
              One quiz keeps the flame going. {daysToNext > 0 ? `${daysToNext} more day${daysToNext !== 1 ? "s" : ""} unlocks your next badge.` : "You've reached the next badge — keep going for the one after!"}
            </p>
            <button className="cta" onClick={onStartQuiz}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M5 3l14 9-14 9V3z" />
              </svg>
              Start today's quiz
            </button>
          </div>
        </div>

        <div className="hero-right">
          <div className="stat">
            <span className="stat-value">{bestStreak}</span>
            <span className="stat-label">Best streak</span>
          </div>
          <div className="stat-divider" />
          <div className="stat">
            <span className="stat-value">{quizzesThisMonth}</span>
            <span className="stat-label">Quizzes this month</span>
          </div>
          <div className="stat-divider" />
          <div className="stat">
            <span className="stat-value">{daysToNext}</span>
            <span className="stat-label">Days to next badge</span>
          </div>
        </div>
      </section>

      {/* ---------- This week ---------- */}
      <section>
        <h2>This week</h2>
        <div className="week-card">
          <div className="week-track">
            <div className="line" />
            {week.map((d) => (
              <div key={d.label} className={`day${d.label === today ? " today" : ""}${d.done ? " done" : ""}`}>
                <div className="day-dot">{d.done ? "\u2713" : d.short}</div>
                <span className="day-label">{d.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Streak rewards ---------- */}
      <section>
        <h2>Streak rewards</h2>
        <div className="badge-card">
          <div className="badge-track">
            <div className="line" />
            <div className="fill" style={{ width: `${Math.min((streak / 30) * 100, 100)}%` }} />
            <Milestone icon={String.fromCodePoint(0x1F949)} name="Bronze Badge" days={7} streak={streak} />
            <Milestone icon={String.fromCodePoint(0x1F948)} name="Silver Badge" days={14} streak={streak} />
            <Milestone icon={String.fromCodePoint(0x1F3C6)} name="Gold Badge" days={30} streak={streak} />
          </div>
        </div>
      </section>
    </div>
  );
}

function Milestone({ icon, name, days, streak }) {
  const reached = streak >= days;
  return (
    <div className="milestone">
      <div className={`milestone-dot${reached ? " reached" : ""}`}>{icon}</div>
      <div className="milestone-name">{name}</div>
      <div className="milestone-days">{days} days</div>
    </div>
  );
}
