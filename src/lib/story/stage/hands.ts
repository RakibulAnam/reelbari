import { isWorn, wornKindOf } from "../../../remotion/stage/worn";
import type { Step } from "../../../remotion/stage/types";
import { pieceId } from "../../studio/brief";
import { before } from "../play";
import type { Mark } from "../types";
import { acting } from "./face";
import { bodyGoal } from "./goals";
import { groupOf, type Scene } from "./scene";
import { pieceAt, words } from "./spots";
import { withSomebody } from "./together";
import { busy, freeTill, holderOf, inHand, isBig, isShade, work, type D } from "./tools";

/** Every deed with hands, things and other people (STORY 5.4). Reads no words of the script. */
const PHONE = /phone|mobile|tablet/, INSIDE = /jacket|coat|pocket|bag\b/;
/** where a deed on one's own body goes */
const OWN: Record<string, string> = { head: "forehead", mouth: "mouth", back: "back", foot: "knee", hand: "chest", hands: "chest" };

/** stages one deed; false: it is not one of these */
export function handsAct(S: Scene, who: string, d: D, s: number): boolean {
  const m = S.mem.men.get(who); if (!m || m.loc.kind === "off" || m.loc.kind === "hang") return false;
  const { sec } = S, pre = Math.max(0, s - 0.4), to = d.to && S.isOne(d.to) ? S.who(d.to)[0] : undefined, thing = S.drawn(d.with) ?? (to ? undefined : S.drawn(d.to)), at = d.to && !to ? S.drawn(d.to) ?? pieceId(d.to) : undefined, till = Math.min(freeTill(S, who, s), s + 2.6), own = !d.to || to === who;
  const full = () => { S.rungs[d.n] = "a"; return true; }, go = (x: Omit<Step, "t" | "d" | "who">) => work(S, who, s, till, { part: "grasper", ...x }), hand = (a: number, len: number, x: Omit<Step, "t" | "d" | "who">) => S.step(who, a, Math.max(0.3, Math.min(sec - a, len)), { part: "grasper", ...x }), /** the hand that is free */ spare = inHand(S, who, s) ? "grasper2" as const : "grasper" as const, pose = (act: string, end = till) => { S.key(who, Math.max(0, s - 0.3), { pose: S.pose(who, act) }); if (end < sec - 0.3) S.key(who, end, { pose: S.pose(who) }); };
  if (d.to && d.to !== who) S.turn(who, d.to, Math.max(0, s - 0.45)); if (to && to !== who && withSomebody(S, who, to, d, s)) return true;
  switch (d.do) {
    case "laugh": case "cry": acting(S, who, d.do, s, sec); if (d.do === "cry" && !inHand(S, who, s)) hand(s + 0.9, 1.6, { do: "wipe", part: spare, target: "self.eyes", amount: 0.3 }); return full();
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
    case "put": if (!d.to) return false; { const part = isBig(S, thing) ? "graspers" as const : "grasper" as const, target = INSIDE.test(d.to) || own ? "self.pocket" : to ? `${to}.hand` : at; hand(Math.max(0, s - 0.6), 0.6, { do: "reach", part, target }); hand(s, 0.4, { do: "release", part, target }); return full(); } // (there, and then the hand lets go)
    case "wear": case "takeoff": { const kind = wornKindOf(words(d.with ?? d.to ?? "")), on = /glasses|goggles/.test(kind ?? "") ? "eyes" : /coat|shawl|scarf|jacket|bag|garland|necklace/.test(`${kind} ${d.with}`) ? "shoulder" : "head", whom = to && to !== who ? to : "self"; work(S, who, s, Math.min(sec, s + 0.5), { do: "hold", part: on === "eyes" ? "grasper" : "graspers", target: `${whom}.${on}` }); return full(); }
    case "bump": S.fx.push({ t: S.T(s), text: S.t.language === "bn" ? "ঠক!" : "BONK!", at: d.to ? pieceId(d.to) : "center" }); S.shakes.push(S.T(s)); S.key(who, s, { mood: "shock" }); hand(s + 0.25, 1.8, { do: "hold", part: spare, target: "self.head" }); return full();
    case "touch": go({ do: "hold", part: spare, target: own ? `self.${OWN[d.part ?? "head"]}` : at }); return full();
    case "wipe": go({ do: "wipe", target: own ? d.part === "mouth" ? "self.mouth" : "self.forehead" : at, amount: own ? 0.4 : 1, ...(own ? { part: thing ? "grasper" : spare } : {}) }); return full();
    case "open": case "close": if (thing && holderOf(S, thing, s) === who) { if (!isShade(thing)) hand(pre, 1.2, { do: "press", part: "grasper2", target: "self.front", amount: 1 }); return full(); } if (!at) return false; hand(pre, 0.9, { do: d.do, target: at }); return full();
    case "blow": S.key(who, Math.max(0, s - 0.3), { pose: S.pose(who, "leanIn") }); if (till < sec - 0.3) S.key(who, Math.min(till, s + 1.4), { pose: S.pose(who) }); if (at) { S.step(who, pre, 1.4, { do: "look", target: at }); if (thing && /candle|lamp|lantern|flame|cake|match|diya/.test(d.to ?? "")) S.lights.push({ t: S.T(s + 0.15), on: false, source: thing }); } return full();
    // (a paper in the own hand is held before the belly, and the other hand writes on it)
    // (what the place does not show is looked for where it would be: down before them)
    case "look": if (!d.to || to || S.x(d.to) !== undefined) return false; hand(pre, 1.6, { do: "look", target: "down" }); return full();
    case "write": case "work": { const mine = holderOf(S, d.to, s) === who || holderOf(S, d.with, s) === who && !at; go({ do: "wipe", part: mine ? "graspers" : "grasper", target: mine ? "self.front" : at ?? "self.front", amount: 0.3 }); S.step(who, pre, till - pre, { do: "look", target: mine ? "down" : at ?? "down" }); return full(); }
    case "hit": { if (!thing || !to || s < 0.9 || holderOf(S, d.with, s) !== who) return false; hand(s - 0.95, 0.6, { do: "hold", target: "self.wave", amount: 0 }); return false; } // (up first, so that everybody sees it come; the blow itself is the old row's)
    case "cook": go({ do: "turn", target: at ?? "self.front", amount: 4 }); return full();
    case "cut": go({ do: "press", target: at ?? "self.front", amount: 4 }); if (at) S.step(who, pre, till - pre, { do: "look", target: at }); return full();
    case "point": S.key(who, Math.max(0, s - 0.3), { pose: S.pose(who, "point") }); if (at) S.step(who, s, 1.2, { do: "look", target: at }); if (till < sec - 0.3) S.key(who, till, { pose: S.pose(who) }); return full();
    case "wave": pose("wave"); return full();
    case "nod": for (const k of [0, 0.55]) S.step(who, s + k, 0.3, { do: "look", target: "down" }); return full();
    case "other": return free(S, who, d, s, till);
  }
  return false;
}

