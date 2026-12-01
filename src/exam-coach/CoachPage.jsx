// Exam Coach page wrapper: the zip's component plus this app's real data
// (syllabus, quiz accuracy, Firestore plan). Dashboard lazy-loads this file so
// the 130 KB syllabus and the coach bundle only download when opened.
import { useEffect, useMemo, useState } from 'react';
import ExamCoach from './ExamCoach.jsx';
import {
  buildCoachSubjects,
  generateCoachSheet,
  loadCoachState,
  saveCoachPlan,
  setCoachOvernight,
} from './coachData.js';

export default function CoachPage({ user, stats }) {
  const uid = user?.uid || '';
  const grade = String(user?.grade || '10');
  const board = user?.board || 'BSEK';

  const [state, setState] = useState({ events: [], overnight: undefined });
  useEffect(() => {
    let alive = true;
    loadCoachState(uid).then((s) => alive && setState(s));
    return () => { alive = false; };
  }, [uid]);

  const subjects = useMemo(
    () => buildCoachSubjects({ grade, stats }),
    [grade, stats],
  );

  return (
    <ExamCoach
      subjects={subjects}
      generateSheet={(plan) => generateCoachSheet({ grade, board, plan })}
      onPlanReady={({ plan }) => saveCoachPlan(uid, plan)}
      user={{ name: user?.name || 'Student' }}
      grade={grade}
      events={state.events}
      overnight={state.overnight}
      onOvernightChange={(value) => {
        setState((s) => ({ ...s, overnight: value }));
        setCoachOvernight(uid, value);
      }}
    />
  );
}
