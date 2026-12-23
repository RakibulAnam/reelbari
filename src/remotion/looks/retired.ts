import type { TemplateId } from "../schema";

/**
 * Ids that stored projects may still carry, each with the kept style its reels open in (one step, never a chain).
 * Three of the first four styles were retired on 2026-12-23; the others before them went to one of those three.
 */
export const TEMPLATE_ALIASES: Record<string, TemplateId> = {
  flatCartoon: "clay", stickman: "lightShadow", toonWorld: "retro3d",
  "2DCartoonExplainer": "clay", bouncyToon: "clay", "2DTwoPaths": "clay", spotlightStage: "clay", streetDebate: "clay",
  "2DSketchbook": "notebookDoodle",
  "3DToonStory": "retro3d", voxelCraft: "retro3d", blockAvatar: "retro3d", clayPop: "retro3d", "3DPopInfographic": "retro3d", "3DChatStory": "retro3d", "3DTop5": "retro3d",
  "3DDataExplainer": "retro3d", "3DMapStoryteller": "retro3d", "3DTypographyHook": "retro3d", "3DTimelineHistory": "retro3d", "3DComparisonVS": "retro3d",
};
