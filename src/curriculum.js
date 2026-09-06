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
      { name: "Translation (Urdu to English)", freq: 90 },
      { name: "Essay / Paragraph Writing", freq: 87 },
      { name: "Letter / Application Writing", freq: 85 },
      { name: "Comprehension & Close Test", freq: 91 },
      { name: "Idioms & Phrases", freq: 78 },
    ],
  },
  "Urdu": {
    chapters: [
      { name: "Prose (Passage-based Questions)", freq: 93 },
      { name: "Poetry (Nazmein aur Ghazlein)", freq: 90 },
      { name: "Comprehension (Mafaheem)", freq: 88 },
      { name: "Letter / Application Writing", freq: 85 },
      { name: "Essay Writing", freq: 91 },
      { name: "Translation (English to Urdu)", freq: 87 },
      { name: "Grammar (I'rab)", freq: 86 },
      { name: "Vocabulary (Lughat)", freq: 78 },
    ],
  },
  "Islamiyat": {
    chapters: [
      { name: "Quran (Selected Ayat)", freq: 92 },
      { name: "Hadith (Selected Ahadith)", freq: 88 },
      { name: "Iman-e-Mufassal & Mujmal", freq: 85 },
      { name: "Seerat-un-Nabi", freq: 90 },
      { name: "Umoomat-e-Islamia", freq: 84 },
      { name: "Akhlaq-o-Adab", freq: 82 },
      { name: "Islamic History", freq: 78 },
    ],
  },
  "Pakistan Studies": {
    chapters: [
      { name: "Ideology of Pakistan", freq: 90 },
      { name: "Geography of Pakistan", freq: 88 },
      { name: "History of Pakistan (1947 - Present)", freq: 92 },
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

// Grades 9-10 all students take the same subjects (Science Group)
// Class 9: English, Urdu, Islamiyat, Math, Physics, Chemistry, Biology/CS
// No Pak Studies (shifted to Class 10)
const getGrade9Subjects = () => [
  "Mathematics", "Physics", "Chemistry", "Biology",
  "English", "Urdu", "Islamiyat", "Computer Science",
];

// Class 10: English, Pakistan Studies, Math, Physics, Chemistry, Biology/CS
// No Islamiyat (it's in Class 9), no Sindhi (removed)
const getGrade10Subjects = () => [
  "Mathematics", "Physics", "Chemistry", "Biology",
  "English", "Pakistan Studies", "Computer Science",
];

// ── Grades 11 & 12: Stream-based subjects ──────────────────────────────────────
// Corrected structure from reference:
// CS stream: Physics OR Statistics (student picks)
// Commerce: Different subjects in 1st vs 2nd year

const STREAMS_11_12 = {
  // Pre-Engineering: Physics, Chemistry, Mathematics + Compulsory
  "Pre-Engineering": {
    electives: ["Physics", "Chemistry", "Mathematics"],
    compulsory: ["English", "Urdu"],
    compulsory11: "Islamiyat",
    compulsory12: "Pakistan Studies",
  },
  // Pre-Medical: Physics, Chemistry, Biology + Compulsory
  "Pre-Medical": {
    electives: ["Physics", "Chemistry", "Biology"],
    compulsory: ["English", "Urdu"],
    compulsory11: "Islamiyat",
    compulsory12: "Pakistan Studies",
  },
  // Computer Science: CS, Mathematics, Physics/Statistics/Economics + Compulsory
  "Computer Science": {
    electives: ["Computer Science", "Mathematics", "Physics"],
    compulsory: ["English", "Urdu"],
    compulsory11: "Islamiyat",
    compulsory12: "Pakistan Studies",
  },
  // Commerce Class 11: Accounting, Commerce, Economics, Business Math
  // Commerce Class 12: Accounting, Banking, Commercial Geography, Statistics
  "Commerce": {
    electives: ["Accounting"],
    electives11: ["Commerce", "Economics", "Business Mathematics"],
    electives12: ["Banking", "Commercial Geography", "Business Statistics"],
    compulsory: ["English", "Urdu"],
    compulsory11: "Islamiyat",
    compulsory12: "Pakistan Studies",
  },
};

// Higher-level subjects for grades 11-12
const GRADES_11_12 = {
  "Mathematics": {
    chapters: [
      { name: "Complex Numbers", freq: 92 },
      { name: "Matrices & Determinants", freq: 94 },
      { name: "Vectors", freq: 88 },
      { name: "Sequences & Series", freq: 90 },
      { name: "Analytic Geometry", freq: 86 },
      { name: "Calculus - Limits & Continuity", freq: 93 },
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
      { name: "Organic Chemistry - Hydrocarbons", freq: 88 },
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
  "Statistics": {
    chapters: [
      { name: "Descriptive Statistics", freq: 90 },
      { name: "Measures of Central Tendency", freq: 92 },
      { name: "Measures of Dispersion", freq: 88 },
      { name: "Correlation & Regression", freq: 91 },
      { name: "Probability", freq: 93 },
      { name: "Random Variables", freq: 86 },
      { name: "Binomial & Normal Distribution", freq: 89 },
      { name: "Sampling & Estimation", freq: 84 },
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
  "Commerce": {
    chapters: [
      { name: "Introduction to Commerce", freq: 85 },
      { name: "Trade & Commerce", freq: 88 },
      { name: "Business Organization", freq: 90 },
      { name: "Marketing & Sales", freq: 87 },
      { name: "Transport & Communication", freq: 84 },
      { name: "Insurance", freq: 82 },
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
  "Commercial Geography": {
    chapters: [
      { name: "Introduction to Commercial Geography", freq: 85 },
      { name: "Resources & Production", freq: 88 },
      { name: "Trade Routes & Transportation", freq: 86 },
      { name: "Industries of Pakistan", freq: 90 },
      { name: "World Trade & Commerce", freq: 84 },
      { name: "Economic Regions of Pakistan", freq: 82 },
    ],
  },
  "Banking": {
    chapters: [
      { name: "Introduction to Banking", freq: 87 },
      { name: "Types of Banks & Functions", freq: 90 },
      { name: "Credit Creation", freq: 88 },
      { name: "Financial Instruments", freq: 85 },
      { name: "Central Banking", freq: 82 },
    ],
  },
  "Business Statistics": {
    chapters: [
      { name: "Mean, Median, Mode", freq: 91 },
      { name: "Index Numbers", freq: 86 },
      { name: "Time Series Analysis", freq: 84 },
      { name: "Correlation & Regression", freq: 88 },
      { name: "Sampling Methods", freq: 82 },
    ],
  },
  "English": {
    chapters: [
      { name: "Reading Comprehension", freq: 95 },
      { name: "Grammar (Tenses, Parts of Speech)", freq: 93 },
      { name: "Essay / Paragraph Writing", freq: 90 },
      { name: "Translation (Urdu to English)", freq: 86 },
      { name: "Comprehension & Close Test", freq: 88 },
      { name: "Idioms & Phrases", freq: 80 },
      { name: "Vocabulary & Word Formation", freq: 84 },
      { name: "Letter / Application Writing", freq: 89 },
    ],
  },
  "Urdu": {
    chapters: [
      { name: "Prose (Passage-based Questions)", freq: 94 },
      { name: "Poetry (Nazmein aur Ghazlein)", freq: 92 },
      { name: "Comprehension (Mafaheem)", freq: 90 },
      { name: "Essay Writing", freq: 88 },
      { name: "Grammar (I'rab)", freq: 85 },
      { name: "Letter / Application Writing", freq: 84 },
      { name: "Vocabulary (Lughat)", freq: 82 },
      { name: "Translation (English to Urdu)", freq: 80 },
    ],
  },
  "Islamiyat": {
    chapters: [
      { name: "Quran (Selected Ayat)", freq: 95 },
      { name: "Hadith (Selected Ahadith)", freq: 93 },
      { name: "Iman-e-Mufassal & Mujmal", freq: 88 },
      { name: "Seerat-un-Nabi", freq: 92 },
      { name: "Umoomat-e-Islamia", freq: 84 },
      { name: "Akhlaq-o-Adab", freq: 83 },
      { name: "Islamic History", freq: 81 },
    ],
  },
  "Pakistan Studies": {
    chapters: [
      { name: "Ideology of Pakistan", freq: 92 },
      { name: "Geography of Pakistan", freq: 88 },
      { name: "History of Pakistan (1947 - Present)", freq: 94 },
      { name: "Economy of Pakistan", freq: 87 },
      { name: "Society & Culture of Pakistan", freq: 82 },
      { name: "Foreign Policy of Pakistan", freq: 86 },
    ],
  },
};

// ── Helpers ────────────────────────────────────────────────────────────────────

export function getSubjectsForUser(grade, stream) {
  const g = parseInt(grade);
  if (g === 9) return getGrade9Subjects();
  if (g === 10) return getGrade10Subjects();

  // grades 11 & 12 — resolve the stream config defensively. The user's stored
  // `stream` may be `"none"` (legacy / Google signups), a different case, or a
  // value not present in STREAMS_11_12 (e.g. "arts"). Normalize the key so the
  // matching config is found, and fall back to a default stream instead of
  // returning an empty subject list (which made 11/12 MCQs look "not loading").
  const type = STREAMS_11_12[stream];
  if (type) {
    return buildSubjectsForGrade(type, g);
  }

  const normalized = Object.keys(STREAMS_11_12).find(
    (k) => k.toLowerCase().replace(/[^a-z]/g, "") === String(stream).toLowerCase().replace(/[^a-z]/g, "")
  );
  const cfg = normalized ? STREAMS_11_12[normalized] : STREAMS_11_12["Pre-Engineering"];

  return buildSubjectsForGrade(cfg, g);
}

function buildSubjectsForGrade(cfg, g) {
  if (!cfg) return [];
  const subjects = [...cfg.electives, ...cfg.compulsory];

  // Add grade-specific electives
  if (g === 11 && cfg.electives11) subjects.push(...cfg.electives11);
  if (g === 12 && cfg.electives12) subjects.push(...cfg.electives12);

  // Add year-specific compulsory
  if (g === 11 && cfg.compulsory11) subjects.push(cfg.compulsory11);
  if (g === 12 && cfg.compulsory12) subjects.push(cfg.compulsory12);

  return subjects;
}

export function getChaptersForSubject(subject, grade) {
  const g = parseInt(grade);
  if (g <= 10) return GRADES_9_10[subject]?.chapters || [];
  return GRADES_11_12[subject]?.chapters || [];
}
