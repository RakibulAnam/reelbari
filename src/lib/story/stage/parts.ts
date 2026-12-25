import type { Shot, StepKind, StepPart } from "../../../remotion/stage/types";
import { pieceId } from "../../studio/brief";
import { makes, PLACE, toolFor } from "../move";
import type { After, Move, Path } from "../types";
import type { Scene } from "./scene";
import { near } from "./together";
import { holderOf, inHand, isBig, isShade, work, type D } from "./tools";

/**
 * A DEED PLAYED FROM ITS PARTS (move.ts): one player for every movement, whether the record says the parts of a deed nobody foresaw or a
 * named verb brings its own. Limb, path, place, force and number become small steps, which both engines draw; what is true of the thing
 * afterwards becomes a key on the thing. No list of special moves: a verb is a row of parts, nothing more.
 */
const KIND: Record<Path, StepKind> = { press: "press", hold: "hold", rub: "wipe", tap: "tap", strike: "strike", pull: "pull", push: "push", tear: "tear", join: "join", turn: "turn", tilt: "tilt", scoop: "scoop", shake: "shake", wave: "wave", lift: "lift", lower: "lower", point: "reach", strum: "strum", blow: "hold" };
/** how often when nobody says it, and how long one time lasts */
const TIMES: Partial<Record<Path, [number, number]>> = { tap: [4, 0.42], strike: [2, 0.85], scoop: [2, 1.1], shake: [3, 0.45], wave: [3, 0.6], join: [4, 0.5], strum: [5, 0.45], turn: [3, 0.6], rub: [4, 0.45], press: [2, 0.6], lift: [1, 1], lower: [1, 1] };
const AIR: Partial<Record<Path, string>> = { wave: "self.wave", join: "self.front", shake: "self.front", strum: "self.front", scoop: "down", lower: "self.front", lift: "self.front", rub: "self.front", turn: "self.front", tap: "ahead", strike: "ahead", tear: "self.front", tilt: "self.front", press: "self.front", hold: "self.front", push: "ahead", pull: "ahead", point: "ahead" };

/** a thing with no place of its own in the story: only the deed names it */
export const nowhere = (S: Scene, d: D): boolean => !!d.with && !(d.with in S.o.rec.things) && !S.isOne(d.with) && !S.told.holds.some((h) => h.v.thing === d.with) && !!S.drawn(d.with);
/** the chin, the hands, the hair given as if it were a thing: a place on the own body (two palms against each other: joined and rubbed) */
export const onBody = (d: D, mv: Move, /** they have it in their hand already */ mine = false): Move => { const p = d.to ? PLACE[d.to.split("-").pop()!] : undefined; return !p ? /* (somebody or something else is named: that is where the hand goes, whatever part of the own body the record gives) */ d.to && d.to !== d.who && !mine && /^hands?$/.test(mv.by) && /^own\b/.test(mv.at ?? "") && /^(?:rub|tap|press|turn|strike|push|pull|strum)$/.test(mv.path) ? { ...mv, at: d.to } : mv : /^hands?$/.test(p) && mv.by === "hands" && /^(?:rub|press|hold)$/.test(mv.path) ? { ...mv, path: "join", at: undefined, force: "soft" } : { ...mv, at: `own ${p}` }; };

