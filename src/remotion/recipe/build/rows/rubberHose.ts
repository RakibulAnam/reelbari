// STUB: a valid draft that nobody draws yet; `bodies` and then the style tune it
import { rows } from "./base";

/** rubberHose: heads as [man, woman], then what bends a real body into this style */
export const body = rows("rubberHose", { toddler: [2.1, 2.1], child: [2.4, 2.4], teen: [2.9, 2.9], adult: [3.3, 3.3], old: [2.9, 2.9] },
  { hipY: 0.33, arm: 0.37, shoulder: 1.7, anatomy: 0, hand: 1.6, handKind: "three", foot: 1.5, girth: 1.1, eye: 0.3, hair: 0.78, stretch: 1.6, soft: true, weight: 0.7, knee: 150, elbow: 150, stance: { hip: 0.2, chest: -6, spine: -4, head: 4, feet: 0.16, hang: 18, sway: 1 } });
