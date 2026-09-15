import { useState, useEffect } from "react";
import { getLeaderboard } from "./firebase";
import { getAvatarOption } from "./AvatarPicker";
import "./Leaderboard.css";

const TABS = ["Global", "BSEK", "BIEK"];

const PODIUM_MEDALS = ["🥇", "🥈", "🥉"];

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

export default function Leaderboard({ user, onNavigate, onHome }) {
  const [filterBoard, setFilterBoard] = useState("Global");
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const boardFilter = filterBoard === "Global" ? "all" : filterBoard;
    getLeaderboard({ board: boardFilter })
      .then((data) => {
        if (!active) return;
        // Always ensure current user is in the list
        const meInList = data.some((p) => p.uid === user?.uid);
        if (!meInList && user?.uid) {
          data.push({
            uid: user.uid,
            name: user.name || "Student",
            school: user.school || "",
            board: user.board || "BSEK",
            grade: user.grade || "9",
            points: user.points || 0,
            quizzesCompleted: user.quizzesCompleted || 0,
            correctAnswers: user.correctAnswers || 0,
            isMe: true,
            isInjected: true,
          });
        }
        data.sort((a, b) => (b.points || 0) - (a.points || 0));
        setPlayers(data);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        if (user?.uid) {
          setPlayers([{
            uid: user.uid,
            name: user.name || "Student",
            school: user.school || "",
            board: user.board || "BSEK",
            grade: user.grade || "9",
            points: user.points || 0,
            isMe: true,
          }]);
        }
        setLoading(false);
      });
    return () => { active = false; };
  }, [filterBoard, user?.uid]);

  // Find current user's rank. isInjected means they're outside the fetched
// top-100 (a placeholder was added), so we can't show a real exact rank.
  const myRank = players.findIndex((p) => p.uid === user?.uid);
  const myPlayer = myRank >= 0 ? players[myRank] : null;
  const myOutOfRange = !!myPlayer?.isInjected;
  const myPts = myPlayer?.points || 0;



  return (
    <div className="lb-page">
      {/* Back button + title */}
      <div className="lb-topbar">
        <button className="lb-back" onClick={() => onHome?.() || onNavigate?.("home")}>
          ←
        </button>
        <h1 className="lb-title">🏆 Leaderboard</h1>
      </div>

      {/* Hero ranking card */}
      <div className="lb-hero">
        <div className="lb-hero-left">
          <div className="lb-hero-eyebrow">YOUR RANKING</div>
          <div className="lb-hero-name">{user.name || "Student"}</div>
          <div className="lb-hero-sub">
            {myPts.toLocaleString()} pts · {getTierLabel(myPts)} {getTierIcon(myPts)}
          </div>
        </div>
        <div className="lb-hero-right">
          <div className="lb-hero-rank">{myOutOfRange ? "#100+" : myRank >= 0 ? `#${myRank + 1}` : "—"}</div>
          <div className="lb-hero-rank-label">{myOutOfRange ? "Outside Top 100" : "Rank"}</div>
        </div>
      </div>

      {/* Board tabs */}
      <div className="lb-tabs">
        {TABS.map((tab) => (
          <button
            key={tab}
            className={`lb-tab${filterBoard === tab ? " active" : ""}`}
            onClick={() => setFilterBoard(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Content */}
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
          {/* All users list */}
          <div className="lb-list">
            {players.map((row, i) => {
              const rank = i + 1;
              const isMe = row.uid === user?.uid || row.isMe;
              const outOfRange = !!row.isInjected;
              const medal = rank <= 3 ? PODIUM_MEDALS[rank - 1] : null;
              const avatarOpt = getAvatarOption(row.avatar);
              return (
                <div className={`lb-row${isMe ? " me" : ""}`} key={row.uid || i}>
                  <div className="lb-row-rank">
                    {medal ? <span style={{fontSize: 18}}>{medal}</span> : outOfRange ? "#100+" : `#${rank}`}
                  </div>
                  {/* Avatar */}
                  <div className="lb-row-avatar" style={{ background: avatarOpt ? `linear-gradient(145deg, ${avatarOpt.from}, ${avatarOpt.to})` : '#E8E9F0' }}>
                    {avatarOpt ? (
                      <img src={`https://cdn.jsdelivr.net/gh/shuding/fluentui-emoji-unicode/assets/${avatarOpt.codepoint}_3d.png`} alt="" onError={(e) => { e.target.style.display = 'none'; const fb = e.target.parentElement?.querySelector('.lb-avatar-fallback'); if (fb) fb.style.display = 'block'; }} />
                    ) : null}
                    <span className="lb-avatar-fallback" style={{ display: avatarOpt ? 'none' : 'block' }}>
                      {(row.name || 'S')[0]?.toUpperCase()}
                    </span>
                  </div>
                  <div className="lb-row-info">
                    <div className="lb-row-name">
                      {isMe ? "You" : row.name}
                      {isMe && <span className="lb-you-badge">You</span>}
                    </div>
                    <div className="lb-row-meta">
                      🎓 {row.school || "Your School"} · {row.board} · Class {row.grade}
                    </div>
                  </div>
                  <div className="lb-row-pts">
                    {(row.points || 0).toLocaleString()}<span>pts</span>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
