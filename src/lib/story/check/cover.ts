import { FLOOR, frameOf, partAt, type Placed } from "../../../remotion/stage/catalog";
import { project } from "../../../remotion/stage/camera3";
import { pieceDepth, footOf } from "../../../remotion/stage/lensframe";
import { fromMetres, roomAt } from "../../../remotion/stage/room";
import type { SeenBody } from "../types";
import type { Slab } from "./flat";

/** What stands between the lens and somebody: pieces of the set, machines and house fronts count like bodies do (STORY 7, C1 and C10). */
// the played frame is read as it comes
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
type P3 = [number, number, number];
/** a solid patch of the picture, 0..1 each way, and how far from the lens it is */
export type Patch = { id: string; z: number; box: [number, number, number, number] };
const W = 1080, H = 1920;
/** how high the kit's own pieces are, px over the furniture line, where they are high enough to hide a head */
const TALL: Record<string, number> = { door: 780, hut: 700, building: 1000, almirah: 640, shelf: 640, fridge: 540, counter: 300, stall: 290, tree: 0, plant: 0, lamp: 0 };

/** the solid parts of a piece in stage px: [left, top, right, bottom]; rings, lines and what one sees through are air */
function solids(p: Placed, things: ReadonlyMap<string, Any>): [number, number, number, number][] {
  if (p.def.row === "wall") return []; const foot = footOf(p);
  if (p.build) { const f = frameOf(p.build), cx = p.x + p.w / 2, y0 = FLOOR + f.base; return f.wall ? [] : p.build.parts.map((s) => { const [x, y] = partAt(s, f), X = cx + (p.flip ? -x : x) * f.k, w = (s.size[0] * f.k) / 2, h = (s.size[1] * f.k) / 2; return [X - w, y0 - y * f.k - h, X + w, y0 - y * f.k + h]; }); }
  const t = p.thing ? things.get(p.thing) : undefined;
  if (t?.parts?.length) { if ((t.seeThrough ?? 0) > 0.4) return []; const size = (t.height ?? 1) * 520, cx = p.x + p.w / 2; return (t.parts as Any[]).filter((q) => !/^(?:ring|line|arc|text)$/.test(q.shape) && (q.opacity ?? 1) > 0.6 && !/glow|flame/.test(q.role)).map((q) => [cx + ((q.x - 50 - q.w / 2) / 100) * size, foot - ((100 - q.y + q.h / 2) / 100) * size, cx + ((q.x - 50 + q.w / 2) / 100) * size, foot - ((100 - q.y - q.h / 2) / 100) * size]); }
  const h = TALL[p.kind]; return h ? [[p.x + p.w * 0.06, foot - h, p.x + p.w * 0.94, foot]] : [];
}
/** the same pieces as solids of the room, for lines of sight (flat.ts) */
export const slabsOf = (q: Any, things: ReadonlyMap<string, Any>): Slab[] => (q.pl.layout.placed as Placed[]).flatMap((p) => { const d = pieceDepth(p); return solids(p, things).filter(([l, t, r, b]) => r - l > 24 && b - t > 24).map(([l, t, r, b]): Slab => { const a = roomAt(l, t, d), z = roomAt(r, b, d), deep = Math.min(1.2, Math.abs(z[0] - a[0]) / 2); return { id: p.id, lo: [Math.min(a[0], z[0]), Math.min(a[1], z[1]), a[2] - deep], hi: [Math.max(a[0], z[0]), Math.max(a[1], z[1]), a[2] + 0.2] }; }); });
/** every solid patch of this picture */
export function patchesOf(q: Any, w: Any, u: number, travel: boolean, things: ReadonlyMap<string, Any>): Patch[] {
  const out: Patch[] = [], cam = q.solved?.cam, put = (id: string, pts: P3[], foot: P3) => { if (!cam) return; const l = pts.map((p) => project(cam, p)); if (l.some((s) => !(s.k > 0))) return; const xs = l.map((s) => s.x / W), ys = l.map((s) => s.y / H), box: Patch["box"] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; if (box[2] > 0 && box[0] < 1 && box[3] > 0 && box[1] < 1) out.push({ id, z: project(cam, foot).z, box }); };
  if (!travel) for (const p of q.pl.layout.placed as Placed[]) { const d = pieceDepth(p); for (const [l, t, r, b] of solids(p, things)) if (r - l > 24 && b - t > 24) put(p.id, [roomAt(l, t, d), roomAt(r, t, d), roomAt(l, b, d), roomAt(r, b, d)], roomAt(p.x + p.w / 2, footOf(p), d)); }
  for (const m of w.assemblies ?? []) { const path: Any[] = (w.supports ?? []).filter((x: Any) => x.who === m.id).at(-1)?.path ?? [], at: P3 | undefined = path.filter((k) => k.t <= u).at(-1)?.at ?? path[0]?.at, [L, T] = m.size as P3; if (!at || !(L > 0.5) || path.length > 1) continue; /* (the lower part of it: over that there is glass or nothing) */ put(m.id, ([[-1, 0], [1, 0], [-1, 0.55], [1, 0.55]] as const).map(([s, h]) => fromMetres([at[0] + (s * L) / 2.2, at[1] + T * h, at[2]])), fromMetres(at)); }
  return out;
}
/** what would stand between the lens and those a set-up is about is carried out, as both engines do it (lens2d.tsx, world3.tsx) */
export function carriedOut(patches: readonly Patch[], frame: readonly { b: SeenBody; z: number }[], /** what the engine leaves standing: what somebody is at, all of it for a lens that looks straight ahead */ stays: (id: string) => boolean = () => false, /** a built set asks how much of a standing body it covers, also of somebody who swims (world3.tsx, aside3) */ solid = false): Patch[] {
  const low = (p: Patch, b: SeenBody) => { if (!solid) return false; const h = Math.max(b.box[3] - b.box[1], ((b.box[2] - b.box[0]) * W) / H); return Math.min(p.box[3], b.box[3]) - Math.max(p.box[1], b.box[3] - h) < h * 0.3; };
  const gone = new Set<string>(); for (const p of patches) if (!stays(p.id)) for (const { b, z } of frame) if (p.z < z - 0.35 && Math.min(p.box[2], b.box[2]) - Math.max(p.box[0], b.box[0]) > (b.box[2] - b.box[0]) * 0.12 && !(b.on ?? "").startsWith(p.id) && !low(p, b)) gone.add(p.id); return patches.filter((p) => !gone.has(p.id));
}
const clip = (v: number) => Math.max(0, Math.min(1, v));
/** how well one sees somebody: whoever looks out of a window or over a counter is seen by the head, however much of the rest is behind it */
export const freeOfAll = (b: SeenBody): number => { const c = b.clear ?? 1; return (b.brow ?? 0) >= 0.6 && c >= 0.2 ? Math.max(c, 0.6) : c; };
/** how far from the lens somebody is */
export const depthIn = (cam: Any, at: P3): number => { try { return project(cam, fromMetres(at)).z; } catch { return NaN; } };
/** what covers them: the share of the body that is free, and whether the face is */
export function freeOf(b: SeenBody, z: number, patches: readonly Patch[], bodies: readonly { b: SeenBody; z: number }[], /** a built set: what stands in one line with them goes through them */ solid = false, /** and whether something else is before a point of the picture, 0..1 up the body */ also?: (x: number, up: number) => string | undefined): { clear: number; face: boolean; by?: string } {
  // (whoever sits on it, stands in it or hides behind it has it round them on purpose)
  const own = (id: string) => (b.on ?? "").split(/[ .]/)[0] === id, near = patches.filter((p) => p.z < z - (solid ? 0.05 : 0.25) && !own(p.id)).map((p) => ({ id: p.id, box: p.box })), folk = bodies.filter((o) => o.b !== b && (!o.b.thing || !solid && !(b.on ?? "").includes(o.b.who) && !(o.b.on ?? "").includes(b.who) && b.touches !== o.b.who) && o.z < z - (solid ? 0.5 : 0.1)).map((o) => { const [l, t, r, d] = o.b.box, x = (r - l) * (o.b.thing ? 0.12 : 0.22), y = (d - t) * (o.b.thing ? 0.12 : 0.04); return { id: o.b.who, box: [l + x, t + y, r - x, d] as Patch["box"] }; }), all = [...near, ...folk];
  if (!all.length && !also) return { clear: 1, face: true }; const over = (x: number, y: number) => all.find(({ box }) => x > box[0] && x < box[2] && y > box[1] && y < box[3]) ?? (() => { const id = also?.(clip((x - b.box[0]) / (b.box[2] - b.box[0])), clip((b.box[3] - y) / (b.box[3] - b.box[1]))); return id ? { id, box: b.box } : undefined; })();
  let free = 0, n = 0; const by = new Map<string, number>(), hit = (id: string) => by.set(id, (by.get(id) ?? 0) + 1); const [l, t, r, d] = solid ? b.box : /* (only what is in the picture can be hidden) */ [Math.max(0, b.box[0]), Math.max(0, b.box[1]), Math.min(1, b.box[2]), Math.min(1, b.box[3])];
  for (const fx of [0.26, 0.38, 0.5, 0.62, 0.74]) for (const fy of [0.06, 0.16, 0.27, 0.38, 0.49, 0.6, 0.71, 0.82, 0.93]) { const o = over(l + (r - l) * fx, t + (d - t) * fy); n++; if (o) hit(o.id); else free++; }
  let face = true; if (b.head) { const [x, y, k] = b.head, pts = ([[0, 0], [-0.5, 0], [0.5, 0], [0, -0.5], [0, 0.5]] as const).map(([dx, dy]) => over(x + dx * k, y + (dy * k * W) / H)), c = pts.filter(Boolean); face = !(c.length >= 3 || pts[0] && c.length >= 2); if (!face) hit(c[0]!.id); }
  const worst = [...by].sort((p, q) => q[1] - p[1])[0]?.[0]; return { clear: free / n, face, ...(worst ? { by: worst } : {}) };
}
