// src/DailyStreak.jsx — Nov 28 redesign streak page (ring, week, badges).
// Accepts pre-computed props from Dashboard; rendering only.
import { useEffect, useState } from "react";
import { Arrow, Icon, useGrow } from "./WaraqShared";
import "./DailyStreak.css";

const CIRC = 2 * Math.PI * 66;
const NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const REWARDS = [["Bronze", 7, "#C27A3A"], ["Silver", 14, "#8A93A6"], ["Gold", 30, "#D49A0F"]];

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
  const grow = useGrow();
  const [arc, setArc] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setArc(true), 200);
    return () => clearTimeout(t);
  }, []);

  const progress = Math.min(streak / (nextBadgeDays || 7), 1);
  const daysToNext = Math.max((nextBadgeDays || 7) - streak, 0);

  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="shero">
        <div className="ring">
          <svg viewBox="0 0 170 170">
            <circle cx="85" cy="85" r="66" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="12" />
            <circle
              cx="85" cy="85" r="66" fill="none" stroke="#FF7A1A" strokeWidth="12" strokeLinecap="round"
              strokeDasharray={`${arc ? CIRC * progress : 0} ${CIRC}`}
              style={{ transition: "stroke-dasharray 1.2s cubic-bezier(.2,.8,.2,1)" }}
            />
          </svg>
          <div className="ct"><Icon n="Daily Streak" /><b>{streak}</b><span>day streak</span></div>
        </div>
        <div>
          <h2>
            {streak === 0
              ? `${today}'s streak is still unclaimed`
              : `${streak} day${streak > 1 ? "s" : ""} strong — keep it going`}
          </h2>
          <p>
            One quiz keeps the flame going.{" "}
            {daysToNext > 0
              ? `${daysToNext} more day${daysToNext !== 1 ? "s" : ""} unlocks your next badge.`
              : "You've reached the next badge — keep going for the one after!"}
          </p>
          <button className="btn o" onClick={onStartQuiz}>
            <Arrow /> Start today's quiz
          </button>
        </div>
        <div className="sstats">
          <div><b>{bestStreak}</b><span>Best streak</span></div>
          <div><b>{quizzesThisMonth}</b><span>This month</span></div>
          <div><b>{daysToNext}</b><span>Days to badge</span></div>
        </div>
      </section>

      <h3 className="sh">This week</h3>
      <section className="card week">
        {week.map((d, i) => (
          <div
            className={
              "dy" +
              (d.label === today ? " t" : "") +
              (d.done ? " done" : "")
            }
            key={d.label || i}
          >
            <div className="c1">
              {d.label === today ? <Icon n="Daily Streak" /> : d.done ? "✓" : d.short}
            </div>
            <small>{d.label || NAMES[i]}</small>
          </div>
        ))}
      </section>

      <h3 className="sh">Badges</h3>
      <section className="rw">
        {REWARDS.map(([name, days, m]) => (
          <div className="card rb" style={{ "--m": m }} key={name}>
            <div className="rh">
              <span className="med"><Icon n="star" /></span>
              <div><b>{name}</b><span>{days} days · {Math.min(streak, days)} of {days}</span></div>
            </div>
            <div className="pb"><i style={{ width: grow ? `${Math.min((streak / days) * 100, 100)}%` : 0 }} /></div>
          </div>
        ))}
      </section>
    </>
  );
}
