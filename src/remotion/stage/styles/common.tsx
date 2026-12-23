import React from "react";
import type { Medium } from "../../stage2d/thing";
import type { Scene, SceneTimeline } from "../../schema";
import type { SetPlan } from "../catalog";
import type { Paint } from "../restyle";
import type { ActorDraw, Mood } from "../rig";
import type { ShotFrame } from "../shotframe";
import type { MarksProps } from "../comic";
import type { ActorNow } from "../play";
import type { FaceBox } from "../screenfit";
import type { Pose } from "../../crowd/cards";
import type { BodyType, Outfit } from "../../crowd/pools";
import type { PlaceLight } from "../../place/light";
import type { Ctx } from "../../place/parts/kit";
import type { PartUse, PlacePlan } from "../../place/types";

/**
 * An art style: everything about how a staged story LOOKS. The stage engine decides where things are and what
 * happens; the art style draws the people, the world they stand in, each piece of the set, the night, and the
 * words. Two art styles share no drawing code for any of those.
 */
export type ShellProps = { plan: SetPlan; frame: number; uid: string; dark: boolean; night: boolean };
export type BubbleProps = { text: string; tailX: number; tailDown: boolean; width: number; pop: number; /** the speaker's face from the box: across from its left edge, and how far below (or above) it, px */ tip?: { x: number; y: number } };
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
export type WordsLook = { color: string; /** the word being said */ said: string; stroke: string; /** the outline's width, share of the letter size */ line?: number; shadow?: string; /** a colour swiped behind the word being said */ mark?: string; /** the words stand in a caption box: its paper and its edge */ box?: { paper: string; edge: string } };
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
  /** a steady hand-drawn wobble on the whole drawing (never changes between frames) */
  wobble?: number;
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
  Card?: React.FC<{ body: BodyType; outfit: Outfit; pose: Pose; frame: number; back: boolean; ghost: boolean }>;
  /** rain, snow, wind and the rest in the style's own hand, over the picture (1080 x 1920); undefined for a kind: as designed */
  weather?: (kind: string, frame: number, seed: number, k: number) => React.ReactNode | undefined;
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
  /** something round every picture (the hem of a quilt), 1080 x 1920, drawn over the stage and under the words */
  frame?: (dark: boolean) => React.ReactNode;
};

/** one frame's own page: where the faces are on it (the bubble and the marks go by them), and how it is drawn; `one` draws an actor seen at `zoom` */
export type StylePage = { at: (sf: ShotFrame, durationInFrames: number, fps: number) => { faces: FaceBox[]; /** the top of the head the caption stands over */ crown?: number; draw: (one: (a: ActorNow, zoom: number) => React.ReactNode, uid: string) => React.ReactNode } | null };

/** how far each brow is raised at its [inner, outer] end */
export const BROW: Record<Mood, [number, number]> = { neutral: [0, 0], happy: [3, 2], sleepy: [-4, -2], shock: [16, 12], nervous: [14, 2], stern: [-9, 3], deadpan: [-3, -3], sad: [10, -4], angry: [-13, 5] };
/** how far the eyelid comes down, 0..1 */
export const LID: Record<Mood, number> = { neutral: 0, happy: 0, sleepy: 0.55, shock: 0, nervous: 0, stern: 0.22, deadpan: 0.45, sad: 0.15, angry: 0.22 };