/** plays one movement; false: there is nothing here to play it with */
export function playMove(S: Scene, who: string, d: D, mv: Move, s: number, till0: number): boolean {
  const m = S.mem.men.get(who); if (!m) return false; const { sec } = S, [n0, len0] = TIMES[mv.path] ?? [1, 1.4], hard = mv.force === "hard", soft = mv.force === "soft", len = len0 * (soft ? 1.35 : hard ? 0.85 : 1), amount = soft ? 0.6 : hard ? 1.35 : 1;
  // where: a place on the own body or on somebody's, a thing, a way
  const [a, b] = (mv.at ?? "").split(" "), body = a === "own" || !a ? undefined : S.isOne(a) ? S.who(a)[0] : undefined, person = body && body !== who && S.mem.men.get(body)?.loc.kind !== "off" ? body : undefined, thing0 = a && a !== "own" && !body && !/^(?:up|down|ahead|aside)$/.test(a) ? a : undefined, extra = toolFor(d), lent = extra && !inHand(S, who, s) ? S.drawn(extra) : undefined, tool = lent ?? S.drawn(d.with), held = inHand(S, who, s), mine = thing0 && holderOf(S, thing0, s) === who, under = thing0 && !mine && S.x(thing0) === undefined ? S.told.lies[thing0]?.find((l) => S.at(l.a) <= s + 0.05 && S.at(l.b) > s - 0.05)?.v.of : undefined, reachable = thing0 && !mine && (S.x(thing0) !== undefined || S.drawn(thing0) || under && S.x(under) !== undefined);
  const them = person ?? (!a && d.to && S.isOne(d.to) && S.who(d.to)[0] !== who ? S.who(d.to)[0] : undefined), goal = them && S.mem.men.get(them)?.loc.kind !== "off" ? `${them}.${b ?? (mv.by === "foot" ? "knee" : "shoulder")}` : a === "own" ? `self.${b ?? "front"}` : /^(?:up|down|ahead)$/.test(a) ? a : a === "aside" ? "self.wave" : mine ? "self.front" : reachable ? S.drawn(thing0) ?? pieceId(under && S.x(under) !== undefined ? under : thing0!) : undefined;
  if (them && mv.by !== "foot" && (m.is.pose === "lie" || S.mem.men.get(them)!.is.pose === "lie")) return false; // (one of the two lies: the common row brings the hand there)
  const via = mine && tool && S.drawn(thing0) === tool && /^(?:scoop|strike|push|pull|point)$/.test(mv.path), /* (a hand at the own head is at its side, not in the air over it) */ target = via ? AIR[mv.path]! : mv.path === "join" && goal === "ahead" ? "self.front" : goal === "self.head" && /^(?:rub|tap|press)$/.test(mv.path) && mv.by === "hand" ? "self.hair" : goal ?? (thing0 && /^(?:rub|tap|press|strike|push|hold)$/.test(mv.path) ? "ahead" : AIR[mv.path] ?? "ahead"), long = !mv.n && TIMES[mv.path] && mv.path !== "strike" ? Math.min(till0, sec) - s : 0, /* (what nobody counts goes on until the next deed) */ n = Math.max(1, Math.min(8, mv.n ?? (n0 > 1 ? Math.max(n0, Math.round(long / len)) : 1))), start = mv.path === "strike" ? Math.max(0.02, s - 0.6 * len) : s, end = Math.min(sec, Math.max(start + 0.5, Math.min(till0, start + (TIMES[mv.path] ? Math.max(long, n * len) : 2.4)))), dur = end - start, fits = Math.max(1, Math.min(n, Math.round(dur / (len * 0.75))));
  if (them) { S.turn(who, them, Math.max(0, s - 0.45)); const blow = mv.path === "strike", gap = mv.by === "foot" ? 0.86 : blow ? 0.74 : 0.56, me = S.mem.men.get(who)!, x = S.x(them)!; near(S, who, them, s, gap); /* (a blow needs room: one step back when they stand too close) */ if (blow && me.loc.kind === "floor" && me.is.pose === "stand" && s > 0.6 && Math.abs(me.loc.x - x) < gap - 0.08) { const to = x + (me.loc.x > x ? gap : -gap); if (Math.abs(to) < 1.35) { me.loc = { ...me.loc, x: to, at: S.floor(to, false, me.loc.row ?? 1610) }; S.key(who, Math.max(0.02, s - 1), { at: me.loc.at, face: me.face } as never); } } } else if (reachable) S.turn(who, thing0, Math.max(0, s - 0.45));
  if (mv.by === "head" || mv.by === "body") { S.step(who, start, Math.min(dur, mv.path === "tilt" || mv.path === "lower" ? 1.6 : dur), { do: KIND[mv.path] === "hold" ? "lower" : KIND[mv.path], part: mv.by === "head" ? "head" : "back", amount, n: mv.path === "tap" ? Math.min(3, fits) : fits, ...(them || reachable ? { target } : {}) }); return true; }
  if (mv.by === "mouth") { S.key(who, Math.max(0, s - 0.3), { pose: S.pose(who, "leanIn") }); if (end < sec - 0.3) S.key(who, end, { pose: S.pose(who) }); S.step(who, Math.max(0, s - 0.35), Math.min(1.6, sec - s + 0.35), { do: "look", target: goal ?? "ahead" }); return true; }
  // which hand: the one with the thing it is done with; the other one when it holds something that has no part in it
  if (lent) { S.key(who, Math.max(0, s - 0.5), { hold: lent }); if (end < sec - 0.2) S.key(who, end, { hold: null as never }); } const uses = lent || tool && (tool === S.drawn(held) || nowhere(S, d)) || mine && S.drawn(thing0) === S.drawn(held), part: StepPart = mv.by === "foot" ? "foot" : mv.by === "hands" || mv.path === "tear" || mv.path === "join" ? "graspers" : held && !uses || mine && mv.path !== "tilt" && mv.path !== "shake" && mv.path !== "wave" && mv.path !== "lift" ? "grasper2" : "grasper", withs = tool && uses && part !== "foot" ? { with: tool } : {};
  if (mine && isBig(S, thing0) && part === "graspers" && mv.path === "hold") return false;
  const step = { do: KIND[mv.path], part, target, ...withs, amount: mv.path === "hold" ? 0 : mv.path === "rub" ? 0.5 * amount * (soft ? 1 : 1.2) : mv.path === "press" || mv.path === "turn" ? fits : amount, n: fits };
  if (mv.path === "strike") S.step(who, start, dur, step); else work(S, who, s, end, step);
  if (goal && !goal.startsWith("self.")) S.step(who, Math.max(0, s - 0.4), Math.max(0.3, dur), { do: "look", target: them ?? target }); else if (mine) S.step(who, s, Math.max(0.3, dur), { do: "look", target: "down" });
  if (them) felt(S, them, who, mv, s); return true;
}
/** whoever is struck feels it: thrown back and startled; a tap makes them look round */
function felt(S: Scene, them: string, who: string, mv: Move, s: number): void {
  const m = S.mem.men.get(them)!; if (mv.path !== "strike" && !(mv.path === "push" || mv.path === "pull") || mv.force === "soft") { S.step(them, s + 0.25, 1, { do: "look", target: who }); return; }
  S.key(them, s, { mood: "shock" }); if (m.is.pose === "stand") { S.key(them, s, { pose: S.pose(them, "startled") }); if (s + 1.2 < S.sec) S.key(them, s + 1.2, { pose: S.pose(them) }); } S.step(them, s, 0.7, { do: "tilt", part: "back", amount: -0.7, n: 1 }); if (mv.force === "hard" || mv.by === "foot") S.shakes.push(S.T(s));
}

