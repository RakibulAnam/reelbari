import { clamp, drawOf, mix } from "../math";
import type { Recipe } from "../schema";
import { body as clay, bodyOfClay } from "./rows/clay";
import { body as halftoneComic } from "./rows/halftoneComic";
import { body as lightShadow } from "./rows/lightShadow";
import { body as nakshiKantha } from "./rows/nakshiKantha";
import { body as notebookDoodle } from "./rows/notebookDoodle";
import { body as retro3d } from "./rows/retro3d";
import { body as rubberHose } from "./rows/rubberHose";
import type { BodyRows, BodyStyle, BuildSpec, Who } from "./types";
import { isDressedAnimal, TALL } from "./who";
import { lookOf, type Faced } from "./faces";
import { by, sculptOf } from "./sculpt";

export type * from "./types";
export { whoIs, isHuman, isDressedAnimal, TALL, type CastWords } from "./who";
/**
 * One person in seven bodies. The recipe (stored, the story's) says WHO somebody is; `whoIs` reads that; a style's row
 * (rows/<style>.ts, the only place where its lengths are decided) says how long, wide and round its people are. `bodyFor`
 * folds the two into a recipe that carries its `build`, and everything after it (body.ts, solve.ts, the painters) goes on
 * as before. Folding happens when a reel is read; the folded recipe is never stored, repaired or shown to a designer.
 */
export const BODY_ROWS: Record<BodyStyle, BodyRows> = { clay, lightShadow, nakshiKantha, rubberHose, halftoneComic, retro3d, notebookDoodle };
/** how wide and deep a head is against its height, and how far a recipe's own head may leave that */
const HEAD: Record<BodyStyle, readonly [w: number, d: number, own: number]> = { lightShadow: [0.74, 0.88, 0.25], retro3d: [0.72, 0.86, 0.3], halftoneComic: [0.73, 0.85, 0.35], clay: [0.88, 0.9, 0.6], nakshiKantha: [0.86, 0.86, 0.5], rubberHose: [0.96, 0.94, 0.7], notebookDoodle: [0.96, 0.92, 0.7] };
const REAL: ReadonlySet<BodyStyle> = new Set(["lightShadow", "retro3d", "halftoneComic"]);

/** how many heads tall this person is in the style: the row's, a little more or less for what they are and what was asked */
export function headsFor(style: BodyStyle, r: Pick<Recipe, "heads">, who: Who): number {
  const R = BODY_ROWS[style], q = who.sex === "f" ? 1 : 0, small = who.age === "toddler" || who.age === "child", base = R.heads[who.age][q], k = base / 7.5;
  const hero = R.heroHeads && !small && who.age !== "old" && who.strength > 0.6 ? R.heroHeads - (who.sex === "f" ? 0.2 : 0) : base, asked = clamp(r.heads - (small ? 2.7 : who.age === "old" ? 3.5 : 4.2), -1, 1) * 0.3 * (REAL.has(style) ? 1 : k * 1.6);
  return clamp(hero + asked + (small ? 0 : Math.max(0, -who.mass) * 0.25 * k * 1.6 - Math.max(0, who.mass) * 0.45 * k * 1.4), base * 0.9, Math.max(hero, base) * (REAL.has(style) ? 1.035 : 1.12));
}

