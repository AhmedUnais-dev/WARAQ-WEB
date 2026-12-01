// Exam Coach agent logic — pure functions, no I/O and no keys, so `npm test`
// can cover it. api/coach.js does the auth, the rate limit and the Gemini
// round trip; everything here is the part that decides what a paper contains.
//
// Two agents (INTEGRATE_FOR_AI.md, BUILD 1):
//   1. Writer  — builds the paper from the student's plan, via function calling.
//   2. Checker — re-solves every question WITHOUT seeing the writer's answers.
//      Anything that comes back different, unclear or off-chapter is dropped
//      and counted in meta.rejected.

export const MAX_STUDY = 16; // chapters in one paper (keeps the call inside the function budget)
export const SHORT_MARKS = 2;

const str = (v) => (typeof v === "string" ? v.trim() : "");
const normKey = (s) => str(s).toLowerCase().replace(/\s+/g, " ");

// ── Syllabus ────────────────────────────────────────────────────────────────

/** The ready-made syllabus entry for this class + subject, or null. */
export function readyEntry(syllabus, grade, subject) {
  const wantClass = Number(grade);
  const wantSubject = normKey(subject);
  return (
    (Array.isArray(syllabus) ? syllabus : []).find(
      (e) => Number(e?.class) === wantClass && normKey(e?.subject) === wantSubject && e?.quality === "ready"
    ) || null
  );
}

/**
 * Keep only chapters that exist in a `quality: "ready"` syllabus entry for
 * this class. Returns [] for anything that is partial/missing or unknown —
 * never invents a chapter, never borrows a different grade's.
 */
