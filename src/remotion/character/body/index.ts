/**
 * The composed body (MASTER §6 item 22, part 1): slots, skirt legs, spring chains, age and build, skin, gaits.
 * types.ts the slots and readFigure · compose.ts seeded composition and the costume rows · proportions.ts age,
 * build, height · gait.ts walks · skin.ts the tone ramp.
 * Data for planning (how tall, how they walk, where a hand is); the pens draw everybody from their recipe (src/remotion/recipe).
 */
export * from "./types";
export * from "./skin";
export { BASE, BASE_HIP, dimsOf, solveFig, stooped, type Dims, type FigSolved } from "./proportions";
export { GAIT_SPECS, gaitFor, gaitPhase, gaitPose, stepRoom } from "./gait";
export { COSTUMES, composeFigure, figureSeed, type Costume, type CostumeId, type FigureHints, type Gender } from "./compose";
