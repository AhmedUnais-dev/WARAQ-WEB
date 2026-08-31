// src/curriculum.js — Sindh Board (BSEK / BIEK) curriculum data
// Chapters ranked by exam frequency (higher % = shows up more often in real papers)

// ── Grades 9 & 10: Science Group (same subjects for both boards) ──────────────

const GRADES_9_10 = {
  "Mathematics": {
    chapters: [
      { name: "Algebraic Expressions & Algebraic Formulae", freq: 96 },
      { name: "Factorisation", freq: 92 },
      { name: "Matrices & Determinants", freq: 90 },
      { name: "Linear Equations & Inequalities", freq: 88 },
      { name: "Quadratic Equations", freq: 86 },
      { name: "Basic Statistics", freq: 84 },
      { name: "Ratio, Proportion & Variations", freq: 80 },
      { name: "Trigonometry", freq: 78 },
      { name: "Parallel Lines & Triangles", freq: 72 },
      { name: "Areas & Volumes", freq: 68 },
    ],
  },
  "Physics": {
    chapters: [
      { name: "Kinematics", freq: 95 },
      { name: "Dynamics (Force & Motion)", freq: 93 },
      { name: "Turning Effects of Forces", freq: 88 },
      { name: "Gravitation", freq: 85 },
      { name: "Work, Energy & Power", freq: 90 },
      { name: "Simple Machines", freq: 76 },
      { name: "Sound", freq: 82 },
      { name: "Light (Reflection & Refraction)", freq: 91 },
      { name: "Current Electricity", freq: 89 },
      { name: "Electro-Magnetism", freq: 84 },
    ],
  },
  "Chemistry": {
    chapters: [
      { name: "Basic Concepts", freq: 88 },
      { name: "Atoms & Molecules", freq: 92 },
      { name: "Periodic Table & Periodicity", freq: 90 },
      { name: "Chemical Bonding", freq: 94 },
      { name: "Physical States of Matter", freq: 82 },
      { name: "Solutions", freq: 85 },
      { name: "Chemical Reactions", freq: 91 },
      { name: "Acids, Bases & Salts", freq: 93 },
      { name: "Organic Chemistry", freq: 87 },
      { name: "Chemical Industries in Pakistan", freq: 65 },
    ],
  },
  "Biology": {
    chapters: [
      { name: "Introduction to Biology", freq: 70 },
      { name: "Cells & Tissues", freq: 94 },
      { name: "Cell Cycle & Cell Division", freq: 91 },
      { name: "Enzymes", freq: 88 },
      { name: "Kingdom Plantae", freq: 82 },
      { name: "Kingdom Animalia", freq: 86 },
      { name: "Bioenergetics", freq: 90 },
      { name: "Nutrition", freq: 84 },
      { name: "Transport in Plants & Animals", freq: 89 },
      { name: "Reproduction", freq: 92 },
    ],
  },
  "English": {
    chapters: [
      { name: "Reading Comprehension", freq: 95 },
      { name: "Vocabulary & Word Formation", freq: 88 },
      { name: "Grammar (Tenses, Parts of Speech)", freq: 92 },
      { name: "Translation (Urdu → English)", freq: 90 },
      { name: "Essay / Paragraph Writing", freq: 87 },
      { name: "Letter / Application Writing", freq: 85 },
      { name: "Comprehension & Close Test", freq: 91 },
      { name: "Idioms & Phrases", freq: 78 },
    ],
  },
  "Urdu": {
    chapters: [
      { name: "Prose — اقتباسی نثر (Passage-based Questions)", freq: 93 },
      { name: "Poetry — نظمیں و غزلیں", freq: 90 },
      { name: "Comprehension — مفہوم", freq: 88 },
      { name: "Letter / Application Writing — خطنوشہ", freq: 85 },
      { name: "Essay Writing — تقریر / مضمون", freq: 91 },
      { name: "Translation — انگریزی سے اردو", freq: 87 },
      { name: "Grammar — اعراب", freq: 86 },
      { name: "Vocabulary — لغت", freq: 78 },
    ],
  },
  "Islamiyat": {
    chapters: [
      { name: "Quran — سورتیں (Selected Ayat)", freq: 92 },
      { name: "Hadith — Selected Ahadith", freq: 88 },
      { name: "Iman-e-Mufassal & Mujmal", freq: 85 },
      { name: "Seerat-un-Nabi ﷺ", freq: 90 },
      { name: "Umoomat-e-Islamia", freq: 84 },
      { name: "Akhlaq-o-Adab", freq: 82 },
      { name: "Islamic History", freq: 78 },
    ],
  },
  "Pakistan Studies": {
    chapters: [
      { name: "Ideology of Pakistan", freq: 90 },
      { name: "Geography of Pakistan", freq: 88 },
      { name: "History of Pakistan (1947–Present)", freq: 92 },
      { name: "Economy of Pakistan", freq: 85 },
      { name: "Society & Culture of Pakistan", freq: 80 },
      { name: "Foreign Policy of Pakistan", freq: 86 },
    ],
  },
  "Computer Science": {
    chapters: [
      { name: "Introduction to Computer Systems", freq: 82 },
      { name: "Binary System & Data Representation", freq: 86 },
      { name: "Computer Networks & Internet", freq: 84 },
      { name: "Data & Databases", freq: 80 },
      { name: "Algorithms & Flowcharts", freq: 88 },
      { name: "Programming Fundamentals", freq: 90 },
    ],
  },
};

