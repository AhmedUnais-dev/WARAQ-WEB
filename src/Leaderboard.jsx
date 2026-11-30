import { useState, useEffect, useRef, useCallback } from "react";
import { getLeaderboard, getQuizHistory, dayStr, getUserProfile } from "./firebase";
import { getAvatarOption } from "./avatarUtils";
import "./Leaderboard.css";

const TABS = ["Global", "BSEK", "BIEK"];
const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const RANK_COLORS = ["#4F46E5", "#0EA5E9", "#F97316"];

function getTierLabel(pts) {
  if (pts >= 5000) return "Expert";
  if (pts >= 2000) return "Intermediate";
  if (pts >= 500) return "Beginner";
  return "Newcomer";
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
    <div className="card wk">
      <small>This week</small>
      <div className="n">+{week.total.toLocaleString()} <span>pts</span></div>
      <div className="wb">
        {WEEK_DAYS.map((d, i) => {
          const pts = week.days[i];
          const h = Math.max(4, Math.round((pts / maxPts) * 56));
          const isToday = i === week.todayIndex;
          return (
            <div key={d} className={isToday ? "t" : ""} title={`+${pts} pts`}>
              <i style={{ height: `${h}px`, background: pts > 0 && !isToday ? "var(--indigo)" : undefined }} />
              {d}
            </div>
          );
        })}
      </div>
      {/* Trend only when there's something to compare — a -100% chip on an
          empty week reads as "broken" rather than informative. */}
      {week.trend !== null && week.total > 0 && (
        <div className="wktr" style={{ color: down ? "var(--crim)" : "var(--ok)" }}>
          {down ? "↓" : "↑"} {week.trend > 0 ? "+" : ""}{week.trend}% vs last week
        </div>
      )}
    </div>
  );
}

export default function Leaderboard({ user }) {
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
    top3[1] ? { player: top3[1], rank: 2 } : null,
    top3[0] ? { player: top3[0], rank: 1 } : null,
    top3[2] ? { player: top3[2], rank: 3 } : null,
  ].filter(Boolean);

  const isMe = (p) => !!p && (p.uid === userProfile?.uid || p.isMe);
  const displayName = (p) => (isMe(p) ? "You" : p.name || "Student");

  return (
    <>
      <section className="lbn">
        <div>
          <small>Your ranking</small>
          <b>{userProfileRef.current?.name || user?.name || "Student"}</b>
          <small>{myPts.toLocaleString()} pts · {getTierLabel(myPts)}</small>
        </div>
        <div className="rk">
          <b>{myOutOfRange ? "100+" : myRank >= 0 ? `#${myRank + 1}` : "—"}</b>
          <small>{myOutOfRange ? "OUTSIDE TOP 100" : "RANK"}</small>
        </div>
      </section>

      <div className="lbg">
        <div>
          <div className="seg">
            {TABS.map((t) => (
              <button
                key={t}
                className={t === filterBoard ? "on" : ""}
                onClick={() => { setLoading(true); setFilterBoard(t); }}
              >
                {t}
              </button>
            ))}
          </div>

          {error && (
            <div style={{ margin: "14px 0 0", padding: "14px 18px", borderRadius: 14, border: "1.5px solid color-mix(in srgb, var(--crim) 45%, var(--line))", background: "color-mix(in srgb, var(--crim) 8%, var(--card))", color: "var(--crim)", fontSize: 13.5, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <span>Couldn't load the leaderboard — {error}</span>
              <button onClick={loadLeaderboard} style={{ marginLeft: "auto", padding: "7px 16px", borderRadius: 99, background: "var(--indigo)", color: "#fff", font: "700 13px var(--sans)", cursor: "pointer" }}>Retry</button>
            </div>
          )}

          {loading ? (
            <div className="empty">Loading leaderboard…</div>
          ) : players.length === 0 ? (
            <div className="empty">No students yet — be the first to take a quiz!</div>
          ) : (
            <>
              <div className="pod">
                {podiumOrder.map(({ player, rank }) => (
                  <div
                    key={player.uid || rank}
                    className={"pc" + (rank === 1 ? " f" : "")}
                    style={{ "--c": RANK_COLORS[rank - 1] }}
                  >
                    <span className="rnk">{rank}</span>
                    <Avatar row={player} className="av3" />
                    <b>{displayName(player)}</b>
                    <small>{player.board} · Class {player.grade}</small>
                    <div className="pt">{(player.points || 0).toLocaleString()} <span>pts</span></div>
                  </div>
                ))}
              </div>

              {rest.length > 0 && (
                <div className="lbl">
                  <div className="hd"><span>#</span><span>Everyone else</span></div>
                  {rest.map((player, i) => (
                    <div className="lr" style={{ "--c": "#4F46E5" }} key={player.uid || i}>
                      <span className="n">{player.isInjected ? "100+" : `#${i + 4}`}</span>
                      <Avatar row={player} className="av3" />
                      <div>
                        <b>{displayName(player)}</b>
                        <small>{player.board} · Class {player.grade}</small>
                      </div>
                      <div className="p">{(player.points || 0).toLocaleString()} <span>pts</span></div>
                      <div className="bar2">
                        <i style={{ width: `${Math.max(2, ((player.points || 0) / Math.max(leaderPts, 1)) * 100)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div>
          {!loading && userProfileRef.current?.uid && <WeekCard uid={userProfileRef.current.uid} />}
        </div>
      </div>
    </>
  );
}
