import { add, cross, mul, sub, unit, type P3 } from "../../recipe/math";
import type { Assembly } from "../types";

/**
 * What a machine is made of. METRES in the machine's own room: x where it goes, y up, z its right-hand side; the origin lies on the
 * ground in its middle, or on the water line of what floats. A few plain solids, each of which a flat style can draw from any side
 * (kits/view.tsx) and a 3D style can build (stage3d/moving3.ts). Pure data: the same words always make the same machine.
 */
export type Shape = { c: string; /** a window, a lamp */ fin?: "glass" | "glow"; /** painted on the solid before it, seen only from its own side */ on?: boolean;
  /** a wall round people: the way its outside looks. Seen from outside it is before everybody aboard, seen from inside behind them */ out?: P3; /** of those the outermost: 1 a wall, 2 a wheel or a wing on it */ rank?: number } & (
  | { k: "box"; at: P3; size: P3; /** its top is this much of its foot along x and z */ top?: [number, number]; /** and stands this much further on */ lean?: number }
  | { k: "tube"; a: P3; b: P3; r: number; r2?: number }
  | { k: "ball"; at: P3; size: P3 }
  /** turned on a lathe from a to b: [share of the way, radius]. Always bulging, never waisted */
  | { k: "lathe"; a: P3; b: P3; r: [number, number][] }
  /** a flat piece of any outline, `thick` away from its other face */
  | { k: "plate"; pts: P3[]; thick: P3 }
  /** an open hull from the back to the front: keel, rim and half width at each rib */
  | { k: "hull"; ribs: { x: number; y0: number; y1: number; w: number }[]; inside: string }
  | { k: "line"; pts: P3[]; w: number }
  /** a rope between two parts, wherever they are */
  | { k: "rope"; from: [string, P3]; to: [string, P3]; w: number }
  | { k: "mark"; pts: P3[] }
);
type Part = Assembly["parts"][number];
export type Grip = { part: string; at: P3 };
export type Machine = Assembly & {
  shapes: Shape[]; grips: Record<string, Grip>; /** the part each seat is fixed to: a saddle goes up and down with the back */ on: Record<string, string>;
  /** people sit behind its walls: the near half is cut away when somebody named is in it */ closed?: boolean;
  /** how high the ceiling is over a seat, m; none: open */ roof?: Record<string, number>;
  /** its origin is the water line */ floats?: boolean;
  /** it is the ground of the scene (mount.ts), and the land lies this much under it, m */ under?: boolean; low?: number; /** and so far off its parts stand that go past, m */ far?: Record<string, number>;
};

/** the round of a circle at p, facing n */
export function ring(p: P3, n0: P3, r: number, n = 18, squash = 1): P3[] {
  const n1 = unit(n0), u = unit(cross(Math.abs(n1[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], n1)), v = cross(n1, u);
  return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return add(p, add(mul(u, Math.cos(a) * r), mul(v, Math.sin(a) * r * squash))); });
}
/** a turned profile without corners: the same line through the same points, bent */
export function bent(r: readonly (readonly [number, number])[], per = 4): [number, number][] {
  if (r.length < 4) return r.map(([u, v]) => [u, v]); const out: [number, number][] = [], g = (i: number) => r[Math.max(0, Math.min(r.length - 1, i))];
  for (let i = 0; i < r.length - 1; i++) for (let j = 0; j < per; j++) { const t = j / per, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)], m0 = ((c[1] - a[1]) / (c[0] - a[0] || 1)) * (c[0] - b[0]), m1 = ((d[1] - b[1]) / (d[0] - b[0] || 1)) * (c[0] - b[0]), t2 = t * t, t3 = t2 * t; out.push([b[0] + (c[0] - b[0]) * t, Math.max(0.004, (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[1] + (t3 - t2) * m1)]); }
  out.push([...r[r.length - 1]] as [number, number]); return out;
}
/** a quarter-turned rectangle at p facing n: w along the ground, h up */
export function pane(p: P3, n0: P3, w: number, h: number): P3[] { const n = unit(n0), u = unit(cross(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], n)), v = cross(n, u), c = (a: number, b: number) => add(p, add(mul(u, (a * w) / 2), mul(v, (b * h) / 2))); return [c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)]; }

