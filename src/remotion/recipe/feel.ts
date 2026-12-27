import { clamp, mix } from "./math";

/**
 * What a feeling does to a face, for every style: the numbers behind faceMarks() and behind each style's own eyes and mouths. A mood
 * (rig.tsx) has nine words; what the story tells is finer (somebody who is proud does not laugh, who is relieved is not merely glad),
 * and comes beside the mood as `feel`. Drawn strong: on a phone a head is as large as a finger nail.
 */
export type FaceShape = {
  /** 0 open .. 1 shut, each eye the same */ lid: number; /** 1 normal; a startled eye is bigger */ wide: number;
  /** -1..1 frown to smile, and how wide the mouth is against its rest width */ smile: number; stretch: number;
  /** -1 worried .. 1 cross, and how far the brows are raised (-1..1) */ brow: number; raise: number;
  /** the mouth stands this far open while nothing is said */ gape: number;
  /** 0..1 the eyes are shut in two arches, as in a laugh */ arch: number; /** 0..1 water runs from them */ tears: number; /** 0..1 the teeth are set on each other */ grit: number;
  /** 0..1 one corner of the mouth and one brow higher than the other */ skew: number; /** where the eyes go by themselves: down (-) or up, and aside */ down: number; aside: number;
};
const F = (lid: number, wide: number, smile: number, stretch: number, brow: number, raise: number, more: Partial<FaceShape> = {}): FaceShape => ({ lid, wide, smile, stretch, brow, raise, gape: 0, arch: 0, tears: 0, grit: 0, skew: 0, down: 0, aside: 0, ...more });
const FACES: Record<string, FaceShape> = {
  /* (at rest: awake and friendly, the brows up and off the eyes; a hint of a smile, no more, for whoever only listens to sad words) */ neutral: F(0, 1.04, 0.2, 1, -0.16, 0.24), stern: F(0.28, 1, -0.45, 0.95, 0.9, -0.4), deadpan: F(0.5, 1, 0, 0.9, 0, -0.2),
  happy: F(0.06, 1, 1, 1.32, -0.15, 0.4, { gape: 0.32 }), laugh: F(0, 1, 1, 1.5, -0.35, 0.9, { gape: 0.8, arch: 1 }), love: F(0.34, 1, 1, 1.2, -0.6, 0.35), proud: F(0.36, 1, 0.75, 1.2, 0.2, 0.5, { down: 0.35 }),
  joytears: F(0, 1, 1, 1.3, -0.95, 0.75, { gape: 0.4, arch: 1, tears: 1 }), /* (the eyes stay open: whoever is relieved mostly looks at what relieves them) */ relief: F(0.42, 1, 0.5, 0.9, -0.85, 0.65, { gape: 0.34 }), mischief: F(0.24, 1, 1, 1.35, -0.35, 0.7, { skew: 1, aside: 0.8 }),
  sad: F(0.36, 1, -1, 0.95, -1.3, 0.35, { down: -0.5 }), cry: F(0.93, 1, -1, 1.2, -1.4, 0.3, { gape: 0.5, tears: 1 }), shame: F(0.62, 1, -0.6, 0.65, -1.15, 0.15, { down: -1 }), shy: F(0.5, 1, 0.3, 0.65, -1, 0.3, { down: -0.8, aside: -0.6 }),
  afraid: F(0, 1.34, -0.85, 1.35, -1.4, 0.95, { gape: 0.45, grit: 1 }), nervous: F(0, 1.12, -0.6, 1.1, -1.2, 0.55), worried: F(0, 1.1, -0.65, 1, -1.25, 0.45), shock: F(0, 1.42, -0.15, 0.72, -0.4, 1.25, { gape: 0.95 }),
  angry: F(0.26, 1, -0.95, 1.2, 1.4, -0.65, { gape: 0.3, grit: 1 }), /* (one brow up, one down and the eyes narrow: two brows down are anger) */ disgust: F(0.66, 1, -0.9, 1.15, -0.1, 0.1, { skew: 1, aside: -0.8 }),
  yawn: F(0.95, 1, -0.1, 0.85, -0.7, 0.7, { gape: 1 }), tired: F(0.7, 1, -0.45, 0.8, -0.6, -0.1, { down: -0.4 }), sleepy: F(0.66, 1, -0.2, 0.7, -0.35, -0.12),
};
/** what is felt, how much of it shows (somebody who only looks on shows less), and how far it has come over what was felt before */
export type Felt = { as: string; k?: number; was?: string; /** 0..1 */ e?: number };
const rowOf = (as: string | undefined, mood: string): FaceShape => (as && Object.hasOwn(FACES, as) ? FACES[as] : Object.hasOwn(FACES, mood) ? FACES[mood] : FACES.neutral);
const part = (a: FaceShape, b: FaceShape, t: number): FaceShape => { const o = { ...a }; for (const k of Object.keys(o) as (keyof FaceShape)[]) o[k] = mix(a[k], b[k], t); return o; };
export function shapeOfFeeling(mood: string, f?: Felt): FaceShape {
  if (!f) return rowOf(undefined, mood); const to = rowOf(f.as, mood), k = clamp(f.k ?? 1), full = k < 1 ? { ...part(FACES.neutral, to, 0.25 + 0.75 * k), ...(k < 0.8 ? { arch: 0, tears: 0, lid: Math.min(to.lid, 0.5) } : {}) } : to, e = clamp(f.e ?? 1);
  // (an eye is shut or it is not: half of a laugh is no wink)
  return e < 1 ? { ...part(rowOf(f.was, "neutral"), full, e), arch: e > 0.5 ? full.arch : 0 } : full;
}
