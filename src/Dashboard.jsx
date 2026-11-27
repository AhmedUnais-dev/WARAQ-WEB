import { useState, useEffect, useRef } from "react";
import { T, G, useTheme, setDarkTheme, IconHome, IconAI, IconMCQ, IconTrophy, IconUser, IconRadar } from "./theme";
import "./Dashboard.css";
import "./dark.css";
import Subjects from "./Subjects";
import AITutor from "./AITutor";
import MCQPractice from "./MCQPractice";
import PastPapers from "./PastPapers";
import Leaderboard from "./Leaderboard";
import WeakSpotRadar from "./WeakSpotRadar";
import DailyStreak from "./DailyStreak";
import { getAllQuizDates, getQuizStats, getSubjectStats, dayStr, getUserProfile, updateUserProfile, ensurePublicProfile } from "./firebase";
import { toShortDay, computeStreakData } from "./streakData";
import { getSubjectsForUser, getChaptersForSubject } from "./curriculum";
import AvatarPicker from "./AvatarPicker";
import { getAvatarOption } from "./avatarUtils";
import PrivacyPolicy from "./PrivacyPolicy";
import WaraqSidebar from "./WaraqSidebar";

// The notebook sidebar addresses pages by display name; the Dashboard routes
// on lowercase ids ("Weak Spots" is the radar page, etc.).
const PAGE_IDS = {
  Home: "home",
  Subjects: "subjects",
  "AI Tutor": "ai",
  "Past Papers": "papers",
  "MCQ Practice": "mcq",
  "Weak Spots": "radar",
  Leaderboard: "leaderboard",
  "Daily Streak": "streak",
};
const PAGE_NAMES = Object.fromEntries(Object.entries(PAGE_IDS).map(([name, id]) => [id, name]));
// Sidebar subject rows (colors from the zip). Scores are real per-subject
// accuracy from getSubjectStats; subjects without quiz history show "–".
const SIDEBAR_SUBJECTS = [
  { name: "Mathematics", color: "#F59E0B" },
  { name: "Physics", color: "#7C5CFF" },
  { name: "Chemistry", color: "#16A34A" },
  { name: "Biology", color: "#14B8A6" },
  { name: "English", color: "#E5384D" },
  { name: "Computer Science", color: "#3B82F6" },
];

