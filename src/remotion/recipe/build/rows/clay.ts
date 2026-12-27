import { by, type Sculpt } from "../sculpt";
import type { BodyRows, Who } from "../types";
import { rows, type Bend } from "./base";

/** clay: heads as [man, woman], then what bends a real body into this style: about three big heads tall, short thick limbs, hands that can act */
const HEADS = { toddler: [2.1, 2.1], child: [2.5, 2.5], teen: [2.95, 2.95], adult: [3.0, 3.0], old: [2.9, 2.9] } as const;
const BEND: Bend = { hipY: 0.345, arm: 0.308, shoulder: 1.12, chest: [1.26, 1.18], waist: [1.44, 1.38], low: [1.38, 1.42], deep: 1.75, push: 1.1, anatomy: 0.12, hand: 1.5, handKind: "three", foot: 1.3, girth: 1.72, eye: 0.2, hair: 0.8, stretch: 1.27, soft: true, weight: 1.3, knee: 125, elbow: 140, stance: { hip: 0.12, chest: 0, spine: 2, head: 0, feet: 0.22, hang: 15, sway: 0.2 } };
export const body = rows("clay", HEADS, BEND);

const mended = (v: number) => Math.max(-1, Math.min(1, v));
/** one person's own table: every measure of the body moves its own part of it, by as much as the measure says */
export function bodyOfClay(S: Sculpt, w: Who): { rows: BodyRows; who: Who; heads: number } {
  const two = (p: readonly [number, number], k: number): [number, number] => [p[0] * k, p[1] * k], B = BEND, small = w.age === "toddler" || w.age === "child", wide = by(S.shoulders, 0.82, 1.34);
  const bend: Bend = {
    ...B, hipY: B.hipY * by(S.legs, 0.7, 1.24), arm: B.arm * by(S.arms, 0.88, 1.2) * (small ? 1.14 : 1), shoulder: B.shoulder * by(S.shoulders, 0.86, 1.28),
    chest: two(B.chest!, wide * by(S.chest, 0.9, 1.12)), waist: two(B.waist!, by(S.belly, 0.86, 1.2)), low: two(B.low!, by(S.hips, 0.86, 1.26)), deep: B.deep! * by(S.chest, 0.9, 1.1),
    hand: B.hand * by(S.hands, 0.8, 1.3), foot: B.foot * by(S.feet, 0.82, 1.28),
  };
  const heads = HEADS[w.age][w.sex === "f" ? 1 : 0] * by(S.head, 1.24, 0.84) * by(S.tall, 1.07, 0.93) * by(S.legs, 0.95, 1.07);
  return { rows: rows("clay", HEADS, bend), who: { ...w, mass: mended(S.flesh * (small ? 0.75 : 1) + Math.max(0, S.belly) * 0.12), strength: Math.max(0, (S.muscle + 0.5) / 1.5), stoop: Math.max(0, S.stoop) }, heads };
}
