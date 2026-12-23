import type { Thing } from "../schema";
import { FLOOR, H, W, type Placed } from "./catalog";
import { blendPose, POSES, walkPose, type Pose } from "./rig";
import type { ActorNow } from "./play";
import type { GlassKey, ShadeDoes, ShadeKey } from "./types";

/**
 * SHADOWS AND REFLECTIONS AS ACTORS (docs/ENGINE_CAPABILITIES.md 4 and 5). A shadow can be missing, doubled, do
 * something its owner does not, or belong to nobody; a mirror, a dark screen or still water can show who stands before
 * it, somebody else, somebody older, or nobody at all. The story writes it on the shot (`shades`, `glass` in types.ts)
 * and it lasts until another key changes it.
 *
 * This file is the pure half, shared by every art style: what each shadow and each glass is doing at this frame, the
 * pose it is in, where it falls. Stage.tsx draws it on paper, stage3d/shades3.ts builds it.
 */
export const SHADE_DOES = ["follow", "still", "wave", "point", "reach", "walk", "dance", "grow", "turn", "beckon"] as const satisfies readonly ShadeDoes[];

export type ShadeNow = { /** whose it is; null: nobody's */ who: string | null; n: number; does: ShadeDoes; like?: string; x?: number; /** frames since it began to do this */ age: number };
/** Every shadow the story has spoken of by frame g; null while it has said nothing about shadows (they are then drawn, or not, as ever). */
export function shadesAt(keys: readonly (Omit<ShadeKey, "t"> & { f: number })[], g: number): ShadeNow[] | null {
  const now = new Map<string, ShadeNow>(); let any = false;
  for (const k of [...keys].sort((a, b) => a.f - b.f)) {
    if (k.f > g) continue; any = true; const id = k.who ?? "", was = now.get(id), n = k.n ?? was?.n ?? 1, does = k.does ?? was?.does ?? "follow";
    if (!k.who && n === 0) { now.delete(id); continue; }
    now.set(id, { who: k.who ?? null, n, does, ...(k.like ?? was?.like ? { like: k.like ?? was?.like } : {}), ...(k.x ?? was?.x ? { x: k.x ?? was?.x } : {}), age: was?.does === does ? was.age + 0 : g - k.f });
  }
  return any ? [...now.values()] : null;
}

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k: number) => k * k * (3 - 2 * k);
/** What a shadow that has a will of its own is doing: its pose, how far it has gone from its owner (px along the ground), its size and which way it looks. */
export function shadeAct(does: ShadeDoes, age: number, fps: number, base: Pose): { pose: Pose; dx: number; k: number; turn: 1 | -1 } {
  const s = age / fps, on = ease(clamp(s / 0.7)), to = (p: Pose) => blendPose(base, p, on), P = POSES, out = { dx: 0, k: 1, turn: 1 as 1 | -1 };
  switch (does) {
    case "still": return { ...out, pose: P.stand };
    // slowly: a hand that waves by itself is worse the calmer it is
    case "wave": { const q = Math.sin(s * 3.4); return { ...out, pose: to({ ...P.wave, armN: [148 + q * 7, 186 + q * 24] }) }; }
    case "beckon": { const q = Math.sin(s * 3.8) * 0.5 + 0.5; return { ...out, pose: to({ ...P.give, armN: [78, 96 + q * 62] }) }; }
    case "point": return { ...out, pose: to(P.point) };
    case "reach": return { ...out, pose: to({ ...P.leanIn, armN: [86, 96], armF: [74, 88] }), dx: 40 * on };
    case "walk": return { ...out, pose: blendPose(base, walkPose((s * 0.9) % 1), on), dx: 150 * Math.max(0, s - 0.3) };
    case "dance": { const q = Math.sin(s * 6); return { ...out, pose: to({ ...P.cheer, lean: q * 9, armN: [140 + q * 22, 172 + q * 20], armF: [140 - q * 22, 172 - q * 20], legN: [10 + q * 14, -6], legF: [-12 + q * 12, 4] }) }; }
    case "grow": return { ...out, pose: base, k: 1 + 0.75 * ease(clamp(s / 2.6)) };
    case "turn": return { ...out, pose: base, turn: age > 4 ? -1 : 1 };
    default: return { ...out, pose: base };
  }
}

