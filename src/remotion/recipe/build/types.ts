/**
 * A body in one style's own proportions (pure numbers, no React, no three.js). The story's recipe says WHO somebody is;
 * the style's row says how long, wide and round they are. Made when a reel is read, never stored.
 *
 * Examples
 *   Who       { person: true, age: "adult", sex: "f", mass: 0.1, strength: 0.3, stoop: 0, tall: -0.2 }
 *   Stance    { hip: 0.7, chest: -4, spine: 2, head: -2, feet: 0.12, hang: 6, sway: 0 }
 *   BodyMark  { bone: "head", at: [0, -0.02, 0.06], n: [0, 0, 1], r: 0.012 }
 *   Touch     { hand: 1, to: "earR", part: "palm", gap: 0.004, k: 1 }
 *   FreePose  { pitch: 80, roll: 0, yaw: 90, armN: [170, 10], armF: [150, 20], legN: [8, 12], legF: [-10, 6], plant: false }
 *   BuildSpec every file of rows/ makes one
 */
import type { P3 } from "../math";
import type { Recipe } from "../schema";

export type BodyStyle = "lightShadow" | "retro3d" | "halftoneComic" | "clay" | "nakshiKantha" | "rubberHose" | "notebookDoodle";
export type Age = "toddler" | "child" | "teen" | "adult" | "old";
/** mass and tall -1..1, strength and stoop 0..1 */
export type Who = { person: boolean; age: Age; sex: "m" | "f"; mass: number; strength: number; stoop: number; tall: number };
/** t along the limb 0..1, half widths side and front as shares of the limb's girth, fwd = shift to the front */
export type LimbRows = readonly (readonly [t: number, side: number, front: number, fwd: number])[];
/** degrees */
export type Limits = Record<"knee" | "elbow" | "hipF" | "hipB" | "shoulderF" | "shoulderB" | "neck" | "spine", readonly [number, number]>;
/** how he simply stands. Degrees and shares of height; hip = weight on one leg 0..1; hang = arms off the body */
export type Stance = { hip: number; chest: number; spine: number; head: number; feet: number; hang: number; sway: number };
export type BuildSpec = {
  v: 2; style: BodyStyle;
  /** shares of the person's height, joint to joint */
  hipY: number; upper: number; fore: number; thigh: number; shin: number; ankle: number;
  shoulderX: number; hipX: number;
  trunk: readonly (readonly [y: number, rx: number, rz: number, cz: number])[];
  arm: LimbRows; leg: LimbRows; anatomy: number;
  hand: { len: number; kind: "fingers" | "mitt" | "three" | "dot" }; foot: { len: number; wide: number; high: number };
  face: { eyeY: number; browY: number; hair: number; noseY: number; mouthY: number; eye: number };
  limits: Limits; stretch: number; soft: boolean; weight: number;
  stance: Stance;
};
/** One style's table: the ONLY place where its lengths are decided. File: recipe/build/rows/<style>.ts */
export type BodyRows = { heads: Record<Age, readonly [m: number, f: number]>; spec: (w: Who, h: { heads: number }) => BuildSpec; heroHeads?: number };
export type MarkName = "mouth" | "earL" | "earR" | "brow" | "chin" | "cheekL" | "cheekR" | "crown" | "nape" | "heart" | "chest" | "belly" | "hipL" | "hipR" | "lapL" | "lapR" | "kneeL" | "kneeR" | "shoulderL" | "shoulderR" | "back" | "palmL" | "palmR" | "soleL" | "soleR";
export type BodyMark = { bone: string; at: P3; n: P3; r: number };
export type Touch = { hand: 0 | 1; to: MarkName | { who: string; mark: MarkName } | P3; part?: "palm" | "tips" | "fist" | "back"; gap?: number; k?: number };
/** a body carried by water, air, a rope or its hands (from world/support.ts); the solver only applies it */
export type FreePose = { pitch: number; roll: number; yaw: number; armN: [number, number]; armF: [number, number]; legN: [number, number]; legF: [number, number]; plant: boolean; reach?: { hand?: (P3 | null)[]; foot?: (P3 | null)[]; /** the way into the face they hold on to (a wall, a rock): palms lie on it, toes point into it */ into?: P3; /** the ledges of that face, metres */ knobs?: P3[]; /** both hands are over the head: they stay clear of it on either side, however big it is */ clear?: boolean } };
/** bodyFor (./index.ts): pure; never throws; same in = same object */
export type BodyFor = (style: BodyStyle | undefined, r: Recipe, who: Who, cast?: readonly Recipe[]) => Recipe;
