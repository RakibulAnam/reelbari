import { doodle } from "./doodle";
import { halftoneComic } from "./halftoneComic";
import { lightShadow } from "./lightShadow";
import { nakshiKantha } from "./nakshiKantha";
import { addStyles } from "./registry";
import { rubberHose } from "./rubberHose";
import { stick } from "./stick";

// every 2D style at once, for scripts, checks and the server's bundle; the player loads one (./lazy.ts)
addStyles({ notebookDoodle: doodle, stickman: stick, lightShadow, nakshiKantha, rubberHose, halftoneComic });

export type { ArtStyle } from "./common";
export { ART_STYLES, artStyle, propPen } from "./registry";
