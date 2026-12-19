/**
 * Geometry for creatures: the prop system's base marks (ellipse, blob, stick, line, pattern; prop/geom.ts) plus what
 * bodies need: a two-bone limb solved by analytic IK (A8: the same in 2D and 3D), a tapered limb outline, a tapered
 * body along a bending spine (fish, snakes, necks, tails), rotation of points, and seeded blinks. All pure.
 */
import { blob, ellD, ellipse, f, INK, line, mix, poly, shade, smoothD, stick, type Pt } from "../prop/geom";
import type { Prim, PrimRole } from "../prop/types";
import { rand } from "../stage/seed";

export { blob, ellD, ellipse, f, INK, line, mix, poly, shade, smoothD, stick, type Pt };

export const clamp = (v: number, a: number, b: number) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : a);
export const TAU = Math.PI * 2;
export const deg = (r: number) => (r * 180) / Math.PI;
export const rad = (d: number) => (d * Math.PI) / 180;
export const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerpP = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
export const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** a point at `len` along angle `ang` (radians, 0 = right, +π/2 = down, the SVG way) from `o` */
export const polar = (o: Pt, len: number, ang: number): Pt => [o[0] + Math.cos(ang) * len, o[1] + Math.sin(ang) * len];
/** rotate a point about `o` by `a` radians */
export const turn = (p: Pt, a: number, o: Pt = [0, 0]): Pt => {
  const c = Math.cos(a), s = Math.sin(a), x = p[0] - o[0], y = p[1] - o[1];
  return [o[0] + x * c - y * s, o[1] + x * s + y * c];
};
/** smooth 0..1 */
export const ease = (u: number) => { const t = clamp(u, 0, 1); return t * t * (3 - 2 * t); };
/** a cycle position 0..1 */
export const cyc = (x: number) => ((x % 1) + 1) % 1;

/**
 * Two-bone IK: where the middle joint (a knee, an elbow, a hock) goes so that `root` → mid is `l1` long and mid →
 * `target` is `l2`. `bend` +1 or −1 picks the side the joint bends to. A target out of reach is pulled in.
 */
export function ik(root: Pt, target: Pt, l1: number, l2: number, bend: 1 | -1): { mid: Pt; end: Pt } {
  const dx = target[0] - root[0], dy = target[1] - root[1];
  const d0 = Math.hypot(dx, dy) || 1e-6;
  const d = clamp(d0, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
  const base = Math.atan2(dy, dx);
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const a = Math.acos(cosA);
  const mid = polar(root, l1, base + bend * a);
  const end = polar(root, d, base);
  return { mid, end };
}

/**
 * A limb as one closed outline through its joints, `w` wide at each joint, with a round end: legs, arms, necks,
 * tails. Pure path; fill it with `fillLimb`.
 */
export function limbD(pts: Pt[], w: number[]): string {
  if (pts.length < 2) return "";
  const n = pts.length, L: Pt[] = [], R: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len, hw = (w[Math.min(i, w.length - 1)] ?? 4) / 2;
    L.push([pts[i][0] + nx * hw, pts[i][1] + ny * hw]);
    R.push([pts[i][0] - nx * hw, pts[i][1] - ny * hw]);
  }
  const endW = (w[Math.min(n - 1, w.length - 1)] ?? 4) / 2, startW = (w[0] ?? 4) / 2;
  // down the left side, round the end, back up the right side, round the start
  return `${smoothD(L)}A${f(endW)} ${f(endW)} 0 0 0 ${f(R[n - 1][0])} ${f(R[n - 1][1])}${smoothD([...R].reverse(), false)}A${f(startW)} ${f(startW)} 0 0 0 ${f(L[0][0])} ${f(L[0][1])}Z`;
}
export const fillLimb = (pts: Pt[], w: number[], fill: string, role: PrimRole = "body", o: Partial<Prim> = {}): Prim => {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { d: limbD(pts, w), fill, role, hint: { shape: "capsule", cx: (Math.min(...xs) + Math.max(...xs)) / 2, cy: (Math.min(...ys) + Math.max(...ys)) / 2, w: Math.max(4, Math.max(...xs) - Math.min(...xs)), h: Math.max(4, Math.max(...ys) - Math.min(...ys)) }, ...o };
};

