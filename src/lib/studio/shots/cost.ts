import type { SetupId } from "../../../remotion/stage/cam";
import type { TemplateId } from "../../../remotion/schema";
import type { JokeId } from "../../looks/direction/types";
import { RANK, type Cand } from "./setups";

/** What a finished reel used, so that the customer's next one in this style is another film:
 *  { style: "clay", opening: "small-wrong-thing", ending: "wide-three", signatures: ["deadpan"], joke: "lateSmallThing", palette: "dusk", place: "kitchen" } */
export type Fingerprint = { style: TemplateId; opening: SetupId; ending: SetupId; signatures: SetupId[]; joke: JokeId; palette: string; place: string };

/** a set-up as it is used: which side of the people the camera stands on, and who is in it */
export type Used = { c: Cand; side: 1 | -1; subject?: string; /** where everybody in it is on the picture, from left to right */ x: Record<string, number> };
/** nearer than this two neighbours look like a mistake: 25 degrees round, 15 up or down, one and a half sizes, another person alone, or another page */
export function tooAlike(a: Used, b: Used): boolean {
  if ((a.c.page || b.c.page) && a.c.id !== b.c.id) return false;
  const solo = (u: Used) => RANK[u.c.size] > 2; if (solo(a) && solo(b) && a.subject && b.subject && a.subject !== b.subject) return false;
  return Math.abs(a.c.yaw * a.side - b.c.yaw * b.side) < 25 && Math.abs(a.c.pitch - b.c.pitch) < 15 && Math.abs(RANK[a.c.size] - RANK[b.c.size]) < 1.5;
}
/** left stays left: how many pairs that both pictures show have changed sides */
export function flips(a: Used, b: Used): number {
  const both = Object.keys(a.x).filter((w) => b.x[w] !== undefined); let n = 0;
  for (let i = 0; i < both.length; i++) for (let j = 0; j < i; j++) { const p = a.x[both[i]] - a.x[both[j]], q = b.x[both[i]] - b.x[both[j]]; if (Math.abs(p) > 50 && Math.abs(q) > 50 && Math.sign(p) !== Math.sign(q)) n++; }
  return n;
}
const tight = (u: Used) => u.c.size === "close" || u.c.size === "insert";
/** what it costs to cut from one to the other. fresh: the second one is in another place, where everything is new */
export function stepCost(a: Used, b: Used, fresh: boolean, flat: boolean): number {
  let c = 0; const same = a.c.id === b.c.id;
  if (same && (!fresh || b.c.own)) c += fresh ? 2 : a.side === b.side || !a.c.yaw ? 6 : 4; else if (!fresh && tooAlike(a, b)) c += flat ? 2.6 : 4.5; else if (fresh && tooAlike(a, b)) c += 0.8;
  if (!fresh) { const f = flips(a, b); if (f) c += a.c.angle === "behind" || b.c.angle === "behind" || b.c.angle === "top" ? 1 : 3; if (b.subject && a.subject === b.subject && Math.abs((a.x[a.subject!] ?? 540) - (b.x[b.subject] ?? 540)) > 430) c += 0.8; }
  if (tight(a) && tight(b)) c += 4; if (a.c.angle === b.c.angle) c += flat ? 0.15 : 0.5; if (a.c.size === b.c.size) c += 0.35;
  return c;
}
/** a number 0..1 that is always the same for the same words */
export function chance(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return ((h >>> 0) % 100000) / 100000; }
