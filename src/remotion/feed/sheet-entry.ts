import "../stage/styles/all"; // a sheet may draw in any art style
// Entry point for the feed layer's contact sheet and demo reel only (scripts/check-feeds.ts bundles this, not the
// app's src/remotion/index.ts).
import { registerRoot } from "remotion";
import { FeedSheetRoot } from "./sheet";

registerRoot(FeedSheetRoot);
