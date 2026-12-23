import * as z from "zod"; // the namespace form: the player then leaves zod's 50 languages out

/**
 * Made-to-order design: nothing in a reel is picked from a fixed menu.
 *
 * A SET PIECE is designed for the script as a small model of simple solids with real sizes (centimetres; a grown
 * person is about 170 tall). The same design is built as true 3D in the 3D styles and drawn front-on, in each 2D art
 * style's own hand, on the flat stage. The designer also says what the piece is FOR, which is how people use it.
 *
 * A CHARACTER keeps the engine's skeleton (that is what walks, sits and gestures), but everything you see on it
 * is drawn for the story: hair, headwear, clothes, what they carry, as shapes anchored to the body.
 *
 * This file is the contract between the AI staff (src/lib/studio) and the engines (stage, stage3d).
 */
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const n = (min: number, max: number) => z.number().min(min).max(max);

// ───────────── set pieces ─────────────
export const SOLIDS = ["box", "cyl", "ball", "cone", "panel"] as const;
/** One solid. `at` is its CENTRE in cm from the piece's origin (floor level, middle of its width, its back):
 *  x right, y up, z towards the viewer. `size` is [width, height, depth]; a cyl/cone stands upright unless `lie`. */
export const SolidSchema = z.object({
  shape: z.enum(SOLIDS),
  at: z.tuple([n(-400, 400), n(0, 500), n(-50, 300)]),
  size: z.tuple([n(1, 800), n(1, 500), n(1, 400)]),
  color: hex,
  /** rounded edges, 0 (sharp) to 1 (as round as it can be) */
  round: n(0, 1).optional(),
  /** degrees about the axis pointing at the viewer (leans it left/right) */
  tilt: n(-90, 90).optional(),
  /** a cyl or cone lying on its side, along x */
  lie: z.boolean().optional(),
  /** a short text painted on its front (a sign, a label), Bangla allowed */
  label: z.string().max(24).optional(),
  /** it gives off light (a bulb, a screen, a window at night) */
  glow: z.boolean().optional(),
  /** texture hint the art style may use */
  finish: z.enum(["plain", "wood", "metal", "cloth", "glass", "brick", "leaf", "water"]).optional(),
});
export type Solid = z.infer<typeof SolidSchema>;

/** What a piece is for. This, not its name, decides how people use it. */
export const USES = ["decor", "seat", "bed", "table", "counter", "doorway", "vehicle", "screen", "light", "wall"] as const;
export const BuildSchema = z.object({
  id: z.string().min(1).max(24),
  /** what it is, in a few plain words ("treadmill", "hospital bed with a drip stand") */
  what: z.string().max(80),
  use: z.enum(USES).default("decor"),
  /** overall size in cm: [width, height, depth] */
  size: z.tuple([n(10, 800), n(5, 500), n(2, 400)]),
  /** how many people it takes (seat, bed, vehicle) */
  places: z.number().int().min(0).max(3).default(0),
  /** where people sit or lie on it: height of the seat in cm, and x of each place from the middle */
  seatHeight: n(0, 200).optional(),
  seatX: z.array(n(-400, 400)).max(3).optional(),
  /** hangs on the wall (a clock, a picture, a window): its bottom edge in cm above the floor */
  hangs: n(0, 300).optional(),
  /** a vehicle's driver (cm, like `at`, x and height): the saddle or driver's seat top, the handlebar or wheel grip,
   *  and the pedal crank's centre when it is pedalled. A saddle sits higher than the passengers' bench. */
  drive: z.object({ seat: z.tuple([n(-400, 400), n(0, 300)]), bar: z.tuple([n(-400, 400), n(0, 300)]), pedals: z.tuple([n(-400, 400), n(0, 300)]).optional() }).optional(),
  parts: z.array(SolidSchema).min(1).max(28),
});
export type Build = z.infer<typeof BuildSchema>;

// ───────────── characters ─────────────
/** A flat shape on a character, in HEAD units (1 = the head's radius), x right (the way they face), y down. */
export const MarkSchema = z.object({
  shape: z.enum(["blob", "rect", "tri", "line", "ring"]),
  at: z.tuple([n(-4, 4), n(-4, 8)]),
  size: z.tuple([n(0.02, 6), n(0.02, 8)]),
  color: hex,
  turn: n(-180, 180).optional(),
  /** drawn behind the body part it belongs to (the back of long hair, a cape) */
  behind: z.boolean().optional(),
});
export type Mark = z.infer<typeof MarkSchema>;
/** where a mark is pinned: it moves with that part of the skeleton */
export const ANCHORS = ["head", "neck", "chest", "waist", "handNear", "handFar", "back", "feet"] as const;
export const GarmentSchema = z.object({
  color: hex,
  color2: hex.optional(),
  pattern: z.enum(["plain", "stripes", "checks", "dots", "border", "floral"]).default("plain"),
  /** how far it reaches */
  length: z.enum(["chest", "waist", "hip", "knee", "ankle"]),
  sleeves: z.enum(["none", "short", "long"]).optional(),
  /** how it hangs: close to the body, straight, or flaring out */
  cut: z.enum(["fitted", "straight", "flared", "draped"]).default("straight"),
});
export const LookSchema = z.object({
  /** one sentence: who this is and what makes them recognisable */
  says: z.string().max(160),
  /** 1 = an average grown-up */
  height: n(0.55, 1.2).default(1),
  /** -1 thin … 0 average … 1 heavy */
  weight: n(-1, 1).default(0),
  skin: hex,
  hair: z.array(MarkSchema).max(8).default([]),
  /** on the face or head: glasses, beard, moustache, cap, tip, bindi, hijab, tupi, helmet… */
  face: z.array(MarkSchema).max(8).default([]),
  top: GarmentSchema,
  bottom: GarmentSchema.optional(),
  shoes: hex.optional(),
  /** anything else they wear or carry all the time, pinned to a part of the body */
  extras: z.array(z.object({ on: z.enum(ANCHORS), what: z.string().max(40), marks: z.array(MarkSchema).min(1).max(6) })).max(4).default([]),
});
export type Look = z.infer<typeof LookSchema>;
