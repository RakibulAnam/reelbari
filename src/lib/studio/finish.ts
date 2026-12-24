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
import type { SceneMust } from "../story/types";
import { applyWorld, type WorldAnswer } from "./worldwords";

/**
 * The end of the studio for a reel: the world round the people, then the safety rules, then the camera, once,
 * by the style's own director. After `film` nothing writes `sh.cam`: what fights, acts, shadows and rides want seen comes in
 * as hints, what the AI would like as wishes. Pure code, no AI, so it also runs when every role has failed.
 */

/** something a planner wants seen; it used to write camera keys for it */
export type Hint = Omit<Moment, "id" | "heat" | "newPlace"> & { heat?: Moment["heat"] };

/** The world block on every shot, and what cannot be shown, in words for the customer (they stand in `timeline.gaps` with do: "world"). */
export function tellWorld(t: SceneTimeline, ai?: WorldAnswer): { timeline: SceneTimeline; gaps: string[] } {
  try {
    const led = readLedger(t), { staging: told, gaps } = applyWorld(t.staging as Staging, led, t, ai), staging = playContests(oneOfEach(machinesFor(putOnGear(told, t, led), t), t), t), said = gaps.map((why) => ({ scene: sceneIn(why), who: "", do: "world", why }));
    return { timeline: { ...t, staging, ...(said.length ? { gaps: [...(t.gaps ?? []), ...said] } : {}) } as SceneTimeline, gaps };
  } catch (e) { console.warn(`[studio] the world was left out: ${e instanceof Error ? e.message : e}`); return { timeline: t, gaps: [] }; }
}
const CARRIER_WORDS: Record<string, RegExp> = Object.fromEntries(Object.entries({ rickshaw: /\brickshaw|রিকশা/, van: /\brickshaw van|\bvan\b|ভ্যান/, cycle: /\bbi?cycle\b(?! rickshaw)|\bbike\b|সাইকেল/, motorbike: /\bmotor ?(?:bike|cycle)|\bscooter|মোটরসাইকেল|মোটর ?বাইক/, cng: /\bcng\b|auto.?rickshaw|সিএনজি/, car: /\b(?:car|taxi|cab|jeep)\b|গাড়ি|ট্যাক্সি/, bus: /\bbus\b(?! (?:stop|stand|shelter|station|sign))|বাস(?=\s|$)/, boat: /\b(?:boat|dinghy|canoe)\b|নৌকা|ডিঙি/, launch: /\b(?:launch|ferry|steamer)\b|লঞ্চ|ফেরি/, train: /\btrain\b(?! (?:station|sign))|ট্রেন/, plane: /\b(?:aero|air)?plane\b|বিমান/ }).map(([k, r]) => [k, new RegExp(r.source.normalize("NFC"), "i")]));
/** what the story rides is in the picture once: the set does not show a second one of it */
function oneOfEach(st: Staging, t: SceneTimeline): Staging {
  const ridden = new Map<number, Set<string>>(), used = new Set<string>();
  for (const s of st.shots) { const n = s.set ?? 0; if (s.travel) for (const v of [s.travel, ...(s.travel.with ?? [])]) (ridden.get(n) ?? ridden.set(n, new Set()).get(n)!).add(v.carrier); for (const l of Object.values(s.actors ?? {})) for (const k of l) if (typeof k.at === "string" && !/^(?:@|off)/.test(k.at)) used.add(`${n}|${k.at.split(".")[0]}`); }
  if (!ridden.size) return st;
  return { ...st, sets: st.sets.map((q, n) => { const on = ridden.get(n); if (!on || !q.pieces?.length) return q; const pieces = q.pieces.filter((p) => { const x = p as { id: string; kind?: string; build?: string; thing?: string }, words = `${x.kind === "built" || x.kind === "thing" ? "" : x.kind ?? ""} ${t.builds?.find((b) => b.id === x.build)?.what ?? ""} ${t.things?.find((y) => y.id === (x.thing ?? x.id))?.what ?? ""}`.normalize("NFC"); return used.has(`${n}|${x.id}`) || ![...on].some((c) => CARRIER_WORDS[c]?.test(words)); }); return pieces.length === q.pieces.length ? q : { ...q, pieces }; }) };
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
    const st = unfilmed(t.staging as Staging), plan = shoot({ ...t, staging: st } as SceneTimeline, st, { profile, ledger: readLedger(t), hints, seed: o.seed, ...(o.musts ? { musts: o.musts } : {}), ...(o.wishes?.length ? { wishes: o.wishes } : {}), ...(o.recent?.length ? { recent: o.recent } : {}), ...(far.size ? { far: [...far] } : {}) });
    heard.plan?.(plan, t);
    const filmed = { ...t, gen: 2 as const, staging: put(st, plan, style, o.seed) } as SceneTimeline, again = applySafety(filmed), now = again.timeline.staging as Staging, was = filmed.staging as Staging;
    const planned = plan.shots.some((s) => s.cam.some((k) => k.lens)) || plan.shots.length > 0 && plan.keys === 0 && plan.fallbacks === 0;
    last = { timeline: planned ? again.timeline : bare, notes, planned, used: plan.used }; if (!planned) { say(plan.notes); return last; }
    const moved = now.shots.flatMap((s, i) => (same(s.cam, was.shots[i]?.cam) ? [] : [i])), rest = now.shots.some((s, i) => !same({ ...s, cam: 0 }, { ...was.shots[i], cam: 0 }));
    if (!moved.length && !rest || round === 2) { say(plan.notes); say(again.notes); return last; }
    say(again.notes); moved.forEach((i) => far.add(i)); t = again.timeline;
  }
  return last;
}
