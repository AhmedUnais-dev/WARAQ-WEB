// src/MobileAppShell.jsx — Mobile (≤768px) layout modeled on the Flutter app:
// app bar + drawer navigation, points banner, stat cards, feature grid + tools.
import { useState, useEffect } from "react";
import { T, useTheme, setDarkTheme } from "./theme";
import { Account } from "./Dashboard";
import { computeStreakData, toShortDay } from "./streakData";
import Subjects from "./Subjects";
import AITutor from "./AITutor";
import MCQPractice from "./MCQPractice";
import PastPapers from "./PastPapers";
import Leaderboard from "./Leaderboard";
import WeakSpotRadar from "./WeakSpotRadar";
import DailyStreak from "./DailyStreak";
import PrivacyPolicy from "./PrivacyPolicy";
import { getQuizStats, getAllQuizDates, dayStr } from "./firebase";
import "./mobile-shell.css";

const FEATURE_TILES = [
  { id: "subjects", emoji: "📚", label: "Subjects", sub: "Chapters by exam heat", colors: ["#5b5ef4", "#8b5cf6"] },
  { id: "ai", emoji: "🤖", label: "AI Tutor", sub: "Chat & explanations", colors: ["#00a389", "#00a896"] },
  { id: "papers", emoji: "📄", label: "Past Papers", sub: "Official BSEK & BIEK", colors: ["#b8860b", "#ff8c42"] },
  { id: "mcq", emoji: "🎯", label: "MCQ Practice", sub: "New questions every time", colors: ["#d9412f", "#ff8c42"] },
  { id: "radar", emoji: "📊", label: "Weak Spot Radar", sub: "Your performance map", colors: ["#f04a4a", "#f97316"] },
  { id: "leaderboard", emoji: "🏆", label: "Leaderboard", sub: "Your rank & school", colors: ["#b8860b", "#ff8c42"] },
];

const TOOL_ROWS = [
  { id: "streak", emoji: "🔥", label: "Daily Streak", sub: "Keep the habit going", color: "#f97316" },
];

const DRAWER_ITEMS = [
  { id: "home", emoji: "🏠", label: "Home" },
  { id: "subjects", emoji: "📚", label: "Subjects" },
  { id: "ai", emoji: "🤖", label: "AI Tutor" },
  { id: "papers", emoji: "📄", label: "Past Papers" },
  { id: "mcq", emoji: "🎯", label: "MCQ Practice" },
  { id: "leaderboard", emoji: "🏆", label: "Leaderboard" },
  { id: "radar", emoji: "📊", label: "Weak Spot Radar" },
  { id: "streak", emoji: "🔥", label: "Daily Streak" },
  { id: "account", emoji: "👤", label: "Account" },
];

