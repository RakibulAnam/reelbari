import React from "react";
import { FONT_STACK } from "../fonts";

/**
 * Comic marks by somebody's head: a sweat drop, an anger vein, a question mark, hearts, Zs, a note, a sparkle,
 * a light bulb. They pop in just before the word that needs them. Drawn in screen space, so they stay sharp at
 * any camera distance.
 *
 * With no `pen` they are the classic marks, the same in every art style the way a caption is (what every reel
 * before contract v2 drew). With a `pen` (comicPen below) each mark is drawn in the art style's own hand: solid
 * paint with an ink outline (Flat Cartoon), single lines in the person's ink, chalk at night (Stickman), or blue
 * ballpoint on paper with a swipe of highlighter laid a little off (Notebook Doodle). The comic layer (comic.tsx)
 * draws the same symbols when the contact bus fires them.
 */
const INK = "#1d1b2e";
const pop = (t: number) => { const c = 1.9, x = Math.max(0, Math.min(1, t)); return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

// ───────────── the art style's hand for comic marks ─────────────
export type ComicPen = {
  key: "flat" | "stick" | "doodle";
  /** the outline colour */
  ink: string;
  /** what a shape meant to be `color` is filled with in this hand */
  fill: (color: string) => string;
  /** the outline width for a shape designed with width `w` */
  w: (w: number) => number;
  /** lay a highlighter copy of the colour a little off the outline (notebook doodle) */
  hi: boolean;
  /** the paper colour (for shapes that are cut out of a stroke) */
  paper: string;
  font: number;
  /** pressed out of clay (the 3D looks): no outline, a darker edge below and a lit one above */
  soft?: boolean;
};
const DOODLE_PEN = "#1f3aa0", DOODLE_PAPER = "#fbf6e6";
/** the nearest highlighter to a colour (doodle): pink, orange, yellow, green, blue or violet */
const marker = (c: string): string => {
  const n = /^#[0-9a-f]{6}$/i.test(c) ? parseInt(c.slice(1), 16) : 0xffe14d;
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx - mn < 0.12) return "#dfe2ec";
  const h = mx === r ? ((g - b) / (mx - mn) + 6) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4;
  const deg = h * 60;
  return deg < 25 || deg >= 335 ? "#ff8fa3" : deg < 45 ? "#ffb86b" : deg < 70 ? "#ffe45c" : deg < 170 ? "#9fe6a0" : deg < 260 ? "#8fc8ff" : "#c9a6ff";
};
/** the comic hand of each 2D art style; `dark` is a stickman night (chalk on a black page) */
export function comicPen(key: "flat" | "stick" | "doodle", dark = false, soft = false): ComicPen {
  if (soft) return { key: "flat", ink: "#5a2c1a", fill: (c) => (c === "#ffffff" ? "#fff3dc" : c), w: (w) => w, hi: false, paper: "#fff3dc", font: 700, soft };
  if (key === "stick") { const ink = dark ? "#eceef6" : "#15161c", paper = dark ? "#14151c" : "#f3f2ee"; return { key, ink, fill: () => paper, w: (w) => Math.max(3, w * 0.8), hi: false, paper, font: 700 }; }
  if (key === "doodle") return { key, ink: DOODLE_PEN, fill: () => DOODLE_PAPER, w: (w) => Math.max(3, w * 0.75), hi: true, paper: DOODLE_PAPER, font: 600 };
  return { key: "flat", ink: INK, fill: (c) => c, w: (w) => w, hi: false, paper: "#ffffff", font: 700 };
}

