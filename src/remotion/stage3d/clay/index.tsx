import React from "react";
import type { TemplateSceneProps } from "../../templates/types";
import { StageScene } from "../../stage/Stage";
import { addStyles } from "../../stage/styles/registry";
import { clayStyle } from "./style";

/**
 * Clay's stage, loaded only when a reel is in clay (../lazy.tsx): the shared stage with clay's world under it.
 *   shapes.ts  the pressed forms   look.ts  noise, prints, surface, lamps   style.tsx  speech and words in clay
 */
addStyles({ clay: clayStyle });
export const ClayScene: React.FC<TemplateSceneProps> = (props) => <StageScene {...props} />;
