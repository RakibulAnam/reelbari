import type { Recipe } from "./schema";

/**
 * How an animal is built, by its kin. The recipe says how big and how wide; what tells a donkey from a dog is the line of
 * the back and the belly, the length and depth of the muzzle and how far it hangs, where the ears sit, how a thigh thins
 * to a shin and what the tail does. One row a kin, read by every style through the body.
 */
export type Kin = {
  /** the muzzle: its length, half width and half depth in half heads */
  muzzle: [number, number, number];
  nose: "button" | "nostrils" | "disc";
  /** degrees the muzzle slopes down */
  droop: number;
  /** the back and the belly from the rump to the chest, in half depths of the body */
  back: [number, number, number, number];
  belly: [number, number, number, number];
  /** a leaf beside the crown, a cone on it, or the recipe's own */
  ear?: "leaf" | "side" | "hang";
  /** the ear's lean outwards, in degrees */
  lean?: number;
  /** thigh, upper foreleg and shin against the leg's own thickness */
  leg: [number, number, number];
  /** where the tail goes: up (1) or down (-1), and out behind; how thick at the root and what is at its end */
  tail: { up: number; out: number; thick: number; end: "tuft" | "none" | "brush" };
  /** the body's length against the recipe's */
  long: number;
};
export type BirdKin = { /** how far the body leans forward: 0 upright, 90 level */ pitch: number; /** how high the tail stands, down (-1) to up (1) */ tail?: number };
/** a crawling thing's body, tail end to head: how thick each stretch is */
export const BUGS: Record<string, readonly number[]> = {
  ant: [0.5, 1.12, 1, 0.24, 0.52, 0.56, 0.26], spider: [0.6, 1.25, 1.3, 0.95, 0.4, 0.6, 0.5], bee: [0.34, 0.86, 1.1, 0.95, 0.5, 0.92, 0.6], beetle: [0.7, 1.06, 1.16, 1.14, 1, 0.62, 0.6], scorpion: [0.42, 0.62, 0.8, 0.86, 0.84, 0.72, 0.6],
};

