/** Seven ways of acting: the tables. manner/ways.ts turns them into a performance, stage/perform.ts lays it over the poses. */
import type { TemplateId } from "../../schema";
import { manner as clay, signs as claySigns } from "./clay";
import { manner as halftoneComic, signs as halftoneComicSigns } from "./halftoneComic";
import { manner as lightShadow, signs as lightShadowSigns } from "./lightShadow";
import { manner as nakshiKantha, signs as nakshiKanthaSigns } from "./nakshiKantha";
import { manner as notebookDoodle, signs as notebookDoodleSigns } from "./notebookDoodle";
import { manner as retro3d, signs as retro3dSigns } from "./retro3d";
import { manner as rubberHose, signs as rubberHoseSigns } from "./rubberHose";
import type { Manner, Signs } from "./types";

export type * from "./types";
export const MANNERS: Record<TemplateId, Manner> = { clay, lightShadow, nakshiKantha, rubberHose, halftoneComic, retro3d, notebookDoodle, toon: rubberHose /* (never played on this stage) */ };
export const SIGNS: Record<TemplateId, Signs> = { clay: claySigns, lightShadow: lightShadowSigns, nakshiKantha: nakshiKanthaSigns, rubberHose: rubberHoseSigns, halftoneComic: halftoneComicSigns, retro3d: retro3dSigns, notebookDoodle: notebookDoodleSigns, toon: rubberHoseSigns };
/** the manner of a style; a small stage inside a 3D reel (a panel, a screen: feed/inner.tsx draws it flat, as "plain") is acted like the clay it stands for */
const known = (id: string | undefined): TemplateId => (id !== undefined && Object.hasOwn(MANNERS, id) ? (id as TemplateId) : "clay");
export const mannerOf = (id: string | undefined): Manner => MANNERS[known(id)];
export const signsOf = (id: string | undefined): Signs => SIGNS[known(id)];
