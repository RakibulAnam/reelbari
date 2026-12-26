import type { SceneTimeline } from "./schema";
import type { FeedShot } from "./feed/FeedShot";
import type { FpShot } from "./fp/FpShot";
import type { VisualLayer } from "./visual/VisualLayer";
import { matchProp } from "./prop";
import { namesPack, setCreatures, setLater, setOverlays, setPacks, setPlain, setScreens } from "./late";
import { setGames, setGames3 } from "./sports/late";
import { asksMore } from "./place/things";
import { ownStaging } from "./stage/direct";

/**
 * Drawing code that few reels need, each part a download of its own: the hands of a first-person shot, and the pictures within
 * the picture (feeds, shows, CCTV, comic pages, split screens). MainVideo waits for the reel's own parts together with its art
 * style, before the first frame, so nothing is ever missing in the middle of a reel; every other reel never downloads them.
 */
export type Parts = { visual?: typeof VisualLayer; fp?: typeof FpShot; feed?: typeof FeedShot; /** games and crowds in metres, and their forms for the 3D styles */ game?: true; game3?: true; /** close-ups of screens, points of view, camera bodies */ screen?: true; /** places and things of an era or a region */ packs?: true; /** the animals of the creature kit */ /** ropes, and things after what was done to them */ later?: true; creature?: true; /** labels, maps, charts, stamps over a picture */ overlay?: true; /** landmarks, wrecks, caverns, a fair: more things of a place (place/marks.ts) */ marks?: true; /** a staging for a timeline nobody directed */ plain?: true };
export const PARTS: Parts = {};
const LOAD: { [K in keyof Parts]-?: () => Promise<unknown> } = {
  visual: () => import("./visual/VisualLayer").then((m) => { PARTS.visual = m.VisualLayer; }),
  fp: () => import("./fp/FpShot").then((m) => { PARTS.fp = m.FpShot; }),
  feed: () => import("./feed/FeedShot").then((m) => { PARTS.feed = m.FeedShot; }),
  game: () => import("./sports/inmetres").then((m) => { setGames(m); PARTS.game = true; }),
  game3: () => import("./sports/scene3").then((m) => { setGames3(m); PARTS.game3 = true; }),
  screen: () => import("./screen/all").then((m) => { setScreens(m); PARTS.screen = true; }),
  packs: () => import("./packs/all").then((m) => { setPacks(m); PARTS.packs = true; }),
  creature: () => import("./creature").then((m) => { setCreatures(m); PARTS.creature = true; }),
  overlay: () => import("./overlay/all").then((m) => { setOverlays(m); PARTS.overlay = true; }),
  marks: () => import("./place/marks").then(() => { PARTS.marks = true; }),
  later: () => import("./stage/later").then((m) => { setLater(m); PARTS.later = true; }),
  plain: () => import("./stage/plainstaging").then((m) => { setPlain(m); PARTS.plain = true; }),
};
const GAME = /"arena":\{|"formations":\[\{/;
/** the shot fields that ask for a part (feed/contract.ts FEED_SHOT_KEYS; check:phone compares them), also inside a replay or a branch */
export const ASKS: Record<Exclude<keyof Parts, "visual" | "packs" | "plain" | "marks">, RegExp> = { fp: /"fp":\{/, feed: /"(?:feeds?|screens|show|cctv|grid|comic|panels)":[{[]/, game: GAME, game3: GAME, screen: /"(?:screenKit|rig|pov|mount)":[{"]/, creature: /"(?:swarms|herds)":\[\{/, overlay: /"overlays?":[[{]/, later: /"(?:after|line)":"/ };
/** a place the plain book of places does not know, one bent to a region, or a thing the catalogue has no word for (packs/stage.ts, stage/propwire.ts) */
const ofPack = (t: SceneTimeline) => (t.things ?? []).some((x) => x.prop && matchProp(x.prop.words).how === "none")
  || ((t.staging as { sets?: unknown[] } | undefined)?.sets ?? []).some((x) => namesPack(x));
/** which parts a reel needs; asked too much costs a download, asked too little a picture */
export function partsOf(t: SceneTimeline): (keyof Parts)[] {
  // (a chart, a number, a timeline: written on the scene, not on the shot)
  const board: (keyof Parts)[] = [...(t.scenes.some((q) => q.visual) ? ["visual" as const] : []), ...(t.scenes.some((q) => q.screen) ? ["screen" as const] : []), ...(ofPack(t) ? ["packs" as const] : []), ...((t.things ?? []).some((x) => x.creature) ? ["creature" as const] : []), ...(ownStaging(t) ? [] : ["plain" as const])];
  if (!t.staging) return board;
  // (`own` and `told` are the director's notes: a comic style's own panels are no split screen)
  const s = JSON.stringify(t.staging, (k, v: unknown) => (k === "own" || k === "told" ? undefined : v)); return [...board, ...(asksMore(s) ? ["marks" as const] : []), ...(Object.keys(ASKS) as (keyof typeof ASKS)[]).filter((k) => !board.includes(k) && ASKS[k].test(s) && (k !== "game3" || /^(?:clay|retro3d)$/.test(t.template)))];
}
export const loadParts = (ids: readonly (keyof Parts)[]): Promise<unknown> => Promise.all(ids.map((k) => (PARTS[k] ? null : LOAD[k]())));
