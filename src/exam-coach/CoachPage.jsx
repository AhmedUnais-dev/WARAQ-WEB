// Exam Coach page wrapper: the zip's component plus this app's real data
// (syllabus, quiz accuracy, Firestore plan). Dashboard lazy-loads this file so
// the 130 KB syllabus and the coach bundle only download when opened.
//
// Persistence, two places on purpose:
//   • Chrome (IndexedDB, per signed-in uid) — the whole session: plan, question
//     sheet, paper metadata, open tab, ticked chapters, the actual PDF bytes.
//     This is what makes the plan survive tab switches and page changes.
//   • Firestore studyPlans/{uid} — unchanged: the plan only, which the reminder
//     cron and the nightly job read.
import { useCallback, useEffect, useMemo, useState } from 'react';
import ExamCoach from './ExamCoach.jsx';
import { loadLocalCoachSnapshot, saveLocalCoachSnapshot } from './localCoachStore.js';
import {
  buildCoachSubjects,
  generateCoachSheet,
  loadCoachState,
  saveCoachPlan,
  setCoachOvernight,
} from './coachData.js';

const LOADING_STYLE = { fontSize: '13.5px', color: 'var(--mute)', padding: '18px 0' };

export default function CoachPage({ user, stats }) {
  const uid = user?.uid || '';
  const grade = String(user?.grade || '10');
  const board = user?.board || 'BSEK';

  const [state, setState] = useState({ events: [], overnight: undefined });
  // The saved session is tagged with the uid it was read for, so "still
  // loading" is derived during render instead of set from inside an effect.
  const [saved, setSaved] = useState({ uid: null, session: null });

  useEffect(() => {
    let alive = true;
    loadCoachState(uid).then((s) => alive && setState(s));
    return () => { alive = false; };
  }, [uid]);

  // Read the saved session before the coach mounts, so a restored plan is the
  // first thing it sees instead of a flash of the setup screen.
  useEffect(() => {
    let alive = true;
    if (!uid) return () => { alive = false; };
    loadLocalCoachSnapshot(uid)
      .then((session) => {
        if (alive) setSaved({ uid, session: session && typeof session === 'object' ? session : null });
      })
      .catch((err) => {
        // Private mode, blocked storage, an old schema — starting fresh is fine.
        console.warn('[WARAQ] local coach restore failed:', err?.message || err);
        if (alive) setSaved({ uid, session: null });
      });
    return () => { alive = false; };
  }, [uid]);

  const restoring = Boolean(uid) && saved.uid !== uid;
  const snapshot = saved.uid === uid ? saved.session : null;

  // Writes are fire-and-forget: the screen already shows the change, and a
  // storage hiccup must never break the plan the student is looking at.
  const persist = useCallback(
    (patch) => {
      if (!uid) return;
      saveLocalCoachSnapshot(uid, { ...patch, grade }).catch((err) => {
        console.warn('[WARAQ] local coach save failed:', err?.message || err);
      });
    },
    [uid, grade],
  );

  const subjects = useMemo(() => buildCoachSubjects({ grade, stats }), [grade, stats]);

  if (restoring) return <div style={LOADING_STYLE}>Opening your saved coach session…</div>;

  return (
    <ExamCoach
      subjects={subjects}
      generateSheet={(plan) => generateCoachSheet({ grade, board, plan })}
      onPlanReady={({ plan }) => saveCoachPlan(uid, plan)}
      user={{ name: user?.name || 'Student' }}
      grade={grade}
      events={state.events}
      overnight={state.overnight}
      initialSnapshot={snapshot}
      onPersist={persist}
      onOvernightChange={(value) => {
        setState((s) => ({ ...s, overnight: value }));
        setCoachOvernight(uid, value);
      }}
    />
  );
}
