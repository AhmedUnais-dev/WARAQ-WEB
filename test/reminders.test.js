import test from 'node:test';
import assert from 'node:assert/strict';
import { pickReminder, dayNumber, DAY_MS } from '../reminders/schedule.js';
import { renderReminder, REMINDER_KINDS } from '../reminders/templates.js';
import { buildContext } from '../reminders/context.js';
import { runReminders } from '../reminders/run.js';
import { unsubscribeUrlFor, verifyUnsubscribe } from '../reminders/unsubscribe.js';
import { buildPlan, toStoredPlan } from '../src/exam-coach/planner.js';
import { SAMPLE_SUBJECTS } from '../src/exam-coach/sample.js';

// 1 Dec 2026, 13:00 UTC = 6 PM in Pakistan
const NOW = Date.UTC(2026, 11, 1, 13);
const daysAgo = (n) => NOW - n * DAY_MS;
const base = { now: NOW, lastActiveAt: daysAgo(1), lastReminder: null, examDay: null, optedOut: false };

test('nothing is sent for a student who was active today', () => {
  assert.equal(pickReminder({ ...base, lastActiveAt: NOW - 3600e3 }), null);
});

test('away 1, 2-3 and 7+ days maps to the three tiers', () => {
  assert.equal(pickReminder({ ...base, lastActiveAt: daysAgo(1) }), 'miss1');
  assert.equal(pickReminder({ ...base, lastActiveAt: daysAgo(2) }), 'miss1');
  assert.equal(pickReminder({ ...base, lastActiveAt: daysAgo(3) }), 'miss3');
  assert.equal(pickReminder({ ...base, lastActiveAt: daysAgo(6) }), 'miss3');
  assert.equal(pickReminder({ ...base, lastActiveAt: daysAgo(7) }), 'miss7');
});

test('each tier is sent once per absence, then escalates', () => {
  const sent = (kind, ago) => ({ kind, at: daysAgo(ago) });
  assert.equal(pickReminder({ ...base, lastActiveAt: daysAgo(2), lastReminder: sent('miss1', 1) }), null);
  assert.equal(pickReminder({ ...base, lastActiveAt: daysAgo(3), lastReminder: sent('miss1', 2) }), 'miss3');
  assert.equal(pickReminder({ ...base, lastActiveAt: daysAgo(5), lastReminder: sent('miss3', 2) }), null);
  assert.equal(pickReminder({ ...base, lastActiveAt: daysAgo(7), lastReminder: sent('miss3', 4) }), 'miss7');
  assert.equal(pickReminder({ ...base, lastActiveAt: daysAgo(20), lastReminder: sent('miss7', 13) }), null);
});

test('after the last note nothing else is sent, not even an exam reminder', () => {
  const lastNote = { kind: 'miss7', at: daysAgo(2) };
  assert.equal(pickReminder({ ...base, lastActiveAt: daysAgo(9), lastReminder: lastNote, examDay: dayNumber(NOW) + 1 }), null);
});

test('coming back resets the count', () => {
  const old = { kind: 'miss7', at: daysAgo(30) };
  assert.equal(pickReminder({ ...base, lastActiveAt: daysAgo(1), lastReminder: old }), 'miss1');
});

test('never two emails inside 20 hours', () => {
  const justNow = { kind: 'miss1', at: NOW - 3600e3 };
  assert.equal(pickReminder({ ...base, lastActiveAt: daysAgo(7), lastReminder: justNow }), null);
});

test('exam in one or two days wins over the absence tiers, once', () => {
  const examIn = (n) => dayNumber(NOW) + n;
  assert.equal(pickReminder({ ...base, lastActiveAt: daysAgo(1), examDay: examIn(2) }), 'exam');
  assert.equal(pickReminder({ ...base, lastActiveAt: daysAgo(4), examDay: examIn(1) }), 'exam');
  assert.equal(pickReminder({ ...base, lastActiveAt: daysAgo(4), examDay: examIn(1), lastReminder: { kind: 'exam', at: daysAgo(1) } }), null);
  assert.equal(pickReminder({ ...base, lastActiveAt: daysAgo(4), examDay: examIn(5) }), 'miss3');
});

test('silent on exam day, for opted out students and for bad data', () => {
  assert.equal(pickReminder({ ...base, examDay: dayNumber(NOW) }), null);
  assert.equal(pickReminder({ ...base, optedOut: true }), null);
  assert.equal(pickReminder({ ...base, lastActiveAt: undefined }), null);
  assert.equal(pickReminder({ ...base, lastActiveAt: NaN }), null);
  assert.equal(pickReminder({ ...base, lastActiveAt: NOW + DAY_MS }), null);
});

test('the Pakistan day boundary decides what counts as a day', () => {
  const lateNight = Date.UTC(2026, 11, 1, 18, 30); // 11:30 PM PKT, 1 Dec
  const justAfterMidnight = Date.UTC(2026, 11, 1, 19, 30); // 12:30 AM PKT, 2 Dec
  assert.equal(pickReminder({ ...base, now: justAfterMidnight, lastActiveAt: lateNight }), 'miss1');
  assert.equal(pickReminder({ ...base, now: lateNight, lastActiveAt: lateNight - 3600e3 }), null);
});

const ctx = { name: 'Unais Ahmed', url: 'https://app.test/coach', unsubscribeUrl: 'https://app.test/api/unsubscribe?u=1&t=x' };

