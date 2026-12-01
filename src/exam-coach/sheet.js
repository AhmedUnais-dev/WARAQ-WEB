/**
 * Question sheet helpers. Pure functions, no React and no I/O.
 *
 * The agent returns a raw sheet:
 *   { shorts: [{ subject, chapter, q, a }],
 *     longs:  [{ subject, chapter, parts: [{ q, a, m }] }],
 *     meta?:  { rejected?: number } }
 * `normalizeSheet` drops malformed items, groups by subject, numbers the
 * questions and works out marks and time allowed.
 */

export const SHORT_MARKS = 2;
export const DEFAULT_PART_MARKS = 2;
export const MIN_TIME_MIN = 20;

const text = (v) => (typeof v === 'string' ? v.trim() : '');
const isMark = (n) => typeof n === 'number' && Number.isFinite(n) && n > 0;
const letter = (i) => String.fromCharCode(97 + i);

/** Rounds to the nearest 5 minutes, about 1.25 minutes per mark. */
export const minutesForMarks = (marks) => Math.max(MIN_TIME_MIN, Math.round((marks * 1.25) / 5) * 5);

export function normalizeSheet(raw, subjectOrder) {
  const rank = new Map(subjectOrder.map((name, i) => [name, i]));
  const bySubject = (a, b) => (rank.get(a.subject) ?? Infinity) - (rank.get(b.subject) ?? Infinity);

  const shorts = (raw?.shorts ?? [])
    .map((s) => ({ subject: text(s?.subject), chapter: text(s?.chapter), q: text(s?.q), a: text(s?.a) }))
    .filter((s) => s.q && s.a && rank.has(s.subject))
    .sort(bySubject);

  const longs = (raw?.longs ?? [])
    .map((l) => ({
      subject: text(l?.subject),
      chapter: text(l?.chapter),
      parts: (l?.parts ?? [])
        .map((p) => ({ q: text(p?.q), a: text(p?.a), m: isMark(p?.m) ? p.m : DEFAULT_PART_MARKS }))
        .filter((p) => p.q && p.a),
    }))
    .filter((l) => l.parts.length > 0 && rank.has(l.subject))
    .sort(bySubject);

  const numberedShorts = shorts.map((s, i) => ({ ...s, n: i + 1 }));
  const numberedLongs = longs.map((l, i) => ({
    ...l,
    n: numberedShorts.length + i + 1,
    parts: l.parts.map((p, j) => ({ ...p, l: letter(j) })),
  }));

  const total =
    numberedShorts.length * SHORT_MARKS +
    numberedLongs.reduce((sum, l) => sum + l.parts.reduce((s, p) => s + p.m, 0), 0);
  const rejected = raw?.meta?.rejected;

  return {
    shorts: numberedShorts,
    longs: numberedLongs,
    count: numberedShorts.length + numberedLongs.length,
    total,
    minutes: minutesForMarks(total),
    rejected: Number.isInteger(rejected) && rejected >= 0 ? rejected : null,
  };
}

/** Same seed always gives the same paper code, e.g. WQ-10-0312. */
export function paperCode(seed, grade) {
  let h = 5381;
  for (let i = 0; i < seed.length; i++) h = ((h << 5) + h + seed.charCodeAt(i)) >>> 0;
  return `WQ-${grade}-${String(h % 10000).padStart(4, '0')}`;
}
