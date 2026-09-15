import { useState, useEffect, useRef } from "react";
import { T, G, NAV, useTheme, setDarkTheme, IconHome, IconBook, IconAI, IconPaper, IconMCQ, IconTrophy, IconUser, IconRadar } from "./theme";
import "./Dashboard.css";
import "./dark.css";
import Subjects from "./Subjects";
import AITutor from "./AITutor";
import MCQPractice from "./MCQPractice";
import PastPapers from "./PastPapers";
import Leaderboard from "./Leaderboard";
import WeakSpotRadar from "./WeakSpotRadar";
import DailyStreak from "./DailyStreak";
import { getAllQuizDates, getQuizStats, isEmailVerified, sendVerificationEmail, dayStr, getUserProfile, updateUserProfile } from "./firebase";
import { getSubjectsForUser, getChaptersForSubject } from "./curriculum";
import AvatarPicker, { getAvatarOption } from "./AvatarPicker";
import PrivacyPolicy from "./PrivacyPolicy";

const ICONS = { home: IconHome, subjects: IconBook, ai: IconAI, papers: IconPaper, mcq: IconMCQ, leaderboard: IconTrophy, radar: IconRadar, streak: IconMCQ };

function IconTheme({ active }) {
  return (
    <svg style={{ width: 16, height: 16, flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke={active ? "#fff" : "#9AA3B5"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
    </svg>
  );
}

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
  const correct = user.correctAnswers || 0;
  const wrong = Math.max(0, (stats?.totalQs || 0) - correct);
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

function VerificationBanner() {
  const [verified, setVerified] = useState(() => isEmailVerified());
  const [status, setStatus] = useState("idle"); // idle | sending | ok | error

  // Re-check verification periodically so the banner disappears on its own
  // once the user confirms their email (previously it was frozen at mount).
  useEffect(() => {
    const id = setInterval(() => {
      if (isEmailVerified()) setVerified(true);
    }, 5000);
    return () => clearInterval(id);
  }, []);

  if (verified) return null;

  const send = async () => {
    setStatus("sending");
    try {
      await sendVerificationEmail();
      setStatus("ok");
    } catch {
      setStatus("error");
    }
  };

  return (
    <div className="verify-banner" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, background: "#FFF8E1", border: `1px solid #F5E6B8`, borderRadius: 10, padding: "10px 16px", marginBottom: 18 }}>
      <div style={{ fontSize: 12.5, color: T.text }}>
        <span style={{ fontWeight: 600 }}>Verify your email</span> — {status === "ok" ? "Verification link sent. Check your inbox." : "confirm it to secure your account."}
      </div>
      {status !== "ok" && (
        <button
          onClick={send}
          disabled={status === "sending"}
          style={{ flexShrink: 0, padding: "6px 14px", borderRadius: 8, border: "none", background: G, color: "#fff", fontSize: 12.5, fontWeight: 600, cursor: status === "sending" ? "wait" : "pointer", opacity: status === "sending" ? 0.6 : 1 }}
        >
          {status === "sending" ? "Sending..." : "Send link"}
        </button>
      )}
    </div>
  );
}



function Account({ user, onLogout, onUserUpdate, onShowPrivacy }) {
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [editingSchool, setEditingSchool] = useState(false);
  const [editingGrade, setEditingGrade] = useState(false);
  const [schoolValue, setSchoolValue] = useState(user.school || "");
  const [gradeValue, setGradeValue] = useState(user.grade || "9");
  const [saving, setSaving] = useState(false);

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
    try {
      const patch = { school: schoolValue.trim(), schoolEdited: true };
      await updateUserProfile(user.uid, patch);
      onUserUpdate?.(patch);
      setEditingSchool(false);
    } catch {}
    setSaving(false);
  };

  const saveGrade = async () => {
    if (!gradeValue) return;
    setSaving(true);
    try {
      const patch = { grade: gradeValue };
      await updateUserProfile(user.uid, patch);
      onUserUpdate?.(patch);
      setEditingGrade(false);
    } catch {}
    setSaving(false);
  };

  return (
    <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 10, padding: 24, maxWidth: 420, margin: "0 auto" }}>
      <div style={{ fontSize: 15, fontWeight: 700, color: T.text, marginBottom: 16 }}>Account details</div>
      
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
      {earned.length === 0 && (
        <div style={{ marginTop: 20, background: T.card, borderRadius: 10, padding: 14, textAlign: "center", border: `1px solid ${T.border}` }}>
          <div style={{ fontSize: 20, marginBottom: 4 }}>{String.fromCodePoint(0x1F3C5)}</div>
          <div style={{ fontSize: 12, color: T.sub, fontWeight: 500 }}>Complete a {7 - (streak || 0)}-day streak to earn your first badge!</div>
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

function toShortDay(dateStr) {
  const d = new Date(dateStr + "T12:00:00");
  return ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][d.getDay()];
}

function computeStreakData(quizDates, totalQuizzesThisMonth = 0) {
  if (!quizDates || quizDates.length === 0) {
    return { streak: 0, today: toShortDay(dayStr()), week: [], bestStreak: 0, quizzesThisMonth: 0, nextBadgeDays: 7 };
  }

  const today = new Date();
  const todayStr = dayStr(today);
  const dayNames = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  const todayName = dayNames[today.getDay()];

  // --- Week (Mon-Sun of current week) ---
  const dayOfWeek = today.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekDates = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + mondayOffset + i);
    weekDates.push(dayStr(d));
  }
  const weekLabels = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  const weekShorts = ["M","T","W","T","F","S","S"];
  const dateSet = new Set(quizDates);
  const week = weekLabels.map((label, i) => ({
    label,
    short: weekShorts[i],
    done: dateSet.has(weekDates[i]),
  }));

  // --- Streak (consecutive days ending today or yesterday) ---
  const sorted = [...new Set(quizDates)].sort();
  let streak = 0;
  // Try counting from today backwards
  let checkDate = new Date(today);
  // If today has no quiz, start from yesterday
  if (!dateSet.has(todayStr)) {
    checkDate.setDate(checkDate.getDate() - 1);
  }
  while (dateSet.has(dayStr(checkDate))) {
    streak++;
    checkDate.setDate(checkDate.getDate() - 1);
  }

  // --- Best streak (longest historical run) ---
  let bestStreak = 0;
  let run = 0;
  let prev = null;
  for (const d of sorted) {
    if (prev) {
      const prevDate = new Date(prev + "T12:00:00");
      const currDate = new Date(d + "T12:00:00");
      const diffDays = Math.round((currDate - prevDate) / 86400000);
      if (diffDays === 1) {
        run++;
      } else {
        run = 1;
      }
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
    prev = d;
  }

  // --- Quizzes this month (use firebase count — includes multiple quizzes per day) ---
  const quizzesThisMonth = totalQuizzesThisMonth;

  // --- Next badge days ---
  let nextBadgeDays = 30;
  if (streak < 7) nextBadgeDays = 7;
  else if (streak < 14) nextBadgeDays = 14;
  else nextBadgeDays = 30;

  return { streak, today: todayName, week, bestStreak, quizzesThisMonth, nextBadgeDays };
}

