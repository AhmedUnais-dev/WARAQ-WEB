// oxlint-disable react/only-export-components -- design tokens, hooks and icon
// components intentionally live in one module; splitting would touch every
// import across the app (do as a dedicated refactor, not a lint fix).
// src/theme.jsx — design tokens + reactive dark-mode theme
import { useState, useEffect } from "react";

const LIGHT = {
  bg: "#F7F8FA",
  card: "#FFFFFF",
  border: "#E4E7EC",
  text: "#151821",
  sub: "#6B7280",
  muted: "#9AA1AE",
  primary: "#5B5EF4",
  primaryDark: "#4548D6",
};

const DARK = {
  bg: "#0E1116",
  card: "#171A21",
  border: "#262B33",
  text: "#E9EBF0",
  sub: "#9AA3B1",
  muted: "#6E7480",
  primary: "#7C80FF",
  primaryDark: "#5B5EF4",
};

export const T = {
  ...LIGHT,
  accent: "#00A389",
  gold: "#B8860B",
  danger: "#D9412F",
  success: "#1E9E5A",
  sidebar: "#151821",
  sidebarText: "#9AA3B5",
  sidebarActive: "rgba(91,94,244,0.18)",
};

let darkEnabled = false;
const listeners = new Set();

// Live gradient — reassigned by applyTheme so dark-mode screens re-render
// with the dark primary colors (Dashboard subscribes via useTheme()).
export let G = `linear-gradient(135deg,${LIGHT.primary},${LIGHT.primaryDark})`;

function applyTheme() {
  const src = darkEnabled ? DARK : LIGHT;
  T.bg = src.bg;
  T.card = src.card;
  T.border = src.border;
  T.text = src.text;
  T.sub = src.sub;
  T.muted = src.muted;
  T.primary = src.primary;
  T.primaryDark = src.primaryDark;
  G = `linear-gradient(135deg,${src.primary},${src.primaryDark})`;
  listeners.forEach((l) => l());
}

export function setDarkTheme(v) {
  const next = v === true;
  if (darkEnabled === next) return;
  darkEnabled = next;
  applyTheme();
}

// Re-render the calling component whenever the theme flips.
export function useTheme() {
  const [, setTick] = useState(0);
  useEffect(() => {
    listeners.add(setTick);
    return () => listeners.delete(setTick);
  }, []);
  return darkEnabled;
}

export const STREAMS = ["Pre-Engineering", "Pre-Medical", "Computer Science", "Commerce"];

export const NAV = [
  { id: "home", label: "Home" },
  { id: "subjects", label: "Subjects" },
  { id: "ai", label: "AI Tutor" },
  { id: "papers", label: "Past Papers" },
  { id: "mcq", label: "MCQ Practice" },
  { id: "leaderboard", label: "Leaderboard" },
  { id: "radar", label: "Weak Spots" },
  { id: "streak", label: "Daily Streak" },
];

const iconStyle = { width: 16, height: 16, flexShrink: 0 };

export function IconHome({ active }) {
  const c = active ? "#fff" : "#9AA3B5";
  return (
    <svg style={iconStyle} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  );
}

export function IconBook({ active }) {
  const c = active ? "#fff" : "#9AA3B5";
  return (
    <svg style={iconStyle} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 016.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
    </svg>
  );
}

export function IconAI({ active }) {
  const c = active ? "#fff" : "#9AA3B5";
  return (
    <svg style={iconStyle} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="10" rx="2" />
      <circle cx="9" cy="16" r="1" />
      <circle cx="15" cy="16" r="1" />
      <path d="M8 11V7a4 4 0 018 0v4" />
    </svg>
  );
}

export function IconPaper({ active }) {
  const c = active ? "#fff" : "#9AA3B5";
  return (
    <svg style={iconStyle} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  );
}

export function IconMCQ({ active }) {
  const c = active ? "#fff" : "#9AA3B5";
  return (
    <svg style={iconStyle} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3" />
      <circle cx="12" cy="17" r="0.5" fill={c} />
    </svg>
  );
}

export function IconTrophy({ active }) {
  const c = active ? "#fff" : "#9AA3B5";
  return (
    <svg style={iconStyle} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 9H4.5a2.5 2.5 0 010-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 000-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20 7 22" />
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20 17 22" />
      <path d="M18 2H6v7a6 6 0 1012 0V2z" />
    </svg>
  );
}

export function IconUser({ active }) {
  const c = active ? "#fff" : "#9AA3B5";
  return (
    <svg style={iconStyle} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

export function IconRadar({ active }) {
  const c = active ? "#fff" : "#9AA3B5";
  return (
    <svg style={iconStyle} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
      <line x1="12" y1="2" x2="12" y2="6" />
      <line x1="12" y1="18" x2="12" y2="22" />
      <line x1="2" y1="12" x2="6" y2="12" />
      <line x1="18" y1="12" x2="22" y2="12" />
    </svg>
  );
}

export function IconArrowLeft() {
  return (
    <svg style={{ width: 14, height: 14 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
  );
}

export function IconCheck() {
  return (
    <svg style={{ width: 14, height: 14 }} viewBox="0 0 24 24" fill="none" stroke={T.success} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
  );
}

export function IconX() {
  return (
    <svg style={{ width: 14, height: 14 }} viewBox="0 0 24 24" fill="none" stroke={T.danger} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
  );
}

export function IconClock() {
  return (
    <svg style={{ width: 14, height: 14 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
  );
}

export const btnPrimary = {
  padding: "10px 18px",
  borderRadius: 8,
  border: "none",
  background: G,
  color: "#FFFFFF",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
};

export const btnSecondary = {
  padding: "10px 18px",
  borderRadius: 8,
  border: `1px solid ${T.border}`,
  background: "#FFFFFF",
  color: T.text,
  fontSize: 13,
  fontWeight: 500,
  cursor: "pointer",
};
