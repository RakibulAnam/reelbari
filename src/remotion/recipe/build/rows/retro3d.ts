import { rows } from "./base";

/** retro3d: heads as [man, woman], then what bends a real body into this style: real lengths, plain planes, hands like mitts */
export const body = rows("retro3d", { toddler: [4.6, 4.6], child: [5.6, 5.6], teen: [6.5, 6.4], adult: [6.9, 6.8], old: [6.6, 6.6] },
  { hipY: 0.515, arm: 0.33, shoulder: 1.13, chest: [1.12, 1.1], waist: [1.12, 1.08], low: [1.04, 1.03], deep: 1.08, anatomy: 0.55, hand: 1.15, handKind: "mitt", foot: 1.12, girth: 1.13, eye: 0.09, hair: 0.82, stretch: 1, soft: false, weight: 1, knee: 135, elbow: 142, stance: { hip: 0.1, chest: 0, spine: 0, head: 0, feet: 0.26, hang: 20, sway: 0 } });
