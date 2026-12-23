import { rows } from "./base";

/** lightShadow: heads as [man, woman], then what bends a real body into this style: hardly anything, only a little longer and leaner */
export const body = rows("lightShadow", { toddler: [4.7, 4.7], child: [5.8, 5.8], teen: [7, 7], adult: [7.6, 7.4], old: [7, 6.9] },
  { hipY: 0.515, arm: 0.326, shoulder: 1, chest: [1, 0.98], waist: [0.97, 0.95], low: [0.97, 0.97], deep: 0.98, anatomy: 1, hand: 0.97, handKind: "fingers", foot: 1, girth: 0.98, eye: 0.1, hair: 0.82, stretch: 1.03, soft: false, weight: 1, knee: 135, elbow: 142, stance: { hip: 0.7, chest: -4, spine: 2, head: -2, feet: 0.12, hang: 6, sway: 0 } });
