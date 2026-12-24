import type * as Games from "./inmetres";
import type * as Games3 from "./scene3";

/**
 * Where the stage finds the games and crowds (inmetres.ts) once MainVideo has loaded them (parts.ts): nothing of them is in the first
 * download. In Node (checks, the planner) nobody waits for a page, so they are simply required, as the camera is (figure/late.ts).
 */
let games: typeof Games | undefined, round: typeof Games3 | undefined;
export const setGames = (m: typeof Games) => { games = m; };
export const setGames3 = (m: typeof Games3) => { round = m; };
export const need = <T,>(file: string): T => { const node = (process as unknown as { getBuiltinModule(n: string): { createRequire(f: string): (p: string) => T } }).getBuiltinModule("node:module"); return node.createRequire(`${process.cwd()}/package.json`)(file); };
/** null: this block has no game and no crowd, or they are not here (a page that did not ask for them) */
export function gamesOf(w: { arena?: unknown; formations?: readonly unknown[] } | undefined): typeof Games | null {
  if (!w || (!w.arena && !w.formations?.length)) return null; if (!games && typeof window === "undefined") games = need("./src/remotion/sports/inmetres.ts"); return games ?? null;
}
export function games3(): typeof Games3 | null { if (!round && typeof window === "undefined") round = need("./src/remotion/sports/scene3.ts"); return round ?? null; }
