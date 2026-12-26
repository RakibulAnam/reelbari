import type { WorldScene } from "./worldwords";
import type { Rec } from "../story/types";
import type { SceneTimeline, TemplateId } from "../../remotion/schema";
import { plainStaging } from "../../remotion/stage/direct";
import type { Shot, Staging } from "../../remotion/stage/types";
import { worldIn } from "../../remotion/world";
import { DIRECTORS } from "../looks/direction";
import type { Moment, Wish } from "../looks/direction/types";
import { applySafety } from "../safety";
import { machinesFor } from "./builds";
import { playContests } from "./contests";
import { putOnGear } from "./gear";
import { readLedger } from "./ledger";
import { isLocked, shoot, type Fingerprint, type Plan } from "./shots";
import { adrift, freeOf, mountOf, TILT, underfoot } from "./mount";
import type { SceneMust } from "../story/types";
import type { WorldBlock } from "../../remotion/world/types";
import { applyWorld, type WorldAnswer } from "./worldwords";

/**
 * The end of the studio for a reel: the world round the people, then the safety rules, then the camera, once,
 * by the style's own director. After `film` nothing writes `sh.cam`: what fights, acts, shadows and rides want seen comes in
 * as hints, what the AI would like as wishes. Pure code, no AI, so it also runs when every role has failed.
 */

/** The wall of the story that stands there as a piece is climbed there: no cliff with a harness beside it */
const lowWalls = (led: ReturnType<typeof readLedger>, t: SceneTimeline): ReturnType<typeof readLedger> => { const st = t.staging as Staging | undefined; if (!t.story || !st) return led; return { ...led, scenes: led.scenes.map((x, i) => { const w = x.world, set = st.sets[st.shots[i]?.set ?? 0]; if (w?.surface?.kind !== "wall" || !set?.pieces?.some((p) => /(?:^|-)?(?:wall|fence|gate)$/.test(p.id))) return x; const keep = <V extends { by?: string }>(r: Record<string, V>) => Object.fromEntries(Object.entries(r).filter(([, v]) => v.by !== "hands+feet" && v.by !== "harness")) as Record<string, V>; return { ...x, world: { ...w, surface: undefined, start: keep(w.start), end: keep(w.end) } }; }) }; };
/** something a planner wants seen; it used to write camera keys for it */
export type Hint = Omit<Moment, "id" | "heat" | "newPlace"> & { heat?: Moment["heat"] };

