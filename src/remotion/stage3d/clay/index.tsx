import React from "react";
import type { TemplateSceneProps } from "../../templates/types";
import { Stage3DScene } from "../Stage3D";

/**
 * Clay's own stage. TEMPORARY STAND-IN: the id, the data and the lazy loading are real, the picture is still Toon World's.
 * Everything clay goes in this folder; this component is handed one scene and draws all of it (world, people, speech
 * boxes, captions). It is loaded only when a reel is in clay (../lazy.tsx).
 */
export const ClayScene: React.FC<TemplateSceneProps> = (props) => <Stage3DScene {...props} />;
