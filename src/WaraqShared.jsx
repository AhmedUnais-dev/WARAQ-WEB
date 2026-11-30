// src/WaraqShared.jsx — pieces of the Nov 28 redesign shell shared by our pages.
// Icon paths come from the redesign zip (data.js); no demo data lives here.
import { useEffect, useState } from "react";

export const ICON = {
  Home: "M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  Subjects: "M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM9 8h6",
  "AI Tutor": "M5 9h14v10H5zM12 5v4M9 13h.01M15 13h.01",
  "Past Papers": "M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6",
  "MCQ Practice":
    "M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5M12 17h.01",
  Leaderboard: "M7 4h10v5a5 5 0 0 1-10 0zM12 14v4M8 21h8",
  "Weak Spots":
    "M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zM12 12h.01",
  "Daily Streak": "M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z",
  Moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z",
  tri: "M4 20V4l16 16zM8 15v1",
  bolt: "M13 2L5 14h6l-1 8 8-12h-6z",
  flask: "M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M8 15h8",
  dna: "M8 3c0 5 8 6 8 11s-8 6-8 7M16 3c0 5-8 6-8 11s8 6 8 7M9 8h6M9 16h6",
  book: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19a2 2 0 0 1 2-2h13",
  feather: "M20 4c-8 0-13 5-13 12l-3 4M20 4c0 8-5 13-12 13M9 13h6",
  laptop: "M5 5h14v10H5zM2 19h20",
  arrow: "M5 12h14M13 6l6 6-6 6",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  chev: "M6 9l6 6 6-6",
  plus: "M12 5v14M5 12h14",
  chat: "M4 5h16v11H9l-5 4z",
  trophy: "M7 4h10v5a5 5 0 0 1-10 0zM12 14v4M8 21h8",
};

export function Icon({ n, className = "" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICON[n]} />
    </svg>
  );
}

export const Arrow = () => <Icon n="arrow" />;

/** Subject glyph: redesign SVG icon where we have one, emoji otherwise. */
const SUBJ_ICON_KEY = {
  Mathematics: "tri",
  Physics: "bolt",
  Chemistry: "flask",
  Biology: "dna",
  English: "book",
  Sindhi: "feather",
  "Computer Science": "laptop",
  "Pakistan Studies": "pk",
};
const SUBJ_EMOJI = {
  Urdu: "✏️",
  Islamiyat: "☪️",
  Economics: "📈",
  Statistics: "📊",
  Accounting: "📒",
};

export function SubjectGlyph({ name }) {
  const key = SUBJ_ICON_KEY[name];
  if (key === "pk") return "PK";
  if (key) return <Icon n={key} />;
  return <span className="emo">{SUBJ_EMOJI[name] || "📚"}</span>;
}

/** true shortly after mount - used to animate bar widths */
export function useGrow(delay = 60) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setOn(true), delay);
    return () => clearTimeout(t);
  }, [delay]);
  return on;
}

const reduced = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** animates 0 -> n (cubic ease-out) */
export function Count({ n, suffix = "" }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const red = reduced();
    let raf;
    const t0 = performance.now() + (red ? 0 : 250);
    const f = (t) => {
      const p = red ? 1 : Math.min(1, Math.max(0, (t - t0) / 1000));
      setV(Math.round(n * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  return (
    <>
      {v}
      {suffix}
    </>
  );
}

/** open/close state for a dropdown that closes on any outside click */
export function useMenu() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [open]);
  return [open, setOpen];
}

/** score colour used across the redesign (red / amber / green) */
export const scoreColor = (n) =>
  n <= 2 ? "var(--crim)" : n === 3 ? "var(--warn)" : "var(--ok)";
