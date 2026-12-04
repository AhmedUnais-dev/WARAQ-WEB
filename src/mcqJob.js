// A quiz generation that outlives the MCQ tab.
//
// MCQPractice lives inside the dashboard's view switch, so opening another tab
// unmounts it and every bit of generation state died with the component: the
// student came back to an empty setup screen and the questions already paid for
// were gone. The run now reports here, outside React, so a remount can pick the
// run back up — either its live progress or the finished quiz.
//
// Deliberately in-memory only: a reload is a fresh start, and a stale run from
// yesterday must never reappear.

let job = null;
const subscribers = new Set();

const emit = () => {
  for (const fn of subscribers) fn(job);
};

/** The current run, or null when there is none. */
export function getJob() {
  return job;
}

/** Observe the run. Fires on every progress tick; returns the unsubscriber. */
export function subscribeJob(fn) {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

/** Begin a run. */
export function startJob(init) {
  job = { status: 'running', ...init };
  emit();
  return job;
}

/** Report progress or state on the running job. No-op if it is gone. */
export function patchJob(patch) {
  if (!job) return;
  job = { ...job, ...patch };
  emit();
}

/**
 * Take the finished quiz and forget the run, so leaving the quiz screen later
 * does not resurrect it. Returns the job for the caller to adopt.
 */
export function consumeJob() {
  const taken = job;
  job = null;
  emit();
  return taken;
}

/** Throw the run away (cancel, error, different account). */
export function clearJob() {
  if (!job) return;
  job = null;
  emit();
}
