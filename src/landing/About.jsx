import { useEffect, useRef, useState } from 'react';
import { ABOUT_RANKED } from './data';
import { easeOut } from './contour';
import { useInView, useReducedMotion } from './hooks';
import { Reveal } from './ui';

/* ajrak-inspired border strip (deep indigo, crimson and white geometry) */
const TILE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 28"><rect width="40" height="28" fill="#1B1957"/><rect y="0" width="40" height="3" fill="#C0283D"/><rect y="25" width="40" height="3" fill="#C0283D"/><rect y="4.6" width="40" height="1" fill="#fff" opacity=".9"/><rect y="22.4" width="40" height="1" fill="#fff" opacity=".9"/><g transform="translate(20 14)"><rect x="-6" y="-6" width="12" height="12" fill="#fff"/><rect x="-6" y="-6" width="12" height="12" fill="#fff" transform="rotate(45)"/><rect x="-3.4" y="-3.4" width="6.8" height="6.8" fill="#C0283D" transform="rotate(45)"/><circle r="1.3" fill="#fff"/></g><circle cx="0" cy="14" r="1.7" fill="#fff"/><circle cx="40" cy="14" r="1.7" fill="#fff"/><circle cx="9" cy="9.5" r="1" fill="#fff"/><circle cx="31" cy="9.5" r="1" fill="#fff"/><circle cx="9" cy="18.5" r="1" fill="#fff"/><circle cx="31" cy="18.5" r="1" fill="#fff"/></svg>';
const BAND = { backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(TILE)}")`, backgroundSize: 'auto 22px' };

const SCATTER = [
  { style: { '--x': '4%', '--y': '6%', '--r': '-7deg', '--i': 0, '--w': '38%' }, text: 'notes from 2011', small: 'Sindh Board' },
  { style: { '--x': '56%', '--y': '4%', '--r': '5deg', '--i': 1, '--w': '36%', '--bg': '#EFE9D6' }, cls: ' ring', text: <>which chapters?? <s>all</s> none?</> },
  { style: { '--x': '2%', '--y': '36%', '--r': '4deg', '--i': 2, '--w': '34%', '--bg': '#E8EEF6' }, text: 'answers missing', small: 'page 47 ?' },
  { style: { '--x': '60%', '--y': '34%', '--r': '-4deg', '--i': 3, '--w': '34%' }, text: 'cousin’s guess paper' },
  { style: { '--x': '8%', '--y': '64%', '--r': '-3deg', '--i': 4, '--w': '40%', '--bg': '#EFE9D6' }, text: 'outdated syllabus!!', small: 'ask seniors' },
  { style: { '--x': '54%', '--y': '64%', '--r': '6deg', '--i': 5, '--w': '38%', '--bg': '#E8EEF6' }, text: 'no idea what actually matters' },
];

/* a number that counts up from 0 when `run` turns true */
function Counter({ to, run, comma = false }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const show = (n) => { el.textContent = comma ? n.toLocaleString('en-US') : String(n); };
    if (!run) { show(0); return undefined; }
    if (reduce) { show(to); return undefined; }
    let raf = 0;
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / 1500);
      show(Math.round(to * easeOut(t)));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [run, to, comma, reduce]);
  return <span ref={ref} />;
}

/**
 * About: the story, plus an animation where scattered notes become one ranked list.
 * Props: studentsOnline (shown in the counter row)
 */
export default function About({ studentsOnline }) {
  const reduce = useReducedMotion();
  const boxRef = useRef(null);
  const seen = useInView(boxRef, 0.45);
  const [merged, setMerged] = useState(false);
  const [counting, setCounting] = useState(false);
  const timers = useRef([]);

  const later = (fn, ms) => { timers.current.push(setTimeout(fn, ms)); };
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const play = () => { setMerged(true); later(() => setCounting(true), 900); };

  useEffect(() => {
    if (!seen) return undefined;
    if (reduce) { setMerged(true); setCounting(true); return undefined; }
    later(play, 900);
    return clearTimers;
  }, [seen, reduce]); // eslint-disable-line react-hooks/exhaustive-deps

  const replay = () => { clearTimers(); setMerged(false); setCounting(false); later(play, 1000); };
  useEffect(() => clearTimers, []);

  return (
    <section className="about" id="about">
      <div className="band top" style={BAND} aria-hidden="true" />
      <div className="wrap">
        <Reveal>
          <span className="pill dk">About us</span>
          <h2>Built by <em>a student</em>, for students.</h2>
          <ol className="beats">
            <li><small>The frustration</small><p>WARAQ started as one student’s frustration with scattered, outdated exam prep material for the Sindh Board.</p></li>
            <li><small>The gap</small><p>No app told you what actually mattered — what chapters show up year after year, what’s worth your limited time before exams.</p></li>
            <li><small>The answer</small><p><em>So we built one.</em> Free, made in Pakistan, for students preparing for BSEK and BIEK boards every year.</p></li>
          </ol>
        </Reveal>

        <Reveal className="merge">
          <div className={`mg-stage${merged ? ' merged' : ''}`} ref={boxRef}>
            {SCATTER.map((n, i) => (
              <div key={i} className={`sc${n.cls || ''}`} style={n.style}>{n.text}{n.small && <small>{n.small}</small>}</div>
            ))}
            <div className="rk">
              <div className="rk-h"><span>Maths</span><span>Ranked by exam frequency</span></div>
              <ol className="rk-l">
                {ABOUT_RANKED.map(([name, pct], i) => (
                  <li key={name} style={{ '--i': i, '--p': pct }}>
                    <span className="n">{String(i + 1).padStart(2, '0')}</span>
                    <div><b>{name}</b><span className="bar"><i /></span></div>
                    <em><Counter to={pct} run={counting} />%</em>
                  </li>
                ))}
              </ol>
              <div className="rk-s">
                <div><b><Counter to={10} run={counting} /></b><small>years of papers</small></div>
                <div><b><Counter to={4} run={counting} /></b><small>subjects</small></div>
                <div><b><Counter to={studentsOnline} run={counting} comma />+</b><small>studying now</small></div>
              </div>
            </div>
          </div>
          <button className="replay" type="button" onClick={replay}>↺ Replay</button>
        </Reveal>
      </div>
    </section>
  );
}
