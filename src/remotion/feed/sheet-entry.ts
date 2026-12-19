// Entry point for the feed layer's contact sheet and demo reel only (scripts/check-feeds.ts bundles this, not the
// app's src/remotion/index.ts).
import { registerRoot } from "remotion";
import { FeedSheetRoot } from "./sheet";

registerRoot(FeedSheetRoot);
