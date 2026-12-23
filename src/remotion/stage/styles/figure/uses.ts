/**
 * The styles that draw everybody from their recipe with figure.tsx. For these the stage hands `ActorDraw.now` to the
 * style's Actor for people and creatures, and measures heads and hands on the body that is really drawn.
 */
export const RECIPE_STYLES: ReadonlySet<string> = new Set(["nakshiKantha", "notebookDoodle", "clay", "halftoneComic", "rubberHose", "lightShadow", "retro3d"]);
export const paintsRecipes = (template: unknown): boolean => RECIPE_STYLES.has(String(template));
