import { useState } from "react";
import "./PastPapers.css";

// Subject icons and colors
const SUBJECT_STYLES = {
  "Physics": { icon: "\u26A1", bg: "#FFE8D9", fg: "#EA580C" },
  "Chemistry": { icon: "\uD83E\uDDEA", bg: "#CCFBF1", fg: "#0D9488" },
  "Biology": { icon: "\uD83E\uDDEC", bg: "#DCFCE7", fg: "#16A34A" },
  "Mathematics": { icon: "\uD83D\uDCD0", bg: "#EDE9FE", fg: "#7C3AED" },
  "English": { icon: "\uD83D\uDCD6", bg: "#FCE7F3", fg: "#DB2777" },
  "Urdu": { icon: "\u270D\uFE0F", bg: "#FEF3C7", fg: "#D97706" },
  "Islamiyat": { icon: "\uD83D\uDD4C", bg: "#E0E7FF", fg: "#4F46E5" },
  "Pakistan Studies": { icon: "\uD83C\uDDF5\uD83C\uDDF0", bg: "#CFFAFE", fg: "#0891B2" },
  "Computer Science": { icon: "\uD83D\uDCBB", bg: "#DBEAFE", fg: "#2563EB" },
  "Economics": { icon: "\uD83D\uDCC8", bg: "#D1FAE5", fg: "#059669" },
  "Statistics": { icon: "\uD83D\uDCCA", bg: "#FEF3C7", fg: "#D97706" },
};

