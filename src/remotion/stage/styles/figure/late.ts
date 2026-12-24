import type * as Recipes from "../../../recipe";
import type * as Lens from "../../lens";
import { BASE, FLOOR } from "../../catalog";
import type { ActorNow } from "../../play";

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
/**
 * Seen through a real camera (stage/lensframe.ts): how a body is turned to the lens and how far the lens looks down on it. `from` is
 * the same actor on the stage, `k` picture px to one stage px there: steps are counted and seats measured on the stage, or the feet
 * would slide as the camera goes along. Nobody in an old reel has this.
 */
export type SeenAs = { yaw: number; pitch: number; from: ActorNow; k: number; /** where the lens has their spot, in room units: to its right, up, before it; and how many of those one stage px is there */ lens?: readonly [number, number, number]; unit?: number; /** degrees their head turns from the way they stand, to whoever they look at in the room */ gaze?: number; /** `k` as the set-up began: the drawing keeps that size while the camera moves */ k0?: number };
export type SeenActor = ActorNow & { seen?: SeenAs };
const views = new WeakMap<object, Recipes.View>();
/** A low camera would lose the eyes under the fringe and a high one under the brow: the head comes this share of the way to meet it */
const MEETS = 0.55;
export const actingOf: typeof Recipes.actingOf = (a, b, s) => {
  const q = (a as SeenActor).seen; if (!q) return now().actingOf(a, b, s);
  const u = now().unitPx(a, b), low = a.pose.hip < 100 && !a.ride ? Math.min(Math.max(0, FLOOR + BASE + 24 - q.from.y) * q.k, 0.26 * u) : 0;
  const act = now().actingOf(a, b, { ...s, floorPx: low > 30 * q.k ? low : undefined }), walk = act.walk ? now().actingOf({ ...q.from, pose: a.pose }, b, s).walk : undefined;
  const f = q.lens && q.unit ? 1 / (now().unitPx(q.from, b) * q.unit) : 0, view: Recipes.View = { yaw: q.yaw, pitch: q.pitch, real: true, ...(f && q.lens && q.lens[2] * f > 0.8 ? { lens: [q.lens[0] * f * a.face, q.lens[1] * f, q.lens[2] * f] as const } : {}) };
  // the eyes go to whoever they look at, where that one really stands; a head already turned by the acting is left to it
  const own = Math.min(1, Math.abs((a as { life?: { turn?: number } }).life?.turn ?? 0) / 24), yaw = (q.gaze ?? 0) * (1 - own), nod = b.form === "upright" && act.post !== "lie" && Math.abs(q.pitch) > 2 ? Math.max(-24, Math.min(20, q.pitch * MEETS)) * Math.max(0, Math.cos(((q.yaw + yaw) * Math.PI) / 180)) : 0;
  const w = (yaw * Math.PI) / 180, h = b.H * 0.88, lookAt: Recipes.P3 | undefined = Math.abs(yaw) > 2 || nod ? [Math.sin(w) * 40, h + Math.tan((nod * Math.PI) / 180) * 40, Math.cos(w) * 40] : undefined;
  return { ...act, ...(walk ? { walk } : {}), ...(lookAt && !act.lookAt ? { lookAt } : {}), seen: view } as typeof act;
};
export const bodyOf: typeof Recipes.bodyOf = (...a) => now().bodyOf(...a);
export const faceMarks: typeof Recipes.faceMarks = (...a) => now().faceMarks(...a);
/** a point of the picture on the body; through a lens the plain answer is brought to the very spot in a few steps */
export const fromPicture: typeof Recipes.fromPicture = (x, y, v, depth) => {
  const p = now().fromPicture(x, y, v, depth); if (!v.real || (!v.lens && Math.abs(v.pitch ?? 0) < 1)) return p;
  const w = (v.yaw * Math.PI) / 180, up = Math.max(0.35, Math.cos(((v.pitch ?? 0) * Math.PI) / 180)); let q = p; for (let i = 0; i < 4; i++) { const o = now().project(q, v), dx = x - o.x, dy = y + o.y; q = [q[0] + dx * Math.cos(w), q[1] + dy / up, q[2] + dx * Math.sin(w)]; } return q;
};
export const groupsOf: typeof Recipes.groupsOf = (...a) => now().groupsOf(...a);
export const project: typeof Recipes.project = (...a) => now().project(...a);
export const readRecipe: typeof Recipes.readRecipe = (...a) => now().readRecipe(...a);
export const recipeOf: typeof Recipes.recipeOf = (...a) => now().recipeOf(...a);
export const recipesOf: typeof Recipes.recipesOf = (...a) => now().recipesOf(...a);
export const solve: typeof Recipes.solve = (b, act, t) => { const f = now().solve(b, act, t), v = (act as { seen?: Recipes.View } | undefined)?.seen; if (v) views.set(f, v); return f; };
export const rideYaw = (): number => now().RIDE_YAW;
export const stepped: typeof Recipes.stepped = (...a) => now().stepped(...a);
export const unitPx: typeof Recipes.unitPx = (...a) => now().unitPx(...a);
/** (`real` tells figure.tsx that the head is seen as it is, not turned back to us) */
export const viewOf: typeof Recipes.viewOf = (f, asked) => { const v = asked === undefined ? views.get(f) : undefined; return v ? now().stepped({ ...v, real: true, yaw: v.yaw * (1 - (f.front ?? 0)) }) : now().viewOf(f, asked); };

// ───── the camera of the new reels, the world and its matter: they arrive with the style too ─────
let lens: typeof Lens | undefined;
export const lensHere = () => !!lens;
export const setLens = (m: typeof Lens) => { lens = m; };
/** everything only a planned camera needs: the solver, the picture through it, the world block and its plain matter (stage/lens.ts) */
export function lensKit(): typeof Lens {
  if (!lens && typeof window === "undefined") {
    const node = (process as unknown as { getBuiltinModule(n: string): { createRequire(f: string): (p: string) => typeof Lens } }).getBuiltinModule("node:module");
    lens = node.createRequire(`${process.cwd()}/package.json`)("./src/remotion/stage/lens.ts");
  }
  if (!lens) throw new Error("the camera is not loaded: await loadStyle first");
  return lens;
}
