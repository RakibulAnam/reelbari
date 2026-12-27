/**
 * How much room a body takes on the ground: half its length (along the way it faces) and half its depth (to and from the
 * viewer), for every pose of the story record. `height` is the person's own standing height in any unit; the answer is in
 * the same unit. The numbers are shares of the standing height, the widest over the seven styles and over a man, a child, a large
 * man, an old woman and one in a sari, measured on the bodies as drawn (scripts/check-footprint.ts holds them against it, within
 * 5 %). `ahead`: the middle of the box lies that far before the spot they are put at, the way they face (somebody on hands and
 * knees is put at the hips). A pose it does not know counts as standing; whoever is gone takes no room.
 */
export type Foot = { /** half length */ l: number; /** half depth */ d: number; /** how far the middle of it lies before the spot */ ahead: number };
export const FOOT: Readonly<Record<string, readonly [l: number, d: number, ahead: number]>> = {
  stand: [0.22, 0.13, 0.05], sit: [0.27, 0.22, 0.07], kneel: [0.28, 0.2, 0.1], crouch: [0.25, 0.22, 0.08], crawl: [0.43, 0.2, 0.25], lie: [0.78, 0.2, 0.01],
  hang: [0.28, 0.14, 0.04], climb: [0.26, 0.2, 0.11], swim: [0.67, 0.2, 0.08], float: [0.24, 0.16, 0.08], ride: [0.24, 0.22, 0], fly: [0.62, 0.22, 0.05], gone: [0, 0, 0],
};
export function footprint(pose: string, height: number): Foot {
  const [l, d, ahead] = FOOT[pose] ?? FOOT.stand;
  return { l: l * height, d: d * height, ahead: ahead * height };
}