const TOOL: [RegExp, Move][] = [[/spade|shovel|hoe|kodal|trowel|ladle/, { by: "hands", path: "scoop", at: "down", n: 3 }], [/hammer|axe|pickaxe|mallet|machete|dao/, { by: "hand", path: "strike", n: 3 }], [/broom|mop|brush|rag|cloth|rake|saw|iron|sponge|needle/, { by: "hand", path: "rub" }], [/rope|net|line/, { by: "hands", path: "pull" }], [/wrench|spanner|screwdriver|key|wheel/, { by: "hand", path: "turn" }]];
const PLAYS: [RegExp, Move][] = [[/guitar|sitar|violin|ektara|dotara|ukulele|banjo|lute|sarod/, { by: "hand", path: "strum", at: "own belly", n: 7 }], [/drum|dhol|tabla|piano|keyboard|harmonium|xylophone|bongo/, { by: "hands", path: "tap", n: 8 }], [/flute|whistle|trumpet|bugle|shehnai|harmonica|horn/, { by: "hands", path: "hold", at: "own mouth" }], [/card|chess|carrom|ludo|domino|dice|marble/, { by: "hand", path: "tap", n: 2, force: "soft" }], [/bell/, { by: "hand", path: "shake" }]];
const on = (at: string | undefined, mv: Move): Move => ({ ...mv, ...(mv.at || !at ? {} : { at }) });
/** the parts a named verb brings with it; undefined: it has a row of its own */
export function preset(S: Scene, who: string, d: D, s: number): Move | undefined {
  const them = d.to && S.isOne(d.to) && S.who(d.to)[0] !== who ? d.to : undefined, thing = d.to && !S.isOne(d.to) ? d.to : undefined, id = `${d.with ?? ""} ${thing ?? ""}`, has = (x: string | undefined) => !!x && holderOf(S, x, s) === who;
  switch (d.do) {
    case "cut": return on(thing ?? (has(d.with) ? undefined : d.with), { by: "hand", path: "rub", n: 5, force: "hard" });
    case "cook": return on(thing, { by: "hand", path: "turn", n: 4 });
    case "work": return TOOL.map(([r, mv]) => (r.test(id) ? on(thing, mv) : undefined)).find(Boolean) ?? on(thing, { by: "hands", path: "rub" });
    case "play": { const p = PLAYS.find(([r]) => r.test(id))?.[1]; return p ? on(thing ?? d.with, p) : id.trim() ? undefined : { by: "body", path: "shake", n: 3 }; }
    case "kick": return them ? { by: "foot", path: "strike", at: `${them} belly`, n: 1, force: "hard" } : undefined;
    case "hit": return them ? { by: "hand", path: "strike", at: `${them} ${d.part === "head" ? "cheek" : "chest"}`, n: 1, force: "hard" } : thing ? { by: "hand", path: "strike", at: thing, n: 3 } : undefined;
    case "blow": return /whistle|flute|trumpet|horn|conch/.test(id) ? { by: "hands", path: "hold", at: "own mouth" } : undefined;
    case "nod": return { by: "head", path: "tap", n: 2 };
    case "open": return has(d.with ?? thing) && !isShade(d.with ?? thing) ? { by: "hands", path: /letter|envelope|packet|parcel|gift|wrapper/.test(id) ? "tear" : "turn", at: d.with ?? thing, n: 2 } : undefined;
  }
  return undefined;
}
/** deeds that say no more than that a limb is at work: the parts the record gives go before the common row */
export const LOOSE = /^(?:other|touch|wipe|hit|kick|work|cook|cut|play|turn|nod|push|pull|bend|blow|write|reach|lift|wave|dance|point|open|shout)$/;

