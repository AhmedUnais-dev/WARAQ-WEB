import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, formatClock, skimReason, toStoredPlan, MIN_BUDGET_MIN } from '../src/exam-coach/planner.js';
import { SAMPLE_SUBJECTS } from '../src/exam-coach/sample.js';

const three = SAMPLE_SUBJECTS.slice(0, 3);
const noData = [{ name: 'English', color: '#111', chapters: [{ title: 'One' }, { title: 'Two' }, { title: 'Three' }] }];

test('builds the requested number of days, ending on a final day', () => {
  const plan = buildPlan({ days: 3, hours: 4, subjects: three });
  assert.equal(plan.days.length, 3);
  assert.deepEqual(plan.days.map((d) => d.kind), ['study', 'study', 'final']);
});

test('no day runs past the daily budget', () => {
  for (const hours of [2, 3, 4, 6, 8]) {
    for (const days of [1, 2, 3, 5, 7]) {
      const plan = buildPlan({ days, hours, subjects: three });
      for (const d of plan.days) assert.ok(d.minutes <= hours * 60, `${days}d ${hours}h day ${d.n}: ${d.minutes}`);
    }
  }
});

test('blocks are back to back and never overlap', () => {
  const plan = buildPlan({ days: 5, hours: 5, subjects: three });
  for (const d of plan.days) {
    const blocks = d.groups.flatMap((g) => g.blocks);
    blocks.forEach((b, i) => {
      assert.ok(b.end > b.start);
      if (i > 0) assert.equal(b.start, blocks[i - 1].end);
    });
  }
});

test('each day groups blocks by subject, one group per subject', () => {
  const plan = buildPlan({ days: 3, hours: 6, subjects: three });
  for (const d of plan.days) {
    const labels = d.groups.map((g) => g.label);
    assert.equal(new Set(labels).size, labels.length, `duplicate group on day ${d.n}: ${labels}`);
  }
});

test('a chapter is only learned once and every learned chapter is in the study list', () => {
  const plan = buildPlan({ days: 5, hours: 4, subjects: three });
  const learned = plan.days.flatMap((d) => d.groups.flatMap((g) => g.blocks)).filter((b) => b.type === 'Learn').map((b) => b.chapterKey);
  assert.equal(new Set(learned).size, learned.length);
  assert.deepEqual([...learned].sort(), plan.study.map((c) => c.key).sort());
});

test('the weakest subject is ranked first and studied first', () => {
  const plan = buildPlan({ days: 3, hours: 4, subjects: three });
  assert.equal(plan.subjectOrder[0], 'Physics');
  assert.equal(plan.days[0].groups[0].label, 'Physics');
});

test('study and skim split every chapter exactly once', () => {
  const plan = buildPlan({ days: 3, hours: 4, subjects: three });
  assert.equal(plan.study.length + plan.skim.length, plan.totalChapters);
  const keys = new Set([...plan.study, ...plan.skim].map((c) => c.key));
  assert.equal(keys.size, plan.totalChapters);
});

test('a short pool turns spare days into revision days instead of crashing', () => {
  const plan = buildPlan({ days: 7, hours: 8, subjects: [{ name: 'A', color: '#1', score: 50, chapters: [{ title: 'x' }, { title: 'y' }] }] });
  assert.equal(plan.days.length, 7);
  assert.ok(plan.days.some((d) => d.kind === 'revision'));
  assert.equal(plan.days.at(-1).kind, 'final');
});

test('a one day plan studies the best chapters and has no mock', () => {
  const plan = buildPlan({ days: 1, hours: 4, subjects: three });
  assert.equal(plan.days.length, 1);
  assert.equal(plan.days[0].kind, 'study');
  assert.ok(plan.study.length > 0);
});

test('the final day fits a mock paper at the minimum hours', () => {
  const plan = buildPlan({ days: 2, hours: 2, subjects: three });
  const types = plan.days[1].groups.flatMap((g) => g.blocks).map((b) => b.type);
  assert.ok(types.includes('Mock') && types.includes('Review'));
  assert.ok(plan.days[1].minutes <= 120 && plan.days[1].minutes >= MIN_BUDGET_MIN - 10);
});

test('without weights or scores it says so and uses syllabus order', () => {
  const plan = buildPlan({ days: 2, hours: 4, subjects: noData });
  assert.equal(plan.hasWeights, false);
  assert.equal(plan.hasScores, false);
  assert.equal(plan.marksCovered, null);
  assert.equal(plan.study[0].title, 'One');
});

test('coverage is a whole percentage between 0 and 100', () => {
  const plan = buildPlan({ days: 3, hours: 4, subjects: three });
  assert.ok(Number.isInteger(plan.marksCovered) && plan.marksCovered > 0 && plan.marksCovered <= 100);
});

test('rejects impossible input', () => {
  assert.throws(() => buildPlan({ days: 0, hours: 4, subjects: three }), RangeError);
  assert.throws(() => buildPlan({ days: 2.5, hours: 4, subjects: three }), RangeError);
  assert.throws(() => buildPlan({ days: 2, hours: 1, subjects: three }), RangeError);
  assert.throws(() => buildPlan({ days: 2, hours: NaN, subjects: three }), RangeError);
  assert.throws(() => buildPlan({ days: 2, hours: 4, subjects: [] }));
});

test('formatClock handles noon and the 12 hour boundary', () => {
  assert.equal(formatClock(0), '4:00 PM');
  assert.equal(formatClock(8 * 60), '12:00 AM');
  assert.equal(formatClock(-4 * 60), '12:00 PM');
});

test('skimReason prefers strength, then low marks', () => {
  const plan = buildPlan({ days: 2, hours: 2, subjects: three });
  const strong = { scoreKnown: true, score: 80, weightKnown: true, weight: 20 };
  const low = { scoreKnown: true, score: 40, weightKnown: true, weight: 1 };
  assert.equal(skimReason(strong, plan.avgWeight).label, 'Already strong');
  assert.equal(skimReason(low, plan.avgWeight).label, 'Low marks');
  assert.equal(skimReason({ scoreKnown: false, weightKnown: false }, 1).label, 'If time is left');
});

test('toStoredPlan is JSON safe and keeps the exam day', () => {
  const plan = buildPlan({ days: 3, hours: 4, subjects: three });
  const now = Date.UTC(2026, 11, 1, 10);
  const stored = toStoredPlan(plan, now);
  assert.deepEqual(JSON.parse(JSON.stringify(stored)), stored);
  assert.equal(stored.days.length, 3);
  assert.equal(stored.examDay, Math.floor((now + 5 * 3600e3) / 864e5) + 3);
});
