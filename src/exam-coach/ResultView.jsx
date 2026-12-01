import { useState } from 'react';
import { PlanTab } from './PlanTab.jsx';
import { SkipTab } from './SkipTab.jsx';
import { SheetTab } from './SheetTab.jsx';
import { LogTab } from './LogTab.jsx';

const TABS = [
  ['plan', 'Plan'],
  ['skip', 'What to skip'],
  ['sheet', 'Question sheet'],
  ['log', 'Agent log'],
];

function Summary({ plan, sheet }) {
  const { input, study, totalChapters, marksCovered, bySubject } = plan;
  const shown = bySubject.filter((s) => s.study > 0);
  return (
    <section className="xc-card xc-sum xc-fade">
      <div>
        <div className="xc-big">
          {marksCovered !== null ? (
            <>
              {marksCovered}%<small>of likely marks covered</small>
            </>
          ) : (
            <>
              {study.length} of {totalChapters}
              <small>chapters covered</small>
            </>
          )}
        </div>
        <div className="xc-cov" role="img" aria-label={shown.map((s) => `${s.name}: ${s.study}`).join(', ')}>
          {shown.map((s) => (
            <i key={s.name} style={{ '--c': s.color, flex: s.study }} />
          ))}
        </div>
        <ul className="xc-legend">
          {shown.map((s) => (
            <li key={s.name} style={{ '--c': s.color }}>
              <s />
              {s.name}: {s.study}
            </li>
          ))}
        </ul>
      </div>
      <div className="xc-facts">
        <div>
          <b>
            {study.length}
            <small> / {totalChapters}</small>
          </b>
          <span>Chapters to study</span>
        </div>
        <div>
          <b>{input.hours * input.days} h</b>
          <span>Study time</span>
        </div>
        <div>
          <b>{sheet.count}</b>
          <span>Questions written</span>
        </div>
      </div>
    </section>
  );
}

export function ResultView({ plan, sheet, user, grade, events, overnight, onOvernight, onReset, footerNote }) {
  const [tab, setTab] = useState('plan');
  const [ticked, setTicked] = useState(() => new Set());
  const toggleTick = (id) =>
    setTicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const subjectNames = plan.bySubject.map((s) => s.name).join(', ');
  return (
    <>
      <div className="xc-rh xc-fade">
        <div>
          <h2>Your {plan.input.days}-day plan</h2>
          <p>
            {subjectNames} &middot; Class {grade}
          </p>
        </div>
        <button type="button" className="xc-btn" onClick={onReset}>
          Change setup
        </button>
      </div>
      <Summary plan={plan} sheet={sheet} />
      <div className="xc-tabs" role="tablist">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'is-on' : ''}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="xc-fade" key={tab} role="tabpanel">
        {tab === 'plan' && <PlanTab plan={plan} ticked={ticked} onTick={toggleTick} />}
        {tab === 'skip' && <SkipTab plan={plan} />}
        {tab === 'sheet' && <SheetTab plan={plan} sheet={sheet} user={user} grade={grade} footerNote={footerNote} />}
        {tab === 'log' && <LogTab events={events} overnight={overnight} onOvernight={onOvernight} />}
      </div>
    </>
  );
}
