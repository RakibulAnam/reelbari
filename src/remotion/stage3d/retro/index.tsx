import React from "react";
import type { TemplateSceneProps } from "../../templates/types";
import { StageScene } from "../../stage/Stage";
import { addStyles } from "../../stage/styles/registry";
import { retroStyle } from "./style";

/**
 * Retro 3D's stage, loaded only when a reel is in it (../lazy.tsx): the shared stage with the retro world under it.
 *   shapes.ts  forms with few corners   paint.ts  the tiny textures   face.ts  faces painted in dots
 *   look.ts    light at the corners, fog, the small picture with its 32 steps a colour   style.tsx  message boxes
 */
addStyles({ retro3d: retroStyle });
export const RetroScene: React.FC<TemplateSceneProps> = (props) => <StageScene {...props} />;
