import React from "react";
import type { Medium } from "../../stage2d/thing";
import type { LatinFontKey } from "../../fonts";
import type { Scene, SceneTimeline } from "../../schema";
import type { SetPlan } from "../catalog";
import type { Paint } from "../restyle";
import type { ActorDraw } from "../rig";
import type { ShotFrame } from "../shotframe";
import type { MarksProps } from "../comic";
import type { ActorNow } from "../play";
import type { FaceBox } from "../screenfit";
import type { Pose } from "../../crowd/cards";
import type { BodyType, Outfit } from "../../crowd/pools";
import type { PlaceLight } from "../../place/light";
import type { Ctx } from "../../place/parts/kit";
import type { PartUse, PlacePlan } from "../../place/types";
import type { JoinId, Projection } from "../../../lib/looks/direction/types";
import type { P3, Seen, Solved } from "../cam";
import type { Manner } from "../manner/types";
import type { Quality } from "../quality";
import type { Force, MediumKind, WorldNow, WorldSurface } from "../../world/types";

/**
 * An art style: everything about how a staged story LOOKS. The stage engine decides where things are and what
 * happens; the art style draws the people, the world they stand in, each piece of the set, the night, and the
 * words. Two art styles share no drawing code for any of those.
 */
export type ShellProps = { plan: SetPlan; frame: number; uid: string; dark: boolean; night: boolean };
/**
 * The tail of a speech bubble: from its root on the box's edge to the head of whoever speaks, however far that is. A stub that
 * only points down belongs to whatever stands under it, a telephone or somebody else. `d` is open at the box, y grows away from it.
 */
