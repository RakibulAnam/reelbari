import type { TemplateId } from "../schema";

/**
 * The styles people can choose, in the order they are shown. A style that is not here still renders (scripts, stored
 * projects); it is only not on offer. Add one when a 15 s reel in it has passed the owner's eye, and take the old
 * ones out as their replacements come in. The confirmed line-up (docs/CHARACTER_SYSTEM.md, section 1):
 *   clay, lightShadow, nakshiKantha, rubberHose, halftoneComic, retro3d, notebookDoodle
 */
export const READY: readonly [TemplateId, ...TemplateId[]] = ["toonWorld", "stickman", "flatCartoon", "notebookDoodle", "clay", "halftoneComic", "lightShadow", "nakshiKantha", "rubberHose", "retro3d"];
