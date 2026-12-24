import type { SceneTimeline } from "./schema";
import type { FeedShot } from "./feed/FeedShot";
import type { FpShot } from "./fp/FpShot";
import type { VisualLayer } from "./visual/VisualLayer";
import { setGames, setGames3 } from "./sports/late";

/**
 * Drawing code that few reels need, each part a download of its own: the hands of a first-person shot, and the pictures within
 * the picture (feeds, shows, CCTV, comic pages, split screens). MainVideo waits for the reel's own parts together with its art
 * style, before the first frame, so nothing is ever missing in the middle of a reel; every other reel never downloads them.
 */
export type Parts = { visual?: typeof VisualLayer; fp?: typeof FpShot; feed?: typeof FeedShot; /** games and crowds in metres, and their forms for the 3D styles */ game?: true; game3?: true };
export const PARTS: Parts = {};
const LOAD: { [K in keyof Parts]-?: () => Promise<unknown> } = {
  visual: () => import("./visual/VisualLayer").then((m) => { PARTS.visual = m.VisualLayer; }),
  fp: () => import("./fp/FpShot").then((m) => { PARTS.fp = m.FpShot; }),
  feed: () => import("./feed/FeedShot").then((m) => { PARTS.feed = m.FeedShot; }),
  game: () => import("./sports/inmetres").then((m) => { setGames(m); PARTS.game = true; }),
  game3: () => import("./sports/scene3").then((m) => { setGames3(m); PARTS.game3 = true; }),
};
const GAME = /"arena":\{|"formations":\[\{/;
/** the shot fields that ask for a part (feed/contract.ts FEED_SHOT_KEYS; check:phone compares them), also inside a replay or a branch */
export const ASKS: Record<Exclude<keyof Parts, "visual">, RegExp> = { fp: /"fp":\{/, feed: /"(?:feeds?|screens|show|cctv|grid|comic|panels)":[{[]/, game: GAME, game3: GAME };
/** which parts a reel needs; asked too much costs a download, asked too little a picture */
export function partsOf(t: SceneTimeline): (keyof Parts)[] {
  // (a chart, a number, a timeline: written on the scene, not on the shot)
  const board: (keyof Parts)[] = t.scenes.some((q) => q.visual) ? ["visual"] : [];
  if (!t.staging) return board;
  // (`own` and `told` are the director's notes: a comic style's own panels are no split screen)
  const s = JSON.stringify(t.staging, (k, v: unknown) => (k === "own" || k === "told" ? undefined : v)); return [...board, ...(Object.keys(ASKS) as (keyof typeof ASKS)[]).filter((k) => ASKS[k].test(s) && (k !== "game3" || /^(?:clay|retro3d)$/.test(t.template)))];
}
export const loadParts = (ids: readonly (keyof Parts)[]): Promise<unknown> => Promise.all(ids.map((k) => (PARTS[k] ? null : LOAD[k]())));
