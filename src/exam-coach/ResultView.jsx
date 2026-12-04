import { useMemo, useState } from 'react';
import { PlanTab } from './PlanTab.jsx';
import { SkipTab } from './SkipTab.jsx';
import { SheetTab } from './SheetTab.jsx';
import { LogTab } from './LogTab.jsx';
import PaperPdfBuilder from './PaperPdfBuilder.jsx';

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

export function ResultView({
  plan,
  sheet,
  user,
  grade,
  events,
  overnight,
  onOvernight,
  onReset,
  footerNote,
  viewState,
  onViewChange,
  paperMetadata,
  pdfBlob,
  pdfError,
  onPdfReady,
  onPdfError,
}) {
  // A restored tab name could predate a rename — fall back to Plan.
  const [tab, setTab] = useState(() =>
    TABS.some(([id]) => id === viewState?.tab) ? viewState.tab : 'plan',
  );
  const [ticked, setTicked] = useState(() => new Set(viewState?.ticked || []));
  const [dayNo, setDayNo] = useState(viewState?.dayNo || 1);
  const pdfPaperProps = useMemo(
    () => paperMetadata ? { ...paperMetadata, sheet } : null,
    [paperMetadata, sheet],
  );
  const saveView = (next) => onViewChange?.(next);
  const selectTab = (nextTab) => {
    setTab(nextTab);
    saveView({ tab: nextTab, ticked: [...ticked], dayNo });
  };
  const selectDay = (nextDay) => {
    setDayNo(nextDay);
    saveView({ tab, ticked: [...ticked], dayNo: nextDay });
  };
  const toggleTick = (id) => {
    const next = new Set(ticked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setTicked(next);
    saveView({ tab, ticked: [...next], dayNo });
  };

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
            onClick={() => selectTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="xc-fade" key={tab} role="tabpanel">
        {tab === 'plan' && <PlanTab plan={plan} ticked={ticked} onTick={toggleTick} dayNo={dayNo} onDayChange={selectDay} />}
        {tab === 'skip' && <SkipTab plan={plan} />}
        {tab === 'sheet' && (
          <SheetTab
            plan={plan}
            sheet={sheet}
            user={user}
            grade={grade}
            footerNote={footerNote}
            paperMetadata={paperMetadata}
            pdfBlob={pdfBlob}
            pdfError={pdfError}
          />
        )}
        {tab === 'log' && <LogTab events={events} overnight={overnight} onOvernight={onOvernight} />}
      </div>
      {pdfPaperProps && !pdfBlob && !pdfError && (
        <PaperPdfBuilder paperProps={pdfPaperProps} onReady={onPdfReady} onError={onPdfError} />
      )}
    </>
  );
}
