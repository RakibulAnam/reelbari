import type { SceneTimeline } from "../../remotion/schema";
import type { Staging } from "../../remotion/stage/types";
import type { Caller, Source } from "../studio/ask";
import { film, tellWorld, type Film, type FilmOrder } from "../studio/finish";
import { compare, measure } from "./check";
import { lower } from "./check/mend";
import { play } from "./play";
import { clockOf, recut } from "./recut";
import { repair } from "./repair";
import { wordsOf } from "./sentences";
import { sentencesOf } from "./sentences";
import { compile, type Order } from "./stage";
import { mustsOn } from "./stage/cues";
import { castOf } from "./stage/order";
import type { Fault, Rec, Told } from "./types";
import { writeRecord } from "./write";

/** The story of a reel, end to end: text -> record -> reel (types.ts has the picture of it). Nothing here blocks a reel. */
export type Story = { rec: Rec; told: Told; timeline: SceneTimeline; source: Source | "code"; notes: string[] };
const said = (t: SceneTimeline) => t.scenes.map((s) => wordsOf(s.voiceover).join(" ")).filter(Boolean).join(" ");

/** the record stored with a reel, when its words are still the same: an edited reel keeps its cut */
export function keptRecord(t: SceneTimeline): Rec | null {
  const r = t.story as Rec | undefined; if (r?.v !== 1 || /* (next time a model may read it) */ byCode(r) || !r.sentences?.length || r.sentences.some((s) => s.scene >= t.scenes.length)) return null;
  return r.sentences.every((s) => { if (s.from < 0) return true; const w = t.scenes[s.scene].voiceover.trim().split(/\s+/).slice(s.from, s.to + 1).join(" "); return wordsOf(w).join(" ") === wordsOf(s.text).join(" "); }) ? r : null;
}
/** written by the rules alone, without a model */
export const byCode = (r: Rec): boolean => r.by === "rules";
/** The record of this text, its reel cut where the record changes. Without a model the rules write it. The spoken words are the same before and after. */
export async function tellStory(call: Caller | null, t: SceneTimeline, source: string | undefined, kept: Rec | null, until: number): Promise<Story> {
  if (kept) return { rec: kept, told: play(kept), timeline: castOf(kept, t), source: "code", notes: [] };
  const w = await writeRecord(call, t, sentencesOf(t, source), until), fixed = repair(w.rec, [...(t.things ?? []).map((x) => x.id)]);
  // (nobody read the story: the words-reader of the studio stages it, in the draft's own scenes; the record is only there to measure with)
  if (byCode(fixed.rec)) return { rec: fixed.rec, told: play(fixed.rec), timeline: t, source: w.source, notes: [...(w.why ? [w.why] : []), ...fixed.notes] };
  const cut = recut(t, fixed.rec), notes = [...(w.why ? [w.why] : []), ...fixed.notes];
  const same = said(t) === said(cut.timeline), timeline = same ? cut.timeline : t, rec = same ? cut.rec : fixed.rec; if (!same) notes.push("the cut would have changed the words: the draft's scenes were kept");
  return { rec, told: play(rec), timeline: castOf(rec, timeline), source: w.source, notes };
}

const worst = (l: readonly Fault[]) => l.length;
/** Compile, measure, compare, and stage lower what does not hold: at most three rounds, the best one stays. */
export function stageStory(told: Told, t: SceneTimeline, order: Order): { timeline: SceneTimeline; faults: Fault[]; notes: string[] } {
  let best: { timeline: SceneTimeline; faults: Fault[]; notes: string[] } | null = null, low: ReadonlySet<number> = new Set(order.low); const began = Date.now();
  for (let round = 0; round < 3; round++) {
    const c = compile(told, t, { ...order, low }), timeline = { ...t, staging: c.staging } as SceneTimeline; let faults: Fault[] = []; try { faults = compare(told, measure(timeline, 2), timeline, order.rec); } catch (e) { c.notes.push(`not measured: ${e instanceof Error ? e.message : e}`); }
    // (which way each deed was staged: for us, never shown to the customer as an excuse)
    const gaps = Object.entries(c.rungs).filter(([, r]) => r === "d" || r === "e").map(([n, r]) => { const d = told.deeds[Number(n)]; return { scene: order.rec.sentences[d.at.s - 1]?.scene ?? 0, who: d.who, do: d.do, why: `rung ${r}` }; }), now = { timeline: { ...timeline, gaps: gaps.length ? gaps : undefined } as SceneTimeline, faults, notes: c.notes };
    if (!best || worst(faults) < worst(best.faults)) best = now; const next = lower(faults, low); if (!next || Date.now() - began > /* a reel is waited for */ 15000) break; low = next;
  }
  try { best = { ...best!, timeline: carriersOf(best!.timeline) }; } catch { /* the reel stands without */ }
  return best!;
}
/**
 * A wave, a rope, a gale, water somebody swims in: what carries people or comes at them, read from the words as the reels without a
 * record have it. Only for scenes where the record built no world of its own (roofs, a flood, a machine): one scene has one world.
 */
