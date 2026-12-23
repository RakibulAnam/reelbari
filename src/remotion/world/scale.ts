import type { Scale } from "./types";

/** the scale of a shot that has none: the picture is about 5 m high */
export const PERSON: Scale = { m: 5, far: 200 };
export const scaleOf = (s?: Scale): Scale => (s && s.m > 0 ? { ...s, far: Math.max(s.far || 0, s.m) } : PERSON);

/** true heights in metres (length for what lies: a whale, a ship). Nothing else decides size; a style may exaggerate by at most 1.4 unless the story says giant */
export const SIZE: Record<string, number> = {
  ant: 0.003, bee: 0.013, mouse: 0.07, bird: 0.15, cat: 0.3, hen: 0.4, dog: 0.6, goat: 0.8, child: 1.2, person: 1.7, cow: 1.5, horse: 1.6, camel: 2.1, elephant: 3, giraffe: 5, shark: 4, dolphin: 2.5, whale: 15, trex: 4,
  cup: 0.1, ball: 0.22, book: 0.24, bucket: 0.3, chair: 0.9, table: 0.75, door: 2.1, bicycle: 1.05, motorbike: 1.1, rickshaw: 1.9, car: 1.5, van: 2.2, truck: 3, bus: 3.2, train: 4, boat: 1.2, ship: 120, plane: 12, helicopter: 4, rocket: 60, tank: 2.4, crane: 40, robot: 27,
  tree: 8, palm: 14, hut: 3.2, house: 6, wall: 2.4, mosque: 18, church: 25, castle: 25, tower: 60, lighthouse: 30, bridge: 20, skyscraper: 200, hill: 80, volcano: 1500, mountain: 3000, planet: 1.2e7, cell: 8e-6, atom: 1e-10,
};
const NOUN = new RegExp(`\\b(${Object.keys(SIZE).sort((a, b) => b.length - a.length).join("|")})s?\\b`, "i");
/** metres of a thing by its name ("the old fishing boat"); the last known noun counts, because English puts the thing last. undefined: nobody knows, ask */
export function sizeOf(what: string): number | undefined {
  let rest = what, m: RegExpExecArray | null, got: number | undefined;
  while ((m = NOUN.exec(rest))) { got = SIZE[m[1].toLowerCase()]; rest = rest.slice(m.index + m[0].length); }
  return got;
}
/** share of the picture's height something h metres high takes, where the people stand */
export const shareOf = (h: number, s?: Scale): number => h / scaleOf(s).m;
/** how much slower a body h metres high moves than a person (a pendulum's law): a robot of 27 m at a quarter speed, a mouse quicker */
export const slowness = (h: number): number => Math.max(0.35, Math.min(4, Math.sqrt(Math.max(0, h) / 1.7)));
/** contrast that is left at d metres, 1 near .. 0 at the end of sight: air between near and far is what makes big feel big */
export const clearAt = (d: number, s?: Scale, see = Infinity): number => Math.exp((-2.3 * Math.max(0, d)) / Math.max(1e-9, Math.min(scaleOf(s).far, see)));
/** metres the picture shows on the way from one size to another, k 0..1: even steps of ten, as the eye counts them. At most four of them in one take: the start gives way */
export function zoomAt(from: number, to: number, k: number): number {
  const b = Math.log10(Math.max(1e-12, to)), a0 = Math.log10(Math.max(1e-12, from)), a = b + Math.max(-4, Math.min(4, a0 - b)), u = Math.max(0, Math.min(1, k));
  return 10 ** (a + (b - a) * u * u * (3 - 2 * u));
}
