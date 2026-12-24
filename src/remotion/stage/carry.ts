import type { Placing } from "../recipe/act";
import type { SceneTimeline } from "../schema";
import { arrive, fallen, floodAt, heightAt, inSeconds, isFlood, MEDIUMS, normalAt, runOf, shakeAt, wayOf, worldAt, worldIn, type Force, type WorldBlock, type WorldFull, type WorldSupport, type WorldSurface } from "../world";
import { gamesOf } from "../sports/late";
import { FLOOR } from "./catalog";
import { standDepth } from "./lensframe";
import type { ActorNow, Play } from "./play";
import { isNew } from "./quality";
import { POSES } from "./rig";
import { fromMetres, METRE, onPage, roomAt, toStage } from "./room";
import { bodyOf, unitPx } from "./styles/figure/late";
import { recipeFor, spotsOf } from "./styles/figure/where";
import { projectionOf } from "./styles/registry";

/**
 * PEOPLE IN THE WORLD BLOCK (new reels). The staging says who is where on the floor; the block says what carries them. Here the two
 * meet, once a frame, after the row is laid out and before any camera looks: whoever swims, hangs, climbs, rides a wave or falls is
 * taken off the floor and put where the world has them, with the world's own pose (recipe/act.ts `carried`). Everything comes from
 * the medium, the surface, the support and the force; no situation has a place of its own here.
 * Stage.tsx, the camera (lensframe.ts) and the 3D styles all read the same answer: `play.world` and the actors.
 */
export type Carries = ActorNow & Placing;
export type Worldly = Play & { world?: WorldFull; /** a page has no lens that could go along: the world is moved under whoever leaves it, metres */ off?: [number, number] };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const F = 3000, CHANGE = 0.36;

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
  clean.set(w, out); return out;
}
/** what there is to hold on to, by its name: how it stands and what it is made of */
const HOLDS: readonly [RegExp, Pick<WorldSurface, "kind" | "mat">][] = [
  [/ladder|মই/i, { kind: "wall", mat: "ladder" }], [/rope|vine|cable|wire|chain|দড়ি|রশি/i, { kind: "rope", mat: "rope" }], [/tree|trunk|palm|pole|mast|গাছ|খুঁটি/i, { kind: "wall", mat: "bark" }],
  [/roof|edge|ledge|bar|branch|beam|bridge|balcony|railing|window|ছাদ|কিনার|ডাল/i, { kind: "flat", mat: "tiles" }], [/./, { kind: "wall", mat: "rock" }],
];
type Man = { who: string; x: number; z: number; h: number; face: 1 | -1 };

/**
 * The block as this cast needs it: everybody at their own place instead of all in the middle, moving on when they swim or crawl, the
 * water line where the block has it, and something to hold for whoever holds on to a thing nobody has drawn.
 */
