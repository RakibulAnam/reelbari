import { LOW_WALL } from "../../studio/pieces"; import { pulledBy } from "../kinds"; import { TILT } from "../../studio/mount";
import type { ActorKey } from "../../../remotion/stage/types";
import type { Deed, Is, Told } from "../types";
import { nowOf } from "../play";
import { evAt, gapIn, groupOf, type Loc, type Scene } from "./scene";
import { BACK, half, metres, middle, pieceAt, px, ROW, seatsOf, STAIRCASE, STEPS, TOP, words } from "./spots";
import { VEHICLE } from "../repair";
import { ROUND, SPLASH } from "../rules";
import { footOf, holdsOf, holdSurfaces, isUp, LADDER_TOP, perch, trunks, underOf } from "./supports";
import { inWater, isBoat, machineWords } from "./world";
import { attrsOf } from "../../../remotion/world/kits/words";
import { hovers, flies } from "./beasts";
import { goings } from "./motion";
import { projectionOf } from "../../../remotion/stage/styles/registry";
import { pieceId } from "../../studio/brief";

/** Ways a body changes place, by row (STORY 5.4). `S` is the writer of the shot (scene.ts). */
export type D = Told["deeds"][number];
/** what the wind takes: it lifts, turns over and is carried off the way the wind goes */ export function blownOff(S: Scene) { for (const d of S.told.deeds) { const s = S.at(d.at), th = S.drawn(d.who); if (!th || S.mem.men.has(d.who) || S.alive(th) || s < 0 || s > S.sec - 0.6 || !/^(?:blow|fly|leave|go|drift|run)$/.test(d.do) || (d.do !== "blow" && !S.told.world.some((w) => /wind|storm/.test(w.v.what) && w.v.place === S.place))) continue; const at = S.lays.filter((l) => l.thing === th && l.t <= S.T(s) + 0.001).at(-1)?.at, m = /^@(-?\d+)/.exec(at ?? ""); if (!m) continue; const near = [...S.mem.men.values()].filter((q) => q.loc.kind === "floor").map((q) => q.loc.x), x0 = Math.min(0.2, near.some((x) => x < -0.6) ? 0.2 : -0.1), T = Math.min(3.2, S.sec - s); S.lays = S.lays.filter((l) => l.thing !== th); S.lays.push({ t: 0, thing: th, at: S.floor(x0, false, ROW) }); for (let k = 0; k <= 16; k++) { const u = k / 16; S.lays.push({ t: S.T(s + u * T), thing: th, at: S.floor(x0 + 1.9 * u ** 1.6, false, ROW), lift: Math.round(560 * u ** 0.8 + 70 * Math.sin(u * 9)), turn: Math.round(170 * u + 22 * Math.sin(u * 11)) }); } S.rungs[d.n] = "a"; } }
/** stages one deed of going; false: it is not one of these, and the old rows of scene.ts have it */
export function movesAct(S: Scene, who: string, d: D, s: number): boolean {
  if (d.do === "turn" && spins(S, who, d, s)) { S.rungs[d.n] = "a"; return true; }
  if (d.do === "jump" && leapsOver(S, who, d, s)) { S.rungs[d.n] = "a"; return true; }
  if (d.do === "jump" && doneOf(S).has(d.n)) { S.rungs[d.n] = "a"; return true; } if (!/^(?:go|run|follow|slip|fall)$/.test(d.do)) return false; const m = S.mem.men.get(who), full = () => { S.rungs[d.n] = "a"; return true; }; if (!m) return false;
  // a slip that leaves them on their feet: down they go, and up again
  if (/^(?:slip|fall)$/.test(d.do)) {
    if (!/^(?:floor|high)$/.test(m.loc.kind) || isStep(m.loc) || m.is.pose !== "stand" || (S.keys[who] ?? []).some((k) => k.pose && k.t > 0 && Math.abs(k.t * S.sec - s) < 1.5)) return false;
    const a = Math.max(0.1, Math.min(s, S.sec - 2.2)), row = m.loc.kind === "high" ? TOP : m.loc.row ?? ROW; S.key(who, a, { mood: "shock", emote: "sweat" }); if (!S.sups.some((q) => q.who === who)) S.sup(who, 0, { by: "feet", move: "still" }); S.sup(who, a, { by: "feet", move: "slide" }); S.key(who, a + 0.35, { at: S.floor(m.loc.x, true, row), pose: "ground:idle" }); S.sup(who, a + 0.2, { by: "seat", move: "still" }); S.sup(who, a + 1.7, { by: "feet", move: "still" }); S.key(who, a + 1.7, { at: S.floor(m.loc.x, false, row), pose: "stand" }); return full();
  }
  if (doneOf(S).has(d.n)) return full(); if (chaseOf(S, who, d, s)) return full();
  // whoever runs while the story has them elsewhere runs through the picture: in on one side, out on the other
  if (m.loc.kind === "off" && d.do === "run" && !(S.keys[who] ?? []).some((k) => k.t > 0 && k.at !== undefined)) { const f = m.loc.x > 0 ? -1 : 1, was: Loc = { kind: "off", x: -f * 1.6, at: f > 0 ? "offLeft" : "offRight" }; m.loc = { kind: "off", x: f * 1.6, at: f > 0 ? "offRight" : "offLeft" }; m.face = f; walkTo(S, who, Math.max(0.05, Math.min(s - 0.3, S.sec - 2.6)), was, m.loc, true, [...S.mem.men.keys()]); return full(); }
  if (m.loc.kind !== "floor" && m.loc.kind !== "high") return false;
  // (the change of place that belongs to these words has already brought them on their way)
  if ((S.keys[who] ?? []).some((k) => k.t > 0 && k.at !== undefined && (k.walk || k.by) && k.t * S.sec > s - 1.2 && k.t * S.sec < s + 0.1)) return full();
  // on the stairs they go to the other end of them
  const st = isStep(m.loc) ? stepsOf(S, m.loc.of) : undefined; if (st) { const was = m.loc, x = was.x > (st.x0 + st.x1) / 2 ? st.x0 + 0.3 : st.x1 - 0.2; m.loc = { ...was, x, at: S.floor(x, false, st.row) }; m.is = { ...m.is, pose: "stand" }; m.face = x > was.x ? 1 : -1; S.sup(who, s, { by: "feet", on: st.id, move: "still" }); walkTo(S, who, s, was, m.loc, d.do === "run", []); return full(); }
  const run = d.do !== "go", all = [...S.mem.men.keys()], goal0 = d.to && !S.isOne(d.to) ? S.x(d.to) : undefined, /* (who runs to where they stand already runs on past it) */ goal = goal0 !== undefined && run && S.mem.cars.has(d.to!) && Math.abs(goal0 - m.loc.x) < 0.7 ? undefined : goal0, left = d.to && S.isOne(d.to) ? S.mem.men.get(S.who(d.to)[0])?.loc : undefined, dir = goal !== undefined && Math.abs(goal - m.loc.x) > 0.7 ? Math.sign(goal - m.loc.x) : left?.kind === "off" && Math.abs(m.loc.x) < 0.8 ? Math.sign(left.x) : m.loc.x > 0.1 ? -1 : m.loc.x < -0.1 ? 1 : m.face, high = m.loc.kind === "high", range = highRange(S, m.loc) ?? [-1.3, 1.3];
  const end = goal === undefined && (run || !d.to) ? (run ? runEnd(S, who, dir, all, high ? TOP : ROW) : goEnd(S, who, dir, range, all, high ? TOP : ROW)) : { x: S.free(who, goal !== undefined ? /* (whoever is beside them already runs round to their other side) */ goal - (run && Math.abs(goal - m.loc.x) <= 0.7 ? Math.sign(goal - m.loc.x) || 1 : dir) * (run && Math.abs(goal - m.loc.x) <= 0.7 ? -0.62 : 0.5) : m.loc.x + dir * 1.1, m.is.pose, range, all), row: high ? TOP : ROW }, /* (no room beside them on a roof: they stay where they are) */ full0 = high && S.tight && left?.kind === "high", x = full0 ? m.loc.x : Math.max(range[0], Math.min(range[1], end.x)), /* (who sat before and is not said to have got up for good sits down again there) */ loc: Loc = { ...m.loc, x, at: S.floor(x, m.is.pose === "sit", end.row) }; delete loc.row; if (end.row === BACK) loc.row = BACK;
  m.face = x > m.loc.x ? 1 : -1; const was = m.loc; m.loc = loc; walkTo(S, who, Math.min(s, Math.max(0.05, S.sec - 1.5)), was, loc, run, all); if (m.act === "holdUp") S.step(who, s, Math.min(S.sec - s, 3), { do: "reach", part: "graspers", path: [[20, -200]] }); return full();
}
/** Over something low that lies or stands there, and down on its other side: a puddle, a gate, a log. Whoever ends on it or in it does not go over it. */
function leapsOver(S: Scene, who: string, d: D, s: number): boolean {
  const m = S.mem.men.get(who), p = pieceAt(S.L, d.to), c = p ? middle(S.L, p.id) : undefined; if (!m || !p || c === undefined || m.loc.kind !== "floor" || d.end?.of === d.to && /^(?:on|in|under)$/.test(d.end?.rel ?? "") || p.kind === "tree" || (p.build?.size[1] ?? 0) > 130) return false;
  const half = Math.min(0.85, (metres(p.x + p.w, BACK) - metres(p.x, BACK)) / 2 + 0.3), side = m.loc.x > c + 0.05 || Math.abs(m.loc.x - c) <= 0.05 && c < 0 ? 1 : -1, a = Math.max(-1.35, Math.min(1.35, c + side * half)), b = Math.max(-1.35, Math.min(1.35, c - side * half)), row = m.loc.row ?? ROW, t = Math.min(Math.max(s, 0.7), S.sec - 0.9), was = m.loc, at = (x: number): Loc => { const l: Loc = { kind: "floor", x, at: S.floor(x, false, row) }; if (m.loc.row) l.row = m.loc.row; return l; };
  m.face = -side as 1 | -1; if (Math.abs(was.x - a) > 0.12) { const go = Math.abs(was.x - a) * 358 / RUN; if (t - go < 0.1) { /* (no time to walk there: they stand before it from the start) */ const k0 = S.keys[who]?.find((k) => k.t === 0); if (k0) { k0.at = at(a).at; k0.face = m.face; } else S.key(who, 0, { at: at(a).at, face: m.face }); } else walkTo(S, who, Math.max(0.05, t - go - 0.1), was, at(a), true, []); }
  m.loc = at(b); m.is = { pose: "stand" }; S.key(who, t, { at: m.loc.at, by: "leap", pose: "stand", face: m.face } as ActorKey); return true;
}
/** Round and round on the spot, on one leg or two, till something else is done; whoever only turns round is turned by the hands' row. */
function spins(S: Scene, who: string, d: D, s: number): boolean {
  const m = S.mem.men.get(who); if (!m || m.loc.kind !== "floor" || m.is.pose !== "stand" || d.to && (S.isOne(d.to) || S.x(d.to) !== undefined) || !ROUND.test(d.how ?? "") || S.alive(who)) return false;
  const end = Math.min(S.sec, ...S.told.deeds.filter((q) => S.who(q.who).includes(who) && S.at(q.at) > s + 0.3).map((q) => S.at(q.at))), a = Math.min(s, S.sec - 1.2), e = Math.min(end, a + 4.5), x0 = m.loc.x; if (!S.sups.some((q) => q.who === who)) S.sup(who, 0, { by: "feet", move: "still" });
  S.sup(who, a, { by: "feet", move: "spin", turn: { pitch: 0, yaw: 45 * m.face }, path: [{ t: S.T(a), at: [x0, 0, 0] }] }); if (e < S.sec - 0.2) S.sup(who, e, { by: "feet", move: "still" }); return true;
}
/** where a run ends: on the far side, clear of who stands there; with no room in their row, in the row behind */
function runEnd(S: Scene, who: string, dir: number, others: readonly string[], row0: number): { x: number; row: number } {
  const men = others.flatMap((w) => { const m = S.mem.men.get(w); return w !== who && m && m.loc.kind !== "off" ? [m.loc] : []; }); for (const row of row0 === ROW ? [ROW, BACK] : [row0]) for (const q of [1.05, 1.15, 1.25, 0.95, 0.85]) if (men.every((l) => /* (a roof is as far back as the back row) */ Math.abs(spotOf(S, l)[1] - row) > 60 || Math.abs(l.x - q * dir) > 0.62)) return { x: q * dir, row };
  const room = (q: number) => Math.min(9, ...men.filter((l) => (l.row ?? row0) === row0).map((l) => Math.abs(l.x - q * dir))); return { x: [1.05, 0.7, 0.4, 0.1, -0.2].sort((p, q) => Math.min(0.75, room(q)) - Math.min(0.75, room(p)))[0] * dir, row: row0 };
}
/** where a walk to nowhere in particular ends: well into the picture, past whoever stands there, in the row that has room */
function goEnd(S: Scene, who: string, dir: number, range: [number, number], others: string[], row0: number): { x: number; row: number } {
  const stairs = S.L.placed.find((q) => q.build?.what === STAIRCASE), foot = stairs ? stepsOf(S, stairs.id)?.x0 : undefined, m = S.mem.men.get(who)!, all = (row0 === ROW ? [m.loc.row ?? ROW, m.loc.row === BACK ? ROW : BACK] : [row0]).flatMap((row) => [1.5, 1.2, 1].flatMap((q) => [dir, -dir].map((f) => { S.tight = false; const want = m.loc.x + f * q, x = S.free(who, want, m.is.pose, range, others, row); const ok = !S.tight && Math.abs(x - m.loc.x) >= 0.85 && /* (the foot of the stairs stays free: whoever goes up has to pass) */ !(row === BACK && foot !== undefined && Math.abs(x - foot) < 0.55); S.tight = false; return { x, row, ok }; })));
  return all.find((q) => q.ok) ?? all.sort((p, q) => Math.abs(q.x - m.loc.x) - Math.abs(p.x - m.loc.x))[0];
}
/** till when somebody is on their way in this scene */
const BUSY = new WeakMap<Scene, Map<string, number>>(), busyOf = (S: Scene) => BUSY.get(S) ?? BUSY.set(S, new Map()).get(S)!;
const DONE = new WeakMap<Scene, Set<number>>(), doneOf = (S: Scene) => DONE.get(S) ?? DONE.set(S, new Set()).get(S)!;
const highRange = (S: Scene, l: Loc): [number, number] | undefined => { const hi = S.mem.tr.high; return l.kind !== "high" || !hi ? undefined : hi.left && l.x < hi.left[1] ? [-1.62, Math.min(1.3, hi.left[1] - 0.28)] : [hi.right[0] + 0.3, 1.62]; };

