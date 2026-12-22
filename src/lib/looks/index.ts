import type { TemplateId } from "../../remotion/schema";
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
import type { StyleWriting } from "./types";

export type { StyleWriting } from "./types";

/** What the writers and directors are told about each art style, one file per style. */
export const WRITING: Record<TemplateId, StyleWriting> = { toonWorld, stickman, flatCartoon, notebookDoodle, clay, lightShadow, nakshiKantha, rubberHose, halftoneComic, retro3d };
export const mapWriting = <T>(f: (w: StyleWriting) => T): Record<TemplateId, T> => Object.fromEntries(Object.entries(WRITING).map(([id, x]) => [id, f(x)])) as Record<TemplateId, T>;
