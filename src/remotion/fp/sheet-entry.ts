import "../stage/styles/all"; // a sheet may draw in any art style
// Entry point for the first-person hands contact sheet only (scripts/sheet-fp.ts bundles this, not the app's
// src/remotion/index.ts).
import { registerRoot } from "remotion";
import { FpSheetRoot } from "./sheet";

registerRoot(FpSheetRoot);
