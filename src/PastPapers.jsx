import { useState } from "react";
import { T } from "./theme";

// Static past paper data — organized by year and subject
const PAST_PAPERS = [
  // Grade 9
  { grade: "9", subject: "Physics", year: 2024, board: "BSEK", chapters: ["Kinematics", "Dynamics", "Work & Energy"] },
  { grade: "9", subject: "Physics", year: 2023, board: "BSEK", chapters: ["Dynamics", "Sound", "Light"] },
  { grade: "9", subject: "Physics", year: 2022, board: "BSEK", chapters: ["Kinematics", "Gravitation", "Electricity"] },
  { grade: "9", subject: "Chemistry", year: 2024, board: "BSEK", chapters: ["Chemical Bonding", "Acids & Bases", "Organic Chemistry"] },
  { grade: "9", subject: "Chemistry", year: 2023, board: "BSEK", chapters: ["Periodic Table", "Chemical Reactions", "States of Matter"] },
  { grade: "9", subject: "Biology", year: 2024, board: "BSEK", chapters: ["Cells & Tissues", "Enzymes", "Reproduction"] },
  { grade: "9", subject: "Biology", year: 2023, board: "BSEK", chapters: ["Cell Division", "Kingdom Plantae", "Nutrition"] },
  { grade: "9", subject: "Mathematics", year: 2024, board: "BSEK", chapters: ["Algebraic Expressions", "Factorisation", "Quadratic Equations"] },
  { grade: "9", subject: "Mathematics", year: 2023, board: "BSEK", chapters: ["Matrices", "Linear Equations", "Trigonometry"] },
  { grade: "9", subject: "English", year: 2024, board: "BSEK", chapters: ["Comprehension", "Grammar", "Essay Writing"] },
  { grade: "9", subject: "Urdu", year: 2024, board: "BSEK", chapters: ["Prose", "Poetry", "Essay"] },
  // Grade 10
  { grade: "10", subject: "Physics", year: 2024, board: "BSEK", chapters: ["Current Electricity", "Electromagnetism", "Sound"] },
  { grade: "10", subject: "Physics", year: 2023, board: "BSEK", chapters: ["Light", "Simple Machines", "Work & Energy"] },
  { grade: "10", subject: "Chemistry", year: 2024, board: "BSEK", chapters: ["Chemical Equilibrium", "Organic Chemistry", "Acids & Bases"] },
  { grade: "10", subject: "Biology", year: 2024, board: "BSEK", chapters: ["Homeostasis", "Reproduction", "Genetics"] },
  { grade: "10", subject: "Mathematics", year: 2024, board: "BSEK", chapters: ["Quadratic Equations", "Matrices", "Trigonometry"] },
  { grade: "10", subject: "English", year: 2024, board: "BSEK", chapters: ["Comprehension", "Translation", "Letter Writing"] },
  { grade: "10", subject: "Urdu", year: 2024, board: "BSEK", chapters: ["Prose", "Poetry", "Grammar"] },
  // Grade 11
  { grade: "11", subject: "Physics", year: 2024, board: "BSEK", chapters: ["Electrostatics", "Current Electricity", "Waves"] },
  { grade: "11", subject: "Physics", year: 2023, board: "BSEK", chapters: ["Motion & Force", "Circular Motion", "Optics"] },
  { grade: "11", subject: "Chemistry", year: 2024, board: "BSEK", chapters: ["Atomic Structure", "Chemical Bonding", "Equilibrium"] },
  { grade: "11", subject: "Biology", year: 2024, board: "BSEK", chapters: ["Homeostasis", "Nervous Coordination", "Reproduction"] },
  { grade: "11", subject: "Mathematics", year: 2024, board: "BSEK", chapters: ["Complex Numbers", "Matrices", "Calculus"] },
  { grade: "11", subject: "Computer Science", year: 2024, board: "BSEK", chapters: ["C++ Programming", "Data Types", "Control Structures"] },
  { grade: "11", subject: "English", year: 2024, board: "BSEK", chapters: ["Comprehension", "Grammar", "Essay"] },
  { grade: "11", subject: "Urdu", year: 2024, board: "BSEK", chapters: ["Prose", "Poetry", "Essay"] },
  // Grade 12
  { grade: "12", subject: "Physics", year: 2024, board: "BSEK", chapters: ["Nuclear Physics", "Electromagnetism", "Electrostatics"] },
  { grade: "12", subject: "Physics", year: 2023, board: "BSEK", chapters: ["Optics", "Current Electricity", "Waves"] },
  { grade: "12", subject: "Chemistry", year: 2024, board: "BSEK", chapters: ["Organic Chemistry", "Reaction Kinetics", "Thermochemistry"] },
  { grade: "12", subject: "Biology", year: 2024, board: "BSEK", chapters: ["Inheritance", "Evolution", "Biotechnology"] },
  { grade: "12", subject: "Mathematics", year: 2024, board: "BSEK", chapters: ["Integration", "Differentiation", "Vectors"] },
  { grade: "12", subject: "Computer Science", year: 2024, board: "BSEK", chapters: ["OOP", "Pointers", "Data Structures"] },
  { grade: "12", subject: "English", year: 2024, board: "BSEK", chapters: ["Comprehension", "Translation", "Grammar"] },
  { grade: "12", subject: "Urdu", year: 2024, board: "BSEK", chapters: ["Prose", "Poetry", "Grammar"] },
];

