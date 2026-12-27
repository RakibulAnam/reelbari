import type { TemplateId } from "../../../remotion/schema";
import { profile as clay } from "./clay";
import { profile as halftoneComic } from "./halftoneComic";
import { profile as lightShadow } from "./lightShadow";
import { profile as nakshiKantha } from "./nakshiKantha";
import { profile as notebookDoodle } from "./notebookDoodle";
import { profile as retro3d } from "./retro3d";
import { profile as rubberHose } from "./rubberHose";
import type { DirectorProfile } from "./types";

export type * from "./types";
export const DIRECTORS: Record<TemplateId, DirectorProfile> = { clay, lightShadow, nakshiKantha, rubberHose, halftoneComic, retro3d, notebookDoodle, /* (never asked: the toon style has a director of its own, src/lib/toon) */ toon: rubberHose };
/** the director of a style */
export function directorOf(id: TemplateId): DirectorProfile { return DIRECTORS[id]; }
