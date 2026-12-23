import "../stage/styles/all"; // a sheet may draw in any art style
// Entry point for the A5 text and paint contact sheet only (scripts/sheet-text-paint.ts bundles this, not the app's
// src/remotion/index.ts).
import { registerRoot } from "remotion";
import { TextPaintSheetRoot } from "./sheet";

registerRoot(TextPaintSheetRoot);
