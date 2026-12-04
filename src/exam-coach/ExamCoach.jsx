import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './ExamCoach.css';
import { buildPlan } from './planner.js';
import { normalizeSheet } from './sheet.js';
import { buildPaperMetadata } from './paperMetadata.js';
import { SetupView, MIN_HOURS, MAX_HOURS } from './SetupView.jsx';
import { WorkView, STEP_COUNT } from './WorkView.jsx';
import { ResultView } from './ResultView.jsx';

const STEP_MS = 900;
const REDUCED_STEP_MS = 250;
const OFFLINE_STEPS = 4; // quizzes, syllabus, ranking and timetable need no network
const DEFAULT_PICKED = 0; // nothing pre-selected — the student picks their subjects
const DEFAULT_VIEW = { tab: 'plan', ticked: [], dayNo: 1 };

/**
 * A snapshot restored from Chrome (IndexedDB) is untrusted input: it may come
 * from an older build, a half-written save, or another class. Use the plan only
 * when it belongs to this grade and still has the fields the views read.
 */
function restoredPlanFrom(snapshot, grade) {
  const plan = snapshot?.plan;
  if (!plan || String(snapshot?.grade ?? '') !== String(grade)) return null;
  if (!plan.input || !Array.isArray(plan.days) || plan.days.length === 0) return null;
  if (!Array.isArray(plan.bySubject) || !Array.isArray(plan.subjectOrder)) return null;
  return plan;
}

/** The stored sheet, only when it is a normalised sheet with questions in it. */
function restoredSheetFrom(snapshot, plan) {
  const sheet = snapshot?.sheet;
  if (!plan || !sheet) return null;
  if (!Array.isArray(sheet.shorts) || !Array.isArray(sheet.longs)) return null;
  if (!Number.isFinite(sheet.count) || sheet.count === 0) return null;
  return sheet;
}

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
 * @param {object}   [props.initialSnapshot] Saved Chrome session: { grade, plan, sheet, paperMetadata, viewState, pdfBlob }.
 * @param {Function} [props.onPersist]     (patch) => void. Saves the session in Chrome (IndexedDB).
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
  initialSnapshot,
  onPersist,
}) {
  // A saved session is restored on mount so returning to this page — or closing
  // the tab and coming back — shows the same plan, paper and PDF.
  const restoredPlan = useMemo(() => restoredPlanFrom(initialSnapshot, grade), [initialSnapshot, grade]);
  const restoredSheet = useMemo(() => restoredSheetFrom(initialSnapshot, restoredPlan), [initialSnapshot, restoredPlan]);
  const restoredReady = Boolean(restoredPlan && restoredSheet);
  const restoredPicked = useMemo(() => {
    if (!restoredPlan) return null;
    return restoredPlan.bySubject
      .filter((s) => s.study > 0 && subjects.some((x) => x.name === s.name && x.chapters.length > 0))
      .map((s) => s.name);
  }, [restoredPlan, subjects]);

  const [days, setDays] = useState(() => restoredPlan?.input.days ?? 3);
  const [hours, setHours] = useState(() => restoredPlan?.input.hours ?? 4);
  const [picked, setPicked] = useState(() =>
    restoredPicked ??
    subjects.filter((s) => s.chapters.length > 0).slice(0, DEFAULT_PICKED).map((s) => s.name),
  );
  const [overnightLocal, setOvernightLocal] = useState(true);
  const [stage, setStage] = useState(() => (restoredReady ? 'done' : 'setup'));
  const [setupError, setSetupError] = useState('');
  const [plan, setPlan] = useState(() => restoredPlan);
  const [sheet, setSheet] = useState(() => restoredSheet);
  const [step, setStep] = useState(() => (restoredReady ? STEP_COUNT : 0));
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [viewState, setViewState] = useState(() => initialSnapshot?.viewState || DEFAULT_VIEW);
  const [paperMetadata, setPaperMetadata] = useState(() => (restoredReady ? initialSnapshot?.paperMetadata || null : null));
  const [pdfBlob, setPdfBlob] = useState(() => (restoredReady ? initialSnapshot?.pdfBlob || null : null));
  const [pdfError, setPdfError] = useState('');
  const userName = user?.name ?? '';

  // A session saved before the metadata existed (or with it missing) still gets
  // a correct paper: it is derived from the plan and sheet it already has.
  const metadata = useMemo(
    () =>
      paperMetadata ||
      (plan && sheet
        ? buildPaperMetadata({ plan, sheet, user: { name: userName }, grade, footerNote })
        : null),
    [paperMetadata, plan, sheet, userName, grade, footerNote],
  );

  // Latest callbacks, so a new function identity from the parent never restarts a run.
  const generateRef = useRef(generateSheet);
  const readyRef = useRef(onPlanReady);
  const persistRef = useRef(onPersist);
  // Values the paper needs but that must not restart a run when they change.
  const paperContextRef = useRef({ userName: user?.name ?? '', grade, footerNote });
  useEffect(() => {
    generateRef.current = generateSheet;
    readyRef.current = onPlanReady;
    persistRef.current = onPersist;
    paperContextRef.current = { userName: user?.name ?? '', grade, footerNote };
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
      const nextPlan = buildPlan({ days, hours, subjects: chosen });
      setPlan(nextPlan);
      setSheet(null);
      setStep(0);
      setError('');
      setSetupError('');
      setStage('work');
      // Keep the setup the student just chose even if the agent then fails:
      // returning to this page brings back their days/hours/subjects.
      setPaperMetadata(null);
      setPdfBlob(null);
      setPdfError('');
      setViewState(DEFAULT_VIEW);
      persistRef.current?.({ plan: nextPlan, sheet: null, paperMetadata: null, pdfBlob: null, viewState: DEFAULT_VIEW });
    } catch (e) {
      setSetupError(e.message);
    }
  };

  const retry = () => {
    setStep(0);
    setError('');
    setPdfBlob(null);
    setPdfError('');
    setAttempt((n) => n + 1);
  };

  // The tab, the ticked chapters and the visible day are part of "my plan" —
  // they are saved as they change, not only when the page is left.
  const handleViewChange = useCallback((next) => {
    setViewState(next);
    persistRef.current?.({ viewState: next });
  }, []);

  // The PDF is rendered once, off-screen, and handed to Chrome with the session.
  // Download then works instantly on return, without rebuilding it.
  const handlePdfReady = useCallback((blob) => {
    setPdfBlob(blob);
    setPdfError('');
    persistRef.current?.({ pdfBlob: blob });
  }, []);

  const handlePdfError = useCallback((err) => {
    setPdfBlob(null);
    setPdfError(err?.message || 'The saved PDF could not be prepared.');
  }, []);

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
        // Everything about the finished paper is saved together, so a restored
        // session can print and download without asking the agent again.
        const context = paperContextRef.current;
        const metadata = buildPaperMetadata({
          plan,
          sheet: ready,
          user: { name: context.userName },
          grade: context.grade,
          footerNote: context.footerNote,
        });
        setPaperMetadata(metadata);
        setViewState(DEFAULT_VIEW);
        setPdfBlob(null);
        setPdfError('');
        persistRef.current?.({ plan, sheet: ready, paperMetadata: metadata, pdfBlob: null, viewState: DEFAULT_VIEW });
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
          viewState={viewState}
          onViewChange={handleViewChange}
          paperMetadata={metadata}
          pdfBlob={pdfBlob}
          pdfError={pdfError}
          onPdfReady={handlePdfReady}
          onPdfError={handlePdfError}
        />
      )}
    </div>
  );
}