function MobileHome({ user, stats, onGo }) {
  const firstName = (user.name || "Student").split(" ")[0];
  const points = user.points || 0;
  const totalQuizzes = stats?.totalQuizzes ?? 0;
  const accuracy = stats?.accuracyPercent ?? 0;
  const correctQs = stats?.correctQs ?? 0;

  return (
    <div className="ms-home">

      {/* Points banner */}
      <div className="ms-banner">
        <div className="ms-banner-left">
          <div className="ms-banner-greet">Hey {firstName}! 👋</div>
          <div className="ms-banner-points">{points.toLocaleString()}</div>
          <div className="ms-banner-points-label">Total Points</div>
          <div className="ms-banner-pill">🎖 {user.board || "Sindh Board"}</div>
        </div>
        <div className="ms-banner-right">
          <div className="ms-banner-trophy">🏆</div>
          <div className="ms-banner-meta">Class <b>{user.grade}th</b></div>
          <div className="ms-banner-meta">{user.stream && user.stream !== "none" ? user.stream : "All Subjects"}</div>
        </div>
      </div>

      {/* Stats */}
      <div className="ms-stats">
        <div className="ms-stat">
          <div className="v q">{totalQuizzes}</div>
          <div className="l">Quizzes</div>
        </div>
        <div className="ms-stat">
          <div className="v a">{accuracy}%</div>
          <div className="l">Accuracy</div>
        </div>
        <div className="ms-stat">
          <div className="v c">{correctQs}</div>
          <div className="l">Correct</div>
        </div>
      </div>

      {/* Features */}
      <div className="ms-section-label">FEATURES</div>
      <div className="ms-grid">
        {FEATURE_TILES.map((t) => (
          <div key={t.id} className="ms-tile" onClick={() => onGo(t.id)}>
            <div className="ms-tile-icon" style={{ background: `linear-gradient(135deg, ${t.colors[0]}, ${t.colors[1]})` }}>{t.emoji}</div>
            <div className="ms-tile-body">
              <div className="ms-tile-label">{t.label}</div>
              <div className="ms-tile-sub">{t.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* More tools */}
      <div className="ms-section-label">MORE TOOLS</div>
      {TOOL_ROWS.map((t) => (
        <div key={t.id} className="ms-toolrow" onClick={() => onGo(t.id)}>
          <div className="ms-toolrow-icon" style={{ background: `${t.color}1f`, border: `1px solid ${t.color}40`, color: t.color }}>{t.emoji}</div>
          <div className="ms-toolrow-text">
            <div className="ms-toolrow-label">{t.label}</div>
            <div className="ms-toolrow-sub">{t.sub}</div>
          </div>
          <div className="ms-toolrow-chev">›</div>
        </div>
      ))}
    </div>
  );
}

export default function MobileAppShell({ user, onLogout, onGoHome, onUserUpdate }) {
  const [screen, setScreen] = useState("home");
  const [stack, setStack] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [freshUser, setFreshUser] = useState(user);
  const [stats, setStats] = useState(null);
  const [streakData, setStreakData] = useState(null);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem("waraq_dark") === "1"; } catch { return false; }
  });
  useTheme();

  // Adjust during render — React's documented alternative to setState-in-effect.
  const [prevUser, setPrevUser] = useState(user);
  if (prevUser !== user) {
    setPrevUser(user);
    setFreshUser(user);
  }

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
  const toggleDark = () => { applyDark(!dark); setDark(!dark); };

  useEffect(() => {
    let active = true;
    if (user?.uid) {
      getQuizStats(user.uid).then((s) => active && setStats(s)).catch(() => active && setStats(null));
      getAllQuizDates(user.uid)
        .then((r) => {
          if (!active) return;
          const computed = computeStreakData(r?.dates, r?.quizzesThisMonth);
          // Same fallback as Dashboard: empty history → use the user doc's
          // streak fields (written by the quiz-save transaction).
          if (computed.streak === 0 && (user?.currentStreak || 0) > 0) {
            computed.streak = user.currentStreak;
            computed.bestStreak = Math.max(computed.bestStreak, user.longestStreak || 0);
          }
          setStreakData(computed);
        })
        .catch(() => {
          if (!active) return;
          const computed = computeStreakData([], 0);
          if ((user?.currentStreak || 0) > 0) {
            computed.streak = user.currentStreak;
            computed.bestStreak = user.longestStreak || 0;
          }
          setStreakData(computed);
        });
    }
    return () => { active = false; };
    // quizzesCompleted moves on every save while streak fields often don't
    // (same-day repeat) — without it, mobile home stats stayed stale.
  }, [user?.uid, user?.currentStreak, user?.longestStreak, user?.quizzesCompleted]);

  const go = (next) => {
    if (next === screen) { setDrawerOpen(false); return; }
    setStack([...stack, { screen }]);
    setScreen(next);
    setDrawerOpen(false);
  };
  const goBack = () => {
    if (!stack.length) { setScreen("home"); return; }
    const prev = stack[stack.length - 1];
    setStack(stack.slice(0, -1));
    setScreen(prev.screen);
  };
  const goHome = () => { setStack([]); setScreen("home"); };
  const closeDrawer = () => setDrawerOpen(false);

  const back = screen !== "home";

  const initials = (freshUser.name || "Student").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className={`ms-root${screen === "ai" ? " ms-ai" : ""}`} style={{ background: T.bg }}>
      {/* App bar */}
      <header className="ms-topbar">
        {back ? (
          <div className="ms-action" onClick={goBack} aria-label="Back">
            <span className="ms-back">‹</span>
          </div>
        ) : (
          <div className="ms-action" onClick={() => setDrawerOpen(true)} aria-label="Menu">
            <span className="ms-hamburger"><span /><span /><span /></span>
          </div>
        )}
        <div className="ms-logo" onClick={goHome}>ورق</div>
        <div className="ms-brand" onClick={goHome}>WARAQ</div>
      </header>

      {/* Content */}
      <main className="ms-main">
        {screen === "home" && (
          <MobileHome user={freshUser} stats={stats} onGo={go} />
        )}
        {screen === "subjects" && <div className="ms-screen"><Subjects user={freshUser} onNavigate={go} onHome={goBack} /></div>}
        {screen === "ai" && <AITutor user={freshUser} onHome={goBack} theme={dark ? "dark" : "light"} />}
        {screen === "papers" && <div className="ms-screen"><PastPapers user={freshUser} onNavigate={go} onHome={goBack} /></div>}
        {screen === "mcq" && <div className="ms-screen"><MCQPractice user={freshUser} onNavigate={go} onHome={goBack} onUserUpdate={onUserUpdate} /></div>}
        {screen === "leaderboard" && <div className="ms-screen"><Leaderboard user={freshUser} onNavigate={go} onHome={goBack} /></div>}
        {screen === "radar" && <div className="ms-screen"><WeakSpotRadar user={freshUser} onNavigate={go} /></div>}
        {screen === "streak" && (
          <div className="ms-screen">
            <DailyStreak
              streak={streakData?.streak ?? 0}
              today={streakData?.today ?? toShortDay(dayStr())}
              week={streakData?.week}
              bestStreak={streakData?.bestStreak ?? 0}
              quizzesThisMonth={streakData?.quizzesThisMonth ?? 0}
              nextBadgeDays={streakData?.nextBadgeDays ?? 7}
              onStartQuiz={() => go("mcq")}
            />
          </div>
        )}
        {screen === "account" && (
          <div className="ms-screen">
            <Account user={freshUser} onLogout={onLogout} onUserUpdate={onUserUpdate} onShowPrivacy={() => setShowPrivacy(true)} />
          </div>
        )}
      </main>

      {/* Drawer */}
      {drawerOpen && (
        <>
          <div className="ms-scrim" onClick={closeDrawer} />
          <aside className="ms-drawer">
            <div className="ms-drawer-head">
              <div className="ms-logo">ورق</div>
              {/* Drawer brand = exit to the Landing page (mobile had no path
                  there at all — only logout). Topbar logo stays in-app home. */}
              <div className="ms-drawer-brand" onClick={() => { closeDrawer(); onGoHome?.(); }}>WARAQ</div>
              <div className="ms-drawer-close" onClick={closeDrawer}>✕</div>
            </div>
            <div className="ms-user-pill">
              <div className="ms-user-avatar">{initials}</div>
              <div className="ms-user-lines">
                <div className="ms-user-name">{freshUser.name}</div>
                <div className="ms-user-meta">{freshUser.board} • Class {freshUser.grade}th{freshUser.school ? ` • ${freshUser.school}` : ""}</div>
              </div>
            </div>
            <div className="ms-drawer-items">
              {DRAWER_ITEMS.map((item) => (
                <div
                  key={item.id}
                  className={`ms-drawer-item${screen === item.id ? " active" : ""}`}
                  onClick={() => go(item.id)}
                >
                  <span className="ms-item-emoji">{item.emoji}</span>
                  {item.label}
                  {item.id === "account" && <span className="ms-badge" style={{ marginLeft: "auto", fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 999, background: "rgba(255,255,255,0.08)", color: "#8a8d9f" }}>{freshUser.stream && freshUser.stream !== "none" ? freshUser.stream : "General"}</span>}
                </div>
              ))}
              <div className="ms-drawer-theme" onClick={toggleDark}>
                <span className="ms-item-emoji">{dark ? "🌙" : "☀️"}</span>
                Dark mode
                <span className={`ms-badge${dark ? " on" : ""}`}>{dark ? "ON" : "OFF"}</span>
              </div>
            </div>
            <div className="ms-drawer-foot">
              <div className="ms-drawer-signout" onClick={onLogout}>↪ Log out</div>
              <div className="ms-drawer-version">WARAQ Web • Sindh Board</div>
            </div>
          </aside>
        </>
      )}

      {showPrivacy && <PrivacyPolicy onClose={() => setShowPrivacy(false)} />}
    </div>
  );
}