/** where shadows fall: away from the lamp of the place, along the ground outside, up the wall indoors */
export type ShadeCast = { wall: boolean; lamp: number };
export function shadeCast(placed: readonly Placed[], indoor: boolean): ShadeCast { const l = placed.find((p) => p.kind === "lamp"); return { wall: indoor, lamp: l ? l.x + l.w / 2 : 150 }; }
/** per px of height: how far a shadow goes across and towards us. A second one goes its own way. */
export function shadeSlope(c: ShadeCast, x: number, i: number, n: number, y = 1610, tall = 720): { sx: number; sy: number } {
  // (all of it is in the picture, a lifted hand too: what a shadow does is seen at its far end)
  const far = tall * 1.12, fit = (s: 1 | -1) => ({ sx: s * clamp((s > 0 ? W - 70 - x : x - 70) / far, 0.3, 0.95), sy: clamp((H - 90 - y) / far, 0.16, 0.42) }), side = x >= c.lamp ? 1 : -1;
  if (n < 2) return fit(side);
  // the second, the one with a will of its own, goes where there is most room
  const roomy = x > W / 2 ? -1 : 1; return fit(i === 0 ? (-roomy as 1 | -1) : roomy);
}
/** whoever sits up on a branch or a roof under the sky throws a shadow on the ground below; nobody's own falls beside theirs */
export function shadeCasters(actors: readonly ActorNow[], wall: boolean): ActorNow[] {
  return actors.filter((a) => !a.thingPx && a.variant !== "none" && a.variant !== "hidden" && !a.spot.startsWith("off")).flatMap((a) => (a.layer === "floor" && !a.lift && (wall || a.y > FLOOR + 150) ? [a] : !wall && /\.(?:branch2?|top|roof)$/.test(a.spot) && !a.walking ? [{ ...a, y: FLOOR + 330, layer: "floor" as const, spot: "below", lift: undefined, held: null } as ActorNow] : []));
}
/** where a shadow with no owner falls: in a row with the shadows from up there, else where nobody stands */
export function shadeFree(stands: readonly ActorNow[]): number {
  const up = stands.filter((a) => a.spot === "below").map((a) => a.x); if (up.length) { const r = Math.max(...up) + 190; return r < W - 200 ? r : Math.max(110, Math.min(...up) - 190); }
  return [820, 260, 540, 960, 120].sort((p, q) => Math.min(400, ...stands.map((a) => Math.abs(a.x - q))) - Math.min(400, ...stands.map((a) => Math.abs(a.x - p))))[0];
}
/** a shadow on a wall stands a step beside its owner, a little bigger than they are */
export const wallSide = (c: ShadeCast, x: number, i: number, n: number): 1 | -1 => {
  if (n < 2) return x >= c.lamp ? 1 : -1; const roomy = x > W / 2 ? -1 : 1; // (the one with a will of its own has the room to be seen in)
  return i ? roomy : (-roomy as 1 | -1);
};
export const WALL_SHADE = { k: 1.16, dx: 150, foot: FLOOR + 34 };

// ───────────── glass ─────────────
const MIRROR = /\bmirror|looking ?glass|আয়না|আয়না|আরশি/i, SCREEN = /\btv\b|televis|monitor|\bscreen\b|laptop|টিভি|টেলিভিশন|পর্দা/i;
export const isMirror = (t: Pick<Thing, "id" | "what"> | undefined | null): boolean => !!t && MIRROR.test(`${t.id} ${t.what}`) && !/rear ?view|sunglass/i.test(t.what);
/** a standing mirror is as tall as it is, not an armful */
export const mirrorPx = (height: number): number => Math.min(640, height * 600);
export const isScreen = (t: Pick<Thing, "id" | "what"> | undefined | null): boolean => !!t && SCREEN.test(`${t.id} ${t.what}`);
export type GlassNow = { in: string; shows: string; age?: "older" | "younger"; mood?: GlassKey["mood"]; does?: ShadeDoes; since: number };
/** what a glass shows at frame g: the newest word on it, else a mirror tells the truth and a screen shows nothing */
export function glassAt(keys: readonly (Omit<GlassKey, "t"> & { f: number })[], g: number): Map<string, GlassNow> {
  const now = new Map<string, GlassNow>();
  for (const k of [...keys].sort((a, b) => a.f - b.f)) if (k.f <= g) { const { f, ...q } = k; now.set(k.in, { ...q, since: g - f }); }
  return now;
}
/** Who is seen in a glass standing at x: those near enough to stand before it, the nearest first. */
export function before(actors: readonly ActorNow[], x: number, small: boolean): ActorNow[] {
  return actors.filter((a) => !a.thingPx && a.variant !== "none" && a.variant !== "hidden" && !a.spot.startsWith("off") && Math.abs(a.x - x) < (small ? 420 : 560) && Math.abs(a.pose.lean) < 60).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)).slice(0, small ? 1 : 2);
}
/** a vampire, a ghost: the glass may say nobody is there, or somebody else is */
export function inGlass(g: GlassNow | undefined, mirror: boolean, near: ActorNow[]): { a: ActorNow; as: string }[] {
  const shows = g?.shows ?? (mirror ? "true" : "nobody"); if (shows === "nobody" || shows === "back") return [];
  if (shows === "true") return near.map((a) => ({ a, as: a.who }));
  // somebody the story names: alone, in the place of whoever stands there, doing what they do
  return near.length ? [{ a: near[0], as: shows }] : [];
}