// Comprehensive past paper data
const PAST_PAPERS = [
  // BSEK 9th
  { subject: "Physics", year: 2024, session: "Annual", board: "BSEK", grade: "9", mcqs: 25, marks: 75 },
  { subject: "Physics", year: 2023, session: "Annual", board: "BSEK", grade: "9", mcqs: 25, marks: 75 },
  { subject: "Physics", year: 2023, session: "Supplementary", board: "BSEK", grade: "9", mcqs: 25, marks: 75 },
  { subject: "Physics", year: 2022, session: "Annual", board: "BSEK", grade: "9", mcqs: 25, marks: 75 },
  { subject: "Physics", year: 2021, session: "Annual", board: "BSEK", grade: "9", mcqs: 25, marks: 75 },
  { subject: "Chemistry", year: 2024, session: "Annual", board: "BSEK", grade: "9", mcqs: 20, marks: 68 },
  { subject: "Chemistry", year: 2023, session: "Annual", board: "BSEK", grade: "9", mcqs: 20, marks: 68 },
  { subject: "Chemistry", year: 2023, session: "Supplementary", board: "BSEK", grade: "9", mcqs: 20, marks: 68 },
  { subject: "Chemistry", year: 2022, session: "Annual", board: "BSEK", grade: "9", mcqs: 20, marks: 68 },
  { subject: "Biology", year: 2024, session: "Annual", board: "BSEK", grade: "9", mcqs: 20, marks: 75 },
  { subject: "Biology", year: 2023, session: "Annual", board: "BSEK", grade: "9", mcqs: 20, marks: 75 },
  { subject: "Biology", year: 2022, session: "Annual", board: "BSEK", grade: "9", mcqs: 20, marks: 75 },
  { subject: "Mathematics", year: 2024, session: "Annual", board: "BSEK", grade: "9", mcqs: 15, marks: 75 },
  { subject: "Mathematics", year: 2023, session: "Annual", board: "BSEK", grade: "9", mcqs: 15, marks: 75 },
  { subject: "Mathematics", year: 2022, session: "Annual", board: "BSEK", grade: "9", mcqs: 15, marks: 75 },
  { subject: "English", year: 2024, session: "Annual", board: "BSEK", grade: "9", mcqs: 0, marks: 75 },
  { subject: "English", year: 2023, session: "Annual", board: "BSEK", grade: "9", mcqs: 0, marks: 75 },
  { subject: "Urdu", year: 2024, session: "Annual", board: "BSEK", grade: "9", mcqs: 0, marks: 75 },
  { subject: "Urdu", year: 2023, session: "Annual", board: "BSEK", grade: "9", mcqs: 0, marks: 75 },
  // Pak Studies is Class 10, not Class 9
  { subject: "Islamiyat", year: 2024, session: "Annual", board: "BSEK", grade: "9", mcqs: 15, marks: 50 },
  { subject: "Islamiyat", year: 2023, session: "Annual", board: "BSEK", grade: "9", mcqs: 15, marks: 50 },
  { subject: "Computer Science", year: 2024, session: "Annual", board: "BSEK", grade: "9", mcqs: 15, marks: 50 },
  { subject: "Computer Science", year: 2023, session: "Annual", board: "BSEK", grade: "9", mcqs: 15, marks: 50 },
  // BSEK 10th
  { subject: "Physics", year: 2024, session: "Annual", board: "BSEK", grade: "10", mcqs: 25, marks: 75 },
  { subject: "Physics", year: 2023, session: "Annual", board: "BSEK", grade: "10", mcqs: 25, marks: 75 },
  { subject: "Physics", year: 2023, session: "Supplementary", board: "BSEK", grade: "10", mcqs: 25, marks: 75 },
  { subject: "Physics", year: 2022, session: "Annual", board: "BSEK", grade: "10", mcqs: 25, marks: 75 },
  { subject: "Chemistry", year: 2024, session: "Annual", board: "BSEK", grade: "10", mcqs: 20, marks: 68 },
  { subject: "Chemistry", year: 2023, session: "Annual", board: "BSEK", grade: "10", mcqs: 20, marks: 68 },
  { subject: "Chemistry", year: 2022, session: "Annual", board: "BSEK", grade: "10", mcqs: 20, marks: 68 },
  { subject: "Biology", year: 2024, session: "Annual", board: "BSEK", grade: "10", mcqs: 20, marks: 75 },
  { subject: "Biology", year: 2023, session: "Annual", board: "BSEK", grade: "10", mcqs: 20, marks: 75 },
  { subject: "Biology", year: 2022, session: "Annual", board: "BSEK", grade: "10", mcqs: 20, marks: 75 },
  { subject: "Mathematics", year: 2024, session: "Annual", board: "BSEK", grade: "10", mcqs: 15, marks: 75 },
  { subject: "Mathematics", year: 2023, session: "Annual", board: "BSEK", grade: "10", mcqs: 15, marks: 75 },
  { subject: "Mathematics", year: 2022, session: "Annual", board: "BSEK", grade: "10", mcqs: 15, marks: 75 },
  { subject: "English", year: 2024, session: "Annual", board: "BSEK", grade: "10", mcqs: 0, marks: 75 },
  { subject: "English", year: 2023, session: "Annual", board: "BSEK", grade: "10", mcqs: 0, marks: 75 },
  { subject: "Urdu", year: 2024, session: "Annual", board: "BSEK", grade: "10", mcqs: 0, marks: 75 },
  { subject: "Urdu", year: 2023, session: "Annual", board: "BSEK", grade: "10", mcqs: 0, marks: 75 },
  // Class 10 has Pakistan Studies, not Islamiyat
  { subject: "Pakistan Studies", year: 2024, session: "Annual", board: "BSEK", grade: "10", mcqs: 15, marks: 50 },
  { subject: "Pakistan Studies", year: 2023, session: "Annual", board: "BSEK", grade: "10", mcqs: 15, marks: 50 },
  { subject: "Computer Science", year: 2024, session: "Annual", board: "BSEK", grade: "10", mcqs: 15, marks: 50 },
  // BSEK 11th (Intermediate)
  { subject: "English", year: 2024, session: "Annual", board: "BSEK", grade: "11", mcqs: 0, marks: 100 },
  { subject: "Urdu", year: 2024, session: "Annual", board: "BSEK", grade: "11", mcqs: 0, marks: 100 },
  { subject: "Islamiyat", year: 2024, session: "Annual", board: "BSEK", grade: "11", mcqs: 25, marks: 50 },
  { subject: "Physics", year: 2024, session: "Annual", board: "BSEK", grade: "11", mcqs: 17, marks: 85 },
  { subject: "Chemistry", year: 2024, session: "Annual", board: "BSEK", grade: "11", mcqs: 17, marks: 85 },
  { subject: "Biology", year: 2024, session: "Annual", board: "BSEK", grade: "11", mcqs: 17, marks: 85 },
  { subject: "Mathematics", year: 2024, session: "Annual", board: "BSEK", grade: "11", mcqs: 17, marks: 85 },
  { subject: "Computer Science", year: 2024, session: "Annual", board: "BSEK", grade: "11", mcqs: 17, marks: 85 },
  // BSEK 12th (Intermediate)
  { subject: "English", year: 2024, session: "Annual", board: "BSEK", grade: "12", mcqs: 0, marks: 100 },
  { subject: "Urdu", year: 2024, session: "Annual", board: "BSEK", grade: "12", mcqs: 0, marks: 100 },
  { subject: "Pakistan Studies", year: 2024, session: "Annual", board: "BSEK", grade: "12", mcqs: 20, marks: 50 },
  { subject: "Physics", year: 2024, session: "Annual", board: "BSEK", grade: "12", mcqs: 17, marks: 85 },
  { subject: "Chemistry", year: 2024, session: "Annual", board: "BSEK", grade: "12", mcqs: 17, marks: 85 },
  { subject: "Biology", year: 2024, session: "Annual", board: "BSEK", grade: "12", mcqs: 17, marks: 85 },
  { subject: "Mathematics", year: 2024, session: "Annual", board: "BSEK", grade: "12", mcqs: 17, marks: 85 },
  { subject: "Computer Science", year: 2024, session: "Annual", board: "BSEK", grade: "12", mcqs: 17, marks: 85 },
  // BIEK 9th
  { subject: "Physics", year: 2024, session: "Annual", board: "BIEK", grade: "9", mcqs: 25, marks: 75 },
  { subject: "Physics", year: 2023, session: "Annual", board: "BIEK", grade: "9", mcqs: 25, marks: 75 },
  { subject: "Chemistry", year: 2024, session: "Annual", board: "BIEK", grade: "9", mcqs: 20, marks: 68 },
  { subject: "Chemistry", year: 2023, session: "Annual", board: "BIEK", grade: "9", mcqs: 20, marks: 68 },
  { subject: "Biology", year: 2024, session: "Annual", board: "BIEK", grade: "9", mcqs: 20, marks: 75 },
  { subject: "Mathematics", year: 2024, session: "Annual", board: "BIEK", grade: "9", mcqs: 15, marks: 75 },
  { subject: "Mathematics", year: 2023, session: "Annual", board: "BIEK", grade: "9", mcqs: 15, marks: 75 },
  { subject: "English", year: 2024, session: "Annual", board: "BIEK", grade: "9", mcqs: 0, marks: 75 },
  { subject: "Urdu", year: 2024, session: "Annual", board: "BIEK", grade: "9", mcqs: 0, marks: 75 },
  // BIEK Class 9: No Pak Studies (shifted to Class 10)
  { subject: "Islamiyat", year: 2024, session: "Annual", board: "BIEK", grade: "9", mcqs: 15, marks: 50 },
  // BIEK 10th
  { subject: "Physics", year: 2024, session: "Annual", board: "BIEK", grade: "10", mcqs: 25, marks: 75 },
  { subject: "Physics", year: 2023, session: "Annual", board: "BIEK", grade: "10", mcqs: 25, marks: 75 },
  { subject: "Chemistry", year: 2024, session: "Annual", board: "BIEK", grade: "10", mcqs: 20, marks: 68 },
  { subject: "Biology", year: 2024, session: "Annual", board: "BIEK", grade: "10", mcqs: 20, marks: 75 },
  { subject: "Mathematics", year: 2024, session: "Annual", board: "BIEK", grade: "10", mcqs: 15, marks: 75 },
  { subject: "English", year: 2024, session: "Annual", board: "BIEK", grade: "10", mcqs: 0, marks: 75 },
  { subject: "Urdu", year: 2024, session: "Annual", board: "BIEK", grade: "10", mcqs: 0, marks: 75 },
  { subject: "Pakistan Studies", year: 2024, session: "Annual", board: "BIEK", grade: "10", mcqs: 15, marks: 50 },
  { subject: "Pakistan Studies", year: 2023, session: "Annual", board: "BIEK", grade: "10", mcqs: 15, marks: 50 },
  // BIEK 11th (Intermediate)
  // Pre-Medical: English, Urdu, Islamiyat, Physics, Chemistry, Biology
  // Pre-Engineering: English, Urdu, Islamiyat, Physics, Chemistry, Mathematics
  // Computer Science: English, Urdu, Islamiyat, Mathematics, CS, Physics/Statistics
  { subject: "English", year: 2024, session: "Annual", board: "BIEK", grade: "11", mcqs: 0, marks: 100 },
  { subject: "Urdu", year: 2024, session: "Annual", board: "BIEK", grade: "11", mcqs: 0, marks: 100 },
  { subject: "Islamiyat", year: 2024, session: "Annual", board: "BIEK", grade: "11", mcqs: 25, marks: 50 },
  { subject: "Physics", year: 2024, session: "Annual", board: "BIEK", grade: "11", mcqs: 17, marks: 85 },
  { subject: "Chemistry", year: 2024, session: "Annual", board: "BIEK", grade: "11", mcqs: 17, marks: 85 },
  { subject: "Biology", year: 2024, session: "Annual", board: "BIEK", grade: "11", mcqs: 17, marks: 85 },
  { subject: "Mathematics", year: 2024, session: "Annual", board: "BIEK", grade: "11", mcqs: 17, marks: 85 },
  { subject: "Computer Science", year: 2024, session: "Annual", board: "BIEK", grade: "11", mcqs: 17, marks: 85 },
  // BIEK 12th (Intermediate)
  // Pre-Medical: English, Urdu, Pak Studies, Physics, Chemistry, Biology
  // Pre-Engineering: English, Urdu, Pak Studies, Physics, Chemistry, Mathematics
  // Computer Science: English, Urdu, Pak Studies, Mathematics, CS, Physics/Statistics
  { subject: "English", year: 2024, session: "Annual", board: "BIEK", grade: "12", mcqs: 0, marks: 100 },
  { subject: "Urdu", year: 2024, session: "Annual", board: "BIEK", grade: "12", mcqs: 0, marks: 100 },
  { subject: "Pakistan Studies", year: 2024, session: "Annual", board: "BIEK", grade: "12", mcqs: 20, marks: 50 },
  { subject: "Physics", year: 2024, session: "Annual", board: "BIEK", grade: "12", mcqs: 17, marks: 85 },
  { subject: "Chemistry", year: 2024, session: "Annual", board: "BIEK", grade: "12", mcqs: 17, marks: 85 },
  { subject: "Biology", year: 2024, session: "Annual", board: "BIEK", grade: "12", mcqs: 17, marks: 85 },
  { subject: "Mathematics", year: 2024, session: "Annual", board: "BIEK", grade: "12", mcqs: 17, marks: 85 },
  { subject: "Computer Science", year: 2024, session: "Annual", board: "BIEK", grade: "12", mcqs: 17, marks: 85 },
];

