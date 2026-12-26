/**
 * The world round the people of one shot (`shot.world`): what surrounds them, what carries them, what
 * comes at them and how big it is. Facts, never a look. Types only: nothing here is downloaded.
 *
 * METRES, x right, y up, z towards us, origin on the ground in the middle. Every `t`, `d` and `warns` is a share 0..1 of
 * the shot, so the world stays with the words when the voices change its length; speeds are m/s, rates per second.
 * Every field is optional and read leniently (stage/contract.ts): what cannot be read is left out.
 *
 * Examples
 *   medium    { base: { kind: "water", g: 1, vt: 0.6, tempo: 0.45, see: 15 }, parts: [{ kind: "air", region: "above", y: 3 }] }
 *   surface   { id: "sea", kind: "waves", mat: "water", grip: 0.2, A: 0.6, L: 14, dir: 1 }
 *   support   { who: "rafi", t: 0, by: "medium", turn: { pitch: 80 }, move: "kick", rate: 1.2, path: [{ t: 0, at: [-3, 1, 0] }, { t: 1, at: [3, 1.4, 0] }] }
 *   force     { id: "wave", t: 0.4, d: 0.5, kind: "flow", from: "left", shape: "front", speed: 9, size: 6, power: 3, warns: 0.2 }
 *   place     { shell: "open", ground: "sand", horizon: { kind: "sea", at: 0.42 }, marks: [{ what: "lighthouse", at: [-8, -20], h: 18 }], fill: [] }
 *   scale     { m: 8, far: 400, hero: "wave", ref: "rafi" }
 *   assembly  { id: "crane", what: "crane", size: [2, 9, 2], parts: [{ id: "arm", solids: [0], joint: { kind: "hinge", at: [0, 8, 0], axis: "z" } }], seats: [] }
 *   arena     { area: [40, 20], lines: [{ d: "rect", at: [-20, -10, 20, 10] }], uprights: [], sides: [], posts: [{ role: "keeper", at: [19, 0] }], goal: "into" }
 *   play      [{ phase: "contact", t: 0.3, who: "mina", to: "goal", via: "foot", peak: 1.8 }]
 *   formation { id: "fans", of: "fans", n: 300, shape: "tiers", area: [-20, -14, 20, -10], faces: "ball", does: [{ t: 0.6, act: "cheer", from: "goal" }], vary: 3 }
 *   explain   { t: 0.2, d: 0.6, say: 2, form: "compare", of: ["sack", "sack"], values: [10, 90], unit: "kg" }
 */
import type { FreePose } from "../recipe/build/types";
import type { P3 } from "../recipe/math";
import type { Keyed } from "../stage/types";

