// Entry point for the sound fixture only (scripts/check-sound.ts --remotion bundles this, not the app's src/remotion/index.ts).
import { registerRoot } from "remotion";
import { SoundFixtureRoot } from "./fixture";

registerRoot(SoundFixtureRoot);