// Grades 9–10 all students take the same subjects (Science Group)
const getGrade9Subjects = () => [
  "Mathematics", "Physics", "Chemistry", "Biology",
  "English", "Urdu", "Islamiyat", "Computer Science",
];
const getGrade10Subjects = () => [
  "Mathematics", "Physics", "Chemistry", "Biology",
  "English", "Urdu", "Pakistan Studies", "Computer Science",
];

// ── Grades 11 & 12: Stream-based subjects ──────────────────────────────────────

const STREAMS_11_12 = {
  "Pre-Engineering": {
    subjects: ["Mathematics", "Physics", "Chemistry", "English", "Urdu"],
    compulsory11: "Islamiyat",
    compulsory12: "Pakistan Studies",
  },
  "Pre-Medical": {
    subjects: ["Biology", "Physics", "Chemistry", "English", "Urdu"],
    compulsory11: "Islamiyat",
    compulsory12: "Pakistan Studies",
  },
  "Computer Science": {
    subjects: ["Computer Science", "Mathematics", "Physics", "English", "Urdu"],
    compulsory11: "Islamiyat",
    compulsory12: "Pakistan Studies",
  },
  "Commerce": {
    subjects: ["Accounting", "Economics", "Business Mathematics", "English", "Urdu"],
    compulsory11: "Islamiyat",
    compulsory12: "Pakistan Studies",
  },
};

