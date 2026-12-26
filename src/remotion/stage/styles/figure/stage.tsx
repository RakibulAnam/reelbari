import React from "react";
import type { SceneTimeline, Thing } from "../../../schema";
import { bodyOf, unitPx, type SeenActor } from "./late";
import { FLOOR, BASE } from "../../catalog";
import type { ActorNow, Play } from "../../play";
import type { Placing } from "../../../recipe/act";
import { heldItem, type ActorDraw, type Held } from "../../rig";
import { GARMENT, wornPlace } from "../../worn";
import type { FigNow } from "../figure";
import { farHand, handsOn, hugsIn, meets, partAt, raised, recipeFor, sharedSize, tooHigh, unladen, upHigh } from "./where";

/**
 * The stage's side of figure.tsx: everything Stage.tsx knows about an actor in this frame, put together as a FigNow.
 * `draw` holds the few things only the stage can draw (a held thing in the style's own hand).
 */
export type FigDraw = {
  /** a designed or library thing, its grip at (0, 0) and its top up, about `px` long; null when there is no such thing */
  thing: (id: string, px: (t: Thing) => number) => { node: React.ReactNode; size: number } | null;
  /** a thing worn on its own, `px` wide, standing on (0, 0) */
  worn: (id: string | undefined, kind: string, px: number) => React.ReactNode;
  /** redraws one of the rig's own small things (a phone, a cup) in the style's hand */
  repaint: (n: React.ReactNode, key: string) => React.ReactNode;
  /** props of a role, by hand */
  role?: { near?: React.ReactNode };
};
/** the floor under somebody who sits up on something */
const GROUND = FLOOR + BASE + 24;

/** hands that only talk keep to their owner's own room: an arm that would end in a neighbour's face is held closer */
function inOwnRoom(pl: Play, a: ActorNow, a0: ActorNow, body: ReturnType<typeof bodyOf>, px: number): ActorNow["pose"] {
  const arm = body.limbs.find((l) => l.use === "arm"); if (!arm || arm.seg.length !== 2 || body.form !== "upright" || a.ride || a.thingPx || a.pose.hip < 60 || !a0.at) return a.pose;
  let room = Infinity; for (const b of pl.actors) { const d = (b.x - a.x) * a.face; if (b.who === a.who || !b.at || d <= 0 || Math.abs(b.y - a.y) > 200) continue; room = Math.min(room, d - Math.max(b.at.r * 1.35, b.at.half * 0.9) - 20); } /* (a lean brings the shoulder nearer) */ room -= Math.max(0, Math.sin((a.pose.lean * Math.PI) / 180)) * body.H * px * 0.55; if (room > 600) return a.pose;
  const free = 1 - Math.min(1, pl.touch?.[a.who]?.k ?? 0), off = Math.abs(arm.at[0]) * px * 0.5, sin = (v: number) => Math.sin((v * Math.PI) / 180), held = (q: readonly [number, number]): [number, number] => { const s = Math.max(sin(q[0]) * arm.seg[0], sin(q[0]) * arm.seg[0] + sin(q[1]) * arm.seg[1]) * px + arm.end * px * 1.6, k = s > 0 && s + off > room ? Math.max(0.12, (room - off) / s) : 1, m = 1 - (1 - k) * free, /* (an arm that is up is folded further up, not brought down) */ near = (v: number) => (Math.abs(v) > 90 ? Math.sign(v) * (180 - (180 - Math.abs(v)) * m) : v * m); return [near(q[0]), near(q[1])]; };
  return { ...a.pose, armN: held(a.pose.armN), armF: held(a.pose.armF) };
}

/**
 * The same person at the size the set-up began with: the camera's move then only grows the group they are drawn in (`k`), and the
 * drawing itself is the one of the frame before (figure.tsx figureAt).
 */
