import type { Loose } from "./action";
import { BASE, FLOOR, topOf, type Layout } from "./catalog";
import type { ActorNow } from "./play";
import { fromMetres, roomAt, toStage } from "./room";
import { pieceDepth } from "./lensframe";
import { partPoint } from "./steps";
import type { LayKey, Shot, Vec3 } from "./types";
export { afterThing } from "../prop/after";
/** What only some reels need of a moment, a download of its own (parts.ts): how a thing looks after what was done to it, and the ropes. */
const clamp = (v: number) => Math.max(0, Math.min(1, v)), mix = (a: number, b: number, w: number) => a + (b - a) * w;

/** a rope between two: from the hand (or the piece, the vehicle) to what it is tied to, length by length, hanging a little; it goes out to it in the first moment */
export function ropeNow(k: LayKey & { at: string; f: number }, g: number, run: { sh: Shot }, u: number, acted: readonly ActorNow[], layout: Layout, depthOf?: (a: ActorNow) => number, cars?: Parameters<NonNullable<Loose["rope"]>>[2]): Loose[] {
  const { sh } = run, end = (id: string, to: number): Vec3 | undefined => {
    // (a vehicle has it at the bumper of the end that is towards the other one)
    const car = cars?.find((q) => q.m.id === id); if (car) { const { p, x, z } = car.f, [l, , w] = car.m.size, s = Math.sign(to - fromMetres([p[0], 0, 0])[0]) * Math.sign(x[0] || 1) * l * 0.49, e = w * 0.3 * Math.sign(z[2] || 1); return fromMetres([p[0] + x[0] * s + z[0] * e, p[1] + 0.6, p[2] + x[2] * s + z[2] * e]) as Vec3; }
    const a = acted.find((q) => q.who === id), path = a && !a.thingPx ? undefined : sh.world?.supports?.find((q) => q.who === id && q.path)?.path;
    if (path) { /* (the near side of the end that is towards us) */ const big = /bus|truck|lorry|train/.test(id), n = Math.max(0, path.findLastIndex((q) => q.t <= u)), p = path[n], q = path[n + 1] ?? p, w = clamp((u - p.t) / (q.t - p.t || 1)), m = fromMetres([mix(p.at[0], q.at[0], w), mix(p.at[1], q.at[1], w) + 0.55, p.at[2] + (big ? 1.5 : 0.9)]), long = fromMetres([big ? 2.4 : 1.3, 0, 0])[0]; return [m[0] + Math.sign(to - m[0]) * long, m[1], m[2]]; }
    // (the hand where it is drawn, and round the neck of an animal)
    if (a) { if (a.spot.startsWith("off")) return undefined; const d = depthOf?.(a) ?? -roomAt(a.x, a.y)[2], h = a.at?.hand, p = a.thingPx ? { x: a.x + a.face * a.thingPx * 0.3, y: a.y - a.thingPx * 0.62 } : id === k.at ? (h ? { x: a.x + h.x, y: a.y + h.y } : partPoint(a, "hand")) : partPoint(a, "belly"); return roomAt(p.x, p.y, d) as Vec3; }
    const p = layout.placed.find((q) => q.id === id), y = FLOOR + BASE + 10; return p && (roomAt(p.x + p.w / 2, y - Math.min(230, y - (topOf(p)?.y ?? 0)), pieceDepth(p) - 0.4) as Vec3);
  }, B = end(k.line!, 0), A = B && (end(k.at, B[0]) ?? [B[0] + (B[0] > 0 ? -2.4 : 2.4), 0.1, B[2]]), E = A && end(k.line!, A[0]); if (!A || !E) return [];
  const P = (w: number) => { const p = A.map((v, m) => mix(v, E[m], w)) as Vec3, q = toStage([p[0], Math.max(0.05, p[1] - Math.sin(w * Math.PI) * 0.5), p[2]]), foot = toStage([p[0], 0, p[2]]); return { x: q.x, y: foot.y, up: foot.y - q.y, d: q.d }; };
  const a = P(0), b = P(1), n = Math.max(2, Math.min(24, Math.ceil(Math.hypot(A[0] - E[0], A[1] - E[1], A[2] - E[2]) / (((a.d + b.d) / 2) * 0.0225)))), out: Loose[] = [];
  for (let m = 0; m < n * clamp((g - k.f) / 12); m++) { const p = P(m / n), q = P((m + 1) / n); out.push({ id: k.thing, n: m, d: (p.d + q.d) / 2, x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, lift: (p.up + q.up) / 2 - 46, rot: (Math.atan2(q.y - q.up - p.y + p.up, q.x - p.x) * 180) / Math.PI + 90, rest: true }); }
  // (once everybody stands where the lens has them, it is laid again between them)
  if (out[0] && !depthOf) out[0].rope = (now, depth, c) => ropeNow(k, g, run, u, now, layout, depth, c); return out;
}