// Higher-level subjects for grades 11–12
const GRADES_11_12 = {
  "Mathematics": {
    chapters: [
      { name: "Complex Numbers", freq: 92 },
      { name: "Matrices & Determinants", freq: 94 },
      { name: "Vectors", freq: 88 },
      { name: "Sequences & Series", freq: 90 },
      { name: "Analytic Geometry", freq: 86 },
      { name: "Calculus — Limits & Continuity", freq: 93 },
      { name: "Differentiation", freq: 95 },
      { name: "Integration", freq: 91 },
    ],
  },
  "Physics": {
    chapters: [
      { name: "Vectors & Scalars", freq: 85 },
      { name: "Motion & Force", freq: 92 },
      { name: "Work, Energy & Power", freq: 90 },
      { name: "Circular Motion", freq: 88 },
      { name: "Waves & Sound", freq: 91 },
      { name: "Physical Optics", freq: 89 },
      { name: "Electrostatics", freq: 93 },
      { name: "Current Electricity", freq: 94 },
      { name: "Electromagnetism", freq: 90 },
      { name: "Nuclear Physics", freq: 86 },
    ],
  },
  "Chemistry": {
    chapters: [
      { name: "Atomic Structure", freq: 91 },
      { name: "Chemical Bonding", freq: 93 },
      { name: "States of Matter", freq: 84 },
      { name: "Thermochemistry", freq: 89 },
      { name: "Chemical Equilibrium", freq: 92 },
      { name: "Acids, Bases & pH", freq: 90 },
      { name: "Organic Chemistry — Hydrocarbons", freq: 88 },
      { name: "Reaction Kinetics", freq: 86 },
    ],
  },
  "Biology": {
    chapters: [
      { name: "Homeostasis", freq: 92 },
      { name: "Nervous Coordination", freq: 90 },
      { name: "Chemical Coordination", freq: 88 },
      { name: "Reproduction", freq: 93 },
      { name: "Inheritance", freq: 95 },
      { name: "Man & His Environment", freq: 84 },
      { name: "Evolution", freq: 82 },
      { name: "Biotechnology", freq: 86 },
    ],
  },
  "Computer Science": {
    chapters: [
      { name: "Introduction to Programming (C++)", freq: 93 },
      { name: "Data Types & Operators", freq: 90 },
      { name: "Control Structures (If/Switch/Loops)", freq: 94 },
      { name: "Functions", freq: 91 },
      { name: "Arrays & Strings", freq: 89 },
      { name: "Pointers", freq: 88 },
      { name: "Object-Oriented Programming", freq: 92 },
      { name: "Data Structures", freq: 85 },
    ],
  },
  "Accounting": {
    chapters: [
      { name: "Introduction to Accounting", freq: 85 },
      { name: "Accounting Principles & Concepts", freq: 90 },
      { name: "Double-Entry Bookkeeping", freq: 93 },
      { name: "Financial Statements", freq: 94 },
      { name: "Adjustments & Corrections", freq: 88 },
      { name: "Bank Reconciliation", freq: 86 },
    ],
  },
  "Economics": {
    chapters: [
      { name: "Introduction to Economics", freq: 82 },
      { name: "Demand & Supply", freq: 93 },
      { name: "National Income", freq: 90 },
      { name: "Money & Banking", freq: 88 },
      { name: "Inflation & Deflation", freq: 86 },
      { name: "International Trade", freq: 84 },
      { name: "Development Economics", freq: 80 },
    ],
  },
  "Business Mathematics": {
    chapters: [
      { name: "Percentages & Ratios", freq: 88 },
      { name: "Simple & Compound Interest", freq: 92 },
      { name: "Annuities", freq: 86 },
      { name: "Markup & Discount", freq: 90 },
      { name: "Partnership Accounts", freq: 84 },
      { name: "Financial Mathematics", freq: 82 },
    ],
  },
};

// ── Helpers ────────────────────────────────────────────────────────────────────

export function getSubjectsForUser(grade, stream) {
  const g = parseInt(grade);
  if (g === 9) return getGrade9Subjects();
  if (g === 10) return getGrade10Subjects();
  // grades 11 & 12
  const cfg = STREAMS_11_12[stream];
  if (!cfg) return [];
  const base = [...cfg.subjects];
  if (g === 11) base.push(cfg.compulsory11);
  if (g === 12) base.push(cfg.compulsory12);
  return base;
}

export function getChaptersForSubject(subject, grade) {
  const g = parseInt(grade);
  if (g <= 10) return GRADES_9_10[subject]?.chapters || [];
  return GRADES_11_12[subject]?.chapters || [];
}

export function getAllSubjects() {
  const all = new Set([
    ...Object.keys(GRADES_9_10),
    ...Object.keys(GRADES_11_12),
  ]);
  return [...all];
}
