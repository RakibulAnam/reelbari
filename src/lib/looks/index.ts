import type { TemplateId } from "../../remotion/schema";
import { clay } from "./clay";
import { halftoneComic } from "./halftoneComic";
import { lightShadow } from "./lightShadow";
import { nakshiKantha } from "./nakshiKantha";
import { notebookDoodle } from "./notebookDoodle";
import { retro3d } from "./retro3d";
import { rubberHose } from "./rubberHose";
import { toon } from "./toon";
import type { StyleWriting } from "./types";

export type { StyleWriting } from "./types";

/** What the writers and directors are told about each art style, one file per style. */
export const WRITING: Record<TemplateId, StyleWriting> = { clay, lightShadow, nakshiKantha, rubberHose, halftoneComic, retro3d, notebookDoodle, toon };
export const mapWriting = <T>(f: (w: StyleWriting) => T): Record<TemplateId, T> => Object.fromEntries(Object.entries(WRITING).map(([id, x]) => [id, f(x)])) as Record<TemplateId, T>;