const DOG: Kin = { muzzle: [0.95, 0.42, 0.36], nose: "button", droop: 6, back: [0.92, 0.88, 0.96, 0.98], belly: [0.35, 0.34, 0.86, 0.98], ear: "hang", leg: [1.75, 1.25, 0.72], tail: { up: 0.75, out: 0.62, thick: 0.1, end: "none" }, long: 0.86 };
const CAT: Kin = { ...DOG, muzzle: [0.42, 0.4, 0.26], droop: 0, back: [0.96, 1, 0.86, 0.94], belly: [0.4, 0.5, 0.78, 0.84], ear: undefined, tail: { up: 0.95, out: 0.4, thick: 0.07, end: "none" }, long: 0.88 };
const BIG_CAT: Kin = { ...CAT, muzzle: [0.6, 0.52, 0.42], back: [0.94, 0.82, 0.9, 1.06], belly: [0.5, 0.56, 0.9, 1], leg: [1.7, 1.4, 0.95], tail: { up: -0.35, out: 0.8, thick: 0.06, end: "none" }, long: 0.96 };
const HORSE: Kin = { muzzle: [1.35, 0.42, 0.44], nose: "nostrils", droop: 34, back: [1, 0.84, 0.92, 1.06], belly: [0.42, 0.5, 0.84, 0.94], ear: "leaf", lean: 8, leg: [1.95, 1.4, 0.72], tail: { up: -1, out: 0.3, thick: 0.13, end: "brush" }, long: 0.92 };
const COW: Kin = { muzzle: [1.05, 0.56, 0.54], nose: "nostrils", droop: 24, back: [1, 0.96, 0.96, 1.02], belly: [0.72, 0.86, 0.98, 1.06], ear: "side", leg: [1.5, 1.2, 0.74], tail: { up: -1, out: 0.16, thick: 0.04, end: "tuft" }, long: 0.92 };
const BEAR: Kin = { muzzle: [0.7, 0.42, 0.38], nose: "button", droop: 8, back: [0.86, 0.94, 1, 1.12], belly: [0.86, 0.94, 0.96, 0.96], leg: [1.25, 1.15, 0.95], tail: { up: 0, out: 0.7, thick: 0.1, end: "none" }, long: 0.9 };
const SMALL: Kin = { muzzle: [0.62, 0.34, 0.28], nose: "button", droop: 10, back: [1.06, 1.1, 0.92, 0.76], belly: [0.9, 0.86, 0.84, 0.8], leg: [1.8, 0.9, 0.7], tail: { up: -0.2, out: 0.95, thick: 0.06, end: "none" }, long: 0.86 };
export const KIN: Record<string, Kin> = {
  dog: DOG, cat: CAT, "big cat": BIG_CAT, horse: HORSE, cow: COW, bear: BEAR, small: SMALL,
  fox: { ...DOG, muzzle: [1.25, 0.34, 0.3], droop: 8, ear: undefined, leg: [1.5, 1.1, 0.7], belly: [0.4, 0.36, 0.76, 0.84], tail: { up: -0.12, out: 0.95, thick: 0.15, end: "brush" }, long: 0.84 },
  wolf: { ...DOG, muzzle: [1.2, 0.42, 0.38], ear: undefined, back: [0.86, 0.84, 1.02, 1.16], belly: [0.36, 0.34, 0.86, 1.04], tail: { up: -0.7, out: 0.6, thick: 0.13, end: "brush" }, long: 0.84 },
  donkey: { ...HORSE, muzzle: [1.2, 0.46, 0.46], droop: 40, back: [0.94, 0.88, 0.9, 0.96], belly: [0.56, 0.78, 0.92, 0.92], lean: 14, tail: { up: -1, out: 0.14, thick: 0.04, end: "tuft" }, long: 0.84 },
  camel: { ...HORSE, muzzle: [1.15, 0.46, 0.42], droop: 12, belly: [0.4, 0.6, 0.98, 1], ear: undefined, tail: { up: -1, out: 0.12, thick: 0.05, end: "tuft" }, long: 0.96 },
  deer: { ...HORSE, muzzle: [0.95, 0.36, 0.34], nose: "button", droop: 22, belly: [0.42, 0.52, 0.84, 0.9], lean: 58, leg: [2.3, 1.35, 0.7], tail: { up: 0.5, out: 0.6, thick: 0.2, end: "none" }, long: 0.86 },
  goat: { ...HORSE, muzzle: [0.95, 0.4, 0.4], droop: 28, back: [0.96, 0.9, 0.94, 0.98], belly: [0.66, 0.84, 0.94, 0.92], ear: "side", leg: [1.9, 1.35, 0.8], tail: { up: 0.95, out: 0.4, thick: 0.18, end: "none" }, long: 0.84 },
  sheep: { ...COW, muzzle: [0.85, 0.46, 0.44], droop: 26, back: [1, 1.06, 1.06, 1], belly: [0.86, 0.96, 0.96, 0.9], leg: [1.2, 1.2, 0.9], tail: { up: -0.7, out: 0.4, thick: 0.22, end: "none" }, long: 0.84 },
  pig: { ...BEAR, muzzle: [0.62, 0.36, 0.34], nose: "disc", droop: 10, back: [0.98, 1.04, 1, 0.92], belly: [0.84, 1, 1, 0.92], leg: [1.3, 1.1, 0.7], tail: { up: 0.6, out: 0.6, thick: 0.13, end: "none" }, long: 0.92 },
  heavy: { ...COW, muzzle: [1.15, 0.56, 0.56], droop: 22, back: [0.98, 0.94, 0.98, 1.06], belly: [0.88, 0.96, 0.98, 0.98], ear: undefined, leg: [1.25, 1.15, 0.92], long: 0.92 },
  hippo: { ...COW, muzzle: [1.25, 0.82, 0.66], droop: 16, back: [0.94, 0.98, 1, 0.98], belly: [0.94, 1, 1, 0.96], ear: undefined, leg: [1.15, 1.1, 0.95], tail: { up: -0.8, out: 0.3, thick: 0.1, end: "none" }, long: 0.95 },
  elephant: { ...COW, back: [0.88, 1.02, 1, 1], belly: [0.9, 0.98, 0.96, 0.9], ear: undefined, leg: [1.2, 1.15, 1.05], long: 0.86 },
  frog: { ...SMALL, muzzle: [0.22, 0.8, 0.3], nose: "nostrils", droop: 0, back: [0.5, 0.78, 0.94, 0.84], belly: [0.96, 0.98, 0.98, 0.9], leg: [2.2, 0.8, 0.62], long: 0.8 },
  turtle: { ...SMALL, muzzle: [0.4, 0.6, 0.4], nose: "nostrils", droop: 8, back: [0.6, 0.8, 0.8, 0.6], belly: [0.7, 0.8, 0.8, 0.7], leg: [1.2, 1.2, 1], long: 0.95 },
  seal: { ...SMALL, muzzle: [0.55, 0.46, 0.36], droop: 6, back: [0.1, 0.5, 0.86, 1.06], belly: [0.8, 0.98, 1, 1], tail: { up: 0.06, out: 1, thick: 0.2, end: "none" }, long: 0.95 },
  lizard: { ...SMALL, muzzle: [0.8, 0.5, 0.3], nose: "nostrils", droop: 0, back: [0.72, 0.9, 0.9, 0.8], belly: [0.7, 0.9, 0.9, 0.76], leg: [1.2, 1.1, 0.8], tail: { up: -0.25, out: 1, thick: 0.13, end: "none" }, long: 0.9 },
  dinosaur: { ...BEAR, muzzle: [1.35, 0.62, 0.5], nose: "nostrils", back: [0.8, 1.08, 1.04, 0.8], belly: [0.7, 1, 1, 0.76], tail: { up: -0.3, out: 1, thick: 0.2, end: "none" }, long: 1 },
  low: { ...SMALL, muzzle: [1.6, 0.44, 0.24], nose: "nostrils", droop: 0, back: [0.8, 0.96, 0.96, 0.8], belly: [0.7, 0.9, 0.9, 0.76], leg: [1.2, 1.1, 0.8], tail: { up: -0.3, out: 1, thick: 0.13, end: "none" }, long: 1 },
};
/** birds by the way they carry themselves */
export const BIRDS: Record<string, BirdKin> = { bird: { pitch: 62 }, upright: { pitch: 28 }, perch: { pitch: 48 }, level: { pitch: 80 }, cock: { pitch: 72, tail: 0.75 } };

/** the animal's own row; one nobody wrote down is built like the nearest by its feet and its girth */
export function kinOf(r: Recipe): Kin | undefined {
  if (r.plan !== "quadruped") return undefined;
  if (KIN[r.kin]) return KIN[r.kin];
  if (r.kin === "own") return undefined;
  return r.face.nose.kind === "trunk" ? KIN.elephant : r.legs.kind === "hoof" ? (r.torso.width > 0.42 ? COW : HORSE) : r.torso.width > 0.55 ? BEAR : r.height < 0.32 ? SMALL : DOG;
}

/** a colour, darker (below 0) or lighter */
export const shadeOf = (hex: string, k: number): string => { const n = parseInt(hex.slice(1, 7), 16), f = (v: number) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, "0"); return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`; };
