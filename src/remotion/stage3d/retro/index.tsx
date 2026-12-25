import React from "react";
import type { TemplateSceneProps } from "../../templates/types";
import { StageScene } from "../../stage/Stage";
import { addStyles } from "../../stage/styles/registry";
import { retroStyle } from "./style";

/**
 * Retro 3D's stage, loaded only when a reel is in it (../lazy.tsx): the shared stage with the retro world under it.
 *   shapes.ts  forms with few corners   paint.ts  the tiny textures   face.ts  faces of animals and spirits; paintedface.ts  faces of people
 *   look.ts    light at the corners, long shadows, haze, water, the small picture with its 32 steps a colour   style.tsx  message boxes
 *   set.ts     places   devices.ts  what the camera and a found thing do   over.tsx  place names, lock marks, the door
 */
addStyles({ retro3d: retroStyle });
export const RetroScene: React.FC<TemplateSceneProps> = (props) => <StageScene {...props} />;
