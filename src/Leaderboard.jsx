import { useState, useEffect, useRef, useCallback } from "react";
import { getLeaderboard, getQuizHistory, dayStr, getUserProfile } from "./firebase";
import { getAvatarOption } from "./avatarUtils";
import "./Leaderboard.css";

const TABS = ["Global", "BSEK", "BIEK"];
const MEDALS = ["🥇", "🥈", "🥉"];
const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function getTierLabel(pts) {
  if (pts >= 5000) return "Expert";
  if (pts >= 2000) return "Intermediate";
  if (pts >= 500) return "Beginner";
  return "Newcomer";
}

function getTierIcon(pts) {
  if (pts >= 5000) return "🏅";
  if (pts >= 2000) return "🥉";
  if (pts >= 500) return "🎯";
  return "🌱";
}

/* Real avatar: fluentui-emoji 3D PNG with initial-letter fallback. */
function Avatar({ row, className }) {
  const avatarOpt = getAvatarOption(row.avatar);
  return (
    <div
      className={className}
      style={{ background: avatarOpt ? `linear-gradient(145deg, ${avatarOpt.from}, ${avatarOpt.to})` : "#E8E9F0" }}
    >
      {avatarOpt ? (
        <img
          src={`https://cdn.jsdelivr.net/gh/shuding/fluentui-emoji-unicode/assets/${avatarOpt.codepoint}_3d.png`}
          alt=""
          onError={(e) => {
            e.target.style.display = "none";
            const fb = e.target.parentElement?.querySelector(".avatar-fallback");
            if (fb) fb.style.display = "block";
          }}
        />
      ) : null}
      <span className="avatar-fallback" style={{ display: avatarOpt ? "none" : "block" }}>
        {(row.name || "S")[0]?.toUpperCase()}
      </span>
    </div>
  );
}

function PodiumCard({ player, rank, position, isMe }) {
  if (!player) return <div className={`pod ${position}`} />;
  return (
    <div className={`pod ${position}`}>
      <div className="medal">{MEDALS[rank - 1]}</div>
      <Avatar row={player} className="avatar" />
      <div className="pod-name">{isMe ? "You" : player.name}</div>
      <div className="pod-meta">
        {player.board} · Class {player.grade}
      </div>
      <div className="pod-pts">
        {(player.points || 0).toLocaleString()}
        <small> pts</small>
      </div>
    </div>
  );
}

