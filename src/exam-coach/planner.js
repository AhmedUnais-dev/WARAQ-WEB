/**
 * Study planner. Pure functions, no React and no I/O.
 *
 * Input subjects look like:
 *   { name, color, score?, chapters: [{ title, weight? }] }
 * `score` is the student's recent quiz average (0-100). `weight` is the share of
 * exam marks. Both are optional: without them the planner falls back to the
 * syllabus order and says so (see `plan.hasWeights` and `plan.hasScores`).
 */

export const DAY_START_MIN = 16 * 60; // timetable starts at 4:00 PM
export const STUDY_MIN = 40;
export const PRACTICE_MIN = 15;
export const BREAK_MIN = 10;
export const REVISE_MIN = 30;
export const MOCK_MIN = 60;
export const REVIEW_MIN = 45;
export const MAX_REVISE = 3;
export const MIN_BUDGET_MIN = MOCK_MIN + REVIEW_MIN + BREAK_MIN; // fits a bare final day
export const NEUTRAL_SCORE = 60;

const MAX_SLOT_PROBE = 24;
const DAY_MS = 24 * 60 * 60 * 1000;
const PKT_OFFSET_MS = 5 * 60 * 60 * 1000; // Pakistan Standard Time, no DST

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

export const chapterKey = (subject, title) => `${subject}::${title}`;

/** Flattens subjects into ranked chapter records. */
function flattenChapters(subjects) {
  const known = subjects.flatMap((s) => s.chapters.map((c) => c.weight)).filter((w) => isNum(w) && w > 0);
  const avgWeight = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 1;
  let order = 0;
  const pool = subjects.flatMap((s) =>
    s.chapters.map((c) => {
      const weightKnown = isNum(c.weight) && c.weight > 0;
      const weight = weightKnown ? c.weight : avgWeight;
      const scoreKnown = isNum(s.score);
      const score = scoreKnown ? clamp(s.score, 0, 100) : NEUTRAL_SCORE;
      return {
        key: chapterKey(s.name, c.title),
        subject: s.name,
        color: s.color,
        title: c.title,
        weight,
        weightKnown,
        score,
        scoreKnown,
        priority: weight * (1 + (100 - score) / 100),
        order: order++,
      };
    }),
  );
  return { pool, avgWeight, hasWeights: known.length > 0, hasScores: subjects.some((s) => isNum(s.score)) };
}

/** Weakest subject first; ties keep the order the student picked them in. */
function subjectRanking(subjects) {
  const scored = subjects.map((s, i) => ({ name: s.name, i, score: isNum(s.score) ? s.score : NEUTRAL_SCORE }));
  scored.sort((a, b) => a.score - b.score || a.i - b.i);
  return new Map(scored.map((s, rank) => [s.name, rank]));
}

const byPriority = (a, b) => b.priority - a.priority || a.order - b.order;
const bySubjectThenPriority = (rank) => (a, b) =>
  rank.get(a.subject) - rank.get(b.subject) || byPriority(a, b);

/** Study blocks for one day: learn, practice, and a break when another block still fits. */
function studyItems(budget, chapters) {
  const items = [];
  let rem = budget;
  for (let i = 0; i < chapters.length && rem >= STUDY_MIN; i++) {
    const ch = chapters[i];
    items.push({ type: 'Learn', len: STUDY_MIN, ch });
    rem -= STUDY_MIN;
    if (rem >= PRACTICE_MIN) {
      items.push({ type: 'Practice', len: PRACTICE_MIN, ch });
      rem -= PRACTICE_MIN;
    }
    if (rem >= STUDY_MIN + BREAK_MIN) {
      items.push({ type: 'Break', len: BREAK_MIN });
      rem -= BREAK_MIN;
    }
  }
  return items;
}

const slotsPerDay = (budget) =>
  studyItems(budget, new Array(MAX_SLOT_PROBE).fill(null)).filter((i) => i.type === 'Learn').length;

/** Revision blocks, with breaks between them. */
function reviseItems(chapters) {
  const items = [];
  chapters.forEach((ch, i) => {
    if (i > 0) items.push({ type: 'Break', len: BREAK_MIN });
    items.push({ type: 'Revise', len: REVISE_MIN, ch });
  });
  return items;
}

const mockItems = (hasRevision) => [
  ...(hasRevision ? [{ type: 'Break', len: BREAK_MIN }] : []),
  { type: 'Mock', len: MOCK_MIN },
  { type: 'Break', len: BREAK_MIN },
  { type: 'Review', len: REVIEW_MIN },
];

const itemTitle = (item) => {
  switch (item.type) {
    case 'Practice':
      return `10 questions · ${item.ch.title}`;
    case 'Break':
      return 'Break';
    case 'Mock':
      return 'Timed mock paper';
    case 'Review':
      return 'Review your mistakes';
    default:
      return item.ch.title;
  }
};

/** Places items back to back and groups them by subject. Breaks stay with the block before them. */
function layoutDay(n, kind, items) {
  let t = 0;
  const groups = [];
  const chapters = [];
  for (const item of items) {
    const block = {
      start: t,
      end: t + item.len,
      type: item.type,
      title: itemTitle(item),
      subject: item.ch ? item.ch.subject : null,
      color: item.ch ? item.ch.color : null,
      chapterKey: item.ch ? item.ch.key : null,
    };
    t = block.end;
    const key = item.ch ? item.ch.subject : item.type === 'Break' ? null : 'exam';
    let group = groups[groups.length - 1];
    if (!group || (key !== null && group.key !== key)) {
      group = { key: key ?? 'exam', label: key === 'exam' || key === null ? 'Mock and review' : key, color: block.color, blocks: [] };
      groups.push(group);
    }
    group.blocks.push(block);
    if (item.ch && !chapters.includes(item.ch)) chapters.push(item.ch);
  }
  const focus = [...new Set(groups.map((g) => g.label))].join(' · ');
  return { n, kind, groups, chapters, focus, minutes: t };
}

