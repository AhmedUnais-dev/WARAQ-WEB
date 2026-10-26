// src/curriculum.js — Sindh Board (BSEK / BIEK) curriculum data
// Chapters ranked by exam frequency (higher % = shows up more often in real papers)

// ── Grades 9 & 10: Sindh Textbook Board (STBB) books used by BSEK ─────────────
// Source: "Sindh Board Class 9-10: All Subjects Guide" (STBB/BSEK, re-researched
// Oct 2026). Class 9 and Class 10 use DIFFERENT books, so they are separate maps
// here — the old single map showed Class-10 students Class-9 chapter names and
// vice versa.
// `freq` values are PROVISIONAL until the past-paper bake (real BSEK papers,
// 2016-2025) — that data replaces these numbers in a later pass.

const GRADE_9 = {
  "Mathematics": {
    chapters: [
      { name: "Real and Complex Numbers", freq: 92 },
      { name: "Logarithms", freq: 90 },
      { name: "Algebraic Expressions and Formulas", freq: 95 },
      { name: "Factorization", freq: 93 },
      { name: "Algebraic Manipulation", freq: 86 },
      { name: "Linear Equations and Inequalities", freq: 84 },
      { name: "Linear Graphs and their Applications", freq: 78 },
      { name: "Quadratic Equations", freq: 88 },
      { name: "Congruent Triangles", freq: 80 },
      { name: "Parallelograms and Triangles", freq: 76 },
      { name: "Line Bisectors and Angle Bisectors", freq: 72 },
      { name: "Sides and Angles of a Triangle", freq: 68 },
      { name: "Practical Geometry - Triangles", freq: 66 },
      { name: "Theorems Related with Area", freq: 74 },
      { name: "Projection of a Side of a Triangle", freq: 62 },
      { name: "Introduction to Coordinate Geometry", freq: 82 },
    ],
  },
  "Physics": {
    chapters: [
      { name: "Physical Quantities and Measurement", freq: 85 },
      { name: "Kinematics", freq: 92 },
      { name: "Dynamics", freq: 94 },
      { name: "Turning Effect of Forces", freq: 87 },
      { name: "Forces and Matter", freq: 78 },
      { name: "Gravitation", freq: 83 },
      { name: "Properties of Matter", freq: 80 },
      { name: "Energy Sources and Transfer of Energy", freq: 64 },
      { name: "Thermal Properties of Matter", freq: 76 },
    ],
  },
  "Chemistry": {
    chapters: [
      { name: "Fundamentals of Chemistry", freq: 90 },
      { name: "Atomic Structure", freq: 92 },
      { name: "Periodic Table and Periodicity of Properties", freq: 88 },
      { name: "Chemical Bonding", freq: 94 },
      { name: "Physical States of Matter", freq: 82 },
      { name: "Solutions", freq: 85 },
      { name: "Electrochemistry", freq: 78 },
      { name: "Chemical Reactivity", freq: 66 },
    ],
  },
  "Biology": {
    chapters: [
      { name: "Introduction to Biology", freq: 74 },
      { name: "Solving a Biological Problem", freq: 70 },
      { name: "Biodiversity", freq: 76 },
      { name: "Cells and Tissues", freq: 94 },
      { name: "Cell Cycle", freq: 88 },
      { name: "Enzymes", freq: 86 },
      { name: "Bioenergetics", freq: 90 },
      { name: "Nutrition", freq: 84 },
      { name: "Transport", freq: 92 },
    ],
  },
  "English": {
    // "My English" (Secondary Stage) Class 9 — 8 book units + the language and
    // writing sections the board paper examines every year
    chapters: [
      { name: "Ethics - Character Building", freq: 64 },
      { name: "Role Model", freq: 64 },
      { name: "Education and Careers", freq: 66 },
      { name: "Pakistan and National Pride", freq: 66 },
      { name: "Healthy Life Style", freq: 62 },
      { name: "Gender Equity", freq: 60 },
      { name: "Life Skills", freq: 64 },
      { name: "People and Places", freq: 64 },
      { name: "Language Work, Grammar & Writing", freq: 95 },
    ],
  },
  "Urdu": {
    // Class-9 paper sections (Sindh board has NO Urdu in Class 10)
    chapters: [
      { name: "Prose (Nasr)", freq: 85 },
      { name: "Poetry (Nazm o Ghazal)", freq: 85 },
      { name: "Qawaid (Grammar)", freq: 90 },
      { name: "Mafaheem (Comprehension)", freq: 75 },
      { name: "Khutut (Letter Writing)", freq: 78 },
      { name: "Mazmoon Naveesi (Essay Writing)", freq: 80 },
      { name: "Tarjuma (English to Urdu)", freq: 82 },
    ],
  },
  "Islamiyat": {
    // STBB Islamiyat Class 9 — 4 chapters + prescribed general knowledge
    chapters: [
      { name: "The Holy Quran", freq: 92 },
      { name: "Hadith Sharif", freq: 88 },
      { name: "Thematic Study", freq: 90 },
      { name: "Sources of Guidance and Muslim Personalities", freq: 80 },
      { name: "General Knowledge (Youm-e-Marka-e-Haq)", freq: 60 },
    ],
  },
  "Computer Science": {
    chapters: [
      { name: "Fundamentals of Computer", freq: 88 },
      { name: "Fundamentals of Operating System", freq: 82 },
      { name: "Office Automation", freq: 62 },
      { name: "Data Communication and Computer Networks", freq: 86 },
      { name: "Computer Security and Ethics", freq: 80 },
      { name: "Web Development (HTML)", freq: 84 },
      { name: "Introduction to Database System", freq: 78 },
    ],
  },
};

