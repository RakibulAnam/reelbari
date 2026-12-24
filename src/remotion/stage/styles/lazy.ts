import type { ArtStyle } from "./common";
import { lensHere, recipesHere, setLens, setRecipes } from "./figure/late";
import { addStyles, styleLoaded } from "./registry";

/** One download per 2D style, made only for a reel in that style. A new style is added here, in ./index and in ./registry. */
const LOAD: Record<string, () => Promise<ArtStyle>> = {
  notebookDoodle: () => import("./doodle").then((m) => m.doodle),
  lightShadow: () => import("./lightShadow").then((m) => m.lightShadow),
  nakshiKantha: () => import("./nakshiKantha").then((m) => m.nakshiKantha),
  rubberHose: () => import("./rubberHose").then((m) => m.rubberHose),
  halftoneComic: () => import("./halftoneComic").then((m) => m.halftoneComic),
};
/** Makes sure a reel's 2D style can draw. Everybody comes from a recipe, in a 3D style and in the neutral pen too: the recipe core with it, and the camera, the world and its matter. Nothing to do for what is already here. */
export async function loadStyle(id: string): Promise<void> {
  // (all at once: one after the other made a slow line wait three times)
  await Promise.all([
    recipesHere() ? null : import("../../recipe").then(setRecipes),
    lensHere() ? null : import("../lens").then(setLens),
    styleLoaded(id) || !LOAD[id] ? null : LOAD[id]().then((s) => addStyles({ [id]: s })),
  ]);
}
