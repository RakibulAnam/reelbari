import type { SceneTimeline } from "../../../remotion/schema";
import type { Staging } from "../../../remotion/stage/types";
import { plainStaging } from "../../../remotion/stage/direct";
import { layoutSet, type SetPlan } from "../../../remotion/stage/catalog";
import type { Rec, Told } from "../types";
import { setsOf, type Order } from "../stage";
import { filmStory, stageStory } from "./loop";

/** What is known of a reel at any moment while it is made: the record first, then the sets and the people drawn for it */
export type Held = { told: Told; rec: Rec; t: SceneTimeline; order?: Order };

/**
 * Something broke while a reel was made. Its record still says who is where and does what, so the reel is staged from that:
 * in the sets that were ready by then, else in a plain one for every place. Null: not even that could be done.
 */
export function fromRecord(h: Held, o: { seed: number }): { timeline: SceneTimeline; notes: string[] } | null {
  const own = h.t.staging as Staging | undefined, tries: (() => { t: SceneTimeline; order: Order })[] = [];
  if (h.order && own?.sets?.length) tries.push(() => ({ t: h.t, order: h.order! }));
  tries.push(() => {
    const { sets, of } = setsOf(h.told, h.rec, h.t), heights = Object.fromEntries((h.t.things ?? []).map((x) => [x.id, x.height ?? 1]));
    const plans = sets.map((_, i): SetPlan => plainStaging({ ...h.t, scenes: h.t.scenes.filter((_s, n) => of[n] === i) }).sets[0]);
    return { t: { ...h.t, story: h.rec, staging: { ...own, sets: plans, shots: [], seed: o.seed } as unknown as Staging } as SceneTimeline, order: { rec: h.rec, sets, layouts: plans.map((p) => layoutSet(p, heights, h.t.builds ?? [])) } };
  });
  const notes: string[] = [], why = (e: unknown) => (e instanceof Error ? e.message : String(e));
  for (const make of tries) {
    try {
      const { t, order } = make(), done = stageStory(h.told, t, order); if (!(done.timeline.staging as Staging).shots.length) continue;
      try { const f = filmStory(h.told, done.timeline, order, { seed: o.seed }); return { timeline: f.timeline, notes: [...notes, ...done.notes, ...f.notes] }; }
      catch (e) { return { timeline: done.timeline, notes: [...notes, ...done.notes, `no camera: ${why(e)}`] }; }
    } catch (e) { notes.push(`not staged in these sets: ${why(e)}`); }
  }
  return null;
}
