import { useEffect, useRef, useState } from 'react';
import { sizeCanvas } from './contour';
import { SINDH_RING } from './sindh';
import { useReducedMotion } from './hooks';
import { Reveal, Stag } from './ui';

/* map frame (degrees) and padding */
const LON0 = 66.6;
const LON1 = 71.15;
const LAT0 = 23.65;
const LAT1 = 28.6;
const K = Math.cos((26.1 * Math.PI) / 180);
const MX = 0.08;
const MY = 0.06;
const AR = ((LON1 - LON0) * K) / (1 - 2 * MX) / ((LAT1 - LAT0) / (1 - 2 * MY)); // width / height of the map card
const px = (lon) => MX + (1 - 2 * MX) * ((lon - LON0) / (LON1 - LON0));
const py = (lat) => MY + (1 - 2 * MY) * (1 - (lat - LAT0) / (LAT1 - LAT0));
const fmt = (n) => n.toLocaleString('en-US');

function inPoly(x, y, ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function pill(ctx, x, y, w, h, r) { // rounded rectangle without relying on ctx.roundRect
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Sheet 05: a dot map of Sindh that glows where students are studying, next to the leaderboard.
 * Props: cities, leaderboard, studentsOnline (starting number for the live counter), sample (show the note)
 */
export default function Constellation({ cities, leaderboard, studentsOnline, sample }) {
  const reduce = useReducedMotion();
  const [hot, setHot] = useState(null); // city currently highlighted (from map or leaderboard)
  const hotRef = useRef(null);
  hotRef.current = hot;
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const numRef = useRef(null);

  /* the whole canvas animation lives in this one effect */
  useEffect(() => {
    const cv = canvasRef.current;
    const wrap = wrapRef.current;
    if (!cv || !wrap) return undefined;
    const totalCount = cities.reduce((s, c) => s + c.count, 0);
    const maxCount = Math.max(...cities.map((c) => c.count));
    let dots = [];
    let W = 0;
    let H = 0;
    const parts = [];
    let running = false;
    let raf = 0;
    let lastSpawn = 0;
    let lastNum = 0;
    let num = studentsOnline + Math.floor(Math.random() * 20);
    if (numRef.current) numRef.current.textContent = fmt(num);

    function layout() {
      const s = sizeCanvas(cv);
      W = s.w; H = s.h;
      dots = [];
      if (!W) return;
      const gap = Math.max(8, Math.round(W / 52));
      const rowH = gap * 0.866;
      for (let r = 0, y = gap; y < H - 2; r++, y += rowH) {
        for (let x = (r % 2 ? gap / 2 : 0) + gap / 2; x < W - 2; x += gap) {
          const lon = LON0 + ((x / W - MX) / (1 - 2 * MX)) * (LON1 - LON0);
          const lat = LAT0 + (1 - (y / H - MY) / (1 - 2 * MY)) * (LAT1 - LAT0);
          if (!inPoly(lon, lat, SINDH_RING)) continue;
          let I = 0;
          for (const c of cities) {
            const dx = (x / W - px(c.lon)) * AR;
            const dy = y / H - py(c.lat);
            const w = c.count / maxCount;
            I += w * Math.exp(-(dx * dx + dy * dy) / (2 * (0.045 + 0.02 * Math.sqrt(w)) ** 2));
          }
          dots.push({ x, y, I: Math.min(1, I * 1.1), ph: Math.random() * 6.28 });
        }
      }
    }

    function frame(t) {
      const ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, W, H);
      const gap = Math.max(8, Math.round(W / 52));
      for (const d of dots) {
        const tw = reduce ? 1 : 0.75 + 0.25 * Math.sin(t / 700 + d.ph);
        const r = gap * 0.16 + gap * 0.3 * d.I * tw;
        if (d.I < 0.08) ctx.fillStyle = 'rgba(140,135,230,.55)';
        else {
          const k = Math.min(1, d.I * 1.2);
          ctx.fillStyle = k > 0.75
            ? `rgba(255,${200 + 16 * (1 - k) * 4 | 0},${77 + 100 * (1 - k)},0.95)`
            : `rgba(${155 + 100 * k | 0},${141 + 60 * k | 0},244,${0.55 + 0.45 * k})`;
        }
        ctx.beginPath();
        ctx.arc(d.x, d.y, r, 0, 6.283);
        ctx.fill();
      }
      const h = hotRef.current;
      if (h) { // pulsing ring on the highlighted city
        const c = cities.find((cc) => cc.name === h);
        if (c) {
          const k = (t / 900) % 1;
          ctx.strokeStyle = `rgba(255,216,77,${1 - k})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px(c.lon) * W, py(c.lat) * H, 8 + k * 30, 0, 6.283);
          ctx.stroke();
        }
      }
      for (let i = parts.length - 1; i >= 0; i--) { // floating "+10" chips
        const p = parts[i];
        const a = (t - p.t0) / 1500;
        if (a >= 1) { parts.splice(i, 1); continue; }
        const y = p.y - a * 34;
        ctx.globalAlpha = a < 0.15 ? a / 0.15 : 1 - (a - 0.15) / 0.85;
        ctx.fillStyle = '#FFD84D';
        pill(ctx, p.x - 17, y - 10, 34, 20, 10);
        ctx.fill();
        ctx.fillStyle = '#13123B';
        ctx.font = '700 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+10', p.x, y + 1);
        ctx.globalAlpha = 1;
      }
    }

    function loop(t) {
      if (!running) return;
      if (t - lastSpawn > 650 && !reduce) {
        lastSpawn = t;
        let r = Math.random() * totalCount;
        let c = cities[0];
        for (const cc of cities) { r -= cc.count; if (r <= 0) { c = cc; break; } }
        parts.push({ x: px(c.lon) * W + (Math.random() - 0.5) * 16, y: py(c.lat) * H - 10, t0: t });
      }
      if (t - lastNum > 1600) { // WIRE: replace this random drift with your real live count if you have one
        lastNum = t;
        num = Math.max(studentsOnline - 20, num + Math.round((Math.random() - 0.45) * 14));
        if (numRef.current) numRef.current.textContent = fmt(num);
      }
      frame(t);
      raf = requestAnimationFrame(loop);
    }

    const ro = new ResizeObserver(() => { layout(); frame(performance.now()); });
    ro.observe(wrap);
    layout();
    frame(0);
    const io = new IntersectionObserver(([e]) => { // only animate while on screen
      if (e.isIntersecting && !running) { running = true; raf = requestAnimationFrame(loop); }
      else if (!e.isIntersecting) { running = false; cancelAnimationFrame(raf); }
    }, { threshold: 0.05 });
    io.observe(wrap);
    return () => { running = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [cities, reduce, studentsOnline]);

  /* "points to reach the next place" card, worked out from the leaderboard */
  const meIdx = leaderboard.findIndex((r) => r.me);
  const me = leaderboard[meIdx];
  const ahead = meIdx > 0 ? leaderboard[meIdx - 1] : null;
  const gap = me && ahead ? ahead.points - me.points : 0;

  return (
    <section className="sec alt" id="rank">
      <div className="wrap split">
        <Reveal className="night">
          <div className="night-in" ref={wrapRef} style={{ aspectRatio: String(AR) }}>
            <div className="live"><i /><span>Studying now<br /><b ref={numRef} /></span></div>
            <canvas ref={canvasRef} role="img" aria-label="Dot map of Sindh. Brighter dots mark cities where more students are studying right now." />
            <div>
              {cities.map((c, i) => {
                const x = px(c.lon);
                const cls = `city${x > 0.62 ? ' tipr' : ''}${c.side ? ` ${c.side}` : ''}${i < 5 ? '' : ' minor'}${hot === c.name ? ' hot' : ''}`;
                return (
                  <button
                    key={c.name}
                    type="button"
                    className={cls}
                    style={{ left: `${x * 100}%`, top: `${py(c.lat) * 100}%` }}
                    aria-label={`${c.name}: ${fmt(c.count)} students studying now`}
                    onPointerEnter={() => setHot(c.name)}
                    onPointerLeave={() => setHot(null)}
                    onFocus={() => setHot(c.name)}
                    onBlur={() => setHot(null)}
                  >
                    <span className="d" />
                    {i < 5 && <span className="nm">{c.name}</span>}
                    <span className="tip">{c.name} · {fmt(c.count)} studying</span>
                  </button>
                );
              })}
            </div>
          </div>
        </Reveal>

        <Reveal className="split-t">
          <Stag left="Sheet 05" right="The constellation" />
          <h3 className="h2">You’re not studying alone.</h3>
          <p className="sub">See where you stand against students across Sindh, and what it takes to climb a place.</p>
          <div className="lboard">
            {leaderboard.map((r) => (
              <div
                key={`${r.rank}-${r.name}`}
                className={`lb${r.me ? ' me' : ''}`}
                onPointerEnter={() => !r.me && r.city && setHot(r.city)}
                onPointerLeave={() => setHot(null)}
              >
                <span className="r">{r.rank}</span>
                <span className="av">{r.name.charAt(0)}</span>
                <span className="n"><b>{r.name}</b><span>{r.me ? 'That’s you' : r.city}</span></span>
                <span className="p">{fmt(r.points)} pts</span>
              </div>
            ))}
          </div>
          {me && ahead && (
            <div className="next">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '4px 12px' }}>
                <b>{fmt(gap)} pts to reach #{ahead.rank}</b>
                <span style={{ color: 'var(--mute)' }}>{fmt(me.points)} / {fmt(ahead.points)}</span>
              </div>
              <div className="tr"><i style={{ '--w': `${Math.min(100, (me.points / ahead.points) * 100).toFixed(1)}%` }} /></div>
              {sample && <small>Illustrative data. Points come from practice such as MCQ sets.</small>}
            </div>
          )}
        </Reveal>
      </div>
    </section>
  );
}
