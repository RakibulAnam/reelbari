import type { Hint } from "./types";

/** The points along an SVG path, one list for each stretch of the pen: what a library drawing really looks like, for whoever only knows shapes. */
type Pt = [number, number];
export type Trace = { pts: Pt[]; closed: boolean };
const STEPS = 7;
export function traceOf(d: string): Trace[] {
  const out: Trace[] = []; let cur: Trace | null = null, x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0;
  const go = (nx: number, ny: number) => { if (!cur) out.push((cur = { pts: [[x, y]], closed: false })); cur.pts.push([nx, ny]); x = nx; y = ny; };
  const cubic = (a: number, b: number, c: number, e: number, u: number, v: number) => { const x0 = x, y0 = y; for (let i = 1; i <= STEPS; i++) { const t = i / STEPS, s = 1 - t; go(s ** 3 * x0 + 3 * s * s * t * a + 3 * s * t * t * c + t ** 3 * u, s ** 3 * y0 + 3 * s * s * t * b + 3 * s * t * t * e + t ** 3 * v); } px = c; py = e; };
  for (const m of d.matchAll(/([MLHVCSQTAZ])([^MLHVCSQTAZ]*)/gi)) {
    const C = m[1].toUpperCase(), rel = m[1] !== C, n = (m[2].match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi) ?? []).map(Number), size = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }[C] ?? 0;
    if (C === "Z") { if (cur) (cur as Trace).closed = true; cur = null; x = sx; y = sy; continue; }
    for (let i = 0; i + size <= n.length; i += size) {
      const q = n.slice(i, i + size), ox = rel ? x : 0, oy = rel ? y : 0, last = "CSQT".includes(C);
      if (C === "M" && i === 0) { cur = null; x = sx = q[0] + ox; y = sy = q[1] + oy; }
      else if (C === "M" || C === "L") go(q[0] + ox, q[1] + oy);
      else if (C === "H") go(q[0] + ox, y); else if (C === "V") go(x, q[0] + oy);
      else if (C === "C") cubic(q[0] + ox, q[1] + oy, q[2] + ox, q[3] + oy, q[4] + ox, q[5] + oy);
      else if (C === "S") cubic(2 * x - px, 2 * y - py, q[0] + ox, q[1] + oy, q[2] + ox, q[3] + oy);
      else if (C === "Q" || C === "T") { const a = C === "Q" ? q[0] + ox : 2 * x - px, b = C === "Q" ? q[1] + oy : 2 * y - py, u = q[size - 2] + ox, v = q[size - 1] + oy; cubic(x + ((a - x) * 2) / 3, y + ((b - y) * 2) / 3, u + ((a - u) * 2) / 3, v + ((b - v) * 2) / 3, u, v); px = a; py = b; }
      else if (C === "A") arc(q[0], q[1], q[2], q[3], q[4], q[5] + ox, q[6] + oy);
      if (!last) { px = x; py = y; }
    }
  }
  return out;
  function arc(rx: number, ry: number, turn: number, large: number, sweep: number, u: number, v: number) {
    if (rx < 1e-6 || ry < 1e-6) return go(u, v);
    const f = (turn * Math.PI) / 180, c = Math.cos(f), s = Math.sin(f), dx = (x - u) / 2, dy = (y - v) / 2, x1 = c * dx + s * dy, y1 = -s * dx + c * dy, l = (x1 / rx) ** 2 + (y1 / ry) ** 2; if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
    const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1) / Math.max(1e-9, rx * rx * y1 * y1 + ry * ry * x1 * x1))), cx = (k * rx * y1) / ry, cy = (-k * ry * x1) / rx, X = c * cx - s * cy + (x + u) / 2, Y = s * cx + c * cy + (y + v) / 2;
    const a0 = Math.atan2((y1 - cy) / ry, (x1 - cx) / rx); let da = Math.atan2((-y1 - cy) / ry, (-x1 - cx) / rx) - a0; if (sweep && da < 0) da += Math.PI * 2; if (!sweep && da > 0) da -= Math.PI * 2;
    const m = Math.max(2, Math.ceil(Math.abs(da) / 0.4)); for (let i = 1; i <= m; i++) { const a = a0 + (da * i) / m; if (i === m) go(u, v); else go(X + c * rx * Math.cos(a) - s * ry * Math.sin(a), Y + s * rx * Math.cos(a) + c * ry * Math.sin(a)); }
  }
}
const off = (p: Pt, a: Pt, b: Pt) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return l < 1e-9 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / l; };
/** the same line with fewer points: none it leaves out lies further than `e` from it */
export function thin(p: Pt[], e: number): Pt[] { if (p.length < 3) return p; let at = 0, far = 0; for (let i = 1; i < p.length - 1; i++) { const q = off(p[i], p[0], p[p.length - 1]); if (q > far) { far = q; at = i; } } return far <= e ? [p[0], p[p.length - 1]] : [...thin(p.slice(0, at + 1), e).slice(0, -1), ...thin(p.slice(at), e)]; }
export const spanOf = (p: Pt[]) => { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0; return { cx: x0 + w / 2, cy: y0 + h / 2, w, h }; };
const areaOf = (p: Pt[]) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
/** the marks an SVG transform turns, moves or stretches, where they really are; null when it is one nobody here can read */
export function movedBy(tf: string, t: Trace[]): Trace[] | null {
  let out = t; for (const m of [...tf.matchAll(/(\w+)\(([^)]*)\)/g)].reverse()) {
    const v = m[2].split(/[\s,]+/).filter(Boolean).map(Number), [a, b = 0, c = 0] = v; if (!v.every(Number.isFinite)) return null; const r = (a * Math.PI) / 180, cos = Math.cos(r), sin = Math.sin(r);
    const f = m[1] === "rotate" ? ([x, y]: Pt): Pt => [b + (x - b) * cos - (y - c) * sin, c + (x - b) * sin + (y - c) * cos] : m[1] === "translate" ? ([x, y]: Pt): Pt => [x + a, y + b] : m[1] === "scale" ? ([x, y]: Pt): Pt => [x * a, y * (v.length > 1 ? b : a)] : null; if (!f) return null; out = out.map((q) => ({ ...q, pts: q.pts.map(f) }));
  }
  return out;
}
/** Is the plain shape that was noted for this mark near enough to what was drawn? */
export function fits(h: Hint, t: Trace): boolean {
  if (h.shape === "line") { const a = t.pts[0], b = t.pts[t.pts.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return t.pts.every((p) => off(p, a, b) < Math.max(1, l * 0.04)); }
  if (!t.closed) return false;
  const share = { ellipse: 0.785, rect: 1, round: 1 - 0.215 * (h.round ?? 0.4) ** 2 * (Math.min(h.w, h.h) / Math.max(h.w, h.h, 1e-6)), dome: 0.785, cylinder: 0.96, capsule: 1 - 0.215 * (Math.min(h.w, h.h) / Math.max(h.w, h.h, 1e-6)) }[h.shape as string]; if (share === undefined) return h.shape === "ring";
  const s = spanOf(t.pts); return Math.abs(areaOf(t.pts) / Math.max(1e-6, h.w * h.h * share) - 1) < 0.09 && (!!h.rot || Math.abs(s.w - h.w) < h.w * 0.08 + 1 && Math.abs(s.h - h.h) < h.h * 0.12 + 2);
}