/** The story's record says who climbs. Where nobody does, words about a wall ("rises from behind its edge") hang nobody on it. */
const afoot = <L extends { scenes?: { world?: WorldScene }[] }>(led: L, t: SceneTimeline): L => {
  const rec = t.story as Rec | undefined; if (!rec?.beats || rec.by === "rules" || !Array.isArray(led.scenes) || rec.beats.some((b) => b.deeds.some((d) => /^(?:climb|jump)$/.test(d.do) || [d.end, ...Object.values(d.then ?? {})].some((v) => typeof v === "object" && /^(?:climb|hang)$/.test(v.pose)))) || Object.values(rec.start).some((v) => /^(?:climb|hang)$/.test(v.pose))) return led;
  const down = (l: WorldScene["start"]): WorldScene["start"] => Object.fromEntries(Object.entries(l).filter(([, v]) => v.move !== "climb"));
  return { ...led, scenes: led.scenes.map((s) => (s.world && [s.world.start, s.world.end].some((l) => Object.keys(down(l)).length < Object.keys(l).length) ? { ...s, world: { ...s.world, start: down(s.world.start), end: down(s.world.end), ...(s.world.surface?.kind === "wall" ? { surface: undefined } : {}) } } : s)) };
};
/** A rope to walk on is in the record, or nobody walks on one: a word that only sounds like it ("then", in Bangla) stretches none. */
const LINES = /(?:^|-)(?:tight-?rope|ropes?|wires?|cables?|(?:slack|zip|high|clothes|washing|power)-?(?:line|wire)|line|vines?|chain|string)$/;
const wireless = <L extends { scenes?: { world?: WorldScene }[] }>(led: L, t: SceneTimeline): L => {
  const rec = t.story as Rec | undefined; if (!rec?.beats || rec.by === "rules" || !Array.isArray(led.scenes) || [...rec.places.flatMap((p) => p.has), ...Object.keys(rec.things), ...rec.beats.flatMap((b) => b.deeds.flatMap((d) => [d.to, d.with, d.end?.of]))].some((x) => !!x && LINES.test(x)) || rec.beats.some((b) => b.deeds.some((d) => /\b(?:rope|wire|cable|line)\b/.test(d.how ?? "")))) return led;
  const off = (l: WorldScene["start"]): WorldScene["start"] => Object.fromEntries(Object.entries(l).filter(([, v]) => v.on !== "rope"));
  return { ...led, scenes: led.scenes.map((s) => (s.world?.surface?.kind === "rope" ? { ...s, world: { ...s.world, surface: undefined, start: off(s.world.start), end: off(s.world.end) } } : s)) };
};
/** The world block on every shot, and what cannot be shown, in words for the customer (they stand in `timeline.gaps` with do: "world"). */
export function tellWorld(t: SceneTimeline, ai?: WorldAnswer): { timeline: SceneTimeline; gaps: string[] } {
  try {
    const led = lowWalls(wireless(afoot(readLedger(t), t), t), t), { staging: told, gaps } = applyWorld(t.staging as Staging, led, t, ai), staging = playContests(dryLand(aboard(oneOfEach(machinesFor(putOnGear(told, t, led), t), t), t), t.staging as Staging, t), t), said = gaps.map((why) => ({ scene: sceneIn(why), who: "", do: "world", why }));
    return { timeline: { ...t, staging, ...(said.length ? { gaps: [...(t.gaps ?? []), ...said] } : {}) } as SceneTimeline, gaps };
  } catch (e) { console.warn(`[studio] the world was left out: ${e instanceof Error ? e.message : e}`); return { timeline: t, gaps: [] }; }
}
const CARRIER_WORDS: Record<string, RegExp> = Object.fromEntries(Object.entries({ rickshaw: /\brickshaw|রিকশা/, van: /\brickshaw van|\bvan\b|ভ্যান/, cycle: /\bbi?cycle\b(?! rickshaw)|\bbike\b|সাইকেল/, motorbike: /\bmotor ?(?:bike|cycle)|\bscooter|মোটরসাইকেল|মোটর ?বাইক/, cng: /\bcng\b|auto.?rickshaw|সিএনজি/, car: /\b(?:car|taxi|cab|jeep)\b|গাড়ি|ট্যাক্সি/, bus: /\bbus\b(?! (?:stop|stand|shelter|station|sign))|বাস(?=\s|$)/, boat: /\b(?:boat|dinghy|canoe)\b|নৌকা|ডিঙি/, launch: /\b(?:launch|ferry|steamer)\b|লঞ্চ|ফেরি/, train: /\btrain\b(?! (?:station|sign))|ট্রেন/, plane: /\b(?:aero|air)?plane\b|বিমান/ }).map(([k, r]) => [k, new RegExp(r.source.normalize("NFC"), "i")]));
/** somebody of the cast that is a vehicle is that machine of the world, and not a thing beside it as well */
export function onceEach(t: SceneTimeline): SceneTimeline {
  let st = t.staging as Staging | undefined; if (!st) return t;
  // (nor is it a thing of the set, by the same name, before or behind itself)
  const own = new Map<number, Set<string>>(); for (const s of st.shots) for (const a of s.world?.assemblies ?? []) if (s.world?.supports?.some((q) => q.who === a.id && q.path?.length)) (own.get(s.set ?? 0) ?? own.set(s.set ?? 0, new Set()).get(s.set ?? 0)!).add(a.id);
  if (own.size) st = { ...st, sets: st.sets.map((q, n) => { const on = own.get(n), pieces = on && q.pieces?.filter((p) => !(p.kind === "thing" && p.thing && on.has(p.thing))); return !pieces || pieces.length === q.pieces.length ? q : { ...q, pieces }; }) };
  return { ...t, staging: { ...st, shots: st.shots.map((s) => {
    const cars = new Set((s.world?.assemblies ?? []).map((a) => a.id).filter((id) => s.actors?.[id])); if (!cars.size) return s; const seen = new Set<string>();
    return { ...s, actors: Object.fromEntries(Object.entries(s.actors ?? {}).filter(([w]) => !cars.has(w))), world: { ...s.world!, supports: (s.world!.supports ?? []).filter((q) => !cars.has(q.who) || !!q.path?.length && !seen.has(q.who) && !!seen.add(q.who)) } };
  }) } } as SceneTimeline;
}
/** what the story rides is in the picture once: the set does not show a second one of it */
function oneOfEach(st: Staging, t: SceneTimeline): Staging {
  const ridden = new Map<number, Set<string>>(), used = new Set<string>();
  for (const s of st.shots) { const n = s.set ?? 0; if (s.travel) for (const v of [s.travel, ...(s.travel.with ?? [])]) (ridden.get(n) ?? ridden.set(n, new Set()).get(n)!).add(v.carrier); for (const l of Object.values(s.actors ?? {})) for (const k of l) if (typeof k.at === "string" && !/^(?:@|off)/.test(k.at)) used.add(`${n}|${k.at.split(".")[0]}`); }
  if (!ridden.size) return st;
  return { ...st, sets: st.sets.map((q, n) => { const on = ridden.get(n); if (!on || !q.pieces?.length) return q; const pieces = q.pieces.filter((p) => { const x = p as { id: string; kind?: string; build?: string; thing?: string }, words = `${x.kind === "built" || x.kind === "thing" ? "" : x.kind ?? ""} ${t.builds?.find((b) => b.id === x.build)?.what ?? ""} ${t.things?.find((y) => y.id === (x.thing ?? x.id))?.what ?? ""}`.normalize("NFC"); return used.has(`${n}|${x.id}`) || ![...on].some((c) => CARRIER_WORDS[c]?.test(words)); }); return pieces.length === q.pieces.length ? q : { ...q, pieces }; }) };
}
/**
 * A place on something that carries it, or where nothing holds anybody down, for a reel without a record: the roof is the floor
 * and the land runs past, outside a station everybody drifts. (A picture without people may show the whole train from outside.)
 */
