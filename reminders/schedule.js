/**
 * Decides whether a student gets a reminder today, and which one.
 * Pure functions: no Firestore, no email, no clock. Everything comes in as arguments.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;
export const PKT_OFFSET_MS = 5 * 60 * 60 * 1000; // Pakistan Standard Time, no DST
export const MIN_GAP_MS = 20 * 60 * 60 * 1000; // never more than one email a day

/** Higher rank means a stronger nudge. A student gets each rank at most once per absence. */
const RANK = { miss1: 1, miss3: 2, miss7: 3, exam: 4 };

/** Calendar day number in Pakistan time. */
export const dayNumber = (ms) => Math.floor((ms + PKT_OFFSET_MS) / DAY_MS);

const isMs = (n) => typeof n === 'number' && Number.isFinite(n);

/**
 * @param {object}  p
 * @param {number}  p.now            ms since epoch
 * @param {number}  p.lastActiveAt   ms since epoch of the last quiz or visit
 * @param {{kind: string, at: number}|null} p.lastReminder
 * @param {number|null} p.examDay    dayNumber of the exam, or null if there is no live plan
 * @param {boolean} p.optedOut
 * @returns {'miss1'|'miss3'|'miss7'|'exam'|null}
 */
export function pickReminder({ now, lastActiveAt, lastReminder, examDay, optedOut }) {
  if (optedOut || !isMs(now) || !isMs(lastActiveAt) || lastActiveAt > now) return null;

  const idleDays = dayNumber(now) - dayNumber(lastActiveAt);
  if (idleDays < 1) return null;

  const daysToExam = isMs(examDay) ? examDay - dayNumber(now) : null;
  if (daysToExam === 0) return null; // exam day: leave them alone

  // Only reminders sent since the student last came back count against them.
  const sent = lastReminder && isMs(lastReminder.at) && lastReminder.at > lastActiveAt ? lastReminder : null;
  if (sent && now - sent.at < MIN_GAP_MS) return null;
  if (sent?.kind === 'miss7') return null; // the last note was sent: stay quiet until they return

  let kind = idleDays >= 7 ? 'miss7' : idleDays >= 3 ? 'miss3' : 'miss1';
  if (daysToExam !== null && daysToExam >= 1 && daysToExam <= 2) kind = 'exam';

  const alreadySent = sent ? (RANK[sent.kind] ?? 0) : 0;
  return RANK[kind] > alreadySent ? kind : null;
}
