import type { ActorKey } from "../../../remotion/stage/types";
import { fliesByName } from "../../../remotion/stage/airborne";
import { isEngine } from "../../studio/things";
import type { Told } from "../types";
import type { Loc, Scene } from "./scene";
import { HOVERS, OF_SEA } from "../kinds"; import { metres, pieceAt, px, ROW, words } from "./spots";

/**
 * WHAT AN ANIMAL DOES, WITH WHAT IT HAS. It has no hands: whatever the record has it do to a thing it does with its mouth, at the thing or on the ground before it, as long as the words last. */
type D = Told["deeds"][number];
const beastOf = (S: Scene, who: string) => { const x = S.t.things?.find((q) => q.id === who); return x && S.alive(who) && !isEngine(x) ? x : undefined; };
export const winged = (S: Scene, who: string): boolean => { const x = beastOf(S, who); return !!x && fliesByName({ id: who, what: `${x.what}`.split(/,|\b(?:with|in|on|at|of)\b/)[0] }); };
/** what goes on for a while, and what is done once */
const ON = /^(?:eat|drink|search|bend|work|cut|wipe|cook|play|blow|other)$/, ONCE = /^(?:take|catch|reach|touch|pull|lift|hold|carry|open|hit|bump|tear)$/;
/** what an animal has before its mouth in this scene: it lies there, wherever the story first put it */
const FOOD = new WeakMap<Scene, Map<string, { who: string; s: number }>>();
export function beastAct(S: Scene, who: string, d: D, s: number): boolean {
  /* (dolphins that jump are seen while they jump, one after the other, whatever they are afterwards) */ const sea = S.mem.men.get(who); if (d.do === "jump" && sea && S.mem.tr.wade && OF_SEA.test(words(who).replace(/\d$/, ""))) { const n = Math.max(0, Number(/(\d)$/.exec(who)?.[1] ?? 1) - 1), a = Math.min(Math.max(0, s - 0.45) + n * 0.2, S.sec - 1.2), was = sea.loc; if (was.kind === "off") sea.loc = { ...was, x: 1.1 - n * 0.45 }; if (leaps(S, who, a)) { sea.loc = was; S.rungs[d.n] = "a"; return true; } }
  const x = beastOf(S, who), m = S.mem.men.get(who); if (!x || !m || m.loc.kind === "off" || m.loc.kind === "air" || d.to && S.isOne(d.to) || !(ON.test(d.do) || ONCE.test(d.do))) return false;
  if (d.do === "pull" && d.to && S.mem.cars.has(d.to)) { S.rungs[d.n] = "a"; return true; } // (the cart comes after it: vehicles.ts)
  const goes = ON.test(d.do), id = [d.with, d.to].find((q) => q && !S.isOne(q) && (S.drawn(q) || pieceAt(S.L, q))), thing = id ? S.drawn(id) : undefined, piece = id ? pieceAt(S.L, id) : undefined, a = Math.max(0, Math.min(s - 0.15, S.sec - 0.9)), next = Math.min(S.sec, ...S.told.deeds.filter((q) => q !== d && S.who(q.who).includes(who) && S.at(q.at) > s + 0.2).map((q) => S.at(q.at))), end = goes ? Math.max(a + 0.8, next - 0.05) : a + 0.8;
  if (piece && m.loc.kind === "floor") { const px0 = metres(piece.x + piece.w / 2, m.loc.row ?? ROW); if (Math.abs(px0 - m.loc.x) > 0.1) { m.face = px0 > m.loc.x ? 1 : -1; S.key(who, a, { face: m.face }); } }
  // (what it chews or tears stands or hangs as high as it does; what it digs, drinks or picks up is on the ground)
  const high = !!piece && piece.kind !== "thing" && /^(?:eat|pull|take|cut|touch|other)$/.test(d.do) && d.part !== "foot";
  if (thing && !high && !S.told.holds.some((h) => h.v.thing === id && S.at(h.a) <= s && S.at(h.b) > s)) { const l = FOOD.get(S) ?? FOOD.set(S, new Map()).get(S)!; if (!l.has(thing)) l.set(thing, { who, s: a }); }
  S.step(who, a, end - a, { do: goes ? "wipe" : "reach", part: "mouth", target: high ? piece!.id : "floor", n: goes ? Math.max(1, Math.round((end - a) / 0.75)) : 1 });
  S.rungs[d.n] = "a"; return true;
}
/** once everything lies somewhere: what an animal eats lies under its nose, from the first picture on */
export function beastEnd(S: Scene): void {
  for (const [thing, f] of FOOD.get(S) ?? []) { const m = S.mem.men.get(f.who), x = beastOf(S, f.who); if (!m || !x || m.loc.kind !== "floor") continue; const t = S.T(f.s + 0.8), nose = m.loc.x + m.face * (x.height ?? 0.6) * 1.05, at = `@${px(Math.max(-1.45, Math.min(1.45, nose)), ROW)},${ROW}`; S.lays = [{ t: 0, thing, at }, ...S.lays.filter((l) => l.thing !== thing || l.t > t && l.at === null)]; }
}
/** whoever was outside the picture until now is in it from this moment, wherever their path has them */ const here = (S: Scene, who: string, s: number, x: number) => { const at = (S.keys[who] ?? []).filter((k) => k.at && k.t * S.sec <= s + 0.02).pop()?.at; return !at || /^off/.test(at) ? { at: `@${px(x, ROW)},${ROW}`, by: "cut" as const } : {}; };
/** what lives in water and has no wings leaps out of it in an arc, nose first up and nose first down, and again as long as there is time */ function leaps(S: Scene, who: string, s: number): boolean {
  if (!OF_SEA.test(words(who).replace(/\d$/, ""))) return false; const m = S.mem.men.get(who)!, f = (/\d$/.test(who) || m.loc.x > 0 ? -1 : 1) as 1 | -1, n = Math.max(1, Math.min(2, Math.floor((S.sec - s) / 1.9))), T = Math.min(1.7, (S.sec - s) / n), path: { t: number; at: [number, number, number] }[] = [], pitch: { t: number; v: number }[] = [];
  for (let k = 0; k < n; k++) for (let i = 0; i <= 8; i++) { const u = i / 8, t = S.T(Math.min(S.sec, s + k * (T + 0.1) + u * T)); path.push({ t, at: [m.loc.x + f * (-0.6 + (k + u) * 1.2), -0.9 + 2.9 * 4 * u * (1 - u), -2.6] }); pitch.push({ t, v: -52 + 104 * u }); }
  m.face = f; S.sup(who, s, { by: "none", move: "glide", turn: { pitch: pitch as never, yaw: 90 * f }, path }); S.key(who, s, { face: f, pose: "stand", ...here(S, who, s, m.loc.x) } as ActorKey); return true;
}
/** what never stands on anything flutters or hangs in the air where it is: it comes in through the air and stays there */ export function hovers(S: Scene, who: string, loc: Loc, s: number): boolean {
  if (!HOVERS.test(words(who)) || !/^(?:floor|air|high|hang|off)$/.test(loc.kind)) return false; if (loc.kind === "off") return false; const last = S.sups.filter((q) => q.who === who && q.path?.length).at(-1)?.path?.at(-1)?.at, big = /drone|copter/.test(who), y = (S.mem.tr.high && loc.kind !== "floor" ? S.mem.tr.high.h : 0) + (big ? 2.3 : 1.55), off = (S.keys[who] ?? []).some((k) => /^off/.test(k.at ?? "")) && !last, side = loc.x > 0 ? 1 : -1, x0 = last?.[0] ?? (off ? loc.x + side * 2.6 : loc.x), a = off ? Math.max(0, s - 0.9) : s, T = S.sec - a, n = Math.max(3, Math.round(T / (big ? 1.2 : 0.55)));
  const path = Array.from({ length: n + 1 }, (_, i) => { const u = i / n, k = Math.min(1, (u * T) / 1.1), r = big ? 0.12 : 0.34; return { t: S.T(Math.min(S.sec, a + u * T)), at: [(1 - k) * x0 + k * (loc.x + Math.sin(i * 1.9) * r), y + (1 - k) * 0.5 + Math.sin(i * 2.7) * r * 0.6, -0.1 + Math.cos(i * 1.3) * r * 0.5] as [number, number, number] }; });
  S.sups = S.sups.filter((q) => q.who !== who || (q.t ?? 0) < S.T(a) - 1e-6 && q.by === "none"); S.sup(who, a, { by: "none", move: "glide", turn: { pitch: 0, yaw: 90 * -side }, path }); if (S.keys[who]) S.keys[who] = S.keys[who].filter((k) => !/^off(?:Left|Right)$/.test(k.at ?? "")); S.key(who, a, { pose: "stand", at: `@${px(loc.x, ROW)},${ROW}`, by: "cut" } as ActorKey); return true;
}
/** a bird in the air: from where it sat, up and across, in one line that goes on over the sentences; and out of the picture when it is gone */
export function flies(S: Scene, who: string, s: number, was: Loc | undefined, out: boolean): boolean {
  if (!winged(S, who)) return !out && leaps(S, who, s); const m = S.mem.men.get(who)!, last = S.sups.filter((q) => q.who === who && q.path?.length).at(-1)?.path?.at(-1)?.at, sat = was && was.kind !== "air" && was.kind !== "off", x0 = last?.[0] ?? Math.max(-1.1, Math.min(1.1, was && was.kind !== "off" ? was.x : m.loc.x)), y0 = last?.[1] ?? (sat ? (was.kind === "seat" ? 1.35 : 0.05) : 1.75), f = (out ? (m.loc.x > 0 ? 1 : -1) : x0 > 0 ? -1 : 1) as 1 | -1, p = (q: number, x: number, y: number) => ({ t: S.T(Math.min(S.sec, q)), at: [x, y, -0.2] as [number, number, number] });
  if (out) s = Math.max(0.05, Math.min(s, S.sec - 1.3)); m.face = f; const e = Math.min(S.sec, s + (out ? 1.7 : 9)), far = out ? 3.2 : Math.min(1.7, (S.sec - s) * 0.42); m.loc = out ? m.loc : { ...m.loc, x: x0 + f * far };
  if (!S.sups.some((q) => q.who === who) && s > 0.05) S.sup(who, 0, { by: "feet", move: "still" });
  S.sup(who, s, { by: "none", move: "glide", turn: { pitch: 0, yaw: 90 * f }, path: [p(s, x0, y0), p(s + (e - s) * 0.35, x0 + f * far * 0.3, Math.max(y0 + 0.25, 1.75)), p(e, x0 + f * far, out ? 2.9 : 2)] });
  S.key(who, s, { face: f, pose: "stand", ...(out ? {} : here(S, who, s, x0)) } as ActorKey); if (out && e < S.sec - 0.05) S.key(who, e, { at: "off", by: "cut" } as ActorKey); return true;
}
