/**
 * The PROP SYSTEM (MASTER §2.4, item 27; research 05 §10): props composed from parameterised base parts
 * (geom.ts), built by family (build/), varied by seed inside a family (vary.ts), shown in any of 15 states
 * (states.ts), with sockets a hand, a seat or a pour can use, ~170 P0 props in the catalogue (catalog.ts), era swaps,
 * and one pure entry point: `propFor(words | id, { seed, style, era, state })` → PropPlan, drawn by `<PropDraw>`
 * in each 2D style's own pen, or turned into a studio Thing by `planToThing`.
 */
export * from "./types";
export { PROPS, PROP_IDS, ERA_GROUPS, propDef } from "./catalog";
export { propFor, matchProp, propSocket, propMenu, yearOf, tintFromWords, normWords, type PropMatch } from "./plan";
export { readState, stateFromWords } from "./states";
export { PropDraw, type PropDrawProps } from "./draw";
export { planToThing } from "./thing";
export { BUILDERS } from "./build";