test('every mood renders a subject, html and text with the links', () => {
  for (const kind of REMINDER_KINDS) {
    const m = renderReminder(kind, { ...ctx, examInDays: 2, chapter: 'Optics', subject: 'Physics', chapters: [{ subject: 'Physics', title: 'Optics' }], blocks: [{ time: '4:00 PM', title: 'Optics' }] });
    assert.ok(m.subject.length > 5 && m.subject.length < 80, `${kind} subject: ${m.subject}`);
    assert.ok(m.html.includes('https://app.test/coach') && m.html.includes('Unsubscribe'));
    assert.ok(m.text.includes('https://app.test/coach') && m.text.includes('Unsubscribe'));
    assert.ok(!/undefined|null|NaN/.test(m.html + m.text), `${kind} leaked a placeholder`);
  }
});

test('emails still make sense with no plan and no name', () => {
  for (const kind of REMINDER_KINDS) {
    const m = renderReminder(kind, { url: ctx.url, unsubscribeUrl: ctx.unsubscribeUrl });
    assert.ok(m.subject && !/undefined|null/.test(m.subject + m.html + m.text), kind);
    assert.ok(m.html.includes('there') || kind === 'miss7' || kind === 'exam' || m.subject.includes('there'), kind);
  }
});

test('user supplied text is escaped', () => {
  const m = renderReminder('miss1', { ...ctx, name: '<script>alert(1)</script>', chapter: '"><img src=x>', unsubscribeUrl: 'https://x.test/?a=1&b="2"' });
  assert.ok(!m.html.includes('<script>alert') && !m.html.includes('<img src=x>'));
  assert.ok(m.html.includes('&lt;script&gt;'));
  assert.ok(!m.html.includes('b="2"'));
});

test('exam copy says one day or two days', () => {
  assert.match(renderReminder('exam', { ...ctx, examInDays: 1 }).subject, /1 day\./);
  assert.match(renderReminder('exam', { ...ctx, examInDays: 2 }).subject, /2 days\./);
});

test('unknown kinds fail loudly', () => {
  assert.throws(() => renderReminder('nope', ctx), RangeError);
});

const plan = toStoredPlan(buildPlan({ days: 3, hours: 4, subjects: SAMPLE_SUBJECTS.slice(0, 3) }), NOW - DAY_MS);

test('context picks today\'s block from the stored plan', () => {
  const c = buildContext({ displayName: 'Sara' }, plan, NOW);
  assert.equal(c.name, 'Sara');
  assert.ok(c.chapter && c.subject);
  assert.equal(c.examInDays, 2);
  assert.ok(c.blocks.length > 0 && c.blocks.length <= 3);
  assert.equal(c.chapters.length, 3);
});

test('context without a plan is just the name', () => {
  assert.deepEqual(buildContext({ displayName: 'Sara' }, null, NOW), { name: 'Sara' });
  assert.deepEqual(buildContext({}, { days: [] }, NOW), { name: '' });
});

const makeDeps = (users, plans = {}) => {
  const sent = [];
  const saved = [];
  return {
    sent,
    saved,
    deps: {
      store: {
        listCandidates: async () => users,
        getPlan: async (id) => plans[id] ?? null,
        saveReminder: async (id, r) => saved.push([id, r]),
      },
      send: async (m) => { if (m.to === 'fail@x.test') throw new Error('smtp down'); sent.push(m); },
      unsubscribeUrl: (id) => `https://app.test/u/${id}`,
      appUrl: 'https://app.test',
      now: NOW,
      log: { error: () => {} },
    },
  };
};
const user = (id, over = {}) => ({ id, email: `${id}@x.test`, displayName: id, lastActiveAt: daysAgo(1), optedOut: false, lastReminder: null, ...over });

test('the job sends, records, skips and survives a failed send', async () => {
  const { deps, sent, saved } = makeDeps([user('a'), user('b', { optedOut: true }), user('c', { email: 'fail@x.test' }), user('d', { lastReminder: { kind: 'miss1', at: daysAgo(0.5) } })], { a: plan });
  const r = await runReminders(deps);
  assert.deepEqual(r, { sent: 1, skipped: 2, failed: 1 });
  assert.equal(sent[0].to, 'a@x.test');
  assert.equal(sent[0].unsubscribeUrl, 'https://app.test/u/a');
  assert.deepEqual(saved, [['a', { kind: 'exam', at: NOW }]]); // the stored plan puts the exam two days away
});

test('an expired plan is ignored instead of crashing the email', async () => {
  const old = { ...plan, examDay: dayNumber(NOW) - 5 };
  const { deps, sent } = makeDeps([user('a')], { a: old });
  await runReminders(deps);
  assert.equal(sent.length, 1);
  assert.ok(!/Exam in/.test(sent[0].subject));
});

test('the job stops at the daily limit', async () => {
  const { deps, sent } = makeDeps(Array.from({ length: 10 }, (_, i) => user(`u${i}`)));
  await runReminders({ ...deps, limit: 3 });
  assert.equal(sent.length, 3);
});

test('a failed save after a send does not count as a failure', async () => {
  const { deps } = makeDeps([user('a')]);
  deps.store.saveReminder = async () => { throw new Error('write failed'); };
  assert.deepEqual(await runReminders(deps), { sent: 1, skipped: 0, failed: 0 });
});

test('unsubscribe links verify and cannot be forged or reused for another user', () => {
  const make = unsubscribeUrlFor('https://app.test', 's3cret');
  const url = new URL(make('uid-1'));
  const token = url.searchParams.get('t');
  assert.equal(verifyUnsubscribe('uid-1', token, 's3cret'), true);
  assert.equal(verifyUnsubscribe('uid-2', token, 's3cret'), false);
  assert.equal(verifyUnsubscribe('uid-1', token + 'x', 's3cret'), false);
  assert.equal(verifyUnsubscribe('uid-1', token, 'other'), false);
  assert.equal(verifyUnsubscribe('uid-1', undefined, 's3cret'), false);
  assert.equal(verifyUnsubscribe('', token, 's3cret'), false);
  assert.throws(() => unsubscribeUrlFor('https://app.test', ''));
});
