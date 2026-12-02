import { useEffect, useMemo, useRef, useState } from 'react';
import './ExamCoach.css';
import { buildPlan } from './planner.js';
import { normalizeSheet } from './sheet.js';
import { SetupView, MIN_HOURS, MAX_HOURS } from './SetupView.jsx';
import { WorkView, STEP_COUNT } from './WorkView.jsx';
import { ResultView } from './ResultView.jsx';

const STEP_MS = 900;
const REDUCED_STEP_MS = 250;
const OFFLINE_STEPS = 4; // quizzes, syllabus, ranking and timetable need no network
const DEFAULT_PICKED = 0; // nothing pre-selected — the student picks their subjects

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Exam Coach page.
 *
 * @param {object}   props
 * @param {Array}    props.subjects        [{ name, color, score?, chapters: [{ title, weight? }] }]
 * @param {Function} props.generateSheet   async (plan) => raw sheet. See sheet.js for the shape.
 * @param {Function} [props.onPlanReady]   ({ plan, sheet }) => void. Persist the plan here.
 * @param {object}   [props.user]          { name }
 * @param {string}   [props.grade]         "10". Used in the paper title and code.
 * @param {Array}    [props.events]        [{ when, text, note }] shown in the Agent log tab.
 * @param {boolean}  [props.overnight]     Controlled value of the overnight switch.
 * @param {Function} [props.onOvernightChange]
 * @param {string}   [props.footerNote]    Optional text in the paper footer.
 */
export default function ExamCoach({
  subjects,
  generateSheet,
  onPlanReady,
  user,
  grade = '10',
  events = [],
  overnight,
  onOvernightChange,
  footerNote,
}) {
  const [days, setDays] = useState(3);
  const [hours, setHours] = useState(4);
  const [picked, setPicked] = useState(() =>
    subjects.filter((s) => s.chapters.length > 0).slice(0, DEFAULT_PICKED).map((s) => s.name),
  );
  const [overnightLocal, setOvernightLocal] = useState(true);
  const [stage, setStage] = useState('setup');
  const [setupError, setSetupError] = useState('');
  const [plan, setPlan] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  // Latest callbacks, so a new function identity from the parent never restarts a run.
  const generateRef = useRef(generateSheet);
  const readyRef = useRef(onPlanReady);
  useEffect(() => {
    generateRef.current = generateSheet;
    readyRef.current = onPlanReady;
  });

  const pickedNames = useMemo(
    () => picked.filter((name) => subjects.some((s) => s.name === name && s.chapters.length > 0)),
    [picked, subjects],
  );

  // If a picked subject later becomes disabled or disappears (grade or
  // syllabus change), drop it from the selection — not only from the view.
  useEffect(() => {
    setPicked((list) => {
      const kept = list.filter((name) => subjects.some((s) => s.name === name && s.chapters.length > 0));
      return kept.length === list.length ? list : kept;
    });
  }, [subjects]);

  const isOvernight = overnight ?? overnightLocal;
  const setOvernight = (value) => {
    setOvernightLocal(value);
    onOvernightChange?.(value);
  };

  const toggleSubject = (name) =>
    setPicked((list) => (list.includes(name) ? list.filter((n) => n !== name) : [...list, name]));

  const start = () => {
    try {
      const chosen = subjects.filter((s) => pickedNames.includes(s.name));
      setPlan(buildPlan({ days, hours, subjects: chosen }));
      setSheet(null);
      setStep(0);
      setError('');
      setSetupError('');
      setStage('work');
    } catch (e) {
      setSetupError(e.message);
    }
  };

  const retry = () => {
    setStep(0);
    setError('');
    setAttempt((n) => n + 1);
  };

  // Runs while the work screen is open: animates the offline steps and asks the agent for the sheet.
  useEffect(() => {
    if (stage !== 'work' || !plan) return undefined;
    let cancelled = false;
    const timers = [];
    const later = (fn, ms) => timers.push(setTimeout(() => !cancelled && fn(), ms));
    const stepMs = prefersReducedMotion() ? REDUCED_STEP_MS : STEP_MS;

    for (let i = 1; i <= OFFLINE_STEPS; i++) later(() => setStep(i), i * stepMs);
    const minimumWait = new Promise((resolve) => later(resolve, OFFLINE_STEPS * stepMs));

    Promise.resolve()
      .then(() => generateRef.current(plan))
      .then((raw) => Promise.all([normalizeSheet(raw, plan.subjectOrder), minimumWait]))
      .then(([ready]) => {
        if (cancelled) return;
        if (ready.count === 0) {
          // Say which way the paper became empty instead of a dead-end message.
          throw new Error(
            ready.unmatched > 0
              ? `The coach wrote ${ready.unmatched} question${
                  ready.unmatched === 1 ? '' : 's'
                } for subjects that are not in your plan, so none could be used. Try building the plan again.`
              : 'The coach did not return any usable questions.',
          );
        }
        setSheet(ready);
        setStep(OFFLINE_STEPS + 1);
        later(() => setStep(OFFLINE_STEPS + 2), stepMs * 0.7);
        later(() => setStep(STEP_COUNT), stepMs * 1.4);
        later(() => {
          readyRef.current?.({ plan, sheet: ready });
          setStage('done');
        }, stepMs * 2);
      })
      .catch((e) => {
        if (!cancelled) setError(e?.message || 'Something went wrong while writing the questions.');
      });

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [stage, plan, attempt]);

  return (
    <div className="xc">
      {/* No in-page header: the Dashboard top bar already renders the page
          title (INTEGRATE step 2 — the xc-head block was deleted for that). */}

      {stage === 'setup' && (
        <SetupView
          subjects={subjects}
          days={days}
          hours={hours}
          picked={pickedNames}
          error={setupError}
          overnight={isOvernight}
          onDays={setDays}
          onHours={(h) => setHours(Math.min(MAX_HOURS, Math.max(MIN_HOURS, h)))}
          onToggle={toggleSubject}
          onOvernight={setOvernight}
          onStart={start}
        />
      )}

      {stage === 'work' && plan && (
        <WorkView
          plan={plan}
          sheet={sheet}
          step={step}
          error={error}
          onCancel={() => setStage('setup')}
          onRetry={retry}
        />
      )}

      {stage === 'done' && plan && sheet && (
        <ResultView
          plan={plan}
          sheet={sheet}
          user={user}
          grade={grade}
          events={events}
          overnight={isOvernight}
          onOvernight={setOvernight}
          onReset={() => setStage('setup')}
          footerNote={footerNote}
        />
      )}
    </div>
  );
}
