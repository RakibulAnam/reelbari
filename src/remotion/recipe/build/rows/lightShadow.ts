import { rows } from "./base";

/** lightShadow: heads as [man, woman], then what bends a real body into this style: hardly anything, only a little longer and leaner */
export const body = rows("lightShadow", { toddler: [4.7, 4.7], child: [5.8, 5.8], teen: [7.4, 7.4], adult: [7.6, 7.6], old: [7.4, 7.3] },
  { hipY: 0.515, arm: 0.326, shoulder: 0.93, chest: [0.92, 0.92], waist: [0.9, 0.9], low: [0.92, 0.94], deep: 0.92, anatomy: 1, hand: 0.97, handKind: "fingers", foot: 0.96, girth: 0.9, eye: 0.1, hair: 0.82, stretch: 1.03, soft: false, weight: 1, knee: 135, elbow: 142, stance: { hip: 1, chest: -6, spine: 3, head: -2, feet: 0.12, hang: 6, sway: 0 } });
