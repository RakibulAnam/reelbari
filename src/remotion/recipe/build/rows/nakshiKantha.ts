import { rows } from "./base";

/** nakshiKantha: heads as [man, woman], then what bends a real body into this style: flat, broad cloth shapes and thin even limbs */
export const body = rows("nakshiKantha", { toddler: [3, 3], child: [3.7, 3.7], teen: [4.6, 4.5], adult: [5.2, 5], old: [4.6, 4.5] },
  { hipY: 0.44, arm: 0.33, shoulder: 1.15, chest: [1.2, 1.16], waist: [1.12, 1.12], low: [1.12, 1.18], deep: 1.05, push: 1.05, anatomy: 0, hand: 0.85, handKind: "mitt", foot: 1, girth: 0.92, eye: 0.22, hair: 0.8, stretch: 1, soft: false, weight: 0.8, knee: 120, elbow: 135, stance: { hip: 0, chest: 0, spine: 0, head: 0, feet: 0.14, hang: 10, sway: 0 } });