export default function PastPapers({ user, onNavigate, onHome }) {
  const [board, setBoard] = useState(() => (user.board === "BIEK" ? "BIEK" : "BSEK"));
  const [grade, setGrade] = useState(() =>
    (["9", "10", "11", "12"].includes(String(user.grade)) ? String(user.grade) : "9")
  );
  const [yearFilter, setYearFilter] = useState("All");
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [openSubject, setOpenSubject] = useState(null);

  // Build external link to Adamjee Coaching
  const getExternalLink = (paper) => {
    const subject = encodeURIComponent(paper.subject);
    const grade = paper.grade;
    return `https://adamjeecoaching.blogspot.com/search?q=${subject}+${paper.year}+class+${grade}+karachi+board`;
  };

  // Handle Practice button click - opens external site safely
  const handlePractice = (paper) => {
    const url = getExternalLink(paper);
    const w = window.open(url, "_blank", "noopener,noreferrer");
    if (w) w.opener = null;
  };

  const initials = (user.name || "Student").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  // Filter papers
  const filtered = PAST_PAPERS.filter((p) => {
    if (p.board !== board) return false;
    if (p.grade !== grade) return false;
    if (yearFilter !== "All" && p.year !== parseInt(yearFilter)) return false;
    if (subjectFilter !== "All" && p.subject !== subjectFilter) return false;
    return true;
  });

  // Get unique years and subjects for filters
  const allForBoard = PAST_PAPERS.filter((p) => p.board === board && p.grade === grade);
  const years = [...new Set(allForBoard.map((p) => p.year))].sort((a, b) => b - a);
  const subjects = [...new Set(allForBoard.map((p) => p.subject))].sort();

  // Group by subject
  const grouped = {};
  filtered.forEach((p) => {
    if (!grouped[p.subject]) grouped[p.subject] = [];
    grouped[p.subject].push(p);
  });

  // Sort each group by year descending
  Object.values(grouped).forEach((papers) => papers.sort((a, b) => b.year - a.year));

  const subjectEntries = Object.entries(grouped).sort((a, b) => b[1].length - a[1].length);

  return (
    <div className="pastpapers-page">
      {/* Topbar */}
      <header className="pp-topbar">
        <div className="pp-identity">
          <div className="pp-avatar">{initials}</div>
          <div>
            <div className="pp-page-title">Past Papers</div>
            <div className="pp-pills">
              <span className="pp-pill">{user.board}</span>
              <span className="pp-pill">Class {user.grade}</span>
            </div>
          </div>
        </div>
        <button className="pp-home-btn" onClick={() => (onHome ? onHome() : onNavigate?.("home"))}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
          Home
        </button>
      </header>

      {/* Board tabs + meta */}
      <div className="pp-controls">
        <div className="pp-board-tabs">
          {["BSEK", "BIEK"].map((b) => (
            <button
              key={b}
              className={`pp-board-tab${board === b ? " active" : ""}`}
              onClick={() => { setBoard(b); setSubjectFilter("All"); setYearFilter("All"); }}
            >
              {b}
            </button>
          ))}
        </div>
        <div className="pp-meta">
          <span>Class {grade}th</span>
          <span>{filtered.length} paper{filtered.length !== 1 ? "s" : ""}</span>
        </div>
      </div>

      {/* Grade selector */}
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        {["9", "10", "11", "12"].map((g) => (
          <button
            key={g}
            onClick={() => { setGrade(g); setSubjectFilter("All"); setYearFilter("All"); }}
            style={{
              padding: "6px 14px", borderRadius: 8, border: `1px solid ${grade === g ? "#5B4FE5" : "#ECEDF2"}`,
              background: grade === g ? "#EEF0FF" : "#fff", color: grade === g ? "#5B4FE5" : "#6B7280",
              fontSize: "0.78rem", fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
            }}
          >
            {g}th
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="pp-filters">
        <select className="pp-filter" value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
          <option value="All">All years</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select className="pp-filter" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
          <option value="All">All subjects</option>
          {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Subject cards */}
      {subjectEntries.length === 0 ? (
        <div className="pp-empty">
          <div className="pp-empty-icon">{"\uD83D\uDCC4"}</div>
          <div className="pp-empty-title">No papers found</div>
          <div className="pp-empty-sub">Try changing the board, grade, or filters.</div>
        </div>
      ) : (
        subjectEntries.map(([subject, papers]) => {
          const style = SUBJECT_STYLES[subject] || { icon: "\uD83D\uDCDA", bg: "#F1F2F6", fg: "#6B7280" };
          const avgMarks = Math.round(papers.reduce((s, p) => s + p.marks, 0) / papers.length);
          const avgMcqs = Math.round(papers.reduce((s, p) => s + p.mcqs, 0) / papers.length);
          const isOpen = openSubject === subject;

          return (
            <div className={`pp-subject-card${isOpen ? " open" : ""}`} key={subject}>
              <div className="pp-subject-header" onClick={() => setOpenSubject(isOpen ? null : subject)}>
                <div className="pp-subject-icon" style={{ background: style.bg }}>
                  {String.fromCodePoint(subject === "Physics" ? 0x26A1 : subject === "Chemistry" ? 0x1F9EA : subject === "Biology" ? 0x1F9EC : subject === "Mathematics" ? 0x1F4D0 : subject === "English" ? 0x1F4D6 : subject === "Urdu" ? 0x270D : subject === "Islamiyat" ? 0x1F54C : subject === "Pakistan Studies" ? 0x1F1F5 : subject === "Computer Science" ? 0x1F4BB : 0x1F4DA)}
                </div>
                <div className="pp-subject-info">
                  <div className="pp-subject-name">{subject}</div>
                  <div className="pp-subject-meta">{avgMarks} marks · {avgMcqs} MCQs each</div>
                </div>
                <div className="pp-subject-count">{papers.length} paper{papers.length !== 1 ? "s" : ""}</div>
                <svg className="pp-subject-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </div>

              <div className="pp-papers">
                {papers.map((p, i) => (
                  <div className="pp-paper-row" key={i}>
                    <div className="pp-paper-year">
                      <div className="yr">{p.year}</div>
                      <div className="session">{p.session === "Annual" ? "ANN" : "SUPP"}</div>
                    </div>
                    <div className="pp-paper-info">
                      <div className="pp-paper-meta">{p.board} · {p.marks} marks</div>
                      <div className="pp-paper-tags">
                        <span className={`pp-tag ${p.session === "Annual" ? "annual" : "supp"}`}>
                          {p.session}
                        </span>
                        {p.mcqs > 0 && (
                          <span className="pp-tag mcqs">{p.mcqs} MCQs</span>
                        )}
                      </div>
                    </div>
                    <button 
                      className="pp-practice-btn"
                      onClick={() => handlePractice(p)}
                    >
                      Practice
                    </button>
                  </div>
                ))}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