export default function PastPapers({ user }) {
  const [selectedYear, setSelectedYear] = useState("all");
  const [selectedSubject, setSelectedSubject] = useState("all");

  const years = [...new Set(PAST_PAPERS.map((p) => p.year))].sort((a, b) => b - a);
  const subjects = [...new Set(PAST_PAPERS.filter((p) => p.grade === user.grade).map((p) => p.subject))].sort();

  const filtered = PAST_PAPERS.filter((p) => {
    if (p.grade !== user.grade) return false;
    if (selectedYear !== "all" && p.year !== parseInt(selectedYear)) return false;
    if (selectedSubject !== "all" && p.subject !== selectedSubject) return false;
    return true;
  });

  return (
    <div>
      {/* Filters */}
      <div style={{ display: "flex", gap: 10, marginBottom: 18 }}>
        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(e.target.value)}
          style={{ padding: "8px 12px", borderRadius: 8, border: `1px solid ${T.border}`, fontSize: 12.5, color: T.text, background: T.card, outline: "none" }}
        >
          <option value="all">All years</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select
          value={selectedSubject}
          onChange={(e) => setSelectedSubject(e.target.value)}
          style={{ padding: "8px 12px", borderRadius: 8, border: `1px solid ${T.border}`, fontSize: 12.5, color: T.text, background: T.card, outline: "none" }}
        >
          <option value="all">All subjects</option>
          {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <div style={{ fontSize: 12, color: T.sub, alignSelf: "center" }}>
          {filtered.length} paper{filtered.length !== 1 ? "s" : ""}
        </div>
      </div>

      {/* Papers list */}
      {filtered.length === 0 ? (
        <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 10, padding: 40, textAlign: "center" }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: T.text }}>No papers found</div>
          <div style={{ fontSize: 12, color: T.sub, marginTop: 4 }}>Try adjusting your filters</div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {filtered.map((p, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                background: T.card,
                border: `1px solid ${T.border}`,
                borderRadius: 10,
                padding: "14px 18px",
              }}
            >
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: T.text }}>{p.subject} — {p.year}</div>
                <div style={{ fontSize: 11.5, color: T.sub, marginTop: 3 }}>
                  {p.board} · Key topics: {p.chapters.join(", ")}
                </div>
              </div>
              <div
                style={{
                  padding: "7px 14px",
                  borderRadius: 7,
                  border: `1px solid ${T.border}`,
                  fontSize: 12,
                  fontWeight: 500,
                  color: T.primary,
                  cursor: "pointer",
                }}
              >
                View
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
