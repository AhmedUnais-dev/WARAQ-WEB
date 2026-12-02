import { ArrowIcon } from './icons.jsx';

export const DAY_OPTIONS = [1, 2, 3, 5, 7];
export const MIN_HOURS = 2;
export const MAX_HOURS = 8;

const HOW_IT_WORKS = [
  ['Reads your past quizzes', 'Finds the chapters you keep missing.'],
  ['Decides what to study and skip', 'Heavy marks first, weak subjects first.'],
  ['Builds a timetable', 'Study, practice and breaks for every day.'],
  ['Writes and checks questions', 'A second agent re-solves each answer.'],
];

export function Switch({ on, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`xc-switch${on ? ' is-on' : ''}`}
      onClick={() => onChange(!on)}
    >
      <i />
    </button>
  );
}

export function SetupView({ subjects, days, hours, picked, error, overnight, onDays, onHours, onToggle, onOvernight, onStart }) {
  const ready = picked.length > 0;
  return (
    <>
      <p className="xc-lede">
        Tell the coach when your exam is. It builds your days, picks what to study and what to skip, then writes a
        question sheet and checks every answer.
      </p>
      <div className="xc-setup xc-fade">
        <section className="xc-form">
          <div className="xc-sent">
            <span className="xc-hand xc-hand--full">My exam is in</span>
            <span className="xc-seg" role="group" aria-label="Days until the exam">
              {DAY_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={days === n ? 'is-on' : ''}
                  aria-pressed={days === n}
                  onClick={() => onDays(n)}
                >
                  {n}
                </button>
              ))}
            </span>
            <span className="xc-hand">{days === 1 ? 'day.' : 'days.'}</span>
          </div>

          <div className="xc-sent">
            <span className="xc-hand">I can study</span>
            <span className="xc-stepper">
              <button type="button" aria-label="Fewer hours" disabled={hours <= MIN_HOURS} onClick={() => onHours(hours - 1)}>
                &minus;
              </button>
              <b>
                {hours}
                <small> h</small>
              </b>
              <button type="button" aria-label="More hours" disabled={hours >= MAX_HOURS} onClick={() => onHours(hours + 1)}>
                +
              </button>
            </span>
            <span className="xc-hand">a day.</span>
          </div>

          <div className="xc-sent xc-sent--last">
            <span className="xc-hand">I need to cover</span>
            <div className="xc-chips" role="group" aria-label="Subjects">
              {subjects.map((s) => {
                const empty = s.chapters.length === 0;
                const on = picked.includes(s.name);
                return (
                  <button
                    key={s.name}
                    type="button"
                    className={`xc-chip${on ? ' is-on' : ''}`}
                    style={{ '--c': s.color }}
                    aria-pressed={on}
                    disabled={empty}
                    title={empty ? 'Syllabus not added yet' : undefined}
                    onClick={() => onToggle(s.name)}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          </div>

          <button type="button" className="xc-go" disabled={!ready} onClick={onStart}>
            {ready ? (
              <>
                Build my {days}-day plan <ArrowIcon />
              </>
            ) : (
              'Pick a subject to start'
            )}
          </button>
          <p className="xc-hint" role={error ? 'alert' : undefined}>
            {error ||
              (ready
                ? `About ${hours * days} study hours across ${picked.length} subject${picked.length > 1 ? 's' : ''}.`
                : 'Pick at least one subject.')}
          </p>
        </section>

        <div>
          <section className="xc-card">
            <h3 className="xc-card-title">What happens next</h3>
            <ol className="xc-next">
              {HOW_IT_WORKS.map(([title, note], i) => (
                <li key={title}>
                  <i>{i + 1}</i>
                  <span>
                    {title}
                    <small>{note}</small>
                  </span>
                </li>
              ))}
            </ol>
          </section>
          <section className="xc-card xc-night">
            <div className="xc-row">
              <div>
                <b>Keeps working overnight</b>
                <span>Updates tomorrow&rsquo;s plan from your latest quizzes.</span>
              </div>
              <Switch on={overnight} onChange={onOvernight} label="Overnight updates" />
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
