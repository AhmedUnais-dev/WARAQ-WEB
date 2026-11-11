import { useCallback, useRef } from 'react';
import { drawContours, makeField, sizeCanvas } from './contour';
import { useResizeObserver } from './hooks';
import { ArrowRight } from './ui';

const PEAKS = [{ x: 0.84, y: 0.46, a: 1.05, s: 0.17 }, { x: 0.6, y: 0.8, a: 0.62, s: 0.15 }, { x: 0.95, y: 0.9, a: 0.5, s: 0.12 }, { x: 0.5, y: 0.12, a: 0.4, s: 0.14 }, { x: 0.72, y: 0.08, a: 0.5, s: 0.1 }];

/** Closing call to action on a contour-line background. Props: onStart */
export default function Cta({ onStart, signedIn }) {
  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const flagRef = useRef(null);

  const draw = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const { ctx, w, h } = sizeCanvas(cv);
    if (!w) return;
    const asp = w / h;
    const gy = Math.max(40, Math.round(160 / asp));
    const f = makeField(PEAKS, 160, gy, asp);
    ctx.clearRect(0, 0, w, h);
    drawContours(ctx, f, 160, gy, w, h, { cMinor: 'rgba(255,255,255,.14)', cMajor: 'rgba(255,255,255,.34)', lwMinor: 1, lwMajor: 1.5 });
    if (flagRef.current) { flagRef.current.style.left = `${PEAKS[0].x * w}px`; flagRef.current.style.top = `${PEAKS[0].y * h}px`; }
  }, []);
  useResizeObserver(boxRef, draw);

  return (
    <section className="cta" id="start">
      <div className="cta-in" ref={boxRef}>
        <canvas ref={canvasRef} aria-hidden="true" />
        <svg className="flagx" ref={flagRef} viewBox="0 0 26 34" aria-hidden="true"><line x1="3" y1="2" x2="3" y2="34" stroke="#fff" strokeWidth="2.4" /><polygon points="3,2 24,9 3,16" fill="#FFD84D" stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" /></svg>
        <div className="cta-c">
          <h2>Start with the chapters that matter.</h2>
          <p>Free, no card needed. Open Waraq and see your syllabus ranked by exam frequency.</p>
          {/* WIRE: onStart opens your sign-up / sign-in screen. Same label rule as
              the nav and hero: signed-in visitors get "Go to Dashboard". */}
          <button type="button" className="btn lg light" onClick={onStart}>{signedIn ? 'Go to Dashboard' : 'Start free'} <ArrowRight /></button>
          <small>BSEK &amp; BIEK · Grades 9–12</small>
        </div>
      </div>
    </section>
  );
}