/** one closed shape in the pen's hand: fill, outline, and the doodle's off-register highlighter */
export const Shape: React.FC<{ d: string; color: string; pen: ComicPen; w?: number; transform?: string; opacity?: number }> = ({ d, color, pen, w = 6, transform, opacity }) => pen.soft ? (
  <g transform={transform} opacity={opacity} strokeLinejoin="round">
    <path d={d} transform="translate(0 7)" fill={pen.fill(color)} stroke={pen.fill(color)} strokeWidth={pen.w(w)} style={{ filter: "brightness(.62)" }} />
    <path d={d} fill={pen.fill(color)} stroke={pen.fill(color)} strokeWidth={pen.w(w)} />
    <path d={d} fill="none" stroke="#ffffff" strokeWidth={pen.w(w) * 0.8} opacity={0.38} transform="translate(-2 -3) scale(.84)" />
  </g>
) : (
  <g transform={transform} opacity={opacity}>
    <path d={d} fill={pen.fill(color)} stroke={pen.ink} strokeWidth={pen.w(w)} strokeLinejoin="round" strokeLinecap="round" />
    {pen.hi ? <path d={d} fill={marker(color)} opacity={0.75} transform="translate(6 4)" style={{ mixBlendMode: "multiply" }} /> : null}
  </g>
);
/** an open line in the pen's hand (a vein, a speed line): flat draws it in colour over a wider ink line */
export const Stroke: React.FC<{ d: string; color: string; pen: ComicPen; w?: number; opacity?: number }> = ({ d, color, pen, w = 10, opacity }) => (
  pen.soft ? <g opacity={opacity} fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={d} stroke={color} strokeWidth={w + 5} transform="translate(0 5)" style={{ filter: "brightness(.6)" }} /><path d={d} stroke={color} strokeWidth={w + 5} /></g>
  : pen.key === "flat"
    ? <g opacity={opacity} fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={d} stroke={pen.ink} strokeWidth={w + 8} /><path d={d} stroke={color} strokeWidth={w} /></g>
    : <g opacity={opacity} fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={d} stroke={pen.ink} strokeWidth={pen.w(w * 0.7)} />{pen.hi ? <path d={d} stroke={marker(color)} strokeWidth={w * 1.2} opacity={0.6} transform="translate(5 3)" style={{ mixBlendMode: "multiply" }} /> : null}</g>
);
/** a word or sign in the pen's hand */
export const Word: React.FC<{ text: string; color: string; pen: ComicPen; size?: number; x?: number; y?: number; stroke?: number }> = ({ text, color, pen, size = 64, x = 0, y = 18, stroke = 9 }) => (
  <g>
    {pen.hi ? <text x={x + 5} y={y + 4} textAnchor="middle" fontFamily={FONT_STACK} fontWeight={pen.font} fontSize={size} fill={marker(color)} opacity={0.8} style={{ mixBlendMode: "multiply" }}>{text}</text> : null}
    <text x={x} y={y} textAnchor="middle" fontFamily={FONT_STACK} fontWeight={pen.font} fontSize={size} fill={pen.key === "flat" ? color : pen.paper} stroke={pen.ink} strokeWidth={pen.key === "flat" ? stroke : Math.max(3, stroke * 0.45)} paintOrder="stroke fill" strokeLinejoin="round">{text}</text>
  </g>
);

const HEART = "M0 30 C-50 -6 -22 -44 0 -16 C22 -44 50 -6 0 30 Z";
const DROP = "M0 -34 Q-26 6 -16 24 Q0 40 16 24 Q26 6 0 -34 Z";
const VEIN = "M-26 -8 Q-8 -8 -8 -26 M26 -8 Q8 -8 8 -26 M-26 8 Q-8 8 -8 26 M26 8 Q8 8 8 26";
const BULB = "M0 -32 Q30 -30 26 0 Q22 12 12 18 V28 H-12 V18 Q-22 12 -26 0 Q-30 -30 0 -32 Z";
const SPARK = "M0 -40 L9 -9 L40 0 L9 9 L0 40 L-9 9 L-40 0 L-9 -9 Z";

/**
 * One symbol in a pen's hand, centred on 0,0 in a box about 120 across, `age` frames after it appeared. Unknown
 * kinds draw nothing. Kinds: sweat, anger, question, surprise, love | hearts, sleep | zzz, music, sparkle, idea, steam.
 */
