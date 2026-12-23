import * as Recipes from "../../recipe";
import { setRecipes } from "./figure/late";
import "./index";

// every 2D style and the recipe core at once, for the contact sheets' own bundles: a sheet draws in any style from its
// first frame (a reel's page loads one style and the recipes itself, ./lazy.ts)
setRecipes(Recipes);
