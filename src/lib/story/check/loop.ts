import type { SceneTimeline } from "../../../remotion/schema";
import { rowKeeper } from "../../../remotion/stage/shotframe";
import type { Shot, Staging } from "../../../remotion/stage/types";
import { film, tellWorld, type Film, type FilmOrder } from "../../studio/finish";
import { repaged } from "../../studio/shots/retime";
import { clockOf } from "../recut";
import { compile, type Order } from "../stage";
import { mustsOn } from "../stage/cues";
import { groupOf } from "../stage/scene";
import type { Fault, Rec, Seen, Told } from "../types";
import { closer } from "./closer";
import { compare, unplayed } from "./compare";
import { eye } from "./eye";
import { measure } from "./measure";
import { mend } from "./mend";
import { homed, subjectsSeen } from "./subjects";

/** for the checks: hears what the compiler is given and what the camera is given */
export const heardStory: { stage?: (told: Told, t: SceneTimeline, order: Order) => void; film?: (t: SceneTimeline, o: FilmOrder) => void; /** every try of the mending: which, how many looks it took, what the reel weighed before and after */ tried?: (x: { what: string; looks: number; was: number; now: number; done: number }) => void } = {};
/** what a fault weighs: bodies in each other, in the air, twice or gone are wrong in any story; then who is not seen; then the rest */
const WEIGHT: Partial<Record<Fault["code"], number>> = { C8: 4, C9: 4, C11: 4, C12: 4, C5: 4, C1: 3, C10: 3, C3: 3, C2: 2, C6: 2, C7: 2, C13: 2, C4: 1, C14: 0.5 };
export const weigh = (l: readonly Fault[]) => l.reduce((a, f) => a + (WEIGHT[f.code] ?? 1), 0);
/** looks a second: as many as the checks take (with three a second two bodies in each other for a third of a second went by unseen) */
const PER = 4;
const BODIES = /^C(?:5|8|11|12)$/;
/**
 * What the check of a reel may cost, counted in work and never by the clock: a look is one played moment of one scene. The same
 * reel gets the same work on a busy server as on an idle one, so the same story and record make the same reel, byte for byte.
 * Measured on 36 stories nobody built for: the faults left (weighed) are 15.3 at 2 looks per second of film, 13.2 at 4, 12.5 at 8 and the same
 * from 12 on without any limit; before the camera nothing is gained after 4. Per second of film: `stage` before there is a camera, `film` with it, `near` for the other pictures of closer.ts, `told` for those of subjects.ts.
 */
