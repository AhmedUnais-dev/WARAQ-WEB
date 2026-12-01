import { skimReason } from './planner.js';

function Group({ subject, color, children }) {
  return (
    <div className="xc-subgroup" style={{ '--c': color }}>
      <h4>{subject}</h4>
      <div className="xc-list">{children}</div>
    </div>
  );
}

function Column({ title, chapters, plan, renderItem, empty }) {
  return (
    <div>
      <h3 className="xc-col-title">
        {title} <span className="xc-pill">{chapters.length}</span>
      </h3>
      {chapters.length === 0 && <p className="xc-note">{empty}</p>}
      {plan.bySubject.map((s) => {
        const items = chapters.filter((c) => c.subject === s.name);
        return items.length > 0 ? (
          <Group key={s.name} subject={s.name} color={s.color}>
            {items.map(renderItem)}
          </Group>
        ) : null;
      })}
    </div>
  );
}

export function SkipTab({ plan }) {
  return (
    <div className="xc-two">
      <Column
        title="Study these"
        chapters={plan.study}
        plan={plan}
        empty="Nothing to study yet."
        renderItem={(c) => (
          <div className="xc-item" key={c.key} style={{ '--c': c.color }}>
            <div>
              <b>{c.title}</b>
            </div>
            {c.weightKnown && <span className="xc-pill xc-pill--hl">{c.weight}%</span>}
          </div>
        )}
      />
      <Column
        title="Safe to skim"
        chapters={plan.skim}
        plan={plan}
        empty="Nothing to skip. Your plan covers every chapter."
        renderItem={(c) => {
          const why = skimReason(c, plan.avgWeight);
          return (
            <div className="xc-item" key={c.key} style={{ '--c': c.color }}>
              <div>
                <b>{c.title}</b>
                <span>{why.detail}</span>
              </div>
              <span className="xc-pill">{why.label}</span>
            </div>
          );
        }}
      />
    </div>
  );
}
