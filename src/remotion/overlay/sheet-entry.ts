import "../stage/styles/all"; // a sheet may draw in any art style
// Entry point for the overlays contact sheet only (scripts/sheet-overlays.ts bundles this, not the app's
// src/remotion/index.ts).
import { registerRoot } from "remotion";
import { OverlaySheetRoot } from "./sheet";

registerRoot(OverlaySheetRoot);
