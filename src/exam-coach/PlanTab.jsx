import { useState } from 'react';
import { formatClock } from './planner.js';
import { CheckIcon } from './icons.jsx';

const countLabel = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function GroupHead({ group }) {
  const chapters = new Set(group.blocks.filter((b) => b.chapterKey).map((b) => b.chapterKey)).size;
  const first = group.blocks[0];
  const last = group.blocks[group.blocks.length - 1];
  return (
    <div className="xc-gh" style={{ '--c': group.color || 'var(--xc-mute)' }}>
      <b>{group.label}</b>
      <span>
        {chapters > 0 ? `${countLabel(chapters, 'chapter')} · ` : ''}
        {formatClock(first.start)} to {formatClock(last.end)}
      </span>
    </div>
  );
}

function Timeline({ day }) {
  return (
    <div>
      {day.groups.map((group, gi) => (
        <section className="xc-group" key={`${group.key}-${gi}`}>
          <GroupHead group={group} />
          <div className="xc-tl">
            {group.blocks.map((b, i) => (
              <div
                key={`${b.start}-${i}`}
                className={`xc-block${b.type === 'Break' ? ' is-break' : ''}${b.type === 'Mock' ? ' is-mock' : ''}`}
                style={{ '--c': b.color || 'var(--xc-mute)' }}
              >
                <span className="xc-time">{formatClock(b.start)}</span>
                <b>{b.title}</b>
                {b.type !== 'Break' && (
                  <em>
                    {b.type} &middot; {b.end - b.start} min
                  </em>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function Checklist({ day, ticked, onTick }) {
  if (day.chapters.length === 0) return null;
  const subjects = [...new Set(day.chapters.map((c) => c.subject))];
  const doneCount = day.chapters.filter((c) => ticked.has(`${day.n}|${c.key}`)).length;
  const title = day.kind === 'study' ? "Today's chapters" : 'Chapters to revise';
  return (
    <div className="xc-card">
      <h3 className="xc-card-title">{title}</h3>
      {subjects.map((subject) => {
        const chapters = day.chapters.filter((c) => c.subject === subject);
        return (
          <div className="xc-subgroup" key={subject} style={{ '--c': chapters[0].color }}>
            <h4>{subject}</h4>
            {chapters.map((c) => {
              const id = `${day.n}|${c.key}`;
              const on = ticked.has(id);
              return (
                <button
                  key={id}
                  type="button"
                  className={`xc-check${on ? ' is-on' : ''}`}
                  aria-pressed={on}
                  onClick={() => onTick(id)}
                >
                  <span className="xc-box">
                    <CheckIcon />
                  </span>
                  <span>
                    <b>{c.title}</b>
                    {c.weightKnown && <small>about {c.weight}% of marks</small>}
                  </span>
                </button>
              );
            })}
          </div>
        );
      })}
      <div className="xc-meter">
        <span>
          {doneCount} of {day.chapters.length} done
        </span>
      </div>
      <div className="xc-pb">
        <i style={{ width: `${(doneCount / day.chapters.length) * 100}%` }} />
      </div>
    </div>
  );
}

export function PlanTab({ plan, ticked, onTick }) {
  const [dayNo, setDayNo] = useState(1);
  const day = plan.days.find((d) => d.n === dayNo) ?? plan.days[0];
  const notToday = [...plan.skim].sort((a, b) => a.priority - b.priority).slice(0, 2);
  return (
    <div className="xc-plan">
      <div>
        <div className="xc-days" role="group" aria-label="Day">
          {plan.days.map((d) => (
            <button
              key={d.n}
              type="button"
              className={`xc-day${d.n === day.n ? ' is-on' : ''}`}
              aria-pressed={d.n === day.n}
              onClick={() => setDayNo(d.n)}
            >
              <b>{d.kind === 'final' ? 'Final day' : `Day ${d.n}`}</b>
              <span>{d.focus}</span>
            </button>
          ))}
        </div>
        <Timeline day={day} />
      </div>
      <div className="xc-side">
        {day.kind === 'final' ? (
          <div className="xc-card">
            <h3 className="xc-card-title">Final day</h3>
            <p className="xc-note">
              No new chapters. Revise your weakest ones, sit a timed paper, then go through every mistake.
            </p>
          </div>
        ) : (
          <Checklist day={day} ticked={ticked} onTick={onTick} />
        )}
        {day.kind !== 'final' && notToday.length > 0 && (
          <div className="xc-card">
            <h3 className="xc-card-title">Not today</h3>
            <p className="xc-note">
              Leave <b>{notToday[0].title}</b>
              {notToday[1] ? (
                <>
                  {' '}
                  and <b>{notToday[1].title}</b>
                </>
              ) : null}{' '}
              alone. They carry the least value for the time you have.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