export function symbolArt(kind: string, pen: ComicPen, age: number): React.ReactNode {
  switch (kind) {
    case "sweat": return <Shape d={DROP} color="#8fd3ff" pen={pen} transform={`translate(0 ${(age % 24) * 0.9})`} />;
    case "anger": return <Stroke d={VEIN} color="#e5383b" pen={pen} w={11} />;
    case "question": return <Word text="?" color="#ffe14d" pen={pen} />;
    case "surprise": return <Word text="!" color="#ff6b4a" pen={pen} />;
    case "love": case "hearts": {
      // three hearts float up and sway, each starting a little after the last
      return <g>{[0, 1, 2].map((i) => { const a = Math.max(0, age - i * 6), up = (a * 1.6) % 70, s = i === 0 ? 1 : 0.62; return a > 0 || i === 0 ? <Shape key={i} d={HEART} color="#ff5e7e" pen={pen} transform={`translate(${(i - 1) * 34 + Math.sin(a / 5 + i) * 8} ${-up + i * 10}) scale(${s})`} opacity={Math.max(0, 1 - up / 80)} /> : null; })}</g>;
    }
    case "sleep": case "zzz": {
      // a Z, then a smaller one up and to the side, then a smaller one again: they drift up and fade
      return <g>{[0, 1, 2].map((i) => { const a = (age + i * 10) % 36, s = 1 - i * 0.25; return <g key={i} transform={`translate(${i * 26 - 20 + a * 0.4} ${-a * 1.4 + 10 - i * 22}) scale(${s})`} opacity={Math.min(1, (36 - a) / 10)}><Word text="Z" color="#bcd0ff" pen={pen} size={56} /></g>; })}</g>;
    }
    case "music": return <Word text="♪" color="#7fe0a8" pen={pen} />;
    case "sparkle": return <Shape d={SPARK} color="#ffe14d" pen={pen} transform={`rotate(${age * 3})`} />;
    case "idea": return <g><Shape d={BULB} color="#ffe14d" pen={pen} /><path d="M-10 36 H10" stroke={pen.ink} strokeWidth={pen.w(6)} strokeLinecap="round" />{[-60, -30, 0, 30, 60].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 -46 V-58" stroke={pen.key === "flat" ? "#ffe14d" : pen.ink} strokeWidth={pen.w(7)} strokeLinecap="round" />)}</g>;
    case "steam": {
      // two puffs rising from the ears: a slow burn
      return <g>{[-1, 1].map((s) => [0, 1].map((i) => { const a = (age + i * 9) % 18; return <Shape key={`${s}${i}`} d="M0 0 a14 12 0 1 1 0.1 0 Z" color="#ffffff" pen={pen} w={5} transform={`translate(${s * (30 + a * 1.2)} ${10 - a * 2.2}) scale(${0.7 + a / 30})`} opacity={Math.min(1, (18 - a) / 6)} />; }))}</g>;
    }
    default: return null;
  }
}

export const EmoteMark: React.FC<{ kind: string; x: number; y: number; size: number; age: number; pen?: ComicPen }> = ({ kind, x, y, size, age, pen }) => {
  const s = pop(age / 6) * size, bob = Math.sin(age / 5) * size * 0.06, out = Math.max(0, Math.min(1, (48 - age) / 6));
  // in an art style's own hand (contract v2 reels); without a pen, the classic marks below, exactly as before
  if (pen) {
    const art = symbolArt(kind, pen, age);
    if (!art) return null;
    return (
      <svg width={160} height={160} viewBox="-80 -80 160 160" style={{ position: "absolute", left: x - 80, top: y - 80 + bob, opacity: out, transform: `scale(${s})`, overflow: "visible" }}>
        {art}
      </svg>
    );
  }
  const text = (ch: string, color: string) => <text x={0} y={18} textAnchor="middle" fontFamily={FONT_STACK} fontWeight={700} fontSize={64} fill={color} stroke={INK} strokeWidth={9} paintOrder="stroke fill" strokeLinejoin="round">{ch}</text>;
  const art: Record<string, React.ReactNode> = {
    sweat: <path d={DROP} fill="#8fd3ff" stroke={INK} strokeWidth={6} strokeLinejoin="round" transform={`translate(0 ${(age % 24) * 0.9})`} />,
    anger: <g stroke="#e5383b" strokeWidth={11} strokeLinecap="round" fill="none"><path d={VEIN} stroke={INK} strokeWidth={19} /><path d={VEIN} /></g>,
    question: text("?", "#ffe14d"),
    surprise: text("!", "#ff6b4a"),
    idea: <g><path d={BULB} fill="#ffe14d" stroke={INK} strokeWidth={6} strokeLinejoin="round" /><path d="M-10 36 H10" stroke={INK} strokeWidth={6} strokeLinecap="round" />{[-60, -30, 0, 30, 60].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 -46 V-58" stroke="#ffe14d" strokeWidth={7} strokeLinecap="round" />)}</g>,
    love: <path d={HEART} fill="#ff5e7e" stroke={INK} strokeWidth={6} strokeLinejoin="round" />,
    sleep: text("Zz", "#bcd0ff"),
    music: text("♪", "#7fe0a8"),
    sparkle: <path d={SPARK} fill="#ffe14d" stroke={INK} strokeWidth={6} strokeLinejoin="round" transform={`rotate(${age * 3})`} />,
  };
  if (!art[kind]) return null;
  return (
    <svg width={160} height={160} viewBox="-80 -80 160 160" style={{ position: "absolute", left: x - 80, top: y - 80 + bob, opacity: out, transform: `scale(${s})`, overflow: "visible" }}>
      {art[kind]}
    </svg>
  );
};
