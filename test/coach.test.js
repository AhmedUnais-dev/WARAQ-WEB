// Exam Coach agent rules (api/coach-agents.js) — pure logic, no keys, no I/O
// except the syllabus JSON that ships with the repo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  readyEntry,
  pickChapters,
  answersMatch,
  applyChecker,
  flattenForChecker,
  buildWriterPrompt,
  buildCheckerPrompt,
  MAX_STUDY,
} from '../api/coach-agents.js';

const syllabus = JSON.parse(readFileSync(new URL('../data/waraq-syllabus.json', import.meta.url), 'utf8'));

test('the shipped syllabus has ready entries for every class', () => {
  for (const cls of [9, 10, 11, 12]) {
    const ready = syllabus.filter((e) => e.class === cls && e.quality === 'ready');
    assert.ok(ready.length > 0, `class ${cls} has no ready subject`);
    for (const e of ready) assert.ok(Array.isArray(e.chapters) && e.chapters.length > 0, `${e.subject} ${cls}`);
  }
});

test('readyEntry only ever returns a ready entry for the right class', () => {
  const e = readyEntry(syllabus, '9', 'Physics');
  assert.ok(e);
  assert.equal(e.quality, 'ready');
  assert.equal(e.class, 9);
  assert.equal(readyEntry(syllabus, '9', 'No Such Subject'), null);
  // a partial/missing subject is never selected, even when the name matches
  const partial = syllabus.find((x) => x.quality !== 'ready' && x.class === 9);
  if (partial) assert.equal(readyEntry(syllabus, '9', partial.subject), null);
});

test('pickChapters keeps only chapters from a ready entry, deduped and capped', () => {
  const entry = readyEntry(syllabus, '9', 'Physics');
  const titles = entry.chapters.map((c) => c.title);
  const study = [
    { subject: 'Physics', title: titles[0], weight: 7 },
    { subject: 'Physics', title: titles[0], weight: 7 }, // dupe
    { subject: 'Physics', title: 'A chapter that does not exist', weight: 5 },
    { subject: 'Urdu', title: 'ignored', weight: null }, // not ready for class 9
  ];
  const picked = pickChapters(syllabus, '9', study);
  assert.equal(picked.length, 1);
  assert.equal(picked[0].title, titles[0]);
  assert.equal(picked[0].weight, 7);
  assert.equal(picked[0].subject, 'Physics');

  // never more than the writer budget
  const big = [];
  for (const e of syllabus.filter((x) => x.class === 9 && x.quality === 'ready')) {
    for (const c of e.chapters) big.push({ subject: e.subject, title: c.title, weight: null });
  }
  assert.ok(pickChapters(syllabus, '9', big).length <= MAX_STUDY);
  // nonsense input never throws
  assert.deepEqual(pickChapters(syllabus, '9', undefined), []);
  assert.deepEqual(pickChapters(syllabus, '9', [{ subject: '', title: '' }]), []);
});

test('both prompts name only the chapters they were given', () => {
  const entry = readyEntry(syllabus, '10', 'Mathematics');
  const chapters = pickChapters(syllabus, '10', [
    { subject: 'Mathematics', title: entry.chapters[0].title, weight: null },
  ]);
  const wp = buildWriterPrompt({ grade: '10', board: 'BSEK', chapters });
  assert.match(wp, /Mathematics/);
  assert.match(wp, /submit_sheet/);
  assert.ok(!/undefined/.test(wp));

  const rows = flattenForChecker({ shorts: [{ subject: 'Mathematics', chapter: entry.chapters[0].title, q: 'Q?', a: 'A' }], longs: [] });
  const cp = buildCheckerPrompt({ grade: '10', board: 'BSEK', rows });
  assert.match(cp, /s0 \| Mathematics/);
  assert.match(cp, /submit_answers/);
});

test('answersMatch is tolerant of wording but strict about results', () => {
  assert.equal(answersMatch('5 m/s', 'the speed is 5 m/s'), true);
  assert.equal(answersMatch('Newton’s second law', 'newton second law'), true);
  assert.equal(answersMatch('3', 'x = 3'), true);
  assert.equal(answersMatch('3', '4'), false);
  assert.equal(answersMatch('5 m/s', '8 m/s'), false);
  assert.equal(answersMatch('', ''), false);
  assert.equal(answersMatch('photosynthesis', 'the mitochondria respire'), false);
});

test('applyChecker drops mismatches and counts them in meta.rejected', () => {
  const sheet = {
    shorts: [
      { subject: 'Physics', chapter: 'Motion', q: 'Q1', a: '42' },
      { subject: 'Physics', chapter: 'Motion', q: 'Q2', a: '9.8' },
    ],
    longs: [
      {
        subject: 'Mathematics',
        chapter: 'Algebra',
        parts: [
          { q: 'P1', a: 'x = 2', m: 2 },
          { q: 'P2', a: '12', m: 2 },
        ],
      },
    ],
  };
  const out = applyChecker(sheet, [
    { id: 's0', answer: '42', clear: true, inChapter: true }, // matches
    { id: 's1', answer: 'planet pluto', clear: true, inChapter: true }, // mismatch -> dropped
    { id: 'l0p0', answer: 'x = 2', clear: true, inChapter: true }, // matches
    { id: 'l0p1', answer: '12', clear: false, inChapter: true }, // unclear -> dropped
  ]);
  assert.equal(out.complete, true);
  assert.equal(out.rejected, 2);
  assert.equal(out.sheet.shorts.length, 1);
  assert.equal(out.sheet.longs.length, 1);
  assert.equal(out.sheet.longs[0].parts.length, 1);
  assert.equal(out.sheet.meta.rejected, 2);
  // every surviving item still has the shape normalizeSheet consumes
  for (const s of out.sheet.shorts) {
    assert.equal(typeof s.subject, 'string');
    assert.equal(typeof s.chapter, 'string');
    assert.ok(s.q && s.a);
  }
});

test('a failed checker never throws away a good paper', () => {
  const sheet = {
    shorts: [
      { subject: 'P', chapter: 'C', q: 'Q1', a: 'A1' },
      { subject: 'P', chapter: 'C', q: 'Q2', a: 'A2' },
      { subject: 'P', chapter: 'C', q: 'Q3', a: 'A3' },
      { subject: 'P', chapter: 'C', q: 'Q4', a: 'A4' },
    ],
    longs: [],
  };
  // checker returned nothing
  const none = applyChecker(sheet, undefined);
  assert.equal(none.complete, false);
  assert.equal(none.rejected, 0);
  assert.equal(none.sheet.shorts.length, 4);

  // fewer than half the ids came back (stray ids ignored) — same outcome
  const half = applyChecker(sheet, [
    { id: 's0', answer: 'A1', clear: true, inChapter: true },
    { id: 'bogus', answer: 'x', clear: false, inChapter: false },
  ]);
  assert.equal(half.complete, false);
  assert.equal(half.sheet.shorts.length, 4);

  assert.deepEqual(flattenForChecker({ shorts: [], longs: [] }), []);
  assert.deepEqual(flattenForChecker(undefined), []);
});
