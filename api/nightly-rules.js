// Nightly plan rules (BUILD 2) — pure, no Firestore and no keys, so
// `npm test` can cover them. api/cron/nightly.js does the reading and writing.
//
// The rules are the ones the Agent log already promises the student:
//   a quiz under 50% moves a chapter earlier
//   a quiz over 80% moves it to the skim list
// Anything in between, or no new quiz at all, changes nothing.

export const LOW_PCT = 50;
export const HIGH_PCT = 80;
export const MAX_EVENTS = 6;
export const MAX_STORED_EVENTS = 50;

const str = (v) => (typeof v === "string" ? v.trim() : "");
const norm = (s) => str(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();

/** quizHistory rows -> [{ subject, chapter, score, total, pct, at }]. */
export function resultsFromHistory(docs, since = 0) {
  const out = [];
  for (const doc of Array.isArray(docs) ? docs : []) {
    const d = typeof doc?.data === "function" ? doc.data() : doc;
    if (!d || typeof d?.score !== "number" || typeof d?.total !== "number" || d.total <= 0) continue;
    const created = d.createdAt;
    const at = typeof created?.toMillis === "function" ? created.toMillis() : Number(created) || 0;
    if (since && at && at <= since) continue;
    out.push({
      subject: str(d.subject),
      chapter: str(d.chapter),
      score: d.score,
      total: d.total,
      pct: Math.round((d.score / d.total) * 100),
      at,
    });
  }
  return out;
}

/** "3 Dec" in Pakistan time — what the Agent log shows next to a change. */
export function dayLabel(now = Date.now()) {
  try {
    return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Karachi" }).format(new Date(now));
  } catch {
    return new Date(now).toISOString().slice(0, 10);
  }
}

/** Index the night's results: exact chapter first, subject-wide ("General"
 *  or unmatched chapter names) second. */
function indexResults(results) {
  const byChapter = new Map();
  const bySubject = new Map();
  for (const r of results) {
    const s = norm(r.subject);
    if (!s) continue;
    const c = norm(r.chapter);
    if (c && c !== "general") {
      const key = `${s}|${c}`;
      if (!byChapter.has(key)) byChapter.set(key, []);
      byChapter.get(key).push(r);
    }
    if (!bySubject.has(s)) bySubject.set(s, []);
    bySubject.get(s).push(r);
  }
  return { byChapter, bySubject };
}

const meanPct = (list) =>
  list.length ? Math.round(list.reduce((sum, r) => sum + r.pct, 0) / list.length) : null;

/**
 * One night's pass over a stored study plan.
 *
 * @param {object} input
 * @param {Array}  input.study  [{ subject, title, weight }]
 * @param {Array}  input.skim    [{ subject, title, weight }]
 * @param {Array}  input.results new quizHistory rows since the last run
 * @param {number} [input.now]
 * @returns {{ study, skim, events, changed }}  events = new Agent log rows
 */
export function applyNightlyRules({ study = [], skim = [], results = [], now = Date.now() }) {
  const base = { study: [...study], skim: [...skim] };
  if (!Array.isArray(study) || study.length === 0 || !Array.isArray(results) || results.length === 0) {
    return { ...base, events: [], changed: false };
  }

  const { byChapter, bySubject } = indexResults(results);
  const when = dayLabel(now);
  const seen = new Set();
  const events = [];
  const earlier = [];
  const toSkim = [];

  for (const item of study) {
    const s = norm(item?.subject);
    const t = norm(item?.title);
    if (!s || !t || seen.has(`${s}|${t}`)) continue;
    seen.add(`${s}|${t}`);

    const exact = byChapter.get(`${s}|${t}`);
    // Chapter titles come from the syllabus while quizzes record their own
    // chapter name — when they do not line up, a subject-wide quiz (the
    // "General" ones) still tells us how that subject is going.
    const pool = exact && exact.length ? exact : (bySubject.get(s) || []);
    // Subject-wide evidence needs to be less noisy before it rewrites a plan.
    if (!exact && pool.length < 2) continue;

    const pct = meanPct(pool);
    if (pct === null) continue;
    if (pct < LOW_PCT) earlier.push({ item, pct, subject: str(item.subject) });
    else if (pct > HIGH_PCT) toSkim.push({ item, pct, subject: str(item.subject) });
  }

  // Never let the night empty the plan: the last chapter stays in study.
  const keepAtLeastOne = toSkim.length >= study.length;
  const movingToSkim = keepAtLeastOne ? toSkim.slice(0, -1) : toSkim;

  const skimKeys = new Set(movingToSkim.map((x) => `${norm(x.item.subject)}|${norm(x.item.title)}`));
  const movedStudy = [];
  for (const item of study) {
    const key = `${norm(item?.subject)}|${norm(item?.title)}`;
    if (skimKeys.has(key)) continue;
    movedStudy.push(item);
  }
  const movedSkim = [...skim, ...movingToSkim.map((x) => x.item)];

  // "Move earlier" = study it first: put it at the front of the plan. A
  // chapter already sitting at the front is not a change (no empty event).
  const position = new Map();
  study.forEach((item, i) => {
    const key = `${norm(item?.subject)}|${norm(item?.title)}`;
    if (!position.has(key)) position.set(key, i);
  });
  const toPromote = earlier.filter((x) => (position.get(`${norm(x.item.subject)}|${norm(x.item.title)}`) ?? 0) > 0);
  const earliest = new Map(toPromote.map((x) => [`${norm(x.item.subject)}|${norm(x.item.title)}`, x]));
  const rest = movedStudy.filter((item) => !earliest.has(`${norm(item?.subject)}|${norm(item?.title)}`));
  const nextStudy = [...toPromote.map((x) => x.item), ...rest];

  for (const x of toPromote.slice(0, MAX_EVENTS)) {
    events.push({
      when,
      text: `${x.item.title} moved earlier`,
      note: `${x.subject} · your recent quiz on it was ${x.pct}% — under ${LOW_PCT}%.`,
    });
  }
  for (const x of movingToSkim.slice(0, MAX_EVENTS)) {
    events.push({
      when,
      text: `${x.item.title} moved to the skim list`,
      note: `${x.subject} · your recent quiz on it was ${x.pct}% — over ${HIGH_PCT}%.`,
    });
  }

  const changed = toPromote.length > 0 || movingToSkim.length > 0;
  return { study: nextStudy, skim: movedSkim, events: events.slice(0, MAX_EVENTS), changed };
}

/** Append to the stored Agent log, oldest first, capped. */
export function mergeEvents(existing, incoming) {
  const before = Array.isArray(existing) ? existing : [];
  const merged = [...before, ...(Array.isArray(incoming) ? incoming : [])];
  return merged.slice(-MAX_STORED_EVENTS);
}
