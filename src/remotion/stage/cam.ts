/**
 * The camera as data (types only: nothing here is downloaded). A plan is made of set-ups with a true angle and lens
 * (CamView), kept on a camera key as `lens`. `view`, `move`, `mount`, `from` and `pov` of a key mean what they always meant.
 *
 * Example, a talk seen past the listener's shoulder:
 *   { t: 0.3, size: "medium", on: "mina", cut: true, lens: { setup: "ots", why: "talk", by: "person", cue: { word: 4 }, frame: ["mina"],
 *     yaw: 38, pitch: 3, fov: 34, share: 0.5, near: { kind: "shoulder", who: "rafi", edge: "l" }, move: { kind: "creep", amount: 0.04 } } }
 */
import type { P3 } from "../recipe/math";
export type { P3 } from "../recipe/math"; // one P3 in the whole program

/** a set-up of the engine's own table (lib/studio/shots/setups.ts) or a style's signature */
export type SetupId = string;
export type Purpose = "hook" | "place" | "talk" | "listen" | "deed" | "contact" | "thing" | "ride" | "crowd" | "turn" | "result" | "look" | "scale" | "close-out";
export type Carrier = "person" | "shadow" | "hands" | "feet" | "reaction" | "light" | "sound" | "border" | "note" | "thing" | "emptyPlace" | "drawing" | "panel";
export type MoveKind = "hold" | "creep" | "push" | "pull" | "track" | "lead" | "arc" | "crane" | "pan" | "whip" | "crash" | "mount";
/**
 * Small changes of place for one key only; they sit on a cut, so nobody sees them happen. dx, dz in room units, turn in
 * degrees. Order: layout, ride seats, spacing rule, restage, solve. Restage may not bring two bodies closer than the spacing rule does.
 *   { who: { rafi: { dz: 1.2, turn: 15 } }, drop: ["passer"] }
 */
export type Restage = { who: Record<string, { dx?: number; dz?: number; turn?: number }>; drop?: string[]; slide?: Record<string, number>; mirrorSet?: boolean };
export type CamView = {
  setup: SetupId; why: Purpose;
  /** what shows the moment: the person, a shadow, hands ... (DirectorProfile.telling) */
  by?: Carrier;
  /** what the cut sits on, so it can be found again after the voices are recorded */
  cue?: { word?: number; act?: number; beat?: number };
  /** skip: too short after recording, left out; it returns if there is room again */
  must?: boolean; skip?: boolean;
  /** must be whole in the picture; frame[0] is the subject */
  frame: string[];
  /** degrees; yaw 0 = from the audience; pitch + = looking down; fov vertical */
  yaw: number; pitch: number; fov: number;
  /** the subject's height / the picture's height; a ceiling, never forced */
  share: number;
  /** where the subject's face goes, 0..1 */
  at?: [number, number];
  /** something soft or dark at one edge; one that is not there is left out, with a note; never an error */
  near?: { kind: "shoulder" | "thing" | "door" | "crowd" | "leaves"; who?: string; edge: "l" | "r" | "b" };
  roll?: number;
  move?: { kind: MoveKind; amount: number; from?: number; to?: number };
  stage?: Restage;
  /** a named camera place of the style's own set (retro's corner cameras); others ignore it */
  spot?: string;
};
/** a camera that has been solved for one frame */
export type Cam =
  /** old reels and flat pages: x*s+tx, y*s+ty */
  | { kind: "crop"; s: number; tx: number; ty: number }
  /** f in px of a 1920 high picture */
  | { kind: "lens"; eye: P3; yaw: number; pitch: number; roll: number; f: number; cx: number; cy: number };
/** a point on the picture: k = px per room unit there; z = distance; z <= 0 is behind the lens */
export type Seen = { x: number; y: number; k: number; z: number };
export type Solved = { cam: Cam; view?: CamView; restage?: Restage };
