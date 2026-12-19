import React from "react";
import type { FpStyle } from "./types";

/**
 * The PEN of each 2D art style, for everything the first-person layer draws (props, cloth, arms, cards).
 *
 * Why a pen and not three drawings: a prop is drawn ONCE as shapes (paths with a colour), and the pen decides how a
 * shape is inked. So the flat cartoon gets dark outlines round flat colour, the notebook doodle gets blue ballpoint
 * on paper with a highlighter swipe a little off the line, and the stickman gets black line on a pale page where
 * only dark things are filled. That keeps every style's look (the user rejected styles that are one drawing
 * recoloured) without three copies of every prop.
 */

export type Pen = {
  style: FpStyle;
  /** outline colour and width (px) */
  ink: string; ow: number;
  /** the page the style draws on (doodle, stick) */
  paper: string;
  /** the table or floor behind the props */
  ground: string; wall: string;
  /** a prefix for every svg id this drawing makes, so many layers on one page (a contact sheet) never share one */
  uid: string;
};

export const PENS: Record<FpStyle, Pen> = {
  flat: { uid: "fp", style: "flat", ink: "#1d1b2e", ow: 6, paper: "#fff8ec", ground: "#b97b4b", wall: "#e9d8b8" },
  doodle: { uid: "fp", style: "doodle", ink: "#1f3aa0", ow: 4.5, paper: "#fbf6e6", ground: "#fbf6e6", wall: "#fbf6e6" },
  stick: { uid: "fp", style: "stick", ink: "#15161c", ow: 6, paper: "#f3f2ee", ground: "#f3f2ee", wall: "#f3f2ee" },
};

/** Any style name (stage ids too: flatCartoon, notebookDoodle, stickman, toonWorld) to an FP pen style. */
export function readFpStyle(raw: unknown): FpStyle {
  const w = typeof raw === "string" ? raw.toLowerCase() : "";
  if (w === "notebookdoodle" || w === "doodle") return "doodle";
  if (w === "stickman" || w === "stick") return "stick";
  // flatCartoon, and Toon World until FP 3D lands (its people are flat cut-outs, so the flat hand belongs there)
  return "flat";
}
export const penOf = (style: unknown, uid = "fp"): Pen => ({ ...PENS[readFpStyle(style)], uid });

// ── colour helpers (lenient: a bad colour is a mid grey, never a throw) ──
export function rgbOf(c: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(typeof c === "string" ? c.trim() : "");
  const n = m ? parseInt(m[1], 16) : 0x888888;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
export function mixC(a: string, b: string, t: number): string {
  const A = rgbOf(a), B = rgbOf(b), k = Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0;
  return hex(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k);
}
export const lumC = (c: string) => { const [r, g, b] = rgbOf(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
export const shadeC = (c: string, k = 0.22) => mixC(c, "#000000", k);

/** The colour a shape is filled with in a pen. */
export function fillOf(pen: Pen, c: string): string {
  if (pen.style === "doodle") return pen.paper;
  // the stickman fills only what is dark; a light thing is the page with a breath of its colour
  if (pen.style === "stick") return lumC(c) < 0.3 ? pen.ink : mixC(pen.paper, c, 0.3);
  return c;
}
/** the highlighter the doodle colours a shape with */
const marker = (c: string) => mixC(c, "#ffffff", lumC(c) > 0.75 ? 0 : 0.25);

/**
 * One closed shape in the pen: `c` its colour. `w` overrides the outline width, `noLine` drops the outline (a
 * shadow, a liquid surface), `shade` adds the flat style's darker lower half (a cheap form shadow).
 */
export const Ink: React.FC<{ pen: Pen; d: string; c: string; w?: number; noLine?: boolean; opacity?: number; shade?: boolean }> = ({ pen, d, c, w, noLine, opacity, shade }) => {
  const ow = w ?? pen.ow;
  if (pen.style === "doodle") {
    return (
      <g opacity={opacity}>
        <path d={d} fill={pen.paper} />
        <path d={d} fill={marker(c)} opacity={0.62} transform="translate(5 4)" style={{ mixBlendMode: "multiply" }} />
        {noLine ? null : <path d={d} fill="none" stroke={pen.ink} strokeWidth={ow} strokeLinejoin="round" strokeLinecap="round" />}
      </g>
    );
  }
  return (
    <g opacity={opacity}>
      <path d={d} fill={fillOf(pen, c)} stroke={noLine ? "none" : pen.ink} strokeWidth={ow} strokeLinejoin="round" strokeLinecap="round" />
      {shade && pen.style === "flat" ? <path d={d} fill="#000000" opacity={0.1} clipPath={`url(#${pen.uid}-lowerhalf)`} /> : null}
    </g>
  );
};

/** An open line in the pen (a crease, a stripe, steam). `c` is used by the flat pen; the others draw in their ink. */
export const Line: React.FC<{ pen: Pen; d: string; c?: string; w?: number; opacity?: number; dash?: string }> = ({ pen, d, c, w, opacity, dash }) => (
  <path d={d} fill="none" stroke={pen.style === "flat" && c ? c : pen.ink} strokeWidth={w ?? pen.ow * 0.8} strokeLinecap="round" strokeLinejoin="round" opacity={opacity} strokeDasharray={dash} />
);

/** A colour that must read as itself in every pen (tea, water, flame): the stickman and doodle keep a soft tint. */
export function tintOf(pen: Pen, c: string, k = 1): string {
  if (pen.style === "flat") return c;
  return mixC(pen.paper, c, pen.style === "doodle" ? 0.7 * k : 0.45 * k);
}

/** The defs every FP drawing may use: the doodle's hand wobble and a smear blur for cover beats. */
export const PenDefs: React.FC<{ pen: Pen }> = ({ pen }) => (
  <defs>
    <filter id={`${pen.uid}-wobble`} x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves={2} seed={7} result="n" />
      <feDisplacementMap in="SourceGraphic" in2="n" scale={pen.style === "doodle" ? 7 : 0} xChannelSelector="R" yChannelSelector="G" />
    </filter>
    <filter id={`${pen.uid}-smear`} x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="14 3" />
    </filter>
    <clipPath id={`${pen.uid}-lowerhalf`} clipPathUnits="objectBoundingBox">
      <rect x={0} y={0.55} width={1} height={0.45} />
    </clipPath>
  </defs>
);