export const MOST = { stage: 8, film: 16, near: 12, told: 24 };
/** only against a check that hangs, ms of its own work (what other reels do meanwhile does not count): about five times the longest seen */
const FAR = 60_000;
type Clock2 = { ms: number; hung: boolean };
export type Work = { most: number; done: number; clock: Clock2; /** how often each fault was answered */ tried: Map<string, number>; /** pictures that were looked at and were no better */ out: Set<string> };
const work = (t: SceneTimeline, rec: Rec, perSec: number, clock: Clock2 = { ms: 0, hung: false }): Work => ({ most: Math.round(perSec * Math.max(12, secondsOf(t, rec))), done: 0, clock, tried: new Map(), out: new Set() });
const secondsOf = (t: SceneTimeline, rec: Rec): number => { const C = clockOf(t, rec); return t.scenes.reduce((a, _, i) => a + C.sec(i), 0); };
const open = (w: Work): boolean => { if (w.clock.ms > FAR) w.clock.hung = true; return !w.clock.hung && w.done < w.most; };
/** the looks a try takes */
const looksOf = (C: { sec: (i: number) => number }, scenes: ReadonlySet<number>, per: number): number => [...scenes].reduce((a, i) => a + Math.max(3, Math.round(C.sec(i) * per)), 0);
/** the changed scenes as they would be tried: the same ones are never looked at twice */
const pictureOf = (t: SceneTimeline, scenes: ReadonlySet<number>): string => JSON.stringify([...scenes].sort((a, b) => a - b).map((i) => [i, (t.staging as Staging).shots[i]]));
/** work that stops after every try, so that whoever runs it may let others in */
type Steps<T> = Generator<void, T, void>;
const step = <T>(g: Steps<T>, clock: Clock2): IteratorResult<void, T> => { const t0 = Date.now(); try { return g.next(); } finally { clock.ms += Date.now() - t0; } };
/** all of it in one go */
function atOnce<T>(make: (c: Clock2) => Steps<T>): T { const clock = { ms: 0, hung: false }, keep = rowKeeper(KEPT), g = make(clock); for (;;) { const r = keep(() => step(g, clock)); if (r.done) return r.value; } }
let line: Promise<unknown> = Promise.resolve();
/** The same for a server: other requests are answered between two tries. One reel at a time, first come first served: side by side they would all be late. */
function inTurn<T>(make: (c: Clock2) => Steps<T>): Promise<T> {
  const mine = line.then(async () => { const clock = { ms: 0, hung: false }, keep = rowKeeper(KEPT), g = make(clock); for (;;) { const r = keep(() => step(g, clock)); if (r.done) return r.value; await new Promise<void>((go) => setImmediate(go)); } });
  line = mine.catch(() => undefined); return mine;
}
export type Judged = { timeline: SceneTimeline; faults: Fault[]; seen: Seen | null; did: string[] };
/** the check of a timeline; a part of it that throws finds nothing and stops nothing */
export function judge(told: Told, t: SceneTimeline, rec: Rec, per: number, filmed: boolean, notes: string[], again?: { was: Seen; only: ReadonlySet<number>; from?: SceneTimeline }): { faults: Fault[]; seen: Seen | null } {
  try { const seen = measure(t, per, again, !filmed); return { seen, faults: compare(told, seen, t, rec, filmed) }; } catch (e) { notes.push(`not measured: ${e instanceof Error ? e.message : e}`); return { seen: null, faults: [] }; }
}
/** what these scenes weigh: their own faults, and what is wrong over a cut beside them */
const weighIn = (l: readonly Fault[], g: ReadonlySet<number>) => weigh(l.filter((f) => f.scene !== undefined && (g.has(f.scene) || f.code === "C9" && (g.has(f.scene - 1) || g.has(f.scene + 1)))));
/** scenes one change went through belong together; the others are judged each by themselves */
function groups(edits: readonly { scenes: ReadonlySet<number> }[]): Set<number>[] { const out: Set<number>[] = []; for (const { scenes } of edits) { const mine = out.filter((g) => [...scenes].some((i) => g.has(i))), one = new Set([...scenes, ...mine.flatMap((g) => [...g])]); for (const g of mine) out.splice(out.indexOf(g), 1); if (one.size) out.push(one); } return out; }
const only = (t: SceneTimeline, base: SceneTimeline, keep: ReadonlySet<number>): SceneTimeline => ({ ...t, staging: { ...(t.staging as Staging), shots: (base.staging as Staging).shots.map((s, i) => (keep.has(i) ? (t.staging as Staging).shots[i] : s)) } }) as SceneTimeline;
/** One look at many changes: every group of scenes keeps its change only if it is better for it. Says which groups are. */
function tried(told: Told, order: Order, best: Judged, next: SceneTimeline, l: readonly Set<number>[], say: (g: ReadonlySet<number>) => string[], o: { per: number; filmed: boolean; work: Work; notes: string[] }): { best: Judged; won: Set<number>[] } {
  const w = o.work, name = (g: ReadonlySet<number>) => pictureOf(next, g), fresh = l.filter((g) => !w.out.has(name(g))), none = { best, won: [] as Set<number>[] }; if (!fresh.length || !best.seen) return none;
  const all = new Set(fresh.flatMap((g) => [...g])), t = only(next, best.timeline, all), looks = looksOf(clockOf(t, order.rec), all, o.per); w.done += looks;
  const j = judge(told, t, order.rec, o.per, o.filmed, o.notes, { was: best.seen, only: all, from: best.timeline }), won = j.seen ? fresh.filter((g) => weighIn(j.faults, g) < weighIn(best.faults, g)) : []; for (const g of fresh) if (!won.includes(g)) w.out.add(name(g));
  heardStory.tried?.({ what: fresh.flatMap(say).join(" + "), looks, was: weigh(best.faults), now: weigh(j.faults), done: w.done }); if (!won.length || !j.seen) return none;
  let good = { timeline: t, faults: j.faults, seen: j.seen as Seen | null };
  // (the scenes that are better, put together with the others as they were: they were all looked at already)
  if (won.length < fresh.length) { const keep = new Set(won.flatMap((g) => [...g])), mix = only(next, best.timeline, keep); good = { timeline: mix, ...judge(told, mix, order.rec, o.per, o.filmed, o.notes, { was: mixed(best.seen, j.seen, keep, clockOf(mix, order.rec)), only: new Set() }) }; }
  if (!good.seen || weigh(good.faults) >= weigh(best.faults)) { for (const g of won) w.out.add(name(g)); return none; } return { best: { ...good, did: [...best.did, ...won.flatMap(say)] }, won };
}
/** the looks of these scenes from the one, all others from the other */
function mixed(a: Seen, b: Seen, keep: ReadonlySet<number>, C: { sec: (i: number) => number }): Seen {
  const from = (i: number): number => { let t = 0; for (let k = 0; k < i; k++) t += C.sec(k); return t; }, spans = [...keep].map((i) => [from(i) - 1e-3, from(i) + C.sec(i) - 1e-3] as const), of = (t: number) => spans.some(([p, q]) => t >= p && t < q), pick = <T>(x: readonly T[], y: readonly T[], at: (v: T) => number): T[] => [...x.filter((v) => !of(at(v))), ...y.filter((v) => of(at(v)))].sort((p, q) => at(p) - at(q));
  return { ...a, looks: [...a.looks.filter((l) => !keep.has(l.scene)), ...b.looks.filter((l) => keep.has(l.scene))].sort((p, q) => p.t - q.t), deeds: pick(a.deeds, b.deeds, (d) => d.a), lines: pick(a.lines, b.lines, (d) => d.a) };
}
/** Fault by fault, the worst first: every answer is looked at again (only the scenes it touched) and stays only if the reel is better for it. */
function* mended(told: Told, order: Order, first: Judged, src: Staging, o: { per: number; filmed: boolean; work: Work; notes: string[]; /** only these faults, for now */ only?: RegExp }): Steps<Judged> {
  let best = first; const count = o.work.tried, lows = new Map<string, Staging | null>(), t0 = first.timeline, alone = new Set<number>();
  const lowered = (f: Fault): Staging | null => { const C = clockOf(t0, order.rec), l = told.deeds.filter((d) => C.at(d.at).scene === f.scene && f.who.some((w) => groupOf(w, order.rec) === d.who || w === d.to)).map((d) => d.n), k = l.join(); if (!l.length) return null; if (!lows.has(k)) { let s: Staging | null = null; try { s = compile(told, t0, { ...order, lowDeeds: new Set(l) }).staging; } catch { /* the deed stays as it is */ } lows.set(k, s); } return lows.get(k)!; };
  while (best.seen && best.faults.length && open(o.work)) {
    const now = o.only ? best.faults.filter((f) => o.only!.test(f.code)) : best.faults; if (!now.length) break; const m = mend(best.timeline, [...now].sort((a, b) => (WEIGHT[b.code] ?? 1) - (WEIGHT[a.code] ?? 1)), count, { told, rec: order.rec, layouts: order.layouts, src, seen: best.seen, lowered }, alone); if (!m) break;
    const l = groups(m.edits), of = (g: ReadonlySet<number>) => m.edits.filter((x) => [...x.scenes].some((i) => g.has(i))), r = tried(told, order, best, m.timeline, l, (g) => of(g).map((x) => x.did), o); best = r.best; yield;
    // (several answers in one place and it is no better: there they are tried one by one)
    for (const g of l) if (!r.won.includes(g) && of(g).length > 1 && ![...g].every((i) => alone.has(i))) { for (const i of g) alone.add(i); for (const x of of(g)) count.set(x.name, Math.max(0, (count.get(x.name) ?? 1) - 1)); }
  }
  return best;
}
/** scenes whose rows are kept while a reel is made: the check, the planner and the next round all look at the same ones */
const KEPT = 60;
/** Compile, measure, compare, and mend what does not hold, fault by fault. Never blocks a reel and never throws. */
type Staged = { timeline: SceneTimeline; faults: Fault[]; notes: string[] };
export const stageStory = (told: Told, t: SceneTimeline, order: Order): Staged => atOnce((c) => staged(told, t, order, c));
export const stageStoryLater = (told: Told, t: SceneTimeline, order: Order): Promise<Staged> => inTurn((c) => staged(told, t, order, c));
function* staged(told: Told, t: SceneTimeline, order: Order, clock: Clock2): Steps<{ timeline: SceneTimeline; faults: Fault[]; notes: string[] }> {
  heardStory.stage?.(told, t, order); const began = cpu(), c = compile(told, t, order), notes = [...c.notes]; let timeline = { ...t, staging: c.staging } as SceneTimeline;
  try { timeline = carriersOf(timeline); } catch { /* the reel stands without */ }
  const first = judge(told, timeline, order.rec, 2, false, notes); let best: Judged = { timeline, ...first, did: [] }; yield; try { best = yield* mended(told, order, best, timeline.staging as Staging, { per: 2, filmed: false, work: work(timeline, order.rec, MOST.stage, clock), notes }); } catch (e) { notes.push(`not mended: ${e instanceof Error ? e.message : e}`); }
  if (clock.hung) hung(notes);
  // (which way each deed was staged: for us, never shown to the customer as an excuse)
  const gaps = Object.entries(c.rungs).filter(([, r]) => r === "d" || r === "e").map(([n, r]) => { const d = told.deeds[Number(n)]; return { scene: order.rec.sentences[d.at.s - 1]?.scene ?? 0, who: d.who, do: d.do, why: `rung ${r}` }; });
  const rungs = [..."abcde"].map((r) => `${r} ${Object.values(c.rungs).filter((x) => x === r).length}`).join(", "), asked = factsIn(told), short = (l: readonly string[]) => (l.length ? ` (${l.join("; ")})` : "");
  console.info(`[story] staged in ${(cpu() - began).toFixed(1)} s: ${asked} facts asked, ${asked - best.faults.length} right, ${best.did.length} mended${short(best.did)}, left: ${best.faults.map((f) => `${f.code} ${f.t.toFixed(1)} s`).join(", ") || "nothing"}; rungs ${rungs}`);
  return { timeline: { ...best.timeline, gaps: gaps.length ? gaps : undefined } as SceneTimeline, faults: best.faults, notes: [...notes, ...best.did.map((x) => `mended ${x}`)] };
}
const hung = (notes: string[]) => { const x = `the check was stopped after ${FAR / 1000} s of its own work: this reel may differ from the next one of the same story`; if (!notes.includes(x)) notes.push(x); console.warn(`[story] ${x}`); };
/** how many things of the record the check asks for */
const factsIn = (told: Told) => told.see.length + told.holds.length + told.world.length + Object.values(told.is).reduce((a, l) => a + l.length, 0) + Object.values(told.lies).reduce((a, l) => a + l.length, 0);
type Block = NonNullable<Staging["shots"][number]["world"]>;
/** A rope that hangs straight down is nobody's ground: whoever does not hold it stands on the floor beside it (as "ground" it drew everybody in the scene onto one point) */
function offTheLine(b: Block): Block {
  const l = b.surfaces?.find((x) => x.id === "ground" && x.kind === "rope" && x.from && x.to && Math.abs(x.to[0] - x.from[0]) < 0.3); if (!l) return b;
  return { ...b, surfaces: b.surfaces!.map((x) => (x === l ? { ...x, id: "line" } : x)), ...(b.supports ? { supports: b.supports.map((x) => (x.on === "ground" ? { ...x, on: "line" } : x)) } : {}) };
}
/**
 * A wave, a rope, a gale, water somebody swims in: what carries people or comes at them, read from the words as the reels without a
 * record have it. Only for scenes where the record built no world of its own (roofs, a flood, a machine): one scene has one world.
 */
