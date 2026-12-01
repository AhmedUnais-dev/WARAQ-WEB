// Nightly rules (api/nightly-rules.js) — pure logic behind the 2 AM job.
import test from 'node:test';
import assert from 'node:assert/strict';

import { applyNightlyRules, resultsFromHistory, mergeEvents, LOW_PCT, HIGH_PCT } from '../api/nightly-rules.js';

const STUDY = [
  { subject: 'Mathematics', title: 'Quadratic Equation', weight: null },
  { subject: 'Physics', title: 'Motion', weight: null },
  { subject: 'Chemistry', title: 'Chemical Bonding', weight: null },
];

// A quiz row as applyNightlyRules expects it (resultsFromHistory's output).
const quiz = (subject, chapter, pct, total = 10, at = 1000) => ({
  subject,
  chapter,
  score: Math.round((pct / 100) * total),
  total,
  pct,
  at,
});

// The same row as a Firestore document, for resultsFromHistory.
const quizDoc = (subject, chapter, pct, total = 10, at = 1000) => ({
  data: () => ({ subject, chapter, score: Math.round((pct / 100) * total), total, createdAt: at }),
});

test('no new results changes nothing', () => {
  const out = applyNightlyRules({ study: STUDY, skim: [], results: [], now: 1 });
  assert.equal(out.changed, false);
  assert.deepEqual(out.events, []);
  assert.deepEqual(out.study, STUDY);
});

test('a chapter under 50% moves to the front of the plan', () => {
  const out = applyNightlyRules({ study: STUDY, results: [quiz('Physics', 'Motion', 30)], now: 1 });
  assert.equal(out.changed, true);
  assert.equal(out.study[0].title, 'Motion');
  assert.equal(out.study.length, STUDY.length);
  assert.equal(out.events.length, 1);
  assert.match(out.events[0].text, /moved earlier/);
  assert.match(out.events[0].note, /30%/);
  assert.equal(typeof out.events[0].when, 'string');
});

test('a chapter over 80% moves to the skim list', () => {
  const out = applyNightlyRules({ study: STUDY, results: [quiz('Mathematics', 'Quadratic Equation', 90)], now: 1 });
  assert.equal(out.changed, true);
  assert.equal(out.study.length, 2);
  assert.ok(!out.study.some((c) => c.title === 'Quadratic Equation'));
  assert.equal(out.skim.length, 1);
  assert.match(out.events[0].text, /skim list/);
});

test('scores between the two thresholds do nothing', () => {
  const out = applyNightlyRules({
    study: STUDY,
    results: [quiz('Mathematics', 'Quadratic Equation', LOW_PCT), quiz('Physics', 'Motion', HIGH_PCT)],
    now: 1,
  });
  assert.equal(out.changed, false);
  assert.deepEqual(out.events, []);
  assert.deepEqual(out.study, STUDY);
});

test('the plan never empties: the last chapter stays in study', () => {
  const one = [STUDY[0]];
  const out = applyNightlyRules({ study: one, results: [quiz('Mathematics', 'Quadratic Equation', 95)], now: 1 });
  assert.equal(out.study.length, 1);
  assert.deepEqual(out.events, []);
});

test('a chapter already at the front produces no event', () => {
  const frontFirst = [STUDY[1], STUDY[0], STUDY[2]];
  const out = applyNightlyRules({ study: frontFirst, results: [quiz('Physics', 'Motion', 20)], now: 1 });
  assert.equal(out.changed, false);
  assert.deepEqual(out.events, []);
  assert.deepEqual(out.study, frontFirst);
});

test('promoting a later chapter does produce an event', () => {
  const out = applyNightlyRules({ study: STUDY, results: [quiz('Physics', 'Motion', 20)], now: 1 });
  assert.equal(out.study[0].title, 'Motion');
  assert.equal(out.events.filter((e) => /moved earlier/.test(e.text)).length, 1);
});

test('a subject-wide quiz (chapter "General") still reaches the plan, twice', () => {
  const out = applyNightlyRules({
    study: STUDY,
    results: [quiz('Physics', 'General', 25), quiz('Physics', 'General', 35)],
    now: 1,
  });
  assert.equal(out.changed, true);
  assert.equal(out.study[0].subject, 'Physics');
});

test('one noisy subject-wide quiz alone is not enough', () => {
  const out = applyNightlyRules({ study: STUDY, results: [quiz('Physics', 'General', 25)], now: 1 });
  assert.equal(out.changed, false);
});

test('quizHistory rows are read defensively', () => {
  assert.equal(resultsFromHistory([quizDoc('Physics', 'Motion', 50)]).length, 1);
  assert.equal(resultsFromHistory([{ data: () => ({ score: 'x' }) }]).length, 0);
  assert.equal(resultsFromHistory(undefined).length, 0);
  // rows older than `since` are ignored
  assert.equal(resultsFromHistory([quizDoc('Physics', 'Motion', 50, 10, 5)], 10).length, 0);
  const pct = resultsFromHistory([quizDoc('Physics', 'Motion', 50)])[0].pct;
  assert.equal(pct, 50);
});

test('mergeEvents appends and caps the stored log', () => {
  const ev = (i) => ({ when: '1 Jan', text: `e${i}`, note: '' });
  const merged = mergeEvents([ev(1)], [ev(2), ev(3)]);
  assert.equal(merged.length, 3);
  const many = mergeEvents(new Array(60).fill(0).map((_, i) => ev(i)), [ev(61)]);
  assert.equal(many.length, 50);
  assert.equal(many[many.length - 1].text, 'e61');
});
