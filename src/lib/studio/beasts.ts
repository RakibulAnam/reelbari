import type { SceneTimeline, Thing } from "../../remotion/schema";
import { namesOfLiving } from "../../remotion/creature/stagewire";
import { beastRecipe, beastOfPerson, isCalled, isFabled } from "../../remotion/recipe/species";
import type { Recipe } from "../../remotion/recipe/schema";
import { machineSize } from "../../remotion/prop/machines";
import { hash32 } from "../../remotion/stage/seed";

/**
 * WHAT A LIVING THING LOOKS LIKE. An animal is drawn in the body its kind really has, never designed: the designer
 * draws everything that acts as a little man with a face. A thing that acts, a balloon that rises, a machine that
 * hums, is that thing and has no face, unless the story makes it speak, think or feel (`voice`, `feels`).
 */
/** a recipe of height 1 is a grown-up; a thing of height 1 is a little more (600 px) */
const GROWN = 0.89;
type Named = Pick<Thing, "id" | "what"> & Partial<Pick<Thing, "look" | "voice">>;
const nameOf = (t: Named, is: (w: string) => boolean): string | null => { const n = namesOfLiving(t); return n?.tries.find(is) ?? null; };
/** the last word names the kind: a cow bell is a bell, a horse cart a cart, a computer mouse a mouse nobody feeds */
const isKind = (w: string): boolean => { const l = w.replace(/\s+[a-z]{2,}ing$/i, "").trim().split(/\s+/); return !!beastRecipe(l[l.length - 1]) && !/\b(?:computer|wireless|optical|rocking|pommel|teddy|gummy)\b/i.test(w); };
/** the body of the animal this is, or null: its head word says which, everything said of it its colour, its size, what it wears */
export function beastOf(t: Named, seed = 0): Recipe | null {
  try {
    const kind = beastOfPerson(t.what ?? ""), head = kind ?? nameOf(t, isKind); if (!head || !kind && ( /* (a fish shop, a cowboy) */ isCalled(t.id.replace(/[-_]+/g, " ")) || isCalled((t.what ?? "").split(/,|\s(?:with|in|on|at)\s/)[0]))) return null;
    // (only somebody who talks and is dressed stands up on two legs, as a fable's fox in a shawl does)
    return beastRecipe(`${head}. ${t.what ?? ""}`, seed ^ hash32(t.id), kind ? { upright: true } : t.voice ? {} : { upright: false });
  } catch { return null; }
}
/** a ghost, a robot, a giant: somebody the cast designer draws */
export const isBeing = (t: Named): boolean => !!nameOf(t, isFabled) || isFabled(t.what || t.id) && !!namesOfLiving(t);
/** the drawn eyes and mouth of a thing that nobody speaks as */
const FACE = new Set(["eye", "pupil", "mouth", "nose"]);
export const faceless = (t: Thing): Thing => (t.parts.some((p) => FACE.has(p.role)) ? { ...t, parts: t.parts.filter((p) => !FACE.has(p.role)) } : t);
/** The things of a reel with its animals in their own bodies and at their own size, and no face on what has none. `lives`: who is there as somebody */
export function trueBodies(things: readonly Thing[], lives: (id: string) => boolean, faces: ReadonlySet<string>, t: Pick<SceneTimeline, "title">): Thing[] {
  const seed = hash32(t.title ?? "");
  return things.map((x) => {
    const own = x.recipe || !(lives(x.id) || x.creature || x.voice) ? null : beastOf(x, seed);
    if (own) return { ...x, recipe: own, height: Math.round(Math.max(0.12, Math.min(1.5, own.height * GROWN)) * 1000) / 1000 };
    if (x.recipe || x.creature || faces.has(x.id)) return x;
    const size = x.picture || x.prop ? undefined : machineSize(x.what || x.id); return { ...faceless(x), height: size ?? Math.min(1.3, x.height ?? 1) };
  });
}