export function tailTo(p: { tailX: number; width: number; tip?: { x: number; y: number } }, b = 26): { root: number; dx: number; len: number; d: string } {
  const c = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v)), root = c(p.tailX, 80, p.width - 80), len = c((p.tip?.y ?? 0) - 12, 50, 640), dx = c((p.tip?.x ?? p.tailX) - root, -140 - len, 140 + len), f = (v: number) => v.toFixed(1);
  return { root, dx, len, d: `M${-b} 0C${f(-b + 5)} ${f(len * 0.4)} ${f(dx * 0.55 - 5)} ${f(len * 0.74)} ${f(dx)} ${f(len)}C${f(dx * 0.62 + 9)} ${f(len * 0.68)} ${f(b)} ${f(len * 0.42)} ${b} 0` };
}
/** where a tail's drawing hangs: at its root on the lower (or the upper) edge, `in` px inside the box */
export const tailAt = (root: number, down: boolean, inside: number): React.CSSProperties => ({ position: "absolute", left: root, overflow: "visible", ...(down ? { bottom: inside } : { top: inside, transform: "scaleY(-1)" }) });
/** `tip`: whoever speaks, from the box; without it the picture does not show them and no bubble is drawn */
export type BubbleProps = { text: string; tailX: number; tailDown: boolean; width: number; pop: number; /** the speaker's face from the box: across from its left edge, and how far below (or above) it, px */ tip?: { x: number; y: number }; /** the name of whoever speaks */ who?: string; /** 0..1 how much of the line has been said */ said?: number; /** the frame of the shot */ tick?: number };
/** one thing that goes by on a ride (stage/travel.ts TravelItem) */
export type RoadItem = { kind: string; i: number; v: number; layer: string };
/** How a style draws composed places (place/PlaceLayer.tsx) in its own material. What it leaves out is drawn as designed and repainted with `paint`. */
export type PlaceHand = {
  /** what is behind everything: the page, the cloth, a painted sky. `outdoor` false: the back of a room */
  page: (plan: PlacePlan, L: PlaceLight, o: { uid: string; frame: number; outdoor: boolean }) => React.ReactNode;
  /** a part this style draws from scratch (a cloud, a floor, a line of hills), base centre at (0, 0); undefined: it has none of its own; null: leave it out */
  part?: (id: string, u: PartUse, c: Ctx) => React.ReactNode | undefined;
  /** a set piece this style draws from scratch, in the piece's own box (stage/pieces.tsx), or undefined */
  piece?: (kind: string, frame: number, dark?: boolean) => React.ReactNode | undefined;
  /** the world going by on a ride, and the carrier, in this style's own hand (else as designed); `page` is laid under it */
  ride?: Paint;
  /** one thing that goes by on a ride, in this style's own hand, its foot at (0, 0); undefined: it has none of its own */
  roadItem?: (it: RoadItem) => React.ReactNode | undefined;
  /** how the shapes of every other part are drawn, by how far away they are */
  paint?: (depth: "far" | "mid" | "near") => Paint;
};
/** the spoken words at the foot of the picture */
export type WordsLook = { /** the letters it is written in (fonts.ts) */ font?: string; /** other letters for a line that is all Latin */ latin?: LatinFontKey; color: string; /** the word being said */ said: string; stroke: string; /** the outline's width, share of the letter size */ line?: number; shadow?: string; /** a colour swiped behind the word being said */ mark?: string; /** the words stand in a caption box: its paper and its edge */ box?: { paper: string; edge: string } };
export type ArtStyle = {
  Actor: React.FC<{ d: ActorDraw }>;
  /** head radius on screen relative to the rig's, for placing speech */
  head: number;
  /** the style draws a pointing hand itself (a glove), so the stage adds no raised finger of its own */
  ownFinger?: boolean;
  Shell: React.FC<ShellProps>;
  /** a style that draws the whole world of a shot itself (the 3D looks, stage3d/world3.tsx): it takes the place of
   *  everything the stage paints in stage px; speech, captions, marks and cards are still laid over it */
  World?: React.FC<{ sf: ShotFrame; timeline: SceneTimeline; scene: Scene; index: number; frame: number; durationInFrames: number; from: number }>;
  /** how each shape of a set piece (and of anything held) is drawn; undefined = as designed */
  paint?: Paint;
  /** defs the paint needs (hatch patterns…) */
  defs?: (uid: string) => React.ReactNode;
  /** a lean or wobble given to each set piece (i = its place along the stage) */
  tilt?: (i: number) => number;
  /** night: darken everything but the lights; a light wash; or the style draws dark itself */
  night: { mode: "dark" | "wash" | "own"; color: string; deep: number; glow: number };
  /** a dark room in the style's own hand, laid over the room and its furniture but behind the people, instead of the stage's wash over everything; `lamp`: the lit bulb hanging in it, stage px */
  nightRoom?: (lamp: { x: number; y: number } | null) => React.ReactNode;
  thing: Medium;
  Bubble: React.FC<BubbleProps>;
  caption: { color: string; stroke: string };
  words?: WordsLook;
  place?: PlaceHand;
  /** one person of a crowd, drawn once per clothes, pose and frame (crowd/CrowdLayer.tsx); without it: the cards the crowd comes with */
  /** no caption any more in this frame: the picture is closing */ mute?: () => boolean;
  Card?: React.FC<{ body: BodyType; outfit: Outfit; pose: Pose; frame: number; back: boolean; ghost: boolean }>;
  /** rain, snow, wind and the rest in the style's own hand, over the picture (1080 x 1920); undefined for a kind: as designed */
  weather?: (kind: string, frame: number, seed: number, k: number, on?: { seed: number; frame: number }) => React.ReactNode | undefined;
  /** the part of a long line that stands in the bubble now (`said`: 0..1 of it has been spoken): the bubble is as big as that part */
  sheet?: (line: string, said: number) => string;
  /** effects of a shot this style's World makes itself (`shot.vfx`): the stage does not lay its own over them */
  ownVfx?: readonly string[];
  /** where the rain hits the ground, in stage px: drawn on the floor of an outdoor place, behind everybody who stands on it */
  splashes?: (frame: number, seed: number, k: number) => React.ReactNode;
  /** impacts, dust, speed lines and sound words in the style's own hand (else stage/comic.tsx); mounted on every shot, hits or not */
  Marks?: React.FC<MarksProps>;
  /** laid over the whole picture and under every word: the wear of old film, the grain of a print (1080 x 1920) */
  film?: (frame: number, uid: string) => React.ReactNode;
  /** the picture is ink on paper (or thread on cloth): the stage adds no vignette, colour filter or soft cast shadow of its own */
  bare?: boolean;
  /** a light that shines from a thing (a phone in a pocket), in the style's own material; without it a soft halo */
  glow?: (at: { x: number; y: number }, r: number, age: number) => React.ReactNode;
  /** the empty page behind a screen close-up, when the style has a material of its own for it */
  board?: (uid: string, dark: boolean) => React.ReactNode;
  /** a style that cuts to pages of its own (comic panels) for a moment that is all face: Stage.tsx draws them in place of the set */
  page?: StylePage;
  /** a drink that is dropped: `arc` is the splash on its way to whoever it stains (k 0..1), `lies` the tipped cup in its puddle, on the floor at 0,0 */
  spill?: { arc: (from: { x: number; y: number }, to: { x: number; y: number }, k: number) => React.ReactNode; lies: (px: number, color: string, dir: 1 | -1) => React.ReactNode; /** the same cup upright, about `px` high on 0,0, while it falls: then it is one cup from the hand to the ground */ up?: (px: number) => React.ReactNode };
  /** a mobile phone nobody holds, the same one as in a hand: 92 px high, its foot on 0,0; `ring`: its screen flashes */
  phone?: (ring: boolean, frame: number, uid: string) => React.ReactNode;
  /** night falls in the middle of a shot: the dark and its moon in the style's own hand (else a blue wash with lamps) */
  nightfall?: (frame: number, uid: string) => React.ReactNode;
  /** its cuts are hard: no flash of white when the hook ends */
  hardCut?: boolean;
  /** something round every picture (the hem of a quilt), 1080 x 1920, drawn over the stage and under the words; `more`: for a border that acts along */
  frame?: (dark: boolean, more?: { frame: number; scene: number; own: unknown; faces: FaceBox[] }) => React.ReactNode;

  // ── what a style may add for the directors. All optional ──
  /** what of the world this style draws in its own hand; the rest comes from styles/matter.tsx, plain */
  draws?: { medium?: MediumKind[]; surface?: WorldSurface["kind"][]; force?: Force["kind"][] };
  /** water, waves, fire, dust in the style's own hand, one layer at a time; null: nothing here. `to` puts a room point on the picture */
  matter?: (p: MatterProps) => React.ReactNode | null;
  /** the lamps of the place are out, in the style's own hand; absent: the shared Blackout (stage/blackout.tsx) */
  dipped?: React.FC<{ k: number; glows: { x: number; y: number; r: number; color: string; beam?: 1 | -1 }[]; frame: number; uid: string }>;
  /** the water or the dark that is behind everything where there is no sky, in the style's own hand; null: the shared one (styles/matter.tsx surround) */
  deep?: (kind: string, uid: string) => React.ReactNode | null;
  /** how his people act (manner/<id>.ts) */
  manner?: Manner;
  /** which solver the camera uses; check:direction tests that it equals the profile's */
  projection?: Projection;
  /** reads shot.own[id]; lenient; null = draw without it. Never throws */
  readOwn?: (raw: unknown) => unknown | null;
  /** the ONE layer that always moves at full rate on a weak phone, because his direction lives in it */
  fullRate?: "lamp" | "drum" | "cloth" | "panels" | "pen" | "camera";
  /** how a figure is turned and seen, when not simply through the camera (kantha: head 90, trunk 20, legs 80) */
  turn?: (yaw: number, what: { act?: string; ride: boolean }) => { head: number; trunk: number; legs: number };
  /** the colours of what stands dark and close before the lens: leaves, a door post, heads (lens2d nearOf) */
  near?: (dark: boolean) => { ink: string; rim: string };
  /** draws a join declared in transitions/styles/<id>.ts: k 0..1 of its half, `held` the other picture, standing still */
  join?: (p: { id: JoinId; half: "out" | "in"; k: number; held?: React.ReactNode; dir: 1 | -1; uid: string }) => React.ReactNode | null;
};
export type MatterProps = { /** only what hangs in it (light, bubbles, drops, wind of a fall): the water itself is modelled */ thin?: boolean; now: WorldNow; layer: "back" | "mid" | "front"; to: (p: P3) => Seen; pal: string[]; q: Quality; uid: string };

