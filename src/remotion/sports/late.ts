import type * as Games from "./inmetres";
import type * as Games3 from "./scene3";

/**
 * A crowd BEHIND somebody the story is about stands further off than its place in the block says: smaller, in the paler colours of its
 * style, and nobody of it where his head would grow out of a lead's. Said by the stage for each block (stage/words.ts), read where the crowd
 * is made (scene.tsx), so the flat styles and the ones in the round show the same people.
 */
export type Behind = { /** who of a crowd is left out at a second of the shot: `<formation>.<who>` */ out: (sec: number) => ReadonlySet<string>; /** the air between: a colour and how much of it */ air?: readonly [string, number] };
// (in Node the crowds are required, and so read a second copy of this file: both must find the same notes)
const SHARED = Symbol.for("reel.behindLeads"), shelf = globalThis as unknown as Record<symbol, WeakMap<object, Behind> | undefined>;
export const behindLeads: WeakMap<object, Behind> = (shelf[SHARED] ??= new WeakMap<object, Behind>());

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
