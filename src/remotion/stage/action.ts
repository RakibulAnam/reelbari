import { BASE, FLOOR, type Layout } from "./catalog";
import type { Action, Shot } from "./types";
import type { BindBody, BindCtx, V2 } from "./bind";
import { linkContacts } from "./grapple";
import type { ActorNow } from "./play";
import type { ContactKind } from "./contact";

/**
 * Plays out what HAPPENS in a story: a ball is kicked and flies, a stack is hit and goes down, a thing is handed
 * over or dropped. Pure numbers for one frame, from every action up to it in this place, so a can that fell in
 * one scene is still on the ground in the next. The 2D and the 3D stage both draw from this.
 *
 * Timings (frames at 30 fps): a wind-up of 8 before the strike, the strike ON the action's frame, a flight of
 * 9 to 16 by distance, a follow-through of 10, a topple of 12 with a bounce, an impact burst of 9, a shake of 7.
 */
/** x, y: where it is on the stage (y is the ground line it is over or on); lift: how high above that ground */
export type Loose = { id: string; /** the so many-th length of a rope, and how deep in the room it is */ n?: number; d?: number; /** spread over somebody, so far from the middle of them */ over?: { who: string; dx: number; dy: number }; rope?: (actors: readonly ActorNow[], depthOf: (a: ActorNow) => number, cars?: readonly { m: { id: string; size: readonly number[] }; f: { p: readonly number[]; x: readonly number[]; z: readonly number[] } }[]) => Loose[]; /** on this piece of the set, its foot so many px over the foot of the piece: a modelled world puts it on the real surface, as far back as the piece is */ stands?: { on: string; up: number; /** ... and so many px behind its front edge */ back: number }; /** it sits on somebody (a cat on a shoulder, a bird on a head): where they go it goes */ on?: { who: string; part: string; /** so much over that point, px */ up?: number }; x: number; y: number; lift: number; rot: number; /** hung on the wall or lying on a piece of the back row: people on the floor are in front of it */ back?: true; /** put there, not on its way: whoever stands nearer to us than it lies is in front of it */ rest?: true; under?: true; ring?: true; /** half under what stands there: drawn before it */ below?: true; /** from the ceiling */ hung?: true; /** flat on the wall, behind everybody and everything that stands before it */ wall?: true; /** on its way down out of this one's hand, and how far (0..1): it starts at the hand as it is drawn */ from?: string; fell?: number };
export type ActionNow = {
  /** things in the air or lying on the ground (not in anybody's hand, not standing in the set) */
  loose: Loose[];
  /** set pieces that have been knocked: degrees fallen (signed, away from the blow) and how far they slid */
  topple: Record<string, { angle: number; slide: number }>;
  /** a pose somebody is pulled into by an action, and how strongly (0..1) */
  pose: Record<string, { name: string; w: number; face?: 1 | -1; /** the pose it comes out of (a wind-up, a start), still that much there */ under?: { name: string; w: number } }>;
  /** who holds what because of an action (null = their hand was emptied) */
  held: Record<string, string | null>;
  /** people knocked back: how far (px, signed) */
  stagger: Record<string, number>;
  bursts: { x: number; y: number; age: number }[];
  shake: number;
  /** when something is happening: the stretch of the stage the camera must show (stage px) */
  focus: { x0: number; x1: number; top: number; bottom: number } | null;
  /** set pieces that are taking off (a lift): how far they have moved (stage px; dy is UP) and their tilt (degrees) */
  lifted: Record<string, Lift>;
  /** people (or acting things) who float or fly up by themselves */
  flying: Record<string, Lift>;
};
/** a lift under way: dx across, dy up (stage px), rot (degrees, + leans clockwise) */
export type Lift = { dx: number; dy: number; rot: number };
/** how far a lift carries a piece or a person: far enough to clear the top of any framing (stage px) */
export const LIFT_PIECE = 2500, LIFT_PERSON = 2200;
/** how high something that took off in an earlier shot cruises (stage px above where it stood) */
export const CRUISE = 820;
/** Where a lift is at global frame g: it eases in (slow at first, then away), tilts as it goes and bobs a little. */
export function liftAt(f0: number, end: number, g: number, far: number, dir: 1 | -1): Lift | null {
  const d = g - f0;
  if (d < 0) return null;
  // after the shot it took off in, it is up there in every later shot of the place: cruising high in the
  // picture with a slow drift and bob (the climax and the end card show it in the sky, not an empty street)
  if (g >= end) { const c = g - end; return { dx: dir * (240 + Math.sin(c / 40) * 60), dy: CRUISE + Math.sin(c / 9) * 22, rot: dir * (-5 + Math.sin(c / 11) * 2) }; }
  const T = Math.max(18, end - f0), u = clamp(d / T), e = Math.pow(u, 2.1);
  // a little hop before it really goes: it lifts a few pixels and settles, then rises
  const hop = Math.sin(Math.min(1, d / 10) * Math.PI) * 26;
  const bob = Math.sin(d / 5.5) * 14 * (1 - u * 0.6) * clamp(d / 8);
  return { dx: dir * 190 * e, dy: far * e + hop * (1 - u) + bob, rot: dir * (-7 * clamp(d / 14) + Math.sin(d / 7.5) * 2.4) };
}
export type Body = { who: string; x: number; y: number; scale: number; face: 1 | -1; /** a body with real shoes: what falls comes to lie in front of the row of feet, so nobody steps through it */ shod?: boolean };
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** falls over and settles with one small bounce */
const fallen = (t: number) => { const u = clamp(t); return u < 0.72 ? (u / 0.72) ** 2 : 1 - 0.12 * Math.sin(((u - 0.72) / 0.28) * Math.PI); };

