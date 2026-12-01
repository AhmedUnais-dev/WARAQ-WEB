import { Switch } from './SetupView.jsx';

export function LogTab({ events, overnight, onOvernight }) {
  return (
    <div className="xc-log">
      <section className="xc-card">
        <h3 className="xc-card-title">What the coach changed</h3>
        <div className="xc-event is-next">
          <div className="xc-when">Tonight</div>
          <p>{overnight ? 'Will re-check your quizzes and update tomorrow.' : 'Overnight updates are off.'}</p>
        </div>
        {events.length === 0 && (
          <p className="xc-note">Nothing has changed yet. Edits made overnight will show up here.</p>
        )}
        {events.map((e) => (
          <div className="xc-event" key={`${e.when}-${e.text}`}>
            <div className="xc-when">{e.when}</div>
            <div>
              <p>{e.text}</p>
              {e.note && <small>{e.note}</small>}
            </div>
          </div>
        ))}
      </section>
      <div className="xc-side">
        <section className="xc-card">
          <div className="xc-row">
            <div>
              <b>Overnight updates</b>
              <span>The coach runs while you sleep.</span>
            </div>
            <Switch on={overnight} onChange={onOvernight} label="Overnight updates" />
          </div>
        </section>
        <section className="xc-card">
          <h3 className="xc-card-title">How it decides</h3>
          <p className="xc-note">
            A quiz under 50% moves a chapter earlier. A quiz over 80% moves it to the skim list. Every rewritten
            question is checked again.
          </p>
        </section>
      </div>
    </div>
  );
}
