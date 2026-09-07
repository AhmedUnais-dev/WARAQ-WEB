#!/usr/bin/env node
/**
 * generate-mcq-pool.js — One-time batch script to generate 1000+ MCQ questions
 * 
 * Usage:
 *   1. Add your GEMINI_KEY to .env (or set GEMINI_KEY env var)
 *   2. Run: node scripts/generate-mcq-pool.js
 *   3. Output: data/mcq-pool.json (loaded by MCQPractice at runtime)
 * 
 * Features:
 *   - Curriculum-aware: generates questions for actual Sindh Board chapters
 *   - Resume-safe: skips combos that already have questions in the output file
 *   - Rate-limited: respects Gemini API limits (2 req/sec)
 *   - Auto-saves after each batch (no data loss on crash)
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

// ── Load env vars ─────────────────────────────────────────────────────────────
const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(__dirname, "..");

function loadEnv() {
  try {
    const envPath = join(projectRoot, ".env");
    const content = readFileSync(envPath, "utf-8");
    const vars = {};
    content.split("\n").forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) return;
      const [key, ...valueParts] = trimmed.split("=");
      vars[key.trim()] = valueParts.join("=").trim();
    });
    return vars;
  } catch {
    return {};
  }
}

const env = { ...loadEnv(), ...process.env };
const GEMINI_KEY = env.VITE_GEMINI_KEY || env.GEMINI_KEY;

if (!GEMINI_KEY || GEMINI_KEY === "YOUR_GEMINI_API_KEY_HERE") {
  console.error("❌ No Gemini API key found.");
  console.error("   Add VITE_GEMINI_KEY=your_key to .env or set GEMINI_KEY env var.");
  process.exit(1);
}

// ── Curriculum data (same as src/curriculum.js) ───────────────────────────────

const GRADES_9_10 = {
  "Mathematics": [
    "Algebraic Expressions & Algebraic Formulae", "Factorisation",
    "Matrices & Determinants", "Linear Equations & Inequalities",
    "Quadratic Equations", "Basic Statistics", "Ratio, Proportion & Variations",
    "Trigonometry", "Parallel Lines & Triangles", "Areas & Volumes",
  ],
  "Physics": [
    "Kinematics", "Dynamics (Force & Motion)", "Turning Effects of Forces",
    "Gravitation", "Work, Energy & Power", "Simple Machines", "Sound",
    "Light (Reflection & Refraction)", "Current Electricity", "Electro-Magnetism",
  ],
  "Chemistry": [
    "Basic Concepts", "Atoms & Molecules", "Periodic Table & Periodicity",
    "Chemical Bonding", "Physical States of Matter", "Solutions",
    "Chemical Reactions", "Acids, Bases & Salts", "Organic Chemistry",
    "Chemical Industries in Pakistan",
  ],
  "Biology": [
    "Introduction to Biology", "Cells & Tissues", "Cell Cycle & Cell Division",
    "Enzymes", "Kingdom Plantae", "Kingdom Animalia", "Bioenergetics",
    "Nutrition", "Transport in Plants & Animals", "Reproduction",
  ],
  "English": [
    "Reading Comprehension", "Vocabulary & Word Formation",
    "Grammar (Tenses, Parts of Speech)", "Translation (Urdu to English)",
    "Essay / Paragraph Writing", "Letter / Application Writing",
    "Comprehension & Close Test", "Idioms & Phrases",
  ],
  "Urdu": [
    "Prose (Passage-based Questions)", "Poetry (Nazmein aur Ghazlein)",
    "Comprehension (Mafaheem)", "Letter / Application Writing",
    "Essay Writing", "Translation (English to Urdu)",
    "Grammar (I'rab)", "Vocabulary (Lughat)",
  ],
  "Islamiyat": [
    "Quran (Selected Ayat)", "Hadith (Selected Ahadith)",
    "Iman-e-Mufassal & Mujmal", "Seerat-un-Nabi",
    "Umoomat-e-Islamia", "Akhlaq-o-Adab", "Islamic History",
  ],
  "Pakistan Studies": [
    "Ideology of Pakistan", "Geography of Pakistan",
    "History of Pakistan (1947 - Present)", "Economy of Pakistan",
    "Society & Culture of Pakistan", "Foreign Policy of Pakistan",
  ],
  "Computer Science": [
    "Introduction to Computer Systems", "Binary System & Data Representation",
    "Computer Networks & Internet", "Data & Databases",
    "Algorithms & Flowcharts", "Programming Fundamentals",
  ],
};

const GRADES_11_12 = {
  "Mathematics": [
    "Complex Numbers", "Matrices & Determinants", "Vectors",
    "Sequences & Series", "Analytic Geometry",
    "Calculus - Limits & Continuity", "Differentiation", "Integration",
  ],
  "Physics": [
    "Vectors & Scalars", "Motion & Force", "Work, Energy & Power",
    "Circular Motion", "Waves & Sound", "Physical Optics",
    "Electrostatics", "Current Electricity", "Electromagnetism", "Nuclear Physics",
  ],
  "Chemistry": [
    "Atomic Structure", "Chemical Bonding", "States of Matter",
    "Thermochemistry", "Chemical Equilibrium", "Acids, Bases & pH",
    "Organic Chemistry - Hydrocarbons", "Reaction Kinetics",
  ],
  "Biology": [
    "Homeostasis", "Nervous Coordination", "Chemical Coordination",
    "Reproduction", "Inheritance", "Man & His Environment",
    "Evolution", "Biotechnology",
  ],
  "Computer Science": [
    "Introduction to Programming (C++)", "Data Types & Operators",
    "Control Structures (If/Switch/Loops)", "Functions",
    "Arrays & Strings", "Pointers",
    "Object-Oriented Programming", "Data Structures",
  ],
  "Statistics": [
    "Descriptive Statistics", "Measures of Central Tendency",
    "Measures of Dispersion", "Correlation & Regression",
    "Probability", "Random Variables",
    "Binomial & Normal Distribution", "Sampling & Estimation",
  ],
  "Accounting": [
    "Introduction to Accounting", "Accounting Principles & Concepts",
    "Double-Entry Bookkeeping", "Financial Statements",
    "Adjustments & Corrections", "Bank Reconciliation",
  ],
  "Economics": [
    "Introduction to Economics", "Demand & Supply", "National Income",
    "Money & Banking", "Inflation & Deflation",
    "International Trade", "Development Economics",
  ],
  "Business Mathematics": [
    "Percentages & Ratios", "Simple & Compound Interest", "Annuities",
    "Markup & Discount", "Partnership Accounts", "Financial Mathematics",
  ],
  "Commercial Geography": [
    "Introduction to Commercial Geography", "Resources & Production",
    "Trade Routes & Transportation", "Industries of Pakistan",
    "World Trade & Commerce", "Economic Regions of Pakistan",
  ],
  "Banking & Business Statistics": [
    "Introduction to Banking", "Types of Banks & Functions",
    "Credit Creation", "Business Statistics - Mean, Median, Mode",
    "Index Numbers", "Time Series Analysis",
  ],
  // ── Compulsory subjects (same chapters in 9/10 and 11/12) ─────────────
  "English": [
    "Reading Comprehension", "Grammar (Tenses, Parts of Speech)",
    "Essay / Paragraph Writing", "Translation (Urdu to English)",
    "Comprehension & Close Test", "Idioms & Phrases",
    "Vocabulary & Word Formation", "Letter / Application Writing",
  ],
  "Urdu": [
    "Prose (Passage-based Questions)", "Poetry (Nazmein aur Ghazlein)",
    "Comprehension (Mafaheem)", "Essay Writing",
    "Grammar (I'rab)", "Letter / Application Writing",
    "Vocabulary (Lughat)", "Translation (English to Urdu)",
  ],
  "Islamiyat": [
    "Quran (Selected Ayat)", "Hadith (Selected Ahadith)",
    "Iman-e-Mufassal & Mujmal", "Seerat-un-Nabi",
    "Umoomat-e-Islamia", "Akhlaq-o-Adab", "Islamic History",
  ],
  "Pakistan Studies": [
    "Ideology of Pakistan", "Geography of Pakistan",
    "History of Pakistan (1947 - Present)", "Economy of Pakistan",
    "Society & Culture of Pakistan", "Foreign Policy of Pakistan",
  ],
};

const GRADE_9_SUBJECTS = [
  "Mathematics", "Physics", "Chemistry", "Biology",
  "English", "Urdu", "Islamiyat", "Computer Science",
];
const GRADE_10_SUBJECTS = [
  "Mathematics", "Physics", "Chemistry", "Biology",
  "English", "Urdu", "Pakistan Studies", "Computer Science",
];
const GRADE_11_12_STREAMS = {
  // Mirrors src/curriculum.js STREAMS_11_12 (kept in sync; PK Studies reserved for grade 12 only)
  "Pre-Engineering": ["Mathematics", "Physics", "Chemistry", "English", "Urdu", "Islamiyat"],
  "Pre-Medical": ["Biology", "Physics", "Chemistry", "English", "Urdu", "Islamiyat"],
  // CS stream: Physics OR Statistics elective (both — generated upfront)
  "Computer Science": ["Computer Science", "Mathematics", "Physics", "Statistics", "English", "Urdu", "Islamiyat"],
  "Commerce": ["Accounting", "Business Mathematics", "Commercial Geography", "Banking & Business Statistics", "English", "Urdu", "Islamiyat"],
};

function getChapters(subject, grade) {
  const g = parseInt(grade);
  if (g > 10) {
    // 11/12 set; fall back to the shared 9/10 chapter set for compulsory
    // subjects (English, Urdu, Islamiyat, Pakistan Studies) which repeat as-is.
    return GRADES_11_12[subject] || GRADES_9_10[subject] || [];
  }
  return GRADES_9_10[subject] || [];
}

function getAllCombos() {
  const combos = [];
  // Grade 9
  for (const subject of GRADE_9_SUBJECTS) {
    for (const chapter of getChapters(subject, 9)) {
      combos.push({ grade: "9", subject, chapter });
    }
  }
  // Grade 10
  for (const subject of GRADE_10_SUBJECTS) {
    for (const chapter of getChapters(subject, 10)) {
      combos.push({ grade: "10", subject, chapter });
    }
  }
  // Grades 11-12 per stream
  for (const [stream, subjects] of Object.entries(GRADE_11_12_STREAMS)) {
    for (const grade of ["11", "12"]) {
      // Grade 12 takes Pakistan Studies instead of Islamiyat (compulsory)
      const resolved = subjects.map((s) => (s === "Islamiyat" && grade === "12" ? "Pakistan Studies" : s));
      for (const subject of resolved) {
        for (const chapter of getChapters(subject, grade)) {
          combos.push({ grade, subject, chapter, stream });
        }
      }
    }
  }
  return combos;
}

// ── Gemini API ────────────────────────────────────────────────────────────────

async function generateQuestion(subject, chapter, grade) {
  const prompt = `Generate exactly 1 multiple choice question for a Class ${grade} Sindh Board (BSEK/BIEK) student.
Subject: ${subject}
Topic: ${chapter}

Requirements:
- The question must be exam-relevant for Sindh Board students
- Use concepts and examples familiar to Pakistani students
- Difficulty should be medium (exam-level)
- All 4 options must be plausible but only 1 correct

Return ONLY valid JSON (no markdown, no code fences):
{"question":"...","options":["A)...","B)...","C)...","D)..."],"correct":0,"explanation":"..."}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      signal: AbortSignal.timeout(15000),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Gemini API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Empty response from Gemini");

  // Parse JSON (strip markdown fences if present)
  const cleaned = text.replace(/```json\n?/g, "").replace(/```/g, "").trim();
  const parsed = JSON.parse(cleaned);

  if (!parsed.question || !Array.isArray(parsed.options) || parsed.options.length !== 4) {
    throw new Error("Invalid question format from Gemini");
  }

  return {
    question: parsed.question,
    options: parsed.options,
    correct: parsed.correct,
    explanation: parsed.explanation || "",
    subject,
    chapter,
    grade,
  };
}

// ── Rate limiter ──────────────────────────────────────────────────────────────

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ── Main ──────────────────────────────────────────────────────────────────────

const OUTPUT_DIR = join(projectRoot, "data");
const OUTPUT_FILE = join(OUTPUT_DIR, "mcq-pool.json");

// Load existing pool (for resume)
let pool = [];
if (existsSync(OUTPUT_FILE)) {
  try {
    pool = JSON.parse(readFileSync(OUTPUT_FILE, "utf-8"));
    console.log(`📋 Loaded ${pool.length} existing questions from pool`);
  } catch {
    pool = [];
  }
}

// Build set of already-generated combos
const generated = new Set();
pool.forEach((q) => generated.add(`${q.grade}|${q.subject}|${q.chapter}`));

const allCombos = getAllCombos();
const QUESTIONS_PER_COMBO = 3; // ~3 questions per chapter = good variety
const totalTarget = allCombos.length * QUESTIONS_PER_COMBO;

console.log(`\n🎓 WARAQ MCQ Pool Generator`);
console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━`);
console.log(`Total grade×subject×chapter combos: ${allCombos.length}`);
console.log(`Target: ${QUESTIONS_PER_COMBO} questions each = ~${totalTarget} total`);
console.log(`Already generated: ${generated.size} combos (${pool.length} questions)`);
console.log(`Remaining: ${allCombos.length - generated.size} combos\n`);

let generated_count = 0;
let failed_count = 0;

for (let i = 0; i < allCombos.length; i++) {
  const combo = allCombos[i];
  const key = `${combo.grade}|${combo.subject}|${combo.chapter}`;

  if (generated.has(key)) continue;

  const progress = `[${i + 1}/${allCombos.length}]`;
  const label = `Grade ${combo.grade} ${combo.subject} — ${combo.chapter}`;
  process.stdout.write(`${progress} ${label}... `);

  let successCount = 0;

  for (let q = 0; q < QUESTIONS_PER_COMBO; q++) {
    try {
      const question = await generateQuestion(
        combo.subject,
        combo.chapter,
        combo.grade
      );
      // Avoid exact duplicates
      if (!pool.some((p) => p.question === question.question)) {
        pool.push({ ...question, generatedAt: Date.now() });
        successCount++;
        generated_count++;
      }
      // Rate limit: 2 requests per second max
      await sleep(550);
    } catch (err) {
      failed_count++;
      console.log(`⚠️ Failed (${err.message})`);
      // If rate limited, wait longer
      if (err.message.includes("429") || err.message.includes("RESOURCE_EXHAUSTED")) {
        console.log("   Rate limited — waiting 30s...");
        await sleep(30000);
      } else {
        await sleep(2000);
      }
    }
  }

  // Resume marker: only skip a combo on re-runs if it actually produced questions
  if (successCount > 0) generated.add(key);
  console.log(`✓ ${successCount}/${QUESTIONS_PER_COMBO} generated`);

  // Auto-save every 10 combos
  if ((i + 1) % 10 === 0 || i === allCombos.length - 1) {
    writeFileSync(OUTPUT_FILE, JSON.stringify(pool, null, 2));
    console.log(`   💾 Saved ${pool.length} questions to pool\n`);
  }
}

// Final save
writeFileSync(OUTPUT_FILE, JSON.stringify(pool, null, 2));

console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━`);
console.log(`✅ Done!`);
console.log(`   New questions generated: ${generated_count}`);
console.log(`   Failed: ${failed_count}`);
console.log(`   Total pool size: ${pool.length}`);
console.log(`   Saved to: ${OUTPUT_FILE}`);
console.log(`\n💡 To load this pool into the app, copy data/mcq-pool.json`);
console.log(`   or import it in MCQPractice.jsx.\n`);
