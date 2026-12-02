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

/** Lowercased, punctuation-free key so "Pak-Studies" and "pak studies" agree. */
const normKey = (s) => text(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const tokens = (s) => normKey(s).split(' ').filter(Boolean);

/**
 * Map a subject the agent wrote back onto the plan's own subject name.
 * The agent echoes syllabus names, but casing/punctuation/wording drift
 * ("Pakistan Studies" vs "Pak Studies") used to drop every question at once.
 * Returns null when nothing in the plan is plausibly the same subject —
 * an unknown subject must still be dropped, never guessed at.
 */
export function matchSubject(name, subjectOrder) {
  const wanted = text(name);
  if (!wanted) return null;
  if (subjectOrder.includes(wanted)) return wanted;

  const key = normKey(wanted);
  if (!key) return null;
  const exact = subjectOrder.find((s) => normKey(s) === key);
  if (exact) return exact;

  // Word overlap: "Pakistan Studies" vs "Pak Studies" share "studies".
  const want = tokens(wanted);
  if (want.length === 0) return null;
  let best = null;
  let bestScore = 0;
  for (const s of subjectOrder) {
    const have = tokens(s);
    if (have.length === 0) continue;
    const shared = want.filter((w) => have.includes(w)).length;
    if (shared === 0) continue;
    const score = shared / Math.min(want.length, have.length);
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return bestScore >= 0.5 ? best : null;
}

/** Rounds to the nearest 5 minutes, about 1.25 minutes per mark. */
export const minutesForMarks = (marks) => Math.max(MIN_TIME_MIN, Math.round((marks * 1.25) / 5) * 5);

export function normalizeSheet(raw, subjectOrder) {
  const order = Array.isArray(subjectOrder) ? subjectOrder : [];
  const rank = new Map(order.map((name, i) => [name, i]));
  // Resolve once per subject so a wording drift in the agent's reply still
  // lands on the plan's own name instead of dropping the whole paper.
  const resolved = new Map();
  const subjectOf = (name) => {
    if (!resolved.has(name)) resolved.set(name, matchSubject(name, order));
    return resolved.get(name);
  };
  const bySubject = (a, b) => (rank.get(a.subject) ?? Infinity) - (rank.get(b.subject) ?? Infinity);

  // Items dropped purely because no plan subject matched — surfaced in the
  // error message so an empty paper explains itself.
  let unmatched = 0;

  const shorts = (raw?.shorts ?? [])
    .map((s) => ({ subject: subjectOf(s?.subject), chapter: text(s?.chapter), q: text(s?.q), a: text(s?.a) }))
    .filter((s) => {
      if (!s.q || !s.a) return false;
      if (s.subject) return true;
      unmatched += 1;
      return false;
    })
    .sort(bySubject);

  const longs = (raw?.longs ?? [])
    .map((l) => ({
      subject: subjectOf(l?.subject),
      chapter: text(l?.chapter),
      parts: (l?.parts ?? [])
        .map((p) => ({ q: text(p?.q), a: text(p?.a), m: isMark(p?.m) ? p.m : DEFAULT_PART_MARKS }))
        .filter((p) => p.q && p.a),
    }))
    .filter((l) => {
      if (l.parts.length === 0) return false;
      if (l.subject) return true;
      unmatched += 1;
      return false;
    })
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
    // How many items were thrown away only because no plan subject matched.
    unmatched,
  };
}

/** Same seed always gives the same paper code, e.g. WQ-10-0312. */
export function paperCode(seed, grade) {
  let h = 5381;
  for (let i = 0; i < seed.length; i++) h = ((h << 5) + h + seed.charCodeAt(i)) >>> 0;
  return `WQ-${grade}-${String(h % 10000).padStart(4, '0')}`;
}