export const WINDUP = 8, FOLLOW = 10;
/** frames after the strike: a knocked piece lands (fallen() reaches the floor at 0.72 of its 12 frames), a falling
 *  person hits the floor, a dropped thing hits the ground, a thing that hit something bounces to rest */
/** (whoever falls lands on their back: the thud is there, not at the feet) */
export const TOPPLE_LAND = 9, BODY_LAND = 6, DROP_LAND = 8, BOUNCE_LAND = 7;
/** the floor under the front row: what is let go of falls to it, however high the hand that let go was sitting */
const REAL_FLOOR = FLOOR + BASE + 24;
/** where a dropped thing ends: on the floor by the feet, and clear of the knees of somebody who is sitting up on something */
const dropAt = (doer: Body, dir: 1 | -1) => { const up = doer.y < REAL_FLOOR - 60; return { x: clamp(doer.x + dir * (up ? 150 : 58) * doer.scale, 50, 1030), y: up ? REAL_FLOOR : doer.y - 4 + (doer.shod ? 62 : 0) }; };
const groundOf = (p: { x: number; w: number }) => ({ x: p.x + p.w / 2, y: FLOOR + BASE - 30 });
/**
 * Who does an action, to whom or what, and where it is aimed: a person's chest, the upper part of a piece, or out
 * of the picture. Shared by playActions (the picture) and actionContacts (the contact bus), so a sound and a
 * symbol land on exactly the frame and the place the picture shows the hit.
 */
export function aimOf(ac: Action, bodies: Body[], layout: Layout, thingTall: (id: string) => number) {
  const body = (id?: string) => bodies.find((b) => b.who === id);
  const piece = (id?: string) => layout.placed.find((p) => p.id === id);
  const doer = body(ac.who), toBody = body(ac.to), toPiece = toBody ? undefined : piece(ac.to);
  const tall = toPiece?.kind === "thing" && toPiece.thing ? Math.min(900, thingTall(toPiece.thing) * 640) : toPiece ? 420 : 0;
  const aim = toBody ? { x: toBody.x, y: toBody.y - 330 * toBody.scale, ground: toBody.y }
    : toPiece ? { x: groundOf(toPiece).x, y: groundOf(toPiece).y - tall * 0.6, ground: groundOf(toPiece).y + 46 }
    : doer ? { x: doer.x + doer.face * 1500, y: doer.y - 520, ground: doer.y } : null;
  const dir: 1 | -1 = doer && aim ? (aim.x >= doer.x ? 1 : -1) : 1;
  return { doer, toBody, toPiece, tall, aim, dir };
}
/**
 * A piece people ride or sit at (a rickshaw, a built vehicle, a desk with its chair), or one that is part of the
 * place (a wall, a doorway, a shop counter, a house front, anything built taller than a person): a blow from a
 * hand or a spell rings off it, but does not knock it over the way it knocks over a can or a crate stack.
 */
