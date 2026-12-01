// Glue between the zip's Exam Coach component and WARAQ (new file — the zip's
// own files stay untouched). It supplies the three things ExamCoach needs:
//   subjects      — the real syllabus (data/waraq-syllabus.json) for this class
//   generateSheet — POST /api/coach (server writes + checks the paper)
//   persistence   — studyPlans/{uid} (the reminder + nightly job read this)
//
// Syllabus rules (do not improvise elsewhere):
//   quality "ready"  -> chapters listed and pickable
//   quality other    -> chapters: [] (the setup screen shows a disabled chip)
//   weightsOk false  -> weight: null (planner ranks by syllabus order instead)
//   weightsOk true   -> weight = chapter.marksWeight (share of the paper)

import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, getAuthIdToken } from '../firebase.js';
import syllabus from '../../data/waraq-syllabus.json';
import { toStoredPlan } from './planner.js';

// Same palette the sidebar and Home use, so a subject keeps its colour.
const SUBJECT_COLORS = {
  Mathematics: '#F59E0B',
  Physics: '#7C5CFF',
  Chemistry: '#16A34A',
  Biology: '#14B8A6',
  English: '#E5384D',
  Urdu: '#EC4899',
  'Pakistan Studies': '#06B6D4',
  Islamiyat: '#8B5CF6',
  'Computer Science': '#3B82F6',
  'General Science': '#0EA5E9',
  'General Mathematics': '#F97316',
  Sindhi: '#8A6A3D',
  Economics: '#10B981',
  Statistics: '#F97316',
};

// Core subjects first, then the rest in syllabus order — the setup screen
// defaults to the first three pickable subjects.
const ORDER = [
  'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science',
  'English', 'Urdu', 'Islamiyat', 'Pakistan Studies',
  'General Mathematics', 'General Science', 'Sindhi',
];

const FALLBACK_COLOR = '#64748B';
const str = (v) => (typeof v === 'string' ? v.trim() : '');

/**
 * ExamCoach's `subjects` prop from the repo syllabus for one class.
 * @param {object} opts
 * @param {string} opts.grade "9".."12"
 * @param {object} [opts.stats] per-subject accuracy from getSubjectStats
 */
export function buildCoachSubjects({ grade, stats }) {
  const cls = Number(grade);
  const rows = (Array.isArray(syllabus) ? syllabus : []).filter((e) => Number(e?.class) === cls);
  const rank = (name) => {
    const i = ORDER.indexOf(name);
    return i === -1 ? ORDER.length : i;
  };
  rows.sort((a, b) => rank(a.subject) - rank(b.subject) || String(a.subject).localeCompare(String(b.subject)));

  return rows.map((entry) => {
    const ready = entry.quality === 'ready';
    const chapters = ready
      ? (Array.isArray(entry.chapters) ? entry.chapters : [])
          .filter((c) => str(c?.title))
          .map((c) => ({
            title: str(c.title),
            weight: entry.weightsOk && Number.isFinite(c?.marksWeight) ? c.marksWeight : null,
          }))
      : [];
    return {
      name: str(entry.subject),
      color: SUBJECT_COLORS[str(entry.subject)] || FALLBACK_COLOR,
      score: Number.isFinite(stats?.[entry.subject]) ? stats[entry.subject] : undefined,
      chapters,
    };
  });
}

/** POST /api/coach — returns { shorts, longs, meta }. Throws a readable error. */
export async function generateCoachSheet({ grade, board, plan }) {
  const token = await getAuthIdToken();
  if (!token) throw new Error('Sign in to let the coach write your paper.');

  const res = await fetch('/api/coach', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    // Only the fields the route reads — never the whole profile.
    body: JSON.stringify({ grade, board, plan: { study: plan?.study || [] } }),
    signal: AbortSignal.timeout(55000),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 429) throw new Error(data?.error || 'You have made too many sheets this hour. Try again later.');
    if (res.status === 401) throw new Error('Your session expired. Sign in again to keep working with the coach.');
    throw new Error(data?.error || 'The coach could not write your paper right now. Try again.');
  }
  return data;
}

/** Load the stored plan: { events, overnight, hasPlan }. Missing doc is fine. */
export async function loadCoachState(uid) {
  if (!uid) return { events: [], overnight: undefined, hasPlan: false };
  try {
    const snap = await getDoc(doc(db, 'studyPlans', uid));
    if (!snap.exists()) return { events: [], overnight: undefined, hasPlan: false };
    const d = snap.data() || {};
    return {
      events: Array.isArray(d.events) ? d.events : [],
      overnight: typeof d.overnight === 'boolean' ? d.overnight : undefined,
      hasPlan: true,
    };
  } catch (err) {
    console.warn('[WARAQ] loadCoachState failed:', err?.code || err?.message || err);
    return { events: [], overnight: undefined, hasPlan: false };
  }
}

/**
 * Persist the plan the coach just built (INTEGRATE step: toStoredPlan →
 * studyPlans/{uid}). Merge keeps the Agent-log events the nightly job wrote.
 */
export async function saveCoachPlan(uid, plan) {
  if (!uid || !plan) return;
  try {
    await setDoc(doc(db, 'studyPlans', uid), toStoredPlan(plan), { merge: true });
  } catch (err) {
    // The paper is already on screen — a rules/network hiccup here must not
    // break the result view.
    console.warn('[WARAQ] saveCoachPlan failed:', err?.code || err?.message || err);
  }
}

/** Overnight switch → studyPlans/{uid}.overnight (the reminder job reads it). */
export async function setCoachOvernight(uid, value) {
  if (!uid) return;
  try {
    await setDoc(doc(db, 'studyPlans', uid), { overnight: !!value }, { merge: true });
  } catch (err) {
    console.warn('[WARAQ] setCoachOvernight failed:', err?.code || err?.message || err);
  }
}
