import { rows } from "./base";

/** retro3d: heads as [man, woman], then what bends a real body into this style: real lengths, slender, plain planes, hands with fingers */
export const body = rows("retro3d", { toddler: [4.6, 4.6], child: [5.7, 5.7], teen: [6.9, 6.8], adult: [7.2, 7.1], old: [6.9, 6.8] },
  { hipY: 0.515, arm: 0.33, shoulder: 1.04, chest: [1.04, 1], waist: [0.98, 0.94], low: [0.98, 0.98], deep: 0.98, anatomy: 0.8, hand: 1.12, handKind: "fingers", foot: 1.06, girth: 1, eye: 0.112, hair: 0.82, stretch: 1, soft: false, weight: 1, knee: 135, elbow: 142, stance: { hip: 0.1, chest: 0, spine: 0, head: 0, feet: 0.26, hang: 20, sway: 0 } });
