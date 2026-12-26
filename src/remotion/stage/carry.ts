import type { Placing } from "../recipe/act";
import type { Recipe } from "../recipe";
import type { SceneTimeline } from "../schema";
import { arrive, fallen, floodAt, heightAt, inSeconds, isFlood, MEDIUMS, normalAt, kindOf, runOf, shakeAt, STANDS, wayOf, worldAt, worldIn, type Force, type WorldBlock, type WorldFull, type WorldSupport, type WorldSurface, type Carried } from "../world";
import { gamesOf } from "../sports/late";
import { dimsOf } from "../character/body/proportions";
import { FLOOR, topOf, type Placed } from "./catalog";
import { footOf, pieceDepth, standDepth } from "./lensframe";
import type { ActorNow, Play } from "./play";
import { POSES } from "./rig"; import { partPoint } from "./steps";
import { fromMetres, METRE, onPage, roomAt, toStage } from "./room";
import { bodyOf, unitPx } from "./styles/figure/late";
import { MODELLED, recipeFor, spotsOf } from "./styles/figure/where";
import { projectionOf } from "./styles/registry";

/**
 * PEOPLE IN THE WORLD BLOCK. The staging says who is where on the floor; the block says what carries them. Here the two
 * meet, once a frame, after the row is laid out and before any camera looks: whoever swims, hangs, climbs, rides a wave or falls is
 * taken off the floor and put where the world has them, with the world's own pose (recipe/act.ts `carried`). Everything comes from
 * the medium, the surface, the support and the force; no situation has a place of its own here.
 * Stage.tsx, the camera (lensframe.ts) and the 3D styles all read the same answer: `play.world` and the actors.
 */
export type Carries = ActorNow & Placing;
export type Worldly = Play & { world?: WorldFull; /** a page has no lens that could go along: the world is moved under whoever leaves it, metres */ off?: [number, number] };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const F = 3000;

/** where somebody or something on set is, metres of the world: a fire at the stove, a push from whoever gives it */
export function whereIn(pl: Pick<Play, "actors" | "layout"> & Partial<Play>): (id: string) => [number, number, number] | null {
  return (id) => {
    const a = pl.actors.find((q) => q.who === id), p = a ? undefined : pl.layout.placed.find((q) => q.id === id || q.thing === id), m = p && pl.layout.marks[p.id];
    const q = a ? roomAt(a.x, a.y, standDepth(pl as Play, a)) : m ? roomAt(m.x, FLOOR + 108) : null; return q ? [q[0] / METRE, Math.max(0, q[1] / METRE), (q[2] + 30) / METRE] : null;
  };
}
/**
 * The block of a shot as everything reads it (people, camera, drawings, 3D): each water once. A wave that is there as a surface is not
 * also a front that comes; and a front that comes over land finds land there, not a sea that was already standing on it.
 */
const clean = new WeakMap<object, WorldBlock>();
export function worldOf(shot: object): WorldBlock | undefined {
  const w = worldIn(shot as never); if (!w) return undefined; const had = clean.get(w); if (had) return had;
  const surfaces = w.surfaces ?? [], breaks = surfaces.some((s) => s.kind === "breaker"), sea = /^(?:water|sea)$/.test(`${w.place?.ground}`) || /^(?:sea|river)$/.test(`${w.place?.horizon?.kind}`);
  const forces = (w.forces ?? []).filter((f) => !(isFlood(f) && !f.carries && (breaks || f.shape === "everywhere"))), comes = !sea && !breaks && forces.some((f) => isFlood(f) && f.shape === "front");
  const lies = (s: WorldSurface) => comes && s.kind === "waves" && !s.from, dry = surfaces.some(lies), gone = new Set(surfaces.filter(lies).map((s) => s.id));
  // a front is drawn as a front: waves that it is said to carry would lie over the whole street before it is there. (A wave that curls is its own shape)
  const once = forces.map((f) => { if (!isFlood(f) || f.shape !== "front" || !f.carries?.surface || f.carries.surface.kind === "breaker") return f; const { mat } = f.carries.surface; return { ...f, carries: { ...f.carries, medium: "water" as const, surface: mat ? { mat } : undefined } }; });
  let out: WorldBlock = once.length === (w.forces ?? []).length && once.every((f, i) => f === w.forces![i]) ? w : { ...w, forces: once };
  if (dry) { const parts = w.medium?.parts?.filter((p) => !(p.kind === "water" && p.region === "below")); out = { ...out, surfaces: surfaces.filter((s) => !gone.has(s.id)), ...(w.medium ? { medium: { ...w.medium, parts } } : {}), supports: w.supports?.map((s) => { if (!s.on || !gone.has(s.on)) return s; const { on: _on, ...rest } = s; void _on; return rest; }) }; }
  // who kneels at some work kneels on their own legs: a body carried by its knees has no hand free for it
  const steps = (shot as { steps?: { who: string; part?: string; target?: string }[] }).steps ?? [], works = (who: string) => steps.some((x) => x.who === who && /^grasper/.test(x.part ?? "") && !!x.target && !/^(?:self|up|down|floor|ahead|behind|away)\b/.test(x.target));
  if (out.supports?.some((s) => s.by === "knees" && s.move === "still" && works(s.who))) out = { ...out, supports: out.supports.map((s) => (s.by === "knees" && s.move === "still" && works(s.who) ? { ...s, by: "feet" as const } : s)) };
  clean.set(w, out); return out;
}
/** what there is to hold on to, by its name: how it stands and what it is made of */
const HOLDS: readonly [RegExp, Pick<WorldSurface, "kind" | "mat">][] = [
  [/ladder|মই/i, { kind: "wall", mat: "ladder" }], [/rope|vine|cable|wire|chain|দড়ি|রশি/i, { kind: "rope", mat: "rope" }], [/tree|trunk|palm|pole|mast|গাছ|খুঁটি/i, { kind: "wall", mat: "bark" }],
  [/roof|edge|ledge|bar|branch|beam|bridge|balcony|railing|window|ছাদ|কিনার|ডাল/i, { kind: "flat", mat: "tiles" }], [/./, { kind: "wall", mat: "rock" }],
];
type Man = { who: string; x: number; z: number; h: number; face: 1 | -1; /** the stage has them walk now: what carries them goes along */ walks?: boolean };
/** a piece somebody can be under: its middle, how far its top reaches to both sides, how high its underside is, metres */
export type Roofed = { x: number; z: number; half: number; clear: number };
/** where the middle of somebody on the ground may be, from left to right, so that the whole body keeps off everybody else's */
export type Room = { lo: number; hi: number; /** where even the longest gap is too short: turned that far out of the picture's plane he is short enough, degrees (90: seen from the side) */ yaw?: number };
type Settling = { films?: boolean; room?: (m: Man, by: WorldSupport) => Room | null; under?: (id: string) => Roofed | null };
/** on the ground, and longer than wide */
const lying = (s: Pick<WorldSupport, "by" | "move">) => /^(?:fours|belly|back)$/.test(kindOf(s));
/** how high a head goes on all fours, of the height: what is lower than that is gone under on the belly */
const FOURS_HIGH = 0.56;

