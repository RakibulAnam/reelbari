import type { Scene, SceneTimeline } from "../schema";

export type TemplateSceneProps = {
  scene: Scene;
  index: number;
  timeline: SceneTimeline;
  durationInFrames: number;
  /** Global frame this scene starts at, and the video's total length (for templates that run as one take). */
  from: number;
  totalFrames: number;
};
