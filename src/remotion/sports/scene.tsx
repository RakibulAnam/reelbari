import React from "react";
import type { P3 } from "../recipe/math";
import type { Quality } from "../stage/quality";
import { castIn, gameAt, type GameNow } from "../world/arena";
import { formationAt, shares, type FormationNow } from "../world/formation";
import type { WorldBlock, WorldNow, WorldSurface } from "../world/types";
import { ballOf, formationOf, linesOf, playerOf, toolsOf, uprightsOf, type Drawn, type ViewProps } from "./view";

/**
 * The one door from the stage to games and crowds in metres (new reels). `peopleOf` is asked once a frame for where everybody is;
 * `drawGame` gives the flat styles their pictures, each with its depth; stage3d/… reads the same `Many`.
 */
export type Many = { game: GameNow | null; formations: { id: string; now: FormationNow }[] };
export type ManyMoment = { sec: number; dur: number; seed?: number; q: Pick<Quality, "crowd">; height?: (who: string) => number; at?: (id: string) => P3 | null | undefined; cast?: readonly P3[]; /** in the round a whole body is seven thousand triangles and a card four hundred: fewer of the first; "light": a look with half the budget (retro) */ solid?: boolean | "light"; ground?: WorldSurface; backdrop?: string };
/** null: this block has neither a game nor a formation */
export function manyAt(w: WorldBlock | undefined, c: ManyMoment): Many | null {
  if (!w || (!w.arena && !w.formations?.length)) return null; const game = gameAt(w, c), at = (id: string): P3 | null => (id === "ball" ? game?.ball?.at ?? null : id === "goal" || id === "stage" ? goalOf(w) : game?.players.find((p) => p.id === id || p.role === id)?.at ?? c.at?.(id) ?? null);
  // the players are among those who are drawn one by one: a full pitch leaves fewer places in the stands
  const named = game?.players.filter((p) => !p.who).length ?? 0, crowd = { real: Math.max(0, Math.round(c.q.crowd.real * (c.solid === "light" ? 0.14 : c.solid ? 0.24 : 1)) - named), cards: Math.round(c.q.crowd.cards * (c.solid === "light" ? 0.5 : 1)) }, share = shares(w.formations?.length ?? 0, crowd), cast = [...(c.cast ?? []), ...(game?.players.map((p) => p.at) ?? [])];
  return { game, formations: (w.formations ?? []).map((f, i) => ({ id: f.id, now: formationAt(f, { sec: c.sec, dur: c.dur, seed: c.seed, crowd: share[i], at, cast, ground: c.ground, backdrop: c.backdrop }) })) };
}
const goalOf = (w: WorldBlock): P3 | null => { const u = w.arena?.uprights[0]; return u ? [u.at[0], u.h, u.at[1]] : null; };
/** where the cast of a game is and how it stands: laid over the supports of the block (stage/carry.ts) */
export const playersIn = (w: WorldBlock, c: { sec: number; dur: number; height?: (who: string) => number }): WorldNow["supports"] => { const g = w.arena ? gameAt(w, c) : null; return g ? castIn(g) : {}; };

/** everything of it as flat pictures with a depth, farthest first; the drawings used again and again come first, under "defs" */
export function drawGame(w: WorldBlock, m: Many, p: ViewProps, frame: number): Drawn[] {
  const defs = new Map<string, React.ReactNode>(), out: Drawn[] = [], push = (d: Drawn | null) => { if (d) out.push(d); };
  if (w.arena) { push(linesOf(w.arena, p)); out.push(...uprightsOf(w.arena, m.game, p)); }
  if (m.game) { const sides = w.arena!.sides, side = (id?: string) => Math.max(0, sides.findIndex((s) => s.id === id)); for (const q of m.game.players) if (!q.who) push(playerOf(q, sides[side(q.side)]?.colour ?? 0, p, frame, defs)); out.push(...toolsOf(m.game, p)); push(ballOf(m.game, p)); }
  m.formations.forEach((f, i) => out.push(...formationOf(f.now, p, defs, `fo${i}`)));
  out.sort((a, b) => b.z - a.z); return defs.size ? [{ key: "defs", z: 1e7, y: -1e7, node: <defs>{[...defs.values()]}</defs> }, ...out] : out;
}