/**
 * The block as this cast needs it: everybody at their own place instead of all in the middle, moving on when they swim or crawl, the
 * water line where the block has it, and something to hold for whoever holds on to a thing nobody has drawn.
 */
export function settled(w: WorldBlock, men: readonly Man[], now0: WorldFull, dur: number, thingAt: (id: string) => readonly [number, number, number] | null, o: Settling = {}): WorldBlock {
  const films = !!o.films;
  const surfaces: WorldSurface[] = [...(w.surfaces ?? [])], line = now0.border, wetAll = now0.medium.kind === "water", mid = w.scale && w.scale.m < 12 ? w.scale.m * 0.5 : 2.5, sec = now0.sec, taken = new Map<string, number>();
  const all = [...(w.supports ?? [])], floods = now0.forces.filter(({ f }) => isFlood(f));
  // a front that comes up to somebody's chest takes them along, whoever has nothing better to hold on to
  for (const m of men) { const mine = all.filter((s) => s.who === m.who); if (mine.some((s) => s.by !== "feet" || (s.move !== "still" && s.move !== "walk" && s.move !== "run"))) continue; for (const { f } of floods) { const at = whenDeep(f, [m.x, 0, m.z], m.h * 0.62, dur); if (at === null) continue; if (!mine.length) all.push({ who: m.who, t: 0, by: "feet", turn: { pitch: 0 }, move: "still" }); for (const s of mine) if (s.t * dur > at) all.splice(all.indexOf(s), 1); all.push({ who: m.who, t: at / dur, by: "medium", on: "@flood", turn: { pitch: 34 }, move: "paddle", effort: 3 }); break; } }
  const supports = all.map((s0): WorldSupport => {
    const s = { ...s0 }, m = men.find((q) => q.who === s.who); if (!m) return s; const ks = m.h / 1.7, flood = s.on === "@flood" ? floods[0]?.f : undefined; if (flood) delete s.on;
    // what comes before and after decides where a crawl begins and ends: he gets up where he is
    const own = all.filter((q) => q.who === s.who).sort((p, q) => p.t - q.t), at0 = own.indexOf(s0), prev = own[at0 - 1], next = own[at0 + 1], till = next ? next.t : 1;
    let on = s.on ? surfaces.find((q) => q.id === s.on) : undefined;
    const table = !on && s.on && lying(s) ? o.under?.(s.on.replace(/\.under$/, "")) ?? null : null; if (table) { delete s.on; if (s.by !== "belly" && s.by !== "back" && FOURS_HIGH * m.h > table.clear) s.by = "belly"; }
    const climbs = s.move === "climb", grips = (s.by === "hands" || s.by === "hands+feet") && (climbs || s.by === "hands");
    if (!on && grips) {
      // (a hold that nobody has drawn is made here, and drawn with the rest: stage/holds.tsx)
      const there = s.on ? thingAt(s.on) : null, id = `${there ? "piece" : "hold"}.${s.on ?? s.who}`; on = surfaces.find((q) => q.id === id);
      if (!on) { const made = HOLDS.find(([r]) => r.test(s.on ?? "rock"))![1], at = there, x = at ? at[0] : m.x + 0.42 * ks; on = { id, ...made, grip: 0.8, ...(made.kind === "flat" ? { from: [climbs ? x + 0.4 : at ? x - 0.1 : m.x - 0.24 /* (the edge is under the hands, not beyond them) */, 3.4], to: [x + 7, 3.4], edges: "drop" as const } : made.kind === "rope" ? { from: [x, 0], to: [x + 0.01, 7], A: 0.06, dir: 1 as const } : { from: [x, 0], to: [x, made.mat === "ladder" ? 5 : 9], dir: 1 as const }) }; surfaces.push(on); }
      s.on = on.id;
    }
    const n = on ? taken.get(`${on.id}|${s.who}`) ?? [...taken.keys()].filter((k) => k.startsWith(`${on!.id}|`)).length : 0; if (on) taken.set(`${on.id}|${s.who}`, n);
    const upright = on?.kind === "wall" || (on?.kind === "rope" && !!on.from && !!on.to && Math.abs(on.to[0] - on.from[0]) < Math.abs(on.to[1] - on.from[1]) * 0.35);
    if (s.turn.yaw === undefined && !upright && on?.kind !== "breaker" && !s.path) s.turn = { ...s.turn, yaw: s.by === "hands" && !climbs && on?.kind === "flat" && on.id.startsWith("hold.") ? 90 /* (whoever hangs from an edge has the wall before them) */ : 90 * m.face };
    const free = !on && !table && lying(s) ? o.room?.(m, s) ?? null : null, fit = (x: number) => (free ? clamp(x, free.lo, free.hi) : x);
    if (free?.yaw !== undefined) s.turn = { ...s.turn, yaw: (Math.sin(((typeof s.turn.yaw === "number" ? s.turn.yaw : 90 * m.face) * Math.PI) / 180) < 0 ? -1 : 1) * free.yaw };
    if (table && !s.path?.length) { // (as far under it as he is long, the head at the end he looks out of)
      const y = s.by === "belly" || s.by === "back" ? 0.16 * ks : 0.46 * ks, way = Math.sin((((typeof s.turn.yaw === "number" ? s.turn.yaw : 90 * m.face)) * Math.PI) / 180) < 0 ? -1 : 1, end = table.x + way * Math.max(-0.1, table.half - 0.42 * m.h), slow = s.move === "crawl" ? 0.12 : 0; return { ...s, ...(s.move === "crawl" ? { rate: s.rate ?? 0.3 } : {}), path: [{ t: s.t, at: [end - way * slow, y, table.z] }, { t: Math.max(s.t + 0.01, till), at: [end, y, table.z] }] }; }
    if (s.path?.length) return free ? { ...s, path: s.path.map((q) => ({ ...q, at: [fit(q.at[0]), q.at[1], q.at[2]] as [number, number, number] })) } : s;
    if (s.by === "seat") return s;
    const one = (y: number, x = m.x): WorldSupport => ({ ...s, path: [{ t: 0, at: [x, y, m.z] }] }), go = (y0: number, y1: number, v: number, x = m.x): WorldSupport => { const d = clamp((v * dur * (1 - s.t)) / 2, 0, 1.1) * m.face; return { ...s, path: [{ t: s.t, at: [x - d, y0, m.z] }, { t: 1, at: [x + d, y1, m.z] }] }; };
    const pitch = typeof s.turn.pitch === "number" ? s.turn.pitch : 0;
    // (a long way up the ground is far below: whoever climbs a high wall is on it already)
    if (films && upright && climbs && !n && on?.from && on.to && Math.abs(on.to[1] - on.from[1]) > 12) { const y = Math.min(on.from[1], on.to[1]) + 7; return { ...s, path: [{ t: s.t, at: [0, y, 0] }, { t: 1, at: [0, y + 0.35 * dur * (1 - s.t), 0] }] }; }
    if (upright) return n && climbs ? { ...s, path: [{ t: s.t, at: [0, (0.95 + 2.3 * n) * ks, 0] }, { t: 1, at: [0, (0.95 + 2.3 * n) * ks + 0.18 * dur * (1 - s.t), 0] }] } : s;
    if (on?.kind === "breaker") return n ? one(0, (on.from?.[0] ?? 0) + (on.dir ?? 1) * (on.A ?? 2) * (0.75 + 0.5 * n)) : s;
    if (on && (on.kind === "rope" || on.kind === "flat") && s.by === "hands") {
      if (climbs) return s; if (on.kind === "rope") { const [a, b] = [on.from?.[0] ?? -5, on.to?.[0] ?? 5].sort((p, q) => p - q); return { ...one(0), path: [{ t: 0, at: [clamp(m.x + apart(n) * ks, a + 0.3, b - 0.3), 0, 0] }] }; }
      // the first hangs from the end of the roof, clear of the slab; every other one from its front edge, an arm's length further along, with the face to us
      const edge = on.from?.[0] ?? m.x; return n ? { ...s, turn: { ...s.turn, yaw: s0.turn.yaw ?? -28 }, path: [{ t: 0, at: [edge + 0.1 + 0.92 * n, 0, 0.62 + OUT * ks] }] } : { ...s, path: [{ t: 0, at: [edge - OUT * ks, 0, m.z] }] };
    }
    if (on?.kind === "slope" && (s.move === "slide" || s.move === "glide") && on.from && on.to) { if (!n) return s; const [a, b] = on.from[1] >= on.to[1] ? [on.from, on.to] : [on.to, on.from], p = (u: number): [number, number, number] => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 0]; return { ...s, path: [{ t: s.t, at: p(0.16 * n) }, { t: 1, at: p(1 - 0.05 * n) }] }; }
    if (flood) { const way = wayOf(flood)?.[0] ?? 0, deep = floodAt(flood, [m.x, 0, m.z], sec); return { ...s, turn: { ...s.turn, yaw: 90 * (way || m.face) }, path: [{ t: s.t, at: [m.x, deep - 0.2 * ks, m.z] }, { t: 1, at: [m.x + way * clamp(dur * (1 - s.t) * 0.55, 0, 1.3), deep - 0.2 * ks, m.z] }] }; }
    if (s.by === "medium" || s.by === "none" || s.by === "harness") {
      const lies = pitch > 40, swims = /^(?:kick|stroke|paddle|glide)$/.test(s.move), v = s.move === "paddle" ? 0.35 : swims ? 0.6 : 0;
      // people who swim together swim the same way
      if (v && !s0.turn.yaw && men.length > 1) { m.face = men[0].face; s.turn = { ...s.turn, yaw: 90 * m.face }; }
      const sea = on && (on.kind === "waves" || on.kind === "deck") ? heightAt(now0.surfaces.find((q) => q.id === on!.id) ?? on, m.x, m.z, sec) : line;
      if (s.by === "harness") return { ...s, path: [{ t: s.t, at: [m.x, mid * 1.5, m.z] }, { t: 1, at: [m.x + 0.8 * m.face, mid * 0.62, m.z] }] };
      if (s.by === "none") { const was = [...all].reverse().find((q) => q.who === s.who && q.t < s.t), from = was?.on ? surfaces.find((q) => q.id === was.on) : undefined, top = from ? heightAt(from, m.x, m.z, sec) + 0.95 * ks : was ? 0.95 * ks : Math.max(mid, fallen(MEDIUMS[now0.medium.kind] ?? MEDIUMS.air, dur * (1 - s.t)) + 2.5);
        // a camera that is planned falls along with him (lensframe.ts); a flat picture shows the last of the way
        if (!films && !on && !was) return { ...s, path: [{ t: s.t, at: [m.x, mid * 1.9, m.z] }, { t: 1, at: [m.x, 0.3 * ks, m.z] }] };
        return one(on ? heightAt(on, m.x, m.z, sec) + 0.95 * ks : top); }
      if (wetAll || (now0.medium.kind === "vacuum") || sea === undefined) { const y = mid * 0.86 + ((men.indexOf(m) % 3) - (men.length > 1 ? 0.5 : 0)) * 0.55; return pitch > 125 ? go(y + 0.9, y - 1.2, 0.35) : v ? go(y - 0.06, y + 0.1, v) : one(y); }
      // at the top of the water: whoever swims lies in it, whoever treads it has the head out; head down is the way to the bottom
      return pitch > 125 ? { ...s, path: [{ t: s.t, at: [m.x, sea + 0.2, m.z] }, { t: Math.min(1, s.t + 1.6 / dur), at: [m.x + 0.7 * m.face, sea - 1.8, m.z] }, { t: 1, at: [m.x + 1.2 * m.face, sea - 2.8, m.z] }] } : lies ? go(sea - 0.1 * ks, sea - 0.1 * ks, v) : one(sea - 0.5 * ks);
    }
    if (on?.kind === "rope") return { ...s, path: [{ t: 0, at: [clamp(m.x, Math.min(on.from?.[0] ?? -5, on.to?.[0] ?? 5) + 0.4, Math.max(on.from?.[0] ?? -5, on.to?.[0] ?? 5) - 0.4), 0, 0] }] };
    const crawls = s.move === "crawl", rest = s.by === "belly" || s.by === "back" ? 0.16 * ks : s.by === "knees" || (s.by === "hands+feet" && !climbs) ? 0.46 * ks : s.by === "head" ? 0.95 * ks : 0;
    if (s.by === "person") { const by = men.find((q) => q.who === s.on) ?? m; delete s.on; return { ...one(1.02 * ks, by === m ? m.x : by.x - by.face * 0.26), turn: { ...s.turn, yaw: 90 * by.face } }; }
    if (crawls && s.by !== "head") {
      // he ends where he gets up, begins where he went down, and stops before whoever is in the way; arms and legs go as fast as he does
      const secs = Math.max(0.1, dur * (till - s.t)), far = m.walks ? 0 : clamp(0.4 * secs, 0, 2.2), a = next && kindOf(next) === "feet" ? -far : prev && kindOf(prev) === "feet" ? 0 : -far / 2, x0 = fit(m.x + a * m.face), x1 = fit(m.x + (a + far) * m.face), v = m.walks ? 0.4 : Math.abs(x1 - x0) / secs;
      return { ...s, rate: s.rate ?? clamp(v / 0.53, 0.06, 0.9), path: [{ t: s.t, at: [x0, rest, m.z] }, { t: Math.max(s.t + 0.01, till), at: [x1, rest, m.z] }] };
    }
    return one(rest, fit(m.x));
  });
  return { ...w, ...(surfaces.length ? { surfaces } : {}), supports };
}
/** how far the body of whoever hangs from an edge is off it: the hands reach in */
const OUT = 0.2;
/** the first in the middle, the next ones to the right and the left of it */
const apart = (n: number) => (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.85;
/** the second a front stands `deep` metres at p; null: never in this shot */
function whenDeep(f: Force, p: [number, number, number], deep: number, dur: number): number | null { if (f.size < deep) return null; for (let t = Math.max(0, f.t); t < dur; t += 0.05) if (runOf(f, t) > 0 && floodAt(f, p, t) > deep) return t; return null; }

/** a carried body fills other room than a standing one, below its spot too */
function boxed(a: Carries, at: NonNullable<ActorNow["at"]>): NonNullable<ActorNow["at"]> { const r = at.r, low = Math.max(at.foot.y + r * 0.3, at.head.y + r, at.hip.y + r * 0.5, at.hand.y, at.handF.y); void a; return { ...at, box: { ...at.box, b: low } }; }
/** the parts of a carried body again, after somebody has turned or moved it */
export const spotsCarried = (a: Carries, r: Parameters<typeof spotsOf>[1], sec: number) => { const s = spotsOf(a, r, sec); return a.carried ? boxed(a, s) : s; };

/** somebody is pulled up or climbs up over the end of the roof they stand on: whoever is there leaves them room to lie on it first */
function clearOf(w: WorldBlock, who: string, on: WorldSurface, x: number, tall: number, off: number): number {
  if (on.kind !== "flat" || !on.from || !on.to) return x; const lo = Math.min(on.from[0], on.to[0]), hi = Math.max(on.from[0], on.to[0]);
  for (const s of w.supports ?? []) { if (s.who === who || s.by !== "feet" || s.on !== on.id || !s.t) continue; const before = (w.supports ?? []).filter((q) => q.who === s.who && q.t < s.t).at(-1); if (before?.by !== "hands" || before.on !== on.id) continue; const left = (before.path?.at(-1)?.at[0] ?? lo) < (lo + hi) / 2, to = s.path?.at(-1)?.at[0] ?? (left ? lo : hi), need = 0.42 * tall + 0.45, far = 1.38 + off; x = left ? Math.max(x, Math.min(to + need, far, hi - 0.2)) : Math.min(x, Math.max(to - need, off - 1.38, lo + 0.2)); }
  return x;
}
/** whoever stands or walks as always does it on the ground that is there: a deck that heaves, a stair, a rope */
function stands(pl: Play, a: ActorNow, now: WorldFull, s?: WorldFull["supports"][string], off: readonly [number, number] = [0, 0], w?: WorldBlock, tall = 1.7): ActorNow {
  const on = now.surfaces.find((q) => q.id === (s?.s.on ?? "ground")), /* (a stair that is both a piece and the ground: whoever is up on the piece is up on the ground, not in it) */ both = on?.kind === "steps" && /^\w*(?:steps|stairs)\w*\.top$/.test(a.spot); if (a.layer !== "floor" || a.lift || (a.spot.includes(".") && !both)) return a; if (!on || on.kind === "wall" || on.kind === "waves" || on.kind === "breaker") return a;
  const d = standDepth(pl, a), p = roomAt(a.x, a.y, d), x0 = on.from && on.to ? clamp(p[0] / METRE, Math.min(on.from[0], on.to[0]) + 0.2, Math.max(on.from[0], on.to[0]) - 0.2) : p[0] / METRE, x = w ? clearOf(w, a.who, on, x0, tall, off[0]) : x0, z = (p[2] + 30) / METRE, y = heightAt(on, x, on.kind === "rope" ? 0 : z, now.sec); if (Math.abs(y) < 0.004 && on.kind !== "rope") return a;
  const to = toStage(fromMetres([x - off[0], y - off[1], on.kind === "rope" ? 0 : z])), k = d / to.d, b = { ...a, x: to.x, y: to.y, scale: a.scale * k, stood: to.d } as ActorNow; return b;
}
/** One frame: `pl` with everybody where the world has them, and the world itself. The very same `pl` for a shot without a block. */
/** what breaks breaks when the force gets there: a wall that falls, a bank that is washed away. Every other event, and a shot no force reaches, as written */
export function timed(events: Play["shot"]["events"], block: WorldBlock, dur: number, at: (id: string) => [number, number, number] | null): Play["shot"]["events"] {
  if (!Array.isArray(events) || !block.forces?.length) return events; const hard = block.forces.filter((f) => f.power >= 2 && f.kind !== "pull").map((f) => inSeconds(f, dur));
  return events.map((e) => { const id = e?.kind === "collapse" ? e.on : e?.kind === "erode" ? e.region : undefined, p = id ? at(id) : null; if (!p) return e; const u = Math.min(...hard.map((f) => arrive(f, p) / dur)); return Number.isFinite(u) && u < 0.95 ? { ...e, t: Math.max(0, u) } : e; });
}
/** the same for whoever hears it (contact.ts): the shot's events as the picture draws them */
export const timedOf = (shot: Play["shot"], here: Pick<Play, "actors" | "layout">, dur: number): Play["shot"]["events"] => { const w = worldOf(shot); return w ? timed(shot.events, w, dur, whereIn(here)) : shot.events; };
/** how the ground shakes the picture now, -1..1 */
const shaken = (world: WorldFull): number => { let x = 0; for (const { f } of world.forces) if (f.kind === "shake") x += shakeAt(f, [0, 0, 0], world.sec).x / 0.07; return clamp(x, -1, 1); };

/** what a page style sees of the room across, metres, with a hand of paper left at both sides */
/** the ground people stand on is under water now: nothing raises dust there */
export const soaked = (w: WorldFull | undefined): boolean => !!w && (w.medium.kind === "water" || (w.border ?? -9) > -0.1 || w.forces.some((q) => isFlood(q.f) && floodAt(q.f, [0, 0, 0], w.sec) > 0.05));
const PAGE_WIDE = 2.75;
/** how high over the ground a page ends; and how far to the left and the right of the middle people may be, metres: as far as a page shows the ground; a camera of its own goes further back */
const PAGE_TOP = 3.95, PAGE_HALF = 1.72, SET_HALF = 2.25;

/** how far a body that lies or crawls goes before the middle of its hips and behind it, shares of its height, measured on the body as it is drawn */
const longs = new WeakMap<object, Map<string, { front: number; back: number }>>();
function longOf(r: Recipe, a: ActorNow, s: Pick<WorldSupport, "by" | "move" | "turn">): { front: number; back: number } {
  // (upright on the knees somebody is as short as they kneel, not as long as they crawl)
  const pitch = typeof s.turn?.pitch === "number" ? Math.round(s.turn.pitch / 10) * 10 : kindOf(s) === "back" ? -84 : 82, key = `${s.by}|${s.move === "crawl"}|${pitch}`; let m = longs.get(r); if (!m) longs.set(r, (m = new Map())); const had = m.get(key); if (had) return had;
  const kind = kindOf(s), guess = kind === "fours" ? { front: 0.66, back: 0.2 } : kind === "belly" ? { front: 0.75, back: 0.5 } : { front: 0.5, back: 0.72 }; let out = guess;
  try {
    const b = bodyOf(r), H = b.H * unitPx(a, b); let front = 0, back = 0;
    for (const sec of [0.2, 0.5, 0.85, 1.2]) { const free = worldAt({ supports: [{ who: "a", t: 0, by: s.by, move: s.move, turn: { pitch, yaw: 90 } }] }, { sec, dur: 4 }).supports.a.free; if (!free || !(H > 0)) continue; const x = spotsOf({ ...a, face: 1, layer: "floor", spot: "center", from: null, moveT: 1, walking: false, clip: undefined, lift: undefined, ride: undefined, held: undefined, pose: { ...a.pose, lean: 0, hip: POSES.stand.hip }, carried: { at: [0, 0, 0], free, s: { by: s.by }, h: 1.7 } } as unknown as Carries, r, 0).box; front = Math.max(front, x.r / H); back = Math.max(back, -x.l / H); }
    if (front > 0) out = { front: clamp(front, Math.abs(pitch) < 45 ? 0.18 : 0.3, 0.85), back: clamp(back, 0.1, 0.8) };
  } catch { /* the usual one */ }
  m.set(key, out); return out;
}
/** how far somebody who stands or sits there reaches to both sides, stage px: at rest, for a stride or a gesture must not nudge whoever lies beside them */
const rests = new WeakMap<Recipe, Map<string, { l: number; r: number }>>();
function restBox(r: Recipe, a: ActorNow): { l: number; r: number } {
  const sits = !a.walking && a.pose.hip < 100, px = unitPx(a, bodyOf(r)), face = sits ? a.face : 1, key = `${sits}|${face}`; let m = rests.get(r); if (!m) rests.set(r, (m = new Map())); let had = m.get(key);
  if (!had) { try { const q = spotsOf({ ...a, face, layer: "floor", spot: "center", from: null, moveT: 1, walking: false, clip: undefined, lift: undefined, ride: undefined, held: undefined, pose: sits ? POSES.sit : POSES.stand } as unknown as ActorNow, r, 0).box, w = Math.max(q.r, -q.l), lap = 0.055 * bodyOf(r).H /* (hands in the lap, and a head is not put on somebody's knees) */; had = sits ? { l: q.l / px - (face < 0 ? lap : 0), r: q.r / px + (face > 0 ? lap : 0) } : { l: -w / px, r: w / px }; } catch { had = { l: a.at!.box.l / px, r: a.at!.box.r / px }; } m.set(key, had); }
  return { l: had.l * px, r: had.r * px };
}
const soft01 = (v: number) => { const u = clamp(v, 0, 1); return u * u * (3 - 2 * u); };
/** the end of a walk is what the others are kept clear of: nobody has to give way to somebody passing by */
const goalOf = (pl: Play, a: ActorNow): number => { if (!a.walking || a.moveT >= 1) return a.x; const m = /^@(-?[\d.]+)/.exec(a.spot); return m ? Number(m[1]) : pl.layout.spots[a.spot]?.x ?? a.x; };
/** the shortest a lying body may be drawn by turning it, of its length */
const SLANT = 0.5;
/** the turn at which a body this long and this wide takes up `k` of its length across the picture */
const slantOf = (k: number, wide: number): number => { let y = 90; while (y > 26 && Math.sin((y * Math.PI) / 180) + wide * Math.cos((y * Math.PI) / 180) > k) y -= 1; return y; };
type Taken = { who: string; l: number; r: number; on?: string; /** may be moved aside */ gives: boolean };
/**
 * Who has which piece of the ground, and where that leaves room for somebody who lies or crawls: the gap they are in when they fit into
 * it, else the nearest one that is long enough, else the longest, whose neighbours on their own two feet step aside.
 */
function roomIn(all: Taken[], who: string, x: number, face: number, long: { front: number; back: number }, HALF: number): { room: Room; push: Map<string, number> } {
  const L = face > 0 ? long.back : long.front, R = face > 0 ? long.front : long.back, need = L + R, push = new Map<string, number>(), rows = all.filter((q) => q.who !== who && q.r > -HALF && q.l < HALF).sort((a, b) => a.l - b.l), gaps: { a: number; b: number; i: number }[] = []; let at = -HALF;
  rows.forEach((q, i) => { gaps.push({ a: at, b: q.l, i }); at = Math.max(at, q.r); }); gaps.push({ a: at, b: HALF, i: rows.length });
  /** how far the ones to this side can step aside: up to somebody who sits, or the edge */
  const slack = (i: number, way: 1 | -1): number => { let wide = 0, j = i; for (; j >= 0 && j < rows.length && rows[j].gives; j += way) wide += rows[j].r - rows[j].l; const near = way > 0 ? (rows[i]?.l ?? HALF) : (rows[i]?.r ?? -HALF), end = way > 0 ? (rows[j]?.l ?? HALF) : (rows[j]?.r ?? -HALF); return j === i ? 0 : Math.max(0, (end - near) * way - wide); };
  const most = (g: { a: number; b: number; i: number }) => g.b - g.a + slack(g.i - 1, -1) + slack(g.i, 1);
  const mid = (g: { a: number; b: number }) => clamp(x, g.a + L, Math.max(g.a + L, g.b - R)), of = (l: typeof gaps) => l.reduce((p, g) => (Math.abs(mid(g) - x) < Math.abs(mid(p) - x) ? g : p)), fits = gaps.filter((g) => g.b - g.a >= need), could = gaps.filter((g) => most(g) >= need), best = fits.length ? of(fits) : could.length ? of(could) : gaps.reduce((p, g) => (most(g) > most(p) + 1e-6 ? g : p));
  let { a, b } = best; if (b - a < need) {
    // those beside it make way, no further than they must
    const lefts = rows.slice(0, best.i), rights = rows.slice(best.i), sl = slack(best.i - 1, -1), sr = slack(best.i, 1), want = need - (b - a), dl = Math.min(sl, sr >= want / 2 ? want / 2 : want - sr), dr = Math.min(sr, want - dl);
    a -= dl; b += dr; let e = a; for (const q of [...lefts].reverse()) { if (q.r > e && q.gives) { push.set(q.who, e - q.r); e -= q.r - q.l; } else break; } e = b; for (const q of rights) { if (q.l < e && q.gives) { push.set(q.who, e - q.l); e += q.r - q.l; } else break; }
  }
  // (still too long: he comes towards us at a slant instead of straight along the picture)
  const k = clamp((b - a) / need, SLANT, 1), lo = a + L * k, hi = b - R * k, yaw = k < 0.995 ? { yaw: slantOf(k, 0.2) } : {}; return { room: lo <= hi ? { lo, hi, ...yaw } : { lo: (lo + hi) / 2, hi: (lo + hi) / 2, ...yaw }, push };
}
/** a piece with room under it (a table, a bed, a desk), as the world's own metres */
const roofOf = (p: Placed | undefined): Roofed | null => { const t = p && topOf(p); if (!p || !t || p.def.row !== "back") return null; const d = pieceDepth(p), c = roomAt(p.x + p.w / 2, footOf(p), d), top = roomAt(t.x, t.y, d); return { x: c[0] / METRE, z: (c[2] + 30) / METRE - 0.06, half: (p.w * d) / F / METRE / 2, clear: Math.max(0.3, (top[1] - c[1]) / METRE - 0.06) }; };

/** the room of everybody who lies or crawls in this shot; whoever has to step aside for them is moved in `men`, and `aside` says how far */
function makeRoom(t: SceneTimeline, pl: Play, w: WorldBlock, men: Man[], dur: number, half: number): { room: (m: Man, by: WorldSupport) => Room | null; aside: Map<string, number> } {
  const aside = new Map<string, number>(), rooms = new Map<string, Room>(), low = (w.supports ?? []).filter((s) => lying(s) && (!s.on || !w.surfaces?.some((q) => q.id === s.on))); if (!low.length || pl.shot.travel) return { room: () => null, aside };
  const tied = new Set((pl.shot.binds ?? []).flatMap((b) => Object.values(b as Record<string, unknown>).filter((v): v is string => typeof v === "string"))), first = new Map<string, WorldSupport>(); for (const s of low) if (!first.has(s.who)) first.set(s.who, s);
  // (on a page the room is that of the picture: whoever stands nearer to us is drawn bigger and has less of it)
  const near = (d: number) => (half > PAGE_HALF ? 1 : 30 / d), nearOf = (who: string) => near(standDepth(pl, pl.actors.find((q) => q.who === who)!));
  const pad = half > PAGE_HALF ? 0.12 /* (a camera that stands anywhere sees them from the side a little) */ : 0.11, under = (s: WorldSupport) => (s.on ? pl.layout.placed.find((q) => q.id === s.on!.replace(/\.under$/, "") || q.thing === s.on)?.id : undefined), all: Taken[] = [];
  for (const m of men) { const a = pl.actors.find((q) => q.who === m.who)!, s = w.supports?.find((q) => q.who === m.who && q.by !== "feet" && q.by !== "seat"); if (first.has(m.who) || (s && !lying(s)) || !a.at || a.layer === "ride" || a.ride || a.lift || /\.(?:outside|branch|top)$/.test(a.spot)) continue; const k = standDepth(pl, a) / F / METRE, x = roomAt(goalOf(pl, a), a.y, standDepth(pl, a))[0] / METRE /* (where they are going, not where the edge of the picture holds them on the way in) */, n = near(standDepth(pl, a)), rec = recipeFor(t, a.who), box = rec ? restBox(rec, a) : a.at.box; all.push({ who: m.who, l: (x + box.l * k - 0.05) * n, r: (x + box.r * k + 0.05) * n, on: a.spot.includes(".") ? a.spot.split(".")[0] : undefined, gives: a.layer === "floor" && !a.spot.includes(".") && a.pose.hip > 100 && !tied.has(m.who) }); }
  for (const [who, s] of first) {
    const m = men.find((q) => q.who === who), a = pl.actors.find((q) => q.who === who), r = m && recipeFor(t, who); if (!m || !a || !r) continue; const long = longOf(r, a, s), yaw = typeof s.turn.yaw === "number" ? s.turn.yaw : undefined, face = yaw !== undefined && Math.abs(Math.sin((yaw * Math.PI) / 180)) > 0.2 ? Math.sign(Math.sin((yaw * Math.PI) / 180)) : m.face, n0 = near(30 - m.z * METRE), tall = { front: long.front * m.h * n0 + pad, back: long.back * m.h * n0 + pad }, piece = under(s);
    if (piece) { all.push({ who, l: m.x * n0, r: m.x * n0, gives: false }); continue; }
    const x = (s.path?.length ? s.path[0].at[0] : m.x) * n0, { room, push } = roomIn(all, who, x, face, tall, half); rooms.set(who, { ...room, lo: room.lo / n0, hi: room.hi / n0 }); for (const [q, d] of push) { const o = all.find((z) => z.who === q)!, n = men.find((z) => z.who === q)!, m1 = d / nearOf(q); aside.set(q, (aside.get(q) ?? 0) + m1); o.l += d; o.r += d; n.x += m1; }
    // (whoever crawls further keeps the way they go free as well)
    const far = clamp(0.2 * dur, 0, 1.1) * n0, c = clamp(x, room.lo, room.hi), c0 = Math.max(room.lo, c - far), c1 = Math.min(room.hi, c + far), k = room.yaw === undefined ? 1 : clamp(Math.sin((room.yaw * Math.PI) / 180) + 0.2 * Math.cos((room.yaw * Math.PI) / 180), SLANT, 1); all.push({ who, l: c0 - k * (face > 0 ? tall.back : tall.front), r: c1 + k * (face > 0 ? tall.front : tall.back), gives: false });
  }
  return { room: (m) => rooms.get(m.who) ?? null, aside };
}
export function carry(t: SceneTimeline, pl: Play, sec: number, dur: number, clock: number): Worldly {
  const w = worldOf(pl.shot); if (!w) return pl;
  const solid = MODELLED.has(t.template), men: Man[] = [], tall = new Map<string, number>(), hips = new Map<string, number>(), stood = new Map<string, Carried>(), /* (they turn to say it and turn back, a third of a second each) */ talks = (who: string) => (pl.speaker?.who === who ? soft01((sec - pl.speech[0]) / 0.35) * soft01((pl.speech[1] + 0.35 - sec) / 0.35) : 0);
  for (const a of pl.actors) { const r = recipeFor(t, a.who); if (!r || a.thingPx || a.spot.startsWith("off")) continue; const b = bodyOf(r), d = standDepth(pl, a), p = roomAt(a.x, a.y, d), h = clamp((b.H * unitPx(a, b) * d) / F / METRE, 0.4, 3); tall.set(a.who, h); men.push({ who: a.who, x: clamp(p[0] / METRE, -1.5, 1.5), z: clamp((p[2] + 30) / METRE, -1.5, 1), h, face: a.face, walks: a.walking && a.moveT < 1 }); hips.set(a.who, (b.spine.hip / b.H) * h); stood.set(a.who, { ...STANDS, pitch: clamp(a.pose.lean, -20, 40), yaw: a.face * (solid ? 45 : 32), armN: [...a.pose.armN], armF: [...a.pose.armF], legN: [...a.pose.legN], legF: [...a.pose.legF], head: -a.pose.head }); }
  const real = /^(?:lens|cards)$/.test(projectionOf(t.template)), films = real && pl.shot.cam.some((k) => k.lens);
  const at = whereIn(pl), moment = { sec, dur, seed: pl.seed, at, talking: talks, height: (who: string) => tall.get(who) ?? 1.7, hips: (who: string) => hips.get(who) ?? 0.53 * (tall.get(who) ?? 1.7), stands: (who: string) => stood.get(who) }, now0 = worldAt({ ...w, supports: undefined }, moment);
  const made = makeRoom(t, pl, w, men, dur, films ? SET_HALF : PAGE_HALF), block = settled(w, men, now0, dur, at, { films, room: made.room, under: (id) => roofOf(pl.layout.placed.find((q) => q.id === id || q.thing === id)) }); let world = worldAt(block, moment), wide = false; const game = block.arena && gamesOf(block); if (game) world.supports = { ...world.supports, ...game.playersIn(block, moment) };
  const events = timed(pl.shot.events, w, dur, at), quake = pl.shake ? 0 : shaken(world); if (events !== pl.shot.events || quake) pl = { ...pl, ...(quake ? { shake: quake } : {}), ...(events !== pl.shot.events ? { shot: { ...pl.shot, events } } : {}) };
  if (pl.shot.travel) return { ...pl, world };
  const shown = real ? undefined : pl.shot.cam.filter((k) => k.t * dur <= sec + 1e-9).at(-1)?.lens?.frame, /* (who is on the floor with everybody else, or on the way up from it or down to it, stays where the floor has them) */ floor = new Set(block.supports?.some((q) => lying(q)) ? Object.keys(world.supports).filter((who) => block.supports!.filter((q) => q.who === who).every((q) => (lying(q) || kindOf(q) === "feet") && !q.on)) : []), all = real ? [] : Object.entries(world.supports).filter(([who, s]) => s.free && !floor.has(who) && tall.has(who)), some = all.filter(([who]) => shown?.includes(who)), near = some.length ? some : all;
  // a page is three metres wide: two who swim side by side in it go closer, one a little higher than the other (whoever rides on something keeps their place on it)
  if (near.length > 1 && near.every(([, s]) => !s.s.on)) {
    const xs = near.map(([, s]) => s.at[0]), y = near.reduce((n, [, s]) => n + s.at[1], 0) / near.length, x = (Math.min(...xs) + Math.max(...xs)) / 2, span = Math.max(...xs) - Math.min(...xs), long = Math.max(...near.map(([who, s]) => (tall.get(who) ?? 1.7) * (/^(?:kick|stroke|glide)$/.test(s.s.move) ? 1.15 : 0.6))), q = span > 0.1 ? clamp((PAGE_WIDE - long) / span, 0.25, 1) : 1;
    if (q < 1) wide = true; if (q < 1) world = { ...world, supports: Object.fromEntries(Object.entries(world.supports).map(([who, s]) => [who, near.some(([n]) => n === who) ? { ...s, at: [x + (s.at[0] - x) * q, y + (s.at[1] - y) * (1 + (1 - q) * 0.9), s.at[2]] as [number, number, number] } : s])) };
  }
  // (a hold that has its own place in the picture, a ladder, a trunk, a limb, stays there, and so does whoever is on it)
  const placed = near.length > 0 && near.every(([, s]) => (/^(?:piece|hold)\./.test(s.s.on ?? "") || /* (in the pond behind the others) */ (s.s.by === "medium" || s.s.on === "pondbed") && s.at[2] < -2) && Math.abs(s.at[0]) < 1.45 && s.at[1] < 2.3);
  const gone = placed ? [] : near.map(([who]) => world.supports[who]), mid = (i: 0 | 1) => gone.reduce((s, q) => s + q.at[i], 0) / Math.max(1, gone.length), off: [number, number] = gone.length ? [mid(0) - clamp(mid(0), wide ? 0 : gone.length > 1 ? -0.15 : -0.3, wide ? 0 : gone.length > 1 ? 0.15 : 0.3), mid(1) - clamp(mid(1), /* (who goes under the water is brought up into the page, the water line with them) */ world.border !== undefined && world.medium.kind !== "water" ? -0.6 + 1.5 * clamp((world.border - mid(1) - 0.35) / 0.9, 0, 1) : -0.6, 2.7)] : [0, 0];
  // somebody who stands up there with them is to be seen as well: both come down into the page, as long as the feet of the lower one stay in it
  if (!real) for (const [who, s] of Object.entries(world.supports)) { const on = placed || s.free || !tall.has(who) ? undefined : world.surfaces.find((q) => q.id === s.s.on && q.kind === "flat" && (q.from?.[1] ?? 0) > 0.6), over = on ? on.from![1] + tall.get(who)! + 0.2 - PAGE_TOP - off[1] : 0; if (over > 0) off[1] += clamp(over, 0, Math.max(0, (gone.length ? mid(1) : on!.from![1]) - off[1] - 0.62)); }
  const held = new Set((pl.shot.binds ?? []).filter((b) => /* (whoever is carried later is where they are until then) */ b.kind !== "carry_person" || sec >= b.t * dur - 1e-6 && sec < (b.t + (b.d ?? 1)) * dur).flatMap((b) => Object.values(b as Record<string, unknown>).filter((v): v is string => typeof v === "string")));
  /** under a piece: the piece is drawn over them, until they have come out from it */
  const beneath = (who: string, p: readonly number[]): string | undefined => { for (const q of w.supports ?? []) if (q.who === who && q.on && lying(q) && q.t * dur <= sec + 1e-9) { const it = pl.layout.placed.find((z) => z.id === q.on!.replace(/\.under$/, "") || z.thing === q.on), r = roofOf(it); if (it && r && p[2] < r.z + 0.05) return `behind:${it.id}`; } return undefined; };
  /** what the staging said they are on, a piece they are under as well (settled() needs no surface for that) */
  const onOf = (who: string) => (w.supports ?? []).filter((q) => q.who === who && q.t * dur <= sec + 1e-9).at(-1)?.on;
  const actors = pl.actors.map((a1): ActorNow => {
    const by = made.aside.get(a1.who), a0 = by ? { ...a1, x: a1.x + (by * METRE * F) / standDepth(pl, a1), madeRoom: true as const } : a1, s = world.supports[a0.who], h = tall.get(a0.who);
    // (a bird on its way through the air, a duck or a fish on its way through the water: only its place is the world's, how it moves is its own body's)
    if (a0.thingPx && s && !a0.spot.startsWith("off") && /^(?:none|medium)$/.test(s.s.by) && s.s.path?.length && !held.has(a0.who)) { const l = s.s.path, dx = l[l.length - 1].at[0] - l[0].at[0], to = toStage(fromMetres(s.at)), low = toStage(fromMetres([s.at[0], 0, s.at[2]])), k = standDepth(pl, a0) / to.d; return { ...a0, x: to.x, y: to.y, scale: a0.scale * k, thingPx: a0.thingPx * k, face: Math.abs(dx) > 0.05 ? (dx > 0 ? 1 : -1) : a0.face, layer: "floor", spot: "center", from: null, moveT: 1, walking: false, clip: undefined, carried: { at: s.at, free: null, s: { by: s.s.by, move: s.s.move } }, ...(s.s.by === "none" ? { lift: { dx: 0, dy: low.y - to.y, rot: 0 } } : {}) } as unknown as ActorNow; }
    if (!h || held.has(a0.who) || a0.ride) return a0;
    if (!s?.free) return stands(pl, a0, world, s, off, block, h);
    // on a board both feet are on it, one before the other along the water or the snow, however steep that is
    const on = world.surfaces.find((q) => q.id === s.s.on); let free = s.free;
    if (on && s.s.by === "feet" && s.s.move === "glide" && /^(?:breaker|waves|slope)$/.test(on.kind) && !s.passes && !free.reach) { const m = normalAt(on, s.at[0], s.at[2], world.sec), w = Math.sin((free.yaw * Math.PI) / 180) < 0 ? -1 : 1, foot = (d: number): [number, number, number] => [s.at[0] + m[1] * w * d * h, s.at[1] - m[0] * w * d * h, s.at[2]]; free = { ...free, reach: { foot: [foot(0.14), foot(-0.16)] } }; }
    // (on the way from one support to the next the middle of the hips is placed, and what is nearly on the ground is on it)
    if (s.passes) { const b = bodyOf(recipeFor(t, a0.who)!); free = { ...free, ...(s.passes.ground === undefined ? {} : { ground: (s.passes.ground / h) * b.H }) } as typeof free; }
    const P: [number, number, number] = [...s.at], at3 = floor.has(a0.who) ? fromMetres(P) : fromMetres([P[0] - off[0], P[1] - off[1], P[2]]), to = toStage(block.arena && !real ? onPage(at3) : at3), d0 = standDepth(pl, a0), k = d0 / to.d, side = Math.sin((free.yaw * Math.PI) / 180), face = (side > 0.12 ? 1 : side < -0.12 ? -1 : a0.face) as 1 | -1;
    const a: Carries = { ...a0, x: to.x, y: to.y, scale: a0.scale * k, face, layer: beneath(a0.who, P) ?? "floor", spot: "center", from: null, moveT: 1, walking: false, clip: undefined, lift: undefined, pose: { ...a0.pose, lean: 0, hip: POSES.stand.hip }, carried: { at: P, free, s: { by: s.passes ? "change" : s.s.by, move: s.s.move, ...(onOf(a0.who) ? { on: onOf(a0.who) } : {}), ...(s.passes && on?.kind === "flat" && (on.from?.[1] ?? 0) > 0.6 ? { over: true } : {}) }, h } } as Carries;
    const r = recipeFor(t, a0.who); if (r) try { a.at = spotsCarried(a, r, clock); } catch { /* as it stood */ } return a;
  });
  // whoever is carried goes where the carrier goes: a child in the arms of somebody on a ladder is up there with them, and comes down with them.
  // (The bind has put them on the carrier as the carrier stands on the floor.) From where they were, a sill, they come over in half a second
  if (!solid) for (const b of (pl.shot.binds ?? []) as { kind: string; who?: string[]; on?: string; t: number; d?: number }[]) {
    if (b.kind !== "carry_person" || !b.on || !b.who?.length || sec < b.t * dur - 1e-6 || sec >= (b.t + (b.d ?? 1)) * dur) continue;
    const i = actors.findIndex((q) => q.who === b.on), k0 = pl.actors.findIndex((q) => q.who === b.who![0]), c = actors.find((q) => q.who === b.who![0]) as Carries | undefined, c0 = pl.actors[k0]; if (i < 0 || !c || !c0 || !(c as Carries).carried?.free) continue;
    // (from hip to hip: whoever the world carries is placed by the hips, whoever stands by the feet)
    const legs = (q: ActorNow) => (q.fig ? dimsOf(q.fig).legK : 1), r = actors[i], d0 = standDepth(pl, r), d1 = standDepth(pl, c) - 0.15, grow = c.scale / (c0.scale || 1), scale = (r.scale * d1) / d0, low = r.pose.hip, at0 = [r.x, r.y - low * r.scale], hip = [c.x + (at0[0] - c0.x) * grow, c.y + (at0[1] - (c0.y - c0.pose.hip * legs(c0) * c0.scale)) * grow];
    const was = (w.supports ?? []).filter((q) => q.who === b.on && q.path?.length && q.t <= b.t).at(-1)?.path!.at(-1)!.at, u = was ? clamp((sec - b.t * dur) / 0.5, 0, 1) : 1, from = was ? toStage(fromMetres(was)) : undefined;
    actors[i] = { ...r, x: from ? from.x + (hip[0] - from.x) * u : hip[0], y: (from ? from.y + (hip[1] - from.y) * u : hip[1]) + low * scale, scale, stood: d1 } as ActorNow;
  }
  // an animal up on somebody sits on that part of them and goes where they go
  for (const [i, a] of actors.entries()) {
    const s = w.supports?.filter((q) => q.who === a.who && q.t * dur <= sec + 1e-9).at(-1), [on, part] = a.thingPx && s?.by === "person" ? s.on!.split(".") : [], c0 = actors.find((q) => q.who === on) as Carries | undefined; if (!c0) continue;
    /* (who climbs is placed by the hips) */ const c = c0.carried?.free ? { ...c0, y: c0.y + c0.pose.hip * (c0.fig ? dimsOf(c0.fig).legK : 1) * c0.scale } : c0;
    const p = partPoint(c, part), d = standDepth(pl, c) - 0.1, k = standDepth(pl, a) / d, m = roomAt(p.x, p.y, d); actors[i] = { ...a, ...p, scale: a.scale * k, thingPx: a.thingPx! * k, face: c.face, layer: c.layer, spot: c.spot, clip: undefined, lift: { dx: 0, dy: c.y - p.y, rot: 0 }, carried: { at: [m[0] / METRE, m[1] / METRE, (30 - d) / METRE], s } } as unknown as ActorNow;
  }
  const sp = pl.speaker; return { ...pl, actors, world, ...(off[0] || off[1] ? { off } : {}), speaker: sp ? actors.find((a) => a.who === sp.who) ?? sp : sp } as Worldly;
}