function aboard(st: Staging, t: SceneTimeline): Staging {
  const places = ((t as { brief?: { places?: { name: string; detail?: string; indoor?: boolean }[] } }).brief?.places ?? []).map((p) => { const said = `${p.name}, ${p.detail ?? ""}`; return { on: p.indoor ? undefined : mountOf(said), free: adrift(p.name, !!p.indoor) }; }); if (!places.some((p) => p.on || p.free)) return st;
  return { ...st, shots: st.shots.map((s) => {
    const p = places[s.set ?? 0], w = s.world as WorldBlock | undefined, who = Object.keys(s.actors ?? {}); if (!p || !p.on && !p.free || !who.length && w?.assemblies?.length || w?.assemblies?.some((a) => a.id === "underfoot")) return s;
    const { place: _p, scale: _s, surfaces: _f, assemblies: _a, supports, medium: _m, ...rest } = w ?? {}; void _p; void _s; void _f; void _a; void _m;
    if (p.on) { const u = underfoot(p.on), had = (supports ?? []).filter((q) => who.includes(q.who) && !q.on && q.by !== "medium"); return { ...s, travel: undefined, world: { ...rest, ...u, supports: [...u.supports, ...had] } } as typeof s; }
    return { ...s, weather: undefined, world: { ...rest, ...freeOf(p.free!), supports: who.map((q, k) => ({ who: q, t: 0, by: "medium", move: "still", turn: { pitch: TILT[k % 4] } })) } } as typeof s;
  }) };
}
/**
 * A reel with a record: who swims, sails or stands in the sea is said there. Where the record has everybody on a quay, a beach or
 * in a street, the words "black water" or "waves" (of a hand, too) put no sea under them.
 */
function dryLand(st: Staging, was: Staging, t: SceneTimeline): Staging {
  const rec = (t as { story?: { sentences: { n: number; scene: number }[]; places: { id: string; what: string }[]; start?: Record<string, { pose?: string }>; beats: { s: number; place: string; deeds: { do: string; to?: string; end?: { pose?: string; of?: string } }[] }[] } }).story; if (!rec?.beats?.length) return st;
  const WET = /\b(?:sea|ocean|river|lake|pond|pool|canal|stream|flood\w*|water|waves?|boat|ship|raft|deck|under ?water|reef|surf\w*|swim\w*)\b/i, DRY = /\b(?:beach|shore|quay|pier|jetty|landing|ghat|harbou?r|bank|side|street|road|riverside|seaside|lakeside)\b/i, IN = /^(?:swim|float|dive|surf|sail|row|drown|paddle|ride|wade)$/;
  return { ...st, shots: st.shots.map((s, i) => {
    const w = s.world as WorldBlock | undefined, wet = !!w?.surfaces?.some((x) => x.kind === "waves" || x.kind === "breaker") || !!w?.medium?.parts?.some((x) => x.kind === "water"); if (!wet) return s;
    const beats = rec.beats.filter((b) => rec.sentences.some((q) => q.n === b.s && q.scene === i)), what = beats.map((b) => { const p = rec.places.find((q) => q.id === b.place); return `${b.place.replace(/-/g, " ")}, ${p?.what ?? ""}`; });
    if (!beats.length || !what.every((q) => !WET.test(q) || DRY.test(q)) || beats.some((b) => b.deeds.some((d) => IN.test(d.do) || IN.test(d.end?.pose ?? "") || /\b(?:water|sea|river|waves?|boat|raft|board)\b/.test(`${d.to ?? ""} ${d.end?.of ?? ""}`.replace(/-/g, " ")))) || i === 0 && Object.values(rec.start ?? {}).some((v) => IN.test(v.pose ?? ""))) return s;
    const old = was.shots[i]; return { ...s, set: old?.set, actors: old?.actors ?? s.actors, world: old?.world } as typeof s;
  }) };
}
/** the scene a sentence for the customer names ("Scene 3: …", "দৃশ্য 3: …"), from 0 */
const sceneIn = (s: string): number => Math.max(0, Number(/\d+/.exec(s)?.[0] ?? 1) - 1);

