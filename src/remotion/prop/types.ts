import type { DrawStyle } from "../looks/types";

/**
 * The prop system's data (MASTER §2.4, item 27; research 05 §10): a prop is a PLAN, plain data that says what to
 * draw, where people hold, sit on, open or pour from it, and what state it is in. Nothing here draws; draw.tsx turns
 * a plan into SVG in an art style's own pen, and thing.ts turns it into the studio's Thing parts.
 *
 * Space: every prop is drawn in its own frame, in RIG UNITS (the 2D rig's pixels: a head radius is 74, a grown-up
 * stands about 600 tall, so one centimetre is about 3.5 units). The origin is the middle of the prop's base, where
 * it touches the floor or the table, and its "up" is −y. Small hand props are drawn a little larger than life, the
 * cartoon convention, so a cup still reads in a hand.
 */

/** What a mark is, so states can find it (a crack goes across the body, a fill level moves the liquid). */
export const PRIM_ROLES = [
  "body", "detail", "content", "liquid", "handle", "lid", "spout", "screen", "glass", "flame", "glow", "wheel", "cloth",
  "paper", "leaf", "metal", "wood", "text", "shadow", "steam", "smoke", "fx", "string", "blade",
] as const;
export type PrimRole = (typeof PRIM_ROLES)[number];

/** A mark's shape in the studio's Thing vocabulary (src/remotion/schema.ts THING_SHAPES), for thing.ts. */
export type Hint = {
  shape: "ellipse" | "rect" | "round" | "triangle" | "trapezoid" | "dome" | "cylinder" | "line" | "capsule" | "ring" | "lens" | "poly" | "drop" | "blob" | "moon" | "sheet";
  cx: number; cy: number; w: number; h: number;
  rot?: number; taper?: number; round?: number; thick?: number;
};

/** A moving mark: a flame flickers, smoke and steam drift up, a fan spins, a cloth sways, a screen blinks. */
export type PrimFx = { k: "flicker" | "drift" | "spin" | "sway" | "blink"; cx: number; cy: number; speed?: number; amp?: number; phase?: number };

/**
 * One mark: an SVG path, filled (with an ink edge in the plain pen) or stroked as a line. Drawn in list order.
 * `when` shows a mark only in one state (a bulb's glow only when lit); plan.ts filters those out.
 */
export type Prim = {
  d: string;
  /** filled colour; undefined = not filled */
  fill?: string;
  /** a stroked line in this colour, width `sw` (a handle, a string, a stick drawn as a line) */
  stroke?: string;
  sw?: number;
  /** outline weight for a filled mark, as a share of the style's line (1 default, 0 none) */
  ink?: number;
  op?: number;
  role?: PrimRole;
  hint?: Hint;
  /** clip this mark to that path (a pattern inside a body) */
  clip?: string;
  /** an SVG transform for this mark alone (a lid rotated open about its hinge) */
  tf?: string;
  fx?: PrimFx;
  text?: { x: number; y: number; size: number; str: string; anchor?: "start" | "middle" | "end"; weight?: number };
  /** a light: drawn bright, never shaded by wear or dirt */
  glow?: boolean;
  /** shown only in that state */
  when?: "lit" | "unlit" | "on" | "off" | "open" | "closed";
  /** the pattern this mark paints inside its clip (stripes, dots, checks...), so the studio can rebuild it */
  pat?: string;
};

/** A named place on a prop people or other props use, in the prop's frame. */
export type PropSocket = {
  x: number; y: number;
  /** the direction it faces or points, degrees from the prop's up (0), clockwise */
  axis?: number;
  /** a surface's or an opening's size */
  w?: number; h?: number;
};
/**
 * The socket names (05 §10c). `grip`/`grip2` match the hand grip system (character/hands gripFor): `grip` is where the
 * hand holds (both hands: the middle between them, `grip2` the far hand). `seat`, `seat2`... are sit points (their y is
 * the seat height), `lie` a lying surface, `top` the surface things stand on, `inside` the opening or the hollow,
 * `lid` the lid's hinge, `spout` the pouring tip, `screen` what a tap or look aims at, `hang` the point it hangs from,
 * `handle` the point a hand pushes or pulls to use it (a door, a pedal, a pump lever), `tip` a working end (a pen's,
 * a stick's), `strike` where it is hit (a drum skin), `mouth` where it is blown, `head` the top a load rests on,
 * `ride`/`ride2`... standing or sitting spots on a vehicle, `hide` a volume to hide in or behind.
 */
export const SOCKET_NAMES = ["grip", "grip2", "seat", "lie", "top", "inside", "lid", "spout", "screen", "hang", "handle", "tip", "strike", "mouth", "head", "ride", "hide", "wear"] as const;

