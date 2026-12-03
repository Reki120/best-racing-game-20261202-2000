// track.js — the Apex Bay circuit: a closed Catmull-Rom spline through control points,
// sampled into segments with length, tangent and curvature for physics, AI and drawing.

const CONTROL_POINTS = [
  [300, 1150], [520, 820], [980, 760], [1250, 420], [1750, 330], [2150, 520],
  [2280, 950], [2050, 1280], [1600, 1420], [1180, 1300], [900, 1520], [520, 1500],
];

export const TRACK_HALF_WIDTH = 52;
const SAMPLES = 900;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = [];
  const n = CONTROL_POINTS.length;
  for (let i = 0; i < SAMPLES; i++) {
    const f = (i / SAMPLES) * n;
    const i1 = Math.floor(f) % n;
    const t = f - Math.floor(f);
    const p = catmullRom(
      CONTROL_POINTS[(i1 + n - 1) % n], CONTROL_POINTS[i1],
      CONTROL_POINTS[(i1 + 1) % n], CONTROL_POINTS[(i1 + 2) % n], t);
    pts.push({ x: p[0], y: p[1] });
  }
  let length = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const a = pts[i], b = pts[(i + 1) % SAMPLES];
    a.seg = Math.hypot(b.x - a.x, b.y - a.y);
    a.s = length;
    length += a.seg;
    a.tx = (b.x - a.x) / a.seg;
    a.ty = (b.y - a.y) / a.seg;
  }
  for (let i = 0; i < SAMPLES; i++) {
    const prev = pts[(i + SAMPLES - 6) % SAMPLES], next = pts[(i + 6) % SAMPLES];
    const ang = Math.atan2(next.ty, next.tx) - Math.atan2(prev.ty, prev.tx);
    pts[i].curve = Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang)));
  }
  return { pts, length, samples: SAMPLES };
}

// Point at arc length s (wraps), with tangent and normal.
export function pointAt(track, s) {
  const L = track.length;
  const w = ((s % L) + L) % L;
  let lo = 0, hi = track.samples - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (track.pts[mid].s <= w) lo = mid; else hi = mid - 1;
  }
  const a = track.pts[lo], b = track.pts[(lo + 1) % track.samples];
  const t = a.seg > 0 ? (w - a.s) / a.seg : 0;
  return {
    x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
    tx: a.tx, ty: a.ty, nx: -a.ty, ny: a.tx, curve: a.curve, index: lo,
  };
}

// Nearest centreline sample to (x, y) near a hint index; returns arc length and lateral offset.
export function nearestOnTrack(track, x, y, hint) {
  let best = hint, bestD = Infinity;
  for (let k = -40; k <= 40; k++) {
    const i = (hint + k + track.samples) % track.samples;
    const p = track.pts[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  const p = track.pts[best];
  const lateral = (x - p.x) * -p.ty + (y - p.y) * p.tx;
  return { s: p.s, index: best, lateral, dist: Math.sqrt(bestD) };
}
