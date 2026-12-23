// STUB: every recipe as it is; `bodies` folds it into the style
import type { Recipe } from "../schema";
import { body as clay } from "./rows/clay";
import { body as halftoneComic } from "./rows/halftoneComic";
import { body as lightShadow } from "./rows/lightShadow";
import { body as nakshiKantha } from "./rows/nakshiKantha";
import { body as notebookDoodle } from "./rows/notebookDoodle";
import { body as retro3d } from "./rows/retro3d";
import { body as rubberHose } from "./rows/rubberHose";
import type { BodyRows, BodyStyle, Who } from "./types";

export type * from "./types";
export const BODY_ROWS: Record<BodyStyle, BodyRows> = { clay, lightShadow, nakshiKantha, rubberHose, halftoneComic, retro3d, notebookDoodle };
/** The person in a style's own proportions. Pure, never throws, the same object for the same person; made at read time and never stored. */
export function bodyFor(_style: BodyStyle | undefined, r: Recipe, _who: Who, _cast?: readonly Recipe[]): Recipe { return r; }
