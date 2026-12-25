import type { P2 } from "../../../recipe";
import { fromHsl, hsl, lum, parse } from "../../restyle";

/**
 * NEEDLE AND THREAD, as plain numbers: shapes in, stitches out (SVG path strings). No React here.
 *
 * Every stitch has a fixed place in the shape's OWN frame (its grain: an origin and a turn, or the axis of a limb), and
 * only its ends are cut where the shape ends. So when an arm swings its threads swing with it, and none of them crawls:
 * the same stitch is the same thread, in the same tint, in every frame. Nothing is random: the unevenness of the hand
 * comes from the stitch's own row and number.
 */
export type Grain = { x: number; y: number; rot: number };
/** three tints of one thread (most, lighter, darker), each a path to stroke with round ends */
export type Stitches = [string, string, string];

/** a steady number 0..1 for a row and a stitch */
export const jog = (a: number, b = 0, c = 0): number => { let h = (Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

// ───────────── the threads in the basket ─────────────
/** cloth, and the two threads every outline is sewn with */
export const CLOTH = "#f1e5cb", INK = "#33203a", FAR_INK = "#8a4a52", RED = "#c2372f", GREEN = "#2e7f73", GOLD = "#e3ac3a", MAGENTA = "#a92f6b", INDIGO = "#2f4a86";
export const hexMix = (a: string, b: string, k: number): string => { const p = parse(a) ?? [128, 128, 128], q = parse(b) ?? [128, 128, 128]; return `#${p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, "0")).join("")}`; };
export type Thread = { /** the cloth under the stitches */ base: string; tints: [string, string, string]; /** light on the thread */ shine: string; light: number };
const threads = new Map<string, Thread>();
/** A colour the story asks for, as dyed cotton: full but never neon, white is raw cotton, black is a very dark plum. */
export function threadOf(color: string | undefined, soft = 0): Thread {
  const key = `${color}|${soft}`, had = threads.get(key); if (had) return had;
  const rgb = parse(color) ?? [178, 160, 134]; let [h, s, l] = hsl(rgb);
  if (s > 0.1) s = Math.min(0.74, s < 0.3 ? s * 1.15 : 0.12 + s * 0.72);
  l = Math.max(0.17, Math.min(0.93, l)); if (s > 0.3 && l > 0.72) l = 0.72 + (l - 0.72) * 0.6;
  if (l < 0.24 && s < 0.25) { h = 285; s = 0.12; }
  let c = fromHsl((h + 360) % 360, s, l); if (l > 0.86 && s < 0.45) c = "#f4eee0"; if (soft) c = hexMix(c, CLOTH, soft);
  const y = lum(parse(c)!), deep = hexMix(c, "#2a1420", 0.55);
  const t: Thread = y > 0.84 ? { base: hexMix("#a99a84", c, 0.25), tints: [c, "#fffaf0", hexMix(c, "#a8977e", 0.24)], shine: "#ffffff", light: y }
    : { base: hexMix(c, deep, y < 0.25 ? 0.75 : 0.66), tints: [c, hexMix(c, "#fff2d8", y < 0.25 ? 0.14 : 0.1), hexMix(c, deep, 0.24)], shine: hexMix(c, "#fff6e2", y < 0.25 ? 0.34 : 0.5), light: y };
  if (threads.size > 600) threads.clear(); threads.set(key, t); return t;
}

// ───────────── filling a shape ─────────────
export type SewOptions = { /** from row to row, px */ gap: number; /** a stitch, px */ len: number; /** between two stitches of a row, px */ rest?: number; seed?: number; /** how far a stitch stays off the edge, px */ inset?: number };
/** numbers in tenths, written as short as a path allows: "3.4-.6" */
const t10 = (v: number, first = false): string => { const a = Math.abs(v), w = Math.floor(a / 10), r = a % 10, q = `${w || !r ? w : ""}${r ? `.${r}` : ""}`; return v < 0 ? `-${q}` : first ? q : ` ${q}`; };
/** A line of separate stitches, each written from where the last one ended: a frame holds thousands, and this is half the text. The first is absolute, so two such lines can be set one after the other. */
export class Row { d = ""; private x = 0; private y = 0;
  add(ax: number, ay: number, bx: number, by: number, q?: P2): void { const X = Math.round(ax * 10), Y = Math.round(ay * 10), U = Math.round(bx * 10), V = Math.round(by * 10); this.d += this.d ? `m${t10(X - this.x, true)}${t10(Y - this.y)}` : `M${t10(X, true)}${t10(Y)}`; this.d += q ? `q${t10(Math.round(q[0] * 10) - X, true)}${t10(Math.round(q[1] * 10) - Y)}${t10(U - X)}${t10(V - Y)}` : `l${t10(U - X, true)}${t10(V - Y)}`; this.x = U; this.y = V; } }
const three = (): Row[] => [new Row(), new Row(), new Row()], said = (r: Row[]): Stitches => [r[0].d, r[1].d, r[2].d];
const put = (out: Row[], ax: number, ay: number, bx: number, by: number, r: number) => out[r < 0.52 ? 0 : r < 0.78 ? 1 : 2].add(ax, ay, bx, by);
/** Rows of running stitch across a shape (its lines, even-odd), turned by the grain. */
export function sew(ls: readonly (readonly P2[])[], g: Grain, o: SewOptions): Stitches {
  const { gap, len, rest = 3.5, seed = 0, inset = gap * 0.34 } = o, a = (g.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), per = len + rest, rows = new Map<number, number[]>(), out = three();
  for (const l of ls) for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
    const ax = l[j][0] - g.x, ay = l[j][1] - g.y, bx = l[i][0] - g.x, by = l[i][1] - g.y, u0 = ax * c + ay * s, v0 = (-ax * s + ay * c) / gap, u1 = bx * c + by * s, v1 = (-bx * s + by * c) / gap; if (v0 === v1) continue;
    const lo = Math.min(v0, v1), hi = Math.max(v0, v1); for (let k = Math.ceil(lo - 0.5); k + 0.5 < hi; k++) { const t = (k + 0.5 - v0) / (v1 - v0); let r = rows.get(k); if (!r) rows.set(k, (r = [])); r.push(u0 + (u1 - u0) * t); }
  }
  for (const [k, r] of rows) {
    r.sort((p, q) => p - q); const v = (k + 0.5) * gap, ph = jog(k, 7, seed) * per;
    for (let i = 0; i + 1 < r.length; i += 2) {
      const lo = r[i] + inset, hi = r[i + 1] - inset; if (hi - lo < 0.6) continue;
      for (let n = Math.floor((lo - ph) / per); ph + n * per < hi; n++) {
        const e = jog(k, n, seed), p = ph + n * per + e * rest * 0.8, u0 = Math.max(lo, p), u1 = Math.min(hi, p + len); if (u1 - u0 < gap * 0.22) continue;
        // a hand never sews two threads quite parallel
        const w0 = v + (jog(n, k, 3) - 0.5) * gap * 0.22, w1 = v + (jog(n, k, 5) - 0.5) * gap * 0.22;
        put(out, g.x + u0 * c - w0 * s, g.y + u0 * s + w0 * c, g.x + u1 * c - w1 * s, g.y + u1 * s + w1 * c, jog(n, k, 11 + seed));
      }
    }
  }
  return said(out);
}
const inside = (ls: readonly (readonly P2[])[], x: number, y: number): boolean => { let s = false; for (const l of ls) for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const a = l[i], b = l[j]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) s = !s; } return s; };
/** Rows of stitches that run ALONG a bent axis (an arm through its elbow, a tail, a leaning back): they bend with it. `wide`: half as far across as rows go. */
export function sewAlong(ls: readonly (readonly P2[])[], axis: readonly P2[], wide: number, o: SewOptions): Stitches {
  const { gap, len, rest = 3.5, seed = 0 } = o, out = three(), pts: P2[] = [axis[0]]; for (const p of axis) { const q = pts[pts.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 3) pts.push(p); }
  if (pts.length < 2) return sew(ls, { x: axis[0][0], y: axis[0][1], rot: 90 }, o);
  const at: number[] = [0], dir: P2[] = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); at.push(at[i - 1] + l); dir.push([(pts[i][0] - pts[i - 1][0]) / l, (pts[i][1] - pts[i - 1][1]) / l]); }
  const L = at[at.length - 1], soft = Math.max(6, wide * 0.7);
  const spot = (s: number, t: number): P2 => {
    let i = 0; while (i < dir.length - 1 && s > at[i + 1]) i++;
    let [dx, dy] = dir[i]; const p = pts[i], x = p[0] + dx * (s - at[i]), y = p[1] + dy * (s - at[i]);
    // the turn is spread over a stretch on both sides of a joint
    if (i < dir.length - 1 && at[i + 1] - s < soft) { const k = 0.5 * (1 - (at[i + 1] - s) / soft); dx += (dir[i + 1][0] - dx) * k; dy += (dir[i + 1][1] - dy) * k; } else if (i > 0 && s - at[i] < soft) { const k = 0.5 * (1 - (s - at[i]) / soft); dx += (dir[i - 1][0] - dx) * k; dy += (dir[i - 1][1] - dy) * k; }
    const l = Math.hypot(dx, dy) || 1; return [x - (dy / l) * t, y + (dx / l) * t];
  };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const l of ls) for (const [x, y] of l) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const ok = (p: P2) => p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1 && inside(ls, p[0], p[1]), per = len + rest, R = Math.ceil(wide / gap), over = wide * 1.3;
  for (let k = -R; k < R; k++) for (let n = Math.floor(-over / per) - 1; n * per < L + over; n++) {
    const e = jog(k, n, seed), t = (k + 0.5) * gap + (e - 0.5) * gap * 0.2; let a = n * per + jog(k, 7, seed) * per + e * rest * 0.8, b = a + len; const ia = ok(spot(a, t)), ib = ok(spot(b, t));
    if (!ia || !ib) { const m = (a + b) / 2; if (!ia && !ib) { if (!ok(spot(m, t))) continue; } let lo = m, hi = m; if (ia) lo = a; if (ib) hi = b; if (!ia) { let q = a, w = ib ? b : m; for (let i = 0; i < 4; i++) { const z = (q + w) / 2; if (ok(spot(z, t))) w = z; else q = z; } lo = w; } if (!ib) { let q = b, w = ia ? a : m; for (let i = 0; i < 4; i++) { const z = (q + w) / 2; if (ok(spot(z, t))) w = z; else q = z; } hi = w; } a = lo + (ia ? 0 : gap * 0.3); b = hi - (ib ? 0 : gap * 0.3); if (b - a < gap * 0.25) continue; }
    const p = spot(a, t), q = spot(b, t); put(out, p[0], p[1], q[0], q[1], jog(n, k, 11 + seed));
  }
  return said(out);
}