export function settled(w: WorldBlock, men: readonly Man[], now0: WorldFull, dur: number, thingAt: (id: string) => readonly [number, number, number] | null, films = false): WorldBlock {
  const surfaces: WorldSurface[] = [...(w.surfaces ?? [])], line = now0.border, wetAll = now0.medium.kind === "water", mid = w.scale && w.scale.m < 12 ? w.scale.m * 0.5 : 2.5, sec = now0.sec, taken = new Map<string, number>();
  const all = [...(w.supports ?? [])], floods = now0.forces.filter(({ f }) => isFlood(f));
  // a front that comes up to somebody's chest takes them along, whoever has nothing better to hold on to
  for (const m of men) { const mine = all.filter((s) => s.who === m.who); if (mine.some((s) => s.by !== "feet" || (s.move !== "still" && s.move !== "walk" && s.move !== "run"))) continue; for (const { f } of floods) { const at = whenDeep(f, [m.x, 0, m.z], m.h * 0.62, dur); if (at === null) continue; if (!mine.length) all.push({ who: m.who, t: 0, by: "feet", turn: { pitch: 0 }, move: "still" }); for (const s of mine) if (s.t * dur > at) all.splice(all.indexOf(s), 1); all.push({ who: m.who, t: at / dur, by: "medium", on: "@flood", turn: { pitch: 34 }, move: "paddle", effort: 3 }); break; } }
  const supports = all.map((s0): WorldSupport => {
    const s = { ...s0 }, m = men.find((q) => q.who === s.who); if (!m) return s; const ks = m.h / 1.7, flood = s.on === "@flood" ? floods[0]?.f : undefined; if (flood) delete s.on;
    let on = s.on ? surfaces.find((q) => q.id === s.on) : undefined; const climbs = s.move === "climb", grips = (s.by === "hands" || s.by === "hands+feet") && (climbs || s.by === "hands");
    if (!on && grips) {
      // (a hold that nobody has drawn is made here, and drawn with the rest: stage/holds.tsx)
      const there = s.on ? thingAt(s.on) : null, id = `${there ? "piece" : "hold"}.${s.on ?? s.who}`; on = surfaces.find((q) => q.id === id);
      if (!on) { const made = HOLDS.find(([r]) => r.test(s.on ?? "rock"))![1], at = there, x = at ? at[0] : m.x + 0.42 * ks; on = { id, ...made, grip: 0.8, ...(made.kind === "flat" ? { from: [climbs ? x + 0.4 : at ? x - 0.1 : m.x - 0.24 /* (the edge is under the hands, not beyond them) */, 3.4], to: [x + 7, 3.4], edges: "drop" as const } : made.kind === "rope" ? { from: [x, 0], to: [x + 0.01, 7], A: 0.06, dir: 1 as const } : { from: [x, 0], to: [x, made.mat === "ladder" ? 5 : 9], dir: 1 as const }) }; surfaces.push(on); }
      s.on = on.id;
    }
    const n = on ? taken.get(`${on.id}|${s.who}`) ?? [...taken.keys()].filter((k) => k.startsWith(`${on!.id}|`)).length : 0; if (on) taken.set(`${on.id}|${s.who}`, n);
    const upright = on?.kind === "wall" || (on?.kind === "rope" && !!on.from && !!on.to && Math.abs(on.to[0] - on.from[0]) < Math.abs(on.to[1] - on.from[1]) * 0.35);
    if (s.turn.yaw === undefined && !upright && on?.kind !== "breaker" && !s.path) s.turn = { ...s.turn, yaw: s.by === "hands" && !climbs && on?.kind === "flat" && on.id.startsWith("hold.") ? 90 /* (whoever hangs from an edge has the wall before them) */ : 90 * m.face };
    if (s.path?.length || s.by === "seat") return s;
    const one = (y: number, x = m.x): WorldSupport => ({ ...s, path: [{ t: 0, at: [x, y, m.z] }] }), go = (y0: number, y1: number, v: number, x = m.x): WorldSupport => { const d = clamp((v * dur * (1 - s.t)) / 2, 0, 1.1) * m.face; return { ...s, path: [{ t: s.t, at: [x - d, y0, m.z] }, { t: 1, at: [x + d, y1, m.z] }] }; };
    const pitch = typeof s.turn.pitch === "number" ? s.turn.pitch : 0;
    // (a long way up the ground is far below: whoever climbs a high wall is on it already)
    if (films && upright && climbs && !n && on?.from && on.to && Math.abs(on.to[1] - on.from[1]) > 12) { const y = Math.min(on.from[1], on.to[1]) + 7; return { ...s, path: [{ t: s.t, at: [0, y, 0] }, { t: 1, at: [0, y + 0.35 * dur * (1 - s.t), 0] }] }; }
    if (upright) return n && climbs ? { ...s, path: [{ t: s.t, at: [0, (0.95 + 2.3 * n) * ks, 0] }, { t: 1, at: [0, (0.95 + 2.3 * n) * ks + 0.18 * dur * (1 - s.t), 0] }] } : s;
    if (on?.kind === "breaker") return n ? one(0, (on.from?.[0] ?? 0) + (on.dir ?? 1) * (on.A ?? 2) * (0.75 + 0.5 * n)) : s;
    if (on && (on.kind === "rope" || on.kind === "flat") && s.by === "hands") return climbs ? s : { ...one(0), path: [{ t: 0, at: [on.kind === "flat" ? (on.from?.[0] ?? m.x) + 0.01 : m.x, 0, -0.8 * n] }] };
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
    if (s.by === "person") { const by = men.find((q) => q.who === s.on), back = by ? by.x - by.face * 0.26 : m.x; delete s.on; return { ...one(1.02 * ks, back), turn: { ...s.turn, yaw: 90 * (by?.face ?? m.face) } }; }
    return crawls ? go(rest, rest, 0.4) : one(rest);
  });
  return { ...w, ...(surfaces.length ? { surfaces } : {}), supports };
}
/** the second a front stands `deep` metres at p; null: never in this shot */
function whenDeep(f: Force, p: [number, number, number], deep: number, dur: number): number | null { if (f.size < deep) return null; for (let t = Math.max(0, f.t); t < dur; t += 0.05) if (runOf(f, t) > 0 && floodAt(f, p, t) > deep) return t; return null; }