/** a deed only described in words: what it says of hands, look and body, or nothing at all */
function free(S: Scene, who: string, d: D, s: number, till: number): boolean {
  const g = bodyGoal(d.how ?? "", [...Object.keys(S.o.rec.things), ...S.o.rec.places.flatMap((p) => p.has)]), m0 = S.mem.men.get(who); if (!g || !m0) return false; const m = m0;
  if (g.mood) S.key(who, s, { mood: g.mood }); if (g.act) { S.key(who, Math.max(0, s - 0.3), { pose: S.pose(who, g.act) }); if (till < S.sec - 0.3) S.key(who, till, { pose: S.pose(who) }); }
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
  // what is worn is in one place: off the head when a hand has it, out of the hand when it is on
  for (const h of S.told.holds) {
    const kind = wornKindOf(words(h.v.thing)), s = S.at(h.a), thing = S.drawn(h.v.thing), was = S.told.holds.find((q) => q !== h && q.v.thing === h.v.thing && Math.abs(S.at(q.b) - s) < 0.05 && before(q.a, h.a)); if (!kind || !was || !(s > 0 && s < S.sec)) continue; const from = S.who(was.v.who)[0], ON = /^(?:head|eyes|neck|back)$/;
    if (ON.test(was.v.at) && !ON.test(h.v.at) && S.keys[from]) S.wears.push({ t: S.T(s), who: from, kind, on: false, ...(thing ? { thing } : {}) }); if (!ON.test(was.v.at) && ON.test(h.v.at) && thing && S.keys[from]) S.key(from, s, { hold: null as never });
  }
  // a coat round the shoulders
  for (const h of S.told.holds) { const who = S.who(h.v.who)[0], k = words(h.v.thing), a = S.at(h.a); if (/^(?:back|neck)$/.test(h.v.at) && /\b(?:coat|jacket|shawl|blanket|quilt|towel|cloak)\b/.test(k) && !wornKindOf(k) && S.keys[who] && a < S.sec && S.at(h.b) > 0) { const thing = S.drawn(h.v.thing); S.wears.push({ t: S.T(Math.max(0, a)), who, kind: isWorn("coat") ? "coat" : "scarf", on: true, ...(thing ? { thing } : {}) }); if (S.at(h.b) < S.sec) S.wears.push({ t: S.T(S.at(h.b)), who, kind: isWorn("coat") ? "coat" : "scarf", on: false, ...(thing ? { thing } : {}) }); } }
  for (const who of Object.keys(S.keys)) if (S.mem.men.has(who)) for (const f of S.told.feel[groupOf(who, S.o.rec)] ?? []) { const a = Math.max(0, S.at(f.a)), b = Math.min(S.sec, S.at(f.b)); if (S.at(f.b) > 0.3 && a < S.sec - 0.4 && !busy(S, who, a, b)) acting(S, who, f.v, a, b, say === who, S.at(f.a) >= 0); }
}