const GRADE_10 = {
  "Mathematics": {
    // STBB Class 10 units (book numbers continue from Class 9: 17-30)
    chapters: [
      { name: "Sets and Functions", freq: 88 },
      { name: "Variations", freq: 90 },
      { name: "Matrices and Determinants", freq: 93 },
      { name: "Theory of Quadratic Equations", freq: 95 },
      { name: "Partial Fractions", freq: 91 },
      { name: "Basic Statistics", freq: 89 },
      { name: "Pythagoras' Theorem", freq: 84 },
      { name: "Ratio and Proportion", freq: 82 },
      { name: "Chords of a Circle", freq: 78 },
      { name: "Tangents of a Circle", freq: 76 },
      { name: "Chords and Arcs", freq: 72 },
      { name: "Angle in a Segment of a Circle", freq: 70 },
      { name: "Practical Geometry - Circles", freq: 66 },
      { name: "Introduction to Trigonometry", freq: 86 },
    ],
  },
  "Physics": {
    // STBB Class 10 units 10-20
    chapters: [
      { name: "General Wave Properties", freq: 90 },
      { name: "Sound", freq: 84 },
      { name: "Electromagnetic Spectrum", freq: 76 },
      { name: "Geometrical Optics", freq: 92 },
      { name: "Electrostatics", freq: 88 },
      { name: "Current Electricity", freq: 94 },
      { name: "Electromagnetism", freq: 91 },
      { name: "Introductory Electronics", freq: 82 },
      { name: "Information and Communication Technology (ICT)", freq: 62 },
      { name: "Atomic Structure", freq: 78 },
      { name: "Nuclear Structure", freq: 74 },
    ],
  },
  "Chemistry": {
    // STBB Class 10 chapters 9-16
    chapters: [
      { name: "Chemical Equilibrium", freq: 88 },
      { name: "Acids, Bases and Salts", freq: 92 },
      { name: "Organic Chemistry", freq: 94 },
      { name: "Biochemistry", freq: 84 },
      { name: "Environmental Chemistry I (The Atmosphere)", freq: 80 },
      { name: "Environmental Chemistry II (Water)", freq: 76 },
      { name: "Analytical Chemistry", freq: 64 },
      { name: "Chemical Industries", freq: 60 },
    ],
  },
  "Biology": {
    // STBB Class 10 chapters 10-18
    chapters: [
      { name: "Gaseous Exchange", freq: 86 },
      { name: "Homeostasis", freq: 92 },
      { name: "Coordination and Control", freq: 90 },
      { name: "Support and Movement", freq: 80 },
      { name: "Reproduction", freq: 88 },
      { name: "Inheritance", freq: 94 },
      { name: "Man and His Environment", freq: 82 },
      { name: "Biotechnology", freq: 78 },
      { name: "Pharmacology", freq: 72 },
    ],
  },
  "English": {
    // "Secondary Stage English Book 2" — 8 book units + language/writing sections
    chapters: [
      { name: "Contributions of Notable Leaders", freq: 64 },
      { name: "Labour and People's Rights", freq: 64 },
      { name: "Practicing Positive Work Ethics", freq: 64 },
      { name: "Media for Information and Reflection", freq: 66 },
      { name: "Respecting Self and Others", freq: 64 },
      { name: "Character Building", freq: 64 },
      { name: "Praising Nature", freq: 62 },
      { name: "Civic Sense and Civic Activities", freq: 66 },
      { name: "Language Work, Grammar & Writing", freq: 95 },
    ],
  },
  "Sindhi": {
    // Asan Sindhi (STBB) Class 10 — 26 lessons. Lesson list from the Oct 2026
    // Sindh guide (medium confidence); no Sindhi MCQs in the pool yet, so all
    // freq values are neutral until a past-paper bake.
    chapters: [
      { name: "Hajjat-ul-Wida waro Khutbo", freq: 70 },
      { name: "Hazrat Salman Farsi (RA)", freq: 70 },
      { name: "Hazrat Imam Jafar Sadiq (AS)", freq: 70 },
      { name: "Quaid-e-Azam jaa Irshad", freq: 70 },
      { name: "Ittehad, Tanzeem ain Yaqeen Muhkam", freq: 70 },
      { name: "Maulana Deen Muhammad Wafai", freq: 70 },
      { name: "Mai Khairi", freq: 70 },
      { name: "Hunar Daulat Aahe", freq: 70 },
      { name: "Khat", freq: 70 },
      { name: "Bain-ul-Aqwami Adalat", freq: 70 },
      { name: "Ajrak", freq: 70 },
      { name: "Meeran jo Darbar", freq: 70 },
      { name: "Kinjhar Dhandh", freq: 70 },
      { name: "Sindhi Adab ji Mukhtasar Tareekh", freq: 70 },
      { name: "Radh Pachaa", freq: 70 },
      { name: "Ba ta Baarah", freq: 70 },
      { name: "Nasarpur", freq: 70 },
      { name: "Jehro Raj Tehro Bhaag", freq: 70 },
      { name: "Aahiyoon Alif Aasri (Wai)", freq: 70 },
      { name: "Nekee", freq: 70 },
      { name: "Dua", freq: 70 },
      { name: "Sachal Sarmast jaa Bait", freq: 70 },
      { name: "Dio", freq: 70 },
      { name: "Banayoon Sukh jo Ko Sansar", freq: 70 },
      { name: "Pyara Watan", freq: 70 },
      { name: "Haari", freq: 70 },
    ],
  },
  "Pakistan Studies": {
    // STBB Class 10 — 13 chapters
    chapters: [
      { name: "Ideological Basis of Pakistan", freq: 90 },
      { name: "Making of Pakistan", freq: 92 },
      { name: "Constitutional Development in Islamic Republic of Pakistan", freq: 88 },
      { name: "Land and Climate of Pakistan", freq: 80 },
      { name: "Resources of Pakistan", freq: 84 },
      { name: "Industrial Development in Pakistan", freq: 82 },
      { name: "The Population of Pakistan", freq: 74 },
      { name: "Culture of Pakistan", freq: 78 },
      { name: "Education in Pakistan", freq: 72 },
      { name: "Pakistan - A Welfare State", freq: 68 },
      { name: "The Civic Life in Pakistan", freq: 76 },
      { name: "Protection of Human Rights", freq: 70 },
      { name: "Protection of Citizen's Rights and the Role of Institutions", freq: 66 },
    ],
  },
  "Computer Science": {
    // STBB Class 10 — 7 units (C++ + digital logic + Scratch)
    chapters: [
      { name: "Problem Solving and Algorithm Designing", freq: 88 },
      { name: "Basics of Programming in C++", freq: 94 },
      { name: "Input/Output Handling in C++", freq: 84 },
      { name: "Control Structure", freq: 90 },
      { name: "Functions", freq: 86 },
      { name: "Digital Logic and Design", freq: 78 },
      { name: "Introduction to Scratch", freq: 60 },
    ],
  },
};

// Grades 9-10 all students take the same subjects (Science Group)
// Class 9 (STBB): English (Part I), Urdu, Islamiyat + science core.
// Pakistan Studies is Class 10 only in Sindh.
const getGrade9Subjects = () => [
  "Mathematics", "Physics", "Chemistry", "Biology",
  "English", "Urdu", "Islamiyat", "Computer Science",
];

// Class 10 (STBB): English (Part II), Sindhi, Pakistan Studies + science core.
// No Urdu and no Islamiyat — both are Class-9-only subjects in Sindh.
const getGrade10Subjects = () => [
  "Mathematics", "Physics", "Chemistry", "Biology",
  "English", "Sindhi", "Pakistan Studies", "Computer Science",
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
  if (g === 9) return GRADE_9[subject]?.chapters || [];
  if (g === 10) return GRADE_10[subject]?.chapters || [];
  return GRADES_11_12[subject]?.chapters || [];
}
