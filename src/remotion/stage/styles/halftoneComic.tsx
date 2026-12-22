import type { ArtStyle } from "./common";
import { flat } from "./flat";

/**
 * Halftone Comic. TEMPORARY STAND-IN: the id, the data and the wiring are real, the drawing is still Flat Cartoon's. Replace every
 * field of ArtStyle (common.tsx) here: Actor (people), Shell (the world), paint and defs (set pieces, props, creatures),
 * night, thing, Bubble, caption. Bigger parts go in a folder of the same name beside this file. Props and creatures use
 * `paint` once looks/halftoneComic.ts says ownPaint: true.
 */
export const halftoneComic: ArtStyle = { ...flat };
