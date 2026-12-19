/**
 * First-person hands (MASTER §6 item 29; A13 first-person hands, A19 soft objects in hands, 12 §4.5 cloth_action).
 *
 * The viewer IS the person: two forearms come in from the bottom of the frame, in the POV character's sleeves and
 * skin, and use the props on the table in front of them. Everything here is plain data so the planner can be
 * checked without a browser and the director (or a tutorial recipe) can write it as JSON.
 *
 * Units: the 1080×1920 frame, y down. Shot times on keys are fractions of the shot (0..1, as everywhere in the
 * contract); the planner turns them into seconds once.
 */

export const FP_W = 1080;
export const FP_H = 1920;

/** The ~20 verbs a pair of hands can do on props (A13 v3), plus `wipe`, the cloth smear (A19). */
export const FP_VERBS = [
  "pick_up", "put_down", "pour", "stir", "cut", "write", "type", "swipe", "open_door", "open_box",
  "knock", "wave", "point", "count_money", "tie", "fold", "wash", "peel", "press", "turn_page", "wipe",
] as const;
export type FpVerb = (typeof FP_VERBS)[number];

export type FpSide = "L" | "R";
export type FpHandUse = FpSide | "both";

/**
 * One thing the hands do. `on` is the prop acted on (a prop id, optionally `id.socket`), `with` the tool held
 * while doing it (a kettle to pour, a spoon to stir, a knife to cut), `to` where it goes (the cup poured into,
 * the spot a thing is put down on). `text` is what a `write` writes.
 */
export type FpKey = {
  t: number; d: number; verb: FpVerb; hand: FpHandUse;
  on?: string; with?: string; to?: string; text?: string;
  /** how many times a repeated verb repeats (knocks, cuts, strokes, notes counted) */
  n?: number;
};

/** The props the first-person kit can draw and use. Bangla first; everything is drawn from base parts. */
export const FP_PROP_KINDS = [
  "cup", "tea_glass", "kettle", "hari", "spoon", "jug", "tea_tin", "knife", "board", "potato", "peeler",
  "notebook", "pen", "laptop", "phone", "door", "box", "trunk", "money", "book", "button",
  "gamchha", "lungi", "saree", "shirt", "basin", "paper", "slate",
] as const;
export type FpPropKind = (typeof FP_PROP_KINDS)[number];

/** A prop as the director or a recipe asks for it: where on the table (frame px of its base), its size and state. */
export type FpPropSpec = {
  id: string; kind: FpPropKind;
  x?: number; y?: number; scale?: number;
  /** starting state: `level` 0..1, `liquid` (water | tea | milk | milk_tea | leaves), `open` 0..1, `fold` (a step index) … */
  state?: Record<string, number | string>;
  /** shown from / until these shot fractions (a tutorial brings props in step by step) */
  from?: number; until?: number;
  /** a family variant to force (else the seed picks one) */
  variant?: number;
};

/** What a socket is for, which says the hand shape that meets it. */
export type FpSocket = {
  /** prop-local units: the prop's base centre is (0, 0), up is -y, ~1 unit = 1 px at scale 1 */
  x: number; y: number;
  /** the hand shape that meets it (character/hands kinds) */
  grip: string;
  /** how the hand comes at it: degrees the forearm leans off straight up (+ = leaning right) */
  lean?: number;
};

/** The POV person's arms: skin, sleeve and wrist things, read from the cast (see `povLook`). */
export type FpLook = {
  skin: string;
  sleeve: "short" | "long" | "none";
  sleeveColor: string;
  /** a contrasting cuff band (a panjabi's placket edge, a shirt cuff, a hoodie's rib) */
  cuff: string | null;
  /** glass churi on the wrists (a saree or a kameez), their colours; empty = none */
  bangles: string[];
  /** a plain wristwatch on the left wrist (no brand) */
  watch: boolean;
  /** a child's arms are shorter and slimmer */
  child: boolean;
};

/** The 2D art styles the FP layer draws in; Toon World (3D) borrows the flat pen until FP 3D lands (MASTER item 27). */
export const FP_STYLES = ["flat", "doodle", "stick"] as const;
export type FpStyle = (typeof FP_STYLES)[number];

/** A numbered step card of a tutorial, and the result shot after the last step. */
export type FpCard = { t0: number; t1: number; n: number; of: number; text: string };
export type FpResult = { t0: number; t1: number; on: string; text: string };
/** A cut to something else that hides the hard middle of an action (cutaway cover beat). */
export type FpCutaway = { t0: number; t1: number; text: string };

/** A first-person scene as asked: the props, what the hands do, and the tutorial furniture. */
export type FpScene = {
  /** the shot's length in seconds */
  sec: number;
  seed?: number;
  /** the surface the props stand on */
  surface?: "table" | "floor" | "door" | "lap";
  props: FpPropSpec[];
  keys: FpKey[];
  look?: Partial<FpLook>;
  /** soft actions with their three beats (A19); planned into keys by cloth.ts */
  cloth?: unknown[];
  cards?: FpCard[];
  results?: FpResult[];
  cutaways?: FpCutaway[];
  /** cover beats (cloth.ts writes these): smear, loop or cutaway over a span of the shot (fractions) */
  covers?: { t0: number; t1: number; kind: "smear" | "loop" | "cutaway"; loopFrames?: number; text?: string }[];
  /** the POV person's age ("child" refuses dressing actions) */
  povAge?: string;
  /** the language of the words the layer draws itself (cards, the counter, "a moment later") */
  lang?: "bn" | "en";
};

export type P = { x: number; y: number };