const FIRM_USES = new Set(["vehicle", "wall", "doorway", "counter"]);
const FIRM_KINDS = new Set(["rickshaw", "door", "hut", "building"]);
export function standsFirm(p: Layout["placed"][number] | undefined): boolean {
  if (!p) return false;
  const b = p.build as { use?: string; size?: unknown } | undefined;
  if (FIRM_KINDS.has(p.kind) || (b?.use && FIRM_USES.has(b.use))) return true;
  const tallCm = Array.isArray(b?.size) && typeof b.size[1] === "number" ? b.size[1] : 0;
  if (tallCm >= 220) return true;
  const spots = (p.def as { spots?: Record<string, { kind?: string; layer?: string }> } | undefined)?.spots;
  return !!spots && Object.values(spots).some((sp) => sp && sp.kind === "sit" && sp.layer === "piece");
}
/** where a kicked or thrown thing leaves from (the foot or the hand) and how many frames it flies */
export function flightOf(kind: Action["kind"], doer: Body, dir: 1 | -1, aim: { x: number; y: number }) {
  const hand = { x: doer.x + dir * 62 * doer.scale, y: doer.y - 300 * doer.scale }, feet = { x: doer.x + dir * 58 * doer.scale, y: doer.y - 4 };
  const from = kind === "kick" ? feet : hand;
  const dist = Math.hypot(aim.x - from.x, aim.y - from.y), T = Math.round(clamp(dist / 46, 9, 16));
  return { hand, feet, from, dist, T };
}

/** one moment something lands, relative to its action's frame (see contact.ts) */
export type ActionContact = { d: number; kind: "hit" | "strike" | "fall" | "drop" | "land" | "catch"; x: number; y: number; strength: number; on?: string; thing?: string };
/**
 * The moments an action makes contact, in the picture's own timing (the same frames playActions bursts and shakes
 * on): a hit, a kick's foot on the ball, a thrown thing arriving, a piece toppling to the floor, a body hitting the
 * floor, a dropped thing hitting the ground, a catch. A give or a lift touches nothing hard and has none.
 */
export function actionContacts(ac: Action, bodies: Body[], layout: Layout, thingTall: (id: string) => number): ActionContact[] {
  const out: ActionContact[] = [];
  const { doer, toBody, toPiece, tall, aim, dir } = aimOf(ac, bodies, layout, thingTall);
  const weight = (id?: string) => clamp(0.3 + (id ? thingTall(id) : 0.3) * 0.6, 0.25, 0.8);
  const topple = (d: number) => { if (toPiece) { const gr = groundOf(toPiece); out.push({ d: d + TOPPLE_LAND, kind: "fall", x: gr.x + dir * 70, y: gr.y, strength: clamp(0.45 + tall / 1400, 0.45, 1), on: toPiece.id }); } };
  if (ac.kind === "lift" || ac.kind === "give") return out;
  if (ac.kind === "fall") {
    const faller = toBody ?? doer;
    if (faller && !toPiece) { out.push({ d: BODY_LAND, kind: "fall", x: faller.x - faller.face * 90 * faller.scale, y: faller.y - 30, strength: 0.85, on: faller.who }); return out; }
    topple(0);
    return out;
  }
  if (!doer) return out;
  if (ac.kind === "hit") {
    if (!aim || (!toBody && !toPiece)) return out;
    out.push({ d: 0, kind: "hit", x: aim.x, y: aim.y, strength: 0.8, on: ac.to });
    if (!standsFirm(toPiece)) topple(0);
    return out;
  }
  const id = ac.thing;
  if (ac.kind === "drop") {
    const land = dropAt(doer, dir);
    out.push({ d: DROP_LAND, kind: "drop", x: land.x, y: land.y - 6, strength: weight(id), ...(id ? { thing: id } : {}) });
    return out;
  }
  const fl = aim ? flightOf(ac.kind, doer, dir, aim) : null;
  if (!aim || !fl) return out;
  // kick or throw: the foot meets the ball on the action's frame; a throw leaves the hand without a sound
  if (ac.kind === "kick") out.push({ d: 0, kind: "strike", x: fl.from.x, y: fl.from.y, strength: 0.5, ...(id ? { thing: id } : {}) });
  const miss = ac.result === "miss" || (!toBody && !toPiece);
  if (miss) return out;
  if (ac.result === "catch" && toBody) { out.push({ d: fl.T, kind: "catch", x: aim.x, y: aim.y, strength: 0.35, on: toBody.who, ...(id ? { thing: id } : {}) }); return out; }
  out.push({ d: fl.T, kind: "hit", x: aim.x, y: aim.y, strength: ac.kind === "kick" ? 0.85 : 0.7, ...(ac.to ? { on: ac.to } : {}), ...(id ? { thing: id } : {}) });
  topple(fl.T);
  // the thing bounces off and hits the ground beside the target
  out.push({ d: fl.T + BOUNCE_LAND, kind: "land", x: aim.x - dir * 63, y: aim.ground, strength: weight(id) * 0.5, ...(id ? { thing: id } : {}) });
  return out;
}

