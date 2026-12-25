import { setPacks } from "../../remotion/late";
import * as Packs from "../../remotion/packs/all";
import * as Recipes from "../../remotion/recipe";
import * as Games from "../../remotion/sports/inmetres";
import { setGames } from "../../remotion/sports/late";
import * as Lens from "../../remotion/stage/lens";
import { setLens, setRecipes } from "../../remotion/stage/styles/figure/late";

/**
 * The bodies, the camera and the packs, for the server: a page gets them with the reel's style and a script from the source folder, but a
 * server that is built has neither. Whoever plans a camera there (shots/index.ts) has them from here.
 */
setRecipes(Recipes);
setLens(Lens);
setPacks(Packs);
setGames(Games);
