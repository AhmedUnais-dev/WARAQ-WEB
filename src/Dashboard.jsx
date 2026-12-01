import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { T, G, IconHome, IconAI, IconMCQ, IconTrophy, IconUser, IconRadar } from "./theme";
import "./Dashboard.css";
// Dark mode has been removed from the app (light-only now) — dark.css is
// intentionally no longer imported, so its body.dark-mode rules never apply.
// Redesign tokens/layout must load BEFORE the page stylesheets: its universal
// .wqa* reset is single-class specificity, so a later import would zero every
// padding/margin the page CSS sets (AvatarPicker, MCQ shell, ...).
import "./WaraqApp.css";
import Subjects from "./Subjects";
import AITutor from "./AITutor";
import MCQPractice from "./MCQPractice";
import PastPapers from "./PastPapers";
import Leaderboard from "./Leaderboard";
import WeakSpotRadar from "./WeakSpotRadar";
import DailyStreak from "./DailyStreak";
import { getAllQuizDates, getQuizStats, getSubjectStats, dayStr, getUserProfile, updateUserProfile, ensurePublicProfile } from "./firebase";
import { touchLastActive } from "./lastActive";
import { setEmailReminders } from "./reminders-prefs";
import { toShortDay, computeStreakData } from "./streakData";
import { getSubjectsForUser, getChaptersForSubject } from "./curriculum";
import AvatarPicker from "./AvatarPicker";
import { getAvatarOption } from "./avatarUtils";
import PrivacyPolicy from "./PrivacyPolicy";
import WaraqSidebar from "./WaraqSidebar";
import { Icon, Arrow, Count, useGrow, scoreColor } from "./WaraqShared";

