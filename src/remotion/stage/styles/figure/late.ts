import type * as Recipes from "../../../recipe";

/**
 * The recipe core (bodies, their solver, the species) as the stage calls it. It is a big download that
 * only a page that plays a reel needs, so it arrives with the reel's style (lazy.ts) and not with every page: what the stage itself
 * uses of it goes through here. A script gets it at the first use, like the styles in registry.ts.
 */
let all: typeof Recipes | undefined;
export const recipesHere = () => !!all;
export const setRecipes = (m: typeof Recipes) => { all = m; };
function now(): typeof Recipes {
  if (!all && typeof window === "undefined") {
    const node = (process as unknown as { getBuiltinModule(n: string): { createRequire(f: string): (p: string) => typeof Recipes } }).getBuiltinModule("node:module");
    all = node.createRequire(`${process.cwd()}/package.json`)("./src/remotion/recipe/index.ts");
  }
  if (!all) throw new Error("the recipe core is not loaded: await loadStyle first");
  return all;
}
export const acting: typeof Recipes.acting = (...a) => now().acting(...a);
export const actingOf: typeof Recipes.actingOf = (...a) => now().actingOf(...a);
export const bodyOf: typeof Recipes.bodyOf = (...a) => now().bodyOf(...a);
export const faceMarks: typeof Recipes.faceMarks = (...a) => now().faceMarks(...a);
export const fromPicture: typeof Recipes.fromPicture = (...a) => now().fromPicture(...a);
export const groupsOf: typeof Recipes.groupsOf = (...a) => now().groupsOf(...a);
export const project: typeof Recipes.project = (...a) => now().project(...a);
export const readRecipe: typeof Recipes.readRecipe = (...a) => now().readRecipe(...a);
export const recipeOf: typeof Recipes.recipeOf = (...a) => now().recipeOf(...a);
export const recipesOf: typeof Recipes.recipesOf = (...a) => now().recipesOf(...a);
export const solve: typeof Recipes.solve = (...a) => now().solve(...a);
export const unitPx: typeof Recipes.unitPx = (...a) => now().unitPx(...a);
export const viewOf: typeof Recipes.viewOf = (...a) => now().viewOf(...a);