/** a carried body fills other room than a standing one, below its spot too */
function boxed(a: Carries, at: NonNullable<ActorNow["at"]>): NonNullable<ActorNow["at"]> { const r = at.r, low = Math.max(at.foot.y + r * 0.3, at.head.y + r, at.hip.y + r * 0.5, at.hand.y, at.handF.y); void a; return { ...at, box: { ...at.box, b: low } }; }
/** the parts of a carried body again, after somebody has turned or moved it */
export const spotsCarried = (a: Carries, r: Parameters<typeof spotsOf>[1], sec: number) => { const s = spotsOf(a, r, sec); return a.carried ? boxed(a, s) : s; };

/** whoever stands or walks as always does it on the ground that is there: a deck that heaves, a stair, a rope */
function stands(pl: Play, a: ActorNow, now: WorldFull, s?: WorldFull["supports"][string]): ActorNow {
  if (a.layer !== "floor" || a.lift || a.spot.includes(".")) return a; const on = now.surfaces.find((q) => q.id === (s?.s.on ?? "ground")); if (!on || on.kind === "wall" || on.kind === "waves" || on.kind === "breaker") return a;
  const d = standDepth(pl, a), p = roomAt(a.x, a.y, d), x = on.from && on.to ? clamp(p[0] / METRE, Math.min(on.from[0], on.to[0]) + 0.2, Math.max(on.from[0], on.to[0]) - 0.2) : p[0] / METRE, z = (p[2] + 30) / METRE, y = heightAt(on, x, on.kind === "rope" ? 0 : z, now.sec); if (Math.abs(y) < 0.004 && on.kind !== "rope") return a;
  const to = toStage(fromMetres([x, y, on.kind === "rope" ? 0 : z])), k = d / to.d, b = { ...a, x: to.x, y: to.y, scale: a.scale * k, stood: to.d } as ActorNow; return b;
}
/** One frame: `pl` with everybody where the world has them, and the world itself. The very same `pl` for an old reel and a shot without a block. */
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