/**
 * A body along a spine (head end last): at each spine point the half-width is `half(s)` for s 0 (tail) .. 1 (head).
 * Returns the closed outline (a fish, a snake, a crocodile, a worm). The ends are rounded by the half-widths.
 */
export function spineBodyD(spine: Pt[], half: (s: number) => number): { d: string; top: Pt[]; bottom: Pt[] } {
  const n = spine.length, top: Pt[] = [], bottom: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const nx = dy / len, ny = -dx / len, h = Math.max(0.5, half(n > 1 ? i / (n - 1) : 0));
    top.push([spine[i][0] + nx * h, spine[i][1] + ny * h]);
    bottom.push([spine[i][0] - nx * h, spine[i][1] - ny * h]);
  }
  const d = `${smoothD(top)}${smoothD([...bottom].reverse(), false)}Z`;
  return { d, top, bottom };
}

/** an even spine of n points from a to b, bent by `wave(s)` (an offset across it, s 0..1) */
export function spine(a: Pt, b: Pt, n: number, wave: (s: number) => number): Pt[] {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  return Array.from({ length: Math.max(2, n) }, (_, i) => { const s = i / (Math.max(2, n) - 1), o = wave(s); return [a[0] + dx * s + nx * o, a[1] + dy * s + ny * o] as Pt; });
}

/** a filled path mark */
export const fill = (d: string, color: string, role: PrimRole = "body", o: Partial<Prim> = {}): Prim => ({ d, fill: color, role, ...o });
/** a stroked path mark */
export const stroke = (d: string, color: string, sw: number, role: PrimRole = "detail", o: Partial<Prim> = {}): Prim => ({ d, stroke: color, sw, role, ...o });
/** a leaf: a pointed oval from `a` to `b`, `w` wide (ears, feathers, wings, fins) */
export function leafD(a: Pt, b: Pt, w: number, bulge = 0.5): string {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  const m: Pt = [a[0] + dx * bulge, a[1] + dy * bulge];
  const c1: Pt = [m[0] + nx * w, m[1] + ny * w], c2: Pt = [m[0] - nx * w, m[1] - ny * w];
  return `M${f(a[0])} ${f(a[1])}Q${f(c1[0])} ${f(c1[1])} ${f(b[0])} ${f(b[1])}Q${f(c2[0])} ${f(c2[1])} ${f(a[0])} ${f(a[1])}Z`;
}
export const leaf = (a: Pt, b: Pt, w: number, color: string, role: PrimRole = "body", o: Partial<Prim> & { bulge?: number } = {}): Prim => {
  const { bulge, ...rest } = o;
  return { d: leafD(a, b, w, bulge ?? 0.5), fill: color, role, hint: { shape: "lens", cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, w: dist(a, b), h: w * 1.2, rot: deg(Math.atan2(b[1] - a[1], b[0] - a[0])) }, ...rest };
};
/** a rotated ellipse */
export function ellRot(cx: number, cy: number, rx: number, ry: number, a: number, color: string, role: PrimRole = "body", o: Partial<Prim> = {}): Prim {
  const tf = a ? `rotate(${f(deg(a))} ${f(cx)} ${f(cy)})` : undefined;
  return { d: ellD(cx, cy, rx, ry), fill: color, role, hint: { shape: "ellipse", cx, cy, w: rx * 2, h: ry * 2, rot: deg(a) }, ...(tf ? { tf } : {}), ...o };
}
/** a closed polygon through points (sharp corners) */
export const polyD = (p: Pt[]) => (p.length ? `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}Z` : "");
/** the shadow on the ground under a creature */
export const groundShadow = (w: number, k = 1): Prim => ({ d: ellD(0, 0, Math.max(6, w * 0.5), Math.max(3, w * 0.07)), fill: "#000000", op: 0.16 * k, role: "shadow", ink: 0 });

