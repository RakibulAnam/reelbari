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
export type SeenAs = { yaw: number; pitch: number; from: ActorNow; k: number };
export type SeenActor = ActorNow & { seen?: SeenAs };
const views = new WeakMap<object, { yaw: number; pitch: number }>();
export const actingOf: typeof Recipes.actingOf = (a, b, s) => {
  const q = (a as SeenActor).seen; if (!q) return now().actingOf(a, b, s);
  const u = now().unitPx(a, b), low = a.pose.hip < 100 && !a.ride ? Math.min(Math.max(0, FLOOR + BASE + 24 - q.from.y) * q.k, 0.26 * u) : 0;
  const act = now().actingOf(a, b, { ...s, floorPx: low > 30 * q.k ? low : undefined }), walk = act.walk ? now().actingOf({ ...q.from, pose: a.pose }, b, s).walk : undefined;
  return { ...act, ...(walk ? { walk } : {}), seen: { yaw: q.yaw, pitch: q.pitch } } as typeof act;
};
export const bodyOf: typeof Recipes.bodyOf = (...a) => now().bodyOf(...a);
export const faceMarks: typeof Recipes.faceMarks = (...a) => now().faceMarks(...a);
export const fromPicture: typeof Recipes.fromPicture = (...a) => now().fromPicture(...a);
/** the back of a head: the skull, then its hair and hat; what sits on the face is on the other side */
const backHead = <T extends { z: number; part: { what: string } }>(l: T[]): T[] => { const hair = (p: T) => /^(?:hair|hat|garment|headwear|scarf)$/.test(p.part.what), mean = l.reduce((s, p) => s + p.z, 0) / Math.max(1, l.length), rest = l.filter((p) => !hair(p)); return [...rest.filter((p, i) => i === 0 || (p.part.what === "ear" ? true : p.z >= mean)), ...l.filter(hair)]; };
/** Seen from the front (a planned camera again) a ponytail or a braid hangs down behind the back, not over the mouth */
const tailBack = (l: ReturnType<typeof Recipes.groupsOf>): typeof l => {
  const head = l.find((g) => g.name === "head"), trunk = l.find((g) => g.name === "torso"), skull = head?.pieces.find((p) => p.part.what === "head"); if (!head || !trunk || !skull) return l;
  const tail = head.pieces.filter((p) => p.part.shape.kind === "loft" && p.part.shape.rings[0]?.bone.startsWith("pony.") && p.z < skull.z - 0.03); if (!tail.length) return l;
  const back = l.find((g) => g.name === "back"), under = Math.min(trunk.z - 0.02, back?.z ?? Infinity) - 1e-3;
  return [...l.map((g) => (g === head ? { ...g, pieces: g.pieces.filter((p) => !tail.includes(p)) } : g)), { name: "tail", pieces: tail, z: under }].sort((a, b) => a.z - b.z);
};
/** Seen from behind (only a planned camera does that), what is worn or held on the front is hidden by the back: a tie, clasped hands. */
export const groupsOf: typeof Recipes.groupsOf = (f, v) => {
  const l = now().groupsOf(f, v); if (!v || f.body.form !== "upright") return l; if (Math.cos((v.yaw * Math.PI) / 180) > -0.12) return views.has(f) ? tailBack(l) : l;
  const trunk = l.find((g) => g.name === "torso"); if (!trunk) return l; const H = f.body.H, wide = (p: (typeof trunk.pieces)[number]) => { let a = Infinity, b = -Infinity; for (const q of p.polys) for (const [x] of q) { a = Math.min(a, x); b = Math.max(b, x); } return b - a; }, most = Math.max(...trunk.pieces.map(wide)), mid = now().project(f.bones[`s${Math.floor(f.body.spine.n / 2)}`].p, v).z;
  const seen = l.map((g) => (g === trunk ? { ...g, pieces: g.pieces.filter((p) => p.z > mid - 0.02 * H || wide(p) > most * 0.6) } : g.name === "head" ? { ...g, pieces: backHead(g.pieces) } : /^arm|^held/.test(g.name) && g.pieces.reduce((s, p) => s + p.z, 0) / Math.max(1, g.pieces.length) < mid ? { ...g, z: trunk.z - 0.01 * H + g.z * 1e-3 } : g));
  return seen.sort((a, b) => a.z - b.z);
};
export const project: typeof Recipes.project = (...a) => now().project(...a);
export const readRecipe: typeof Recipes.readRecipe = (...a) => now().readRecipe(...a);
export const recipeOf: typeof Recipes.recipeOf = (...a) => now().recipeOf(...a);
export const recipesOf: typeof Recipes.recipesOf = (...a) => now().recipesOf(...a);
export const solve: typeof Recipes.solve = (b, act, t) => { const f = now().solve(b, act, t), v = (act as { seen?: { yaw: number; pitch: number } } | undefined)?.seen; if (v) views.set(f, v); return f; };
export const unitPx: typeof Recipes.unitPx = (...a) => now().unitPx(...a);
/** (a pitch, however small, tells figure.tsx that the head is seen as it is, not turned back to us) */
export const viewOf: typeof Recipes.viewOf = (f, asked) => { const v = asked === undefined ? views.get(f) : undefined; return v ? { yaw: v.yaw * (1 - (f.front ?? 0)), pitch: v.pitch || 0.01 } : now().viewOf(f, asked); };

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