export default function Dashboard({ user, onLogout, onGoHome, onUserUpdate }) {
  const [active, setActive] = useState("home");
  const [streakData, setStreakData] = useState(null);
  const [freshUser, setFreshUser] = useState(user);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem("waraq_dark") === "1"; } catch { return false; }
  });
  const mainRef = useRef(null);
  useTheme();
  const initials = (freshUser.name || "Student").split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase();
  const titles = { home:"Home", subjects:"Subjects", ai:"AI Tutor", papers:"Past Papers", mcq:"MCQ Practice", leaderboard:"Leaderboard", radar:"Weak Spot Radar", account:"Account", streak:"Daily Streak" };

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
  useEffect(() => { setFreshUser(user); }, [user]);

  // Refetch user profile when returning to home/account (quiz may have updated stats)
  useEffect(() => {
    if ((active === "home" || active === "account") && user?.uid) {
      getUserProfile(user.uid).then((p) => {
        if (p) { setFreshUser(p); onUserUpdate?.(p); }
      }).catch(() => {});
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
        .then(({ dates, totalQuizzes }) => {
          if (!active) return;
          const computed = computeStreakData(dates, totalQuizzes);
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
  }, [user?.uid, user?.currentStreak, user?.longestStreak]);

  return (
    <div className="dash-layout" style={{ minHeight: "100vh", background: T.bg, fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <div className="dash-sidebar" style={{ width: 200, background: dark ? T.sidebar : "#FFFFFF", borderRight: dark ? "1px solid rgba(255,255,255,0.06)" : "1px solid #e7e8f2", padding: "20px 12px", display: "flex", flexDirection: "column", gap: 2 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 10px 22px" }}>
          <div style={{ width: 28, height: 28, borderRadius: 8, background: G, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 700, fontSize: 12 }}>W</div>
          <div style={{ color: dark ? "#fff" : "#1c1d27", fontWeight: 700, fontSize: 15 }}>WARAQ</div>
        </div>
        {NAV.map(n => {
          const IconComp = ICONS[n.id];
          const isActive = active === n.id;
          return (
            <div key={n.id} onClick={() => setActive(n.id)} style={{ padding: "9px 12px", borderRadius: 8, background: isActive ? (dark ? "rgba(91,94,244,0.18)" : "linear-gradient(135deg,#5B5EF4,#4548D6)") : "transparent", color: isActive ? "#fff" : (dark ? "#9AA3B5" : "#8A8D9F"), fontSize: 13, fontWeight: isActive ? 600 : 400, cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }}>
              {IconComp && <IconComp active={isActive} />}
              {n.label}
            </div>
          );
        })}
        <div style={{ flex: 1 }} />
        <div className="dash-side-row sep" onClick={toggleDark} style={{ color: dark ? "#9AA3B5" : "#8A8D9F" }}>
          <IconTheme active={dark} />
          Dark mode
          <span className={`dash-theme-badge${dark ? " on" : ""}`}>{dark ? "ON" : "OFF"}</span>
        </div>
        <div onClick={() => setActive("account")} style={{ padding: "9px 12px", borderRadius: 8, background: active==="account" ? (dark ? "rgba(91,94,244,0.18)" : "linear-gradient(135deg,#5B5EF4,#4548D6)") : "transparent", color: active==="account" ? "#fff" : (dark ? "#9AA3B5" : "#8A8D9F"), fontSize: 13, fontWeight: active==="account" ? 600 : 400, cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }}>
          <IconUser active={active==="account"} />
          Account
        </div>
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
        {active!=="ai" && <VerificationBanner />}
        {active==="subjects" && <Subjects user={freshUser} onNavigate={setActive} onHome={goHome} />}
        {active==="ai" && <AITutor user={freshUser} onHome={goHome} />}
        {active==="papers" && <PastPapers user={freshUser} onNavigate={setActive} onHome={goHome} />}
        {active==="mcq" && <MCQPractice user={freshUser} onNavigate={setActive} onHome={goHome} />}
        {active==="leaderboard" && <Leaderboard user={freshUser} onNavigate={setActive} onHome={goHome} />}
        {active==="radar" && <WeakSpotRadar user={freshUser} onNavigate={setActive} />}
        {active==="streak" && (
          <DailyStreak
            streak={streakData?.streak ?? 0}
            today={streakData?.today ?? toShortDay(dayStr())}
            week={streakData?.week ?? []}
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