/**
 * What a script asks for that is certain not to be shown as written, read before a reel is made of it and paid for. (Whether
 * a fire has something to burn on is only known when the sets are designed: that is said beside the finished reel.)
 */
export function foreseen(t: SceneTimeline): string[] {
  try {
    const led = readLedger(t), calm = { ...led, scenes: led.scenes.map((s) => (s.world ? { ...s, world: { ...s.world, forces: [] } } : s)) };
    return applyWorld(plainStaging(t), calm, t).gaps;
  } catch { return []; }
}

/** The effects of the words that the world block shows (smoke as air, fire as a source of heat), so nobody calls them missing. */
export function shownByWorld(sh: Shot): Set<string> {
  const w = worldIn(sh), out = new Set<string>(); if (!w) return out;
  const airs = [w.medium?.base.kind, ...(w.medium?.parts ?? []).map((p) => p.kind), ...(w.forces ?? []).map((f) => f.carries?.medium)];
  if (airs.includes("smoke")) out.add("smoke");
  for (const f of w.forces ?? []) { if (f.kind === "heat" || f.kind === "spread" && /fire/.test(f.id)) { out.add("fire"); out.add("smoke"); } if (f.kind === "burst") { out.add("burst"); out.add("smoke"); } if (f.kind === "light" && f.from === "sky") out.add("lightning"); }
  return out;
}

export type Film = { timeline: SceneTimeline; notes: string[]; /** false: no camera could be planned, and the reel must not say it is a new one */ planned: boolean; used?: Plan["used"] };
export type FilmOrder = { /** what the story record must have seen, per scene */ musts?: SceneMust[][]; hints?: readonly Hint[]; wishes?: Wish[]; recent?: Fingerprint[]; seed: number };
/** for the checks: hears every plan as the planner gives it, before anything else can touch it */
export const heard: { plan?: (p: Plan, t: SceneTimeline) => void } = {};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** the staging as the planner reads it, with nothing on it of a camera planned before: the same reel gives the same film however often it is planned */
export const unfilmed = (st: Staging): Staging => ({ ...st, shots: st.shots.map((s): Shot => { if (isLocked(s)) return s; const { join: _j, told: _t, own: _o, ...sh } = s; void _j; void _t; void _o; return { ...sh, cam: [{ t: 0, size: "wide" }] }; }) });