/** A mouth for a mood, centred on (x, y) and `w` half-wide: a path, and whether it is an open (filled) mouth. */
export function mouth(mood: Mood, talk: number, x: number, y: number, w: number): { d: string; open: boolean } {
  if (talk > 0.08) return { d: `M${x - w} ${y} Q${x} ${y - w * 0.3} ${x + w} ${y} Q${x} ${y + w * (0.5 + talk * 1.5)} ${x - w} ${y} Z`, open: true };
  switch (mood) {
    case "happy": return { d: `M${x - w * 1.2} ${y - w * 0.25} Q${x} ${y + w * 1.2} ${x + w * 1.2} ${y - w * 0.35} Q${x} ${y + w * 0.15} ${x - w * 1.2} ${y - w * 0.25} Z`, open: true };
    case "shock": return { d: `M${x} ${y - w * 0.5} a${w * 0.62} ${w * 0.95} 0 1 0 0.01 0 Z`, open: true };
    case "nervous": return { d: `M${x - w * 1.3} ${y + 2} Q${x - w * 0.65} ${y - w * 0.5} ${x} ${y + 2} Q${x + w * 0.65} ${y + w * 0.6} ${x + w * 1.3} ${y}`, open: false };
    case "stern": case "angry": return { d: `M${x - w} ${y + w * 0.35} Q${x} ${y - w * 0.3} ${x + w} ${y + w * 0.35}`, open: false };
    case "sad": return { d: `M${x - w * 0.9} ${y + w * 0.5} Q${x} ${y - w * 0.2} ${x + w * 0.9} ${y + w * 0.5}`, open: false };
    case "deadpan": return { d: `M${x - w} ${y + 2} H${x + w}`, open: false };
    case "sleepy": return { d: `M${x} ${y - w * 0.2} a${w * 0.35} ${w * 0.3} 0 1 0 0.01 0 Z`, open: true };
    default: return { d: `M${x - w} ${y} Q${x} ${y + w * 0.6} ${x + w} ${y}`, open: false };
  }
}

export type P = { x: number; y: number };
export const rad = (d: number) => (d * Math.PI) / 180;
export const rotP = (p: P, d: number): P => ({ x: p.x * Math.cos(rad(d)) - p.y * Math.sin(rad(d)), y: p.x * Math.sin(rad(d)) + p.y * Math.cos(rad(d)) });
export const line = (...p: P[]) => p.map((q, i) => `${i ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(" ");
/** a limb as one soft curve through its joint */
export const curve = (a: P, b: P, c: P) => `M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${b.x.toFixed(1)} ${b.y.toFixed(1)} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`;
export const isDress = (c: ActorDraw["char"]) => ["saree", "sari", "kameez", "burqa"].includes(String(c.top)) || String(c.bottom) === "skirt";
export const wears = (c: ActorDraw["char"], what: string) => (c.extras ?? []).includes(what as never);

/**
 * What age does to a face (contract v2 `age`, alive.ts ageLook): grey strands over the hair and, older still, lines
 * at the eye corner and across the forehead. Each art style places it on its own head (eye corner `ex, ey`,
 * forehead `fx0..fx1` at `fy`, top of the head `top`) and draws it in its own ink. grey 0 draws nothing.
 */
export const AgeMarks: React.FC<{ grey: number; ink: string; hair: string; ex: number; ey: number; fx0: number; fx1: number; fy: number; top: number; w?: number }> = ({ grey, ink, hair, ex, ey, fx0, fx1, fy, top, w = 4 }) => {
  if (!(grey > 0.02)) return null;
  const strands = Math.min(1, grey * 1.3), lines = Math.max(0, Math.min(1, (grey - 0.3) * 2));
  const mid = (fx0 + fx1) / 2, span = fx1 - fx0;
  return (
    <g fill="none" strokeLinecap="round">
      <g stroke={hair} strokeWidth={w * 1.5} opacity={strands}>
        <path d={`M${fx0 - span * 0.1} ${top + 18} Q${mid - span * 0.25} ${top - 4} ${mid} ${top + 8}`} />
        <path d={`M${mid - span * 0.15} ${top + 4} Q${mid + span * 0.15} ${top - 8} ${fx1 + span * 0.05} ${top + 14}`} />
        <path d={`M${fx0 + span * 0.15} ${top + 30} Q${mid} ${top + 16} ${fx1 - span * 0.1} ${top + 30}`} />
      </g>
      {lines > 0 ? <g stroke={ink} strokeWidth={w * 0.75} opacity={lines}>
        <path d={`M${ex} ${ey - 4} l${w * 2.6} ${-w * 1.4} M${ex + 1} ${ey + 3} l${w * 2.8} ${w * 0.2} M${ex} ${ey + 9} l${w * 2.4} ${w * 1.5}`} />
        <path d={`M${fx0 + span * 0.12} ${fy} Q${mid} ${fy - 6} ${fx1 - span * 0.12} ${fy}`} />
        <path d={`M${fx0 + span * 0.22} ${fy + 9} Q${mid} ${fy + 4} ${fx1 - span * 0.22} ${fy + 9}`} />
      </g> : null}
    </g>
  );
};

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