/** The 15 state primitives (05 §10b), as parameters. Every one is optional; a missing one is the prop's default. */
export type PropState = {
  /** 0 closed .. 1 fully open (a lid, a book, an umbrella, a door, a laptop, a trunk) */
  open?: number;
  /** a device or a fan is running */
  on?: boolean;
  /** a lamp, a candle, a stove is lit */
  lit?: boolean;
  /** 0 empty .. 1 full (a container, a plate of food) */
  fill?: number;
  broken?: boolean;
  burning?: boolean;
  wet?: boolean;
  dirty?: boolean;
  /** 0 brand new .. 1 old and worn (faded, chipped, rusty) */
  wear?: number;
  steaming?: boolean;
  /** tipped over with its contents run out */
  spilled?: boolean;
  /** a cloth or paper is folded / a chair is folded */
  folded?: boolean;
  /** eaten down to crumbs (food) */
  eaten?: boolean;
  /** wrapped as a gift or a parcel */
  wrapped?: boolean;
  /** glowing with magic */
  glowing?: boolean;
};
export const STATE_KEYS = ["open", "on", "lit", "fill", "broken", "burning", "wet", "dirty", "wear", "steaming", "spilled", "folded", "eaten", "wrapped", "glowing"] as const;
export type StateKey = (typeof STATE_KEYS)[number];

/** The families (MASTER item 27). */
export const PROP_FAMILIES = [
  "vessel", "food", "furniture", "instrument", "tool", "vehicle", "electronics", "light", "paper", "container",
  "weapon_comic", "religious", "toy", "nature", "cloth", "wearable", "medical",
] as const;
export type PropFamily = (typeof PROP_FAMILIES)[number];

/** Where a prop stands (as the kit catalogue's footprint). */
export type PropFoot = "hand" | "table" | "ground" | "wall" | "ceiling" | "body" | "water";

/** One prop in the catalogue. */
export type PropDef = {
  id: string;
  name: { en: string; bn: string };
  /** other words for it: English, Bangla script, transliterations ("ketli", "কেতলি") */
  aka: string[];
  family: PropFamily;
  /** which builder draws it */
  kind: string;
  /** fixed parameters for the builder (seeded ones are drawn inside the builder) */
  p?: Record<string, number | string | boolean>;
  /** the years it existed in; a prop asked for outside them is swapped (`swap`) */
  years?: { from?: number; to?: number };
  /** what to draw instead when the era rules it out */
  swap?: string;
  /** the grip key (character/hands PROP_GRIPS) a hand holds it with; none = not hand-held */
  hold?: string;
  foot: PropFoot;
  /** states it may be shown in (others are ignored with a note) */
  states: StateKey[];
  tags: string[];
  /** only drawn when named outright (religious objects, MASTER §3.3): never picked by a loose match */
  namedOnly?: boolean;
  /** rough real size, cm [w, h, d] */
  cm?: [number, number, number];
  says: string;
  priority?: "P0" | "P1" | "P2";
};

/** What a builder makes. */
export type Built = { prims: Prim[]; /** what it stands on when it is put down (a saucer): not in the hand, not in the air */ under?: Prim[]; w: number; h: number; sockets?: { [name: string]: PropSocket | undefined } };

/** The plan: everything needed to draw and use one prop, pure data. */
export type PropPlan = {
  id: string;
  name: { en: string; bn: string };
  family: PropFamily;
  kind: string;
  seed: number;
  style: DrawStyle;
  /** the year it was asked for (undefined: timeless) */
  year?: number;
  state: PropState;
  /** the seeded choices that made this one look as it does (palette, proportions, details) */
  params: Record<string, number | string>;
  /** a short string that differs whenever the look differs (for the freshness engine) */
  signature: string;
  /** the bounding box in the prop frame: x −w/2..w/2, y −h..0 */
  w: number;
  h: number;
  /** a tilt for the whole prop (a broken chair leans, a spilled cup lies down), degrees */
  tilt: number;
  foot: PropFoot;
  hold: string | null;
  sockets: Record<string, PropSocket>;
  prims: Prim[];
  /** marks on the floor that do not tilt with the prop (its shadow, a puddle, shards) */
  under: Prim[];
  /** how the words were understood: an exact name, a word inside a phrase, the era's swap, or nothing found */
  matched: "id" | "name" | "word" | "swap" | "fallback";
  /** if the era swapped it, what was asked for */
  asked?: string;
  notes: string[];
  says: string;
  tags: string[];
};

export type PropOpts = {
  seed?: number;
  style?: string;
  /** an era key (`war71`, `now`), a year, or both */
  era?: string | number | { era?: string; year?: number };
  /** a state object, or words ("open, broken", "lit") */
  state?: PropState | string | string[];
  /** words to paint on it where it has a text slot (a sign, a placard, a book cover) */
  text?: string;
  /** a colour for its main part (overrides the seeded palette) */
  tint?: string;
};
