import { useState, useEffect } from "react";
import { getLeaderboard } from "./firebase";
import "./Leaderboard.css";

const TABS = ["Global", "BSEK", "BIEK"];

// Deterministic emoji avatars based on name/uid (no photos needed)
const AVATARS = [
  "👨‍🎓", "👩‍🎓", "🧑‍💻", "👩‍💻", "👨‍🔬", "👩‍🔬",
  "🧑‍🏫", "👨‍🎨", "👩‍🎨", "🧑‍🚀", "👨‍⚕️", "👩‍⚕️",
  "🧑‍🍳", "👨‍🏫", "👩‍🏫", "🧑‍🎤", "🦸‍♂️", "🦸‍♀️",
  "🧑‍🎓", "👨‍🎓", "👩‍🎓", "🧑‍💼", "👨‍💼", "👩‍💼",
];
function getEmoji(name, uid) {
  const str = (name || "") + (uid || "");
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return AVATARS[Math.abs(hash) % AVATARS.length];
}

const PODIUM_EMOJIS = ["🥇", "🥈", "🥉"];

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

  // Find current user's rank
  const myRank = players.findIndex((p) => p.uid === user?.uid);
  const myPlayer = myRank >= 0 ? players[myRank] : null;
  const myPts = myPlayer?.points || 0;

  const top3 = players.slice(0, 3);
  const rest = players.slice(3);

  // Podium display order: 2nd, 1st, 3rd
  const podiumOrder = top3.length >= 3 ? [top3[1], top3[0], top3[2]] : top3;
  const podiumRanks = top3.length >= 3 ? [2, 1, 3] : top3.map((_, i) => i + 1);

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
          <div className="lb-hero-rank">#{myRank >= 0 ? myRank + 1 : "—"}</div>
          <div className="lb-hero-rank-label">Rank</div>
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
          {/* Podium — top 3 */}
          {podiumOrder.length >= 2 && (
            <div className="lb-podium">
              {podiumOrder.map((p, idx) => {
                const rank = podiumRanks[idx];
                const isFirst = rank === 1;
                const emoji = getEmoji(p.name, p.uid);
                return (
                  <div className={`lb-podium-slot ${isFirst ? "first" : rank === 2 ? "second" : "third"}`} key={p.uid || rank}>
                    <div className="lb-podium-avatar">
                      <span className="lb-podium-emoji">{emoji}</span>
                    </div>
                    <div className="lb-podium-name">{(p.name || "Student").split(" ")[0]}</div>
                    <div className="lb-podium-pts">{(p.points || 0).toLocaleString()}</div>
                    <div className="lb-podium-bar">
                      <span className="lb-podium-medal">{PODIUM_EMOJIS[rank - 1]}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* List — rank 4+ */}
          {rest.length > 0 && (
            <div className="lb-list">
              {rest.map((row, i) => {
                const rank = i + 4;
                const isMe = row.uid === user?.uid || row.isMe;
                const emoji = getEmoji(row.name, row.uid);
                return (
                  <div className={`lb-row${isMe ? " me" : ""}`} key={row.uid || i}>
                    <div className="lb-row-rank">#{rank}</div>
                    <div className="lb-row-avatar">
                      <span>{emoji}</span>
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
          )}
        </>
      )}
    </div>
  );
}