// ───────────── sewing along a line ─────────────
/** where a ray from a point leaves a line: an anchor that stays put on a body however its outline is cut up */
function anchorOn(l: readonly P2[], closed: boolean, at: number[], ray: { x: number; y: number; dx: number; dy: number }): number | null {
  let best = -1, far = -Infinity; const N = l.length; for (let i = 0; i < (closed ? N : N - 1); i++) { const a = l[i], b = l[(i + 1) % N], ex = b[0] - a[0], ey = b[1] - a[1], q = ray.dx * ey - ray.dy * ex; if (Math.abs(q) < 1e-6) continue; const wx = a[0] - ray.x, wy = a[1] - ray.y, t = (wx * ey - wy * ex) / q, u = (wx * ray.dy - wy * ray.dx) / q; if (u >= 0 && u <= 1 && t > far) { far = t; best = at[i] + u * Math.hypot(ex, ey); } }
  return best < 0 ? null : best;
}
/** Back stitch (or running stitch, with a longer `rest`) along a line, both ways from a fixed point, so a stitch stays where it was sewn. */
export function along(l: readonly P2[], closed: boolean, len: number, rest: number, ray?: { x: number; y: number; dx: number; dy: number }): string {
  const N = l.length; if (N < 2) return ""; const at = [0]; for (let i = 1; i <= (closed ? N : N - 1); i++) at.push(at[i - 1] + Math.hypot(l[i % N][0] - l[i - 1][0], l[i % N][1] - l[i - 1][1]));
  const L = at[at.length - 1]; if (L < 2) return ""; const from = (ray && anchorOn(l, closed, at, ray)) ?? (closed ? 0 : 0), per = len + rest, d = new Row();
  const spot = (s: number): [P2, number] => { let q = closed ? ((s % L) + L) % L : Math.max(0, Math.min(L, s)); let lo = 0, hi = at.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (at[m] <= q) lo = m; else hi = m; } const a = l[lo % N], b = l[(lo + 1) % N], w = at[lo + 1] - at[lo] || 1, t = (q - at[lo]) / w; return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], lo]; };
  const one = (a: number, b: number) => { if (b - a < Math.min(2, len * 0.25)) return; const [p] = spot(a), [m] = spot((a + b) / 2), [q] = spot(b), bend = Math.abs((m[0] - p[0]) * (q[1] - p[1]) - (m[1] - p[1]) * (q[0] - p[0])) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1); d.add(p[0], p[1], q[0], q[1], bend > 0.6 ? [2 * m[0] - (p[0] + q[0]) / 2, 2 * m[1] - (p[1] + q[1]) / 2] : undefined); };
  if (closed) { const half = L / 2; for (let s = rest / 2; s < half; s += per) one(from + s, from + Math.min(half - rest / 2, s + len)); for (let s = rest / 2; s < half; s += per) one(from - Math.min(half - rest / 2, s + len), from - s); }
  else { for (let s = from + rest / 2; s < L; s += per) one(s, Math.min(L, s + len)); for (let s = from - rest / 2; s > 0; s -= per) one(Math.max(0, s - len), s); }
  return d.d;
}

