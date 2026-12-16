import type { ArtStyle } from "./common";
import { doodle } from "./doodle";
import { flat } from "./flat";
import { stick } from "./stick";

export type { ArtStyle } from "./common";
/** The art style of each stage style: who draws it. */
export const ART_STYLES: Record<string, ArtStyle> = { flatCartoon: flat, notebookDoodle: doodle, stickman: stick };
export const artStyle = (id: string): ArtStyle => ART_STYLES[id] ?? flat;