function PlayerRow({ player, rank, leaderPts, isMe }) {
  const pct = Math.max(4, Math.round(((player.points || 0) / Math.max(leaderPts, 1)) * 100));
  return (
    <div className={`row${isMe ? " me" : ""}`}>
      <div className="row-rank">{player.isInjected ? "#100+" : `#${rank}`}</div>
      <Avatar row={player} className="row-avatar" />
      <div className="row-body">
        <div className="row-top">
          <span className="row-name">{isMe ? "You" : player.name}</span>
          <span className="row-pts">
            {(player.points || 0).toLocaleString()}
            <small> pts</small>
          </span>
        </div>
        <div className="row-meta">
          {player.board} · Class {player.grade}
        </div>
        <div className="row-bar">
          <div className="row-bar-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}

/* This week's points per day (Mon–Sun, local time) from real quizHistory. */
function WeekCard({ uid }) {
  const [week, setWeek] = useState(null);

  useEffect(() => {
    const now = new Date();
    const dow = (now.getDay() + 6) % 7; // Monday = 0
    const monday = new Date(now);
    monday.setDate(now.getDate() - dow);
    monday.setHours(0, 0, 0, 0);
    const dayKeys = WEEK_DAYS.map((_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return dayStr(d);
    });
    const lastKeys = WEEK_DAYS.map((_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() - 7 + i);
      return dayStr(d);
    });

    const empty = () => ({ days: Array(7).fill(0), total: 0, trend: null, todayIndex: dow });

    getQuizHistory(uid, 200)
      .then((rows) => {
        const days = Array(7).fill(0);
        const lastWeek = Array(7).fill(0);
        rows.forEach((r) => {
          if (!r.createdAt) return;
          const ts = r.createdAt.toDate ? r.createdAt.toDate() : new Date(r.createdAt);
          const key = dayStr(ts);
          let idx = dayKeys.indexOf(key);
          if (idx >= 0) {
            days[idx] += r.points || 0;
          } else {
            idx = lastKeys.indexOf(key);
            if (idx >= 0) lastWeek[idx] += r.points || 0;
          }
        });
        const total = days.reduce((s, v) => s + v, 0);
        const prevTotal = lastWeek.reduce((s, v) => s + v, 0);
        const trend = prevTotal > 0 ? Math.round(((total - prevTotal) / prevTotal) * 100) : null;
        setWeek({ days, total, trend, todayIndex: dow });
      })
      .catch((err) => {
        // Don't swallow silently — a denied/failed history read renders the
        // same "+0 pts" as a genuinely empty week, which sent us debugging
        // the wrong end of the pipe last time.
        console.warn("[Leaderboard] WeekCard history read failed:", err?.code || err?.message || err);
        setWeek(empty());
      });
  }, [uid]);

  if (!week) return null;

  const maxPts = Math.max(...week.days, 1);
  const down = week.trend !== null && week.trend < 0;

  return (
    <div className="lb-week-card">
      <div className="week-top">
        <div>
          <p className="week-label">This week</p>
          <div className="week-total">
            +{week.total}
            <span>pts</span>
          </div>
        </div>
        {/* Trend only when there's something to compare — a -100% chip on an
            empty week reads as "broken" rather than informative. */}
        {week.trend !== null && week.total > 0 && (
          <div className={`week-trend${down ? " down" : ""}`}>
            {down ? "📉" : "📈"} {week.trend > 0 ? "+" : ""}
            {week.trend}%
          </div>
        )}
      </div>
      <div className="week-bars">
        {WEEK_DAYS.map((d, i) => {
          const pts = week.days[i];
          const height = Math.max(6, Math.round((pts / maxPts) * 100));
          const isToday = i === week.todayIndex;
          const barClass = isToday ? "today" : pts ? "filled" : "";
          return (
            <div className="week-bar-col" key={d}>
              <div className={`week-bar ${barClass}`} style={{ height: `${height}%` }} />
              <span className="week-day">{d}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Leaderboard({ user, onNavigate, onHome }) {
  const [filterBoard, setFilterBoard] = useState("Global");
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [userProfile, setUserProfile] = useState(() => user);
  const userProfileRef = useRef(user);

  // Keep userProfileRef in sync with parent user prop
  useEffect(() => {
    userProfileRef.current = user;
  }, [user]);

  // Force refresh leaderboard when user points change
  useEffect(() => {
    if (user?.uid) {
      getUserProfile(user.uid).then((fresh) => {
        if (fresh) {
          userProfileRef.current = fresh;
          setUserProfile(fresh);
        }
      }).catch((err) => console.warn("[Leaderboard] profile refresh failed:", err?.code || err?.message || err));
    }
  }, [user?.points, user?.uid]);

  // Monotonic token: a slow response for a previous board filter must not
  // overwrite the list after the user switches tabs.
  const runIdRef = useRef(0);

  const loadLeaderboard = useCallback(async () => {
    const runId = ++runIdRef.current;
    const boardFilter = filterBoard === "Global" ? "all" : filterBoard;
    try {
      const data = await getLeaderboard({ board: boardFilter });
      if (runId !== runIdRef.current) return;
      const meInList = data.some((p) => p.uid === userProfileRef.current?.uid);
      if (!meInList && userProfileRef.current?.uid) {
        data.push({
          uid: userProfileRef.current.uid,
          name: userProfileRef.current.name || "Student",
          board: userProfileRef.current.board || "BSEK",
          grade: userProfileRef.current.grade || "9",
          points: userProfileRef.current.points || 0,
          quizzesCompleted: userProfileRef.current.quizzesCompleted || 0,
          correctAnswers: userProfileRef.current.correctAnswers || 0,
          isMe: true,
          isInjected: true,
        });
      }
      data.sort((a, b) => (b.points || 0) - (a.points || 0));
      setPlayers(data);
      setError(null);
    } catch (err) {
      if (runId !== runIdRef.current) return;
      console.error("[Leaderboard] Failed to load:", err);
      setError(err?.message || "Failed to load leaderboard");
      if (userProfileRef.current?.uid) {
        setPlayers([{
          uid: userProfileRef.current.uid,
          name: userProfileRef.current.name || "Student",
          board: userProfileRef.current.board || "BSEK",
          grade: userProfileRef.current.grade || "9",
          points: userProfileRef.current.points || 0,
          quizzesCompleted: userProfileRef.current.quizzesCompleted || 0,
          correctAnswers: userProfileRef.current.correctAnswers || 0,
          isMe: true,
          // Fetch failed — we don't know this player's real rank, so mark the
          // placeholder the same way as the out-of-top-100 injection (shows
          // "#100+" rather than a fake "#1").
          isInjected: true,
        }]);
      }
    } finally {
      if (runId === runIdRef.current) setLoading(false);
    }
  }, [filterBoard]);

  useEffect(() => {
    loadLeaderboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadLeaderboard]);

  // Find current user's rank. isInjected means they're outside the fetched
  // top-100 (a placeholder was added), so we can't show a real exact rank.
  const myRank = players.findIndex((p) => p.uid === userProfile?.uid);
  const myPlayer = myRank >= 0 ? players[myRank] : null;
  const myOutOfRange = !!myPlayer?.isInjected;
  const myPts = myPlayer?.points || 0;

  const top3 = players.slice(0, 3);
  const rest = players.slice(3);
  const leaderPts = players[0]?.points || 1;
  // Podium visual order: 2nd, 1st, 3rd — only include players that exist
  const podiumOrder = [
    top3[1] ? { player: top3[1], rank: 2, position: "second" } : null,
    top3[0] ? { player: top3[0], rank: 1, position: "first" } : null,
    top3[2] ? { player: top3[2], rank: 3, position: "third" } : null,
  ].filter(Boolean);

  const isMe = (p) => !!p && (p.uid === userProfile?.uid || p.isMe);

  return (
    <div className="leaderboard-page">
      <div className="topbar">
        <button className="back-btn" onClick={() => (onHome ? onHome() : onNavigate?.("home"))} aria-label="Go back">
          ←
        </button>
        <h1>🏆 Leaderboard</h1>
      </div>

      <div className="hero">
        <div>
          <p className="hero-label">Your ranking</p>
          <p className="hero-name">{userProfileRef.current?.name || user?.name || "Student"}</p>
          <p className="hero-meta">
            {myPts.toLocaleString()} pts · {getTierLabel(myPts)} {getTierIcon(myPts)}
          </p>
        </div>
        <div className="hero-rank">
          <div className="num">{myOutOfRange ? "#100+" : myRank >= 0 ? `#${myRank + 1}` : "—"}</div>
          <div className="lbl">{myOutOfRange ? "Outside Top 100" : "RANK"}</div>
        </div>
      </div>

      <div className="layout">
        <div className="lb-main">
          <div className="tabs">
            {TABS.map((tab) => (
              <button
                key={tab}
                className={`tab${filterBoard === tab ? " active" : ""}`}
                onClick={() => { setLoading(true); setFilterBoard(tab); }}
              >
                {tab}
              </button>
            ))}
          </div>

          {error && (
            <div style={{ padding: 20, color: "#F04A4A", background: "#FEF0EE", border: "1px solid #F5E6B8", borderRadius: 10, marginBottom: 16 }}>
              Error: {error}
              <button onClick={loadLeaderboard} style={{ marginLeft: 10, padding: "4px 12px", borderRadius: 6, background: "#5B5EF4", color: "white", border: "none", cursor: "pointer" }}>Retry</button>
            </div>
          )}

          {loading ? (
            <div className="lb-loading">Loading leaderboard...</div>
          ) : players.length === 0 ? (
            <div className="lb-empty">
              <div className="lb-empty-icon">🏆</div>
              <div className="lb-empty-text">No students yet</div>
              <div className="lb-empty-sub">Be the first to take a quiz!</div>
            </div>
          ) : (
            <>
              <p className="section-title">Top 3</p>
              <div className="podium">
                {podiumOrder.map(({ player, rank, position }) => (
                  <PodiumCard
                    key={position}
                    player={player}
                    rank={rank}
                    position={position}
                    isMe={isMe(player)}
                  />
                ))}
              </div>

              {rest.length > 0 && (
                <>
                  <p className="section-title">Everyone else</p>
                  <div className="list-head">
                    <span className="lh-rank">#</span>
                    <span className="lh-av" aria-hidden="true" />
                    <span className="lh-name">Name</span>
                    <span className="lh-pts">Points</span>
                  </div>
                  <div className="list">
                    {rest.map((player, i) => (
                      <PlayerRow
                        key={player.uid || i}
                        player={player}
                        rank={i + 4}
                        leaderPts={leaderPts}
                        isMe={isMe(player)}
                      />
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>

        <div className="lb-sidebar">
          {!loading && userProfileRef.current?.uid && <WeekCard uid={userProfileRef.current.uid} />}
        </div>
      </div>
    </div>
  );
}
