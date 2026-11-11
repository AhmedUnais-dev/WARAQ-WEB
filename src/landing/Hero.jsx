import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { drawContours, drawTint, easeOut, makeField, sizeCanvas, toField } from './contour';
import { useReducedMotion, useResizeObserver, useScrollTo } from './hooks';
import { ArrowDown, ArrowRight, Tick } from './ui';

const GX = 150;
const GY = 120;
const ASPECT = 1.25;
/* eight spots on the map where ranked chapters can sit (x, y as 0..1) */
const SLOTS = [[0.6, 0.4], [0.3, 0.28], [0.8, 0.66], [0.36, 0.64], [0.13, 0.5], [0.86, 0.24], [0.58, 0.84], [0.2, 0.86]];
const CHECKS = ['Free, no card needed', 'BSEK & BIEK', 'Grades 9–12'];

/* chapters sorted by % of past papers, each with a map position */
function rank(subject) {
  return subject.ch
    .map(([name, pct], syl) => ({ name, pct, syl }))
    .sort((a, b) => b.pct - a.pct)
    .map((c, r) => ({ ...c, rank: r + 1, x: SLOTS[subject.perm[r]][0], y: SLOTS[subject.perm[r]][1] }));
}

function Squares({ n }) {
  return (
    <span className="sq" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < n ? 'f' : undefined} />)}
    </span>
  );
}

/* pencil, ruler, set-square and eraser lying on the desk behind the map */
function DeskObjects() {
  const ruler = [];
  for (let y = 12, i = 0; y < 510; y += 8, i++) {
    const major = i % 5 === 0;
    ruler.push(<line key={`l${i}`} x1="55" y1={y} x2={55 - (major ? 18 : 9)} y2={y} stroke="rgba(19,18,59,.55)" strokeWidth="1" />);
    if (major && i % 10 === 0) ruler.push(<text key={`t${i}`} x="14" y={y + 3} fontFamily="IBM Plex Mono, monospace" fontSize="9" fill="rgba(19,18,59,.65)">{i / 5}</text>);
  }
  const ticks = Array.from({ length: 24 }, (_, i) => {
    const x = 40 + i * 10;
    return <line key={i} x1={x} y1="226" x2={x} y2={i % 5 === 0 ? 214 : 220} />;
  });
  return (
    <>
      <svg className="ob ob-ruler" viewBox="0 0 56 520" preserveAspectRatio="none" aria-hidden="true">
        <rect x="1" y="1" width="54" height="518" rx="3" fill="rgba(255,255,255,.7)" stroke="rgba(79,70,229,.45)" />
        {ruler}
      </svg>
      <svg className="ob ob-pencil" viewBox="0 0 440 28" aria-hidden="true">
        <polygon points="0,14 46,2 46,26" fill="#F1D2A0" />
        <polygon points="0,14 15,10.1 15,17.9" fill="#13123B" />
        <rect x="46" y="2" width="300" height="24" fill="#FFD84D" />
        <rect x="46" y="2" width="300" height="6" fill="#F2BE1A" />
        <rect x="46" y="20" width="300" height="6" fill="#F2BE1A" />
        <rect x="46" y="11" width="300" height="3" fill="#FFEC9E" />
        <text x="110" y="19.5" fontFamily="IBM Plex Mono, monospace" fontSize="10" fontWeight="600" letterSpacing="3" fill="#13123B">WARAQ · HB · NO.2</text>
        <rect x="346" y="2" width="38" height="24" fill="#C9C7EE" />
        <rect x="352" y="2" width="3" height="24" fill="#A9A5F5" />
        <rect x="362" y="2" width="3" height="24" fill="#A9A5F5" />
        <rect x="372" y="2" width="3" height="24" fill="#A9A5F5" />
        <rect x="384" y="2" width="44" height="24" rx="7" fill="#F27C93" />
      </svg>
      <svg className="ob ob-square" viewBox="0 0 300 230" aria-hidden="true">
        <path fillRule="evenodd" d="M4 4 L4 226 L296 226 Z M40 96 L40 192 L196 192 Z" fill="rgba(255,216,77,.42)" stroke="rgba(19,18,59,.4)" strokeWidth="1.5" />
        <g stroke="rgba(19,18,59,.45)" strokeWidth="1">{ticks}</g>
      </svg>
      <svg className="ob ob-eraser" viewBox="0 0 96 44" aria-hidden="true">
        <rect x="2" y="4" width="92" height="36" rx="7" fill="#FBFAF6" stroke="#D5D5E8" />
        <path d="M30 4 H87 a7 7 0 0 1 7 7 V33 a7 7 0 0 1 -7 7 H30 Z" fill="#4F46E5" />
        <text x="40" y="27" fontFamily="Instrument Sans, sans-serif" fontSize="12" fontWeight="700" letterSpacing="2.5" fill="#fff">WARAQ</text>
      </svg>
    </>
  );
}

