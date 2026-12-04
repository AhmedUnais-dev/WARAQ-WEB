import { useState } from "react";
import { SubjectGlyph } from "./WaraqShared";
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

export default function PastPapers({ user }) {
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
    <>
      <section className="pp-update-banner" aria-label="Past Papers update">
        <div className="pp-update-copy">
          <span className="pp-update-kicker">A little more polish</span>
          <p>We’re refining Past Papers to make your exam preparation even better. Updates are on the way.</p>
        </div>
        <svg className="pp-update-worker" viewBox="0 0 128 104" role="img" aria-label="A construction worker holding a blueprint">
          <g className="pp-worker-figure" stroke="#26235f" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M42 93h44" fill="none" />
            <path d="M52 75v18m25-18v18" fill="none" />
            <path d="M43 47c0-12 9-21 21-21s21 9 21 21v28H43z" fill="#fffdf7" />
            <circle cx="64" cy="43" r="17" fill="#f6c9a5" />
            <path d="M45 38c1-11 9-18 19-18s18 7 19 18H45z" fill="#ffd84d" />
            <path d="M40 39h48" fill="none" />
            <path d="M49 70 37 58m42 12 13-12" fill="none" />
            <path className="pp-worker-plan" d="m45 55 38 2-2 22-38-2z" fill="#dfe7ff" />
            <path className="pp-worker-plan" d="m51 62 8 1m-8 5 19 1m-19 5 13 1" fill="none" stroke="#6259d8" strokeWidth="2" />
            <path d="M58 42h.1m12 0h.1" fill="none" strokeWidth="4" />
            <path d="M60 49q4 3 8 0" fill="none" strokeWidth="2.5" />
          </g>
        </svg>
      </section>

      {/* Board tabs + count */}
      <div className="ppf">
        <div className="seg">
          {["BSEK", "BIEK"].map((b) => (
            <button
              key={b}
              className={b === board ? "on" : ""}
              onClick={() => { setBoard(b); setSubjectFilter("All"); setYearFilter("All"); setOpenSubject(null); }}
            >
              {b}
            </button>
          ))}
        </div>
        <span className="cnt">Class {grade} · {filtered.length} paper{filtered.length !== 1 ? "s" : ""}</span>
      </div>

      {/* Grade + year/subject filters */}
      <div className="ppf">
        {["9", "10", "11", "12"].map((g) => (
          <button
            key={g}
            className={"pill2" + (g === grade ? " on" : "")}
            onClick={() => { setGrade(g); setSubjectFilter("All"); setYearFilter("All"); setOpenSubject(null); }}
          >
            {g}th
          </button>
        ))}
        <select
          className="sel2"
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          aria-label="Year"
        >
          <option value="All">All years</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select
          className="sel2"
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          aria-label="Subject"
        >
          <option value="All">All subjects</option>
          {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Subject accordions */}
      {subjectEntries.length === 0 ? (
        <div className="card empty">No papers match these filters — try changing the board, grade, or year.</div>
      ) : (
        <div className="pl">
          {subjectEntries.map(([subject, papers]) => {
            const style = SUBJECT_STYLES[subject] || { icon: "\uD83D\uDCDA", bg: "#F1F2F6", fg: "#6B7280" };
            const avgMarks = Math.round(papers.reduce((s, p) => s + p.marks, 0) / papers.length);
            const avgMcqs = Math.round(papers.reduce((s, p) => s + p.mcqs, 0) / papers.length);
            const isOpen = openSubject === subject;

            return (
              <div className={"pp" + (isOpen ? " o" : "")} key={subject} style={{ "--c": style.fg }}>
                <button onClick={() => setOpenSubject(isOpen ? null : subject)} aria-expanded={isOpen}>
                  <span className="ic2"><SubjectGlyph name={subject} /></span>
                  <div>
                    <b>{subject}</b>
                    <small>{avgMarks} marks · {avgMcqs} MCQs each</small>
                  </div>
                  <span className="ct">{papers.length} paper{papers.length !== 1 ? "s" : ""}</span>
                  <svg className="chev2" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                </button>
                <div className="pr">
                  {papers.map((p) => (
                    <div key={`${p.year}-${p.session}`}>
                      <b>{p.year}</b>
                      <small>{p.board} · {p.session} · {p.marks} marks</small>
                      {p.mcqs > 0 ? (
                        <button className="btn" onClick={() => handlePractice(p)}>Practice MCQs</button>
                      ) : (
                        <em>paper only</em>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
