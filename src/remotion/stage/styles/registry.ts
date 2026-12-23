import { styleLook } from "../../looks";
import type { Projection } from "../../../lib/looks/direction/types";
import type { ArtStyle } from "./common";
import { plain } from "./plain";

/**
 * The 2D art styles that are loaded. The neutral pen is always here (it draws whatever has no style of its own); a page that plays
 * a reel loads the reel's own style before its first frame (lazy.ts), and everything that needs all of them at once
 * (scripts, checks, the server's bundle) imports ./index, which loads them all.
 */
export const ART_STYLES: Record<string, ArtStyle> = { plain };
/** the ids of the 2D styles that have to be loaded; anything else is drawn by the neutral pen */
export const TO_LOAD: ReadonlySet<string> = new Set(["notebookDoodle", "lightShadow", "nakshiKantha", "rubberHose", "halftoneComic"]);
export const addStyles = (more: Record<string, ArtStyle>) => { Object.assign(ART_STYLES, more); };
export const styleLoaded = (id: string) => !!ART_STYLES[id] || !TO_LOAD.has(id);

/**
 * A script or check that draws without a page in between gets every style at the first use, as before the split. Only in
 * Node, from the source folder; a browser build drops the branch, and no bundler follows it.
 */
function loadAllInNode() {
  if (typeof window !== "undefined") return;
  try {
    const node = (process as unknown as { getBuiltinModule(n: string): { createRequire(f: string): (p: string) => { ART_STYLES: Record<string, ArtStyle> } } }).getBuiltinModule("node:module");
    addStyles(node.createRequire(`${process.cwd()}/package.json`)("./src/remotion/stage/styles/index.ts").ART_STYLES);
  } catch { /* the error in artStyle says what to do */ }
}

export const artStyle = (id: string): ArtStyle => {
  if (!ART_STYLES[id] && TO_LOAD.has(id)) loadAllInNode();
  const s = ART_STYLES[id];
  // drawing on in the wrong style would go unseen: a script that draws has to load them
  if (!s && TO_LOAD.has(id)) throw new Error(`the art style ${id} is not loaded: import "src/remotion/stage/styles" (scripts), or await loadStyle (pages)`);
  return s ?? plain;
};
/** Which camera a template's planned set-ups are solved with: the style says it itself (ArtStyle.projection); this stands in for one that does not yet. */
const PROJECTIONS: Record<string, Projection> = { clay: "lens", retro3d: "lens", halftoneComic: "lens", lightShadow: "cards", nakshiKantha: "flat", rubberHose: "drum", notebookDoodle: "page" };
export const projectionOf = (id: string): Projection => ART_STYLES[id]?.projection ?? PROJECTIONS[id] ?? "flat";
/** the style whose paint a prop or a creature is drawn through; null: the plain painted look, as built */
export const propPen = (id: string): ArtStyle | null => (styleLook(id).ownPaint ? artStyle(id) : null);
