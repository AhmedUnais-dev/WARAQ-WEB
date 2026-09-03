import { useState, useEffect } from "react";
import { getLeaderboard } from "./firebase";
import "./Leaderboard.css";

const TABS = ["Global", "BSEK", "BIEK"];

export default function Leaderboard({ user, onNavigate, onHome }) {
  const [filterBoard, setFilterBoard] = useState("Global");
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);

  const initials = (user.name || "Student").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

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
        // Sort by points descending
        data.sort((a, b) => (b.points || 0) - (a.points || 0));
        setPlayers(data);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        // On error, at least show the current user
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
  const maxPoints = players.length > 0 ? Math.max(...players.map((p) => p.points || 0), 1) : 1;

  const top3 = players.slice(0, 3);
  const rest = players.slice(3);

  // Podium display order: 2nd, 1st, 3rd
  const podiumOrder = top3.length >= 3 ? [top3[1], top3[0], top3[2]] : [];

  const getInitials = (name) => (name || "?").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  const getTierLabel = (pts) => {
    if (pts >= 5000) return "Expert";
    if (pts >= 2000) return "Intermediate";
    if (pts >= 500) return "Beginner";
    return "Newcomer";
  };

  return (
    <div className="leaderboard-page">
      {/* Topbar */}
      <header className="topbar">
        <div className="identity">
          <div className="avatar">{initials}</div>
          <div>
            <div className="page-title">Leaderboard</div>
            <div className="pills">
              <span className="pill">{user.board}</span>
              <span className="pill">Class {user.grade}</span>
            </div>
          </div>
        </div>
        <button className="home-btn" onClick={() => onHome?.() || onNavigate?.("home")}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
          Home
        </button>
      </header>

      {/* Rank hero */}
      <section className="rank-hero">
        <div className="eyebrow">YOUR RANKING</div>
        <div className="hero-avatar">{initials}</div>
        <div className="hero-name">{user.name || "Student"}</div>
        <div className="hero-sub">{user.board} · Class {user.grade}{user.stream !== "none" ? ` · ${user.stream}` : ""} · {getTierLabel(myPlayer?.points || 0)}</div>
        <div className="hero-numbers">
          <div className="hero-stat big">
            <div className="n">#{myRank >= 0 ? myRank + 1 : "—"}</div>
            <div className="l">Rank</div>
          </div>
          <div className="hero-stat">
            <div className="n">{(myPlayer?.points || 0).toLocaleString()}</div>
            <div className="l">Points</div>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <nav className="tabs">
        {TABS.map((tab) => (
          <button
            key={tab}
            className={`tab${filterBoard === tab ? " active" : ""}`}
            onClick={() => setFilterBoard(tab)}
          >
            {tab}
          </button>
        ))}
      </nav>

      {/* Podium + List */}
      {loading ? (
        <div className="loading">
          <div style={{ fontSize: 13, color: "#6B7280" }}>Loading leaderboard...</div>
        </div>
      ) : (
        <>
          {/* Podium */}
          {podiumOrder.length >= 3 && (
            <div className="podium">
              {podiumOrder.map((p, idx) => {
                const tier = idx === 0 ? "second" : idx === 1 ? "first" : "third";
                const rank = tier === "first" ? 1 : tier === "second" ? 2 : 3;
                const medalClass = rank === 1 ? "gold" : rank === 2 ? "silver" : "bronze";
                return (
                  <div className={`podium-slot ${tier}`} key={p.uid || rank}>
                    <div className="podium-avatar">
                      {getInitials(p.name)}
                      <span className={`medal ${medalClass}`}>{rank}</span>
                    </div>
                    <div className="podium-name">{p.name?.split(" ")[0]}</div>
                    <div className="podium-pts">{(p.points || 0).toLocaleString()} pts</div>
                    <div className="podium-bar">{rank}</div>
                  </div>
                );
              })}
            </div>
          )}

          {/* List with progress bars */}
          <div className="list-card">
            {(players.length <= 3 ? players : rest).map((row, i) => {
              const rank = players.length <= 3 ? i + 1 : i + 4;
              const isMe = row.uid === user?.uid || row.isMe;
              const barWidth = maxPoints > 0 ? Math.max(4, ((row.points || 0) / maxPoints) * 100) : 4;
              return (
                <div className={`list-row${isMe ? " me" : ""}`} key={row.uid || i}>
                  <div className="list-rank">#{rank}</div>
                  <div className={`list-avatar${isMe ? " me" : ""}`}>{getInitials(row.name)}</div>
                  <div className="list-info">
                    <div className="list-name">
                      {isMe ? "You" : row.name}
                      {isMe && <span className="me-badge">You</span>}
                    </div>
                    <div className="list-meta">{row.school || "Your School"} · {row.board} · Class {row.grade}</div>
                    <div className="list-bar-track">
                      <div className="list-bar-fill" style={{ width: `${barWidth}%` }} />
                    </div>
                  </div>
                  <div className="list-pts">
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