/**
 * A blink: 1 open .. 0 shut. Every creature blinks on its own seeded beat (every 2.5–5 s, four frames), so a herd
 * never blinks together.
 */
export function blinkAt(seed: number, salt: string, frame: number, fps = 30): number {
  const period = Math.round(fps * (2.5 + rand(seed, `${salt}.blink`) * 2.5));
  const off = Math.floor(rand(seed, `${salt}.blinkoff`) * period);
  const k = (((Math.floor(frame) + off) % period) + period) % period;
  return k < 4 ? [0.4, 0, 0, 0.5][k] : 1;
}

/** a darker or lighter tone of a colour (keeps bad input harmless) */
export const darker = (c: string, k = 0.25) => shade(c, -k);
export const lighter = (c: string, k = 0.25) => shade(c, k);
export const INK_SOFT = mix(INK, "#ffffff", 0.15);

/**
 * A membrane wing (a bat, a dragon): an arm from the shoulder `root` out to the wrist and the tip along angle `a`
 * (radians), fingers fanning back to the body at `rear`, and a scalloped skin between them. Returns the skin and the
 * bones over it.
 */
export function membraneWing(root: Pt, a: number, len: number, rear: Pt, col: string, bone: string, sw: number): Prim[] {
  const wrist: Pt = [root[0] + Math.cos(a + 0.25) * len * 0.45, root[1] + Math.sin(a + 0.25) * len * 0.45];
  const tip: Pt = [root[0] + Math.cos(a) * len, root[1] + Math.sin(a) * len];
  // two more finger tips between the tip and the rear, fanned
  const f1: Pt = [wrist[0] + (tip[0] - wrist[0]) * 0.55 + (rear[0] - tip[0]) * 0.35, wrist[1] + (tip[1] - wrist[1]) * 0.55 + (rear[1] - tip[1]) * 0.35 + len * 0.12];
  const f2: Pt = [wrist[0] + (rear[0] - wrist[0]) * 0.55 + (tip[0] - wrist[0]) * 0.15, wrist[1] + (rear[1] - wrist[1]) * 0.55 + len * 0.2];
  const sc = (p: Pt, q: Pt): Pt => { const m: Pt = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; const cx = m[0] - wrist[0], cy = m[1] - wrist[1], l = Math.hypot(cx, cy) || 1; return [m[0] - (cx / l) * len * 0.08, m[1] - (cy / l) * len * 0.08]; };
  const q1 = sc(tip, f1), q2 = sc(f1, f2), q3 = sc(f2, rear);
  const d = `M${f(root[0])} ${f(root[1])}L${f(wrist[0])} ${f(wrist[1])}L${f(tip[0])} ${f(tip[1])}Q${f(q1[0])} ${f(q1[1])} ${f(f1[0])} ${f(f1[1])}Q${f(q2[0])} ${f(q2[1])} ${f(f2[0])} ${f(f2[1])}Q${f(q3[0])} ${f(q3[1])} ${f(rear[0])} ${f(rear[1])}Z`;
  const bones = `M${f(root[0])} ${f(root[1])}L${f(wrist[0])} ${f(wrist[1])}L${f(tip[0])} ${f(tip[1])}M${f(wrist[0])} ${f(wrist[1])}L${f(f1[0])} ${f(f1[1])}M${f(wrist[0])} ${f(wrist[1])}L${f(f2[0])} ${f(f2[1])}`;
  return [{ d, fill: col, role: "body", hint: { shape: "lens", cx: (root[0] + tip[0]) / 2, cy: (root[1] + tip[1]) / 2, w: len, h: len * 0.5 } }, { d: bones, stroke: bone, sw, role: "detail" }];
}