/** what the planner answers, put on the shots; a shot it leaves alone (a feed, somebody's own eyes) keeps its camera and gets nothing else */
/** how small somebody on a carrier is when it is to be seen what carries them, and where they stand in the picture then */
const WHOLE: Record<string, { share: number; at: [number, number]; yaw: number; pitch: number }> = { roof: { share: 0.15, at: [0.5, 0.42], yaw: 18, pitch: 8 }, bed: { share: 0.17, at: [0.42, 0.46], yaw: 18, pitch: 8 }, raft: { share: 0.15, at: [0.5, 0.5], yaw: 16, pitch: 16 }, basket: { share: 0.125, at: [0.5, 0.74], yaw: 12, pitch: 0 }, wing: { share: 0.17, at: [0.5, 0.5], yaw: 12, pitch: 8 } };
/** a roof seen from a step away is a floor, a basket a fence: in the first scene on it, and in every third, one wide picture shows the whole of it */
function carriersSeen(st: Staging): Staging {
  let last = "", n = 0;
  return { ...st, shots: st.shots.map((s) => {
    const on = (s.world as WorldBlock | undefined)?.assemblies?.find((a) => a.id === "underfoot")?.what.split(" ")[1] ?? "", v = WHOLE[on], key = `${s.set ?? 0}|${on}`; if (key !== last) { last = key; n = 0; } if (!v || n++ % 3) return s;
    const long = s.cam.map((k, i) => ({ i, d: (s.cam[i + 1]?.t ?? 1) - k.t, k })).filter(({ k }) => k.size === "wide" && k.lens && !k.lens.skip && k.lens.by !== "thing").sort((a, b) => b.d - a.d)[0]; if (!long || long.k.lens!.share <= v.share) return s;
    return { ...s, cam: s.cam.map((k, i) => { if (i !== long.i) return k; const { move: _m, stage: _s, near: _n, roll: _r, ...lens } = k.lens!; void _m; void _s; void _n; void _r; return { ...k, angle: undefined, lens: { ...lens, ...v } }; }) } as typeof s;
  }) };
}
function put(staging: Staging, plan: Plan, style: TemplateId, seed: number): Staging {
  return { ...staging, seed, shots: staging.shots.map((s0, i): Shot => {
    const p = plan.shots[i], { join: _j, told: _t, own: _o, transition: _w, ...sh } = s0 as Shot & { transition?: unknown }; void _j; void _t; void _o; void _w; // the ways into a shot are the style's own
    return p ? { ...sh, cam: p.cam, ...(p.join ? { join: p.join } : {}), ...(p.told?.length ? { told: p.told } : {}), ...(p.own !== undefined ? { own: { [style]: p.own } } : {}) } : sh;
  }) } as Staging;
}

/**
 * Films a staged reel. The safety rules run first, so the camera is planned on what will really be played, and once more on
 * the finished reel: where they still change a picture (a holy place is only seen from afar) the reel is planned again with
 * that shot kept wide. Same reel and seed, same film. Never throws.
 */
export function film(t0: SceneTimeline, o: FilmOrder): Film {
  const notes: string[] = [], style = t0.template as TemplateId;
  let safe: ReturnType<typeof applySafety>; try { safe = applySafety(t0); } catch { safe = { timeline: t0, notes: [], ok: true, repairs: [] }; }
  const say = (l: readonly string[]) => { for (const n of l) if (!notes.includes(n)) notes.push(n); }; say(safe.notes);
  const bare = safe.timeline, profile = DIRECTORS[style]; let t = bare, last: Film = { timeline: bare, notes, planned: false }; if (!profile || !t.staging) return last;
  const far = new Set<number>(), hints = (o.hints ?? []).map((h, k) => ({ id: `hint${k}`, newPlace: false, ...h })) as Moment[];
  for (let round = 0; round < 3; round++) {
    /* (planned with the seed it is played with: how everybody stands and sways hangs on it, and a picture planned for another one is never drawn) */ const st: Staging = { ...unfilmed(t.staging as Staging), seed: o.seed }, plan = shoot({ ...t, staging: st } as SceneTimeline, st, { profile, ledger: readLedger(t), hints, seed: o.seed, ...(o.musts ? { musts: o.musts } : {}), ...(o.wishes?.length ? { wishes: o.wishes } : {}), ...(o.recent?.length ? { recent: o.recent } : {}), ...(far.size ? { far: [...far] } : {}) });
    heard.plan?.(plan, t);
    const filmed = { ...t, gen: 2 as const, staging: carriersSeen(put(st, plan, style, o.seed)) } as SceneTimeline, again = applySafety(filmed), now = again.timeline.staging as Staging, was = filmed.staging as Staging;
    const planned = plan.shots.some((s) => s.cam.some((k) => k.lens)) || plan.shots.length > 0 && plan.keys === 0 && plan.fallbacks === 0;
    last = { timeline: planned ? again.timeline : bare, notes, planned, used: plan.used }; if (!planned) { say(plan.notes); return last; }
    const moved = now.shots.flatMap((s, i) => (same(s.cam, was.shots[i]?.cam) ? [] : [i])), rest = now.shots.some((s, i) => !same({ ...s, cam: 0 }, { ...was.shots[i], cam: 0 }));
    if (!moved.length && !rest || round === 2) { say(plan.notes); say(again.notes); return last; }
    say(again.notes); moved.forEach((i) => far.add(i)); t = again.timeline;
  }
  return last;
}
