import "../stage/styles/all"; // a sheet may draw in any art style
// Entry point for the screens contact sheet only (scripts/sheet-screens.ts bundles this, not the app's
// src/remotion/index.ts).
import { registerRoot } from "remotion";
import { ScreenSheetRoot } from "./kitSheet";

registerRoot(ScreenSheetRoot);
