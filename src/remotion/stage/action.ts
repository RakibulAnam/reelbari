import { BASE, FLOOR, type Layout } from "./catalog";
import type { Action } from "./types";

/**
 * Plays out what HAPPENS in a story: a ball is kicked and flies, a stack is hit and goes down, a thing is handed
 * over or dropped. Pure numbers for one frame, from every action up to it in this place, so a can that fell in
 * one scene is still on the ground in the next. The 2D stage and Toon World both draw from this.
 *
 * Timings (frames at 30 fps): a wind-up of 8 before the strike, the strike ON the action's frame, a flight of
 * 9 to 16 by distance, a follow-through of 10, a topple of 12 with a bounce, an impact burst of 9, a shake of 7.
 */
/** x, y: where it is on the stage (y is the ground line it is over or on); lift: how high above that ground */
export type Loose = { id: string; x: number; y: number; lift: number; rot: number };
export type ActionNow = {
  /** things in the air or lying on the ground (not in anybody's hand, not standing in the set) */
  loose: Loose[];
  /** set pieces that have been knocked: degrees fallen (signed, away from the blow) and how far they slid */
  topple: Record<string, { angle: number; slide: number }>;
  /** a pose somebody is pulled into by an action, and how strongly (0..1) */
  pose: Record<string, { name: string; w: number; face?: 1 | -1 }>;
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
type Body = { who: string; x: number; y: number; scale: number; face: 1 | -1 };
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** falls over and settles with one small bounce */
const fallen = (t: number) => { const u = clamp(t); return u < 0.72 ? (u / 0.72) ** 2 : 1 - 0.12 * Math.sin(((u - 0.72) / 0.28) * Math.PI); };

export const WINDUP = 8, FOLLOW = 10;
export function playActions(list: (Action & { f: number; end?: number })[], g: number, bodies: Body[], layout: Layout, thingTall: (id: string) => number): ActionNow {
  const out: ActionNow = { loose: [], topple: {}, pose: {}, held: {}, stagger: {}, bursts: [], shake: 0, focus: null, lifted: {}, flying: {} };
  const rest = new Map<string, Loose | null>(); // where each travelling thing is now (null = gone from the picture)
  const body = (id?: string) => bodies.find((b) => b.who === id);
  const piece = (id?: string) => layout.placed.find((p) => p.id === id);
  const groundOf = (p: { x: number; w: number }) => ({ x: p.x + p.w / 2, y: FLOOR + BASE - 30 });
  for (const ac of [...list].sort((a, b) => a.f - b.f)) {
    const d = g - ac.f;
    if (d < -26) continue;
    const doer = body(ac.who), toBody = body(ac.to), toPiece = toBody ? undefined : piece(ac.to);
    const tall = toPiece?.kind === "thing" && toPiece.thing ? Math.min(900, thingTall(toPiece.thing) * 640) : toPiece ? 420 : 0;
    // where it is aimed: a person's chest, the upper part of a piece, or out of the picture
    const aim = toBody ? { x: toBody.x, y: toBody.y - 330 * toBody.scale, ground: toBody.y }
      : toPiece ? { x: groundOf(toPiece).x, y: groundOf(toPiece).y - tall * 0.6, ground: groundOf(toPiece).y + 46 }
      : doer ? { x: doer.x + doer.face * 1500, y: doer.y - 520, ground: doer.y } : null;
    const dir: 1 | -1 = doer && aim ? (aim.x >= doer.x ? 1 : -1) : 1;
    const impact = (at: number, x: number, y: number) => { const t = g - at; if (t >= 0 && t < 9) out.bursts.push({ x, y, age: t }); if (t >= 0 && t < 7) out.shake = (t % 2 ? -1 : 1) * (1 - t / 7); };
    const knock = (at: number) => {
      const t = g - at;
      if (t < 0) return;
      if (toPiece) out.topple[toPiece.id] = { angle: dir * 86 * fallen(t / 12), slide: dir * 70 * clamp(t / 12) };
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
          const w = t < 0 ? 0 : t < 7 ? (t / 7) ** 2 : t > 58 ? Math.max(0, (70 - t) / 12) : 1;
          if (t < 0) out.pose[faller.who] = { name: "startled", w: (t + 4) / 4 };
          else out.pose[faller.who] = { name: "fallen", w };
          impact(ac.f + 6, faller.x + faller.face * 60, faller.y - 30);
        }
        if (g >= ac.f - 14 && g <= ac.f + 40) out.focus = { x0: faller.x - 260, x1: faller.x + 260, top: faller.y - 560 * faller.scale, bottom: faller.y + 60 };
        continue;
      }
      knock(ac.f); continue;
    }
    if (!doer) continue;
    if (ac.kind === "hit") {
      out.pose[ac.who!] = d < 0 ? { name: "swing", w: clamp((d + WINDUP) / WINDUP), face: dir } : { name: "give", w: clamp(1 - d / FOLLOW), face: dir };
      knock(ac.f); watch(ac.f + 20);
      continue;
    }
    const id = ac.thing!;
    const hand = { x: doer.x + dir * 62 * doer.scale, y: doer.y - 300 * doer.scale }, feet = { x: doer.x + dir * 58 * doer.scale, y: doer.y - 4 };
    if (ac.kind === "give") {
      if (d < 4) { out.held[ac.who!] = id; } else { out.held[ac.who!] = null; if (toBody) out.held[toBody.who] = id; }
      rest.set(id, null);
      if (d >= -6 && d < 14) { const w = clamp((d + 6) / 6) * clamp((14 - d) / 6); out.pose[ac.who!] = { name: "give", w, face: dir }; if (toBody) out.pose[toBody.who] = { name: "give", w, face: (-dir) as 1 | -1 }; }
      continue;
    }
    if (ac.kind === "drop") {
      if (d < 0) { out.held[ac.who!] = id; rest.set(id, null); continue; }
      out.held[ac.who!] = null;
      const t = clamp(d / 8), bounce = d > 8 ? Math.abs(Math.sin((d - 8) / 3)) * 26 * Math.exp(-(d - 8) / 5) : 0;
      rest.set(id, { id, x: feet.x, y: doer.y - 4, lift: lerp(300 * doer.scale, 0, t * t) + bounce, rot: d < 14 ? d * 22 : 310 });
      if (d < 16) out.pose[ac.who!] = { name: "startled", w: clamp(d / 3) * clamp((16 - d) / 6) };
      impact(ac.f + 8, feet.x, doer.y - 10);
      continue;
    }
    // kick or throw
    if (!aim) continue;
    const from = ac.kind === "kick" ? feet : hand;
    const dist = Math.hypot(aim.x - from.x, aim.y - from.y), T = Math.round(clamp(dist / 46, 9, 16));
    watch(ac.f + T + 18);
    if (d < 0) {
      // getting ready: the thing is at the foot or in the hand, the body winds up
      if (ac.kind === "kick") rest.set(id, { id, x: from.x, y: doer.y - 4, lift: 0, rot: 0 }); else { out.held[ac.who!] = id; rest.set(id, null); }
      if (d >= -WINDUP) out.pose[ac.who!] = { name: ac.kind === "kick" ? "kickBack" : "swing", w: clamp((d + WINDUP) / (WINDUP - 2)), face: dir };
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
    const t2 = d - T, back = -dir * Math.min(t2 * 9, 150);
    rest.set(id, { id, x: aim.x + back, y: aim.ground, lift: Math.max(0, (aim.ground - aim.y) * (1 - clamp(t2 / 7)) ** 2 + Math.abs(Math.sin(t2 / 3.2)) * 44 * Math.exp(-t2 / 7)), rot: t2 < 24 ? (T + t2) * 30 * -dir : 700 });
  }
  for (const [id, l] of rest) if (l && !Object.values(out.held).includes(id)) out.loose.push(l);
  return out;
}