// The notebook sidebar addresses pages by display name; the Dashboard routes
// on lowercase ids ("Weak Spots" is the radar page, etc.).
const PAGE_IDS = {
  Home: "home",
  Subjects: "subjects",
  "AI Tutor": "ai",
  "Exam Coach": "coach",
  "Past Papers": "papers",
  "MCQ Practice": "mcq",
  "Weak Spots": "radar",
  Leaderboard: "leaderboard",
  "Daily Streak": "streak",
};
const PAGE_NAMES = Object.fromEntries(Object.entries(PAGE_IDS).map(([name, id]) => [id, name]));
// Exam Coach is a lazy chunk: the syllabus JSON (130 KB) + component only
// download when the student opens the page.
const CoachPage = lazy(() => import("./exam-coach/CoachPage.jsx"));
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

  const grow = useGrow();
  const topics = hotTopics(user, 4);
  const recent = (stats?.recent || []).slice(0, 5);
  const lastQuiz = (stats?.recent || [])[0];
  // Share of a 5-point scale, so one colour helper can grade any quiz.
  const grade5 = (a) => Math.max(0, Math.min(5, Math.round((a.score / (a.total || 1)) * 5)));
  const sum = correct + wrong || 1;

  const subjectColors = {
    Physics: "#7C5CFF", Chemistry: "#16A34A",
    Biology: "#14B8A6", Mathematics: "#F59E0B",
    English: "#E5384D", Urdu: "#EC4899",
    "Pakistan Studies": "#06B6D4", Islamiyat: "#8B5CF6",
    "Computer Science": "#3B82F6", Economics: "#10B981", Statistics: "#F97316",
  };
  const empty = { fontSize: 13.5, color: "var(--mute)", padding: "16px 0 18px", lineHeight: 1.5 };

  return (
    <>
      {/* Hero */}
      <section className="card hero">
        <div>
          <span className="eb">Ready to practice?</span>
          <h2>
            {pts > 0 ? (
              <>
                You have <mark className="hl">{pts.toLocaleString()} points</mark> — keep climbing!
              </>
            ) : (
              "Pick a subject and start your first quiz"
            )}
          </h2>
          <p>
            {lastQuiz
              ? `Your last quiz was ${relativeTime(lastQuiz.createdAt)} — a short one today keeps things moving.`
              : "No quizzes yet — your first one takes about five minutes."}
          </p>
          <button className="btn" onClick={() => onNavigate("mcq")}>
            Start a quiz <Arrow />
          </button>
        </div>
        <div>
          <div className="stats">
            <div className="sx"><b><Count n={stats?.totalQuizzes ?? quizzes} /></b><span>Quizzes</span></div>
            <div className="sx"><b><Count n={Math.min(100, accuracy)} suffix="%" /></b><span>Accuracy</span></div>
            <div className="sx"><b><Count n={totalQs || correct} /></b><span>Answered</span></div>
          </div>
          <div className="split">
            <div className="bar">
              <i style={{ width: grow ? `${(correct / sum) * 100}%` : 0, background: "var(--ok)" }} />
              <i style={{ width: grow ? `${(wrong / sum) * 100}%` : 0, background: "var(--crim)" }} />
            </div>
            <div className="lg">
              <span className="g">{correct} correct</span>
              <span className="r">{wrong} wrong</span>
            </div>
          </div>
        </div>
      </section>

      {/* Two columns */}
      <section className="two">
        <div className="card pad">
          <h3>Top topics to try</h3>
          {topics.length > 0 ? (
            topics.map((t) => (
              <button
                className="row"
                style={{ "--c": subjectColors[t.subject] || "var(--indigo)", width: "100%", textAlign: "left" }}
                key={t.name}
                onClick={() => onNavigate("mcq")}
              >
                <div><b>{t.name}</b><small>{t.subject}</small></div>
                <span className="v">{t.freq}%</span>
              </button>
            ))
          ) : (
            <p style={empty}>Pick a subject in MCQ Practice to see popular topics here.</p>
          )}
        </div>

        <div className="card pad">
          <h3>Recent activity</h3>
          {recent.length > 0 ? (
            recent.map((a, i) => (
              <div className="row" style={{ "--c": scoreColor(grade5(a)) }} key={i}>
                <div><b>{a.subject}</b></div>
                <span className="ago">{relativeTime(a.createdAt)}</span>
                <span className="sc2">{a.score}/{a.total}</span>
              </div>
            ))
          ) : (
            <p style={empty}>No activity yet — your finished quizzes and scores will show up here.</p>
          )}
        </div>
      </section>
    </>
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
  // Reminder emails default ON; only an explicit `false` opts out (store.js rule).
  const [emailOn, setEmailOn] = useState(user.emailReminders !== false);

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

  // Exam reminder emails: optimistic toggle, rolled back if the write fails.
  const toggleEmail = async () => {
    const next = !emailOn;
    setEmailOn(next);
    setSaveError("");
    try {
      await setEmailReminders(user.uid, next);
      onUserUpdate?.({ emailReminders: next });
    } catch (err) {
      setEmailOn(!next);
      console.error("[WARAQ] emailReminders failed:", err?.code || err?.message || err);
      setSaveError("Couldn't save that change — check your connection and try again.");
    }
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

      {/* Exam reminder emails — off only when the student explicitly opted out */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: `1px solid ${T.border}`, fontSize: 13 }}>
        <span style={{ color: T.sub }}>Reminder emails</span>
        <button type="button" role="switch" aria-checked={emailOn} aria-label="Reminder emails" onClick={toggleEmail}
          style={{
            border: `1px solid ${emailOn ? G : T.border}`, background: emailOn ? G : T.card,
            color: emailOn ? "#fff" : T.sub, borderRadius: 999, padding: "4px 12px",
            fontSize: 11, fontWeight: 600, cursor: "pointer",
          }}>
          {emailOn ? "On" : "Off"}
        </button>
      </div>
      <div style={{ fontSize: 10, color: T.muted, marginTop: 2 }}>Study-plan nudges when you have been away</div>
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
  // Reminder emails point at /coach (vercel.json rewrites it to index.html):
  // land straight on the Exam Coach page when the URL says so.
  const [active, setActive] = useState(() =>
    typeof window !== "undefined" && window.location.pathname.replace(/\/+$/, "") === "/coach" ? "coach" : "home"
  );
  const [streakData, setStreakData] = useState(null);
  const [subjectStats, setSubjectStats] = useState(null);
  const [freshUser, setFreshUser] = useState(user);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const mainRef = useRef(null);
  const initials = (freshUser.name || "Student").split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase();
  const titles = { home:"Home", subjects:"Subjects", ai:"AI Tutor", coach:"Exam Coach", papers:"Past Papers", mcq:"MCQ Practice", leaderboard:"Leaderboard", radar:"Weak Spot Radar", account:"Account", streak:"Daily Streak" };

  // Sidebar profile row + dashed class chip (the Account page shows the rest).
  const sidebarSub = [freshUser.board || freshUser.school, freshUser.grade ? `Class ${freshUser.grade}` : ""].filter(Boolean).join(" · ") || "Waraq student";
  const classLabel = [
    freshUser.grade ? `Class ${freshUser.grade}` : "",
    freshUser.board,
    freshUser.stream && freshUser.stream !== "none" ? freshUser.stream : "",
  ].filter(Boolean).join(" · ") || "My class";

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

  // Reminder signal: mark the student active when the dashboard opens — at
  // most once per hour per device (see lastActive.js).
  useEffect(() => {
    if (user?.uid) touchLastActive(user.uid);
  }, [user?.uid]);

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
          badges={{
            ...(streakData?.streak > 0 ? { "Daily Streak": streakData.streak } : {}),
            "Exam Coach": { count: "new" },
          }}
          user={{ initials, name: freshUser.name || "Student", sub: sidebarSub }}
          classLabel={classLabel}
          onClassClick={() => setActive("account")}
          onProfileClick={() => setActive("account")}
        />
      </div>
      <div ref={mainRef} className="dash-main" style={{ flex: 1, padding: 0, overflowY: "auto", maxHeight: "100vh" }}>
        {active === "ai" ? (
          // AI Tutor keeps its own full-bleed shell (.wqt) outside .wqa so the
          // redesign's universal reset can't touch its styles.
          <AITutor user={freshUser} onHome={goHome} theme="light" />
        ) : (
        <div className="wqa">
          <div className="main">
            <div className="wrap">
              {/* Redesign topbar: eyebrow + page title, real chips on the right */}
              <div className="top">
                <div>
                  <div className="eb">
                    {[freshUser.board, freshUser.grade ? `Class ${freshUser.grade}` : "",
                      freshUser.stream && freshUser.stream !== "none" ? freshUser.stream : ""]
                      .filter(Boolean).join(" · ") || "Waraq"}
                  </div>
                  <h1>{titles[active]}</h1>
                </div>
                <div className="tchips">
                  <span className="tchip flame" title="Current streak">
                    <Icon n="Daily Streak" /><b>{streakData?.streak ?? 0}</b>
                  </span>
                  <span className="tchip" title="Points">
                    <Icon n="Leaderboard" /><b>{(freshUser.points || 0).toLocaleString()}</b> pts
                  </span>
                  <button className="tchip" onClick={goHome}>
                    <Icon n="Home" /> Home
                  </button>
                </div>
              </div>
              <div className="page" key={active}>
                {active==="home" && <Home user={freshUser} onNavigate={setActive} />}
                {active==="subjects" && <Subjects user={freshUser} onNavigate={setActive} onHome={goHome} scores={subjectStats} />}
                {active==="papers" && <PastPapers user={freshUser} onNavigate={setActive} onHome={goHome} />}
                {active==="mcq" && <MCQPractice user={freshUser} onNavigate={setActive} onHome={goHome} onUserUpdate={onUserUpdate} />}
                {active==="leaderboard" && <Leaderboard user={freshUser} onNavigate={setActive} onHome={goHome} />}
                {active==="radar" && <WeakSpotRadar user={freshUser} onNavigate={setActive} />}
                {active==="coach" && (
                  <Suspense fallback={<div style={{ fontSize: 13.5, color: "var(--mute)", padding: "18px 0" }}>Loading the coach…</div>}>
                    <CoachPage user={freshUser} stats={subjectStats} />
                  </Suspense>
                )}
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
            </div>
          </div>
        </div>
        )}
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