export type MediumKind = "air" | "water" | "vacuum" | "thin" | "smoke";
/** g m/s2, vt the speed a fall ends at m/s, tempo of every movement, see = metres one can see */
export type Medium = { kind: MediumKind; g: number; vt: number; tempo: number; see: number; flow?: P3; down?: [number, number] };
export type Mediums = { base: Medium; parts?: { kind: MediumKind; region: "below" | "above" | "box"; y?: Keyed; box?: [number, number, number, number] }[] };
/** ground that has a shape or moves; mats, benches and decks people rest on stay `shot.surfaces` */
export type WorldSurface = {
  id: string; kind: "flat" | "slope" | "steps" | "waves" | "breaker" | "wall" | "rope" | "deck" | "dunes" | "bounce"; mat: string; /** 0 ice .. 1 rock */ grip: number;
  A?: number; L?: number; dir?: 1 | -1; speed?: number; curl?: Keyed; from?: [number, number]; to?: [number, number]; edges?: "drop" | "end"; breaks?: { t: number; x: number; r: number };
};
export type WorldSupport = {
  who: string; t: number; by: "feet" | "seat" | "hands" | "hands+feet" | "belly" | "back" | "knees" | "head" | "medium" | "harness" | "person" | "none"; on?: string;
  /** 0 upright, 90 face down, 180 head down */
  turn: { pitch: Keyed; roll?: Keyed; yaw?: Keyed };
  move: "still" | "walk" | "run" | "kick" | "stroke" | "paddle" | "climb" | "crawl" | "slide" | "glide" | "spin" | "bounce" | "grip"; rate?: number; effort?: 0 | 1 | 2 | 3;
  /** where the body goes */
  path?: { t: number; at: P3 }[];
  /** the board under them is drawn with them, whatever board the story has besides */ board?: true;
};
export type Force = {
  id: string; t: number; d: number; kind: "push" | "pull" | "shake" | "burst" | "flow" | "wind" | "heat" | "cold" | "spread" | "light" | "sound";
  /** an id on set, or "sky" | "left" | "right" | "below" */
  from: string | P3; shape: "point" | "front" | "cone" | "everywhere"; speed?: number; size: number; power: 0 | 1 | 2 | 3;
  carries?: { medium?: MediumKind; surface?: Partial<WorldSurface>; debris?: string[] }; warns?: number;
};
export type PlaceSpec = {
  shell: "open" | "room" | "corridor" | "cabin" | "cave" | "void"; ground: "earth" | "grass" | "sand" | "rust" | "rock" | "snow" | "ice" | "road" | "tiles" | "planks" | "metal" | "water" | "cloud" | "none";
  horizon: { kind: "sky" | "sea" | "hills" | "mountains" | "city" | "forest" | "stars" | "wall" | "none"; at: number };
  marks: { what: string; at: [number, number]; h: number; build?: string }[]; fill: { what: string; density: 0 | 1 | 2 | 3; band: "far" | "mid" | "near" }[];
  opening?: { to: Omit<PlaceSpec, "opening">; at: "window" | "hatch" | "door" | "screen" }; country?: string; era?: number; night?: boolean;
};
/** m = metres the picture's height shows */
export type Scale = { m: number; far: number; hero?: string; ref?: string };
export type Assembly = {
  id: string; what: string; size: P3;
  parts: {
    id: string; solids: number[]; parent?: string; joint?: { kind: "fix" | "hinge" | "spin" | "slide" | "steer" | "flex"; at: P3; axis: "x" | "y" | "z"; range?: [number, number] };
    drive?: { from: string; ratio: number; phase?: number } | { keys: { t: number; v: number }[] }; layer?: "shell" | "inside";
  }[];
  seats: { id: string; at: P3; role: "drive" | "ride"; support: "seat" | "feet" | "hands" | "back"; hands?: string[]; feet?: string[]; face: number }[];
  goes?: { on: "road" | "rail" | "water" | "underwater" | "air" | "space" | "ground" | "snow"; by: "wheels" | "legs" | "sail" | "oar" | "screw" | "rotor" | "wing" | "jet" | "rocket" | "runner" | "none"; top: number; lean?: number };
  gives?: { at: string; kind: "smoke" | "fire" | "steam" | "wake" | "dust" | "light" | "water"; with: "drive" | "always" }[]; /** 0 whole .. 1 apart */ state?: Keyed;
};
export type Arena = {
  area: [number, number]; lines: { d: "line" | "rect" | "circle" | "arc" | "lane"; at: number[]; n?: number }[]; uprights: { what: string; at: [number, number]; h: number; w?: number }[];
  sides: { id: string; faces: number; colour: number }[]; posts: { role: string; side?: string; at: [number, number]; /** how tall they are, metres: hand, ball and camera all go by it */ h?: number; faces?: string; keeps?: "line" | "zone" | "mark" | "lane"; zone?: number[] }[];
  ball?: { what: string; r: number; bounce: number; drag: number; curve?: number }; goal: "into" | "over" | "past" | "touch" | "down" | "first" | "none";
  /** what each of two who fight has in the hand: a sword, a stick */ tool?: string;
};
/** Play1, because `Play` already names what playScene returns */
export type Play1 = {
  phase: "ready" | "serve" | "travel" | "contact" | "result" | "after" | /* a pass is in their hands */ "take" | /* on foot, with the ball if they have it; result "spin": once round on the way */ "move" | /* result "up": in the air already */ "jump" | /* the ball goes round the ring until the result */ "rim" | "duck" | /* result "sit", "kneel" or flat */ "fall" | "rise" | /* from here on the stage has this person again */ "free" | /* until here the stage has them */ "join";
  t: number; who?: string; to?: string | P3; via: "foot" | "hand" | "bat" | "head" | "racket" | "body"; peak?: number; result?: string; /** how long it takes, share of the shot */ d?: number; /** where a blow lands */ part?: "head" | "chest" | "belly" | "leg";
};
export type Formation = {
  id: string; of: string; n: number; shape: "rows" | "ring" | "column" | "wedge" | "queue" | "school" | "scatter" | "stream" | "tiers"; area: [number, number, number, number]; faces: string | number;
  does: { t: number; act: string; from?: string }[]; gap?: string; odd?: { i: number; act: string }[]; vary: 1 | 2 | 3;
};
/** the picture that proves a sentence, made from things in the story, never with an invented presenter or number: `say` is the scene line it belongs to, `values` only numbers the script says */
export type Explain = { t: number; d: number; say: number; on?: string; form: "count" | "compare" | "inside" | "path" | "change"; of: string[]; values?: number[]; unit?: string };
export type WorldBlock = {
  place?: PlaceSpec; medium?: Mediums; surfaces?: WorldSurface[]; supports?: WorldSupport[]; forces?: Force[]; scale?: Scale;
  assemblies?: Assembly[]; arena?: Arena; play?: Play1[]; formations?: Formation[]; explain?: Explain[];
};
/** everything resolved for one moment (worldAt): the drawers read only this. Times in it are seconds; border = the water line, m */
export type WorldNow = {
  medium: Medium; border?: number; surfaces: WorldSurface[]; supports: Record<string, { s: WorldSupport; at: P3; free: FreePose | null }>;
  forces: { f: Force; k: number }[]; scale?: Scale; explain?: Explain; shadow: boolean; sec: number;
};
