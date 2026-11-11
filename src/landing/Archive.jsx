import { useEffect, useRef, useState } from 'react';
import { Reveal, Stag } from './ui';
import { useInView } from './hooks';

const LEVELS = {
  h: { name: 'Hot Topics', short: 'Hot', hint: 'Asked in most papers. Start here.' },
  m: { name: 'Medium', short: 'Medium', hint: 'Asked often. Revise these next.' },
  l: { name: 'Low', short: 'Low', hint: 'Asked now and then. Save for last.' },
};
const ORDER = ['h', 'm', 'l'];
/* Hot 80%+, Medium 65-79%, Low below 65% */
const levelOf = (pct) => (pct >= 80 ? 'h' : pct >= 65 ? 'm' : 'l');
/* how many of the 5 dots are filled */
const dotsOf = (pct) => (pct >= 90 ? 5 : pct >= 70 ? 4 : pct >= 50 ? 3 : 2);

const Flame = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2c.6 3.2-1.4 4.6-3 6.6C7.3 10.7 6 12.6 6 15a6 6 0 0 0 12 0c0-2.3-1-4-2.2-5.4-.3 1.2-.9 2-1.8 2.4.5-3.6-.4-7.4-2-10z" fill="#F97316" />
    <path d="M12 22a3.2 3.2 0 0 1-3.2-3.2c0-1.8 1.5-2.7 2.3-4.1.3-.5.5-1 .5-1.7 1.4 1.2 4 2.8 4 5.2A3.2 3.2 0 0 1 12 22z" fill="#FCD34D" />
  </svg>
);

function Dots({ pct }) {
  const n = dotsOf(pct);
  return (
    <span className="tp-dots" role="img" aria-label={`${n} out of 5`}>
      {[0, 1, 2, 3, 4].map((d) => <i key={d} className={d < n ? 'f' : undefined} style={{ '--d': d }} />)}
    </span>
  );
}

/**
 * Sheet 04: topics grouped Hot / Medium / Low by exam frequency.
 * Props: topics = { key: { label, items: [[topic, pct], ...] } }, sample (show the sample-data note)
 */
export default function Archive({ topics, sample }) {
  const keys = Object.keys(topics);
  const [subject, setSubject] = useState(keys.includes('maths') ? 'maths' : keys[0]);
  const [playedFor, setPlayedFor] = useState(null); // subject the entrance animation last ran for
  const ref = useRef(null);
  const inView = useInView(ref, 0.15);

  /* play the entrance when it scrolls into view and again on each subject change */
  useEffect(() => {
    if (!inView) return undefined;
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setPlayedFor(subject)); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
  }, [inView, subject]);
  const go = inView && playedFor === subject;

  const current = topics[subject];
  const groups = { h: [], m: [], l: [] };
  current.items.forEach(([name, pct]) => groups[levelOf(pct)].push({ name, pct }));
  const total = current.items.length;
  let k = 0; // running index so cards stagger in order

  return (
    <section className="sec" id="archive">
      <div className="wrap" ref={ref}>
        <Reveal className="arch-top">
          <div>
            <Stag left="Sheet 04" right="The archive" />
            <h3 className="h2" style={{ maxWidth: '13em' }}>Ten years of papers, read for you.</h3>
            <p className="sub">Every chapter’s topics, ranked by how often BSEK and BIEK papers ask them.</p>
          </div>
          <div className="chips" role="group" aria-label="Subject">
            {keys.map((key) => <button key={key} className="chip" type="button" aria-pressed={key === subject} onClick={() => setSubject(key)}>{topics[key].label}</button>)}
          </div>
        </Reveal>

        <div className={`tp${go ? ' go' : ''}`} key={subject}>
          <aside className="tp-rail" aria-live="polite">
            <p className="tp-big"><em>{groups.h.length}</em> of {total} {current.label} topics are hot.</p>
            <div className="tp-dist" aria-hidden="true">
              {ORDER.filter((l) => groups[l].length).map((l) => <i key={l} className={l} style={{ flex: groups[l].length }} />)}
            </div>
            <ul className="tp-key">
              {ORDER.map((l) => (
                <li key={l} className={l}><b>{groups[l].length}</b><div><strong>{LEVELS[l].short}</strong><span>{LEVELS[l].hint}</span></div></li>
              ))}
            </ul>
          </aside>

          <div className="tp-list">
            {ORDER.filter((l) => groups[l].length).map((l) => (
              <section key={l} className={`tp-grp ${l}`} aria-label={LEVELS[l].name}>
                <h4>{l === 'h' ? <Flame /> : <span className="dot" />}{LEVELS[l].name} ({groups[l].length})</h4>
                <div className="tp-cards">
                  {groups[l].map((t) => (
                    <div key={t.name} className="tp-card" style={{ '--k': k++ }}>
                      <div><b>{t.name}</b><small>Exam frequency: {t.pct}%</small></div>
                      <Dots pct={t.pct} />
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>

        {/* WIRE: pass real figures through the `data.topics` prop, then set sample={false} on <Landing> to hide this note */}
        {sample && <p className="tp-note">Sample data for this preview. Real frequencies come from past-paper tagging.</p>}
      </div>
    </section>
  );
}
