#!/usr/bin/env node
/**
 * add-difficulty-tags.cjs — Ensures every MCQ in pool files has grades + difficulty tags
 *
 * Usage:
 *   node scripts/add-difficulty-tags.cjs
 *
 * What it does:
 *   1. Reads each mcqPool*.js file in src/
 *   2. Finds questions missing `difficulty` or `grades`
 *   3. Auto-assigns difficulty based on question/explanation text analysis
 *   4. Auto-assigns grades based on which file the question lives in
 *   5. Writes updated files back
 *
 * Safe to run multiple times — only touches untagged questions.
 */

const fs = require("fs");
const path = require("path");

const SRC = path.join(__dirname, "..", "src");

// ── File → Grade mapping ─────────────────────────────────────────────────────
const FILE_GRADES = {
  "mcqPoolGrade10.js": [10],
  "mcqPoolGrade11.js": [11],
  "mcqPoolGrade12.js": [12],
  "mcqPoolUrdu9.js": [9],
  // mcqPoolGrade12Extra.js is deleted — skip if it reappears
};

// For mcqPool.js inline questions, we map subject → grade
const SUBJECT_GRADES_INLINE = {
  "Physics": [9],
  "Chemistry": [9],
  "Biology": [9],
  "Mathematics": [9],
  "English": [9],
  "Urdu": [9],
  "Islamiyat": [9],
  "Computer Science": [9],
  "Pakistan Studies": [10, 12],
  "Economics": [11, 12],
  "Statistics": [11, 12],
  "Accounting": [11, 12],
  "Business Mathematics": [11, 12],
  "Commercial Geography": [11, 12],
  "Banking & Business Statistics": [11, 12],
};

// ── Difficulty auto-detection ─────────────────────────────────────────────────
function detectDifficulty(q) {
  const text = (q.question + " " + (q.explanation || "")).toLowerCase();

  // ── Hard signals ──
  const hardPatterns = [
    /calculate/i, /derive/i, /proof/i, /which.*not.*correct/i,
    /what.*happen.*when/i, /rank/i, /compare.*and/i, /why does/i,
    /which law/i, /proportionality/i, /if the.*then/i,
    /formula.*for/i, /find the value of/i, /determine.*the.*value/i,
    /simplify.*the.*expression/i, /factorize/i, /expand/i,
    /which.*combination/i, /which.*criterion/i,
    /what happens to.*if/i, /what is the.*of.*if/i,
  ];

  // ── Easy signals ──
  const easyPatterns = [
    /what is the si unit/i, /stands for/i, /which of the following is an/i,
    /who is the/i, /what are the/i, /number of/i, /capital.*of/i,
    /full form/i, /what does.*mean/i, /is a type of/i,
    /which component/i, /the .* is called/i, /definition of/i,
    /which of the following is the/i, /what is the value of/i,
  ];

  for (const p of hardPatterns) if (p.test(text)) return "Hard";
  for (const p of easyPatterns) if (p.test(text)) return "Easy";
  return "Medium";
}

// ── Process a single file ────────────────────────────────────────────────────
function processFile(filePath, defaultGrades) {
  const content = fs.readFileSync(filePath, "utf8");
  const fileName = path.basename(filePath);
  let tagged = 0;

  const lines = content.split("\n");
  const newLines = [];

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];

    // Only process lines that start a question object
    if (!line.trim().startsWith("{ subject:") && !line.trim().startsWith("{question:")) {
      newLines.push(line);
      continue;
    }

    const hasGrades = /grades:\s*\[/.test(line);
    const hasDifficulty = /difficulty:\s*["']/.test(line);

    // Skip if both tags already present
    if (hasGrades && hasDifficulty) {
      newLines.push(line);
      continue;
    }

    // Extract subject for inline questions
    const subjectMatch = line.match(/subject:\s*["']([^"']+)["']/);
    const subject = subjectMatch ? subjectMatch[1] : null;

    // Determine grades
    let grades = null;
    if (hasGrades) {
      const gMatch = line.match(/grades:\s*\[([^\]]+)\]/);
      if (gMatch) grades = gMatch[1].trim();
    } else if (defaultGrades) {
      grades = defaultGrades.join(", ");
    } else if (subject && SUBJECT_GRADES_INLINE[subject]) {
      grades = SUBJECT_GRADES_INLINE[subject].join(", ");
    }

    // Determine difficulty
    let difficulty = null;
    if (hasDifficulty) {
      const dMatch = line.match(/difficulty:\s*["']([^"']+)["']/);
      if (dMatch) difficulty = dMatch[1];
    } else {
      // Extract question + explanation for analysis
      const qMatch = line.match(/question:\s*["'](.+?)["']/);
      const eMatch = line.match(/explanation:\s*["'](.+?)["']/);
      if (qMatch) {
        difficulty = detectDifficulty({
          question: qMatch[1],
          explanation: eMatch ? eMatch[1] : "",
        });
      }
    }

    // Apply missing tags
    if (!hasGrades && grades) {
      line = line.replace(
        /subject:\s*["'][^"']+["']/,
        `subject: ${JSON.stringify(subject || "Unknown")}, grades: [${grades}]`
      );
    }
    if (!hasDifficulty && difficulty) {
      // Insert difficulty before closing }
      line = line.replace(/\}\s*$/, `, difficulty: "${difficulty}" }`);
    }

    tagged++;
    newLines.push(line);
  }

  fs.writeFileSync(filePath, newLines.join("\n"), "utf8");
  return tagged;
}

// ── Main ─────────────────────────────────────────────────────────────────────
console.log("🏷️  add-difficulty-tags.cjs — Auto-tagging pool questions\n");

const poolFiles = fs.readdirSync(SRC).filter((f) => f.startsWith("mcqPool") && f.endsWith(".js"));
let totalTagged = 0;

for (const file of poolFiles) {
  const filePath = path.join(SRC, file);
  const defaultGrades = FILE_GRADES[file] || null;
  const count = processFile(filePath, defaultGrades);
  if (count > 0) {
    console.log(`  ✅ ${file} — tagged ${count} questions`);
    totalTagged += count;
  } else {
    console.log(`  ⏭️  ${file} — all questions already tagged`);
  }
}

console.log(`\n📊 Done. ${totalTagged} questions processed across ${poolFiles.length} files.`);