/**
 * Hero: headline, "Start free" button and the interactive contour map.
 * Props: subjects (map data), onStart (called by the Start free button)
 */
export default function Hero({ subjects, onStart, signedIn }) {
  const scrollTo = useScrollTo();
  const reduce = useReducedMotion();
  const keys = Object.keys(subjects);
  const [key, setKey] = useState(keys[0]);
  const [sel, setSel] = useState(1);
  const target = useMemo(() => rank(subjects[key] || subjects[keys[0]]), [subjects, key]); // eslint-disable-line react-hooks/exhaustive-deps

  const frameRef = useRef(null);
  const canvasRef = useRef(null);
  const btnRefs = useRef([]);
  const curRef = useRef(null); // current animated peak heights/positions
  const rafRef = useRef(0);

  /* draw the map from curRef, and move the peak buttons to match */
  const draw = useCallback(() => {
    const cv = canvasRef.current;
    const cur = curRef.current;
    if (!cv || !cur) return;
    const { ctx, w, h } = sizeCanvas(cv);
    if (!w) return;
    const f = makeField(toField(cur), GX, GY, ASPECT);
    ctx.clearRect(0, 0, w, h);
    drawTint(ctx, f, GX, GY, w, h);
    for (let i = 0; i < 3; i++) { // sunlit summits for the three most-asked chapters
      const p = cur[i];
      if (!p || p.a < 0.05) continue;
      const r = h * (0.2 + 0.06 * p.a);
      const g = ctx.createRadialGradient(p.x * w, p.y * h, 0, p.x * w, p.y * h, r);
      g.addColorStop(0, `rgba(255,216,77,${0.55 * Math.min(1, p.a)})`);
      g.addColorStop(1, 'rgba(255,216,77,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    drawContours(ctx, f, GX, GY, w, h);
    btnRefs.current.forEach((b, i) => {
      const p = cur[i];
      if (!b || !p) return;
      b.style.left = `${p.x * 100}%`;
      b.style.top = `${p.y * 100}%`;
      b.style.opacity = p.a < 0.05 ? 0 : 1;
    });
  }, []);

  /* animate the peaks to the chosen subject (first run waits a beat, then rises slowly) */
  useEffect(() => {
    const to = target.map((p) => ({ x: p.x, y: p.y, a: (p.pct / 100) * 0.95 }));
    const first = !curRef.current;
    if (first) curRef.current = target.map((p) => ({ x: p.x, y: p.y, a: 0 }));
    let timer = 0;
    const run = (dur) => {
      cancelAnimationFrame(rafRef.current);
      if (reduce) { curRef.current = to; draw(); return; }
      const from = curRef.current.map((p) => ({ ...p }));
      const t0 = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        const e = easeOut(t);
        curRef.current = from.map((f, i) => ({ x: f.x + (to[i].x - f.x) * e, y: f.y + (to[i].y - f.y) * e, a: f.a + (to[i].a - f.a) * e }));
        draw();
        if (t < 1) rafRef.current = requestAnimationFrame(step);
      };
      rafRef.current = requestAnimationFrame(step);
    };
    draw();
    if (first) timer = setTimeout(() => run(1500), 250); else run(900);
    return () => { clearTimeout(timer); cancelAnimationFrame(rafRef.current); };
  }, [target, reduce, draw]);

  useResizeObserver(frameRef, draw);

  const pick = (k) => { if (k !== key) { setKey(k); setSel(1); } };
  const p = target[sel - 1];
  const seen = Math.round(p.pct / 10);
  const stamp = sel === 1 ? 'Most asked' : sel <= 3 ? 'Asked often' : '';

  return (
    <section className="hero" id="top">
      <div className="wrap hero-in">
        <div className="hero-l">
          <span className="pill">
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M16.5 3.2A9 9 0 1 0 16.5 20.8A7.3 7.3 0 0 1 16.5 3.2Z" fill="#3F34C9" /><polygon points="18.5,8.5 19.4,10.9 21.9,10.9 19.9,12.4 20.6,14.9 18.5,13.4 16.4,14.9 17.1,12.4 15.1,10.9 17.6,10.9" fill="#3F34C9" /></svg>
            Made for Pakistan
          </span>
          <h1>Pakistan’s board exam prep, <mark>done right.</mark></h1>
          <p className="lead">Chapters ranked by exam frequency, an AI tutor that actually explains things, and a live leaderboard against students across Sindh — all in one place.</p>
          <div className="cta-row">
            {/* WIRE: onStart opens your sign-up / sign-in screen. The label tracks
                the nav so a signed-in visitor never sees "Start free" beside "Dashboard". */}
            <button type="button" className="btn lg" onClick={onStart}>{signedIn ? 'Go to Dashboard' : 'Start free'} <ArrowRight /></button>
            <a className="link-u" href="#features" onClick={scrollTo('features')}>See how it works <ArrowDown /></a>
          </div>
          <ul className="checks">{CHECKS.map((t) => <li key={t}><Tick />{t}</li>)}</ul>
        </div>

        <div className="desk">
          <DeskObjects />
          <div className="sticky" aria-hidden="true">start with the tallest peak!
            <svg viewBox="0 0 40 30" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M32 3C36 12 28 21 10 26M10 26l3-9M10 26l10-3" /></svg>
          </div>

          <div className="msheet">
            <svg className="clip" viewBox="0 0 26 66" fill="none" stroke="#8E8CC6" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M5 50V13a8 8 0 0 1 16 0V54a12 12 0 0 1-24 0" transform="translate(2 4)" /></svg>
            <div className="mhead"><span>Sheet 01 · Syllabus survey · Class IX</span></div>
            <div className="mgrid">
              <span />
              <div className="refx" aria-hidden="true">{'ABCDEFGH'.split('').map((c) => <span key={c}>{c}</span>)}</div>
              <div className="refy" aria-hidden="true">{'123456'.split('').map((c) => <span key={c}>{c}</span>)}</div>
              <div className="mframe" ref={frameRef}>
                <canvas ref={canvasRef} aria-hidden="true" />
                <div>
                  {target.map((c, i) => (
                    <button
                      key={i}
                      ref={(el) => { btnRefs.current[i] = el; }}
                      type="button"
                      className={`pk${i < 3 ? ' top' : ''}${sel === i + 1 ? ' on' : ''}${c.x > 0.68 ? ' r' : ''}${c.x < 0.22 ? ' l' : ''}`}
                      style={{ opacity: 0 }}
                      aria-label={`Rank ${c.rank}: ${c.name}, in ${c.pct}% of past papers`}
                      aria-pressed={sel === i + 1}
                      onClick={() => setSel(i + 1)}
                    >
                      <span className="dot">{i + 1}</span>
                      <span className="plab">{c.name} · {c.pct}%</span>
                    </button>
                  ))}
                </div>
                <svg className="compass" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="15" fill="#FFFEFB" stroke="#13123B" strokeWidth="1.2" /><polygon points="17,4 21,17 17,15 13,17" fill="#13123B" /><polygon points="17,30 13,17 17,19 21,17" fill="#fff" stroke="#13123B" strokeWidth="1" /><text x="17" y="12.5" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6" fontWeight="600" fill="#fff">N</text></svg>
                <div className="mleg"><span><i>Low</i><i>High</i></span><b />Contour interval 7%</div>
              </div>
            </div>
            <ol className="sr-only">{target.map((c) => <li key={c.name}>{c.name}: {c.pct}% of past papers</li>)}</ol>
            <div className="mfoot">
              <div className="chips" role="group" aria-label="Subject">
                {keys.map((k) => <button key={k} className="chip" type="button" aria-pressed={k === key} onClick={() => pick(k)}>{subjects[k].label}</button>)}
              </div>
              <div className="msel" aria-live="polite">
                <span className="n">№{sel}</span>
                <span className="t"><b>{p.name}</b><span>In {seen} of the last 10 papers</span><Squares n={seen} /></span>
                <span className={`stamp${stamp ? '' : ' hid'}`}>{stamp || 'x'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
