import type { Cam } from "../../../remotion/stage/cam";
import { rayOf } from "../../../remotion/stage/camera3";
import { METRE } from "../../../remotion/stage/room";
import type { MachineNow } from "../../../remotion/world/assembly";
import type { Shape } from "../../../remotion/world/kits/shapes";
import { into, type P3 } from "../../../remotion/recipe/math";

/** IS THE PICTURE A WALL: which one solid is nearest along the lines of sight, and how much of the picture it takes. The solids are the ones both engines build. */
export type Flat = { id: string; /** of the picture */ share: number };
export type Slab = { id: string; /** room units */ lo: P3; hi: P3 };
const W = 1080, H = 1920, NX = 7, NY = 12;
type Box = [P3, P3]; type Lens = Extract<Cam, { kind: "lens" }>;
const boxes = new WeakMap<Shape, Box | null>();
/** the box round a solid, in its machine's own metres; null for what one sees through or past */
function boxOf(s: Shape): Box | null {
  const had = boxes.get(s); if (had !== undefined) return had;
  const of = (l: readonly P3[], r = 0): Box => [[0, 1, 2].map((i) => Math.min(...l.map((p) => p[i])) - r) as P3, [0, 1, 2].map((i) => Math.max(...l.map((p) => p[i])) + r) as P3];
  const b = s.fin === "glass" || s.on ? null : s.k === "box" || s.k === "ball" ? ([[0, 1, 2].map((i) => s.at[i] - s.size[i] / 2), [0, 1, 2].map((i) => s.at[i] + s.size[i] / 2)] as Box) : s.k === "plate" ? of([...s.pts, ...s.pts.map((p): P3 => [p[0] + s.thick[0], p[1] + s.thick[1], p[2] + s.thick[2]])]) : s.k === "lathe" ? of([s.a, s.b], Math.max(...s.r.map((q) => q[1])) * 0.8) : s.k === "hull" ? of(s.ribs.flatMap((r): P3[] => [[r.x, r.y0, -r.w * 0.8], [r.x, r.y1, r.w * 0.8]])) : null;
  boxes.set(s, b); return b;
}
/** how far along a line a box is met; Infinity: never. Whoever begins inside meets it at once */
function meets(o: P3, d: P3, [lo, hi]: Box): number { let a = 0, b = Infinity; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return Infinity; continue; } const p = (lo[i] - o[i]) / d[i], q = (hi[i] - o[i]) / d[i]; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); } return a <= b ? a : Infinity; }

/** `far`: what lies further off than whoever the picture is about is their background, not a wall before them (room units) */
export function flatIn(cam: Lens, ms: readonly MachineNow[], aboard: ReadonlySet<string>, slabs: readonly Slab[], far: number): Flat | null {
  const D = 30, eye: P3 = [cam.eye[0] / METRE, cam.eye[1] / METRE, (cam.eye[2] + D) / METRE], rows: { key: string; id: string; o: P3; way: (d: P3) => P3; box: Box; /** a wall that is cut away on the lens' side */ after: number }[] = [];
  for (const n of ms) { if (Math.max(...n.m.size) < 1) continue; const cut = !!n.m.closed && aboard.has(n.m.id); for (const p of n.m.parts) { const f = n.parts.get(p.id); if (!f) continue; const o = into(f, eye), z = into(f, [0, 0, 0]), after = cut && p.layer === "shell" ? 1 : 0; for (const i of p.solids) { const b = boxOf(n.m.shapes[i]); if (b) rows.push({ key: `${n.m.id}|${n.m.shapes[i].c}`, id: n.m.id, o, way: (d) => { const q = into(f, d); return [q[0] - z[0], q[1] - z[1], q[2] - z[2]]; }, box: b, after }); } } }
  for (const s of slabs) rows.push({ key: s.id, id: s.id, o: cam.eye, way: (d) => [d[0] * METRE, d[1] * METRE, d[2] * METRE], box: [s.lo, s.hi], after: 0 });
  if (!rows.length) return null; const hits = new Map<string, { id: string; n: number }>();
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
    const d = rayOf(cam, ((i + 0.5) / NX) * W, ((j + 0.5) / NY) * H); let near = far / METRE, hit: (typeof rows)[number] | null = null;
    for (const r of rows) { const w = r.way(d), t = meets(r.o, w, r.box); if (t >= near) continue; /* (the near half of it is not drawn: what is left of it is its far side) */ if (r.after && r.o[2] * (r.o[2] + w[2] * t) > 0) continue; near = t; hit = r; }
    if (hit) { const h = hits.get(hit.key) ?? { id: hit.id, n: 0 }; h.n++; hits.set(hit.key, h); }
  }
  const most = [...hits.values()].sort((a, b) => b.n - a.n)[0]; return most ? { id: most.id, share: most.n / (NX * NY) } : null;
}
/** the machine whose side, floor or roof is in the line of sight to a point (room units); a page without a lens looks straight ahead */
export function sideBefore(eye: P3 | null, to: P3, ms: readonly MachineNow[]): string | undefined {
  const M = (p: P3): P3 => [p[0] / METRE, p[1] / METRE, (p[2] + 30) / METRE], b = M(to), a: P3 = eye ? M(eye) : [b[0], b[1] + 0.4, b[2] + 9];
  for (const n of ms) { if (Math.max(...n.m.size) < 1) continue; for (const p of n.m.parts) { const f = n.parts.get(p.id); if (!f) continue; const o = into(f, a), q = into(f, b), d: P3 = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], l = Math.hypot(...d); for (const i of p.solids) { const x = /* (a boat is hollow: a box round it is no side) */ n.m.shapes[i].k === "hull" ? null : boxOf(n.m.shapes[i]); if (x && meets(o, d, x) < 1 - 0.12 / Math.max(0.2, l)) return n.m.id; } } }
  return undefined;
}