function relativeTime(ts) {
  if (!ts) return "";
  const date = ts.toDate ? ts.toDate() : new Date(ts);
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function hotTopics(user, count = 4) {
  try {
    const subjects = getSubjectsForUser(user.grade, user.stream);
    const rows = subjects
      .flatMap((s) => (getChaptersForSubject(s, user.grade) || []).map((c) => ({ name: c.name, subject: s, freq: c.freq || 60 })))
      .sort((a, b) => b.freq - a.freq);
    const seen = new Set();
    const picks = [];
    for (const r of rows) {
      if (!seen.has(r.name)) { seen.add(r.name); picks.push(r); }
      if (picks.length >= count) break;
    }
    return picks;
  } catch {
    return [];
  }
}

function Home({ user, onNavigate }) {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    let active = true;
    if (user?.uid) {
      getQuizStats(user.uid).then((s) => active && setStats(s)).catch(() => active && setStats(null));
    }
    return () => { active = false; };
  }, [user?.uid]);

  const pts = user.points || 0;
  const quizzes = user.quizzesCompleted || 0;
  // Single source per row: stats (quiz history) when loaded, else the user doc.
  // The old mix — totalQs from history minus correctAnswers from the profile —
  // skewed the Wrong tile whenever the two drifted (history is capped at 200).
  const correct = stats ? (stats.correctQs || 0) : (user.correctAnswers || 0);
  const wrong = stats ? Math.max(0, stats.totalQs - (stats.correctQs || 0)) : 0;
  const totalQs = stats?.totalQs || 0;
  const accuracy = stats?.accuracyPercent
    ?? (totalQs > 0 ? Math.min(100, Math.round((correct / totalQs) * 100)) : 0);

  const topics = hotTopics(user, 4);
  const recent = (stats?.recent || []).slice(0, 5);

  const subjectColors = {
    Physics: "var(--teal, #0fb8a8)", Chemistry: "var(--gold, #eab308)",
    Biology: "#22C77A", Mathematics: "var(--indigo, #5b4ef4)",
    English: "var(--ember, #ff7a45)", Urdu: "#EC4899",
    "Pakistan Studies": "#06B6D4", Islamiyat: "#8B5CF6",
    "Computer Science": "#3B82F6", Economics: "#10B981", Statistics: "#F97316",
  };

  return (
    <div className="dash-home">
      {/* Hero */}
      <div className="dh-hero">
        <div className="dh-hero-copy">
          <div className="dh-hero-eyebrow">Ready to practice?</div>
          <h2>{pts > 0 ? `You have ${pts.toLocaleString()} points — keep climbing!` : "Pick a subject and start your first quiz"}</h2>
          <button className="dh-hero-cta" onClick={() => onNavigate("mcq")}>
            Start a quiz
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 6l6 6-6 6" /></svg>
          </button>
        </div>
        <div className="dh-hero-stats">
          <div className="dh-hstat"><span className="v pts">{pts.toLocaleString()}</span><span className="l">Points</span></div>
          <div className="dh-hstat"><span className="v">{stats?.totalQuizzes ?? quizzes}</span><span className="l">Quizzes</span></div>
          <div className="dh-hstat"><span className="v acc">{stats ? Math.min(100, accuracy) : accuracy}%</span><span className="l">Accuracy</span></div>
          <div className="dh-hstat"><span className="v">{stats?.correctQs ?? correct}</span><span className="l">Correct</span></div>
          <div className="dh-hstat"><span className="v wrong">{stats ? wrong : 0}</span><span className="l">Wrong</span></div>
        </div>
      </div>

      {/* Quick actions */}
      <div className="dh-actions">
        <div className="dh-action-card" onClick={() => onNavigate("subjects")}>
          <div className="dh-action-icon study">
            <span style={{ fontSize: 18 }}>{String.fromCodePoint(0x1F4DA)}</span>
          </div>
          <div className="dh-action-title"><strong>Study</strong><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 6l6 6-6 6" /></svg></div>
          <p className="dh-action-sub">Subjects, papers, MCQ practice</p>
        </div>
        <div className="dh-action-card" onClick={() => onNavigate("ai")}>
          <div className="dh-action-icon tutor">
            <span style={{ fontSize: 18 }}>{String.fromCodePoint(0x1F916)}</span>
          </div>
          <div className="dh-action-title"><strong>AI Tutor</strong><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 6l6 6-6 6" /></svg></div>
          <p className="dh-action-sub">Ask anything, get explanations</p>
        </div>
        <div className="dh-action-card" onClick={() => onNavigate("leaderboard")}>
          <div className="dh-action-icon compete">
            <span style={{ fontSize: 18 }}>{String.fromCodePoint(0x1F3C6)}</span>
          </div>
          <div className="dh-action-title"><strong>Compete</strong><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 6l6 6-6 6" /></svg></div>
          <p className="dh-action-sub">Leaderboard, your rank</p>
        </div>
      </div>

      {/* Two column */}
      <div className="dh-grid2">
        <div className="dh-panel">
          <h3>Top topics to try</h3>
          {topics.length > 0 ? topics.map((t) => (
            <div className="dh-topic-row" key={t.name} onClick={() => onNavigate("mcq")}>
              <div className="dh-topic-left">
                <span className="dh-subject-dot" style={{ background: subjectColors[t.subject] || T.primary }} />
                <div>
                  <div className="dh-topic-name">{t.name}</div>
                  <div className="dh-topic-subject">{t.subject}</div>
                </div>
              </div>
              <span className="dh-topic-pct" style={{ color: t.freq >= 95 ? "#e85d2b" : undefined, background: t.freq >= 95 ? "#fff1e9" : undefined }}>{t.freq}% included</span>
            </div>
          )) : <p style={{ fontSize: 13, color: "#8a8d9f" }}>Pick a subject in MCQ Practice to see popular topics here.</p>}
        </div>

        <div className="dh-panel">
          <h3>Recent activity</h3>
          {recent.length === 0 ? (
            <div className="dh-empty-activity">
              <p>No activity yet — your finished quizzes and scores will show up here.</p>
              <button className="dh-empty-cta" onClick={() => onNavigate("mcq")}>Take your first quiz</button>
            </div>
          ) : (
            <ul className="dh-activity-list">
              {recent.map((a, i) => (
                <li key={i}>
                  <div style={{ display: "flex", alignItems: "center" }}>
                    <span className="dh-activity-dot" style={{ background: a.score / a.total >= 0.7 ? "#22C77A" : "#e85d2b" }} />
                    <span>{a.subject} — {a.score}/{a.total}</span>
                  </div>
                  <span className="dh-activity-date">{relativeTime(a.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export function Account({ user, onLogout, onUserUpdate, onShowPrivacy }) {
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [editingSchool, setEditingSchool] = useState(false);
  const [editingGrade, setEditingGrade] = useState(false);
  const [schoolValue, setSchoolValue] = useState(user.school || "");
  const [gradeValue, setGradeValue] = useState(user.grade || "9");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const schoolEdited = user.schoolEdited === true;
  const avatarOpt = getAvatarOption(user.avatar);

  const streak = user.currentStreak || 0;
  const badges = [
    { icon: String.fromCodePoint(0x1F949), name: "Bronze", days: 7, desc: "7-day streak" },
    { icon: String.fromCodePoint(0x1F948), name: "Silver", days: 14, desc: "14-day streak" },
    { icon: String.fromCodePoint(0x1F3C6), name: "Gold", days: 30, desc: "30-day streak" },
  ];
  const earned = badges.filter((b) => streak >= b.days);

  const saveSchool = async () => {
    if (!schoolValue.trim() || schoolEdited) return;
    setSaving(true);
    setSaveError("");
    try {
      const patch = { school: schoolValue.trim(), schoolEdited: true };
      await updateUserProfile(user.uid, patch);
      onUserUpdate?.(patch);
      setEditingSchool(false);
    } catch (err) {
      console.error("[WARAQ] saveSchool failed:", err?.code || err?.message || err);
      setSaveError("Couldn't save — check your connection and try again.");
    }
    setSaving(false);
  };

  const saveGrade = async () => {
    if (!gradeValue) return;
    setSaving(true);
    setSaveError("");
    try {
      const patch = { grade: gradeValue };
      await updateUserProfile(user.uid, patch);
      onUserUpdate?.(patch);
      setEditingGrade(false);
    } catch (err) {
      console.error("[WARAQ] saveGrade failed:", err?.code || err?.message || err);
      setSaveError("Couldn't save — check your connection and try again.");
    }
    setSaving(false);
  };

  return (
    <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 10, padding: 24, maxWidth: 420, margin: "0 auto" }}>
      <div style={{ fontSize: 15, fontWeight: 700, color: T.text, marginBottom: 16 }}>Account details</div>
      {saveError && (
        <div style={{ fontSize: 12, color: "#F04A4A", background: "#FEF0EE", border: "1px solid #F5E6B8", borderRadius: 8, padding: "8px 10px", marginBottom: 12 }}>
          {saveError}
        </div>
      )}
      
      {/* Avatar Section */}
      <div style={{ textAlign: "center", marginBottom: 20 }}>
        {avatarOpt ? (
          <div style={{ width: 72, height: 72, borderRadius: "50%", background: `linear-gradient(145deg, ${avatarOpt.from}, ${avatarOpt.to})`, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 10px", boxShadow: "0 4px 12px rgba(0,0,0,0.2)" }}>
            <img src={`https://cdn.jsdelivr.net/gh/shuding/fluentui-emoji-unicode/assets/${avatarOpt.codepoint}_3d.png`} alt={avatarOpt.label} style={{ width: 48, height: 48, objectFit: "contain" }} onError={(e) => { e.target.style.display = 'none'; const fb = e.target.parentElement?.querySelector('span'); if (fb) fb.style.display = 'block'; }} />
            <span style={{ fontSize: 32, display: 'none' }}>{avatarOpt.emoji}</span>
          </div>
        ) : (
          <div style={{ width: 72, height: 72, borderRadius: "50%", background: "#EEF0FF", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 10px", color: T.primary, fontWeight: 700, fontSize: 22 }}>{(user.name || "S").charAt(0).toUpperCase()}</div>
        )}
        <button 
          onClick={() => setShowAvatarPicker(!showAvatarPicker)}
          style={{ padding: "8px 16px", borderRadius: 8, border: `1px solid ${T.border}`, background: T.card, color: T.text, fontSize: 12, fontWeight: 600, cursor: "pointer" }}
        >
          {showAvatarPicker ? "Close" : "Change Avatar"}
        </button>
      </div>
      {showAvatarPicker && (
        <div style={{ marginBottom: 20, padding: 16, background: T.card, borderRadius: 10, border: `1px solid ${T.border}` }}>
          <AvatarPicker 
            currentAvatarId={user.avatar} 
            onSaved={(avatarId) => {
              onUserUpdate?.({ avatar: avatarId });
              setShowAvatarPicker(false);
            }} 
          />
        </div>
      )}

      {/* Name */}
      <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: `1px solid ${T.border}`, fontSize: 13 }}>
        <span style={{ color: T.sub }}>Name</span><span style={{ color: T.text, fontWeight: 500 }}>{user.name}</span>
      </div>
      {/* Email */}
      <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: `1px solid ${T.border}`, fontSize: 13 }}>
        <span style={{ color: T.sub }}>Email</span><span style={{ color: T.text, fontWeight: 500 }}>{user.email}</span>
      </div>

      {/* School — editable 1 time */}
      <div style={{ padding: "10px 0", borderBottom: `1px solid ${T.border}`, fontSize: 13 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ color: T.sub }}>School</span>
          {editingSchool ? (
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <input value={schoolValue} onChange={(e) => setSchoolValue(e.target.value)} maxLength={200}
                style={{ width: 160, padding: "5px 8px", borderRadius: 6, border: `1px solid ${T.border}`, fontSize: 12, outline: "none", background: T.card, color: T.text }} />
              <button onClick={saveSchool} disabled={saving}
                style={{ padding: "4px 10px", borderRadius: 6, border: "none", background: G, color: "#fff", fontSize: 11, fontWeight: 600, cursor: saving ? "wait" : "pointer" }}>{saving ? "..." : "Save"}</button>
              <button onClick={() => { setEditingSchool(false); setSchoolValue(user.school); }}
                style={{ padding: "4px 8px", borderRadius: 6, border: `1px solid ${T.border}`, background: T.card, color: T.sub, fontSize: 11, cursor: "pointer" }}>Cancel</button>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ color: T.text, fontWeight: 500 }}>{user.school}</span>
              {!schoolEdited ? (
                <button onClick={() => setEditingSchool(true)}
                  style={{ padding: "3px 8px", borderRadius: 5, border: `1px solid ${T.border}`, background: T.card, color: T.primary, fontSize: 10, fontWeight: 600, cursor: "pointer" }}>Edit</button>
              ) : (
                <span style={{ fontSize: 9, color: T.muted, fontStyle: "italic" }}>locked</span>
              )}
            </div>
          )}
        </div>
        {!schoolEdited && !editingSchool && <div style={{ fontSize: 10, color: T.muted, marginTop: 2 }}>You can edit this once</div>}
      </div>

      {/* Board */}
      <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: `1px solid ${T.border}`, fontSize: 13 }}>
        <span style={{ color: T.sub }}>Board</span><span style={{ color: T.text, fontWeight: 500 }}>{user.board}</span>
      </div>

      {/* Grade — editable unlimited */}
      <div style={{ padding: "10px 0", borderBottom: `1px solid ${T.border}`, fontSize: 13 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ color: T.sub }}>Class</span>
          {editingGrade ? (
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <select value={gradeValue} onChange={(e) => setGradeValue(e.target.value)}
                style={{ padding: "5px 8px", borderRadius: 6, border: `1px solid ${T.border}`, fontSize: 12, outline: "none", background: T.card, color: T.text }}>
                {["9","10","11","12"].map(g => <option key={g} value={g}>{g}th</option>)}
              </select>
              <button onClick={saveGrade} disabled={saving}
                style={{ padding: "4px 10px", borderRadius: 6, border: "none", background: G, color: "#fff", fontSize: 11, fontWeight: 600, cursor: saving ? "wait" : "pointer" }}>{saving ? "..." : "Save"}</button>
              <button onClick={() => { setEditingGrade(false); setGradeValue(user.grade); }}
                style={{ padding: "4px 8px", borderRadius: 6, border: `1px solid ${T.border}`, background: T.card, color: T.sub, fontSize: 11, cursor: "pointer" }}>Cancel</button>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ color: T.text, fontWeight: 500 }}>{user.grade}th</span>
              <button onClick={() => setEditingGrade(true)}
                style={{ padding: "3px 8px", borderRadius: 5, border: `1px solid ${T.border}`, background: T.card, color: T.primary, fontSize: 10, fontWeight: 600, cursor: "pointer" }}>Edit</button>
            </div>
          )}
        </div>
      </div>

      {/* Stream */}
      {user.stream !== "none" && (
        <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: `1px solid ${T.border}`, fontSize: 13 }}>
          <span style={{ color: T.sub }}>Stream</span><span style={{ color: T.text, fontWeight: 500 }}>{user.stream}</span>
        </div>
      )}
      {earned.length > 0 && (
        <div style={{ marginTop: 20 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: T.text, marginBottom: 10 }}>🏆 Earned Badges</div>
          <div style={{ display: "flex", gap: 10 }}>
            {earned.map((b) => (
              <div key={b.name} style={{ background: "#FFF8E1", border: "1px solid #F5E6B8", borderRadius: 10, padding: "10px 14px", textAlign: "center", flex: 1 }}>
                <div style={{ fontSize: 22 }}>{b.icon}</div>
                <div style={{ fontSize: 12, fontWeight: 700, color: T.text }}>{b.name}</div>
                <div style={{ fontSize: 10, color: T.sub }}>{b.desc}</div>
              </div>
            ))}
          </div>
        </div>
      )}
      <div style={{ marginTop: 18, borderTop: `1px solid ${T.border}`, paddingTop: 14 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: T.muted, marginBottom: 10, letterSpacing: 0.5 }}>LEGAL</div>
        <div onClick={onShowPrivacy} style={{ padding: "10px 0", fontSize: 13, color: T.primary, fontWeight: 500, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span>Privacy Policy</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 18l6-6-6-6" /></svg>
        </div>
      </div>
      <button onClick={onLogout} style={{ marginTop: 12, width: "100%", padding: "10px 0", borderRadius: 8, border: `1px solid ${T.danger}`, background: T.card, color: T.danger, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>Log out</button>
    </div>
  );
}

export default function Dashboard({ user, onLogout, onGoHome, onUserUpdate }) {
  const [active, setActive] = useState("home");
  const [streakData, setStreakData] = useState(null);
  const [subjectStats, setSubjectStats] = useState(null);
  const [freshUser, setFreshUser] = useState(user);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem("waraq_dark") === "1"; } catch { return false; }
  });
  const mainRef = useRef(null);
  useTheme();
  const initials = (freshUser.name || "Student").split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase();
  const titles = { home:"Home", subjects:"Subjects", ai:"AI Tutor", papers:"Past Papers", mcq:"MCQ Practice", leaderboard:"Leaderboard", radar:"Weak Spot Radar", account:"Account", streak:"Daily Streak" };

  // Sidebar profile row + dashed class chip (the Account page shows the rest).
  const sidebarSub = [freshUser.board || freshUser.school, freshUser.grade ? `Class ${freshUser.grade}` : ""].filter(Boolean).join(" · ") || "Waraq student";
  const classLabel = [
    freshUser.grade ? `Class ${freshUser.grade}` : "",
    freshUser.board,
    freshUser.stream && freshUser.stream !== "none" ? freshUser.stream : "",
  ].filter(Boolean).join(" · ") || "My class";

  // Apply/persist the theme, and reset it on logout so Landing/Auth stay light.
  const applyDark = (v) => {
    setDarkTheme(v);
    document.documentElement.classList.toggle("dark-mode", v);
    document.body.classList.toggle("dark-mode", v);
  };
  useEffect(() => {
    applyDark(dark);
    try { localStorage.setItem("waraq_dark", dark ? "1" : "0"); } catch { /* storage unavailable */ }
  }, [dark]);
  useEffect(() => () => {
    setDarkTheme(false);
    document.documentElement.classList.remove("dark-mode");
    document.body.classList.remove("dark-mode");
  }, []);
  // Apply instantly on click (state effect above keeps the DOM in sync).
  const toggleDark = () => { applyDark(!dark); setDark(!dark); };

  // Keep local copy in sync with the prop (profile edits/refetches from parent).
  // Adjust during render — React's documented alternative to setState-in-effect.
  const [prevUser, setPrevUser] = useState(user);
  if (prevUser !== user) {
    setPrevUser(user);
    setFreshUser(user);
  }

  // Refetch user profile when returning to home/account (quiz may have updated stats)
  // onUserUpdate goes through a ref: the parent callback is recreated every App
  // render, so putting it in the deps would re-trigger this effect in a loop.
  const onUpdateRef = useRef(onUserUpdate);
  useEffect(() => { onUpdateRef.current = onUserUpdate; });
  useEffect(() => {
    if ((active === "home" || active === "account") && user?.uid) {
      let alive = true;
      getUserProfile(user.uid).then((p) => {
        if (alive && p) { setFreshUser(p); onUpdateRef.current?.(p); }
      }).catch(() => {});
      return () => { alive = false; };
    }
  }, [active, user?.uid]);

  // "Go Home" inside child pages → navigate to the Landing page (main page)
  const goHome = () => onGoHome();

  // Reset scroll position when switching between pages
  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [active]);

  // Fetch quiz dates and compute streak data
  useEffect(() => {
    let active = true;
    if (user?.uid) {
      getAllQuizDates(user.uid)
        .then(({ dates, quizzesThisMonth }) => {
          if (!active) return;
          const computed = computeStreakData(dates, quizzesThisMonth);
          // Fallback: if quizHistory is empty, use user doc streak fields
          if (computed.streak === 0 && (user.currentStreak || 0) > 0) {
            computed.streak = user.currentStreak;
            computed.bestStreak = Math.max(computed.bestStreak, user.longestStreak || 0);
          }
          setStreakData(computed);
        })
        .catch(() => {
          if (!active) return;
          const computed = computeStreakData([], 0);
          if (user.currentStreak || 0) {
            computed.streak = user.currentStreak;
            computed.bestStreak = user.longestStreak || 0;
          }
          setStreakData(computed);
        });
    }
    return () => { active = false; };
    // quizzesCompleted moves on every save while streak fields often don't
    // (same-day repeat) — without it the radar/streak card stayed stale after
    // a quiz that didn't change the streak.
  }, [user?.uid, user?.currentStreak, user?.longestStreak, user?.quizzesCompleted]);

  // Per-subject accuracy for the sidebar's subject rows. Reuses the same
  // session-cached quizHistory rows as the streak effect (saveQuizResult
  // invalidates the cache), and re-runs when a quiz moves quizzesCompleted.
  useEffect(() => {
    if (!user?.uid) return undefined;
    let alive = true;
    getSubjectStats(user.uid)
      .then((stats) => { if (alive) setSubjectStats(stats); })
      .catch(() => { /* sidebar simply shows "–" for every subject */ });
    return () => { alive = false; };
  }, [user?.uid, user?.quizzesCompleted]);

  // Ensure public leaderboard profile exists (creates if missing).
  // Keyed on uid + the stats it mirrors, NOT the whole user object — the old
  // [user] dep re-ran a Firestore read on every parent render (a new object
  // each time), even when nothing had changed. The profile itself goes through
  // a ref (same use-latest pattern as onUserUpdate above).
  const ensureProfileRef = useRef(user);
  useEffect(() => { ensureProfileRef.current = user; });
  useEffect(() => {
    if (user?.uid) {
      ensurePublicProfile(user.uid, ensureProfileRef.current)
        .catch((err) => console.error("[WARAQ] ensurePublicProfile failed:", err?.code || err?.message || err));
    }
  }, [user?.uid, user?.points, user?.quizzesCompleted, user?.correctAnswers]);

  return (
    <div className="dash-layout" style={{ minHeight: "100vh", background: T.bg, fontFamily: "system-ui, -apple-system, sans-serif" }}>
      {/* Notebook sidebar. The wrapper keeps only .dash-sidebar (flex-shrink: 0
          and the ≤768px display:none that hides it on phones, where the bottom
          nav takes over) — all styling lives in WaraqSidebar.css. */}
      <div className="dash-sidebar">
        <WaraqSidebar
          active={PAGE_NAMES[active] || ""}
          activeSubject={null}
          onNavigate={(page) => { const id = PAGE_IDS[page]; if (id) setActive(id); }}
          subjects={SIDEBAR_SUBJECTS.map((s) => ({ ...s, score: subjectStats?.[s.name] ?? null }))}
          badges={streakData?.streak > 0 ? { "Daily Streak": streakData.streak } : {}}
          user={{ initials, name: freshUser.name || "Student", sub: sidebarSub }}
          classLabel={classLabel}
          onClassClick={() => setActive("account")}
          onProfileClick={() => setActive("account")}
          theme={dark ? "dark" : "light"}
          onToggleTheme={toggleDark}
        />
      </div>
      <div ref={mainRef} className="dash-main" style={{ flex: 1, padding: active === "ai" ? 0 : 22, overflowY: "auto", maxHeight: "100vh" }}>
        {active !== "ai" && active !== "subjects" && active !== "leaderboard" && active !== "papers" && active !== "mcq" && (
        <div className="dash-topbar" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 38, height: 38, borderRadius: "50%", background: dark ? "rgba(139,145,255,0.18)" : "#EEF0FF", color: dark ? "#B7BAFF" : T.primary, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 13 }}>{initials}</div>
              <div>
                <div style={{ fontSize: 15, fontWeight: 700, color: T.text }}>{titles[active]}</div>
                <div style={{ fontSize: 11.5, color: T.sub }}>{freshUser.school} · {freshUser.board} · Class {freshUser.grade}{freshUser.stream!=="none" ? ` · ${freshUser.stream}` : ""}</div>
              </div>
            </div>
            <button onClick={goHome} className="dash-home-btn">
              ← Home
            </button>
        </div>
        )}
        {active==="home" && <Home user={freshUser} onNavigate={setActive} />}
        {active==="subjects" && <Subjects user={freshUser} onNavigate={setActive} onHome={goHome} />}
        {active==="ai" && <AITutor user={freshUser} onHome={goHome} theme={dark ? "dark" : "light"} />}
        {active==="papers" && <PastPapers user={freshUser} onNavigate={setActive} onHome={goHome} />}
        {active==="mcq" && <MCQPractice user={freshUser} onNavigate={setActive} onHome={goHome} onUserUpdate={onUserUpdate} />}
        {active==="leaderboard" && <Leaderboard user={freshUser} onNavigate={setActive} onHome={goHome} />}
        {active==="radar" && <WeakSpotRadar user={freshUser} onNavigate={setActive} />}
        {active==="streak" && (
          <DailyStreak
            streak={streakData?.streak ?? 0}
            today={streakData?.today ?? toShortDay(dayStr())}
            week={streakData?.week}
            bestStreak={streakData?.bestStreak ?? 0}
            quizzesThisMonth={streakData?.quizzesThisMonth ?? 0}
            nextBadgeDays={streakData?.nextBadgeDays ?? 7}
            onStartQuiz={() => setActive("mcq")}
          />
        )}
        {active==="account" && <Account user={freshUser} onLogout={onLogout} onUserUpdate={onUserUpdate} onShowPrivacy={() => setShowPrivacy(true)} />}
      </div>

      {/* Mobile bottom nav — only visible on small screens */}
      <nav className="dash-bottom-nav">
        {[{ id: "home", icon: IconHome, label: "Home" }, { id: "mcq", icon: IconMCQ, label: "Quiz" }, { id: "ai", icon: IconAI, label: "AI" }, { id: "radar", icon: IconRadar, label: "Radar" }, { id: "leaderboard", icon: IconTrophy, label: "Rank" }, { id: "account", icon: IconUser, label: "You" }].map((n) => {
          const isActive = active === n.id;
          return (
            <div key={n.id} className={`dash-bottom-item${isActive ? " active" : ""}`} onClick={() => setActive(n.id)}>
              <n.icon active={isActive} />
              <span>{n.label}</span>
            </div>
          );
        })}
      </nav>
      {showPrivacy && <PrivacyPolicy onClose={() => setShowPrivacy(false)} />}
    </div>
  );
}