// ───────────── any SVG shape as lines ─────────────
const flats = new Map<string, { line: P2[]; closed: boolean }[]>();
/** A path as polylines, curves cut into short straight pieces about `step` units long. */
export function flatten(d: string, step: number): { line: P2[]; closed: boolean }[] {
  const key = `${step.toFixed(3)}|${d}`, had = flats.get(key); if (had) return had;
  const out: { line: P2[]; closed: boolean }[] = [], tok = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []; let i = 0, x = 0, y = 0, sx = 0, sy = 0, cmd = "", cx = 0, cy = 0, was = "", cur: P2[] = [];
  const num = () => Number(tok[i++] ?? 0), to = (a: number, b: number) => { cur.push([a, b]); x = a; y = b; }, end = (closed: boolean) => { if (cur.length > 1) out.push({ line: cur, closed }); cur = []; };
  const bez = (a: P2, b: P2, c: P2, e: P2) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1]) + Math.hypot(e[0] - c[0], e[1] - c[1]), n = Math.max(2, Math.min(40, Math.ceil(l / step))); for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; cur.push([u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * e[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * e[1]]); } x = e[0]; y = e[1]; };
  // arc flags may be written together ("a1 1 0 01.5 0")
  const flag = () => { const t = tok[i]; if (t && t.length > 1 && /^[01]/.test(t)) { tok[i] = t.slice(1); return Number(t[0]); } return num(); };
  let guard = 0; while (i < tok.length && guard++ < 20000) {
    if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++]; else if (cmd === "M") cmd = "L"; else if (cmd === "m") cmd = "l";
    const r = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), ox = r ? x : 0, oy = r ? y : 0; if (C !== "M" && C !== "Z" && !cur.length) cur.push([x, y]);
    if (C === "Z") { if (cur.length) { end(true); } x = sx; y = sy; }
    else if (C === "M") { end(false); const a = num() + ox, b = num() + oy; sx = a; sy = b; to(a, b); }
    else if (C === "L") { const a = num() + ox, b = num() + oy; to(a, b); }
    else if (C === "H") to(num() + ox, y); else if (C === "V") to(x, num() + oy);
    else if (C === "C" || C === "S") { const a: P2 = C === "C" ? [num() + ox, num() + oy] : /[CS]/.test(was) ? [2 * x - cx, 2 * y - cy] : [x, y], b: P2 = [num() + ox, num() + oy], e: P2 = [num() + ox, num() + oy]; bez([x, y], a, b, e); cx = b[0]; cy = b[1]; }
    else if (C === "Q" || C === "T") { const q: P2 = C === "Q" ? [num() + ox, num() + oy] : /[QT]/.test(was) ? [2 * x - cx, 2 * y - cy] : [x, y], e: P2 = [num() + ox, num() + oy], a: P2 = [x, y]; bez(a, [a[0] + (q[0] - a[0]) * (2 / 3), a[1] + (q[1] - a[1]) * (2 / 3)], [e[0] + (q[0] - e[0]) * (2 / 3), e[1] + (q[1] - e[1]) * (2 / 3)], e); cx = q[0]; cy = q[1]; }
    else if (C === "A") {
      let rx = Math.abs(num()), ry = Math.abs(num()); const ph = (num() * Math.PI) / 180, big = flag(), sw = flag(), ex = num() + ox, ey = num() + oy, c = Math.cos(ph), s = Math.sin(ph), dx = (x - ex) / 2, dy = (y - ey) / 2, px = c * dx + s * dy, py = -s * dx + c * dy;
      if (!rx || !ry || (!dx && !dy)) { to(ex, ey); } else {
        const k = (px * px) / (rx * rx) + (py * py) / (ry * ry); if (k > 1) { rx *= Math.sqrt(k); ry *= Math.sqrt(k); }
        const f = (big === sw ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * py * py - ry * ry * px * px) / (rx * rx * py * py + ry * ry * px * px))), qx = (f * rx * py) / ry, qy = (-f * ry * px) / rx, mx = c * qx - s * qy + (x + ex) / 2, my = s * qx + c * qy + (y + ey) / 2, t0 = Math.atan2((py - qy) / ry, (px - qx) / rx); let dt = Math.atan2((-py - qy) / ry, (-px - qx) / rx) - t0; if (sw && dt < 0) dt += Math.PI * 2; if (!sw && dt > 0) dt -= Math.PI * 2;
        const n = Math.max(3, Math.min(48, Math.ceil((Math.abs(dt) * Math.max(rx, ry)) / step))); for (let q = 1; q <= n; q++) { const t = t0 + (dt * q) / n, u = Math.cos(t) * rx, v = Math.sin(t) * ry; cur.push([c * u - s * v + mx, s * u + c * v + my]); } x = ex; y = ey;
      }
    } else i++;
    was = C;
  }
  end(false); if (flats.size > 3000) flats.clear(); flats.set(key, out); return out;
}
/** the way a shape is long, degrees from the x axis, and how much longer than wide */
export function lie(ls: readonly (readonly P2[])[]): { x: number; y: number; rot: number; k: number; w: number; h: number } {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, A = 0, X = 0, Y = 0, xx = 0, yy = 0, xy = 0;
  for (const l of ls) for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [ax, ay] = l[j], [bx, by] = l[i], f = ax * by - bx * ay; A += f; X += (ax + bx) * f; Y += (ay + by) * f; xx += (ax * ax + ax * bx + bx * bx) * f; yy += (ay * ay + ay * by + by * by) * f; xy += (ax * by + 2 * ax * ay + 2 * bx * by + bx * ay) * f; x0 = Math.min(x0, bx); x1 = Math.max(x1, bx); y0 = Math.min(y0, by); y1 = Math.max(y1, by); }
  const w = x1 - x0, h = y1 - y0; if (Math.abs(A) < 1e-6) return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, rot: w >= h ? 0 : 90, k: 1, w, h };
  A /= 2; const cx = X / (6 * A), cy = Y / (6 * A), a = xx / (12 * A) - cx * cx, b = yy / (12 * A) - cy * cy, c = xy / (24 * A) - cx * cy, m = (a + b) / 2, q = Math.hypot((a - b) / 2, c), k = Math.sqrt(Math.max(1, (m + q) / Math.max(1e-6, m - q)));
  return { x: cx, y: cy, rot: (Math.atan2(2 * c, a - b) * 90) / Math.PI, k, w, h };
}
