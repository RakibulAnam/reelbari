import "../stage/styles/all"; // a sheet may draw in any art style
// Entry point for the kinetic type, era panels and formats contact sheet only (scripts/sheet-kinetic.ts bundles
// this, not the app's src/remotion/index.ts).
import { registerRoot } from "remotion";
import { KineticSheetRoot } from "./sheet";

registerRoot(KineticSheetRoot);
