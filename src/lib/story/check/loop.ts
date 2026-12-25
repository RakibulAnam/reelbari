import type { SceneTimeline } from "../../../remotion/schema";
import { keepingRows } from "../../../remotion/stage/shotframe";
import type { Shot, Staging } from "../../../remotion/stage/types";
import { film, tellWorld, type Film, type FilmOrder } from "../../studio/finish";
import { clockOf } from "../recut";
import { compile, type Order } from "../stage";
import { mustsOn } from "../stage/cues";
import { groupOf } from "../stage/scene";
import type { Fault, Rec, Seen, Told } from "../types";
import { closer } from "./closer";
import { compare, unplayed } from "./compare";
import { eye } from "./eye";
import { measure } from "./measure";
import { mend, nameOf } from "./mend";

/** for the checks: hears what the compiler is given and what the camera is given */
export const heardStory: { stage?: (told: Told, t: SceneTimeline, order: Order) => void; film?: (t: SceneTimeline, o: FilmOrder) => void } = {};
/** what a fault weighs: bodies in each other, in the air, twice or gone are wrong in any story; then who is not seen; then the rest */
const WEIGHT: Partial<Record<Fault["code"], number>> = { C8: 4, C9: 4, C11: 4, C12: 4, C5: 4, C1: 3, C10: 3, C3: 3, C2: 2, C6: 2, C7: 2, C13: 2, C4: 1, C14: 0.5 };
export const weigh = (l: readonly Fault[]) => l.reduce((a, f) => a + (WEIGHT[f.code] ?? 1), 0);
/** looks a second: as many as the checks take (with three a second two bodies in each other for a third of a second went by unseen) */
const PER = 4;
const BODIES = /^C(?:5|8|11|12)$/;
/** no reel waits longer than this for its check, ms: what is not mended by then is written down */
const LONG = 6000;
export type Judged = { timeline: SceneTimeline; faults: Fault[]; seen: Seen | null; did: string[] };
/** the check of a timeline; a part of it that throws finds nothing and stops nothing */
export function judge(told: Told, t: SceneTimeline, rec: Rec, per: number, filmed: boolean, notes: string[], again?: { was: Seen; only: ReadonlySet<number>; from?: SceneTimeline }): { faults: Fault[]; seen: Seen | null } {
  try { const seen = measure(t, per, again, !filmed); return { seen, faults: compare(told, seen, t, rec, filmed) }; } catch (e) { notes.push(`not measured: ${e instanceof Error ? e.message : e}`); return { seen: null, faults: [] }; }
}
/** Fault by fault: every answer is looked at again (only the scenes it touched) and stays only if the reel is better for it. */
function mended(told: Told, order: Order, first: Judged, src: Staging, o: { per: number; filmed: boolean; until: number; notes: string[]; /** only these faults, for now */ only?: RegExp }): Judged {
  let best = first; const tried = new Map<string, number>(), lows = new Map<string, Staging | null>(), t0 = first.timeline; let looked = 0, single = false; const most = Math.max(24, t0.scenes.length * 4);
  const lowered = (f: Fault): Staging | null => { const C = clockOf(t0, order.rec), l = told.deeds.filter((d) => C.at(d.at).scene === f.scene && f.who.some((w) => groupOf(w, order.rec) === d.who || w === d.to)).map((d) => d.n), k = l.join(); if (!l.length) return null; if (!lows.has(k)) { let s: Staging | null = null; try { s = compile(told, t0, { ...order, lowDeeds: new Set(l) }).staging; } catch { /* the deed stays as it is */ } lows.set(k, s); } return lows.get(k)!; };
  for (let round = 0; round < 14 && best.seen && best.faults.length && looked < most && Date.now() < o.until; round++) {
    const now = o.only ? best.faults.filter((f) => o.only!.test(f.code)) : best.faults; if (!now.length) break; const m = mend(best.timeline, [...now].sort((a, b) => (WEIGHT[b.code] ?? 1) - (WEIGHT[a.code] ?? 1)), tried, { told, rec: order.rec, layouts: order.layouts, src, seen: best.seen, lowered }, single ? 1 : 99); if (!m) break;
    looked += m.scenes.size; const j = judge(told, m.timeline, order.rec, o.per, o.filmed, o.notes, { was: best.seen, only: m.scenes, from: best.timeline }); if (!j.seen) { single = true; continue; }
    // (many answers at once: when the reel is not better for them, they are tried one by one)
    if (weigh(j.faults) < weigh(best.faults)) { best = { timeline: m.timeline, faults: j.faults, seen: j.seen, did: [...best.did, ...m.did] }; single = false; } else if (m.did.length > 1 && !single) { single = true; for (const k of m.names) tried.set(k, Math.max(0, (tried.get(k) ?? 1) - 1)); }
  }
  return best;
}
/** scenes whose rows are kept while a reel is made: the check, the planner and the next round all look at the same ones */
const KEPT = 60;
/** Compile, measure, compare, and mend what does not hold, fault by fault. Never blocks a reel and never throws. */
export const stageStory = (told: Told, t: SceneTimeline, order: Order) => keepingRows(KEPT, () => staged(told, t, order));
function staged(told: Told, t: SceneTimeline, order: Order): { timeline: SceneTimeline; faults: Fault[]; notes: string[] } {
  heardStory.stage?.(told, t, order); const began = cpu(), c = compile(told, t, order), notes = [...c.notes]; let timeline = { ...t, staging: c.staging } as SceneTimeline;
  try { timeline = carriersOf(timeline); } catch { /* the reel stands without */ }
  const first = judge(told, timeline, order.rec, 2, false, notes); let best: Judged = { timeline, ...first, did: [] }; try { best = mended(told, order, best, timeline.staging as Staging, { per: 2, filmed: false, until: Date.now() + LONG, notes }); } catch (e) { notes.push(`not mended: ${e instanceof Error ? e.message : e}`); }
  // (which way each deed was staged: for us, never shown to the customer as an excuse)
  const gaps = Object.entries(c.rungs).filter(([, r]) => r === "d" || r === "e").map(([n, r]) => { const d = told.deeds[Number(n)]; return { scene: order.rec.sentences[d.at.s - 1]?.scene ?? 0, who: d.who, do: d.do, why: `rung ${r}` }; });
  const rungs = [..."abcde"].map((r) => `${r} ${Object.values(c.rungs).filter((x) => x === r).length}`).join(", "), asked = factsIn(told), short = (l: readonly string[]) => (l.length ? ` (${l.join("; ")})` : "");
  console.info(`[story] staged in ${(cpu() - began).toFixed(1)} s: ${asked} facts asked, ${asked - best.faults.length} right, ${best.did.length} mended${short(best.did)}, left: ${best.faults.map((f) => `${f.code} ${f.t.toFixed(1)} s`).join(", ") || "nothing"}; rungs ${rungs}`);
  return { timeline: { ...best.timeline, gaps: gaps.length ? gaps : undefined } as SceneTimeline, faults: best.faults, notes: [...notes, ...best.did.map((x) => `mended ${x}`)] };
}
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
    const q = had.shots[i], b = q?.world && offTheLine(q.world); if (!q || !b || own(sh)) return sh; /* (stairs are a piece of the record's place, never read out of the words once more: somebody who carries a thing "down" got steps through every room) */ if (b.surfaces?.some((x) => x.kind === "steps")) return sh; const forces = (b.forces ?? []).filter((f) => f.kind === "wind" || f.kind === "flow"); if (!b.surfaces?.length && !b.medium && !forces.length) return sh; any = true;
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
/** the picture of a fault again, with whoever was left out of it asked for by name and room for them */
export function withAll(t: SceneTimeline, faults: readonly Fault[], rec: Rec, way: Way = {}): { timeline: SceneTimeline; scenes: Set<number> } {
  const C = clockOf(t, rec), shots = [...(t.staging as Staging).shots], scenes = new Set<number>(); let from = 0;
  t.scenes.forEach((_, i) => {
    const sec = C.sec(i), mine = faults.filter((f) => (f.code === "C9" ? f.t >= from - 0.1 && f.t < from + sec - 0.1 : f.scene === i)), cam = shots[i]?.cam; if (cam && mine.length) shots[i] = { ...shots[i], cam: cam.map((k, n) => {
      const who = [...new Set(mine.filter((f) => { const u = Math.max(0, f.t - from) / sec + 0.01, v = f.code === "C10" ? u + (f.d ?? 0) / sec - 0.02 : u; return v >= k.t && u < (cam[n + 1]?.t ?? 1.01); }).flatMap((f) => f.who))], l = k.lens as { frame?: string[]; share?: number; move?: unknown; stage?: { drop?: string[] } } | undefined; if (!who.length || !l) return k;
      // (the picture of what lies there is of that alone, except for whoever stands right in it: they are not taken away)
      if ((l as { setup?: string }).setup === "lies-there") { const stood = mine.filter((f) => f.code === "C9").flatMap((f) => f.who), drop = l.stage?.drop ?? []; if (!drop.some((w) => stood.includes(w))) return k; scenes.add(i); return { ...k, lens: { ...l, stage: { ...l.stage, drop: drop.filter((w) => !stood.includes(w)) } } } as typeof k; }
      scenes.add(i);
      const { move: _m, near, stage, at: _a, ...still } = l as Record<string, unknown> & typeof l & { near?: { who?: string }; yaw?: number; pitch?: number; at?: unknown }; void _m; void _a; const turn = ((((still.yaw as number) ?? 0) + (way.yaw ?? 0) + 540) % 360) - 180, alone = way.alone && who.length === 1;
      // (whoever was moved aside for this picture, or stood before it as a shoulder, is where they are again)
      const drop = stage?.drop?.filter((w) => !who.includes(w)); return { ...k, size: alone ? "medium" : "wide", ...(alone ? { on: who[0] } : { on: undefined }), lens: { ...still, frame: alone ? who : [...new Set([...(l.frame ?? []), ...who])], share: alone ? 0.5 : Math.min(l.share ?? 0.4, 0.32), yaw: turn, pitch: Math.max(-8, Math.min(24, ((still.pitch as number) ?? 0) + (way.pitch ?? 0))), ...(near && !who.includes(near.who ?? "") ? { near } : {}), ...(drop?.length ? { stage: { drop } } : {}) } } as unknown as typeof k;
    }) }; from += sec;
  });
  return { timeline: { ...t, staging: { ...(t.staging as Staging), shots } }, scenes };
}
/** A filmed reel with its faults: other ways to look first, then where people stand. `src`: the people as the compiler has them. */
export function righted(told: Told, order: Order, first: Judged, src: Staging, notes: string[], ms = LONG): Judged {
  const until = Date.now() + ms, per = PER; let best = first;
  try {
    // a camera may leave somebody out of a picture who would be in the way. Nobody is left out who acts, speaks, sits or lies there in the story
    const look = (l: readonly Fault[], way: Way): boolean => { const w = withAll(best.timeline, l, order.rec, way); if (!w.scenes.size || !best.seen) return false; const k = judge(told, w.timeline, order.rec, per, true, notes, { was: best.seen, only: w.scenes, from: best.timeline }); if (!k.seen || weigh(k.faults) >= weigh(best.faults)) return false; best = { timeline: w.timeline, ...k, did: [...best.did, `${[...new Set(l.map((x) => `${x.code} scene ${(x.scene ?? 0) + 1}`))].join("+")}: camera${way.yaw ? ` ${way.yaw}` : ""}${way.pitch ? " higher" : ""}${way.alone ? " alone" : ""}`] }; return true; };
    // (bodies in each other, in the air or twice there are wrong from every side: first of all, whatever time is left for the rest)
    if (best.faults.some((x) => BODIES.test(x.code))) best = mended(told, order, best, src, { per, filmed: true, until, notes, only: BODIES });
    const asks = () => best.faults.filter((x) => /^C(?:1|9|10)$/.test(x.code)); if (asks().length > 1) look(asks(), {});
    for (const name of [...new Set(asks().map(nameOf))].slice(0, 8)) for (const way of WAYS) { const f = best.faults.find((x) => nameOf(x) === name); if (!f || Date.now() > until) break; look([f], way); }
    best = mended(told, order, best, src, { per, filmed: true, until, notes });
  } catch (e) { notes.push(`not mended: ${e instanceof Error ? e.message : e}`); }
  return best;
}
/** The camera, on the record's own wishes; then the check once more: the picture first, then where people stand. */
export const filmStory = (told: Told, t: SceneTimeline, order: Order, o: FilmOrder): Film => keepingRows(KEPT, () => filmed(told, t, order, o));
function filmed(told: Told, t: SceneTimeline, order: Order, o: FilmOrder): Film {
  heardStory.film?.(t, o); const began = cpu(), src = t.staging as Staging, was = stagedBy(src), f = film(t, { ...o, musts: mustsOn(told, t, order.rec) }), notes = [...f.notes], per = PER;
  const shot = cpu(), now = stagedBy(f.timeline.staging as Staging), moved = now.flatMap((x, i) => (x === was[i] ? [] : [i])); let timeline = goalsSeen(f.timeline), j = judge(told, timeline, order.rec, per, true, notes);
  // nobody but the compiler says what people do: a layer that changed it is named, and undone unless the reel is better for it
  if (moved.length) { const own = { ...timeline, staging: { ...(timeline.staging as Staging), shots: (timeline.staging as Staging).shots.map((s, i) => (moved.includes(i) ? ownAgain(s, src.shots[i]) : s)) } } as SceneTimeline, k = judge(told, own, order.rec, per, true, notes, j.seen ? { was: j.seen, only: new Set(moved) } : undefined), undo = !!k.seen && weigh(k.faults) <= weigh(j.faults); notes.push(`safety changed what people do in scene ${moved.map((i) => i + 1).join(", ")}${undo ? ": undone" : ""}`); if (undo) { timeline = own; j = k; } }
  let best = righted(told, order, { timeline, ...j, did: [] }, src, notes); const right = cpu(); let says = best.seen ? safely(() => eye(told, best.seen!, best.timeline, order.rec), []) : [];
  // what an eye still misses, and another picture of the same moment would show
  if (best.seen) try { const near = closer(told, { timeline: best.timeline, seen: best.seen, faults: best.faults, says }, order.rec, (x, was, only, from) => judge(told, x, order.rec, per, true, notes, { was, only, from }), weigh, Date.now() + LONG / 3); best = { timeline: near.timeline, seen: near.seen, faults: near.faults, did: [...best.did, ...near.did] }; says = near.says; } catch (e) { notes.push(`no other picture: ${e instanceof Error ? e.message : e}`); }
  const missed = says.filter((x) => !x.right);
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
