/** Seven ways of acting: the tables. manner/ways.ts turns them into a performance, stage/perform.ts lays it over the poses of a new reel. */
import type { TemplateId } from "../../schema";
import { manner as clay, signs as claySigns } from "./clay";
import { manner as halftoneComic, signs as halftoneComicSigns } from "./halftoneComic";
import { manner as lightShadow, signs as lightShadowSigns } from "./lightShadow";
import { manner as nakshiKantha, signs as nakshiKanthaSigns } from "./nakshiKantha";
import { manner as notebookDoodle, signs as notebookDoodleSigns } from "./notebookDoodle";
import { manner as retro3d, signs as retro3dSigns } from "./retro3d";
import { manner as rubberHose, signs as rubberHoseSigns } from "./rubberHose";
import type { ActKind, Beat5, Manner, Signs } from "./types";

export type * from "./types";
export const MANNERS: Record<TemplateId, Manner> = { clay, lightShadow, nakshiKantha, rubberHose, halftoneComic, retro3d, notebookDoodle };
export const SIGNS: Record<TemplateId, Signs> = { clay: claySigns, lightShadow: lightShadowSigns, nakshiKantha: nakshiKanthaSigns, rubberHose: rubberHoseSigns, halftoneComic: halftoneComicSigns, retro3d: retro3dSigns, notebookDoodle: notebookDoodleSigns };
const beat: Beat5 = { wind: 4, go: 14, over: 0.09, hold: 38, settle: 10 };
const KINDS: ActKind[] = ["gesture", "look", "walk", "run", "jump", "give", "take", "hit", "fall", "sit", "shock", "laugh", "cry"];
/** what perform.ts does for everybody today (one stroke for all acts): for a style nobody knows */
export const TODAY: Manner = {
  acts: Object.fromEntries(KINDS.map((k) => [k, beat])) as Record<ActKind, Beat5>, size: 1, rate: { talk: 1, walk: 1, action: 1, tender: 2 }, ease: "soft",
  talk: { signs: 1, on: "word", with: "arm" }, idle: "weight", listener: "turnsHead", walk: { bob: 0.02, step: 0.4, lean: 2, arms: 1 },
};
export function mannerOf(id: string | undefined): Manner { return id !== undefined && Object.hasOwn(MANNERS, id) ? MANNERS[id as TemplateId] : TODAY; }
