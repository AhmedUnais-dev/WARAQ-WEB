import { useCallback, useEffect, useRef, useState } from 'react';
import { Reveal, Stag } from './ui';
import { useInView } from './hooks';

const BUTTONS = [
  [1, 'Check my work', 'The tutor finds the slip'],
  [2, 'Give me a hint', 'A nudge, not the answer'],
  [3, 'Show the full solution', 'Every step, with a check'],
];
const LOOP = 'M10 34 C 6 12, 70 3, 150 6 S 262 10, 262 30 S 170 50, 98 47 S 6 46, 12 26 S 80 8, 160 8';

/**
 * Sheet 02: a notebook page where the tutor "writes" in the margin.
 * Props: notes = { 1: [lines], 2: [lines], 3: [lines] }
 */
export default function Margin({ notes }) {
  const [step, setStep] = useState(0);
  const [fresh, setFresh] = useState(false);
  const [nonce, setNonce] = useState(0); // changes on every click so the writing animation replays
  const touched = useRef(false);
  const bookRef = useRef(null);
  const seen = useInView(bookRef, 0.5);

  const go = useCallback((n) => { setStep(n); setFresh(true); setNonce((x) => x + 1); }, []);

  /* first time it scrolls into view, run step 1 for them */
  useEffect(() => {
    if (!seen) return undefined;
    const t = setTimeout(() => { if (!touched.current) go(1); }, 900);
    return () => clearTimeout(t);
  }, [seen, go]);

  const dead = step === 3;
  const lines = notes[step] || [];

  return (
    <section className="sec" id="margin">
      <div className="wrap split">
        <Reveal className="split-t">
          <Stag left="Sheet 02" right="The margin" />
          <h3 className="h2">A tutor who writes in your margin.</h3>
          <p className="sub">Ask about any concept and get a plain-language explanation with worked steps, not just an answer.</p>
          <div className="steps" role="group" aria-label="Try the tutor on this page">
            {BUTTONS.map(([n, t, s]) => (
              <button key={n} className="stepbtn" type="button" aria-pressed={step === n} onClick={() => { touched.current = true; go(n); }}>
                <b>{n}</b><span>{t}<small>{s}</small></span>
              </button>
            ))}
          </div>
          <p className="hintline">↗ The student’s answer on this page has a mistake. Ask the tutor.</p>
        </Reveal>

        <Reveal>
          <div className="notebook" ref={bookRef}>
            <div className="spiral" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} />)}</div>
            <div aria-live="polite">
              <div className="nbrow q"><span>Q3.</span>Solve x² − 5x + 6 = 0</div>
              <div className="nbrow hw">x² − 5x + 6 = 0</div>
              <div className={`nbrow hw${dead ? ' dead' : ''}`}>
                <span key={`mk${nonce}`} className={`mk${step >= 1 ? (fresh && step === 1 ? ' draw' : ' done') : ''}`}>
                  (x + 2)(x + 3) = 0
                  <svg viewBox="0 0 272 54" preserveAspectRatio="none" aria-hidden="true"><path d={LOOP} pathLength="1" /></svg>
                </span>
              </div>
              <div className={`nbrow hw${dead ? ' dead' : ''}`}>x = −2  or  x = −3</div>
              {lines.map((t, i) => (
                <span key={`${nonce}-${i}`} className={`ink${fresh ? ' new' : ''}${step === 3 && i > 0 ? ' good' : ''}`} style={{ '--d': `${i * 0.85}s` }}>
                  {i === 0 && <span className="by">✎ Waraq tutor</span>}
                  {t}
                </span>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