function studyDay(n, chapters, budget, rank) {
  const ordered = [...chapters].sort(bySubjectThenPriority(rank));
  return layoutDay(n, 'study', studyItems(budget, ordered));
}

function revisionDay(n, candidates, budget, rank, withMock) {
  const weakestFirst = [...candidates].sort((a, b) => a.score - b.score || byPriority(a, b));
  let count;
  if (withMock) {
    count = clamp(Math.floor((budget - (MOCK_MIN + REVIEW_MIN + BREAK_MIN)) / (REVISE_MIN + BREAK_MIN)), 0, MAX_REVISE);
  } else {
    count = Math.floor((budget + BREAK_MIN) / (REVISE_MIN + BREAK_MIN));
  }
  const chosen = weakestFirst.slice(0, Math.min(count, candidates.length)).sort(bySubjectThenPriority(rank));
  const items = [...reviseItems(chosen), ...(withMock ? mockItems(chosen.length > 0) : [])];
  return { day: layoutDay(n, withMock ? 'final' : 'revision', items) };
}

/**
 * @param {{ days: number, hours: number, subjects: Array }} input
 * @returns the full plan; see the field list in the return statement.
 */
export function buildPlan({ days, hours, subjects }) {
  if (!Number.isInteger(days) || days < 1) throw new RangeError('days must be a whole number of at least 1');
  const budget = Math.round(hours * 60);
  if (!isNum(hours) || budget < MIN_BUDGET_MIN) throw new RangeError('hours must allow at least a mock paper and its review');
  const { pool, avgWeight, hasWeights, hasScores } = flattenChapters(subjects);
  if (pool.length === 0) throw new Error('buildPlan needs at least one chapter');

  const rank = subjectRanking(subjects);
  const queue = [...pool].sort(byPriority);
  const perDay = slotsPerDay(budget);
  const learned = [];
  const dayPlans = [];

  for (let n = 1; n <= days; n++) {
    if (n === days && days > 1) {
      dayPlans.push(revisionDay(n, learned, budget, rank, true).day);
      break;
    }
    const take = queue.splice(0, perDay);
    if (take.length === 0) {
      dayPlans.push(revisionDay(n, learned, budget, rank, false).day);
      continue;
    }
    learned.push(...take);
    dayPlans.push(studyDay(n, take, budget, rank));
  }

  const studySet = new Set(learned);
  const study = pool.filter((c) => studySet.has(c)).sort(bySubjectThenPriority(rank));
  const skim = pool.filter((c) => !studySet.has(c)).sort(bySubjectThenPriority(rank));
  const totalWeight = pool.reduce((sum, c) => sum + c.weight, 0);
  const studyWeight = study.reduce((sum, c) => sum + c.weight, 0);
  const subjectOrder = [...rank.entries()].sort((a, b) => a[1] - b[1]).map(([name]) => name);
  const bySubject = subjectOrder.map((name) => {
    const s = subjects.find((x) => x.name === name);
    const inStudy = study.filter((c) => c.subject === name).length;
    const total = pool.filter((c) => c.subject === name).length;
    return { name, color: s.color, study: inStudy, skim: total - inStudy, total };
  });

  return {
    input: { days, hours },
    days: dayPlans,
    study,
    skim,
    subjectOrder,
    bySubject,
    totalChapters: pool.length,
    avgWeight,
    hasWeights,
    hasScores,
    marksCovered: hasWeights ? Math.round((studyWeight / totalWeight) * 100) : null,
  };
}

/** Why a chapter is safe to skim. Shown next to the chapter. */
export function skimReason(chapter, avgWeight) {
  if (chapter.scoreKnown && chapter.score >= 75) return { label: 'Already strong', detail: `${chapter.score}% in your quizzes` };
  if (chapter.weightKnown && chapter.weight < avgWeight * 0.6) return { label: 'Low marks', detail: `about ${chapter.weight}% of the paper` };
  return { label: 'If time is left', detail: 'Needs more hours than you have' };
}

/** 4:00 PM style label for a minute offset from the start of the timetable. */
export function formatClock(minuteOffset) {
  const total = DAY_START_MIN + minuteOffset;
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** JSON-safe snapshot for Firestore. The reminder job reads this shape. */
export function toStoredPlan(plan, now = Date.now()) {
  const day0 = Math.floor((now + PKT_OFFSET_MS) / DAY_MS);
  return {
    v: 1,
    createdAt: now,
    examDay: day0 + plan.input.days,
    days: plan.days.map((d) => ({
      n: d.n,
      kind: d.kind,
      blocks: d.groups.flatMap((g) =>
        g.blocks.map((b) => ({ start: formatClock(b.start), type: b.type, title: b.title, subject: b.subject })),
      ),
    })),
    study: plan.study.map((c) => ({ subject: c.subject, title: c.title, weight: c.weightKnown ? c.weight : null })),
  };
}
