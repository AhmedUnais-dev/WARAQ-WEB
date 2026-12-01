import { CheckIcon } from './icons.jsx';

export const STEP_COUNT = 7;
const GHOST_ROWS = 5;

const STEP_TITLES = [
  'Reading your last quizzes',
  'Opening the syllabus',
  'Choosing what matters',
  'Building the timetable',
  'Writing questions',
  'A second agent checks every answer',
  'Saving your plan',
];

function stepDetail(i, plan, sheet) {
  const { input } = plan;
  switch (i) {
    case 0: {
      if (!plan.hasScores) return 'No quiz history yet. Starting neutral.';
      const weakest = plan.bySubject[0];
      return `Weakest subject first: ${weakest.name}`;
    }
    case 1:
      return `${plan.totalChapters} chapters in ${plan.bySubject.length} subject${plan.bySubject.length > 1 ? 's' : ''}`;
    case 2:
      return `Studying ${plan.study.length}, skimming ${plan.skim.length}`;
    case 3:
      return `${input.days} day${input.days > 1 ? 's' : ''} × ${input.hours} h, a break after each practice block`;
    case 4:
      return sheet ? `${sheet.count} questions drafted` : '';
    case 5:
      if (!sheet) return '';
      return sheet.rejected ? `Re-solved every answer, rewrote ${sheet.rejected}` : 'Re-solved every answer, none needed a rewrite';
    default:
      return 'Plan ready';
  }
}

export function WorkView({ plan, sheet, step, error, onCancel, onRetry }) {
  const filled = step >= 4;
  const checked = step >= 6;
  return (
    <div className="xc-work xc-fade">
      <section className="xc-card">
        <div className="xc-wh">
          <h3 className="xc-card-title">{error ? 'The coach hit a problem' : 'The coach is working'}</h3>
          <span>
            {Math.min(step, STEP_COUNT)} of {STEP_COUNT}
          </span>
        </div>
        <div
          className="xc-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={STEP_COUNT}
          aria-valuenow={Math.min(step, STEP_COUNT)}
          aria-label="Plan progress"
        >
          <i style={{ width: `${(Math.min(step, STEP_COUNT) / STEP_COUNT) * 100}%` }} />
        </div>

        {error ? (
          <div className="xc-error" role="alert">
            <p>{error}</p>
            <div className="xc-error-actions">
              <button type="button" className="xc-btn" onClick={onRetry}>
                Try again
              </button>
              <button type="button" className="xc-link" onClick={onCancel}>
                Back to setup
              </button>
            </div>
          </div>
        ) : (
          <>
            <ol className="xc-trace" aria-live="polite">
              {STEP_TITLES.map((title, i) => {
                const state = i < step ? 'is-done' : i === step ? 'is-active' : '';
                return (
                  <li key={title} className={`xc-step ${state}`}>
                    <span className="xc-step-n">{i < step ? <CheckIcon /> : i + 1}</span>
                    <div>
                      <b>{title}</b>
                      {i < step && <code>{stepDetail(i, plan, sheet)}</code>}
                    </div>
                  </li>
                );
              })}
            </ol>
            <button type="button" className="xc-link" onClick={onCancel}>
              Cancel
            </button>
          </>
        )}
      </section>

      <section className={`xc-ghost${filled ? ' is-filled' : ''}${checked ? ' is-checked' : ''}`} aria-hidden="true">
        <h3 className="xc-card-title">
          Your plan, taking shape
          <small>
            <CheckIcon />
            checked
          </small>
        </h3>
        {plan.days.map((day) => {
          const blocks = day.groups.flatMap((g) => g.blocks).slice(0, GHOST_ROWS);
          return (
            <div className="xc-ghost-day" key={day.n}>
              <span className="xc-label">
                Day {day.n}
                {day.kind === 'final' ? ' · final' : ''}
              </span>
              {blocks.map((b, i) => (
                <div
                  key={`${b.start}-${i}`}
                  className={`xc-ghost-row${b.type === 'Break' ? ' is-break' : ''}`}
                  style={{ '--c': b.color || 'var(--xc-indigo)' }}
                >
                  {b.title}
                </div>
              ))}
            </div>
          );
        })}
      </section>
    </div>
  );
}
