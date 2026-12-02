import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSheet, minutesForMarks, paperCode, matchSubject } from '../src/exam-coach/sheet.js';

const order = ['Physics', 'Chemistry', 'Mathematics'];
const raw = {
  shorts: [
    { subject: 'Mathematics', chapter: 'Sets', q: 'Q-m', a: 'A-m' },
    { subject: 'Physics', chapter: 'Optics', q: 'Q-p', a: 'A-p' },
    { subject: 'Chemistry', chapter: 'Acids', q: 'Q-c', a: 'A-c' },
    { subject: 'Physics', chapter: 'Waves', q: '   ', a: 'no question' },
    { subject: 'Biology', chapter: 'Cells', q: 'not selected', a: 'x' },
    null,
  ],
  longs: [{ subject: 'Chemistry', chapter: 'Acids', parts: [{ q: 'p1', a: 'a1', m: 2 }, { q: 'p2', a: 'a2', m: 3 }, { q: '', a: 'bad' }] }, { subject: 'Physics', parts: [] }],
  meta: { rejected: 2 },
};

test('drops malformed items and unknown subjects', () => {
  const s = normalizeSheet(raw, order);
  assert.equal(s.shorts.length, 3);
  assert.equal(s.longs.length, 1);
  assert.equal(s.longs[0].parts.length, 2);
});

test('groups by subject in plan order and numbers continuously', () => {
  const s = normalizeSheet(raw, order);
  assert.deepEqual(s.shorts.map((q) => q.subject), ['Physics', 'Chemistry', 'Mathematics']);
  assert.deepEqual(s.shorts.map((q) => q.n), [1, 2, 3]);
  assert.equal(s.longs[0].n, 4);
  assert.deepEqual(s.longs[0].parts.map((p) => p.l), ['a', 'b']);
});

test('adds up marks and time', () => {
  const s = normalizeSheet(raw, order);
  assert.equal(s.total, 3 * 2 + 5);
  assert.equal(s.minutes, minutesForMarks(11));
  assert.equal(s.count, 4);
  assert.equal(s.rejected, 2);
});

test('part marks default to 2 and bad marks are ignored', () => {
  const s = normalizeSheet({ shorts: [], longs: [{ subject: 'Physics', parts: [{ q: 'q', a: 'a', m: -3 }, { q: 'q2', a: 'a2', m: 'x' }] }] }, order);
  assert.equal(s.total, 4);
});

test('handles empty and missing input', () => {
  for (const input of [undefined, null, {}, { shorts: null, longs: null }]) {
    const s = normalizeSheet(input, order);
    assert.equal(s.count, 0);
    assert.equal(s.total, 0);
    assert.equal(s.rejected, null);
  }
});

test('matches drifted subject names back onto the plan', () => {
  const order = ['Pak Studies', 'Mathematics'];
  // exact, case/punctuation drift, wording drift
  assert.equal(matchSubject('Pak Studies', order), 'Pak Studies');
  assert.equal(matchSubject('pak-studies', order), 'Pak Studies');
  assert.equal(matchSubject('Pakistan Studies', order), 'Pak Studies');
  assert.equal(matchSubject('  Mathematics  ', order), 'Mathematics');
  // genuinely unknown subjects are never guessed at
  assert.equal(matchSubject('Biology', order), null);
  assert.equal(matchSubject('', order), null);
  assert.equal(matchSubject(null, order), null);
});

test('a drifted subject no longer empties the whole paper', () => {
  const s = normalizeSheet(
    {
      shorts: [{ subject: 'Pakistan Studies', chapter: 'Ideology', q: 'Q1', a: 'A1' }],
      longs: [],
    },
    ['Pak Studies'],
  );
  assert.equal(s.count, 1);
  assert.equal(s.shorts[0].subject, 'Pak Studies');
  assert.equal(s.unmatched, 0);
});

test('counts items dropped for an unknown subject', () => {
  const s = normalizeSheet(raw, order);
  assert.equal(s.unmatched, 1); // the Biology short question
});

test('time is a multiple of 5 and at least 20 minutes', () => {
  for (const m of [0, 1, 10, 31, 60, 100]) {
    const t = minutesForMarks(m);
    assert.ok(t >= 20 && t % 5 === 0);
  }
});

test('paper code is stable and well formed', () => {
  assert.equal(paperCode('a|b', '10'), paperCode('a|b', '10'));
  assert.match(paperCode('a|b', '10'), /^WQ-10-\d{4}$/);
  assert.notEqual(paperCode('a|b', '10'), paperCode('a|c', '10'));
});
