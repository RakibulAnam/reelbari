import React from "react";
import type { Medium } from "../../stage2d/thing";
import type { SetPlan } from "../catalog";
import type { Paint } from "../restyle";
import type { ActorDraw, Mood } from "../rig";

/**
 * An art style: everything about how a staged story LOOKS. The stage engine decides where things are and what
 * happens; the art style draws the people, the world they stand in, each piece of the set, the night, and the
 * words. Two art styles share no drawing code for any of those.
 */
export type ShellProps = { plan: SetPlan; frame: number; uid: string; dark: boolean; night: boolean };
export type BubbleProps = { text: string; tailX: number; tailDown: boolean; width: number; pop: number };
export type ArtStyle = {
  Actor: React.FC<{ d: ActorDraw }>;
  /** head radius on screen relative to the rig's, for placing speech */
  head: number;
  /** the style draws a pointing hand itself (a glove), so the stage adds no raised finger of its own */
  ownFinger?: boolean;
  Shell: React.FC<ShellProps>;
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
  thing: Medium;
  Bubble: React.FC<BubbleProps>;
  caption: { color: string; stroke: string };
};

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
