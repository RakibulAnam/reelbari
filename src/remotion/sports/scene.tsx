import React from "react";
import type { P3 } from "../recipe/math";
import type { Quality } from "../stage/quality";
import { castIn, gameAt, type GameNow } from "../world/arena";
import { formationAt, shares, type FormationNow } from "../world/formation";
import type { WorldBlock, WorldNow, WorldSurface } from "../world/types";
import { METRE } from "../stage/room";
import { behindLeads, type Behind } from "./late";
import { ballOf, far, formationOf, linesOf, playerOf, toolsOf, uprightsOf, type Drawn, type ViewProps } from "./view";

/**
 * The one door from the stage to games and crowds in metres. `peopleOf` is asked once a frame for where everybody is;
 * `drawGame` gives the flat styles their pictures, each with its depth; stage3d/… reads the same `Many`.
 */
/** metres in front of the nearest player that stay free of onlookers */
export const CLEAR = 0.4;
export type Many = { game: GameNow | null; formations: { id: string; now: FormationNow }[] };
export type ManyMoment = { sec: number; dur: number; seed?: number; q: Pick<Quality, "crowd">; height?: (who: string) => number; at?: (id: string) => P3 | null | undefined; cast?: readonly P3[]; /** in the round a whole body is seven thousand triangles and a card four hundred: fewer of the first; "light": a look with half the budget (retro) */ solid?: boolean | "light"; ground?: WorldSurface; backdrop?: string; /** everybody where the block has them, for whoever works out who is in the way (stage/words.ts) */ plain?: boolean };
/** null: this block has neither a game nor a formation */
export function manyAt(w: WorldBlock | undefined, c: ManyMoment): Many | null {
  if (!w || (!w.arena && !w.formations?.length)) return null; const game = gameAt(w, c), at = (id: string): P3 | null => (id === "ball" ? game?.ball?.at ?? null : id === "goal" || id === "stage" ? goalOf(w) : game?.players.find((p) => p.id === id || p.role === id)?.at ?? c.at?.(id) ?? null);
  // the players are among those who are drawn one by one: a full pitch leaves fewer places in the stands
  const named = game?.players.filter((p) => !p.who).length ?? 0, crowd = { real: Math.max(0, Math.round(c.q.crowd.real * (c.solid === "light" ? 0.14 : c.solid ? 0.24 : 1)) - named), cards: Math.round(c.q.crowd.cards * (c.solid === "light" ? 0.5 : 1)) }, share = shares(w.formations?.length ?? 0, crowd), cast = [...(c.cast ?? []), ...(game?.players.map((p) => p.at) ?? [])];
  return { game, formations: (w.formations ?? []).map((f, i) => { const now = formationAt(f, { sec: c.sec, dur: c.dur, seed: c.seed, crowd: share[i], at, cast, ground: c.ground, backdrop: c.backdrop }); const lead = c.plain ? undefined : behindLeads.get(w), all = lead ? farther(now, f.id, lead, c.sec, Math.max(f.area[1], f.area[3])) : now; return { id: f.id, now: w.arena ? behind(all) : all }; }) };
}
/** how much smaller they are drawn, by how near behind the leads their first row is: a room has no space to put them further off */
export const sizeAt = (front: number) => (front > -3.2 ? 0.7 : front > -4.6 ? 0.8 : 1);
function farther(f: FormationNow, id: string, lead: Behind, sec: number, front: number): FormationNow {
  const out = lead.out(sec), k = sizeAt(front), dye = lead.air ? (o: Record<string, string>) => aired(o, lead.air!) : (o: Record<string, string>) => o; if (k === 1 && !out.size && !lead.air) return f;
  return { ...f, members: f.members.filter((m) => !out.has(`${id}.${m.i}`)).map((m) => ({ ...m, at: [m.at[0], m.at[1] * k, m.at[2]] as P3, hop: m.hop * k, h: m.h * k, size: k, vars: dye(m.vars) })), bands: f.bands.map((b) => ({ ...b, y: b.y * k, size: k, vars: dye(b.vars) })), steps: f.steps.map((s) => ({ ...s, y: s.y * k, rise: s.rise * k })) };
}
const airs = new WeakMap<object, Record<string, string>>(), aired = (o: Record<string, string>, [to, k]: readonly [string, number]): Record<string, string> => { let q = airs.get(o); if (!q) airs.set(o, (q = Object.fromEntries(Object.entries(o).map(([n, v]) => [n, /^#[0-9a-f]{6}$/i.test(v) ? `#${[1, 3, 5].map((i) => Math.round(parseInt(v.slice(i, i + 2), 16) * (1 - k) + parseInt(to.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("")}` : v])))); return q; };
/** round a game the many are the ground the players stand out from: their colours turned down into one middle grey. Never towards the dark: under a hall's lamps they became a row of black shapes at the leads' shoulders */
const dim = new Map<string, string>(), DUSK = [128, 126, 140], turned = (hex: string): string => { if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex; let v = dim.get(hex); if (!v) { const n = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), grey = n[0] * 0.3 + n[1] * 0.59 + n[2] * 0.11; v = `#${n.map((q, i) => Math.round((q * 0.5 + grey * 0.5) * 0.5 + DUSK[i] * 0.5).toString(16).padStart(2, "0")).join("")}`; if (dim.size > 400) dim.clear(); dim.set(hex, v); } return v; };
const vars = new WeakMap<object, Record<string, string>>(), quiet = (o: Record<string, string>): Record<string, string> => { let q = vars.get(o); if (!q) vars.set(o, (q = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, turned(v)])))); return q; };
const behind = (f: FormationNow): FormationNow => ({ ...f, members: f.members.map((m) => ({ ...m, vars: quiet(m.vars) })), bands: f.bands.map((b) => ({ ...b, vars: quiet(b.vars) })) });
const goalOf = (w: WorldBlock): P3 | null => { const u = w.arena?.uprights[0]; return u ? [u.at[0], u.h, u.at[1]] : null; };
/** where the cast of a game is and how it stands: laid over the supports of the block (stage/carry.ts) */
export const playersIn = (w: WorldBlock, c: { sec: number; dur: number; height?: (who: string) => number }): WorldNow["supports"] => { const g = w.arena ? gameAt(w, c) : null; return g ? castIn(g) : {}; };

/** everything of it as flat pictures with a depth, farthest first; the drawings used again and again come first, under "defs" */
export function drawGame(w: WorldBlock, m: Many, p: ViewProps, frame: number): Drawn[] {
  const defs = new Map<string, React.ReactNode>(), out: Drawn[] = [], push = (d: Drawn | null) => { if (d) out.push(d); };
  if (w.arena) { push(linesOf(w.arena, p, m.game)); out.push(...uprightsOf(w.arena, m.game, p)); }
  if (m.game) { const sides = w.arena!.sides, side = (id?: string) => Math.max(0, sides.findIndex((s) => s.id === id)); for (const q of m.game.players) if (!q.who) push(playerOf(q, sides[side(q.side)]?.colour ?? 0, p, frame, defs)); out.push(...toolsOf(m.game, p)); push(ballOf(m.game, p)); }
  // whoever looks on never stands between the lens and those who play
  const cast = m.game?.players.filter((q) => q.who) ?? [], clear = cast.length ? Math.min(...cast.map((q) => far(p, q.at[0], q.at[2]))) - CLEAR * METRE : -Infinity;
  m.formations.forEach((f, i) => out.push(...formationOf(f.now, p, defs, `fo${i}`, clear)));
  out.sort((a, b) => b.z - a.z); return defs.size ? [{ key: "defs", z: 1e7, y: -1e7, node: <defs>{[...defs.values()]}</defs> }, ...out] : out;
}
