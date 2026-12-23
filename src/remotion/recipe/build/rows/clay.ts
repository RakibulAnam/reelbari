import { rows } from "./base";

/** clay: heads as [man, woman], then what bends a real body into this style: short, thick, soft, with hands that can act */
export const body = rows("clay", { toddler: [2.3, 2.3], child: [2.8, 2.8], teen: [3.4, 3.4], adult: [4.1, 4], old: [3.8, 3.7] },
  { hipY: 0.4, arm: 0.31, shoulder: 1.4, chest: [1.42, 1.3], waist: [1.45, 1.42], low: [1.34, 1.4], deep: 1.65, push: 1.1, anatomy: 0.25, hand: 1.35, handKind: "three", foot: 1.2, girth: 1.62, eye: 0.17, hair: 0.8, stretch: 1.08, soft: true, weight: 1.3, knee: 125, elbow: 140, stance: { hip: 0.15, chest: 0, spine: 2, head: 0, feet: 0.22, hang: 16, sway: 0.2 } });