// ───────────── on foot from here to there ─────────────
/** stage pixels a second, as play.ts plays a gait */
const WALK = 330, RUN = 630;
/** the pixels of a place: a row and column, a spot of the set, or outside the picture */
function spotOf(S: Scene, l: Loc): [number, number] { const q = /^@(-?\d+),(\d+)/.exec(l.at), p = q ? undefined : S.L.spots[l.at]; return q ? [+q[1], +q[2]] : p ? [p.x, p.y] : [l.x < 0 ? -220 : 1300, ROW]; }
/** On foot to `to`. Whoever stands in the way is passed on another line, a step farther back: nobody walks through anybody. Gives the second they are there. */
export function walkTo(S: Scene, who: string, s: number, from: Loc, to: Loc, run: boolean, others: readonly string[]): number {
  const [x0, y0] = spotOf(S, from), [x1, y1] = spotOf(S, to), m = S.mem.men.get(who)!, f = (x1 > x0 ? 1 : x1 < x0 ? -1 : m.face) as 1 | -1, lo = Math.min(x0, x1) + 60, hi = Math.max(x0, x1) - 60;
  // what begins in a picture ends in it: they set off earlier, and hurry when even that is too late
  const stair = stepsOf(S, from.of === to.of ? undefined : isStep(to) ? to.of : from.of), way = stair ? Math.hypot(px(stair.x0 - 0.12, stair.row) - x0, stair.row - y0) + Math.hypot(x1 - px(stair.x0 - 0.12, stair.row), y1 - stair.row) + 40 : Math.hypot(x1 - x0, y1 - y0), busy = busyOf(S), before = Math.max(0, busy.get(who) ?? 0, ...(S.keys[who] ?? []).filter((k) => k.at !== undefined && k.t * S.sec < s - 0.02).map((k) => k.t * S.sec)), latest = (q: number) => Math.max(before + 0.05, S.sec - 0.15 - way / q);
  if (!run && latest(WALK) + way / WALK > S.sec - 0.1) run = true; const /* (three horses go by one behind the other, each on its own line) */ nth = S.told.is[who] || !S.alive(who) ? 0 : Math.max(0, Number(/(\d)$/.exec(who)?.[1] ?? 1) - 1); s += nth * 0.32; const v = run ? RUN : WALK, gait = { walk: true, ...(run ? { by: "run" as const } : {}) }; s = Math.max(Math.min(s, latest(v)), busy.get(who) ?? 0);
  const there = [...others].flatMap((w) => { const o = S.mem.men.get(w); if (w === who || !o || !/^(?:floor|high)$/.test(o.loc.kind)) return []; const [x, y] = spotOf(S, o.loc); return x > lo && x < hi ? [{ x, y }] : []; }).sort((p, q) => (p.x - q.x) * f);
  const near = there.filter((o) => Math.abs(o.y - (y0 + ((y1 - y0) * (o.x - x0)) / (x1 - x0 || 1))) < 75); let s1 = s, x = x0, y = y0;
  const outside = S.keys[who]?.find((k) => k.t === 0); if (from.kind === "off" && outside && /^(?:off|@-220|@1300)/.test(`${outside.at}`)) { outside.at = "off"; S.key(who, s1, { at: from.at, by: "cut", face: f, pose: "stand" } as ActorKey); s1 += 0.04; }
  // up and down stairs by their foot; from there on the steps carry them
  if (stair) { const up = isStep(to), fx = px(stair.x0 - 0.12, stair.row), [ax, ay] = [fx, stair.row], leg = Math.max(0.36, Math.hypot(ax - x0, ay - y0) / v), g = (q: number) => (q >= 0 ? 1 : -1) as 1 | -1;
    if (!S.sups.some((q) => q.who === who)) S.sup(who, 0, { by: "feet", move: "still", ...(up ? {} : { on: from.of }) }); if (!up) S.sup(who, s1, { by: "feet", move: "still", on: from.of }); S.key(who, s1, { at: `@${ax},${ay}`, face: g(ax - x0), pose: "stand", ...gait } as ActorKey); s1 += leg + 0.02;
    S.sup(who, s1, { by: "feet", move: "still", ...(up ? { on: to.of } : {}) }); S.key(who, s1, { at: to.at, face: g(x1 - ax), pose: "stand", ...gait } as ActorKey); const end = s1 + Math.max(0.36, Math.hypot(x1 - ax, y1 - ay) / v); if (up && m.is.pose === "sit" && end < S.sec) { S.key(who, end, { pose: "sit", face: -1 }); S.sup(who, end + 0.05, { by: "seat", on: to.of, move: "still" }); m.face = -1; } else if (!up && m.is.pose !== "stand" && to.kind !== "off" && end < S.sec) S.key(who, end, { pose: S.pose(who) }); if (to.kind === "off" && end + 0.05 < S.sec) S.key(who, end + 0.05, { at: "off" } as ActorKey); busy.set(who, end); return end; }
  if (near.length) {
    const lines = from.kind === "high" ? [TOP - 80] : [1500, 1545, 1690], line = lines.map((q) => ({ q, room: Math.min(...there.map((o) => Math.abs(o.y - q))) })).sort((p, q) => Math.min(75, q.room) - Math.min(75, p.room))[nth % lines.length].q, vias = near.length > 1 ? [near[0].x, near[near.length - 1].x] : [near[0].x];
    for (const vx of vias) { const d = Math.max(0.52, Math.hypot(vx - x, line - y) / v); if (s1 + d > S.sec - 0.3) break; S.key(who, s1, { at: `@${Math.round(vx)},${line}`, face: f, pose: "stand", ...gait } as ActorKey); s1 += d + 0.02; x = vx; y = line; }
  }
  S.key(who, s1, { at: to.at, face: f, pose: to.kind === "off" ? "stand" : S.pose(who), ...gait } as ActorKey); const end = s1 + Math.hypot(x1 - x, y1 - y) / v; if (to.kind === "off" && end + 0.1 < S.sec) S.key(who, end + 0.1, { at: "off" } as ActorKey); busy.set(who, end); return end;
}
/** a staircase of this place: where its steps begin and end, how high they go, the row it is walked on. A drawn page shows a piece a little larger than its centimetres and people on it farther back */
export function stepsOf(S: Scene, id: string | undefined): { id: string; x0: number; x1: number; h: number; row: number } | undefined {
  const p = id ? S.L.placed.find((q) => q.id === pieceId(id.replace(/^piece\./, "")) && q.build?.what === STAIRCASE) : undefined; if (!p) return undefined; const deep = /^(?:lens|cards)$/.test(projectionOf(S.t.template)), row = deep ? 1500 : 1400, [w, tall] = p.build!.size.map((v) => v / 100), a = metres(p.x, row), b = metres(p.x + p.w, row), mid = (a + b) / 2;
  return { id: `piece.${p.id}`, x0: deep ? mid - w / 2 : a, x1: deep ? mid + w / 2 : b, h: deep ? tall : (tall * (b - a)) / w, row };
}
const isStep = (l: Loc) => l.kind === "floor" && !!l.of?.startsWith("piece.");
/** a step of their own: up at the top for whoever climbed, in the middle for whoever just stands or sits there */
function onSteps(S: Scene, who: string, is: Is, from: Loc | undefined, others: readonly string[], deed?: Deed): Loc | null {
  const st = stepsOf(S, is.of); if (!st || !/^(?:on|in|undefined)$/.test(`${is.rel}`) || !/^(?:stand|sit|kneel|crawl)$/.test(is.pose)) return null; const run = (st.x1 - st.x0) / STEPS, up = !!deed && /^(?:climb|go|run|follow)$/.test(deed.do), taken = others.flatMap((w) => { const m = S.mem.men.get(w); return w !== who && m && m.loc.of === st.id ? [m.loc.x] : []; });
  const slots = (is.pose === "sit" ? [2.5, 4.6, 1.2, 6.4] : up ? [6.4, 4.8, 3.4, 2] : [3.4, 5, 1.8, 6.4]).map((k) => st.x0 + k * run), free = (x: number) => taken.every((q) => Math.abs(q - x) > run * 1.4), x = from?.of === st.id && !up && is.pose !== "sit" && free(from.x) ? from.x : slots.find((q) => free(q) && taken.every((y) => y > q)) ?? slots.find(free) ?? slots[0]; return { kind: "floor", x, at: S.floor(x, false, st.row), row: st.row, of: st.id };
}
/** They set off before the word, so that on the word they are in the picture, or at their seat. */
function early(S: Scene, who: string, s: number, was: Loc, loc: Loc, run: boolean): number {
  if (was.kind !== "off" && loc.kind !== "seat") return s; const [x0, y0] = spotOf(S, was), [x1, y1] = spotOf(S, loc), v = run ? RUN : WALK, keys = S.keys[who] ?? [], last = Math.max(0, ...keys.filter((k) => k.at !== undefined && k.t * S.sec < s).map((k) => k.t * S.sec)), lead = loc.kind === "seat" ? Math.min(1.8, Math.hypot(x1 - x0, y1 - y0) / v - 0.1) : 380 / v, s0 = Math.max(last + 0.05, s - Math.max(0, lead));
  // (no time for that: they wait right at the edge of the picture)
  const k0 = keys.find((k) => k.t === 0); if (was.kind === "off" && s0 < 0.1 && k0?.at && /^off/.test(k0.at)) { k0.at = `@${x0 < 540 ? -120 : 1200},${ROW}`; was.at = k0.at; } return s0;
}
/** One runs away, one runs after: both cross the picture, and the one behind comes nearer. Without room before them they leave on one side and come back in on the other, as a running shot goes on. */
function chaseOf(S: Scene, who: string, d: D, s: number): boolean {
  const first = (id: string | undefined) => (S.isOne(id) ? S.who(id)[0] : undefined), here = (x: D) => S.C.at(x.at).scene === S.i, after = d.do === "follow" || d.do === "run" ? first(d.to) : undefined;
  const chased = after ? d : S.told.deeds.find((x) => here(x) && /^(?:follow|run)$/.test(x.do) && x.to === d.who && x.who !== d.who); if (!chased) return false;
  const prey = first(chased.to)!, hunter = S.who(chased.who)[0], P = S.mem.men.get(prey), H = S.mem.men.get(hunter), ok = (l: Loc) => l.kind === "floor" || l.kind === "high" || l.kind === "off"; if (!P || !H || prey === hunter || who !== prey && who !== hunter || !ok(P.loc) || !ok(H.loc)) return false;
  // (somebody who stands still is not chased but run up to)
  const last = S.told.deeds.filter((x) => S.who(x.who).includes(prey) && (S.at(x.at) <= S.at(chased.at) + 0.05 || here(x))).filter((x) => /^(?:run|leave|follow|go|come|jump|hide|fall|slip|sit|stand|lie|kneel|ride|climb)$/.test(x.do)).pop(); if (!last || !/^(?:run|leave|follow)$/.test(last.do)) return false;
  // (nobody runs after somebody who has left the story here)
  const gone = (w: string) => nowOf(S.told.is[groupOf(w, S.o.rec)], d.at)?.pose === "gone"; if (gone(prey) || gone(hunter)) return false;
  // whoever is gone by the end of it goes: moved by the change of their state
  const goes = (w: string) => (S.told.is[groupOf(w, S.o.rec)] ?? []).some((x) => x.v.pose === "gone" && S.at(x.a) > -0.5 && S.at(x.a) <= S.sec); if (goes(prey) || goes(hunter)) return false;
  const roof = P.loc.kind === "high" || H.loc.kind === "high" || !!S.mem.tr.high?.left, y = roof ? TOP : ROW; if (roof && !openRoof(S)) return false;
  const pOn = P.loc.kind !== "off", hOn = H.loc.kind !== "off", /* (whoever comes after somebody comes in behind them, and they run the way that is free) */ dir = pOn && hOn ? (P.loc.x >= H.loc.x ? 1 : -1) : pOn && P.loc.x > 0 ? -1 : 1, all = [...S.mem.men.keys()].filter((w) => w !== prey && w !== hunter), side = (q: number): Loc => ({ kind: "off", x: q * 2.6, at: roof ? `@${q > 0 ? 1300 : -220},${TOP}` : q > 0 ? "offRight" : "offLeft" }), at = (x: number): Loc => ({ kind: roof ? "high" : "floor", x, at: S.floor(x, false, y), ...(roof ? { of: "nearroof" } : {}) });
  const direct = pOn && (dir * 1.08 - P.loc.x) * dir > 1.2, need = pOn && !direct ? 3.7 : 2.9; let t = Math.max(0.05, Math.min(s, S.sec - need));
  const go = (m: typeof P, t0: number, x: number, straight: boolean): number => { let t1 = t0, from = m.loc; if (!straight) { if (from.kind !== "off") t1 = walkTo(S, m.who, t0, from, side(dir), true, all) + 0.05; from = side(-dir); S.key(m.who, t1, { at: from.at, by: "cut", face: dir, pose: "stand" } as ActorKey); t1 += 0.05; } m.loc = at(x); if (m.is.pose === "sit") m.loc.at = S.floor(x, true, y); m.face = dir as 1 | -1; S.sup(m.who, 0, { by: "feet", move: "still", ...(roof ? { on: "nearroof" } : {}) }); walkTo(S, m.who, t1, from, m.loc, true, all); return t1; };
  const p1 = go(P, t, dir * 1.08, direct); if (direct) go(H, t + (hOn ? 0.1 : 0.2), dir * 0.42, hOn); else { const lead = hOn ? Math.abs(dir * 2.1 - H.loc.x) * 358 / RUN : 0; go(H, Math.max(0.1, p1 + 0.85 - lead), dir * 0.42, false); }
  S.mem.seen.add(prey); S.mem.seen.add(hunter); for (const x of S.told.deeds) if (here(x) && /^(?:run|follow|go)$/.test(x.do) && (S.who(x.who).includes(prey) || S.who(x.who).includes(hunter))) doneOf(S).add(x.n); return true;
}
/** Two roofs with a gap are for those who jump, slip and hang. In a scene where nobody does, the roof they run on goes on. */
export const openRoof = (S: Scene) => (S.mem.tr.high?.left?.[1] ?? 0) > 1;
export function ground(S: Scene) {
  // whoever is outside the picture is not there at all: a wide view would show them waiting
  for (const m of S.mem.men.values()) { const k = S.keys[m.who]?.find((q) => q.t === 0); if (m.loc.kind === "off" && k?.at) k.at = "off"; }
  const stairs = S.L.placed.flatMap((p) => stepsOf(S, p.id) ?? []), holds = [...holdSurfaces(S), ...trunks(S), ...(S.mem.tr.wade ? [{ id: "pondbed", kind: "flat" as const, mat: "earth", grip: 0.8, from: [-30, solid(S) ? -0.55 : -0.03] as [number, number], to: [30, solid(S) ? -0.55 : -0.03] as [number, number], edges: "end" as const }, !solid(S) ? /* (a page draws it as a sheet of water on the ground) */ { id: "pond", kind: "flat" as const, mat: "water", grip: 0.2, from: [-9, 0.02] as [number, number], to: [9, 0.02] as [number, number], edges: "end" as const } : { id: "beyond", kind: "waves" as const, mat: "water", grip: 0.2, A: 0.05, L: 9, from: [-1e4, 0.04] as [number, number], to: [1e4, 0.04] as [number, number] }] : [])]; if (stairs.length || holds.length) S.mem = { ...S.mem, tr: { ...S.mem.tr, more: [...holds, ...stairs.map((q) => ({ id: q.id, kind: "steps" as const, mat: "wood", grip: 0.8, from: [q.x0, 0] as [number, number], to: [q.x1, q.h] as [number, number], edges: "end" as const }))] } as typeof S.mem.tr };
  // a boat with people on foot beside it lies at a bank: they stand on the ground of the place, its own water is behind them. With everybody in it, it is out on the water
  const { tr } = S.mem; if (tr.sea && !tr.high && !tr.mud) { const now = Object.values(S.told.is).flatMap((l) => l.filter((x) => x.v.place === S.place && x.v.pose !== "gone" && S.at(x.b) > 0 && S.at(x.a) <= S.sec).map((x) => x.v)); if (now.some((v) => /^(?:stand|sit|kneel|lie|crawl)$/.test(v.pose) && !(v.of && S.mem.cars.has(v.of))) && !now.some((v) => /^(?:swim|float)$/.test(v.pose))) S.mem = { ...S.mem, tr: { ...tr, sea: false, bank: true, /* (a drawn page has its river in the backdrop; a stage of solid things needs the water itself) */ ...(/^(?:clay|retro3d)$/.test(S.t.template) ? { more: [...((tr as { more?: object[] }).more ?? []), { id: "beyond", kind: "waves", mat: "water", grip: 0.2, A: 0.05, L: 9, from: [-1e4, 0.04], to: [1e4, 0.04] }] } : {}) } as typeof tr }; }
  roofFor(S);
}
function roofFor(S: Scene) {
  const hi = S.mem.tr.high; if (!hi?.left) return; const now = S.told.deeds.filter((d) => S.C.at(d.at).scene === S.i), far = hi.far, states = Object.values(S.told.is).flat().filter((x) => x.v.place === S.place && S.at(x.b) > 0 && S.at(x.a) <= S.sec).map((x) => x.v), men = [...S.mem.men.values()];
  const whole = men.some((m) => m.loc.of === "nearroof"); // (the picture before showed one roof: nobody is across yet)
  const gap = now.some((d) => /^(?:jump|slip|climb|pull|lift|fall|catch|push)$/.test(d.do) || !!far && d.to === far) || states.some((v) => /^(?:hang|fly|lie|kneel)$/.test(v.pose) || !!far && v.of === far || /edge/.test(v.of ?? "")) || men.some((m) => m.loc.kind === "hang" || !whole && m.loc.kind === "high" && m.loc.x > hi.left![1]);
  const put = (m: (typeof men)[number], x: number, of: string) => { m.loc = { kind: "high", x, at: S.floor(x, m.is.pose === "sit", TOP), of }; S.key(m.who, 0, { at: m.loc.at }); S.sup(m.who, 0, { by: "feet", on: of, move: "still" }); };
  if (!gap) { S.mem = { ...S.mem, tr: { ...S.mem.tr, high: { ...hi, left: [-9, 9], right: [9.05, 18] } } }; for (const m of men) if (m.loc.kind === "high") put(m, m.loc.x, "nearroof"); return; }
  // (they ran on to where the gap is now: this picture finds them before it)
  for (const m of men) if (whole && m.loc.kind === "high") { S.tight = false; const x = S.free(m.who, Math.min(m.loc.x, hi.left[1] - 0.3), m.is.pose, [-1.62, hi.left[1] - 0.28], men.map((o) => o.who), TOP), near = men.filter((o) => o !== m && o.loc.kind === "high").map((o) => o.loc.x); put(m, !S.tight ? x : [-1.62, hi.left[1] - 0.28].sort((p, q) => Math.min(...near.map((y) => Math.abs(y - q))) - Math.min(...near.map((y) => Math.abs(y - p))))[0], "ground"); }
}
/** They leave on the side with fewer people in the way; whoever goes after somebody leaves where they did, whoever flees leaves away from them. */
function sideOut(S: Scene, who: string, x: number, others: readonly string[], deed?: Deed): 1 | -1 {
  const to = deed?.do === "follow" && S.isOne(deed.to) ? S.mem.men.get(S.who(deed.to)[0])?.loc.x : undefined; if (to !== undefined) return to > x ? 1 : -1;
  const l = others.filter((w) => w !== who).flatMap((w) => { const m = S.mem.men.get(w); return m && m.loc.kind !== "off" ? [m.loc.x] : []; }), right = l.filter((q) => q > x).length, left = l.length - right; return right === left ? (x > 0 ? 1 : -1) : right < left ? 1 : -1;
}
/** a machine that is on its way with somebody is not in the way of anybody */
export function crewed(S: Scene, id: string): boolean { return !Object.values(S.told.is).some((l) => l.some((x) => x.v.of === id && x.v.place === S.place && S.at(x.b) > 0)) && !S.lying(id); }
/** where a body in this state is */
export function locate(S: Scene, who: string, is: Is, from: Loc | undefined, others: string[], deed?: Deed): Loc {
  const { tr } = S.mem, sits = is.pose === "sit", home = S.mem.home.get(who) ?? 0, group = groupOf(who, S.o.rec), of = is.of === group ? undefined : is.of;
  if (is.pose === "gone") { const s = S.mem.side.get(who) ?? sideOut(S, who, from?.x ?? home, others, deed); return { kind: "off", x: s * 2.6, at: s > 0 ? "offRight" : "offLeft" }; }
  if (is.pose !== "sit" && is.pose !== "lie") S.mem.seats.delete(who);
  // whoever has somebody on their shoulders stays under them
  if (from && is.pose === "stand" && [...S.mem.men.values()].some((m) => m.loc.kind === "on" && S.who(m.loc.of!).includes(who))) return from;
  if (of && S.mem.cars.has(of) && (is.rel === "on" || is.rel === "in")) return { kind: "in", x: S.mem.cars.get(of)!, at: S.floor(S.mem.cars.get(of)!, false), of };
  // (where nothing holds them down they are where they would stand, off the floor)
  if (tr.adrift) { const c = S.isOne(of) ? S.mem.men.get(S.who(of)[0]) : undefined, p = pieceAt(S.L, of), x0 = c && c.loc.kind !== "off" ? c.loc.x + (home < c.loc.x ? -0.75 : 0.75) : p ? Math.max(-0.9, Math.min(0.9, middle(S.L, p.id)! * 0.6)) : from && from.kind !== "off" ? from.x : home; S.tight = false; const x = S.free(who, x0, "stand", [-1.2, 1.2], others); S.tight = false; return { kind: "swim", x, at: S.floor(x, false) }; }
  if (is.pose === "fly") return { kind: "air", x: from && from.kind !== "off" ? from.x : home, at: S.floor(home, false) };
  if (tr.high) {
    const hi = tr.high, edge = hi.right[0]; if (is.pose === "hang") return { kind: "hang", x: edge + 0.14, at: S.floor(edge + 0.14, false, TOP), of: "farroof" };
    const boat = S.isOne(of) ? S.mem.men.get(S.who(of)[0]) : undefined, up = !hi.left ? (of ? hi.ids.includes(of) : false) || from?.kind === "high" || (boat?.loc.kind === "high") || !tr.sea : true;
    if (up) {
      // which of the two roofs: the far one once they have been brought there
      const far = !hi.left || of === hi.far || from?.kind === "hang" || (from?.kind === "high" && from.x > hi.left[1]) || (boat !== undefined && boat.loc.x > 0 && deed?.do !== "follow"), r: [number, number] = far ? [edge + 0.3, 1.62] : [-1.62, Math.min(1.3, hi.left![1] - 0.28)], byEdge = is.pose === "kneel" || /edge/.test(of ?? "");
      const want = byEdge ? (far ? edge + 0.42 : hi.left![1] - 0.3) : from?.kind === "high" && from.x > (hi.left?.[1] ?? 0) === far ? from.x : boat ? boat.loc.x + (far ? 0.62 : -0.62) : far ? edge + 0.5 : -0.78; S.tight = false; let x = S.free(who, want, is.pose, r, others);
      // (a roof is short: with nobody's room left they take the end that is furthest from the others, never the others' own spot)
      if (S.tight) { S.tight = false; const near = others.filter((w) => w !== who).flatMap((w) => { const m = S.mem.men.get(w); return m?.loc.kind === "high" ? [m.loc.x] : []; }), room = (q: number) => Math.min(9, ...near.map((y) => Math.abs(y - q))); x = [x, r[0], r[1]].sort((p, q) => room(q) - room(p))[0]; }
      return { kind: "high", x, at: S.floor(x, sits, TOP), of: openRoof(S) ? "nearroof" : hi.left ? "ground" : "farroof" };
    }
  }
  if (is.pose === "float" || is.pose === "swim" || tr.wade && inWater(is)) return { kind: "swim", x: tr.wade && from?.kind !== "swim" ? clearWater(S, from && from.kind !== "off" ? from.x : home * 1.6) : from && from.kind !== "off" ? from.x : tr.wade ? Math.max(-1.1, Math.min(1.1, home * 1.6)) : 0.1, at: S.floor(home, false) };
  if (S.isOne(of) && is.rel === "on") { const l = [...S.who(of)], lift = [...S.mem.men.values()].filter((m) => m.who !== who && !l.includes(m.who) && m.loc.kind !== "off" && /^(?:sit|lie|kneel)$/.test(m.is.pose)).map((m) => m.loc.x), x0 = Math.max(-0.7, Math.min(0.7, from?.x ?? 0));
    // (they are lifted where there is room for three)
    const by0 = (w: string) => S.mem.men.get(w)?.loc.x ?? 0; if (l.length === 2 && by0(l[0]) > by0(l[1])) l.reverse(); const c = l.length < 2 ? x0 : [x0, x0 - 0.3, x0 + 0.3, x0 - 0.6, x0 + 0.6, x0 - 0.9, x0 + 0.9, x0 - 1.2, x0 + 1.2].filter((x) => Math.abs(x) <= 0.95).sort((a, b) => Math.min(1.1, ...lift.map((x) => Math.abs(x - b))) - Math.min(1.1, ...lift.map((x) => Math.abs(x - a))))[0] ?? x0;
     if (l.length > 1) { // whoever only looks on steps back out of the way
      const stand = [...S.mem.men.values()].filter((m) => m.who !== who && !l.includes(m.who) && m.loc.kind === "floor" && m.is.pose === "stand"), seats = [...S.mem.men.values()].filter((m) => m.loc.kind === "seat").map((m) => m.loc.x);
      // (whoever is back there already, with nobody near, stays)
      const stay = stand.filter((m) => m.loc.row === BACK && Math.abs(m.loc.x) < 1.5 && [c - 0.29, c + 0.29, ...seats, ...stand.filter((o) => o !== m && o.loc.row === BACK).map((o) => o.loc.x)].every((x) => Math.abs(x - m.loc.x) > 0.7)), lookers = stand.filter((m) => !stay.includes(m)), rear: number[] = [], kept = stay.map((m) => m.loc.x);
      for (const _ of lookers) { void _; rear.push(gapIn([c - 0.29, c + 0.29, ...seats, ...S.solid()], [...kept, ...rear])); } rear.sort((a, b) => a - b); // (in the order they stand in: nobody walks through anybody)
      for (const [k, m] of [...lookers].sort((a, b) => a.loc.x - b.loc.x).entries()) { const x = rear[k], near = Math.abs(m.loc.x - x) < 0.12 && m.loc.row === BACK; m.loc = { kind: "floor", x, at: S.floor(x, false, BACK), row: BACK }; if (!near && S.keys[m.who]) S.key(m.who, Math.max(0.05, S.soon - 1), { at: m.loc.at, walk: true }); }
    }
    l.forEach((w, k) => { const m = S.mem.men.get(w); if (!m || l.length < 2) return; const x = c + (k ? 0.29 : -0.29); m.loc = { kind: "floor", x, at: S.floor(x, false) }; /* (and there they stay) */ for (const q of S.keys[w] ?? []) if (q.t > S.T(Math.max(0.05, S.soon - 0.7)) && q.at) { delete (q as Partial<ActorKey>).at; delete q.walk; delete q.by; } if (S.keys[w]) S.key(w, Math.max(0.05, S.soon - 0.7), { at: m.loc.at, face: k ? -1 : 1, walk: true }); }); const x = l.length > 1 ? c : S.x(of) ?? 0; return { kind: "on", x, at: S.floor(x, false), of }; }
  const step = onSteps(S, who, is, from, others, deed); if (step) return step;
  if (of && (S.alive(who) || holdsOf(S.told, S.place).has(of))) { const h = perch(S, who, is, from); if (h) return h; }
  if ((sits || is.pose === "lie") && of && is.rel !== "under") { const s = S.isOne(of) ? S.mem.men.get(of)?.loc.of : of, q = s ? ownSide(S, who, s, sits ? "sit" : "lie", from) ?? (sits && pieceAt(S.L, `${s}-chair`) ? ownSide(S, who, `${s}-chair`, "sit", from) : null) : null; if (q) return q; }
  const up = perch(S, who, is, from); if (up) return up;
  if (sits && from?.kind === "seat") return from;
  const p = pieceAt(S.L, of), range: [number, number] = [-1.3, 1.3];
  if (p && is.rel === "under" && is.pose !== "stand") { const x = middle(S.L, p.id)!;
    // (one creeps under it on all fours; several sit there hunched, shoulder to shoulder)
    const n = underOf(S.told, S.place, of!, (w) => S.who(w).length); if (!S.alive(who) && is.pose !== "lie" && n > 1) { if (from?.kind === "under" && from.of === p.id) return from; const there = [...S.mem.men.values()].filter((m) => m.who !== who && m.loc.kind === "under" && m.loc.of === p.id).map((m) => m.loc.x), x0 = [...Array(9).keys()].map((k) => x + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.62 + (n % 2 ? 0 : 0.31)).find((v) => there.every((y) => Math.abs(y - v) > 0.55)) ?? x; return { kind: "under", x: x0, at: S.floor(x0, true, BACK + 20), of: p.id, huddle: true }; }
    return { kind: "under", x, at: S.floor(x, false, S.alive(who) ? BACK + 20 : is.pose === "lie" ? BACK : ROW), of: p.id }; }
  let want = from && from.kind === "floor" ? from.x : home; /* (a door, a window, a board are in the wall: whoever has to do with them goes to the back of the room, whoever hides behind a door right to the wall) */ const wall = !!p && WALL.test(p.id) && !sits;
  if (p) { const m = middle(S.L, p.id)!, w = metres(p.x + p.w, BACK) - metres(p.x, BACK), s = m > 0.25 ? -1 : m < -0.25 ? 1 : from && from.x < m ? -1 : 1; const hid = [...S.mem.men.values()].some((o) => o.who !== who && o.loc.kind === "under" && o.loc.of === p.id); /* (not in front of whoever hides there) */ want = is.rel === "on" || is.rel === "under" || wall && is.rel !== "behind" && is.rel !== "beside" ? m : m + s * (wall ? w / 2 - 0.12 : w / 2 + (hid ? 0.6 : 0.25)); if (from?.kind === "floor" && !hid && Math.abs(from.x - m) < w / 2 + 0.7 && is.rel !== "on" && is.rel !== "under" && !wall) want = from.x; }
  else if (of && S.mem.cars.has(of) && pulledBy(S.told, S.o.rec, of).includes(who.replace(/\d$/, ""))) { /* (harnessed: before the cart, side by side, seen both) */ const l = pulledBy(S.told, S.o.rec, of).flatMap((w) => S.who(w)), k = Math.max(0, l.indexOf(who)), x = S.mem.cars.get(of)! + 1.75 - k * 0.22, row = k % 2 ? BACK : 1560; return { kind: "floor", x, at: S.floor(x, false, row), row }; }
  else if (of && S.mem.cars.has(of)) { const c = S.mem.cars.get(of)!; if (from?.kind !== "in") want = c + ((from && from.kind !== "off" ? from.x : home) < c ? -0.46 : 0.46); }
  else if (S.isOne(of)) { const m = S.mem.men.get(S.who(of)[0]), g = half(is.pose) + half(m?.is.pose ?? "stand") + 0.22 + Math.min(0.8, bulk(S, who) + bulk(S, S.who(of)[0])); if (m && m.loc.kind !== "off") { const /* (a herd that runs after somebody comes from one side) */ lead = !S.told.is[who] && S.alive(who) && !bulk(S, who) ? S.mem.men.get(who.replace(/\d$/, "1"))?.loc : undefined, s = (lead && lead.kind === "floor" ? lead.x : from && from.kind === "floor" ? from.x : home) < m.loc.x ? -1 : 1; if (Math.abs(want - m.loc.x) > g + 0.35 || Math.abs(want - m.loc.x) < g) want = m.loc.x + s * g; } }
  // off a ride they step down behind it, clear of whoever goes on with it
  if (from?.kind === "in" && !isBoat(from.of ?? "")) want = from.x - 1.15 < range[0] - 0.2 ? from.x + 1.15 : from.x - 1.15;
  const down = from && isStep(from) ? stepsOf(S, from.of) : undefined; if (down) want = down.x0 - 0.35;
  /* (who hides behind a tree or a low wall is behind it, half seen, not before it) */ const veil = !!p && is.rel === "behind" && !sits && (p.kind === "tree" || p.build?.what === LOW_WALL); if (veil) { const at = `${p!.id}.rear`, q = S.L.spots[at]; want = q ? metres(q.x, BACK) : middle(S.L, p!.id)!; if (q && !others.some((o) => o !== who && S.mem.men.get(o)?.loc.at === at)) return { kind: "floor", x: want, at, row: 1390 }; }
  want = Math.max(range[0], Math.min(range[1], want)); S.tight = false; let row = veil ? 1390 : wall ? (is.rel === "behind" ? 1390 : BACK) : S.mem.back.has(who) && !S.isOne(of) || /* (a large animal beside somebody hides nobody) */ bulk(S, who) ? BACK : ROW, x = S.free(who, want, is.pose, range, others, row, of);
  // (at a thing of the room with somebody before it: past them, in the other row)
  if (p && !sits && !wall && !S.tight && Math.abs(x - want) > 0.4) { const o = row === ROW ? BACK : ROW, x2 = S.free(who, want, is.pose, range, others, o, of); if (!S.tight && Math.abs(x2 - want) < Math.abs(x - want) - 0.3) { x = x2; row = o; } S.tight = false; }
  // (no room left in S row: the other one)
  if (S.tight && !sits && !wall) { S.tight = false; const o = row === ROW ? BACK : ROW, x2 = S.free(who, want, is.pose, range, others, o, of); if (!S.tight) { x = x2; row = o; } }
  return { kind: "floor", x, at: S.floor(x, sits, row), ...(row !== ROW ? { row } : {}), ...(wall ? { wall } : {}) };
}
/** half the length of an animal as high as a person's chest or higher, metres; 0 for everybody else */ const bulk = (S: Scene, who: string): number => { const h = S.alive(who) ? S.t.things?.find((q) => q.id === who)?.height ?? 0 : 0; return h > 0.75 ? h * 0.6 : 0; };
/** parts of a wall */
const WALL = /(?:^|-)(?:door|doorway|gate|window|blackboard|whiteboard|board|painting|picture|mirror|noticeboard|poster)$/;
/** water with nothing before it, as near as can be */
function clearWater(S: Scene, x: number): number { const l = S.L.placed.map((p) => ({ a: metres(p.x, BACK) - 0.5, b: metres(p.x + p.w, BACK) + 0.5 })), all = Array.from({ length: 23 }, (_, k) => -1.1 + k * 0.1), ok = all.filter((q) => l.every((r) => q < r.a || q > r.b)); return (ok.length ? ok : all).reduce((p, q) => (Math.abs(q - x) < Math.abs(p - x) ? q : p)); }
/** a seat on the side they come from, so that nobody climbs over a neighbour */
function ownSide(S: Scene, who: string, piece: string, kind: "sit" | "lie", from: Loc | undefined): Loc | null {
  const p = pieceAt(S.L, piece), l = p ? seatsOf(S.L, p.id, kind).filter((q) => ![...S.mem.seats].some(([w, at]) => at === q.at && w !== who)) : [], x = from && from.kind !== "off" ? from.x : from ? from.x : S.mem.home.get(who) ?? 0;
  if (l.length > 1 && !S.mem.seats.has(who)) S.mem.seats.set(who, l.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) - 0.01 ? b : a)).at); return S.seat(who, piece, kind);
}
/** how far behind the people on foot the water of a place lies */
const WATER_Z = -2.6, solid = (S: Scene) => /^(?:clay|retro3d)$/.test(S.t.template);
export function support(S: Scene, who: string, loc: Loc, is: Is, s: number) {
  if (hovers(S, who, loc, s)) return;
  // on a ladder, a trunk, a rope, under a limb: they come up to their place on it and stay there
  if (loc.kind === "hold") { const kind = holdsOf(S.told, S.place).get(loc.of!), on = kind ? `hold.${loc.of}` : loc.of, hangs = is.pose === "hang", top = is.pose === "stand" && kind === "ladder" ? LADDER_TOP - 0.55 : hangs ? 1.75 : /* (up a trunk one is seen to get somewhere) */ kind ? 1.45 : 2.05, rises = s > 0.05; if (rises && !S.sups.some((q) => q.who === who)) S.sup(who, 0, { by: "feet", move: "still" }); return void S.sup(who, s, hangs && kind !== "rope" ? { by: "hands", on, move: "grip", effort: 2 } : { by: hangs ? "hands" : "hands+feet", on, move: hangs ? "grip" : "climb", path: rises ? [{ t: S.T(s), at: [0, 0.95, 0] }, { t: S.T(Math.min(S.sec, s + 1 + (top - 0.95) * 1.3)), at: [0, top, 0] }] : [{ t: 0, at: [0, top, 0] }] }); }
  const had = S.sups.some((q) => q.who === who); if (isStep(loc)) return void S.sup(who, s, { by: is.pose === "sit" ? "seat" : "feet", on: loc.of, move: "still" });
  // (the first hold of a body counts from the beginning of the scene: before it they stand on their feet)
  if (!had && s > 0.05 && loc.kind !== "off" && (loc.kind !== "floor" || is.pose === "crawl")) S.sup(who, 0, { by: "feet", move: "still", ...(S.mem.tr.high?.left ? { on: "ground" } : {}) });
  if (loc.kind === "hang") S.sup(who, s, { by: "hands", on: loc.of, move: "grip", effort: 2 });
  else if (loc.kind === "in") { const top = onRoof(S, who, is); S.sup(who, s, { by: is.pose === "lie" ? "back" : /^(?:stand|kneel|crouch)$/.test(is.pose) && (top || isBoat(loc.of!)) ? "feet" : "seat", on: `${loc.of}.${top ?? S.place1(who, loc.of!)}`, move: "still", turn: { pitch: 0, yaw: 90 } }); }
  else if (loc.kind === "under") S.sup(who, s, is.pose === "lie" ? { by: "back", on: `${loc.of}.under`, move: "still", turn: { pitch: -90 } } : loc.huddle ? { by: "seat", on: `${loc.of}.under`, move: "still" } : { by: "hands+feet", on: `${loc.of}.under`, move: "crawl", turn: { pitch: 82 } });
  else if (loc.kind === "air" && flies(S, who, s, undefined, false)) return;
  else if (loc.kind === "air") { const f = S.mem.men.get(who)?.face ?? 1, y = S.mem.tr.high ? S.mem.tr.high.h + 1.3 : 2.35; S.sup(who, s, { by: "none", move: "glide", turn: { pitch: 80, yaw: 90 * f }, path: [{ t: S.T(s), at: [loc.x - 0.7 * f, y - 0.1, -0.2] }, { t: S.T((s + S.sec) / 2), at: [loc.x, y + 0.15, -0.2] }, { t: 1, at: [loc.x + 0.7 * f, y, -0.2] }] }); }
  else if (loc.kind === "swim" && S.mem.tr.wade && !/^(?:swim|float)$/.test(is.pose)) S.sup(who, s, { by: "feet", on: "pondbed", move: "still", turn: { pitch: 0, yaw: 90 * (S.mem.men.get(who)?.face ?? 1) }, path: [{ t: S.T(s), at: [loc.x, 0, WATER_Z] }] });
  else if (loc.kind === "swim" && S.mem.tr.wade) { const f = S.mem.men.get(who)?.face ?? 1, swims = is.pose === "swim", /* (a car the water carries stays upright and drifts by) */ car = VEHICLE.test(words(who).replace(/\d+$/, "")), far = swims || car && is.pose === "float" ? Math.min(1.1, (S.sec - s) * 0.22) : 0; S.sup(who, s, { by: "medium", move: swims ? "kick" : is.pose === "float" ? "paddle" : "still", turn: { pitch: swims ? 78 : /* (on the back, face to the sky) */ is.pose === "float" && !car ? -78 : 0, yaw: 90 * f }, path: [{ t: S.T(s), at: [loc.x - far * f, swims ? -0.12 : -0.03, WATER_Z] }, { t: 1, at: [loc.x + far * f, swims ? -0.12 : -0.03, WATER_Z] }] }); }
  // (each a little differently turned; who hangs head down does)
  else if (loc.kind === "swim" && S.mem.tr.adrift) { const f = S.mem.men.get(who)?.face ?? 1, k = [...S.mem.men.keys()].indexOf(who), over = is.pose === "hang", deep = S.mem.tr.adrift === "deep"; if (deep && /^(?:swim|float|fly)$/.test(is.pose)) { const others = [...S.mem.men.values()].filter((m) => m.who !== who && m.loc.kind === "swim"), g = others[0]?.face ?? f, d = Math.min(1, (S.sec - s) * 0.2), y = 0.85 + (k % 3) * 0.72; S.mem.men.get(who)!.face = g; return void S.sup(who, s, is.pose === "swim" ? { by: "medium", move: "kick", turn: { pitch: 78, yaw: 90 * g }, path: [{ t: S.T(s), at: [loc.x - d * g, y, -0.6 - 0.5 * (k % 2)] }, { t: 1, at: [loc.x + d * g, y + 0.12, -0.6 - 0.5 * (k % 2)] }] } : { by: "medium", move: "paddle", turn: { pitch: 8, yaw: 60 * g } }); } S.sup(who, s, { by: "medium", move: "still", turn: { pitch: over ? 168 : is.pose === "lie" ? 70 : TILT[k % 4], yaw: (over ? 30 : 50) * f } }); }
  // (overboard: in the water beyond the deck, which lies that much lower)
  else if (loc.kind === "swim" && S.mem.tr.mount) { const low = S.mem.tr.mount.part === "deck" ? 1.3 : 0.25, z = low > 1 ? -8 : -3.4; S.sup(who, s, { by: "medium", move: is.pose === "swim" ? "kick" : "paddle", turn: { pitch: 8, yaw: 90 * (S.mem.men.get(who)?.face ?? 1) }, path: [{ t: S.T(s), at: [loc.x * 1.5, -low - 0.95, z] }] }); }
  else if (loc.kind === "swim" && is.rel === "under") { const f = S.mem.men.get(who)?.face ?? 1, was = S.sups.some((q) => q.who === who && q.by === "medium" && q.t < S.T(s)); S.sup(who, s, { by: "medium", move: is.pose === "swim" ? "kick" : "paddle", turn: { pitch: is.pose === "swim" ? 80 : 14, yaw: 90 * f }, path: [{ t: S.T(s), at: [loc.x, was ? -0.55 : -2, -0.6] }, { t: 1, at: [loc.x + 0.3 * f, Math.max(-3.2, -(was ? 0.55 : 2) - (S.sec - s) * 0.7), -0.6] }] }); }
  else if (loc.kind === "swim") S.sup(who, s, { by: "medium", move: is.pose === "swim" ? "kick" : "paddle", turn: is.pose === "swim" ? { pitch: 78, yaw: 90 * (S.mem.men.get(who)?.face ?? 1) } : { pitch: 10 } });
  else if (loc.kind === "high" && loc.of === "farroof") S.sup(who, s, { by: "feet", on: "farroof", move: "still" });
  else if (is.pose === "crawl" && loc.kind === "floor") S.sup(who, s, { by: "hands+feet", move: "crawl", turn: { pitch: 82 } });
  else if (had && loc.kind !== "off") S.sup(who, s, { by: "feet", move: "still", ...(loc.of === "ground" || loc.of === "nearroof" ? { on: loc.of } : {}) });
}
/** on its roof, not in it: whoever lies, stands or kneels on what has one, and every animal there. Told alike by all who are up there: the first in the middle */
function onRoof(S: Scene, who: string, is: Is): string | undefined {
  const roofed = (v: Is, w: string) => v.rel === "on" && !!v.of && !!attrsOf(machineWords(v.of)).roof && (/^(?:lie|stand|kneel|crouch)$/.test(v.pose) || v.pose !== "ride" && S.alive(w)); if (!roofed(is, who)) return undefined;
  const up = [...S.mem.men.values()].filter((m) => m.who === who || m.loc.kind === "in" && m.loc.of === is.of && roofed(m.is, m.who)).map((m) => m.who), k = up.indexOf(who); return k > 0 ? `top${k + 1}` : "top";
}
/** whoever drives it in the story has the first seat, else whoever got in first; everybody keeps their seat */
export function place1(S: Scene, who: string, car: string): string { const l = S.mem.crew.get(car) ?? S.mem.crew.set(car, [...S.told.deeds.filter((d) => (/^(?:drive|row)$/.test(d.do) || d.do === "ride" && !/bus|train|tram|metro|plane|launch/.test(car)) && (d.end?.of === car || d.to === car || d.with === car)).flatMap((d) => S.who(d.who)), /* (what others drive keeps its first seat free) */ ...(/\b(?:bus|train|tram|metro|plane|launch|cng|taxi|rickshaw)\b/.test(car.replace(/-/g, " ")) ? [""] : [])].slice(0, 1)).get(car)!; if (!l.includes(who)) l.push(who); return l.indexOf(who) ? `seat${l.indexOf(who) + 1}` : "driver"; }
/** A leap from roof to roof: a run up to the very edge, over the gap through the air, down on the other side, and a few steps on. Whoever is after them comes to the edge and has to stop there. */
function overGap(S: Scene, who: string, s: number, was: Loc, loc: Loc, is: Is): boolean {
  const hi = S.mem.tr.high, edge = hi?.left?.[1]; if (!hi || edge === undefined || edge > 1 || was.x > edge || loc.x < hi.right[0]) return false; const m = S.mem.men.get(who)!, T = (x: number) => S.floor(x, false, TOP), RUNUP = 1.05, from = Math.max(-1.55, edge - 0.12 - RUNUP), secs = ((edge - 0.12 - from) * 358) / RUN;
  s = Math.min(Math.max(s, secs + 0.35), S.sec - 1.6); const others = [...S.mem.men.values()].filter((o) => o !== m && o.loc.kind === "high").map((o) => o.who), there = others.map((w) => S.mem.men.get(w)!).filter((o) => o.loc.x > hi.right[0]);
  // (whoever is over there already makes room for them)
  for (const o of there) if (o.loc.x < 1.55 && (o.is.pose === "stand" || o.is.pose === "gone") && there.length < 2) { const x0 = o.loc.x; o.loc = { ...o.loc, x: 1.6, at: T(1.6) }; if (evAt(S.keys[o.who], S.T(s)) || x0 === 1.6) S.keys[o.who] = (S.keys[o.who] ?? []).map((k) => (k.at === T(x0) ? { ...k, at: T(1.6) } : k)); else S.key(o.who, Math.max(0.05, s - 0.4), { at: T(1.6), pose: "stand", walk: true } as ActorKey); }
  const end = S.free(who, there.length ? hi.right[0] + 0.22 : 1.25, is.pose, [hi.right[0] + 0.2, 1.62], others, TOP), land = there.some((o) => Math.abs(o.loc.x - hi.right[0] - 0.34) < 0.45) ? end : Math.min(hi.right[0] + 0.34, end), a = s - secs, /* (past whoever stands on the way, a step farther back) */ row = others.some((w) => S.mem.men.get(w)!.loc.x < edge) ? TOP - 80 : TOP, R = (x: number) => S.floor(x, false, row); m.face = 1;
  // (whoever has been running comes into the picture running; whoever stood there goes back for the run first)
  const runs = goings(S.told, S.o.rec).some((g) => g.by === "run" && S.who(g.who).includes(who) && S.at(g.a) <= s + 0.05 && S.at(g.b) >= -0.05); if (runs) S.key(who, 0, { at: a > 0.35 ? "off" : `@-140,${row}`, face: 1, pose: "stand" } as ActorKey);
  if (runs) { const t0 = Math.max(0.02, a - 0.45); S.key(who, t0, { at: `@-140,${row}`, by: "cut", face: 1, pose: "stand" } as ActorKey); S.key(who, t0 + 0.04, { at: R(edge - 0.12), face: 1, pose: "stand", walk: true, by: "run" } as ActorKey); s = t0 + 0.04 + (px(edge - 0.12, TOP) + 140) / RUN; }
  else { if (Math.abs(was.x - from) > 0.15 && a > 0.7) S.key(who, Math.max(0.05, a - 0.65), { at: R(from), face: 1, pose: "stand", walk: true } as ActorKey); S.key(who, a, { at: R(edge - 0.12), face: 1, pose: "stand", walk: true, by: "run" } as ActorKey); }
  S.key(who, s, { at: T(land), face: 1, pose: "stand", by: "leap" } as ActorKey); if (end > land + 0.1) S.key(who, s + 0.69, { at: T(end), face: 1, pose: S.pose(who), walk: true, by: "run" } as ActorKey); m.loc = { ...loc, x: end, at: T(end) }; /* (over there they turn round, out of breath: is anybody coming after them?) */ if (runs && s + 1.15 < S.sec - 0.2) { S.key(who, s + 1.15, { face: -1, pose: "leanIn", mood: "nervous" } as ActorKey); m.face = -1; } S.sup(who, s, { by: "feet", on: "ground", move: "still" }); /* (as high as the roofs all the way over) */ S.support(who, m.loc, is, s + 0.62);
  S.keys[who] = S.keys[who].filter((k) => !(k.face === -1 && k.at === undefined && k.t < S.T(s + 0.9)));
  // whoever ran after them stops short at the edge
  for (const g of S.told.deeds) { if (!/^(?:run|follow)$/.test(g.do) || !g.to || !S.isOne(g.to) || !S.who(g.to).includes(who) || S.at(g.at) > s || g.at.s < S.a.s - 5) continue; const h = S.who(g.who)[0], H = S.mem.men.get(h); if (!H || h === who || H.loc.kind !== "high" || H.loc.x > edge || S.told.deeds.some((d) => S.who(d.who).includes(h) && d.do === "jump" && S.C.at(d.at).scene === S.i)) continue; const t = Math.min(s + 0.25, S.sec - 1.2), x = edge - 0.42; H.loc = { ...H.loc, x, at: T(x) }; H.face = 1; S.keys[h] = [{ t: 0, at: "off", face: 1, pose: "stand", mood: "angry" } as ActorKey]; S.key(h, t, { at: `@-140,${TOP}`, by: "cut", face: 1, pose: "stand" } as ActorKey); S.key(h, t + 0.04, { at: T(x), face: 1, pose: "stand", walk: true, by: "run" } as ActorKey); const stop = t + 0.04 + (px(x, TOP) + 140) / RUN; if (stop < S.sec - 0.2) S.key(h, stop, { pose: "startled", mood: "shock" }); if (stop + 0.7 < S.sec) S.key(h, stop + 0.7, { pose: "leanIn", mood: "angry" }); }
  return true;
}
/** Off the edge and down into the water: up a little, over, under for a moment, and up again to swim or to float; whoever is said to go under goes on down. */
function plunge(S: Scene, who: string, is: Is, s: number, was: Loc, loc: Loc): boolean {
  const { tr } = S.mem, z = tr.wade ? WATER_Z : -0.6, y0 = was.kind === "air" ? 2.2 : was.kind === "high" ? (tr.high?.h ?? 2) + 0.95 : was.kind === "seat" || was.kind === "in" ? 1.35 : 0.95, f = (Math.abs(loc.x - was.x) > 0.1 ? Math.sign(loc.x - was.x) : S.mem.men.get(who)!.face) as 1 | -1, x1 = Math.abs(loc.x - was.x) > 0.3 ? loc.x : was.x + 0.5 * f, a = Math.max(0.05, Math.min(s, S.sec - 1.4)), T = 0.35 + Math.sqrt(y0 / 4.9); if (!S.sups.some((q) => q.who === who)) S.sup(who, 0, { by: "feet", move: "still" });
  loc.x = x1; S.mem.men.get(who)!.face = f; S.key(who, a, { at: S.floor(x1, false), by: "leap", pose: "stand", face: f } as ActorKey);
  S.sup(who, a, { by: "none", move: "still", turn: { pitch: [{ t: S.T(a), v: 0 }, { t: S.T(a + T), v: 118 }] as never, yaw: 90 * f }, path: [{ t: S.T(a), at: [was.x, y0, was.kind === "air" ? z : (z + 0.2) / 2] }, { t: S.T(a + T * 0.38), at: [was.x + (x1 - was.x) * 0.45, y0 + 0.3, z * 0.8] }, { t: S.T(a + T), at: [x1, tr.wade ? -0.15 : -0.7, z] }] });
  const word = SPLASH[S.t.language === "bn" ? "bn" : "en"]; S.fx.push({ t: S.T(a + T * 0.95), text: word, at: S.floor(x1, false, BACK) }); S.shakes.push(S.T(a + T)); S.support(who, loc, is, a + T); return true;
}
/** from here to there, the way the deed says */
export function move(S: Scene, who: string, is: Is, s: number, others: string[], deed?: Deed) {
  S.soon = s; const m = S.mem.men.get(who)!, was = m.loc, wasPose = m.is.pose; if (deed && is.pose === "stand" && /^(?:run|follow)$/.test(deed.do) && (doneOf(S).has((deed as D).n) || was.kind === "off" && chaseOf(S, who, deed as D, s))) { m.is = is; return; } let loc = S.locate(who, is, was, others, deed);
  // (whoever comes in running runs across the picture, not to their old corner of it)
  if (was.kind === "off" && loc.kind === "floor" && !is.of && deed?.do === "run") { const { x, row } = runEnd(S, who, was.x > 0 ? -1 : 1, others, ROW); loc = { kind: "floor", x, at: S.floor(x, false, row), ...(row === BACK ? { row } : {}) }; } m.loc = loc; m.is = is; const D = deed?.do, moved = loc.at !== was.at;
  // (whoever stands before that door or window makes room)
  if (loc.wall && moved) for (const w of others) { const o = S.mem.men.get(w); if (w === who || !o || o.loc.kind !== "floor" || (o.loc.row ?? ROW) !== ROW || o.is.pose !== "stand" || Math.abs(o.loc.x - loc.x) > 0.55) continue; S.tight = false; const from = o.loc, x = S.free(w, loc.x + (o.loc.x < loc.x ? -0.7 : 0.7), "stand", [-1.3, 1.3], others); if (S.tight || Math.abs(x - loc.x) < 0.5) { S.tight = false; continue; } o.loc = { ...from, x, at: S.floor(x, false) }; walkTo(S, w, Math.max(0.05, s - 0.2), from, o.loc, false, []); }
  if (loc.kind === "off" && was.kind === "off") return;
  if ((loc.kind === "air" || loc.kind === "off" && !/^(?:run|follow)$/.test(`${D}`) && (was.kind === "air" || isUp(was) || D === "jump")) && flies(S, who, s, was, loc.kind === "off")) return;
  if (loc.kind === "off") { const f = loc.x > 0 ? 1 : -1; if (was.kind === "in") return; m.face = f; walkTo(S, who, s, was, loc, D === "run" || D === "follow", others); if (!isStep(was)) S.support(who, loc, is, Math.min(s, S.sec - 1.3)); return; }
  if (moved && was.kind !== "seat" && loc.kind !== "seat" && Math.abs(loc.x - was.x) > 0.1) m.face = loc.x > was.x ? 1 : -1;
  // (to a saddle they walk first, and sit when they are there)
  if (loc.kind === "in" && was.kind === "floor" && Math.abs(loc.x - was.x) > 0.5 && s > 0.9) S.key(who, s - 0.85, { at: S.floor(loc.x + (was.x < loc.x ? -0.35 : 0.35), false), face: was.x < loc.x ? 1 : -1, pose: "stand", walk: true } as ActorKey);
  const by = S.mem.tr.adrift ? undefined : isStep(loc) || isStep(was) ? (D === "run" || D === "follow" ? "run" : undefined) : D === "jump" ? "leap" : wasPose === "hang" || deed === undefined && was.kind === "hang" || loc.kind === "on" ? "pulled" : D === "climb" || (was.kind === "in" && loc.kind === "high") || (was.kind === "high" && loc.kind === "in") ? "climb" : D === "run" || D === "follow" ? "run" : was.kind === "hang" || loc.kind === "hang" ? "leap" : undefined;
  // (off the steps, off a table, off a chair they go headlong, and lie where they land: nobody walks down to lie down)
  if ((D === "fall" || D === "slip") && moved && is.pose === "lie" && loc.kind === "floor" && (isStep(was) || isUp(was) || was.kind === "seat")) { const side = isStep(was) ? Math.sign(loc.x - was.x) || -1 : was.x > 0.4 ? -1 : was.x < -0.4 ? 1 : m.face, x = Math.max(-0.95, Math.min(0.95, was.x + side * (isStep(was) ? 1.25 : 0.75))); m.loc = { kind: "floor", x, at: S.floor(x, false) }; m.face = side as 1 | -1; S.sup(who, s, { by: "feet", move: "still" }); S.key(who, s, { at: m.loc.at, by: "leap", pose: S.pose(who), face: m.face } as ActorKey); S.support(who, m.loc, is, s + 0.6); return; }
  const walk = !by && moved && (was.kind === "floor" || was.kind === "off" || was.kind === "high") && loc.kind !== "in" && loc.kind !== "hang" && loc.kind !== "swim";
  if (moved && (walk || by === "run") && loc.kind !== "on" && loc.kind !== "under" && loc.kind !== "hold" && was.kind !== "hold" && !isUp(loc) && !isUp(was)) { m.face = loc.x > was.x ? 1 : -1; const s0 = early(S, who, s, was, loc, by === "run"); const there = walkTo(S, who, s0, was, loc, by === "run", others);
    // (from under something they crawl out, and get up when they are out)
    if (was.kind === "under" && there < S.sec - 0.4) { S.sup(who, s0, { by: "hands+feet", move: "crawl", turn: { pitch: 82 } }); S.support(who, loc, is, there); return; }
    if (!isStep(was) && !isStep(loc)) S.support(who, loc, is, s0); return; }
  if (loc.kind === "hold" && moved) { const near = was.kind === "floor" && Math.abs(was.x - loc.x) < 0.25, there = near || was.kind !== "floor" && was.kind !== "off" ? s : walkTo(S, who, Math.max(0.05, s - 1.2), was, { kind: "floor", x: loc.x, at: loc.at }, D === "run", others); if (near) S.key(who, s, { at: loc.at }); S.key(who, Math.min(there, S.sec - 0.5), { pose: "stand", face: 1 }); m.face = 1; S.support(who, loc, is, Math.min(there, S.sec - 0.5)); return; }
  if (was.kind === "hold" && moved && loc.kind === "floor") { S.sup(who, s, { by: "feet", move: "still" }); if (Math.abs(loc.x - was.x) > 0.3) walkTo(S, who, s + 0.6, { ...was, kind: "floor" }, loc, D === "run", others); return; }
  if (loc.kind === "swim" && !S.mem.tr.adrift && moved && /^(?:jump|fall|slip|push|other|undefined)$/.test(`${D}`) && /^(?:floor|seat|high|air|in|hold)$/.test(was.kind) && plunge(S, who, is, s, was, loc)) return;
  // up onto a piece and down from it: on foot to its side, then up
  if (moved && (isUp(loc) || isUp(was)) && D !== "jump") { const foot = footOf(S, isUp(loc) ? loc : was, isUp(loc) ? was.x : loc.x), [fx] = spotOf(S, { ...loc, at: foot }); if (isUp(loc)) { const near = was.kind === "floor" && Math.abs(was.x - loc.x) < 0.4, s0 = near ? s : walkTo(S, who, Math.max(0.05, s - 1.4), was, { kind: "floor", x: metres(fx), at: foot }, D === "run", others) + 0.05; S.key(who, Math.min(s0, S.sec - 0.6), { at: loc.at, by: "climb", pose: S.pose(who), face: m.face } as ActorKey); } else { S.key(who, s, { at: foot, by: "climb", pose: "stand", face: m.face } as ActorKey); if (loc.kind === "floor" && Math.abs(loc.x - was.x) > 0.5 && s + 1 < S.sec - 0.4) walkTo(S, who, s + 0.95, { kind: "floor", x: metres(fx), at: foot }, loc, D === "run", others); } S.support(who, loc, is, s); return; }
  if (was.kind === "hang" && by === "pulled") {
    s = Math.max(0.05, s - 0.5);
  }
  if (by === "leap" && was.kind === "high" && loc.kind === "high" && overGap(S, who, s, was, loc, is)) { if (deed) doneOf(S).add((deed as D).n); return; }
  S.key(who, s, { ...(moved ? { at: loc.at } : {}), pose: S.pose(who), ...(moved ? { face: m.face } : {}), ...(by && moved ? { by, ...(by === "run" ? { walk: true } : {}) } : walk ? { walk: true } : {}) } as ActorKey); if (loc.kind === "on") { const k = S.keys[who].at(-1)!; k.pose = "stand"; S.key(who, Math.min(S.sec * 0.98, s + 0.95), { pose: S.pose(who) }); } S.support(who, loc, is, by === "pulled" ? s + 0.15 : s);
  // (over an edge they first come up on their knees, and sit down when they are up)
  if (was.kind === "hang" && /^(?:sit|lie)$/.test(is.pose) && s + 2.4 < S.sec - 0.3) { const k = S.keys[who].at(-1)!; k.at = S.floor(loc.x, false, TOP); k.pose = "kneel"; S.key(who, s + 2.3, { at: loc.at, pose: S.pose(who) }); }
}
