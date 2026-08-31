// src/theme.js
export const T = {
  bg:      "#F7F8FA",
  card:    "#FFFFFF",
  border:  "#E4E7EC",
  primary: "#5B5EF4",
  primaryDark: "#4548D6",
  accent:  "#00A389",
  gold:    "#B8860B",
  danger:  "#D9412F",
  success: "#1E9E5A",
  text:    "#151821",
  sub:     "#6B7280",
  muted:   "#9AA1AE",
  sidebar: "#151821",
  sidebarText: "#9AA3B5",
  sidebarActive: "rgba(91,94,244,0.18)",
};

export const G = `linear-gradient(135deg,${T.primary},${T.primaryDark})`;

export const STREAMS = ["Pre-Engineering", "Pre-Medical", "Computer Science", "Commerce"];

export const NAV = [
  { id: "home", label: "Home", icon: "🏠" },
  { id: "subjects", label: "Subjects", icon: "📚" },
  { id: "ai", label: "AI Tutor", icon: "🤖" },
  { id: "papers", label: "Past Papers", icon: "📄" },
  { id: "mcq", label: "MCQ Practice", icon: "🎯" },
  { id: "leaderboard", label: "Leaderboard", icon: "🏆" },
];

// Shared button style helpers so every button explicitly sets its own
// text color — prevents inherited-color bugs like invisible text.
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