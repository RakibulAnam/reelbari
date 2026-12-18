/**
 * The place system (MASTER item 15, §2.1; docs/kit-research/02-places.md §6–7): places composed per script from a
 * layer stack, seeded recipes, ~180 parameterised art parts and modifiers, drawn in every 2D art style.
 *   placeFor(recipe | words | spec, options) → PlacePlan        (plan.ts, pure)
 *   <PlaceLayer plan frame part style pan hour ... />            (PlaceLayer.tsx)
 *   readPlaceSpec / placeSpecOf / placePlanForSet                (contract.ts: the staging field `recipe` on a set)
 */
export * from "./types";
export { placeFor, matchRecipe, modsFromText, readMods, recipeMenu, hourOf, yearOfEra, lightOf, type PlaceOpts } from "./plan";
export { RECIPES, RECIPE_IDS, recipeOf, type Recipe, type Slot } from "./recipes";
export { PARTS, PART_LIST, partOf, CLASS_NAMES, PART_CLASSES, type PartDef, type PartClass, type Ctx } from "./parts";
export { PlaceLayer, PlaceShell, type PlaceLayerProps } from "./PlaceLayer";
export { readPlaceSpec, placeSpecOf, placePlanForSet, type PlaceSpec } from "./contract";
export { placeLight, dayAt, weatherLook, seen, mix, shade } from "./light";