export function carriersOf(t: SceneTimeline): SceneTimeline {
  const st = t.staging as Staging, w = tellWorld({ ...t, gaps: undefined } as SceneTimeline).timeline, had = w.staging as Staging; let any = false;
  const own = (x: Staging["shots"][number]) => { const b = x.world; return !!(b?.arena || b?.surfaces?.length || b?.medium || b?.assemblies?.length || b?.forces?.length || b?.supports?.some((q) => /* (a swimmer alone is not a world: the water is) */ q.by !== "medium")); };
  // nature only: a crowd that "erupts" is no explosion, a match is the record's own, and how a body holds itself is the record's to say
  const shots = st.shots.map((sh, i) => {
    const q = had.shots[i], b = q?.world && offTheLine(q.world); if (!q || !b || own(sh)) return sh; /* (stairs are a piece of the record's place, never read out of the words once more: somebody who carries a thing "down" got steps through every room) */ if (b.surfaces?.some((x) => x.kind === "steps")) return sh; /* (nor a rope that somebody ties or pulls by: the record has it from their hand to what it holds) */ if (sh.lays?.some((x) => x.line) && b.surfaces?.some((x) => x.kind === "rope")) return sh; const forces = (b.forces ?? []).filter((f) => f.kind === "wind" || f.kind === "flow"); if (!b.surfaces?.length && !b.medium && !forces.length) return sh; any = true;
    const told = sh.world?.supports ?? [], carried = b.surfaces?.length || b.medium ? b.supports ?? [] : [], supports = [...carried, ...told.filter((x) => !carried.some((y) => y.who === x.who))], moved = q.set !== sh.set;
    return { ...sh, ...(moved ? { set: q.set, actors: q.actors } : {}), world: { ...sh.world, ...(b.place ? { place: b.place } : {}), ...(b.surfaces ? { surfaces: b.surfaces } : {}), ...(b.medium ? { medium: b.medium } : {}), ...(forces.length ? { forces } : {}), ...(supports.length ? { supports } : {}) } };
  }); return any ? { ...t, staging: { ...st, sets: had.sets.length >= st.sets.length ? [...st.sets, ...had.sets.slice(st.sets.length)] : st.sets, shots } } : t;
}
/** What the compiler alone may write; a layer that changes it after the compiler is named (STORY 5.7). */
export const stagedBy = (st: Staging): string[] => st.shots.map((s) => JSON.stringify([s.actors, s.steps, s.actions, s.binds, s.wears, s.lays, (s.world as { supports?: unknown } | undefined)?.supports, s.set]));
/** A thing thrown at a goal: from the throw until it has come down, the picture has who threw it, the thing and the goal. */
function goalsSeen(t: SceneTimeline): SceneTimeline {
  const st = t.staging as Staging; if (!st.shots.some((sh) => sh.lays?.length && sh.actions?.some((a) => a.result === "miss"))) return t;
  return { ...t, staging: { ...st, shots: st.shots.map((sh, i) => {
    const a = sh.actions?.find((x) => x.result === "miss" && x.to && x.to !== "off" && x.who), l = a && sh.lays?.filter((x) => x.thing === a.thing && x.t > a.t && x.at).at(-1); if (!a || !l) return sh;
    const end = Math.min(1, l.t + 0.5 / Math.max(1, t.scenes[i].durationSec || 6)); return { ...sh, cam: sh.cam.map((k, n) => { const to = sh.cam[n + 1]?.t ?? 1; if (!k.lens || k.t >= end - 0.02 || to <= a.t + 0.02) return k; const { move: _m, stage: _s, at: _a, ...lens } = k.lens; void _m; void _s; void _a; return { ...k, size: "wide" as const, lens: { ...lens, must: true, frame: [a.who!, a.to!, a.thing!], share: Math.min(lens.share, 0.4), pitch: Math.max(-6, Math.min(4, lens.pitch)) } }; }) };
  }) } };
}
/** other ways to look at the same moment: from more to one side, from a little higher, at the one it is about alone */
type Way = { yaw?: number; pitch?: number; alone?: true };
export const WAYS: readonly Way[] = [{}, { yaw: 35 }, { yaw: -35 }, { pitch: 14 }, { yaw: 35, alone: true }, { yaw: -35, alone: true }, { yaw: 75 }, { yaw: -75 }, { yaw: 180 }];
/** the picture of a fault again, with whoever was left out of it asked for by name and room for them (left out of several pictures of a scene is one fault: all of them) */
export function withAll(t: SceneTimeline, faults: readonly Fault[], rec: Rec, way: Way = {}): { timeline: SceneTimeline; scenes: Set<number> } {
  const C = clockOf(t, rec), shots = [...(t.staging as Staging).shots], scenes = new Set<number>(); let from = 0;
  t.scenes.forEach((_, i) => {
    const sec = C.sec(i), mine = faults.filter((f) => (f.code === "C9" ? f.t >= from - 0.1 && f.t < from + sec - 0.1 : f.scene === i)), cam = shots[i]?.cam; if (cam && mine.length) shots[i] = { ...shots[i], cam: cam.map((k, n) => {
      const who = [...new Set(mine.filter((f) => { const u = Math.max(0, f.t - from) / sec + 0.01, v = f.code === "C10" ? u + (f.d ?? 0) / sec - 0.02 : u; return v >= k.t && u < (cam[n + 1]?.t ?? 1.01) || f.code === "C9" && k.t > u && f.who.some((w) => (k.lens as { stage?: { drop?: string[] } } | undefined)?.stage?.drop?.includes(w)); }).flatMap((f) => f.who))], l = k.lens as { frame?: string[]; share?: number; move?: unknown; stage?: { drop?: string[] } } | undefined; if (!who.length || !l) return k;
      // (the picture of what lies there is of that alone, except for whoever stands right in it: they are not taken away)
      if ((l as { setup?: string }).setup === "lies-there") { const stood = mine.filter((f) => f.code === "C9" || f.code === "C10").flatMap((f) => f.who), drop = l.stage?.drop ?? []; if (!drop.some((w) => stood.includes(w))) return k; scenes.add(i); return { ...k, lens: { ...l, stage: { ...l.stage, drop: drop.filter((w) => !stood.includes(w)) } } } as typeof k; }
      scenes.add(i);
      const { move: _m, near, stage, at: _a, ...still } = l as Record<string, unknown> & typeof l & { near?: { who?: string }; yaw?: number; pitch?: number; at?: unknown }; void _m; void _a; const turn = ((((still.yaw as number) ?? 0) + (way.yaw ?? 0) + 540) % 360) - 180, alone = way.alone && who.length === 1;
      // (whoever was moved aside for this picture, or stood before it as a shoulder, is where they are again)
      const drop = stage?.drop?.filter((w) => !who.includes(w)); return { ...k, size: alone ? "medium" : "wide", ...(alone ? { on: who[0] } : { on: undefined }), lens: { ...still, frame: alone ? who : [...new Set([...(l.frame ?? []), ...who])], share: alone ? 0.5 : Math.min(l.share ?? 0.4, 0.32), yaw: turn, pitch: Math.max(-8, Math.min(24, ((still.pitch as number) ?? 0) + (way.pitch ?? 0))), ...(near && !who.includes(near.who ?? "") ? { near } : {}), ...(drop?.length ? { stage: { drop } } : {}) } } as unknown as typeof k;
    }) }; from += sec;
  });
  return { timeline: { ...t, staging: { ...(t.staging as Staging), shots } }, scenes };
}
/** Somebody brought back after a cut is gone at the next one instead, as long as they are left out there too: they come back into those pictures with it, and it is one change. */
function carried(w: { timeline: SceneTimeline; scenes: Set<number> }, l: readonly Fault[]): { timeline: SceneTimeline; groups: Set<number>[] } {
  const st = w.timeline.staging as Staging, shots = [...st.shots], edits = [...w.scenes].sort((p, q) => p - q).map((i) => {
    const mine = new Set([i]), who = l.filter((f) => f.code === "C9" && f.scene === i).flatMap((f) => f.who), left = (k: Shot["cam"][number]) => (k.lens as { stage?: { drop?: string[] } } | undefined)?.stage?.drop ?? [];
    for (let n = i + 1; who.length && n < shots.length && shots[n].set === shots[i].set && shots[n].cam.some((k) => left(k).some((x) => who.includes(x))); n++) { mine.add(n); shots[n] = { ...shots[n], cam: shots[n].cam.map((k) => (left(k).some((x) => who.includes(x)) ? ({ ...k, lens: { ...k.lens, stage: { ...k.lens!.stage, drop: left(k).filter((x) => !who.includes(x)) } } } as typeof k) : k)) }; }
    return { scenes: mine }; });
  return { timeline: { ...w.timeline, staging: { ...st, shots } }, groups: groups(edits) };
}
/** A filmed reel with its faults: other ways to look first, then where people stand. `src`: the people as the compiler has them. */
export function righted(told: Told, order: Order, first: Judged, src: Staging, notes: string[], w: Work = work(first.timeline, order.rec, MOST.film)): Judged { return drained(rightedSteps(told, order, first, src, notes, w)); }
const drained = <T>(g: Steps<T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
function* rightedSteps(told: Told, order: Order, first: Judged, src: Staging, notes: string[], work: Work): Steps<Judged> {
  const per = PER, o = { per, filmed: true, work, notes }; let best = first;
  try {
    // (bodies in each other, in the air or twice there are wrong from every side: first of all, whatever is left for the rest)
    if (best.faults.some((x) => BODIES.test(x.code))) best = yield* mended(told, order, best, src, { ...o, only: BODIES });
    // (what the story never speaks of and stands before people in several pictures is taken away: no other side shows them as surely, and it is one look)
    const before = new Map<string, number>(); for (const f of best.faults) { const x = /\bbehind ([\w-]+)/.exec(f.why)?.[1]; if (x && f.code === "C1") before.set(x, (before.get(x) ?? 0) + 1); }
    const spoken = new Set([...told.deeds.flatMap((d) => [d.with, d.to, d.who]), ...told.see.flatMap((q) => q.things ?? [])]);
    for (const [x, n] of before) { const st = best.timeline.staging as Staging; if (n < 2 || spoken.has(x) || !st.shots.some((sh) => sh.lays?.some((l) => l.thing === x)) || !open(work)) continue; const t = { ...best.timeline, staging: { ...st, shots: st.shots.map((sh) => (sh.lays ? { ...sh, lays: sh.lays.filter((l) => l.thing !== x) } : sh)) } } as SceneTimeline, j = judge(told, t, order.rec, per, true, notes); if (j.seen && weigh(j.faults) < weigh(best.faults)) best = { timeline: t, ...j, did: [...best.did, `${x}: stood before people, taken away`] }; }
    // a camera may leave somebody out of a picture who would be in the way. Nobody is left out who acts, speaks, sits or lies there in the story. Every way for all scenes at once: each keeps it only if it is better
    // (and only for people who are on the stage of that scene: no camera shows somebody who is not there)
    const there = (x: Fault) => x.code === "C9" || x.scene === undefined || x.who.some((w) => (best.timeline.staging as Staging).shots[x.scene!]?.actors?.[w] || (best.timeline.staging as Staging).shots[x.scene!]?.travel);
    for (const way of WAYS) { const l = best.faults.filter((x) => /^C(?:1|9|10)$/.test(x.code) && there(x)); if (!l.length || !open(work)) break; const w = withAll(best.timeline, l, order.rec, way), c = carried(w, l); if (w.scenes.size) best = tried(told, order, best, c.timeline, c.groups, (g) => [`${[...new Set(l.filter((x) => g.has(x.scene ?? -1)).map((x) => x.code))].join("+") || "C9"} scene ${[...g].map((i) => i + 1).join()}: camera${way.yaw ? ` ${way.yaw}` : ""}${way.pitch ? " higher" : ""}${way.alone ? " alone" : ""}`], o).best; yield;
      // (the plain way first, then where people stand, then the other sides for what is still not seen)
      if (way === WAYS[0]) best = yield* mended(told, order, best, src, o); }
    best = yield* mended(told, order, best, src, o);
  } catch (e) { notes.push(`not mended: ${e instanceof Error ? e.message : e}`); }
  return best;
}
/** The camera, on the record's own wishes; then the check once more: the picture first, then where people stand. */
export const filmStory = (told: Told, t: SceneTimeline, order: Order, o: FilmOrder): Film => atOnce((c) => filmed(told, t, order, o, c));
export const filmStoryLater = (told: Told, t: SceneTimeline, order: Order, o: FilmOrder): Promise<Film> => inTurn((c) => filmed(told, t, order, o, c));
function* filmed(told: Told, t: SceneTimeline, order: Order, o: FilmOrder, clock: Clock2): Steps<Film> {
  heardStory.film?.(t, o); const began = cpu(), src = t.staging as Staging, was = stagedBy(src), f = film(t, { ...o, musts: mustsOn(told, t, order.rec) }), notes = [...f.notes], per = PER;
  yield; const shot = cpu(), now = stagedBy(f.timeline.staging as Staging), moved = now.flatMap((x, i) => (x === was[i] ? [] : [i])); let timeline = homed(told, order.rec, goalsSeen(f.timeline)), j = judge(told, timeline, order.rec, per, true, notes);
  // nobody but the compiler says what people do: a layer that changed it is named, and undone unless the reel is better for it
  if (moved.length) { const own = { ...timeline, staging: { ...(timeline.staging as Staging), shots: (timeline.staging as Staging).shots.map((s, i) => (moved.includes(i) ? ownAgain(s, src.shots[i]) : s)) } } as SceneTimeline, k = judge(told, own, order.rec, per, true, notes, j.seen ? { was: j.seen, only: new Set(moved) } : undefined), undo = !!k.seen && weigh(k.faults) <= weigh(j.faults); notes.push(`safety changed what people do in scene ${moved.map((i) => i + 1).join(", ")}${undo ? ": undone" : ""}`); if (undo) { timeline = own; j = k; } }
  yield; let best = yield* rightedSteps(told, order, { timeline, ...j, did: [] }, src, notes, work(timeline, order.rec, MOST.film, clock)); const right = cpu(); let says = best.seen ? safely(() => eye(told, best.seen!, best.timeline, order.rec), []) : [];
  // what an eye still misses, and another picture of the same moment would show
  if (best.seen) try { const w = work(best.timeline, order.rec, MOST.near, clock), T = clockOf(best.timeline, order.rec), near = yield* closer(told, { timeline: best.timeline, seen: best.seen, faults: best.faults, says }, order.rec, (x, was, only, from) => { w.done += looksOf(T, only, per); return judge(told, x, order.rec, per, true, notes, { was, only, from }); }, weigh, () => open(w)); best = { timeline: near.timeline, seen: near.seen, faults: near.faults, did: [...best.did, ...near.did] }; says = near.says; } catch (e) { notes.push(`no other picture: ${e instanceof Error ? e.message : e}`); }
  // and what each sentence is about is in the picture while it is said
  if (best.seen) try { const w = work(best.timeline, order.rec, MOST.told, clock), T = clockOf(best.timeline, order.rec), q = yield* subjectsSeen(told, { timeline: best.timeline, seen: best.seen, faults: best.faults, says }, order.rec, (x, was, only, from) => { w.done += looksOf(T, only, per); return judge(told, x, order.rec, per, true, notes, { was, only, from }); }, (x, l) => eye(told, l, x, order.rec), weigh, () => open(w)); best = { timeline: q.timeline, seen: q.seen, faults: q.faults, did: [...best.did, ...q.did] }; says = q.says; notes.push(...q.left.map((x) => `sentence ${x.s}: ${x.ids[0]} ${x.face ? "cannot be read" : "is hardly seen"}`)); } catch (e) { notes.push(`no picture of the subject: ${e instanceof Error ? e.message : e}`); }
  best = { ...best, timeline: repaged(best.timeline, f.timeline) };
  if (clock.hung) hung(notes); const missed = says.filter((x) => !x.right);
  const asked = factsIn(told), not = best.seen ? unplayed(told, best.seen, best.timeline, order.rec) : []; console.info(`[story] filmed in ${(cpu() - began).toFixed(1)} s (the camera ${(shot - began).toFixed(1)}, the mending ${(right - shot).toFixed(1)}, other pictures ${(cpu() - right).toFixed(1)}): ${says.length} moments looked for, ${says.length - missed.length} seen${missed.length ? ` (not: ${missed.map((x) => `${x.what}: ${x.why.map((w) => w.text).join(", ")}`).join("; ")})` : ""}; ${asked} facts asked, ${best.faults.length} faults left, ${best.did.length} mended${best.did.length ? ` (${best.did.join("; ")})` : ""}${not.length ? `; deeds not seen: ${not.map((d) => `${d.who} ${d.do}${d.to ? ` ${d.to}` : ""}`).join(", ")}` : ""}`);
  return { ...f, timeline: best.timeline, notes: [...notes, ...best.did.map((x) => `mended ${x}`), ...best.faults.map((x) => `check ${x.code} at ${x.t.toFixed(1)} s: ${x.why}`), ...missed.map((x) => `not seen at ${x.t.toFixed(1)} s: ${x.what} (${x.why.map((w) => w.text).join("; ")})`)] };
}
/** seconds of processor this process has used: what a reel costs the server, however busy it is */
const cpu = (): number => { const c = process.cpuUsage(); return (c.user + c.system) / 1e6; };
const safely = <T>(f: () => T, or: T): T => { try { return f(); } catch { return or; } };
/** a shot with what only the compiler may write taken from the compiler */
function ownAgain(s: Shot, src: Shot): Shot {
  const out = { ...s } as Record<string, unknown>; for (const k of ["actors", "steps", "actions", "binds", "wears", "lays", "set"] as const) if (src[k] !== undefined) out[k] = src[k]; else delete out[k];
  const sup = src.world?.supports; if (s.world || sup) { const { supports: _s, ...w } = (s.world ?? {}) as { supports?: unknown }; void _s; out.world = { ...w, ...(sup ? { supports: sup } : {}) }; } return out as unknown as Shot;
}
