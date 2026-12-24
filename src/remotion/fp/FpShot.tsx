import React from "react";
import { AbsoluteFill } from "remotion";
import { OneWordCaption } from "../components/Overlays";
import type { Scene } from "../schema";
import { FPLayer } from "./FPLayer";
import type { FpPlan } from "./plan";
export { fpSceneOf, fpPlanOf, fpContacts } from "./reel";

/** A first-person shot drawn over the whole picture, with the scene's line captioned (reel.ts plans it). */

export const FpShot: React.FC<{ plan: FpPlan; scene: Scene; template: string; durationInFrames: number; gen?: number | null }> = ({ plan, scene, template, durationInFrames, gen }) => (
  <AbsoluteFill>
    <FPLayer plan={plan} style={template} />
    <OneWordCaption scene={scene} durationInFrames={durationInFrames} gen={gen} top="86%" />
  </AbsoluteFill>
);
