import * as Creatures from "../../remotion/creature";
import { setCreatures, setLater, setOverlays, setPacks, setPlain } from "../../remotion/late";
import * as Overlays from "../../remotion/overlay/all";
import * as Packs from "../../remotion/packs/all";
import * as Recipes from "../../remotion/recipe";
import * as Games from "../../remotion/sports/inmetres";
import { setGames } from "../../remotion/sports/late";
import * as Lens from "../../remotion/stage/lens";
import * as Plain from "../../remotion/stage/plainstaging";
import * as Later from "../../remotion/stage/later";
import { setLens, setRecipes } from "../../remotion/stage/styles/figure/late";

/**
 * The bodies, the camera, the packs and the other late parts, for the server: a page gets them with the reel's style and a script from the source folder, but a
 * server that is built has neither. Whoever plans a camera there (shots/index.ts) has them from here.
 */
setRecipes(Recipes);
setLens(Lens);
setPacks(Packs);
setCreatures(Creatures);
setOverlays(Overlays);
setPlain(Plain);
setLater(Later);
setGames(Games);
