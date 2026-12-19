import { COSTUME_BY_ID } from "../character/look/costume";
import { ERA_FAMILY, ERA_YEARS } from "../kit/era";
import { PARTS, PART_LIST } from "../place/parts";
import { RECIPES, RECIPE_IDS } from "../place/recipes";
import { PACK_PARTS } from "./parts";
import { ALL_PACKS } from "./registry";

/**
 * Registering the packs into the existing catalogues (MASTER items 35–36), through their public tables:
 *   place system   RECIPES / RECIPE_IDS (recipeOf, matchRecipe, recipeMenu, placeKit read these)
 *                  PARTS / PART_LIST     (partOf, PlaceLayer and the planner read these)
 *   look kit       COSTUME_BY_ID         (oldFields, the 3D toon's older fields, `costume` asks read this). Pack rows
 *                  are NOT added to the COSTUMES list the general picker draws from: they are worn through packLook,
 *                  so installing packs never changes how castLook dresses anyone else.
 *   era ladder     ERA_YEARS / ERA_FAMILY gain the pack eras the ladder lacks (`joseon`, `ottoman_safavid`), so the
 *                  era filter, yearOfEra and castLook give them years instead of "now".
 *   props          nothing to register: the prop catalogue keeps its table private, so pack props are resolved by
 *                  packPropFor (props.ts) and drawn by the catalogue's own builders.
 *
 * Idempotent: a second call adds nothing. Never throws (a clash is skipped with a note). Old reels are untouched:
 * only ids that did not exist are added, and a saved staging names its recipe by id.
 *
 * NOTE for whoever wires this: call installPacks() once at start-up where places are planned (the studio's set
 * planner and the render entry), or `import "src/remotion/packs/install"` for the side effect is NOT done here on
 * purpose. scripts/check-place.ts pins the P0 count (38 recipes), so a process that runs check:place must not install.
 */
let installed: { recipes: number; parts: number; costumes: number; eras: number; notes: string[] } | undefined;

const PACK_ERAS: Record<string, { from: number; to: number }> = { joseon: { from: 1392, to: 1897 }, ottoman_safavid: { from: 1450, to: 1750 } };
const PACK_ERA_FAMILY: Record<string, string> = { ottoman_safavid: "abbasid_court" };

export function installPacks(): { recipes: number; parts: number; costumes: number; eras: number; notes: string[] } {
  if (installed) return installed;
  const notes: string[] = [];
  let parts = 0, recipes = 0, costumes = 0, eras = 0;
  try {
    for (const p of PACK_PARTS) {
      if (PARTS[p.id]) { notes.push(`part ${p.id} already exists; the pack's was skipped`); continue; }
      PARTS[p.id] = p; PART_LIST.push(p); parts++;
    }
    for (const pack of ALL_PACKS) {
      for (const r of pack.places) {
        if (RECIPES.some((x) => x.id === r.id)) { notes.push(`recipe ${r.id} already exists; the ${pack.id} pack's was skipped`); continue; }
        // the filter recipe stays last (some readers treat the tail as P0 order); packs go just before it
        const at = RECIPES.findIndex((x) => x.group === "filter");
        if (at >= 0) RECIPES.splice(at, 0, r); else RECIPES.push(r);
        RECIPE_IDS.push(r.id); recipes++;
      }
      for (const c of pack.costumes) {
        if (COSTUME_BY_ID[c.id]) { notes.push(`costume ${c.id} already exists; the ${pack.id} pack's was skipped`); continue; }
        COSTUME_BY_ID[c.id] = c; costumes++;
      }
    }
    for (const [k, v] of Object.entries(PACK_ERAS)) if (!(k in ERA_YEARS)) { ERA_YEARS[k] = v; eras++; }
    for (const [k, v] of Object.entries(PACK_ERA_FAMILY)) if (!(k in ERA_FAMILY)) ERA_FAMILY[k] = v;
  } catch (e) {
    notes.push(`install stopped early: ${(e as Error).message}`);
  }
  installed = { recipes, parts, costumes, eras, notes };
  return installed;
}

/** true once installPacks() has run in this process */
export const packsInstalled = () => !!installed;