export function pickChapters(syllabus, grade, studyList) {
  const out = [];
  const seen = new Set();
  for (const item of Array.isArray(studyList) ? studyList : []) {
    const subject = str(item?.subject);
    const title = str(item?.title);
    if (!subject || !title) continue;
    const entry = readyEntry(syllabus, grade, subject);
    if (!entry) continue;
    const chapter = (entry.chapters || []).find((c) => normKey(c?.title) === normKey(title));
    if (!chapter) continue;
    const key = `${normKey(subject)}|${normKey(title)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    // weightsOk is false for most entries — the planner already passes null.
    const weight = Number.isFinite(item?.weight) ? item.weight : null;
    out.push({
      subject: str(entry.subject),
      title: str(chapter.title),
      weight,
      topics: Array.isArray(chapter.topics) ? chapter.topics.map(str).filter(Boolean).slice(0, 12) : [],
      marks: Number.isFinite(chapter.marksWeight) ? chapter.marksWeight : null,
      pattern: entry.paperPattern || null,
    });
    if (out.length >= MAX_STUDY) break;
  }
  return out;
}

// ── Agent 1: the Writer ─────────────────────────────────────────────────────

export const SHEET_TOOL = {
  name: "submit_sheet",
  description: "Return the finished practice paper for the student.",
  parameters: {
    type: "object",
    properties: {
      shorts: {
        type: "array",
        description: "Short answer questions, 2 marks each.",
        items: {
          type: "object",
          properties: {
            subject: { type: "string" },
            chapter: { type: "string" },
            q: { type: "string" },
            a: { type: "string" },
          },
          required: ["subject", "chapter", "q", "a"],
        },
      },
      longs: {
        type: "array",
        description: "Long (essay/calculation) questions split into parts.",
        items: {
          type: "object",
          properties: {
            subject: { type: "string" },
            chapter: { type: "string" },
            parts: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  q: { type: "string" },
                  a: { type: "string" },
                  m: { type: "integer", description: "Marks for this part." },
                },
                required: ["q", "a", "m"],
              },
            },
          },
          required: ["subject", "chapter", "parts"],
        },
      },
    },
    required: ["shorts", "longs"],
  },
};

function describeChapter(c) {
  const topics = c.topics.length ? ` — topics: ${c.topics.join(", ")}` : "";
  const marks = c.marks === null ? "" : ` (about ${c.marks}% of the paper)`;
  return `- ${c.subject} · ${c.title}${topics}${marks}`;
}

export function buildWriterPrompt({ grade, board, chapters }) {
  const bySubject = [];
  for (const c of chapters) {
    const last = bySubject[bySubject.length - 1];
    if (last && last.subject === c.subject) last.pattern = last.pattern || c.pattern;
    else bySubject.push({ subject: c.subject, pattern: c.pattern });
  }
  const patternLines = bySubject
    .filter((s) => s.pattern)
    .map((s) => `${s.subject}: aim for ${s.pattern.short?.count || ''} short questions of ${s.pattern.short?.marks || 2} marks and ${s.pattern.long?.count || ''} long questions of ${s.pattern.long?.marks || 6} marks.`);

  return `You write exam practice papers for Sindh Board (${board}) students in Class ${grade}.

Cover EXACTLY these chapters and nothing else:
${chapters.map(describeChapter).join('\n')}
${patternLines.length ? `\nPaper pattern to aim for:\n${patternLines.join('\n')}` : ''}
Rules:
- Only write questions that come from the topics of the chapter named on the line. Never invent a chapter or a topic.
- One short answer question (2 marks) per chapter.
- One long question per subject, split into 3 parts of 2-3 marks each, drawn from the highest-mark chapter of that subject.
- Paper style: Sindh Board wording — define, state, determine, derive, explain with a labelled reason. Numeric parts must show the working in the answer.
- Answers must be correct, exam-ready and short (max 40 words). No placeholders, no "answer varies".
- English only.

Call submit_sheet once with the whole paper. Do not reply in prose.`;
}

// ── Agent 2: the Checker ───────────────────────────────────────────────────

export const CHECKER_TOOL = {
  name: "submit_answers",
  description: "Return your own answers to the questions you were asked to re-solve.",
  parameters: {
    type: "object",
    properties: {
      answers: {
        type: "array",
        items: {
          type: "object",
          properties: {
            id: { type: "string" },
            answer: { type: "string", description: "Your own answer, final result only, max 12 words." },
            clear: { type: "boolean", description: "false if the question is ambiguous or unanswerable." },
            inChapter: { type: "boolean", description: "false if the question goes outside the named chapter." },
          },
          required: ["id", "answer", "clear", "inChapter"],
        },
      },
    },
    required: ["answers"],
  },
};

/** Flat, id-tagged list of everything the writer produced. */
export function flattenForChecker(sheet) {
  const rows = [];
  (sheet?.shorts || []).forEach((s, i) => {
    const q = str(s?.q);
    if (q) rows.push({ id: `s${i}`, subject: str(s?.subject), chapter: str(s?.chapter), kind: "short", q });
  });
  (sheet?.longs || []).forEach((l, i) => {
    (Array.isArray(l?.parts) ? l.parts : []).forEach((p, j) => {
      const q = str(p?.q);
      if (q) rows.push({ id: `l${i}p${j}`, subject: str(l?.subject), chapter: str(l?.chapter), kind: "long", q });
    });
  });
  return rows;
}

export function buildCheckerPrompt({ grade, board, rows }) {
  const lines = rows.map((r) => `${r.id} | ${r.subject} · ${r.chapter} | ${r.q}`);
  return `You are the checker agent for a Sindh Board (${board}) Class ${grade} practice paper.

Re-solve each question below yourself. You are NOT given anyone else's answers — trust only your own work.

${lines.join("\n")}

For every id:
- give your own answer as the final result only, maximum 12 words (for a multi-part question give each part's final result separated by ";").
- clear = false when the question is ambiguous, incomplete or has no answerable form.
- inChapter = false when the question tests something outside the chapter named on its line.

Call submit_answers once with every id. Never skip an id. Do not reply in prose.`;
}

// ── Verdict matching ────────────────────────────────────────────────────────

const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9\s./=-]/g, " ").replace(/\s+/g, " ").trim();
const wordSet = (s) => new Set(norm(s).split(" ").filter((w) => w.length > 1));
const numbers = (s) => (String(s ?? "").match(/-?\d+(?:\.\d+)?/g) || []).map(Number);

/** Do two free-text answers say the same thing? Deliberately tolerant of
 *  wording: only a genuinely different result counts as a mismatch. */
export function answersMatch(a, b) {
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  // containment — "5 m/s" vs "the speed is 5 m/s"
  if (Math.min(x.length, y.length) >= 5 && (x.includes(y) || y.includes(x))) return true;
  // the final number must agree when both answers give one — "3", "x = 3"
  const nx = numbers(a);
  const ny = numbers(b);
  if (nx.length && ny.length && nx[nx.length - 1] !== ny[ny.length - 1]) return false;
  if (nx.length && ny.length) return true;
  const A = wordSet(a);
  const B = wordSet(b);
  if (A.size === 0 || B.size === 0) return false;
  let shared = 0;
  for (const w of A) if (B.has(w)) shared++;
  return shared / (A.size + B.size - shared) >= 0.5;
}

function verdictOk(writerAnswer, v) {
  if (!v || typeof v !== "object") return false;
  if (v.clear === false || v.inChapter === false) return false;
  return answersMatch(writerAnswer, v.answer);
}

/**
 * Apply the checker's verdicts to the writer's sheet.
 * Returns { sheet, rejected, complete }.
 *  - complete=false → the checker came back with too little to judge, so the
 *    writer's sheet is returned untouched (rejected 0): a broken second call
 *    must not throw away a good paper.
 *  - otherwise every dropped item is counted in meta.rejected.
 */
export function applyChecker(sheet, verdictList) {
  const rows = flattenForChecker(sheet);
  const known = new Set(rows.map((r) => r.id));
  const byId = new Map();
  for (const v of Array.isArray(verdictList) ? verdictList : []) {
    const id = str(v?.id);
    if (id && known.has(id) && !byId.has(id)) byId.set(id, v);
  }
  // Fewer than half of the ids came back = the checker itself failed.
  if (rows.length === 0 || byId.size < Math.ceil(rows.length / 2)) {
    return { sheet, rejected: 0, complete: false };
  }

  let rejected = 0;
  const shorts = (sheet?.shorts || []).filter((s, i) => {
    const ok = verdictOk(s?.a, byId.get(`s${i}`));
    if (!ok) rejected++;
    return ok;
  });
  const longs = (sheet?.longs || [])
    .map((l, i) => {
      const parts = (Array.isArray(l?.parts) ? l.parts : []).filter((p, j) => {
        const ok = verdictOk(p?.a, byId.get(`l${i}p${j}`));
        if (!ok) rejected++;
        return ok;
      });
      return { ...l, parts };
    })
    .filter((l) => l.parts.length > 0);

  return {
    sheet: { ...sheet, shorts, longs, meta: { ...(sheet?.meta || {}), rejected } },
    rejected,
    complete: true,
  };
}