/** one frame's own page: where the faces are on it (the bubble and the marks go by them), and how it is drawn; `one` draws an actor seen at `zoom` */
export type StylePage = { at: (sf: ShotFrame, durationInFrames: number, fps: number,  more?: { cam: Solved; own: unknown; q: Quality; /** who is where in another frame of this shot, picture px */ look?: (frame: number) => ShotFrame }) => { faces: FaceBox[]; /** the top of the head the caption stands over; null: where it stands without a page */ crown?: number | null; /** a whole picture of its own (panels, sewn fields, a drawn map): each actor at its own origin and size, more than once if the page shows them so */ actors?: { who: string; x: number; y: number; k: number; frame?: number }[]; /** its panels are the stage's own pictures: people act in them with their whole body */ pics?: boolean; draw: (one: (a: ActorNow, zoom: number) => React.ReactNode, uid: string, /** the plain picture of a frame of this shot, 1080 x 1920 with its corner at (0, 0), as SVG: for a page of several pictures. `key`: another one for each on the page; `small`: it stands still and small, so fewer people of a crowd are drawn */ pic?: (frame: number, key: string, small?: boolean) => React.ReactNode) => React.ReactNode; /** the same page as sheets laid on each other, each its own <svg>: `under` from the lowest up, then `over`. A sheet that stands still costs the phone nothing but its paint */ sheets?: (one: (a: ActorNow, zoom: number) => React.ReactNode, uid: string, pic: (frame: number, key: string, small?: boolean) => React.ReactNode) => { under: { key: string; node: React.ReactNode; /** the same sheet in parts, for a picture that only slides over the page: the picture where it was drawn, where it lies now, what of the page it may cover, and what is drawn on its edge. So the picture itself stays the same and is read once */ slid?: { pic: React.ReactNode; tx: number; ty: number; s: number; clip: readonly (readonly [number, number])[]; edge: React.ReactNode } }[]; over: React.ReactNode } } | null };

