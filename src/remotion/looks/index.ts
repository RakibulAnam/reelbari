import type { TemplateId } from "../schema";
import { clay } from "./clay";
import { halftoneComic } from "./halftoneComic";
import { lightShadow } from "./lightShadow";
import { nakshiKantha } from "./nakshiKantha";
import { notebookDoodle } from "./notebookDoodle";
import { plain } from "./plain";
import { TEMPLATE_ALIASES } from "./retired";
import { retro3d } from "./retro3d";
import { rubberHose } from "./rubberHose";
import { toon } from "./toon";
import type { DrawLook, DrawStyle, HandKey, StyleLook } from "./types";

export type * from "./types";
export { READY } from "./ready";
export { TEMPLATE_ALIASES } from "./retired";

/** Every art style that can be rendered. */
export const LOOKS: Record<TemplateId, StyleLook> = { clay, lightShadow, nakshiKantha, rubberHose, halftoneComic, retro3d, notebookDoodle, toon };
export const mapLooks = <T>(f: (look: StyleLook) => T): Record<TemplateId, T> => Object.fromEntries(Object.values(LOOKS).map((l) => [l.id, f(l)])) as Record<TemplateId, T>;

const SHORT: Record<string, DrawStyle> = { flat: "plain", cartoon: "plain", plain: "plain", doodle: "notebookDoodle", notebook: "notebookDoodle" };
for (const [id, now] of Object.entries(TEMPLATE_ALIASES)) SHORT[id.toLowerCase()] = now;
for (const id of Object.keys(LOOKS)) SHORT[id.toLowerCase()] = id as TemplateId;
/** a style id from any way it is written (an id in any case, a retired one, a stage key); null when it names no style */
export const styleIdOf = (raw: unknown): DrawStyle | null => (typeof raw === "string" && Object.hasOwn(SHORT, raw.trim().toLowerCase()) ? SHORT[raw.trim().toLowerCase()] : null);
/** the look of a style; the neutral pen's for anything unknown */
export const styleLook = (raw: unknown): DrawLook => { const id = styleIdOf(raw) ?? "plain"; return id === "plain" ? plain : LOOKS[id]; };
/** which of the shared kit's hands draws for this style */
export const handOf = (raw: unknown): HandKey => styleLook(raw).hand;
export const isThreeD = (raw: unknown): boolean => styleLook(raw).threeD;
