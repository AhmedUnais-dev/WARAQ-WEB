import { useState } from "react";
import { T } from "./theme";

// Mock leaderboard data — will be replaced with Firestore
const MOCK_USERS = [
  { name: "Ahmed Khan", school: "Beaconhouse", board: "BSEK", grade: "9", points: 4250 },
  { name: "Fatima Ali", school: "The City School", board: "BSEK", grade: "9", points: 3980 },
  { name: "Hassan Raza", school: "Crescent Academy", board: "BIEK", grade: "9", points: 3720 },
  { name: "Ayesha Siddiqui", school: "Beaconhouse", board: "BSEK", grade: "10", points: 3650 },
  { name: "Omar Farooq", school: "AMA International", board: "BSEK", grade: "9", points: 3480 },
  { name: "Sara Malik", school: "The City School", board: "BIEK", grade: "11", points: 3320 },
  { name: "Bilal Ahmed", school: "Crescent Academy", board: "BSEK", grade: "10", points: 3150 },
  { name: "Zainab Hussain", school: "Beaconhouse", board: "BIEK", grade: "9", points: 2980 },
  { name: "Hamza Tariq", school: "AMA International", board: "BSEK", grade: "12", points: 2840 },
  { name: "Nida Aslam", school: "The City School", board: "BSEK", grade: "9", points: 2720 },
  { name: "Faisal Iqbal", school: "Crescent Academy", board: "BIEK", grade: "11", points: 2650 },
  { name: "Mehwish Noor", school: "Beaconhouse", board: "BSEK", grade: "10", points: 2580 },
  { name: "Usama Shahid", school: "AMA International", board: "BIEK", grade: "9", points: 2420 },
  { name: "Rabia Parveen", school: "The City School", board: "BSEK", grade: "12", points: 2350 },
  { name: "Danish Rehman", school: "Crescent Academy", board: "BSEK", grade: "9", points: 2200 },
];

export default function Leaderboard({ user }) {
  const [filterBoard, setFilterBoard] = useState("all");
  const [filterGrade, setFilterGrade] = useState("all");

  const filtered = MOCK_USERS.filter((u) => {
    if (filterBoard !== "all" && u.board !== filterBoard) return false;
    if (filterGrade !== "all" && u.grade !== filterGrade) return false;
    return true;
  }).sort((a, b) => b.points - a.points);

  const getMedal = (rank) => {
    if (rank === 1) return { bg: "#FFF8E1", color: "#B8860B" };
    if (rank === 2) return { bg: "#F5F5F5", color: "#757575" };
    if (rank === 3) return { bg: "#FBE9E7", color: "#BF360C" };
    return { bg: "transparent", color: T.sub };
  };

  return (
    <div>
      {/* Filters */}
      <div style={{ display: "flex", gap: 10, marginBottom: 18 }}>
        <select
          value={filterBoard}
          onChange={(e) => setFilterBoard(e.target.value)}
          style={{ padding: "8px 12px", borderRadius: 8, border: `1px solid ${T.border}`, fontSize: 12.5, color: T.text, background: T.card, outline: "none" }}
        >
          <option value="all">All boards</option>
          <option value="BSEK">BSEK</option>
          <option value="BIEK">BIEK</option>
        </select>
        <select
          value={filterGrade}
          onChange={(e) => setFilterGrade(e.target.value)}
          style={{ padding: "8px 12px", borderRadius: 8, border: `1px solid ${T.border}`, fontSize: 12.5, color: T.text, background: T.card, outline: "none" }}
        >
          <option value="all">All grades</option>
          <option value="9">Class 9</option>
          <option value="10">Class 10</option>
          <option value="11">Class 11</option>
          <option value="12">Class 12</option>
        </select>
        <div style={{ fontSize: 12, color: T.sub, alignSelf: "center" }}>
          {filtered.length} student{filtered.length !== 1 ? "s" : ""}
        </div>
      </div>

      {/* Leaderboard table */}
      <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 10, overflow: "hidden" }}>
        {/* Header */}
        <div style={{ display: "grid", gridTemplateColumns: "50px 1fr 120px 80px 100px", padding: "12px 18px", borderBottom: `1px solid ${T.border}`, background: "#FAFBFC" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: 0.5 }}>Rank</div>
          <div style={{ fontSize: 11, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: 0.5 }}>Student</div>
          <div style={{ fontSize: 11, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: 0.5 }}>School</div>
          <div style={{ fontSize: 11, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: 0.5 }}>Grade</div>
          <div style={{ fontSize: 11, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: 0.5, textAlign: "right" }}>Points</div>
        </div>

        {/* Rows */}
        {filtered.map((u, i) => {
          const rank = i + 1;
          const medal = getMedal(rank);
          const isCurrentUser = u.name === user.name;
          return (
            <div
              key={i}
              style={{
                display: "grid",
                gridTemplateColumns: "50px 1fr 120px 80px 100px",
                padding: "12px 18px",
                borderBottom: i < filtered.length - 1 ? `1px solid #F0F1F5` : "none",
                background: isCurrentUser ? "#EEF0FF" : "transparent",
              }}
            >
              <div style={{ display: "flex", alignItems: "center" }}>
                <div
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 6,
                    background: medal.bg,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 11,
                    fontWeight: 700,
                    color: medal.color,
                  }}
                >
                  {rank}
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center" }}>
                <div style={{ fontSize: 13, fontWeight: isCurrentUser ? 700 : 500, color: isCurrentUser ? T.primary : T.text }}>
                  {u.name} {isCurrentUser && <span style={{ fontSize: 10, color: T.primary, background: "#EEF0FF", padding: "2px 6px", borderRadius: 4, marginLeft: 6, fontWeight: 600 }}>You</span>}
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center" }}>
                <div style={{ fontSize: 12, color: T.sub }}>{u.school}</div>
              </div>
              <div style={{ display: "flex", alignItems: "center" }}>
                <div style={{ fontSize: 12, color: T.sub }}>{u.board} · {u.grade}th</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end" }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: rank <= 3 ? T.gold : T.text }}>{u.points.toLocaleString()}</div>
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div style={{ textAlign: "center", padding: 40 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: T.text }}>No students match your filters</div>
          <div style={{ fontSize: 12, color: T.sub, marginTop: 4 }}>Try changing the board or grade filter</div>
        </div>
      )}
    </div>
  );
}
