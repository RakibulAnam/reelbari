import { along, onTorso, rot, type Dims, type FigSolved, type P } from "./proportions";

/**
 * The shapes of the body's cloth, as points in the actor's own space (facing right, y down), shared by every art
 * style. A style decides only how to put a shape on the page.
 */
const fin = (p: P): P => ({ x: Number.isFinite(p.x) ? p.x : 0, y: Number.isFinite(p.y) ? p.y : 0 });
const lerp = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** the convex hull of some points (monotone chain), counter-clockwise on screen */
export function hull(pts0: P[]): P[] {
  const pts = pts0.map(fin).sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length < 3) return pts;
  const cross = (o: P, a: P, b: P) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo: P[] = [], hi: P[] = [];
  for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  return [...lo.slice(0, -1), ...hi.slice(0, -1)];
}
/** corners rounded off (Chaikin), `n` times; a closed outline */
export function soften(pts: P[], n = 2): P[] {
  let out = pts;
  for (let k = 0; k < n && out.length > 2; k++) {
    const nx: P[] = [];
    out.forEach((p, i) => { const q = out[(i + 1) % out.length]; nx.push(lerp(p, q, 0.25), lerp(p, q, 0.75)); });
    out = nx;
  }
  return out;
}
export const pathOf = (pts: P[], closed = true) => pts.map((q, i) => `${i ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(" ") + (closed && pts.length ? " Z" : "");
/** a smooth open curve through points (Catmull-Rom as cubic Béziers) */
export function curveThrough(pts: P[]): string {
  if (pts.length < 2) return pts.length ? `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}` : "";
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }, c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}
/** a band of cloth along a path, `w0` wide at its root narrowing (or widening) to `w1` at its end */
export function ribbon(path: P[], w0: number, w1 = w0): { pts: P[]; hem: P[] } {
  if (path.length < 2) return { pts: [], hem: [] };
  const L: P[] = [], R: P[] = [];
  path.forEach((p, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * (i / (path.length - 1))) / 2;
    L.push({ x: p.x - (dy / l) * w, y: p.y + (dx / l) * w }); R.push({ x: p.x + (dy / l) * w, y: p.y - (dx / l) * w });
  });
  return { pts: [...L, ...R.reverse()], hem: [L[L.length - 1], R[0]] };
}

/**
 * The torso as a closed outline from `t0` to `t1` (0 the hip, 1 the shoulders), with a belly for a heavy build and
 * shoulders a little squarer than the hips. A cloth's `hem` is its lower edge.
 */
export function torsoShape(s: FigSolved, D: Dims, t0 = 0, t1 = 1, grow = 0): { pts: P[]; hem: P[]; ang: number } {
  const T = D.torso, tw = D.tw + grow;
  const half = (t: number) => tw * (0.9 + 0.1 * Math.sin(Math.PI * Math.min(1, t / 0.8))) * (t > 0.86 ? Math.sqrt(Math.max(0.16, 1 - ((t - 0.86) / 0.14) ** 2)) : 1);
  const belly = (t: number) => D.belly * D.tw * 0.26 * Math.sin(Math.PI * Math.max(0, Math.min(1, (t + 0.1) / 0.9)));
  const at = (t: number, side: 1 | -1) => onTorso(s, -8 + t * (T + 16), side > 0 ? half(t) + belly(t) : -half(t) - belly(t) * 0.2);
  const n = 12, ts = [...Array(n + 1)].map((_, i) => t0 + ((t1 - t0) * i) / n);
  return { pts: [...ts.map((t) => at(t, 1)), ...[...ts].reverse().map((t) => at(t, -1))], hem: [at(t0, -1), at(t0, 1)], ang: s.pose.lean };
}

/**
 * SKIRT LEGS: one piece of cloth over both legs (a lungi, a saree, a skirt, the lower half of a panjabi or a burqa).
 * Its outline is the hull of the waist and of both legs down to `reach` (1 the knee, 2 the ankle), each leg taken as
 * thick as it is drawn plus `margin`, so no leg can poke through, whatever the pose: standing it is a tube or a
 * bell, mid-stride a triangle that follows the feet, seated it drapes over the knees to the floor. `flare` widens
 * it towards the hem; corners are rounded off (inside the margin).
 */
export function skirtShape(s: FigSolved, D: Dims, reach: number, flare: number, opts: { waistT?: number; margin?: number; legW?: number } = {}): { pts: P[]; hem: P[]; folds: P[][]; ang: number } {
  const r = Math.max(0.15, Math.min(2, reach)), margin = opts.margin ?? 9, lw = (opts.legW ?? D.leg) / 2 + margin;
  const wt = opts.waistT ?? 0.1, T = D.torso;
  const waistL = onTorso(s, -8 + wt * (T + 16), -D.tw - D.belly * D.tw * 0.1), waistR = onTorso(s, -8 + wt * (T + 16), D.tw + D.belly * D.tw * 0.3);
  const pts: P[] = [waistL, waistR];
  const legs = [[s.hpN, s.knN, s.ftN], [s.hpF, s.knF, s.ftF]] as const;
  const ends: P[] = [];
  for (const [hp, kn, ft] of legs) {
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const t = (r * i) / steps, p = along(hp, kn, ft, t);
      // the limb's direction here, to thicken it sideways
      const q = along(hp, kn, ft, Math.min(r, t + 0.05)), o = along(hp, kn, ft, Math.max(0, t - 0.05));
      const dx = q.x - o.x, dy = q.y - o.y, l = Math.hypot(dx, dy) || 1;
      const nx = -dy / l, ny = dx / l, down = t / 2;
      // the cloth flares away from the legs towards the hem, more in front and behind than up and down
      const fl = flare * down * down;
      pts.push({ x: p.x + nx * lw + (nx > 0 ? fl : -fl) * Math.abs(nx), y: p.y + ny * lw }, { x: p.x - nx * lw - (nx > 0 ? fl : -fl) * Math.abs(nx), y: p.y - ny * lw });
      if (i === steps) ends.push(p);
    }
  }
  const out = soften(hull(pts), 2);
  // the hem: the outline's points near the bottom, left to right
  const yMax = Math.max(...out.map((p) => p.y));
  const hem = out.filter((p) => p.y > yMax - 26).sort((a, b) => a.x - b.x);
  // a drape or pleats fall from the waist to the hem in a few soft lines
  const top = lerp(waistL, waistR, 0.5);
  const folds = ends.length === 2 ? [0.3, 0.62].map((k) => { const h = lerp(ends[1], ends[0], k); const m = lerp(top, h, 0.55); return [lerp(waistL, waistR, 0.25 + k * 0.5), { x: m.x + 6, y: m.y }, { x: h.x, y: h.y - 8 }]; }) : [];
  return { pts: out, hem: hem.length > 1 ? hem : [out[0], out[1] ?? out[0]], folds, ang: 0 };
}

/** a strip across the torso between two points on it (an orna's V, a saree's anchal across the chest, a cross-belt) */
export function sash(s: FigSolved, D: Dims, from: [number, number], to: [number, number], w: number): { pts: P[]; hem: P[]; ang: number } {
  const T = D.torso;
  const a = onTorso(s, from[0] * T, from[1] * D.tw), b = onTorso(s, to[0] * T, to[1] * D.tw);
  const mid = lerp(a, b, 0.5), n = rot({ x: 0, y: 1 }, s.pose.lean);
  const sag = { x: mid.x + n.x * 8, y: mid.y + n.y * 8 };
  const r = ribbon([a, lerp(a, sag, 0.5), sag, lerp(sag, b, 0.5), b], w);
  return { ...r, ang: s.pose.lean };
}
