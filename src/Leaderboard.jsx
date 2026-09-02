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
      .then((data) => { if (active) { setPlayers(data); setLoading(false); } })
      .catch(() => {
        if (!active) return;
        getLeaderboard({})
          .then((data) => {
            if (!active) return;
            let fallback = boardFilter !== "all" ? data.filter((u) => u.board === boardFilter) : data;
            setPlayers(fallback);
            setLoading(false);
          })
          .catch(() => { if (active) { setPlayers([]); setLoading(false); } });
      });
    return () => { active = false; };
  }, [filterBoard]);

  // Find current user's rank
  const myRank = players.findIndex((p) => p.uid === user?.uid || p.name === user?.name);
  const myPlayer = myRank >= 0 ? players[myRank] : null;

  const top3 = players.slice(0, 3);
  const rest = players.slice(3);

  // Podium display order: 2nd, 1st, 3rd
  const podiumOrder = top3.length >= 3 ? [top3[1], top3[0], top3[2]] : [];

  const getInitials = (name) => (name || "?").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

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
        <div className="eyebrow">Your ranking</div>
        <div className="hero-avatar">{initials}</div>
        <div className="hero-name">{user.name || "Student"}</div>
        <div className="hero-sub">{user.board} · Class {user.grade}{user.stream !== "none" ? ` · ${user.stream}` : ""}</div>
        <div className="hero-numbers">
          <div className="hero-stat big">
            <div className="n">#{myRank >= 0 ? myRank + 1 : "\u2014"}</div>
            <div className="l">Rank</div>
          </div>
          <div className="hero-stat">
            <div className="n">{myPlayer ? myPlayer.points.toLocaleString() : "0"}</div>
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

      {/* Podium */}
      {loading ? (
        <div className="loading">
          <div style={{ fontSize: 13, color: "#6B7280" }}>Loading leaderboard...</div>
        </div>
      ) : players.length === 0 ? (
        <div className="empty">
          <div className="empty-title">No students yet</div>
          <div className="empty-sub">Be the first to take a quiz and earn points!</div>
        </div>
      ) : (
        <>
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
                    <div className="podium-pts">{p.points.toLocaleString()} pts</div>
                    <div className="podium-bar">{rank}</div>
                  </div>
                );
              })}
            </div>
          )}

          {/* List */}
          {rest.length > 0 && (
            <div className="list-card">
              {rest.map((row, i) => {
                const rank = i + 4;
                const isMe = row.uid === user?.uid || row.name === user?.name;
                return (
                  <div className={`list-row${isMe ? " me" : ""}`} key={row.uid || i}>
                    <div className="list-rank">#{rank}</div>
                    <div className="list-avatar">{getInitials(row.name)}</div>
                    <div className="list-info">
                      <div className="list-name">{row.name}</div>
                      <div className="list-meta">{row.school || "Independent"} · {row.board} · Class {row.grade}</div>
                    </div>
                    <div className="list-pts">
                      {row.points.toLocaleString()}<span>pts</span>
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
