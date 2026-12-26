import { OVERHEAD } from "../kinds"; import { GROUND } from "../repair";
import { ROLLS, ROLLY, SINKING } from "../rules";
import { isWorn, wornKindOf } from "../../../remotion/stage/worn";
import type { Step } from "../../../remotion/stage/types";
import { layPoint } from "../../../remotion/stage/steps";
import { pieceId } from "../../studio/brief";
import { before, nowOf } from "../play";
import type { Mark } from "../types";
import { acting, feelsOf, onlooking, resting } from "./face";
import { guess, toolFor } from "../move";
import { bodyGoal } from "../goals";
import { drape, holdTrue } from "./hold";
import { groupOf, type Scene } from "./scene";
import { pieceAt, words } from "./spots";
import { LOOSE, nowhere, onBody, playMove, preset } from "./parts";
import { withSomebody } from "./together";
import { busy, freeTill, holderOf, inHand, isBig, isShade, work, type D } from "./tools";
/** Every deed with hands, things and other people (STORY 5.4). Reads no words of the script. */
const PHONE = /(?<!micro|mega|gramo|head|ear)phone|mobile|tablet/, SKY = /^(?:(?:the-)?(?:sky|moon|new-moon|crescent|stars?|sun|clouds?|ceiling|heaven|kite|plane))$/, INSIDE = /jacket|coat|pocket|bag\b/;
const BASIN = /(?:^|-)(?:sink|basin|washbasin|tap|tube-?well|bucket|tub)$/, DRY = /towel|gamchha|cloth|rag|napkin/, RUB = /\b(?:wash|rins|rub|scrub|lather|soap|clean)/;
/** where a deed on one's own body goes */
const OWN: Record<string, string> = { head: "forehead", mouth: "mouth", back: "back", foot: "knee", hand: "chest", hands: "chest" };
/** stages one deed; false: it is not one of these */
export function handsAct(S: Scene, who: string, d: D, s: number): boolean {
  const m = S.mem.men.get(who); if (!m || m.loc.kind === "off" || m.loc.kind === "hang") return false;
  const { sec } = S, pre = Math.max(0, s - 0.4), to = d.to && S.isOne(d.to) ? S.who(d.to)[0] : undefined, thing = S.drawn(d.with) ?? (to ? undefined : S.drawn(d.to)), at = d.to && !to ? S.drawn(d.to) ?? pieceId(d.to) : undefined, till = Math.min(freeTill(S, who, s), s + 2.6), own = !d.to || to === who;
  const full = () => { S.rungs[d.n] = "a"; return true; }, go = (x: Omit<Step, "t" | "d" | "who">) => work(S, who, s, till, { part: "grasper", ...x }), hand = (a: number, len: number, x: Omit<Step, "t" | "d" | "who">) => S.step(who, a, Math.max(0.3, Math.min(sec - a, len)), { part: "grasper", ...x }), /** the hand that is free */ spare = inHand(S, who, s) ? "grasper2" as const : "grasper" as const, pose = (act: string, end = till) => { S.key(who, Math.max(0, s - 0.3), { pose: S.pose(who, act) }); if (end < sec - 0.3) S.key(who, end, { pose: S.pose(who) }); };
  // a thing the record names in this deed only: it is in their hand from just before, and stays there
  if (nowhere(S, d) && !inHand(S, who, s)) S.key(who, Math.max(0, s - 0.6), { hold: S.drawn(d.with) });
  const mv = d.move && !/\byawn/i.test(d.how ?? "") /* (a yawn takes the whole body, not a hand) */ && onBody(d, d.move, !!d.to && holderOf(S, d.to, s) === who); if (mv && (LOOSE.test(d.do) || mv !== d.move) && playMove(S, who, d, mv, s, till)) return full(); const own0 = preset(S, who, d, s); if (own0 && playMove(S, who, d, own0, s, till)) return full();
  if (d.to && d.to !== who) S.turn(who, d.to, Math.max(0, s - 0.45)); if (to && to !== who && (handInHand(S, who, to, d, s) || withSomebody(S, who, to, d, s))) return true;
  // hands and what is in them are washed over the basin somebody stands at: both hands, rubbing, the eyes on them
  const basin = BASIN.test(d.to ?? "") ? d.to : S.told.is[groupOf(who, S.o.rec)]?.find((x) => S.at(x.a) <= s + 0.05 && S.at(x.b) > s + 0.05 && BASIN.test(x.v.of ?? ""))?.v.of;
  if (basin && S.x(basin) !== undefined && /^(?:touch|wipe|other|work|clean)$/.test(d.do) && !DRY.test(d.with ?? "") && (d.with || /hands?/.test(d.part ?? "") || RUB.test(d.how ?? ""))) { go({ do: "wipe", part: "graspers", target: "self.front", amount: 0.22 }); S.step(who, pre, till - pre, { do: "look", target: S.drawn(basin) ?? pieceId(basin) }); return full(); }
  switch (d.do) {
    case "laugh": case "cry": { const now = (v: string) => feelsOf(S.told, groupOf(who, S.o.rec)).some((f) => f.v === v && S.at(f.a) <= s + 1 && S.at(f.b) > s), sly = d.do === "laugh" && now("mischief"); acting(S, who, d.do === "cry" && now("joytears") ? "joytears" : /* (a sly grin, a giggle behind the hand: no belly laugh) */ sly ? "mischief" : d.do, s, sec); if (sly) return full(); } /* (a good laugh slaps a knee, once the belly has been held) */ if (d.do === "laugh" && m.is.pose !== "lie" && !inHand(S, who, s) && till - s > 2.1) { S.step(who, s + 1.2, 0.95, { do: "lean", amount: 0.45 }); S.step(who, s + 1.2, 0.95, { do: "tap", part: "grasper", target: "self.knee", n: 3 }); } if (d.do === "cry" && !inHand(S, who, s)) hand(s + 0.9, 1.6, { do: "wipe", part: spare, target: "self.eyes", amount: 0.3 }); return full();
    case "read": pose("read", till); if (thing) S.step(who, s + 0.2, till - s - 0.2, { do: "look", target: thing }); return full();
    // (what is eaten stays before the belly, and the other hand brings it to the mouth: a cake before the face hides who eats)
    case "eat": go({ do: "press", part: thing ? "grasper2" : "grasper", target: "self.mouth", amount: 3, ...(thing ? { with: thing } : {}) }); return full();
    case "drink": pose("drink"); return full();
    case "call": go({ do: "hold", target: "self.ear", amount: 0 }); return full();
    case "hold": case "carry": {
      if (d.part === "head") return false; if (!thing) { if (!at) return false; go({ do: "grip", target: at }); return full(); }
      if (isShade(thing)) return full(); /* (over the head: handsEnd) */ if (/\b(?:raised?|high|up|over|above|overhead|aloft)\b/.test(d.how ?? "") && !to) { go({ do: "hold", part: isBig(S, thing) ? "graspers" : "grasper", target: isBig(S, thing) ? "self.over" : "self.wave", with: thing, amount: 0 }); return full(); } if (d.to || d.how) { go({ do: "hold", part: isBig(S, thing) ? "graspers" : "grasper", target: S.mem.men.get(who)?.is.pose === "lie" ? "self.front" : "ahead", with: thing, amount: 0 }); if (to) S.step(to, s + 0.2, 1.4, { do: "look", target: thing }); } else S.step(who, s, 0.9, { do: "look", target: thing }); return full();
    }
    case "take": {
      const src = S.told.lies[d.with ?? ""]?.find((l) => Math.abs(S.at(l.b) - s) < 0.05)?.v.of, was = S.told.holds.find((h) => h.v.thing === d.with && S.who(h.v.who)[0] === who && Math.abs(S.at(h.b) - s) < 0.05)?.v.at, from = was === "head" || was === "eyes" ? "self.crown" : d.to && INSIDE.test(d.to) || holderOf(S, d.with, s - 0.1) === who ? "self.pocket" : at ?? (src ? S.drawn(src) ?? pieceId(src) : thing); if (!from) return false;
      if (from.startsWith("self.")) work(S, who, s, Math.min(sec, s + 0.2), { do: "hold", part: "grasper", target: from }); else hand(Math.max(0, s - 0.6), 0.6, { do: "grip", part: isBig(S, thing) ? "graspers" : "grasper", target: from }); if (thing && s + 0.7 < sec) S.step(who, s + 0.4, 1, { do: "look", target: thing }); return full();
    }
    case "put": if (!d.to) { if (wornKindOf(words(d.with ?? ""))) return handsAct(S, who, { ...d, do: "wear" }, s); hand(Math.max(0, s - 0.6), 0.6, { do: "reach", part: isBig(S, thing) ? "graspers" : "grasper", target: "down" }); hand(s, 0.4, { do: "release", target: "down" }); return full(); } { const part = isBig(S, thing) ? "graspers" as const : "grasper" as const, target = INSIDE.test(d.to) || own ? "self.pocket" : to ? `${to}.hand` : at; hand(Math.max(0, s - 0.6), 0.6, { do: "reach", part, target }); hand(s, 0.4, { do: "release", part, target }); return full(); } // (there, and then the hand lets go)
    case "wear": case "takeoff": { const kind = wornKindOf(words(d.with ?? d.to ?? "")), on = /glasses|goggles/.test(kind ?? "") ? "eyes" : /necklace|\btie\b/.test(kind ?? "") ? "neck" : kind === "gloves" ? "front" : kind === "shoes" ? "foot" : kind === "facemask" ? "mouth" : /coat|shawl|scarf|jacket|bag/.test(`${kind} ${d.with}`) ? "shoulder" : "head", whom = to && to !== who ? to : "self"; work(S, who, s, Math.min(sec, s + 0.5), { do: "hold", part: on === "eyes" ? "grasper" : "graspers", target: `${whom}.${on}` }); return full(); }
    case "bump": S.fx.push({ t: S.T(s), text: S.t.language === "bn" ? "ঠক!" : "BONK!", at: d.to ? pieceId(d.to) : "center" }); S.shakes.push(S.T(s)); S.key(who, s, { mood: "shock" }); hand(s + 0.25, 1.8, { do: "hold", part: spare, target: "self.head" }); return full();
    case "touch": go({ do: "hold", part: spare, target: own ? `self.${OWN[d.part ?? "head"]}` : at }); return full();
    case "wipe": go({ do: "wipe", target: own ? d.part === "mouth" ? "self.mouth" : "self.forehead" : at, amount: own ? 0.4 : 1, ...(own ? { part: thing ? "grasper" : spare } : {}) }); return full();
    case "open": case "close": if (thing && holderOf(S, thing, s) === who) { if (!isShade(thing)) hand(pre, 1.2, { do: "press", part: "grasper2", target: "self.front", amount: 1 }); return full(); } if (!at) return false; hand(pre, 0.9, { do: d.do, target: at }); return full();
    case "blow": S.key(who, Math.max(0, s - 0.3), { pose: S.pose(who, "leanIn") }); if (till < sec - 0.3) S.key(who, Math.min(till, s + 1.4), { pose: S.pose(who) }); if (at) { S.step(who, pre, 1.4, { do: "look", target: at }); if (thing && /candle|lamp|lantern|flame|cake|match|diya/.test(d.to ?? "")) S.lights.push({ t: S.T(s + 0.15), on: false, source: thing }); } return full();
    // (a paper in the own hand is held before the belly, and the other hand writes on it) (what the place does not show is looked for where it would be: down before them)
    case "look": if (!d.to || to || S.x(d.to) !== undefined) return false; hand(pre, 1.6, { do: "look", target: SKY.test(d.to) ? "up" : "down" }); return full();
    case "reach": if (to || thing) return false; hand(pre, 1.6, { do: "reach", target: at && S.x(d.to) !== undefined ? at : "ahead" }); return full();
    case "write": case "work": { const mine = holderOf(S, d.to, s) === who || holderOf(S, d.with, s) === who && !at, lent = toolFor(d), pen = lent && S.drawn(lent) && !inHand(S, who, s) ? S.drawn(lent) : undefined; if (pen) { S.key(who, Math.max(0, s - 0.6), { hold: pen }); if (till < sec - 0.2) S.key(who, till, { hold: null as never }); } go({ do: "wipe", ...(pen ? { with: pen } : S.drawn(d.with) && holderOf(S, d.with, s) === who ? { with: S.drawn(d.with) } : {}), part: mine ? "graspers" : "grasper", target: mine ? "self.front" : at ?? "self.front", amount: 0.3 }); S.step(who, pre, till - pre, { do: "look", target: mine ? "down" : at ?? "down" }); return full(); }
    case "hit": { if (!thing || !to || s < 0.9 || holderOf(S, d.with, s) !== who) return false; hand(s - 0.95, 0.6, { do: "hold", target: "self.wave", amount: 0 }); return false; } // (up first, so that everybody sees it come; the blow itself is the old row's)
    case "point": S.key(who, Math.max(0, s - 0.3), { pose: S.pose(who, "point") }); if (at) S.step(who, s, 1.2, { do: "look", target: at }); if (till < sec - 0.3) S.key(who, till, { pose: S.pose(who) }); return full();
    case "wave": pose("wave"); return full();
    // a call across the field: the chest forward, a hand beside the open mouth (both would hide the face), and whoever it is for looks round
    case "shout": { if (!/^(?:afraid|shock|angry|cry|laugh|happy|joytears|proud)$/.test(S.mood(who, s)?.feel ?? "")) S.key(who, Math.max(0, s - 0.3), { mood: "shock" }); S.step(who, pre, Math.min(2.2, till - pre), { do: "lean", amount: 0.3 }); /* (a hand at the mouth is for calling somebody far off: who shouts in anger, terror or tears has it in the face and the whole body) */ if (!/^(?:afraid|shock|angry|cry|sad)$/.test(S.mood(who, s)?.feel ?? "")) go({ do: "hold", part: spare, target: "self.call", amount: 0 }); if (to) S.step(to, s + 0.4, 1.2, { do: "look", target: who }); return full(); }
    case "turn": { if (d.to && S.x(d.to) !== undefined) { if (s > 1 && !busy(S, who, s - 0.9, s)) { S.key(who, s - 0.75, { face: -m.face as 1 | -1 }); S.key(who, s, { face: m.face }); } S.step(who, s, 1.2, { do: "look", target: to ?? at ?? "ahead" }); return full(); } hand(s, 0.9, { do: "turn", part: "back", n: 1, amount: 1 }); return full(); }
    case "other": return free(S, who, d, s, till);
  }
  return false;
}
/** somebody's hand is taken: a step up to them, and both hands meet between the two (a child's comes up, a grown one's goes down); held until one of them does something else */
function handInHand(S: Scene, who: string, to: string, d: D, s: number): boolean {
  const me = S.mem.men.get(who)!, other = S.mem.men.get(to), feet = (l: string) => l === "floor" || l === "high"; if (!/^(?:take|hold)$/.test(d.do) || d.with || d.part && !/^hands?$/.test(d.part) || !other || other.loc.kind === "off" || other.loc.kind === "hang" || me.is.pose !== "stand" && other.is.pose === "stand" /* (they come down to whoever sits or lies: together.ts) */) return false;
  const up = other.is.pose === "stand", gap = up ? 0.46 : 0.52; S.turn(to, who, Math.max(0, s - 0.4));
  if (feet(me.loc.kind) && me.is.pose === "stand" && Math.abs(me.loc.x - other.loc.x) > gap + 0.08 && s > 0.5 && (other.loc.kind !== "floor" || me.loc.row === other.loc.row)) { me.loc = { ...me.loc, x: other.loc.x + (me.loc.x > other.loc.x ? gap : -gap) }; me.loc.at = S.floor(me.loc.x, false, me.loc.row ?? (me.loc.kind === "high" ? 1480 : 1610)); S.key(who, Math.max(0.02, s - 0.9), { at: me.loc.at, walk: true }); }
  const end = Math.max(s + 0.8, Math.min(freeTill(S, who, s), freeTill(S, to, s), s + 5)); if (!inHand(S, to, s)) work(S, to, Math.max(0.05, s - 0.15), end, { do: "hold", part: "grasper", target: `${who}.front`, amount: 0 });
  work(S, who, s, end, { do: "hold", part: inHand(S, who, s) ? "grasper2" : "grasper", target: `${to}.hand`, amount: 0 }); S.step(to, s + 0.2, 1, { do: "look", target: who }); S.rungs[d.n] = "a"; return true;
}
/** a spot on the floor near a piece where nobody's legs hide what lies there */
const openBy = (S: Scene, x: number): number => { const men = [...S.mem.men.values()].filter((m) => m.loc.kind === "floor").map((m) => +(/^@(-?\d+)/.exec(m.loc.at ?? "")?.[1] ?? 9999)), gap = (q: number) => Math.min(170, ...men.map((m) => Math.abs(m - q))); return [0, 80, -80, 150, -150, 230, -230, 310, -310].map((d) => Math.round(x + d)).filter((q) => q >= 130 && q <= 950).reduce((a, q) => (gap(q) > gap(a) + 12 ? q : a), Math.round(Math.max(130, Math.min(950, x)))); };
/** A thing that moves by itself is seen moving at its word, from where it was to where it stays; nobody's hand is in it. What hangs or stands up on something falls straight and faster and faster; what stands on the floor goes over; what rolls or bounces crosses the floor. */
function tumble(S: Scene): void {
  for (const d of S.told.deeds) {
    const id = S.isOne(d.who) ? undefined : d.who, thing = S.drawn(id), s = S.at(d.at), falls = /^(?:fall|drop|slip)$/.test(d.do), goes = /^(?:go|run|jump|come|leave|dance|turn|follow)$/.test(d.do); if (!id || !thing || !falls && !goes || /* (what is as high as a house is built there: its sails turn, not itself) */ goes && (S.t.things?.find((x) => x.id === thing)?.height ?? 0) > 1.7 || !falls && (S.told.lies[id] ?? []).some((l) => OVERHEAD.test(l.v.of)) || S.alive(id) || S.mem.cars.has(id) || !(s > 0 && s < S.sec) || holderOf(S, id, s - 0.1)) continue;
    /* (what fell a moment ago lies there: "falls and breaks" is one fall) */ if (falls && S.told.deeds.some((q) => q.n !== d.n && q.who === d.who && /^(?:fall|drop|slip)$/.test(q.do) && before(q.at, d.at) && !S.told.holds.some((h) => h.v.thing === id && !before(h.a, q.at) && before(h.a, d.at)))) { S.lays = S.lays.filter((l) => l.thing !== thing || Math.abs(l.t * S.sec - s) > 0.1); S.rungs[d.n] = "a"; continue; }
    const mine = S.lays.filter((l) => l.thing === thing), was = mine.filter((l) => l.t * S.sec < s - 0.05 && l.at).pop(), next = mine.find((l) => Math.abs(l.t * S.sec - s) < 0.1)?.at ?? undefined, spot = (l: { at?: string | null; lift?: number; dx?: number } | undefined) => { const at = l?.at, p = at && !at.startsWith("@") ? S.L.placed.find((q) => q.id === at) : undefined, m = /^@(-?\d+),?(\d+)?/.exec(at ?? ""); return p ? { x: p.x + p.w / 2 + (l?.dx ?? 0), h: Math.min(700, layPoint({ dx: l?.dx, lift: l?.lift, t: 0, thing, at: p.id }, S.L)?.lift ?? 0) } : m ? { x: +m[1], h: l?.lift ?? 0, y: +(m[2] ?? 1610) } : undefined; };
    const goal = d.to ? pieceAt(S.L, d.to) : undefined, sinks = falls && (S.mem.tr.adrift === "deep" || SINKING.test(`${d.word}`)), from = sinks ? { x: spot(was)?.x ?? 540, h: 900 } : spot(was) ?? { x: 540, h: falls ? 760 : 260 }, tall = (S.t.things?.find((x) => x.id === thing)?.height ?? 0.3) * 430, dir = from.x > 560 ? -1 : 1, /* (it was up in the air by the record: there it is seen first) */ high = falls && !sinks && from.h < 60 && /\b(?:sky|air|clouds?)\b/.test(S.o.rec.things[id] ?? "") && !S.told.deeds.some((q) => q.who === d.who && before(q.at, d.at)), over = falls && !sinks && !high && from.h < 60 && tall > 150; if (high) { from.h = 820; if (was) was.lift = 820; }
    // (told to come down to the ground and found lying there: it comes from above the picture, and is not seen before)
    if (falls && !over && (sinks || from.h < 60 && d.to && GROUND.test(d.to))) { from.h = Math.max(from.h, 900); if (was) { was.at = null; delete was.lift; } S.lays.push({ t: S.T(s), thing, at: `@${Math.round(from.x)},1610`, lift: from.h }); }
    const end = goal ? goal.x + goal.w / 2 : falls ? spot({ at: next })?.x ?? from.x : from.x + dir * 560, to = over ? from.x : d.do === "dance" || d.do === "turn" ? from.x : falls ? (Math.abs(end - from.x) > 240 && !goal ? from.x + Math.sign(end - from.x) * 60 : openBy(S, end)) : Math.max(120, Math.min(960, end));
    const T = sinks ? Math.max(0.5, Math.min(3.2, S.sec - s - 0.3)) : falls ? (over ? 0.55 : Math.max(0.34, Math.sqrt(from.h / 1750) + 0.06)) : Math.min(1.8, S.sec - s - 0.1), N = Math.max(8, Math.round(T * 24)), hop = d.do === "jump" || d.do === "dance" ? Math.min(220, tall * 1.6) : 0, round = falls || hop || /* (only what is round rolls: a machine that goes stays on its wheels) */ !ROLLY.test(id) && !ROLLS.test(`${d.word} ${d.how ?? ""}`) ? 0 : ((to - from.x || dir * 400) / (Math.PI * Math.max(40, tall))) * 360;
    S.lays = S.lays.filter((l) => !(l.thing === thing && l.t * S.sec > s - 0.1 && l.t * S.sec < s + T + 0.3));
    /* (what rolls off a table is seen rolling to its edge first) */ let go = s, aim = to; if (falls && !over && was?.at && !was.at.startsWith("@") && ROLLS.test(`${d.word} ${d.how ?? ""}`)) { const next = S.told.deeds.find((q) => q.n !== d.n && q.who === d.who && /^(?:fall|drop|slip)$/.test(q.do) && before(d.at, q.at)), /* (it lands at the word that says so) */ r = Math.max(0.6, Math.min(1.6, next ? S.at(next.at) - s - T : 0)), way = Math.sign(to - from.x || dir), edge = way * (S.L.placed.find((q) => q.id === was.at)?.w ?? 200) * 0.45, d0 = was.dx ?? 0; for (let k = 0; k <= 12; k++) S.lays.push({ ...was, t: S.T(s + (k / 12) * r), dx: Math.round(d0 + (edge - d0) * (k / 12) ** 1.4), turn: Math.round(way * 360 * (k / 12) ** 1.4) }); go = s + r + 0.02; aim = Math.max(130, Math.min(950, from.x + edge - d0 + way * 40)); from.x += edge - d0; }
    for (let k = 1; k <= N; k++) { const u = k / N, q = go + u * T; if (q >= S.sec) break; const e = falls ? u : 1 - (1 - u) ** 1.7, lift = sinks ? from.h * (1 - u) : falls ? from.h * (1 - u * u) : from.h * (1 - e) + hop * Math.abs(Math.sin(u * Math.PI * 3)) * (1 - u * 0.6), turn = over ? dir * 84 * u * u : round * e; S.lays.push({ t: S.T(q), thing, at: `@${Math.round(from.x + (aim - from.x) * e)},${Math.round(1610 + (("y" in from ? from.y! : 1610) - 1610) * (1 - e))}`, ...(lift > 1 ? { lift: Math.round(lift) } : {}), ...(Math.abs(turn) > 1 ? { turn: Math.round(turn) } : {}) }); }
    S.rungs[d.n] = "a";
  }
}
/** a deed only described in words: what it says of hands, look and body, or nothing at all */
function free(S: Scene, who: string, d: D, s: number, till: number): boolean {
  const g = bodyGoal(d.how ?? "", [...Object.keys(S.o.rec.things), ...S.o.rec.places.flatMap((p) => p.has)]), m0 = S.mem.men.get(who), /* (what the story says they feel stands above the face that goes with a movement) */ felt = Boolean(S.mood(who, s + 0.05)?.feel); if (!m0) return false; const mv = g && !g.rest && (!g.hand || g.hand.do === "hold" && g.hand.target.startsWith("self.")) ? null : guess(d.how ?? "", S.o.rec.cast.map((c) => c.id), [...Object.keys(S.o.rec.things), ...S.o.rec.places.flatMap((p) => p.has)]); if (mv && !g?.rest && playMove(S, who, d, mv, s, till)) { if (g?.mood && !felt) S.key(who, s, { mood: g.mood }); S.rungs[d.n] = "a"; return true; } if (!g) return false; const m = m0;
  if (g.mood && !felt) S.key(who, s, { mood: g.mood }); if (g.act) { S.key(who, Math.max(0, s - 0.3), { pose: S.pose(who, g.act) }); if (till < S.sec - 0.3) S.key(who, till, { pose: S.pose(who) }); }
  if (g.no) for (const k of [0, 1, 2, 3]) S.key(who, s + k * 0.28, { look: [k % 2 ? -m.face : m.face, 0] });
  if (g.hand) { const t = g.hand.target, own = t.startsWith("self."); work(S, who, s, till, { part: "grasper", ...g.hand, target: own ? t : S.drawn(t) ?? pieceId(t) }); }
  S.rungs[d.n] = "a"; return true;
}
/** what is held, worn and laid down over the scene; false: the common way (scene.ts) */
export function handsThings(S: Scene): boolean { void S; return false; }
/** what goes on in the hands of somebody at a moment */
export function handsGoesOn(S: Scene, who: string, m: Mark): string | undefined { const h = S.told.holds.filter((q) => S.who(q.v.who).includes(who) && !before(m, q.a) && before(m, q.b)); return h.some((q) => q.v.at === "head" && !wornKindOf(words(q.v.thing))) ? "holdUp" : h.some((q) => PHONE.test(q.v.thing)) ? "phone" : undefined; }
/** the last word before the shot is written: what is held while nothing is done with it, and what face and shoulders say */
export function handsEnd(S: Scene, say: string | null): void {
  for (const h of S.told.holds) {
    const who = S.who(h.v.who)[0], thing = S.drawn(h.v.thing), a = Math.max(0, S.at(h.a)), b = Math.min(S.sec, S.at(h.b)), m = S.mem.men.get(who); if (!thing || !m || !S.keys[who] || m.loc.kind === "off" || m.loc.kind === "hang" || !/^hands?$/.test(h.v.at) || b - a < 0.5 || S.alive(h.v.thing)) continue;
    const over = isShade(h.v.thing), two = isBig(S, h.v.thing); if (!over && !two) continue;
    // in the gaps between its deeds: a big thing in both hands before the belly, an umbrella over the head
    const gaps: [number, number][] = [[a > 0.02 ? a + 0.5 : 0, b]]; for (const x of [...S.steps.filter((q) => q.who === who && q.do !== "look").map((q) => [q.t * S.sec, (q.t + q.d) * S.sec]), ...S.acts.filter((q) => q.who === who || q.to === who).map((q) => [q.t * S.sec - 0.6, q.t * S.sec + 0.5])]) for (const g of [...gaps]) if (x[0] < g[1] && x[1] > g[0]) { gaps.splice(gaps.indexOf(g), 1); if (x[0] - g[0] > 0.5) gaps.push([g[0], x[0]]); if (g[1] - x[1] > 0.5) gaps.push([x[1], g[1]]); }
    for (const [p, q] of gaps) S.step(who, p, q - p, over ? { do: "hold", part: "grasper", target: "self.wave", amount: 0 } : { do: "hold", part: "graspers", target: "self.front", amount: 0 });
  }
  // one thing is drawn in a pair of hands: what was in them before is laid down when they take the next, and taken up again after it
  for (const h of S.told.holds) for (const n of S.told.holds) {
    const who = S.who(h.v.who)[0], old = S.drawn(h.v.thing), s = S.at(n.a), e = S.at(n.b); if (n === h || !old || !S.drawn(n.v.thing) || S.who(n.v.who)[0] !== who || !/^hands?$/.test(h.v.at) || !/^hands?$/.test(n.v.at) || S.alive(h.v.thing) || !S.keys[who]) continue; const m = S.mem.men.get(who); if (!m || !before(h.a, n.a) || !before(n.a, h.b) || e <= 0 || s >= S.sec) continue;
    const src = S.told.lies[n.v.thing]?.find((l) => Math.abs(S.at(l.b) - s) < 0.05)?.v.of ?? S.told.lies[n.v.thing]?.at(-1)?.v.of, on = src ? S.drawn(src) ?? pieceId(src) : undefined, a = Math.max(0, s - 0.35); S.lays.push({ t: S.T(a), thing: old, at: on && pieceAt(S.L, on) ? on : S.floor(m.loc.x - 0.35, false, m.loc.row ?? 1610) });
    if (e < S.sec - 1 && S.at(h.b) > e + 1) { S.lays.push({ t: S.T(e + 0.8), thing: old, at: null }); S.key(who, e + 0.8, { hold: old }); }
  }
  // what lies by a tall piece lies at its foot, not on its top
  for (const l of S.lays) { const id = l.at && !l.at.startsWith("@") ? l.at : undefined, p = id ? S.L.placed.find((q) => q.id === id) : undefined, lie = p && Object.entries(S.told.lies).find(([k]) => S.drawn(k) === l.thing)?.[1].filter((q) => S.at(q.a) <= l.t * S.sec + 0.05).pop()?.v; if (p && lie && !l.under && pieceId(lie.of) === p.id && /^(?:by|beside|near|at|before|behind)$/.test(lie.rel)) { l.at = `@${openBy(S, p.x + p.w / 2)},1610`; } }
  // what is worn is in one place: off the head when a hand has it, out of the hand when it is on
  for (const h of S.told.holds) {
    const kind = wornKindOf(words(h.v.thing)), s = S.at(h.a), thing = S.drawn(h.v.thing), was = S.told.holds.find((q) => q !== h && q.v.thing === h.v.thing && Math.abs(S.at(q.b) - s) < 0.05 && before(q.a, h.a)); if (!kind || !was || !(s > 0 && s < S.sec)) continue; const from = S.who(was.v.who)[0], ON = /^(?:head|eyes|neck|back)$/;
    if (ON.test(was.v.at) && !ON.test(h.v.at) && S.keys[from]) S.wears.push({ t: S.T(s), who: from, kind, on: false, ...(thing ? { thing } : {}) }); if (!ON.test(was.v.at) && ON.test(h.v.at) && thing && S.keys[from]) S.key(from, s, { hold: null as never });
  }
  // a coat round the shoulders
  for (const h of S.told.holds) { const who = S.who(h.v.who)[0], k = words(h.v.thing), a = S.at(h.a); if (/^(?:back|neck|head|eyes)$/.test(h.v.at) && /\b(?:coat|jacket|shawl|blanket|quilt|towel|cloak)\b/.test(k) && !wornKindOf(k) && S.keys[who] && a < S.sec && S.at(h.b) > 0) { const thing = S.drawn(h.v.thing); if (thing && nowOf(S.told.is[h.v.who], h.a)?.pose === "lie" && drape(S, who, thing, Math.max(0, a))) { for (const l of Object.values(S.keys)) if (l.some((k) => k.hold === thing)) l.push({ t: S.T(Math.max(0, a)), hold: null as never }); continue; } S.wears.push({ t: S.T(Math.max(0, a)), who, kind: isWorn("coat") ? "coat" : "scarf", on: true, ...(thing ? { thing } : {}) }); if (S.at(h.b) < S.sec) S.wears.push({ t: S.T(S.at(h.b)), who, kind: isWorn("coat") ? "coat" : "scarf", on: false, ...(thing ? { thing } : {}) }); } }
  for (const who of Object.keys(S.keys)) if (S.mem.men.has(who)) for (const f of feelsOf(S.told, groupOf(who, S.o.rec))) { const a = Math.max(0, S.at(f.a)), b = Math.min(S.sec, S.at(f.b)); if (S.at(f.b) <= 0.3 || a >= S.sec - 0.4) continue; if (!busy(S, who, a, b)) { acting(S, who, f.v, a, b, say === who, S.at(f.a) >= 0); continue; }
    // (hands that have something to do for a part of it: the body shows it while they are free, before and after)
    let from = -1, first = true; for (let x = a; x <= b + 0.15; x += 0.15) { const idle = x < b && !busy(S, who, x, Math.min(b, x + 0.15)); if (idle && from < 0) from = x; if (!idle && from >= 0) { if (x - from > 0.75) acting(S, who, f.v, from, Math.min(b, x), say === who, first && S.at(f.a) >= 0 && from - a < 0.8); from = -1; first = false; } } }
  onlooking(S); resting(S, say);
  holdTrue(S); /* (last: where a thing lies is settled, how it gets there is not overwritten) */ tumble(S);
}