export function carry(t: SceneTimeline, pl: Play, sec: number, dur: number, clock: number): Worldly {
  if (!isNew(t)) return pl; const w = worldOf(pl.shot); if (!w) return pl;
  const men: Man[] = [], tall = new Map<string, number>(), talks = (who: string) => (pl.speaker?.who === who && pl.talking ? 1 : 0);
  for (const a of pl.actors) { const r = recipeFor(t, a.who); if (!r || a.thingPx || a.spot.startsWith("off")) continue; const b = bodyOf(r), d = standDepth(pl, a), p = roomAt(a.x, a.y, d), h = clamp((b.H * unitPx(a, b) * d) / F / METRE, 0.4, 3); tall.set(a.who, h); men.push({ who: a.who, x: clamp(p[0] / METRE, -1.5, 1.5), z: clamp((p[2] + 30) / METRE, -1.5, 1), h, face: a.face }); }
  const real = /^(?:lens|cards)$/.test(projectionOf(t.template)), films = real && pl.shot.cam.some((k) => k.lens);
  const at = whereIn(pl), moment = { sec, dur, seed: pl.seed, at, talking: talks, height: (who: string) => tall.get(who) ?? 1.7 }, now0 = worldAt({ ...w, supports: undefined }, moment), block = settled(w, men, now0, dur, at, films); let world = worldAt(block, moment), wide = false; const game = block.arena && gamesOf(block); if (game) world.supports = { ...world.supports, ...game.playersIn(block, moment) };
  const events = timed(pl.shot.events, w, dur, at), quake = pl.shake ? 0 : shaken(world); if (events !== pl.shot.events || quake) pl = { ...pl, ...(quake ? { shake: quake } : {}), ...(events !== pl.shot.events ? { shot: { ...pl.shot, events } } : {}) };
  if (pl.shot.travel) return { ...pl, world };
  const shown = real ? undefined : pl.shot.cam.filter((k) => k.t * dur <= sec + 1e-9).at(-1)?.lens?.frame, all = real ? [] : Object.entries(world.supports).filter(([, s]) => s.free), some = all.filter(([who]) => shown?.includes(who)), near = some.length ? some : all;
  // a page is three metres wide: two who swim side by side in it go closer, one a little higher than the other (whoever rides on something keeps their place on it)
  if (near.length > 1 && near.every(([, s]) => !s.s.on)) {
    const xs = near.map(([, s]) => s.at[0]), y = near.reduce((n, [, s]) => n + s.at[1], 0) / near.length, x = (Math.min(...xs) + Math.max(...xs)) / 2, span = Math.max(...xs) - Math.min(...xs), long = Math.max(...near.map(([who, s]) => (tall.get(who) ?? 1.7) * (/^(?:kick|stroke|glide)$/.test(s.s.move) ? 1.15 : 0.6))), q = span > 0.1 ? clamp((PAGE_WIDE - long) / span, 0.25, 1) : 1;
    if (q < 1) wide = true; if (q < 1) world = { ...world, supports: Object.fromEntries(Object.entries(world.supports).map(([who, s]) => [who, near.some(([n]) => n === who) ? { ...s, at: [x + (s.at[0] - x) * q, y + (s.at[1] - y) * (1 + (1 - q) * 0.9), s.at[2]] as [number, number, number] } : s])) };
  }
  const gone = near.map(([who]) => world.supports[who]), mid = (i: 0 | 1) => gone.reduce((s, q) => s + q.at[i], 0) / Math.max(1, gone.length), off: [number, number] = gone.length ? [mid(0) - clamp(mid(0), wide ? 0 : gone.length > 1 ? -0.15 : -0.3, wide ? 0 : gone.length > 1 ? 0.15 : 0.3), mid(1) - clamp(mid(1), /* (who goes under the water is brought up into the page, the water line with them) */ world.border !== undefined && world.medium.kind !== "water" ? -0.6 + 1.5 * clamp((world.border - mid(1) - 0.35) / 0.9, 0, 1) : -0.6, 2.7)] : [0, 0];
  const held = new Set((pl.shot.binds ?? []).flatMap((b) => Object.values(b as Record<string, unknown>).filter((v): v is string => typeof v === "string")));
  const actors = pl.actors.map((a0): ActorNow => {
    const s = world.supports[a0.who], h = tall.get(a0.who); if (!h || held.has(a0.who) || a0.ride) return a0;
    if (!s?.free) return stands(pl, a0, world, s);
    // from the feet to the middle of the body and back: the spot itself is another one, so it goes over with the change
    const own = (block.supports ?? []).filter((q) => q.who === a0.who).sort((p, q) => p.t - q.t), i = own.findLastIndex((q) => q.t * dur <= sec + 1e-9), was = own[i - 1], u = was ? clamp((sec - own[i].t * dur) / CHANGE, 0, 1) : 1, feet = (q?: WorldSupport) => q?.by === "feet", gap = was && u < 1 && feet(was) !== feet(own[i]) ? (feet(was) ? 1 : -1) * 0.53 * h * (1 - u * u * (3 - 2 * u)) : 0;
    // on a board both feet are on it, one before the other along the water or the snow, however steep that is
    const on = world.surfaces.find((q) => q.id === s.s.on); let free = s.free;
    if (on && s.s.by === "feet" && s.s.move === "glide" && /^(?:breaker|waves|slope)$/.test(on.kind) && u >= 1 && !free.reach) { const m = normalAt(on, s.at[0], s.at[2], world.sec), w = Math.sin((free.yaw * Math.PI) / 180) < 0 ? -1 : 1, foot = (d: number): [number, number, number] => [s.at[0] + m[1] * w * d * h, s.at[1] - m[0] * w * d * h, s.at[2]]; free = { ...free, reach: { foot: [foot(0.14), foot(-0.16)] } }; }
    const P: [number, number, number] = [s.at[0], s.at[1] + gap, s.at[2]], at3 = fromMetres([P[0] - off[0], P[1] - off[1], P[2]]), to = toStage(block.arena && !real ? onPage(at3) : at3), d0 = standDepth(pl, a0), k = d0 / to.d, side = Math.sin((free.yaw * Math.PI) / 180), face = (side > 0.12 ? 1 : side < -0.12 ? -1 : a0.face) as 1 | -1;
    const a: Carries = { ...a0, x: to.x, y: to.y, scale: a0.scale * k, face, layer: "floor", spot: "center", from: null, moveT: 1, walking: false, clip: undefined, lift: undefined, pose: { ...a0.pose, lean: 0, hip: POSES.stand.hip }, carried: { at: P, free, s: { by: s.s.by }, h } } as Carries;
    const r = recipeFor(t, a0.who); if (r) try { a.at = spotsCarried(a, r, clock); } catch { /* as it stood */ } return a;
  });
  const sp = pl.speaker; return { ...pl, actors, world, ...(off[0] || off[1] ? { off } : {}), speaker: sp ? actors.find((a) => a.who === sp.who) ?? sp : sp } as Worldly;
}

