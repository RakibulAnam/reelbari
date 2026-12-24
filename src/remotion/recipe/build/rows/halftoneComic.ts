import { rows } from "./base";

/** halftoneComic: heads as [man, woman], then what bends a real body into this style: wide shoulders, a narrow waist, big hands */
export const body = rows("halftoneComic", { toddler: [4.8, 4.8], child: [5.8, 5.8], teen: [7.1, 7], adult: [7.7, 7.5], old: [7, 6.9] },
  { hipY: 0.52, arm: 0.335, shoulder: 1.22, chest: [1.26, 1.13], waist: [0.96, 0.9], low: [0.95, 1], deep: 1.06, push: 1.15, anatomy: 1.15, hand: 1.2, handKind: "fingers", foot: 1.08, girth: 1.14, eye: 0.11, hair: 0.85, stretch: 1.05, soft: false, weight: 1, knee: 145, elbow: 148, stance: { hip: 0.45, chest: 14, spine: 8, head: -6, feet: 0.3, hang: 12, sway: 0 } }, 8.2);