const kept = new WeakMap<Recipe, Map<string, Recipe>>();
/** The person in a style's own proportions. Pure, never throws, the same object for the same person; made at read time and never stored. */
export function bodyFor(style: BodyStyle | undefined, r: Recipe, who: Who, _cast?: readonly Recipe[]): Recipe {
  if (!style || !BODY_ROWS[style] || r.build) return r;
  const beast = !who.person; if (beast && !isDressedAnimal(r)) return r;
  const key = `${style}|${Object.values(who).join()}`; let m = kept.get(r); if (!m) kept.set(r, (m = new Map())); const had = m.get(key); if (had) return had;
  let out = r; try { out = style === "clay" && !beast ? sculpted(r, who) : fold(style, r, who, beast); } catch { /* the body the recipe has is still a body */ }
  m.set(key, out); return out;
}
/** nobody is built exactly like the table: a little broader or narrower in the shoulders, the hips and the limbs, by their own seed */
function own1(b: BuildSpec, r: Recipe, who: Who): BuildSpec {
  if (!who.person) return b; const dr = drawOf(`${r.seed}|${r.says}|build`), k = who.age === "toddler" || who.age === "child" ? 0.6 : 1, by = (id: string, m: number) => 1 + (dr(id) - 0.5) * 2 * m * k, up = by("shoulders", b.style === "clay" ? 0.15 : 0.075), low = by("hips", b.style === "clay" ? 0.07 : 0.05), limb = by("limbs", b.style === "clay" ? 0.16 : 0.09), chest = b.hipY + (b.trunk[b.trunk.length - 1][0] - b.hipY) * 0.5;
  return { ...b, shoulderX: b.shoulderX * up, trunk: b.trunk.map(([y, x, z, c], i, l) => [y, x * (i > l.length - 3 ? 1 : mix(low, up, clamp((y - b.hipY) / (chest - b.hipY)))), z * (i > l.length - 3 ? 1 : (1 + low) / 2), c] as const), arm: b.arm.map(([t, x, z, c]) => [t, x * limb, z * limb, c] as const) };
}
/** a person in clay is measured, not looked up: the whole body, head and face come from their own sculpt (sculpt.ts) */
function sculpted(r: Recipe, who: Who): Recipe {
  const S = sculptOf(r, who), own = bodyOfClay(S, who), b0 = own.rows.spec(own.who, { heads: own.heads }), /* (a long neck: the shoulders lie lower under the same head) */ up = by(S.neck, 1.12, 0.92) * 1.03, b: BuildSpec = { ...b0, trunk: b0.trunk.map(([y, x, z, c], i, l) => { const n = i > l.length - 3 ? by(S.neckthick, 0.72, 1.5) : 1; return [y > b0.hipY ? b0.hipY + (y - b0.hipY) * up : y, x * n, z * n, c] as const; }), leg: b0.leg.map(([t, x, z, c]) => [t, x * 0.84, z * 0.84, c] as const) }, out = fold("clay", r, own.who, false, { heads: own.heads, b }), F = out.face, small = who.age === "toddler" || who.age === "child";
  /* (the house look: a broad egg with two very large eyes in the middle of it) */ const width = 0.9 * by(S.wide, 0.86, 1.18) * by(S.tall, 1.08, 0.9) * (small ? 1.04 : 1), eye = 0.245 * by(S.eyes, 0.74, 1.22), eyeY = 0.1 - 0.1 * S.brow - (small ? 0.06 : 0);
  return {
    ...out, build: { ...(out.build as Faced), sculpt: S } as Faced,
    head: { ...out.head, width, depth: width * 1.04, ears: { ...out.head.ears, size: by(S.ears, 0.62, 1.6) } },
    face: { ...F, eyes: { ...F.eyes, kind: ["one", "none", "visor", "stalk", "button"].includes(F.eyes.kind) ? F.eyes.kind : /* (dots too: large white eyes are the look of this clay) */ "round", size: eye / 1.3, y: eyeY, gap: Math.max(eye / width + 0.1, 0.45 * by(S.apart, 0.84, 1.18)) }, nose: { ...F.nose, y: eyeY - 0.3 }, mouth: { ...F.mouth, width: 0.38 * by(S.mouth, 0.65, 1.5), y: -0.58 - 0.04 * S.nose } },
  };
}
function fold(style: BodyStyle, r: Recipe, who: Who, beast: boolean, made?: { heads: number; b: BuildSpec }): Recipe {
  const heads = made?.heads ?? headsFor(style, beast ? { heads: 4.2 } : r, who) * (beast ? 0.8 : 1), b = made?.b ?? own1(BODY_ROWS[style].spec(who, { heads }), r, who), row = TALL[who.age][who.sex === "f" ? 1 : 0], [hw, hd, own] = HEAD[style], real = REAL.has(style);
  const at = (v: number) => v * 2 - 1, F = r.face, wide = Math.max(...b.trunk.map((q) => q[1])) * 2, deep = Math.max(...b.trunk.map((q) => q[2])) * 2, top = b.trunk[b.trunk.length - 1][0];
  // how big somebody's own eyes, nose and jaw are against others' stays theirs; the style says how big eyes are here
  const eye = b.face.eye * clamp((F.eyes.size / 0.17) ** 0.45, 0.75, 1.3);
  return {
    ...r, height: beast ? r.height : clamp(r.height, row * 0.86, row * 1.14), heads, build: beast ? b : ({ ...b, look: lookOf(style, r, who) } as Faced),
    torso: { ...r.torso, width: wide, depth: deep, hunch: clamp(who.stoop * 0.8 + Math.min(0, r.torso.hunch) * 0.4, -0.1, 0.5), belly: Math.max(0, who.mass) * 0.7, neck: Math.max(0.01, 1 - 1 / heads - top) },
    arms: { ...r.arms, count: r.arms.kind === "none" ? 0 : r.arms.count, length: b.upper + b.fore, thick: b.arm[0][1], hand: b.hand.len / 0.108 },
    legs: { ...r.legs, length: b.hipY, thick: b.leg[0][1], foot: b.foot.len / 0.152, bow: r.legs.bow * (real ? 0.3 : 1) },
    head: beast ? r.head : { ...r.head, width: hw * mix(1, clamp(r.head.width / 0.95, 0.75, 1.3), own), depth: hd * mix(1, clamp(r.head.depth / 0.95, 0.8, 1.2), own), jaw: mix(0.5, r.head.jaw, real ? 0.6 : 1), chin: mix(0.3, r.head.chin, real ? 0.6 : 1), ears: { ...r.head.ears, size: real ? mix(1, r.head.ears.size, 0.4) : r.head.ears.size } },
    face: beast ? F : {
      ...F, eyes: { ...F.eyes, kind: real && ["round", "oval"].includes(F.eyes.kind) ? "almond" : F.eyes.kind, size: clamp(eye, 0.05, 0.4), gap: real ? clamp(mix(0.45, F.eyes.gap, 0.3), 0.38, 0.52) : F.eyes.gap, y: at(b.face.eyeY) + clamp(F.eyes.y - 0.1, -0.1, 0.1) * (real ? 0.3 : 1) },
      nose: { ...F.nose, size: real ? clamp(F.nose.size * 0.85, 0.12, 0.3) : F.nose.size, y: real ? at(b.face.noseY) : F.nose.y }, mouth: { ...F.mouth, width: real ? clamp(F.mouth.width, 0.28, 0.46) : F.mouth.width, y: real ? at(b.face.mouthY) : Math.min(F.mouth.y, at(b.face.mouthY) + 0.15) },
    },
    hair: { ...r.hair, volume: real ? Math.min(1.1, r.hair.volume) : r.hair.volume },
  };
}
