import "../stage/styles/all"; // a sheet may draw in any art style
// Entry point for the routine contact sheet only (scripts/sheet-overlays.ts bundles this, not the app's
// src/remotion/index.ts).
import { registerRoot } from "remotion";
import { RoutineSheetRoot } from "./sheet";

registerRoot(RoutineSheetRoot);