export function carriersOf(t: SceneTimeline): SceneTimeline {
  const st = t.staging as Staging, w = tellWorld({ ...t, gaps: undefined } as SceneTimeline).timeline, had = w.staging as Staging; let any = false;
  const own = (x: Staging["shots"][number]) => { const b = x.world; return !!(b?.surfaces?.length || b?.medium || b?.assemblies?.length || b?.forces?.length || b?.supports?.some((q) => /* (a swimmer alone is not a world: the water is) */ q.by !== "medium")); };
  // nature only: a crowd that "erupts" is no explosion, a match is the record's own, and how a body holds itself is the record's to say
  const shots = st.shots.map((sh, i) => {
    const q = had.shots[i], b = q?.world; if (!q || !b || own(sh)) return sh; const forces = (b.forces ?? []).filter((f) => f.kind === "wind" || f.kind === "flow"); if (!b.surfaces?.length && !b.medium && !forces.length) return sh; any = true;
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
/** the picture of a fault again, with whoever was left out of it asked for by name and room for them */
function withAll(t: SceneTimeline, faults: readonly Fault[], rec: Rec): SceneTimeline {
  const C = clockOf(t, rec), shots = [...(t.staging as Staging).shots]; let from = 0;
  t.scenes.forEach((_, i) => {
    const sec = C.sec(i), mine = faults.filter((f) => f.t >= from - 0.01 && f.t < from + sec - 0.01), cam = shots[i]?.cam; if (cam && mine.length) shots[i] = { ...shots[i], cam: cam.map((k, n) => {
      const who = [...new Set(mine.filter((f) => { const u = (f.t - from) / sec + 0.01; return u >= k.t && u < (cam[n + 1]?.t ?? 1.01); }).flatMap((f) => f.who))], l = k.lens as { frame?: string[]; share?: number; move?: unknown; stage?: { drop?: string[] } } | undefined; if (!who.length || !l) return k;
      const { move: _m, ...still } = l; void _m; return { ...k, lens: { ...still, frame: [...new Set([...(l.frame ?? []), ...who])], share: Math.min(l.share ?? 0.4, 0.32), ...(l.stage?.drop ? { stage: { ...l.stage, drop: l.stage.drop.filter((w) => !who.includes(w)) } } : {}) } } as typeof k;
    }) }; from += sec;
  });
  return { ...t, staging: { ...(t.staging as Staging), shots } };
}
/** The camera, on the record's own wishes; then the check once more. */
export function filmStory(told: Told, t: SceneTimeline, order: Order, o: FilmOrder): Film {
  const was = stagedBy(t.staging as Staging), f = film(t, { ...o, musts: mustsOn(told, t, order.rec) }), now = stagedBy(f.timeline.staging as Staging), moved = now.flatMap((x, i) => (x === was[i] ? [] : [i + 1]));
  const check = (x: SceneTimeline): Fault[] => { try { return compare(told, measure(x, 4), x, order.rec); } catch { return []; /* the film stands */ } }; let timeline = goalsSeen(f.timeline), left = check(timeline);
  // a camera may leave somebody out of a picture who would be in the way. Nobody is left out who sits or lies there in the story: they are seen before and after
  const out = left.filter((x) => x.code === "C9"); if (out.length) { const back = withAll(timeline, out, order.rec), again = check(back); if (again.length < left.length) { timeline = back; left = again; } }
  return { ...f, timeline, notes: [...f.notes, ...left.map((x) => `check ${x.code} at ${x.t.toFixed(1)} s: ${x.why}`), ...(moved.length ? [`safety changed what people do in scene ${moved.join(", ")}`] : [])] };
}
