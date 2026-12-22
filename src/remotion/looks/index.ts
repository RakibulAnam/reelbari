import type { TemplateId } from "../schema";
import { clay } from "./clay";
import { flatCartoon } from "./flatCartoon";
import { halftoneComic } from "./halftoneComic";
import { lightShadow } from "./lightShadow";
import { nakshiKantha } from "./nakshiKantha";
import { notebookDoodle } from "./notebookDoodle";
import { retro3d } from "./retro3d";
import { rubberHose } from "./rubberHose";
import { stickman } from "./stickman";
import { toonWorld } from "./toonWorld";
import type { HandKey, StyleLook } from "./types";

export type * from "./types";
export { READY } from "./ready";

/** Every art style that can be rendered. */
export const LOOKS: Record<TemplateId, StyleLook> = { toonWorld, stickman, flatCartoon, notebookDoodle, clay, lightShadow, nakshiKantha, rubberHose, halftoneComic, retro3d };
export const mapLooks = <T>(f: (look: StyleLook) => T): Record<TemplateId, T> => Object.fromEntries(Object.values(LOOKS).map((l) => [l.id, f(l)])) as Record<TemplateId, T>;

const SHORT: Record<string, TemplateId> = { flat: "flatCartoon", cartoon: "flatCartoon", stick: "stickman", doodle: "notebookDoodle", notebook: "notebookDoodle", toon: "toonWorld", "3d": "toonWorld", toon3d: "toonWorld" };
for (const id of Object.keys(LOOKS)) SHORT[id.toLowerCase()] = id as TemplateId;
/** a style id from any way it is written (an id in any case, a stage key); null when it names no style */
export const styleIdOf = (raw: unknown): TemplateId | null => (typeof raw === "string" && Object.hasOwn(SHORT, raw.trim().toLowerCase()) ? SHORT[raw.trim().toLowerCase()] : null);
/** the look of a style; Flat Cartoon's for anything unknown */
export const styleLook = (raw: unknown): StyleLook => LOOKS[styleIdOf(raw) ?? "flatCartoon"];
/** which of the shared kit's hands draws for this style */
export const handOf = (raw: unknown): HandKey => styleLook(raw).hand;
export const isThreeD = (raw: unknown): boolean => styleLook(raw).threeD;
