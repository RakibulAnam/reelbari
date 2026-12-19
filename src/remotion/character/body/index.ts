/**
 * The composed body (MASTER §6 item 22, part 1): slots, skirt legs, spring chains, age and build, skin, gaits.
 * types.ts the slots and readFigure · compose.ts seeded composition and the costume rows · proportions.ts age,
 * build, height · gait.ts walks · chain.ts spring chains · shapes.ts cloth geometry · head.tsx hair, beard and
 * headwear · draw.tsx the figure drawn through an art style's hand · skin.ts the tone ramp.
 */
export * from "./types";
export * from "./skin";
export { BASE, BASE_HIP, dimsOf, solveFig, stooped, type Dims, type FigSolved } from "./proportions";
export { GAIT_SPECS, gaitFor, gaitPhase, gaitPose, gaitSpeed, stepRoom } from "./gait";
export { CHAINS, breeze, chainAt, type ChainAnchor, type ChainCtx, type ChainSpec } from "./chain";
export { hull, skirtShape, torsoShape, ribbon, sash, soften } from "./shapes";
export { figureHead, HAIR_ROOTS, type HeadFrame, type HeadLayers } from "./head";
export { FigureBody, type BodyHand } from "./draw";
export { COSTUMES, composeFigure, figureFromCharacter, figureSeed, type Costume, type CostumeId, type FigureHints, type Gender } from "./compose";
