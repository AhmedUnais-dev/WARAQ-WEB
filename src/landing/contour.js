/* Contour-map engine: a height field made of gaussian peaks, drawn as a tinted
   surface plus marching-squares contour lines. Shared by the hero map and the CTA.
   Pure canvas code, no React in here. */

export const easeOut = (t) => 1 - Math.pow(1 - t, 3);

const TINT = [[0, [251, 250, 255]], [0.25, [236, 235, 255]], [0.55, [207, 203, 250]], [0.85, [150, 141, 244]], [1.25, [110, 99, 240]]];

/* 256-step colour ramp, built once */
const LUT = (() => {
  const n = 256;
  const lut = new Uint8ClampedArray(n * 3);
  for (let i = 0; i < n; i++) {
    const v = (i / (n - 1)) * 1.25;
    let k = 0;
    while (k < TINT.length - 2 && v > TINT[k + 1][0]) k++;
    const [a, ca] = TINT[k];
    const [b, cb] = TINT[k + 1];
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    for (let c = 0; c < 3; c++) lut[i * 3 + c] = ca[c] + (cb[c] - ca[c]) * t;
  }
  return lut;
})();

/* Size a canvas to its CSS box at the device pixel ratio (max 2). */
export function sizeCanvas(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

/* peaks: [{x, y, a (height), s (spread)}] with x/y in 0..1. */
export function makeField(peaks, gx, gy, aspect) {
  const f = new Float32Array(gx * gy);
  for (let j = 0; j < gy; j++) {
    const y = j / (gy - 1);
    for (let i = 0; i < gx; i++) {
      const x = i / (gx - 1);
      let h = 0.03 * Math.sin(x * 9 + 1.3) * Math.cos(y * 7 + 0.4) + 0.02 * Math.sin((x + y) * 14) + 0.05;
      for (let k = 0; k < peaks.length; k++) {
        const p = peaks[k];
        if (p.a <= 0.001) continue;
        const dx = (x - p.x) * aspect;
        const dy = y - p.y;
        h += p.a * Math.exp(-(dx * dx + dy * dy) / (2 * p.s * p.s));
      }
      f[j * gx + i] = h;
    }
  }
  return f;
}

/* chapter positions -> field peaks */
export const toField = (arr) => arr.map((p) => ({ x: p.x, y: p.y, a: p.a, s: 0.095 + 0.06 * Math.min(1, p.a) }));

let tintCanvas = null;
export function drawTint(ctx, f, gx, gy, w, h) {
  if (!tintCanvas) tintCanvas = document.createElement('canvas');
  tintCanvas.width = gx;
  tintCanvas.height = gy;
  const tc = tintCanvas.getContext('2d');
  const img = tc.createImageData(gx, gy);
  for (let k = 0; k < gx * gy; k++) {
    const v = Math.max(0, Math.min(255, Math.round((f[k] / 1.25) * 255)));
    img.data[k * 4] = LUT[v * 3];
    img.data[k * 4 + 1] = LUT[v * 3 + 1];
    img.data[k * 4 + 2] = LUT[v * 3 + 2];
    img.data[k * 4 + 3] = 255;
  }
  tc.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(tintCanvas, 0, 0, w, h);
}

export function drawContours(ctx, f, gx, gy, w, h, o = {}) {
  const step = o.step || 0.07;
  const start = o.start || 0.07;
  const top = o.top || 1.4;
  const every = o.every || 3;
  const cMinor = o.cMinor || 'rgba(63,52,201,.28)';
  const cMajor = o.cMajor || 'rgba(63,52,201,.62)';
  const lwMinor = o.lwMinor || 1;
  const lwMajor = o.lwMajor || 1.7;
  const sx = w / (gx - 1);
  const sy = h / (gy - 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  let idx = 0;
  for (let lv = start; lv < top; lv += step, idx++) {
    const major = idx % every === 0;
    ctx.beginPath();
    let any = false;
    for (let j = 0; j < gy - 1; j++) {
      for (let i = 0; i < gx - 1; i++) {
        const tl = f[j * gx + i];
        const tr = f[j * gx + i + 1];
        const br = f[(j + 1) * gx + i + 1];
        const bl = f[(j + 1) * gx + i];
        const c = (tl >= lv ? 8 : 0) | (tr >= lv ? 4 : 0) | (br >= lv ? 2 : 0) | (bl >= lv ? 1 : 0);
        if (c === 0 || c === 15) continue;
        const Tx = (i + (lv - tl) / (tr - tl)) * sx;
        const Ty = j * sy;
        const Rx = (i + 1) * sx;
        const Ry = (j + (lv - tr) / (br - tr)) * sy;
        const Bx = (i + (lv - bl) / (br - bl)) * sx;
        const By = (j + 1) * sy;
        const Lx = i * sx;
        const Ly = (j + (lv - tl) / (bl - tl)) * sy;
        any = true;
        const seg = (ax, ay, bx, by) => { ctx.moveTo(ax, ay); ctx.lineTo(bx, by); };
        switch (c) {
          case 1: case 14: seg(Lx, Ly, Bx, By); break;
          case 2: case 13: seg(Bx, By, Rx, Ry); break;
          case 3: case 12: seg(Lx, Ly, Rx, Ry); break;
          case 4: case 11: seg(Tx, Ty, Rx, Ry); break;
          case 6: case 9: seg(Tx, Ty, Bx, By); break;
          case 7: case 8: seg(Lx, Ly, Tx, Ty); break;
          case 5: {
            const m = (tl + tr + br + bl) / 4 >= lv;
            if (m) { seg(Lx, Ly, Tx, Ty); seg(Bx, By, Rx, Ry); } else { seg(Tx, Ty, Rx, Ry); seg(Lx, Ly, Bx, By); }
            break;
          }
          case 10: {
            const m = (tl + tr + br + bl) / 4 >= lv;
            if (m) { seg(Tx, Ty, Rx, Ry); seg(Lx, Ly, Bx, By); } else { seg(Lx, Ly, Tx, Ty); seg(Bx, By, Rx, Ry); }
            break;
          }
          default: break;
        }
      }
    }
    if (!any) break;
    ctx.strokeStyle = major ? cMajor : cMinor;
    ctx.lineWidth = major ? lwMajor : lwMinor;
    ctx.stroke();
  }
}
