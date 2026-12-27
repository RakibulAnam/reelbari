import type * as THREE from "three";
import type { PlacePlan } from "../place/types";
import type { Body, Frame, Part } from "../recipe";
import type { Cam, Solved } from "../stage/cam";
import type { ShotFrame } from "../stage/shotframe";
import type { WorldNow } from "../world/types";
import type { Face3 } from "./face3";
import type { Shapes } from "./parts3";
import type { Opts as Opts3, Setting } from "./setting3";

/**
 * A 3D LOOK: everything that makes clay clay and an old game console an old game console. The stage under it is the same
 * for all of them and imports no look: world3.tsx (one frame of a shot), space3.ts (where things stand), pieces3.ts and
 * parts3.ts (furniture, houses, trees, skylines), things3.ts (props and designed things), rides3.ts, body3.ts and
 * face3.ts (people and creatures from their recipe), setting3.ts (floor, walls, water, sky), extras3.ts (crowds, water, flocks, rain), happen3.ts
 * (collapse, growth, a cabin's windows), act3.ts (what the staging says as an acting for a body), worn3.ts (wigs, helmets).
 * Colours of a look for the pages and prompts: src/remotion/looks/<id>.ts and src/lib/looks/<id>.ts.
 *
 * TO MAKE A LOOK
 *   1. write a `Look3` (clay: clay/look.ts) and give it to `makeWorld(look)` (world3.tsx): that is a style's `World`
 *   2. a style object (ArtStyle: speech bubble, caption colours) with that `World`: the stage then draws your world
 *      under its own bubbles, captions, marks and cards, all placed as in the flat styles (clay/style.tsx is an example, clay/index.tsx
 *      registers it; stage3d/lazy.tsx loads it when a reel needs it)
 *
 * WHAT YOU DECIDE
 *   shapes     the forms every part is made of: rounded lumps, or boxes with six flat faces
 *   round      how many points go round a limb, and how finely a loft is cut along its length: 5 and 1, or 18 and 4
 *   finish     the last hand on every geometry (position, normal, colour; skinned ones too): thumb dents, snapped
 *              vertices, flat normals. `size` is how big a unit is against a person's hand, so dents stay finger-sized
 *   material   one material per kind; the stage never makes its own. Vertex colours are always on. Called once per kind
 *              and reused, so all of a reel shares a handful of shaders
 *   tint       a colour of the story as this look can show it (clay: never grey mud; a console: 32 levels)
 *   light      the lights of a scene for the hour, made once and set per shot
 *   poses      how many different pictures a second people hold (12: on twos), 30 for smooth
 *   far        how the distant set is shown: blurred (px of the picture) or sharp
 *   dots       a floor's joints fall on whole dots of texture: how many to a unit (left out, they are smooth)
 *   eye        the camera as this look films (a fixed corner, a lens on twos). It may choose, never tilt words off
 *              their people: what it returns must also be what the stage was given, or differ by less than a word's margin
 *   setting    a place built by the look itself; null = the common one (setting3.ts). Keep the promises listed there
 *   near       forms at the lens (a leaf, a door post, a shoulder of a chair), in room units; made once by the look
 *   draw       takes over the last step (render to a small target and scale it up, dither): left out, a plain render
 */
export type Surface = "matte" | "gloss" | "metal" | "glass" | "glow" | "ground" | "water";
export type Hour3 = {
  /** 0 day .. 1 deep night, and 0..1 how warm and low the sun is */
  dark: number; low: number;
  /** a room (lamps, light from the front) or under the sky */
  indoor: boolean;
  /** sky colours at the top and at the horizon */
  top: string; hor: string;
  /** 0..1 rain, fog, dust: how flat and dull the light is */
  dull: number;
  /** the room's lights are out */
  out: boolean;
  /** a room whose picture is a dark one (a shop at night) while nobody has put its light out: one lamp burns there */
  lamp?: boolean;
};
export type Rig3 = { group: THREE.Object3D; set: (h: Hour3) => void; key: THREE.DirectionalLight; /** a candle or a torch burning in a place whose lamps are out: where, its colour, how strong (0 none); after `set` */ flame?: (at: [number, number, number], color: string, k: number) => void };
export type Look3 = {
  id: string;
  round: { limb: number; along: number; small: number };
  shapes: Shapes;
  finish: (g: THREE.BufferGeometry, o: { size: number; kind: "body" | "part" | "far" | "small"; seed: number }) => THREE.BufferGeometry;
  material: (kind: Surface, o?: { skinned?: boolean; see?: number }) => THREE.Material;
  tint: (hex: string, what?: "skin" | "cloth" | "set" | "far") => string;
  light: () => Rig3;
  /** the tone of the whole picture */
  tone: { mapping: THREE.ToneMapping; exposure: number };
  /** the pupils and whites of eyes: beads pressed in, or flat on the face */
  eyes: "bead" | "flat";
  /** a face of the look's own (retro: painted in dots); left out, face3.ts's modelled one */
  face?: (look: Look3) => Face3;
  /** the parts a body is modelled from, when the look cuts them its own way (retro: slimmer trunks, saris with pleats) */
  tailor?: (b: Body) => Part[];
  /** the last hand on the bones of somebody who is not riding */
  stance?: (f: Frame) => void;
  dots?: number;
  /** the coarser copy of a look that weak phones draw */
  lite?: boolean;
  eye?: (solved: Solved, now: WorldNow | undefined, sf?: ShotFrame) => Cam;
  setting?: (plan: PlacePlan | null, now: Opts3) => Setting | null;
  near?: (sf: ShotFrame, /** where the things that lie there are */ lain?: ReadonlyMap<string, readonly [number, number, number]>) => THREE.Object3D[];
  /** what of the world's matter this look makes itself in `near`, so the shared forms are left out: what burns, smoke that hangs, rain and snow, what machines give off */
  own?: ReadonlySet<"heat" | "smoke" | "rain" | "puffs">;
  far: { blur: number };
  shadow: { size: number; radius: number } | null;
  /** once per held pose, before drawing: a surface that is pressed again a little differently for each picture */
  onPose?: (pose: number) => void;
  draw?: (r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, w: number, h: number) => void;
};
