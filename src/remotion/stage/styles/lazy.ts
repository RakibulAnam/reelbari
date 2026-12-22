import type { ArtStyle } from "./common";
import { addStyles, styleLoaded } from "./registry";

/** One download per 2D style, made only for a reel in that style. A new style is added here, in ./index and in ./registry. */
const LOAD: Record<string, () => Promise<ArtStyle>> = {
  notebookDoodle: () => import("./doodle").then((m) => m.doodle),
  stickman: () => import("./stick").then((m) => m.stick),
  lightShadow: () => import("./lightShadow").then((m) => m.lightShadow),
  nakshiKantha: () => import("./nakshiKantha").then((m) => m.nakshiKantha),
  rubberHose: () => import("./rubberHose").then((m) => m.rubberHose),
  halftoneComic: () => import("./halftoneComic").then((m) => m.halftoneComic),
};
/** Makes sure a reel's 2D style can draw. Nothing to do for flat, for the 3D styles, and for one that is already here. */
export async function loadStyle(id: string): Promise<void> {
  if (!styleLoaded(id) && LOAD[id]) addStyles({ [id]: await LOAD[id]() });
}
