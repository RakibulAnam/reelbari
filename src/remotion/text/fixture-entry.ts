// Entry point for the shaping fixture only (scripts/check-text.ts bundles this, not the app's src/remotion/index.ts).
import { registerRoot } from "remotion";
import { TextFixtureRoot } from "./fixture";

registerRoot(TextFixtureRoot);