/** what is true of things from a deed on, also of one in an earlier scene: keys on the thing itself, in every scene it is seen in */
const MAKES: Partial<Record<D["do"], After>> = { cut: "cut", write: "written", open: "open", close: "closed" };
export function aftersOf(S: Scene): NonNullable<Shot["setKeys"]> {
  const out = new Map<string, NonNullable<Shot["setKeys"]>>(); for (const d of S.told.deeds) {
    const s = S.at(d.at); if (s > S.sec) continue; const jug = d.move ? d.move.path === "tilt" && /hand/.test(d.move.by) : d.do === "other" && /\b(?:pours?|pouring|empties)\b/.test(d.how ?? ""), from = jug && s >= 0 ? S.drawn(holderOf(S, d.with, s) ? d.with : inHand(S, S.who(d.who)[0], s)) : undefined;
    if (from) { const l = out.get(from) ?? []; out.set(from, [...l, { t: S.T(s + 0.35), piece: from, after: "pour" }, { t: S.T(s + 2), piece: from, after: d.after === "empty" ? "empty" : "closed" }]); continue; } const after = d.after ?? (d.do === "other" && d.how ? makes(d.how) : MAKES[d.do]); if (!after) continue;
    const to = [d.to, d.move?.at?.split(" ")[0]].find((x) => x && !S.isOne(x) && S.drawn(x)), id = after === "empty" || after === "lit" && !to ? d.with ?? to : to ?? (after === "cut" || after === "written" ? undefined : d.with), thing = S.drawn(id); if (!thing || (d.do === "open" || d.do === "close") && S.L.placed.some((p) => p.id === pieceId(id!) && !p.thing)) continue;
    const l = out.get(thing) ?? [], key = { t: S.T(Math.max(0, s + (s > 0 ? 0.35 : 0))), piece: thing, after }; if (s <= 0) out.set(thing, [{ ...key, t: 0 }]); else out.set(thing, [...l, key]);
  }
  return [...out.values()].flat().slice(0, 8);
}