function atStart(now: FigNow, k: number): FigNow {
  if (Math.abs(k - 1) < 1e-4) return now; const a = now.a, by = <T extends { x: number; y: number }>(p: T): T => ({ ...p, x: a.x + (p.x - a.x) / k, y: a.y + (p.y - a.y) / k }), seen = (a as SeenActor).seen;
  return { ...now, a: { ...a, scale: a.scale / k, ...(a.thingPx ? { thingPx: a.thingPx / k } : {}), ...(seen ? { seen: { ...seen, k: seen.k / k } } : {}) } as ActorNow, ...(now.floorPx ? { floorPx: now.floorPx / k } : {}), ...(now.reach ? { reach: now.reach.map((q) => ({ ...q, at: by(q.at), ...(q.beside ? { beside: by(q.beside) } : {}) })) } : {}), ...(now.held ? { held: { ...now.held, size: now.held.size / k, node: <g transform={`scale(${(1 / k).toFixed(4)})`}>{now.held.node}</g> } } : {}) };
}

/** the hand somebody is reaching out with, where it really is: that is the hand another one takes hold of */
function workingHand(t: SceneTimeline, pl: Play, a: ActorNow): { x: number; y: number } | null {
  const q = pl.touch?.[a.who], r = recipeFor(t, a.who); if (!q || (q.k ?? 0) < 0.3 || q.part === "foot" || !r || !a.at) return null;
  const [id, part] = (q.target ?? "").split("."), o = id === "self" ? a : pl.actors.find((x) => x.who === id), to = (o && part ? partAt(o, part) : null) ?? q.at, body = bodyOf(r), arm = body.limbs.find((l) => l.use === "arm"), long = (arm ? arm.seg.reduce((s, v) => s + v, 0) : 0.3) * unitPx(a, body) * 1.1;
  const s = { x: a.x + a.at.chest.x, y: a.y + a.at.chest.y }, k = Math.min(1, long / Math.max(1, Math.hypot(to.x - s.x, to.y - s.y))); return { x: s.x + (to.x - s.x) * k, y: s.y + (to.y - s.y) * k };
}
/** what spills when it is tilted */
export const FULL = /\b(?:cups?|mugs?|glass(?:es)?(?! ?(?:ball|bead|bottle))|bowls?|tumblers?|plates?|trays?|saucers?|pots?|jugs?|pitchers?|teacups?|buckets?|candles?|lamps?)\b|কাপ|গ্লাস|বাটি|থালা|প্লেট/i;
const smooth01 = (u: number) => { const t = Math.min(1, Math.max(0, u)); return t * t * (3 - 2 * t); };
export function figNow(t: SceneTimeline, pl: Play, a0: ActorNow, d: ActorDraw, o: { blink: boolean; talk: number; bound: number; on: boolean; scale: number; draw: FigDraw }): { now: FigNow; y: number; /** draw it this many times as big (a camera that comes nearer) */ k: number } | null {
  const own = recipeFor(t, a0.who); if (!own) return null; const recipe = unladen(a0, own);
  const fps = t.fps || 30, a = raised({ ...a0, pose: d.pose, look: d.look, scale: o.scale }, o.on && o.bound > 0.5 && !a0.ride), body = bodyOf(recipe), px = unitPx(a, body), H = body.H * px; if (o.bound < 0.5) a.pose = inOwnRoom(pl, a, a0, body, px);
  // what is in the hand
  let held: FigNow["held"] = null;
  // nothing held is so small that the hand hides it
  const share = typeof a.held === "string" ? sharedSize(t, a.held) : null, palm = (share?.end ?? body.limbs.find((l) => l.use === "arm")?.end ?? 0) * px * 3.3, HK = (share?.H ?? body.H) * px;
  // a mobile phone of the story is the phone every style draws well, its screen lit, not a small made-up box
  const mobile = typeof a.held === "string" && /\bmobile|smart ?phone|cell ?phone|\bphone\b|মোবাইল/i.test(`${a.held} ${t.things?.find((x) => x.id === a.held)?.what ?? ""}`) && !/\b(?:old|black|receiver|landline|telephone|booth)\b/i.test(`${t.things?.find((x) => x.id === a.held)?.what ?? ""}`);
  const word = mobile ? "phone" : typeof a.held === "string" ? a.held : null, big = (t.things?.find((x) => x.id === a.held)?.height ?? 0) > 0.42, /* (an armful, not a paperback) */ most = Math.max(46, HK * (big ? 0.66 : 0.5));
  if (o.bound < 0.5 && word) {
    const k = Math.min(2.2, Math.max(0.5, Math.min(1.15, HK / 520), palm / 100));
    // (a story's own bag or cup, a school bag with a fish on it, a trophy, is that one and not the plain one)
    if (["phone", "book", "bookUpside", "cup", "money", "bag"].includes(word) && (mobile || !t.things?.some((x) => x.id === word && x.parts.length))) held = { node: <g transform={`scale(${(k * (mobile ? 0.68 : 1)).toFixed(2)})`}>{o.draw.repaint(heldItem({ x: 0, y: 0 }, word as Held, { ...d, /* one calm light, the same in every cut */ screen: "#a9dcec", pose: { ...d.pose, lean: 0 } }), `hw${a.who}`)}</g>, size: (word === "bag" ? 96 : mobile ? 68 : 100) * k };
    else { /* (what is smaller than a hand is seen in it, and stays smaller) */ const tiny = (t.things?.find((x) => x.id === word)?.height ?? 1) < 0.11, least = palm * (tiny ? 0.66 : 1), q = o.draw.thing(word, (th) => th.picture ? Math.max(palm * 1.16, HK * (big ? 0.56 : 0.39)) : Math.min(most, Math.max((tiny ? 34 : 56) * k, least, (th.height ?? 0.3) * 520 * Math.max(0.7, k), /\b(?:taka|notes?|money|cash)\b|টাকা/i.test(`${th.id} ${th.what}`) ? 104 : 0))); const pic = !!t.things?.find((x) => x.id === word)?.picture; const up = q && q.size < least ? Math.min(2.6, least / Math.max(8, q.size)) : 1; if (q) held = { ...q, ...(up > 1.02 ? { node: <g transform={`scale(${up.toFixed(2)})`}>{q.node}</g>, size: q.size * up } : {}), turn: a.heldRot, ...(pic ? { level: true } : {}) }; }
  } else if (o.bound < 0.5 && o.draw.role?.near && !handsOn(t, a.who) && !body.carried.some((c) => c.grasper === 0)) held = { node: <g transform={`scale(${Math.min(1.1, H / 520).toFixed(2)})`}>{o.draw.role.near}</g>, size: 110 };
  if (held && Math.abs(a.heldRot ?? 0) < 60 /* (what is poured out is tipped) */ && !/\.mouth$/.test(pl.touch?.[a.who]?.target ?? "") /* (a cup or a spoon at somebody's lips is tipped) */ && FULL.test(`${a.held} ${t.things?.find((x) => x.id === a.held)?.what ?? ""}`)) held = { ...held, full: true };
  // a hand at work goes to the point as it is drawn: somebody's own cheek, or a thing of the set
  // (a hand that is taken comes up to the one that takes it)
  const taken = pl.touch?.[a.who] ? undefined : Object.entries(pl.touch ?? {}).find(([w, q]) => w !== a.who && q.target === `${a.who}.hand` && (q.k ?? 0) > 0.02 && !!pl.actors.find((x) => x.who === w && a0.at && meets(a0, x, "hand")));
  const touch = pl.touch?.[a.who] ?? (taken ? { ...taken[1], target: `${taken[0]}.hand`, part: undefined } : undefined), reach: FigNow["reach"] = [];
  const mic = /\bmic\b|microphone|মাইক/i.test(`${word} ${t.things?.find((x) => x.id === word)?.what ?? ""}`), hug = o.bound < 0.5 ? hugsIn(pl.touch, pl.actors).get(a.who) : undefined, dear = hug && pl.actors.find((q) => q.who === hug.with), far1 = !hug && o.bound < 0.5 && farHand(t, a, pl.shot.steps);
  // (the near arm hangs: the stage's own rig had sent that one)
  const over = !far1 && !a0.held && o.bound < 0.5 && upHigh(a0, touch) && body.form === "upright" && body.limbs.filter((l) => l.use === "arm").length > 1;
  if (far1 || over) a.pose = { ...a.pose, armN: [14, 22] };
  if (hug && dear?.at) {
    // both hands lie on the other one's back, as high as their own chest and never above the other's shoulders; what they held is out of the way
    const y = Math.min(dear.y + dear.at.belly.y, Math.max(dear.y + dear.at.chest.y + dear.at.r * 0.25, a.y + (a0.at?.chest.y ?? -0.6 * H) + dear.at.r * 0.3)), tips = (body.limbs.find((l) => l.use === "arm")?.end ?? 0.04) * 1.9 * px, x = dear.x + a.face * Math.min(dear.at.half * 0.3, dear.at.half * 0.85 - tips); if (hug.k > 0.4) held = null;
    reach.push({ by: 0, at: { x, y }, k: hug.k, long: 1.5, hug: true }, { by: 1, at: { x, y: Math.min(y + Math.max(dear.at.r * 0.5, 0.09 * H), dear.y + dear.at.belly.y + 0.06 * H) }, k: hug.k, long: 1.5, hug: true });
  } else if (touch?.part === "mouth" && a.thingPx && body.form !== "upright") reach.push({ by: 0, at: touch.at, k: touch.k ?? 1 });
  else if (touch && !(a0 as ActorNow & Placing).touches?.some((q) => q.deed) && (touch.k ?? 0) > 0.02 && touch.part !== "foot" && !a.ride && !(a.thingPx && body.form !== "upright") && (!pl.shot.travel || pl.shot.travel.told)) {
    let half: { x: number; y: number } | null = null; const [id, part0] = (touch.target ?? "").split("."), /* (two who reach for each other at the same time meet, whatever part was named) */ part = part0 === "hip" && pl.touch?.[id]?.target?.startsWith(`${a.who}.`) && (pl.touch[id].k ?? 0) > 0.02 ? "hand" : part0, who = id === "self" ? a0 : pl.actors.find((q) => q.who === id), side = who && part === "hand" && who.at && who !== a0 && Math.abs(who.x + who.at.handF.x - a.x) < Math.abs(who.x + who.at.hand.x - a.x) ? "handF" : part, p = who && side ? (half = who !== a0 && a0.at ? meets(a0, who, part) : null) ?? (part === "hand" && who !== a0 ? workingHand(t, pl, who) : null) ?? partAt(who, side) : null;
    // on another one's cheek the hand lies along the jaw, from their front: the eyes and the mouth stay free
    if (p && who && who !== a0 && /^(?:cheek|ear|face|earN)$/.test(part ?? "") && who.at && (a.x - who.x) * who.face > 0) { p.x = who.x + who.at.head.x + who.face * who.at.r * (held ? 1.58 : 1.22); p.y = who.y + who.at.head.y + who.at.r * (part !== "ear" ? (held ? 1.25 : 1.1) : held ? 1.2 : 1.02); }
    if (p && who && who !== a0 && /^(?:hair|head)$/.test(part ?? "") && who.at) { p.x = who.x + who.at.head.x + Math.sign(a.x - who.x || 1) * who.at.r * 0.8; p.y = who.y + who.at.head.y - who.at.r * 0.35; }
    // (a phone somebody holds to their ear, which they now take themselves: their hand goes to it, not to the bare ear)
    const lent = !held && a0.at && ((who === a0 && part === "ear") || (who && /^(?:hand|front)$/.test(part0 ?? ""))) ? pl.actors.find((q) => q !== a0 && (who === a0 || q === who) && q.held && pl.touch?.[q.who]?.target === `${a0.who}.ear` && (pl.touch[q.who].k ?? 0) > 0.5) : undefined; if (p && lent && a0.at) { half = null; p.x = a0.x + a0.at.head.x + Math.sign(lent.x - a0.x) * a0.at.r * 1.66; p.y = a0.y + a0.at.head.y + a0.at.r * 1.2; }
    // nobody dives after a point their arm is too short for: the hand goes that way, as far as it gets with a small lean
    const far = p ?? touch.at, sh = { x: a.x + (a0.at?.chest.x ?? 0), y: a.y + (a0.at?.chest.y ?? -0.7 * H) }, arm = body.limbs.find((l) => l.use === "arm"), long = Math.max(0.24 * H, (arm ? arm.seg.reduce((s, v) => s + v, 0) : 0.3) * px * 1.22), l = Math.hypot(far.x - sh.x, far.y - sh.y), q = Math.min(1, long / Math.max(1, l));
    const at = who === a0 || half ? { ...far } : { x: sh.x + (far.x - sh.x) * q, y: sh.y + (far.y - sh.y) * q }, by = touch.part === "grasper2" || far1 || over || /* (whoever takes a thing with something in their hand already takes it with the other one) */ (half && held && pl.shot.actions?.some((x) => x.kind === "give" && x.to === a.who && x.thing !== a.held)) ? (1 as const) : (0 as const);
    // a voice message, a microphone: it is held before the chin, not over the face
    if (who === a0 && (mobile || /\bmic\b|microphone|megaphone|মাইক/i.test(`${word} ${t.things?.find((x) => x.id === word)?.what ?? ""}`)) && part === "mouth" && a0.at) { at.x = a.x + a0.at.head.x + a.face * a0.at.r * 1.25; at.y = a.y + a0.at.head.y + a0.at.r * 1.7; }
    // held up high by somebody whose arm is shorter than their head is tall: straight up past the back of the head, as far as it takes to be over it
    let long2: number | undefined; const feeds = !!held && !!who && who !== a0 && part === "mouth", stretch = half || feeds ? 1.9 : who && who !== a0 && /^(?:cheek|ear|earN|face|chin)$/.test(part ?? "") ? 1.8 : far1 ? 1.5 : 0; if (stretch) { const own = arm ? arm.seg.reduce((s, v) => s + v, 0) * px : long, k = Math.min(1, (own * stretch) / Math.max(1, l)); at.x = sh.x + (far.x - sh.x) * k; at.y = sh.y + (far.y - sh.y) * k; if (l > own * 0.9) long2 = Math.min(by ? 2 : 1.8, Math.max(1, l / own + (by ? 0.3 : 0.1))); /* (the far arm starts behind the chest) */ }
    // (whoever takes a thing puts their hand to the thing, which stands a little above the fist that gives it)
    if (half && who && ((!held && who.held) || /* (they have just been given it: the hand stays where it took it) */ (held && pl.shot.actions?.some((x) => x.kind === "give" && x.to === a.who && x.thing === a.held)))) { at.y -= 34 * Math.min(1, touch.k ?? 1); /* (a big fist takes it by its own end, it does not close over all of it) */ at.x += Math.sign(a.x - who.x) * Math.max(0, (arm?.end ?? 0) * px * 1.5 - 14) * Math.min(1, touch.k ?? 1); }
    if (id === "up" && a0.at) { const top = { x: a.x + a0.at.head.x - a.face * a0.at.r * 0.45, y: a.y + a0.at.top.y - (held ? held.size * 0.2 : 8) }, need = Math.hypot(top.x - sh.x, top.y - sh.y), own = arm ? arm.seg.reduce((s, v) => s + v, 0) * px : long; if (own * 1.15 < need) { at.x = top.x; at.y = top.y; long2 = Math.min(2.1, need / own + 0.1); } }
    // a call: short arms on a big head stretch as far as the jaw, or the receiver would lie on the chest
    if (who === a0 && part === "ear" && a0.at) { const own = arm ? arm.seg.reduce((s, v) => s + v, 0) * px : long, need = Math.hypot(a.x + a0.at.head.x - sh.x, a.y + a0.at.head.y + a0.at.r * 0.5 - sh.y) + a0.at.r * 0.5; if (own * 1.15 < need) long2 = Math.min(2.1, need / own + 0.15); }
    if (lent && arm) { at.x = far.x; at.y = far.y; long2 = Math.min(2.1, Math.max(1, l / Math.max(1, arm.seg.reduce((s, v) => s + v, 0) * px) + 0.1)); }
    // a face far above their own: the arm goes out in front, no higher than their own chin, and the tall one bends to it (where.ts bow)
    if (who && who !== a0 && touch.target && tooHigh(pl.actors, a0.who, touch.target)) { const lid = a.y + (a0.at ? (feeds ? a0.at.head.y - a0.at.r * 0.4 : a0.at.chin.y + a0.at.r * 0.1) : -0.7 * H); /* (beyond their own face there is nothing of it to cover) */ const clear = !!a0.at && (at.x - a.x - a0.at.head.x) * a.face > a0.at.r * 0.6; if (at.y < lid && !clear) { at.y = lid; if (!feeds) at.x = sh.x + (Math.sign(far.x - sh.x) || a.face) * Math.min(Math.abs(far.x - sh.x), Math.sqrt(Math.max(0, long ** 2 - (lid - sh.y) ** 2))); /* (as far as it is asked to go, not past it into the face) */ } }
    // on its way back the hand comes down past the point it touched to its own side, not up through the other one's face on the stage's straight arm
    const k0 = Math.min(1, touch.k ?? 1), k = who === a0 || !who || touch.kind === "reach" ? k0 : smooth01(k0 * 1.6), low = who && who !== a0 && at.y > sh.y ? 1 - k0 : 0; if (low > 0) { at.x += (a.x + a.face * 0.16 * H - at.x) * low; at.y += (a.y - 0.4 * H - at.y) * low; }
    // (whoever takes a thing closes their fingers round it: a little past the middle between the two)
    if (half && pl.shot.actions?.some((x) => x.kind === "give" && x.to === a.who && x.thing !== a.held)) at.x += a.face * 0.04 * H * k;
    // what is shown to a face stops in front of it, where it can be seen
    // (a length of it before the face and no higher than the chin: never laid over an eye)
    // (and it is no bigger than the head of whoever it is for: a big man's phone before a tiny granny)
    const big = who?.at ? who.at.r * (part === "ear" ? 1.6 : 2) : 0; if (held && who?.at && who !== a0 && held.size > big) { const q = Math.max(0.45, big / held.size), s = 1 - (1 - q) * k; held = { ...held, node: <g transform={`scale(${s.toFixed(3)})`}>{held.node}</g>, size: held.size * s }; }
    if (held && who && who !== a0 && /mouth|face|eyes|nose/.test(part ?? "")) { const to = Math.sign(at.x - a.x || a.face), g = who.at; if (g) { const lips = part === "mouth" && (g.mouth.x - g.head.x) * -to > 0 ? Math.abs(g.mouth.x - g.head.x) : g.r * 1.04, edge = who.x + g.head.x - to * (Math.min(g.r * 1.3, Math.max(g.r * 0.95, lips)) + held.size * 0.42 + 3), low = who.y + g.chin.y + held.size * 0.12; at.x += ((at.x - edge) * to > 0 ? edge - at.x : 0) * k; at.y += Math.max(0, low - at.y) * k; } else at.x -= to * (28 + held.size * 0.55) * k; }
    // (the stroke of the hand goes on top of the point it works at)
    const at2 = { x: at.x + a.face * 16 + (touch.off2?.x ?? 0), y: at.y + 10 + (touch.off2?.y ?? 0) }; if (!half && touch.off) { at.x += touch.off.x; at.y += touch.off.y; if (Math.abs(touch.off.x) + Math.abs(touch.off.y) > 30) long2 = Math.max(long2 ?? 1, 1.35); }
    reach.push({ by, at, k, ...(half ? { give: true, hug: "hand" as const } : {}), ...(who && who !== a0 && /ear|cheek|face|eyes|mouth|nose|chin|forehead|hair|head/.test(part ?? "") && a0.at && at.y < a.y + a0.at.chin.y ? { past: true } : {}), ...(long2 ? { long: long2 } : {}), ...(who === a0 && part === "over" ? { over: true } : {}), ...(who === a0 && part === "ear" && !lent ? { ear: word && /handset|receiver/i.test(word) ? "mid" as const : true } : {}), ...(who && who !== a0 && /cheek|face|eyes|nose|chin|forehead/.test(part ?? "") ? { face: true } : {}), ...(who?.at && who !== a0 && part === "ear" ? { beside: { x: who.x + who.at.head.x + Math.sign(a.x - who.x) * who.at.r * 1.5, y: who.y + who.at.head.y + who.at.r * 1.15 } } : {}) }); if (touch.part === "graspers") reach.push({ by: 1, at: at2, k, ...(who === a0 && part === "ear" ? { ear: true } : {}) });
  }
  // something big held before them that would lie over the face of somebody near is no bigger than the room there is
  if (held && !(share && /\bwig|পরচুলা/i.test(`${word} ${t.things?.find((x) => x.id === word)?.what ?? ""}`)) && held.size > 120 && a0.at && !a.ride && !(touch && (touch.k ?? 0) > 0.02)) for (const q of pl.actors) { if (q === a0 || !q.at || q.ride || q.thingPx || q.variant === "none" || q.spot.endsWith(".outside")) continue; const hx = a.x + a0.at.hand.x, hy = a.y + a0.at.hand.y, fx = q.x + q.at.head.x, fy = q.y + q.at.head.y; if (Math.abs(fy - hy) > held.size * 0.5 + q.at.r || q.y > a.y + 20) continue; const room = Math.max(0, Math.abs(fx - hx) - q.at.r * 1.15) / 0.95, s = Math.max(big ? 0.82 : 0.42, Math.min(1, room / held.size)); if (s < 1) held = { ...held, node: <g transform={`scale(${s.toFixed(3)})`}>{held.node}</g>, size: held.size * s }; }
  // a microphone is spoken into: it stays before the chin whatever the other arm does, not down at the belly behind the sleeve
  if (mic && held && a0.at && body.form === "upright" && !a.ride && !hug && o.bound < 0.5 && !reach.some((q) => q.by === 0)) reach.push({ by: 0, at: { x: a.x + a0.at.head.x + a.face * a0.at.r * 1.25, y: a.y + a0.at.head.y + a0.at.r * 1.7 }, k: 1, long: 1.5 });
  const stain = a0.worn?.some((w) => w.kind === "stain"), worn = a0.worn?.filter((w) => w.kind !== "stain" && !GARMENT[w.kind]).map((w) => ({ key: w.kind, joint: ({ head: "head", neck: "neck", haN: "hand", chest: "shoulder" } as const)[wornPlace(w, 1).joint], node: (r: number) => { const q = wornPlace(w, r); return <g transform={`translate(${q.dx.toFixed(1)} ${q.dy.toFixed(1)})`}>{o.draw.worn(w.thing, w.kind, q.px)}</g>; } }));
  const below = a.pose.hip < 100 && !a.ride ? Math.min(Math.max(0, GROUND - a.y), 0.26 * px) : undefined;
  // (somebody who walks is drawn anew in every frame anyway)
  const seen = (a as SeenActor).seen, k = seen?.k0 && !a.walking && !a.ride ? seen.k / seen.k0 : 1;
  return { k, now: atStart({ recipe, a, talk: o.talk, blink: o.blink, sec: pl.g / fps, ...(far1 ? { by: 1 as const } : {}), floorPx: below && below > 30 ? below : undefined, reach, held, worn, stain }, k), y: a.y };
}