const DOWN = ["fill", "stroke", "strokeWidth", "strokeLinecap", "strokeLinejoin"] as const;
/** a drawing with every group's colours handed down to its shapes, so a pen that reads each shape's own fill sees them */
export function handDown(node: React.ReactNode, from: Record<string, unknown> = {}): React.ReactNode {
  if (Array.isArray(node)) return node.map((n, i) => { const q = handDown(n, from); return React.isValidElement(q) && q.key === null ? React.cloneElement(q, { key: i }) : q; });
  if (!React.isValidElement(node)) return node;
  const el = node as React.ReactElement<Record<string, unknown> & { children?: React.ReactNode }>;
  if (typeof el.type === "function") return handDown((el.type as (p: unknown) => React.ReactNode)(el.props), from);
  if (el.type === "g") { const { children, ...own } = el.props, next = { ...from }; for (const k of DOWN) if (own[k] !== undefined) { next[k] = own[k]; delete own[k]; } return React.createElement("g", { ...own, key: el.key ?? undefined }, handDown(children, next)); }
  if (typeof el.type !== "string" || el.type === "defs" || el.type === "clipPath") return el;
  const add: Record<string, unknown> = {}; for (const k of DOWN) if (el.props[k] === undefined && from[k] !== undefined) add[k] = from[k];
  return Object.keys(add).length ? React.cloneElement(el, add) : el;
}
