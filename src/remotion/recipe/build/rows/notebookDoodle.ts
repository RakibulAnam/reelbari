import { rows } from "./base";

/** notebookDoodle: heads as [man, woman], then what bends a real body into this style: a big head on a small box, thin arms and short legs */
export const body = rows("notebookDoodle", { toddler: [2.1, 2.1], child: [2.5, 2.5], teen: [3.3, 3.3], adult: [3.58, 3.55], old: [3.25, 3.2] },
  { hipY: 0.29, arm: 0.32, shoulder: 1.2, chest: [1.22, 1.24], waist: [1.42, 1.4], low: [1.32, 1.3], deep: 1.35, push: 1.25, anatomy: 0, hand: 0.85, handKind: "three", foot: 0.85, girth: 0.72, eye: 0.12, hair: 0.82, stretch: 1.35, soft: false, weight: 0.6, knee: 130, elbow: 145, stance: { hip: 0, chest: 0, spine: -3, head: 3, feet: 0.1, hang: 24, sway: 0.1 } });