export const STEEL = "#8d97a3", DARK = "#2c3038", RUBBER = "#34343c", WOOD = "#a87443", PALE = "#efe6d2", GLASS = "#a9d8ea", LAMP = "#ffe28a", CLOTH = "#6b4a35";
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** darker below 0, lighter above */
export const tone = (h: string, by: number): string => (/^#[0-9a-f]{6}$/i.test(h) ? `#${hex(h).map((v) => Math.round(by < 0 ? v * (1 + by) : v + (255 - v) * by).toString(16).padStart(2, "0")).join("")}` : h);

type JointOf = NonNullable<Part["joint"]> & { /** a slide that comes round again: out at one end of its range, in at the other */ loop?: boolean };
/** The bench a machine is put together on: a part, then what it is made of. */
export class Bench {
  m: Machine; private now!: Part;
  constructor(id: string, what: string, size: P3) { this.m = { id, what, size, parts: [], seats: [], shapes: [], grips: {}, on: {} }; }
  part(id: string, o: Omit<Partial<Part>, "id" | "solids" | "joint"> & { joint?: JointOf } = {}): this { this.now = { id, solids: [], ...o }; this.m.parts.push(this.now); return this; }
  /** go on with a part that is there */
  again(id: string): this { this.now = this.m.parts.find((p) => p.id === id) ?? this.now; return this; }
  add(...s: Shape[]): this { for (const q of s) { this.now.solids.push(this.m.shapes.length); this.m.shapes.push(this.side && !q.on ? { ...q, out: this.side, rank: this.rank } : q); } return this; }
  private side: P3 | null = null; private rank = 1;
  /** what follows is on this side of whoever is aboard; null: among them */
  outside(n: P3 | null, rank = 1): this { this.side = n; this.rank = rank; return this; }
  box(at: P3, size: P3, c: string, o: { top?: [number, number]; lean?: number } = {}): this { return this.add({ k: "box", at, size, c, ...o }); }
  tube(a: P3, b: P3, r: number, c: string, r2?: number): this { return this.add({ k: "tube", a, b, r, c, ...(r2 === undefined ? {} : { r2 }) }); }
  ball(at: P3, size: P3, c: string): this { return this.add({ k: "ball", at, size, c }); }
  lathe(a: P3, b: P3, r: [number, number][], c: string): this { return this.add({ k: "lathe", a, b, r, c }); }
  plate(pts: P3[], thick: P3, c: string): this { return this.add({ k: "plate", pts, thick, c }); }
  line(pts: P3[], w: number, c: string): this { return this.add({ k: "line", pts, w, c }); }
  /** a round window or lamp on the solid before it */
  disc(p: P3, n: P3, r: number, c = GLASS, fin: Shape["fin"] = "glass", rim = STEEL): this { return this.add({ k: "mark", pts: ring(p, n, r * 1.24), c: rim, on: true }, { k: "mark", pts: ring(add(p, mul(unit(n), 0.004)), n, r), c, fin, on: true }); }
  pane(p: P3, n: P3, w: number, h: number, c = GLASS, fin: Shape["fin"] | undefined = "glass"): this { return this.add({ k: "mark", pts: pane(p, n, w, h), c, ...(fin ? { fin } : {}), on: true }); }
  grip(name: string, at: P3, part = this.now.id): this { this.m.grips[name] = { part, at }; return this; }
  seat(s: Partial<Assembly["seats"][number]> & { id: string; at: P3 }, roof?: number): this { this.m.seats.push({ role: "ride", support: "seat", face: 0, ...s }); this.m.on[s.id] = this.now.id; if (roof) (this.m.roof ??= {})[s.id] = roof; return this; }
  /** a chair: cushion top at `at`, its back behind */
  chair(at: P3, c = CLOTH, w = 0.46, back = 0.55): this { return this.box([at[0], at[1] - 0.06, at[2]], [0.44, 0.12, w], c).box([at[0] - 0.25, at[1] + back / 2 - 0.04, at[2]], [0.1, back, w], tone(c, -0.15)); }

  // ── parts that turn ──
  /** a wheel that rolls exactly as far as the machine goes */
  wheel(id: string, at: P3, r: number, o: { w?: number; c?: string; spokes?: number; parent?: string; from?: string; ratio?: number } = {}): this {
    const w = o.w ?? Math.max(0.05, r * 0.42), z = w / 2, c = o.c ?? STEEL; this.part(id, { parent: o.parent, joint: { kind: "spin", at, axis: "z" }, drive: { from: o.from ?? "drive", ratio: o.ratio ?? -180 / Math.PI / r } });
    if (o.spokes) { // a thin wheel one can see through
      const n = 22, rim = (k: number, zz: number) => Array.from({ length: n + 1 }, (_, i): P3 => { const a = (i / n) * Math.PI * 2; return [at[0] + Math.cos(a) * r * k, at[1] + Math.sin(a) * r * k, at[2] + zz]; });
      this.line(rim(0.95, 0), Math.max(0.035, r * 0.1), RUBBER); for (let i = 0; i < o.spokes; i++) { const a = (i / o.spokes) * Math.PI, x = Math.cos(a) * r * 0.9, y = Math.sin(a) * r * 0.9; this.line([[at[0] - x, at[1] - y, at[2]], [at[0] + x, at[1] + y, at[2]]], Math.max(0.01, r * 0.025), c); }
      return this.tube([at[0], at[1], at[2] - 0.05], [at[0], at[1], at[2] + 0.05], r * 0.12, c);
    }
    this.tube([at[0], at[1], at[2] - z], [at[0], at[1], at[2] + z], r, RUBBER);
    for (const s of [-1, 1]) { const zz = at[2] + s * (z + 0.004), n: P3 = [0, 0, s]; this.add({ k: "mark", pts: ring([at[0], at[1], zz], n, r * 0.6), c, on: true }); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; this.add({ k: "mark", pts: ring([at[0] + Math.cos(a) * r * 0.36, at[1] + Math.sin(a) * r * 0.36, zz + s * 0.004], n, r * 0.1, 8), c: tone(c, -0.4), on: true }); } }
    return this;
  }
  /** blades that turn with the engine: `turns` a second, about x (a screw), y (a rotor) or z (a tail rotor) */
  blades(id: string, at: P3, axis: "x" | "y" | "z", r: number, n: number, turns: number, c: string, wide = 0.12, parent?: string): this {
    this.part(id, { parent, joint: { kind: "spin", at, axis }, drive: { from: "engine", ratio: turns * 360 } });
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, d: P3 = axis === "x" ? [0, Math.cos(a), Math.sin(a)] : axis === "y" ? [Math.cos(a), 0, Math.sin(a)] : [Math.cos(a), Math.sin(a), 0], ax: P3 = axis === "x" ? [1, 0, 0] : axis === "y" ? [0, 1, 0] : [0, 0, 1], s = mul(cross(ax, d), wide * r), e = add(at, mul(d, r)), f = add(at, mul(d, r * 0.1)); this.plate([sub(f, mul(s, 0.6)), sub(e, s), add(e, s), add(f, mul(s, 0.6))], mul(ax, Math.max(0.02, r * 0.02)), i % 2 ? tone(c, 0.12) : c); }
    const h = Math.min(0.3, r * 0.24); return this.ball(at, [h, h, h], tone(c, -0.3));
  }
  /** one leg of two bones that walks: `beat` its place in the step 0..1. Its foot reaches the ground at height 0 */
  leg(id: string, hip: P3, o: { r: number; c: string; hoof?: string; beat: number; stride: number; swing?: number; parent?: string; back?: boolean; foot?: number }): this {
    const L = hip[1], knee: P3 = [hip[0] + (o.back ? -0.05 : 0.02) * L, L * 0.52, hip[2]], end: P3 = [hip[0], 0.02, hip[2]], ratio = 360 / o.stride, A = o.swing ?? 24, ph = o.beat * 360;
    this.part(id, { parent: o.parent, joint: { kind: "hinge", at: hip, axis: "z", range: [-A, A] }, drive: { from: "drive", ratio, phase: ph } }).lathe([hip[0], hip[1] + o.r * 0.7, hip[2]], [knee[0], knee[1] - o.r * 0.25, knee[2]], [[0, o.r * 0.75], [0.25, o.r * 1.12], [0.75, o.r * 0.74], [1, o.r * 0.5]], o.c);
    return this.part(`${id}.low`, { parent: id, joint: { kind: "hinge", at: knee, axis: "z", range: o.back ? [-A * 1.7, 0] : [-A * 2, 0] }, drive: { from: "drive", ratio, phase: ph - 90 } }).tube([knee[0], knee[1] + o.r * 0.1, knee[2]], [end[0], o.r * 0.5, end[2]], o.r * 0.55, o.c, o.r * 0.42).box([end[0] + (o.foot ?? 0) * 0.35, o.r * 0.32, end[2]], [o.r * 1.05 + (o.foot ?? 0), o.r * 0.64, o.r * 1.1], o.hoof ?? DARK, { top: [0.8, 0.8] });
  }
  /** an arm of two bones, its shoulder at `at`, hanging */
  arm(id: string, at: P3, up: number, low: number, r: number, c: string, o: { hand?: "claw" | "ball"; range?: [number, number]; ratio?: number; phase?: number; parent?: string; joint?: Partial<JointOf> } = {}): this {
    const e: P3 = [at[0], at[1] - up, at[2]], h: P3 = [at[0], e[1] - low, at[2]], R = o.range ?? [-22, 22], drive = { from: "drive", ratio: o.ratio ?? 200, phase: o.phase ?? 0 };
    this.part(id, { parent: o.parent, joint: { kind: "hinge", at, axis: "z", range: R, ...o.joint }, drive }).ball(at, [r * 2.7, r * 2.7, r * 2.7], tone(c, -0.12)).tube(at, e, r, c);
    this.part(`${id}.low`, { parent: id, joint: { kind: "hinge", at: e, axis: "z", range: [12, 34] }, drive: { ...drive, phase: (o.phase ?? 0) + 60 } }).ball(e, [r * 2.2, r * 2.2, r * 2.2], tone(c, -0.25)).tube(e, h, r * 0.86, c);
    if (o.hand === "claw") for (const s of [-1, 1]) this.plate([[h[0] + s * r * 0.3, h[1], h[2] - r * 0.5], [h[0] + s * r * 1.5, h[1] - r * 1.4, h[2] - r * 0.5], [h[0] + s * r * 0.6, h[1] - r * 3, h[2] - r * 0.5], [h[0] + s * r * 0.7, h[1] - r * 1.5, h[2] - r * 0.5]], [0, 0, r], DARK); else this.ball([h[0], h[1] - r * 0.7, h[2]], [r * 2.4, r * 2.6, r * 2], tone(c, -0.2));
    return this.grip(id, h, `${id}.low`);
  }
}