export function playActions(list: (Action & { f: number; end?: number })[], g: number, bodies: Body[], layout: Layout, thingTall: (id: string) => number, fades?: (id: string) => boolean, bodiesAt?: (frame: number) => Body[], /** wide and low, it lands on its own bottom, never on its edge: a basket, a tray, a plate */ flat?: (id: string) => boolean): ActionNow {
  const out: ActionNow = { loose: [], topple: {}, pose: {}, held: {}, stagger: {}, bursts: [], shake: 0, focus: null, lifted: {}, flying: {} };
  const rest = new Map<string, Loose | null>(); // where each travelling thing is now (null = gone from the picture)
  for (const ac of [...list].sort((a, b) => a.f - b.f)) {
    const d = g - ac.f;
    if (d < -26) continue;
    // what has left the hand is on its own: it flies from, and lies, where people were at that frame, wherever they go after
    const own = d >= 0 && bodiesAt && (ac.kind === "drop" || ac.kind === "kick" || ac.kind === "throw" || ac.kind === "hit");
    const { doer, toBody, toPiece, aim, dir } = aimOf(ac, own ? bodiesAt(ac.f) : bodies, layout, thingTall);
    const impact = (at: number, x: number, y: number) => { const t = g - at; if (t >= 0 && t < 9) out.bursts.push({ x, y, age: t }); if (t >= 0 && t < 7) out.shake = (t % 2 ? -1 : 1) * (1 - t / 7); };
    const knock = (at: number) => {
      const t = g - at;
      if (t < 0) return;
      if (toPiece) { if (!(ac.kind === "hit" && standsFirm(toPiece))) out.topple[toPiece.id] = { angle: dir * 86 * fallen(t / 12), slide: dir * 70 * clamp(t / 12) }; }
      else if (toBody) { out.stagger[toBody.who] = dir * 46 * clamp(t / 6); if (t < 22) out.pose[toBody.who] = { name: "startled", w: clamp(t / 3) * clamp((22 - t) / 6) }; }
      if (aim) impact(at, aim.x, aim.y);
    };
    const watch = (until: number) => {
      if (!doer || !aim || g < ac.f - 14 || g > until) return;
      const ax = toBody || toPiece ? aim.x : doer.x + dir * 420;
      out.focus = { x0: Math.min(doer.x, ax) - 60, x1: Math.max(doer.x, ax) + 60, top: Math.min(doer.y - 560 * doer.scale, aim.y - 160), bottom: doer.y + 60 };
    };
    if (ac.kind === "lift") {
      // a piece (and whoever rides it) takes off; a person with nobody to carry them floats up by themselves
      const end = ac.end ?? ac.f + 90;
      if (toPiece) { const l = liftAt(ac.f, end, g, LIFT_PIECE, toPiece.flip ? -1 : 1); if (l) out.lifted[toPiece.id] = l; continue; }
      const flier = toBody ?? doer;
      if (flier) { const l = liftAt(ac.f, end, g, LIFT_PERSON, flier.face); if (l) out.flying[flier.who] = { ...l, dx: l.dx * 0.3, rot: l.rot * 0.5 }; }
      continue;
    }
    if (ac.kind === "fall") {
      // a PERSON who falls goes down flat (a slip, a faint, a dumbbell too heavy) and stays down for a beat or two
      const faller = toBody ?? doer;
      if (faller && !toPiece) {
        const t = g - ac.f;
        if (t >= -4 && t < 70) {
          const w = t < 0 ? 0 : t < 7 ? (t / 7) ** 2 : t > 44 ? ((u) => u * u * (3 - 2 * u))(clamp((70 - t) / 26)) : 1; /* (somebody gets up in most of a second, not in a third) */
          if (t < 0) out.pose[faller.who] = { name: "startled", w: (t + 4) / 4 };
          else out.pose[faller.who] = { name: "fallen", w, ...(t < 9 ? { under: { name: "startled", w: clamp((9 - t) / 9) } } : {}) };
          impact(ac.f + BODY_LAND, faller.x - faller.face * 90 * faller.scale, faller.y - 30);
        }
        if (g >= ac.f - 14 && g <= ac.f + 40) out.focus = { x0: faller.x - 260, x1: faller.x + 260, top: faller.y - 560 * faller.scale, bottom: faller.y + 60 };
        continue;
      }
      knock(ac.f); continue;
    }
    if (!doer) continue;
    if (ac.kind === "hit") {
      // (the arm comes over in three frames, there on the frame of the hit: it is seen to swing)
      out.pose[ac.who!] = d < -2 ? { name: "swing", w: clamp((d + WINDUP) / (WINDUP - 3)), face: dir } : { name: "give", w: d < 1 ? (d + 3) / 3 : clamp(1 - d / FOLLOW), face: dir, ...(d < 0 ? { under: { name: "swing", w: 1 } } : {}) };
      knock(ac.f); watch(ac.f + 20);
      continue;
    }
    const id = ac.thing!;
    if (ac.kind === "give") {
      if (d < 4) { out.held[ac.who!] = id; } else { out.held[ac.who!] = null; if (toBody) out.held[toBody.who] = id; }
      rest.set(id, null);
      if (d >= -6 && d < 14) { const w = clamp((d + 6) / 6) * clamp((14 - d) / 6); out.pose[ac.who!] = { name: "give", w, face: dir }; if (toBody) out.pose[toBody.who] = { name: "give", w, face: (-dir) as 1 | -1 }; }
      continue;
    }
    if (ac.kind === "drop") {
      if (d < 0) { out.held[ac.who!] = id; rest.set(id, null); continue; }
      out.held[ac.who!] = null;
      const t = clamp(d / 8), bounce = d > 8 ? Math.abs(Math.sin((d - 8) / 3)) * 26 * Math.exp(-(d - 8) / 5) : 0, land = dropAt(doer, dir), high = land.y - doer.y + 300 * doer.scale;
      // it turns over once and comes to lie on its side, not standing on a corner
      rest.set(id, { id, x: lerp(doer.x + dir * 58 * doer.scale, land.x, t), y: land.y, lift: lerp(high, 0, t * t) + bounce, ...(d < 8 ? { from: ac.who!, fell: t } : {}), rot: (flat?.(id) ? -dir * 360 : /* a cup lies on its handle, whichever way it fell */ dir > 0 ? -270 : 90) * (1 - (1 - clamp(d / 15)) ** 2) });
      if (d < 30) out.pose[ac.who!] = { name: "slump", w: clamp(d / 6) * clamp((30 - d) / 10) };
      impact(ac.f + DROP_LAND, land.x, land.y - 6);
      continue;
    }
    // kick or throw
    if (!aim) continue;
    const { from, dist, T } = flightOf(ac.kind, doer, dir, aim);
    watch(ac.f + T + 18);
    if (d < 0) {
      // getting ready: the thing is at the foot or in the hand, the body winds up
      if (ac.kind === "kick") rest.set(id, { id, x: from.x, y: doer.y - 4, lift: 0, rot: 0 }); else { out.held[ac.who!] = id; rest.set(id, null); }
      const back = ac.kind === "kick" ? "kickBack" : "swing"; if (d >= -2) out.pose[ac.who!] = { name: ac.kind === "kick" ? "kick" : "throw", w: (d + 3) / 3, face: dir, under: { name: back, w: 1 } }; else if (d >= -WINDUP) out.pose[ac.who!] = { name: back, w: clamp((d + WINDUP) / (WINDUP - 3)), face: dir };
      continue;
    }
    out.held[ac.who!] = null;
    if (d < FOLLOW + 4) out.pose[ac.who!] = { name: ac.kind === "kick" ? "kick" : "throw", w: d < 4 ? 1 : clamp((FOLLOW + 4 - d) / FOLLOW), face: dir };
    const arc = ac.kind === "kick" ? 70 + dist * 0.12 : 110 + dist * 0.16;
    const miss = ac.result === "miss" || (!toBody && !toPiece);
    if (miss) {
      // it sails over or past, and out of the picture
      const u = d / T, over = toBody || toPiece ? 170 : 0;
      if (u > 2.6) { rest.set(id, null); continue; }
      const gy = lerp(doer.y, aim.ground, Math.min(u, 1)), air = lerp(doer.y - from.y, aim.ground - aim.y + over, Math.min(u, 1.6));
      rest.set(id, { id, x: lerp(from.x, aim.x, u), y: gy, lift: air + Math.sin(Math.PI * Math.min(u, 1)) * arc * 0.6, rot: d * 38 * dir });
      continue;
    }
    if (d <= T) {
      const u = d / T;
      rest.set(id, { id, x: lerp(from.x, aim.x, u), y: lerp(doer.y, aim.ground, u), lift: lerp(doer.y - from.y, aim.ground - aim.y, u) + Math.sin(Math.PI * u) * arc, rot: d * 38 * dir });
      continue;
    }
    if (ac.result === "catch" && toBody) { out.held[toBody.who] = id; rest.set(id, null); out.pose[toBody.who] = { name: "give", w: clamp(1 - (d - T) / 10) }; continue; }
    // it lands: the target goes down, the thing bounces off and comes to rest beside it
    knock(ac.f + T);
    const t2 = d - T;
    // a spell, a puff of smoke or a ball of light (a thing that floats) bursts on impact; it does not lie on the road for the rest of the scene
    if (fades?.(id)) { rest.set(id, t2 < 3 ? { id, x: aim.x, y: aim.ground, lift: aim.ground - aim.y, rot: 0 } : null); continue; }
    const back = -dir * Math.min(t2 * 9, 150);
    // it rolls on to the next quarter turn and lies there
    const r0 = T * 30, r1 = (Math.ceil((r0 + 400) / 360) * 360 + (flat?.(id) ? 0 : 90));
    rest.set(id, { id, x: aim.x + back, y: aim.ground, lift: Math.max(0, (aim.ground - aim.y) * (1 - clamp(t2 / 7)) ** 2 + Math.abs(Math.sin(t2 / 3.2)) * 44 * Math.exp(-t2 / 7)), rot: -dir * lerp(r0, r1, 1 - (1 - clamp(t2 / 24)) ** 2) });
  }
  for (const [id, l] of rest) if (l && !Object.values(out.held).includes(id)) out.loose.push(l);
  return out;
}

/**
 * Phase 3 (A8, MASTER item 24): the moments a shot's binds and grapples land (a shove's hands on the chest, a thrown
 * body hitting the floor, a slam, a tug's loser stumbling), in the contact bus's own shape: `f` is the reel frame
 * (`s0` is the shot's first frame), `x`, `y` the stage px the picture shows it at. The frames and places come from
 * the same solver the stages draw with (grapple.ts linksAt), so a thud and its symbol land on the body.
 * `bodiesAt(frame)` gives the cast at a frame of the shot (contact.ts: castAt(...).actors0). A shot with no binds
 * and no combat has none.
 */
export function linkBusContacts(shot: Pick<Shot, "binds" | "combat"> | undefined, s0: number, bodiesAt: (frameInShot: number) => readonly BindBody[], len: number, fps: number, ctx: BindCtx, props?: Record<string, V2>): { f: number; kind: ContactKind; x: number; y: number; strength: number; by?: string; on?: string; text?: string; source: "action" }[] {
  if (!shot || (!(Array.isArray(shot.binds) && shot.binds.length) && !shot.combat)) return [];
  return linkContacts(shot, bodiesAt, len, fps, ctx, props).map((c) => ({ f: s0 + c.at, kind: c.kind, x: c.x, y: c.y, strength: c.strength, ...(c.by ? { by: c.by } : {}), ...(c.on ? { on: c.on } : {}), ...(c.text ? { text: c.text } : {}), source: "action" as const }));
}
