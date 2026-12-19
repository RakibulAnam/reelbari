import React from "react";
import type { HandStyle } from "../hands/shapes";

/**
 * The small things roles hold, drawn simply enough for any 2D art style (the prop library of Phase 4 replaces
 * them piece by piece; the grip contract stays). Each prop is drawn in its own frame: the place a hand holds it at
 * the origin, its working end towards -y, as grips.ts expects. A prop is a list of marks (a filled shape or a line)
 * and each art style draws the marks its own way: flat fills with an ink edge, the notebook's ballpoint and
 * highlighter, the stickman's single line.
 *
 * `state` drives a prop's own parameters: tilt (a kettle tipping to pour), open (a net flying wide, scissors),
 * pour (the stream is drawn by the caller between the spout `tip` and the glass).
 */
type Mark = { d: string; fill?: string; w?: number; color?: string };
export type PropArt = { marks: (state: Record<string, number>) => Mark[]; tip?: [number, number] };

const WOOD = "#9a6a35", METAL = "#c9ccd4", DARKM = "#3a3d48", BRASS = "#d4a63a", CLAY = "#b5552e";
const fan = (n: number, span: number, len: number, from = -90) => Array.from({ length: n }, (_, i) => {
  const a = ((from + (i / (n - 1) - 0.5) * span) * Math.PI) / 180;
  return `M0 0 L${(Math.cos(a) * len).toFixed(1)} ${(Math.sin(a) * len).toFixed(1)}`;
}).join(" ");

export const PROP_ART: Record<string, PropArt> = {
  kettle: { tip: [60, 14], marks: () => [
    { d: "M-22 16 Q-22 -8 0 -8 Q22 -8 22 16", w: 6, color: DARKM },
    { d: "M26 34 L58 12 L63 18 L32 48 Z", fill: METAL },
    { d: "M-30 18 Q-36 66 0 68 Q36 66 30 18 Q0 8 -30 18 Z", fill: METAL },
    { d: "M-12 14 Q0 4 12 14 Z", fill: DARKM },
  ] },
  tea_glass: { marks: () => [{ d: "M-12 -18 L12 -18 L9 18 L-9 18 Z", fill: "#f3e7cf" }, { d: "M-10 -6 L10 -6 L9 16 L-9 16 Z", fill: "#b9744a" }] },
  chalk: { tip: [0, -26], marks: () => [{ d: "M-3.5 -26 L3.5 -26 L3.5 6 L-3.5 6 Z", fill: "#fbfbf6" }] },
  pen: { tip: [0, -30], marks: () => [{ d: "M0 -30 L0 8", w: 5, color: "#2a4fb0" }] },
  cane: { marks: () => [{ d: "M0 -150 L0 22", w: 7, color: "#8a5a2b" }] },
  lathi: { marks: () => [{ d: "M0 -230 L0 34", w: 10, color: WOOD }, { d: "M0 -200 L0 -190 M0 -120 L0 -110", w: 11, color: "#6b4524" }] },
  baton: { marks: () => [{ d: "M0 -92 L0 16", w: 12, color: "#24252e" }] },
  register: { marks: () => [{ d: "M-42 -52 L42 -52 L42 6 L-42 6 Z", fill: "#7a3b2e" }, { d: "M-36 -46 L36 -46 L36 0 L-36 0 Z", fill: "#f4ead2" }] },
  file: { marks: () => [{ d: "M-40 -50 L40 -50 L40 6 L-40 6 Z", fill: "#e0c36a" }, { d: "M-30 -40 H20 M-30 -28 H10", w: 3, color: "#7a6a3a" }] },
  clipboard: { marks: () => [{ d: "M-34 -64 L34 -64 L34 18 L-34 18 Z", fill: "#a8743e" }, { d: "M-26 -54 L26 -54 L26 10 L-26 10 Z", fill: "#fbfbf6" }, { d: "M-12 -70 L12 -70 L12 -58 L-12 -58 Z", fill: METAL }] },
  whistle: { tip: [0, -18], marks: () => [{ d: "M-4 -18 L4 -18 L4 -6 L-4 -6 Z", fill: METAL }, { d: "M-9 -8 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 Z", fill: METAL }] },
  walkie: { marks: () => [{ d: "M-10 -52 L10 -52 L10 12 L-10 12 Z", fill: "#24252e" }, { d: "M5 -52 L5 -78", w: 4, color: "#24252e" }] },
  stethoscope: { marks: () => [{ d: "M-22 -8 Q-28 44 0 58 Q28 44 22 -8", w: 5, color: "#2b2d3a" }, { d: "M-9 64 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 Z", fill: METAL }] },
  chest_piece: { marks: () => [{ d: "M-10 -8 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0 Z", fill: METAL }, { d: "M0 2 Q-20 30 -10 60", w: 4, color: "#2b2d3a" }] },
  ektara: { marks: () => [
    { d: "M-14 40 L0 -92 M14 40 L0 -92", w: 5, color: "#d8b878" },
    { d: "M0 74 L0 -88", w: 1.6, color: "#4a4030" },
    { d: "M-24 48 Q-26 82 0 84 Q26 82 24 48 Q0 36 -24 48 Z", fill: "#c9a26a" },
    { d: "M-5 -100 L5 -100 L5 -90 L-5 -90 Z", fill: "#6b4524" },
  ] },
  staff: { marks: () => [{ d: "M0 -64 Q4 30 0 132", w: 9, color: "#7a5230" }, { d: "M-9 -66 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 Z", fill: "#6b4524" }] },
  tasbih: { marks: () => [
    { d: Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return `M${(Math.cos(a) * 16 - 3.5).toFixed(1)} ${(26 + Math.sin(a) * 18).toFixed(1)} a3.5 3.5 0 1 0 7 0 a3.5 3.5 0 1 0 -7 0 Z`; }).join(" "), fill: "#6b2f3a" },
    { d: "M0 44 L0 60", w: 3, color: "#c79a32" },
  ] },
  net: { marks: (s) => {
    const o = Math.max(0, Math.min(1, s.open ?? 0));
    if (o < 0.08) return [{ d: "M-26 0 Q0 70 26 0 Q0 18 -26 0 Z", fill: "#cfc6a8" }, { d: "M-18 10 L18 10 M-12 26 L12 26", w: 2, color: "#7a6f52" }];
    const span = 40 + o * 120, len = 60 + o * 150;
    const arcs = [0.45, 0.75, 1].map((k) => { const a0 = ((-90 - span / 2) * Math.PI) / 180, a1 = ((-90 + span / 2) * Math.PI) / 180, r = len * k; return `M${(Math.cos(a0) * r).toFixed(1)} ${(Math.sin(a0) * r).toFixed(1)} A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${(Math.cos(a1) * r).toFixed(1)} ${(Math.sin(a1) * r).toFixed(1)}`; }).join(" ");
    return [{ d: fan(9, span, len), w: 2.2, color: "#6f6650" }, { d: arcs, w: 2.2, color: "#6f6650" }];
  } },
  oar: { marks: () => [{ d: "M0 -70 L0 150", w: 8, color: WOOD }, { d: "M-14 150 Q0 230 14 150 Q0 140 -14 150 Z", fill: WOOD }] },
  pole: { marks: () => [{ d: "M0 -130 L0 170", w: 8, color: "#b7a05a" }, { d: "M-5 -60 L5 -60 M-5 40 L5 40", w: 9, color: "#8c7a3e" }] },
  sickle: { marks: () => [{ d: "M0 -4 L0 26", w: 8, color: WOOD }, { d: "M-3 -4 Q-8 -64 42 -74 Q12 -54 5 -4 Z", fill: "#b8bcc6" }] },
  plough: { marks: () => [{ d: "M-14 2 L14 2", w: 8, color: WOOD }, { d: "M0 2 L0 -150", w: 9, color: WOOD }, { d: "M-8 -146 L10 -176 L8 -140 Z", fill: "#8a8d96" }] },
  basket: { marks: () => [
    { d: "M-44 -60 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0 Z M-12 -64 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0 Z M18 -58 a13 13 0 1 0 26 0 a13 13 0 1 0 -26 0 Z", fill: "#e0662f" },
    { d: "M-60 0 L-72 -46 L72 -46 L60 0 Z", fill: "#c79a52" },
    { d: "M-66 -30 L66 -30 M-62 -14 L62 -14", w: 2.5, color: "#8a6a32" },
  ] },
  trunk: { marks: () => [{ d: "M-72 -62 L72 -62 L72 0 L-72 0 Z", fill: "#4f6a8a" }, { d: "M-40 -62 L-40 0 M40 -62 L40 0", w: 6, color: "#c9ccd4" }] },
  gamchha: { marks: () => [{ d: "M-10 -6 L20 -4 L26 72 L4 76 Z", fill: "#c8323a" }, { d: "M-6 14 L22 14 M-4 34 L24 34 M-2 54 L25 54 M6 -4 L12 74", w: 2.5, color: "#f4f2ec" }] },
  umbrella: { marks: () => [
    { d: "M0 22 L0 -168", w: 5, color: "#2b2d3a" }, { d: "M0 22 Q0 42 -14 38", w: 5, color: "#2b2d3a" },
    { d: "M-110 -150 Q0 -262 110 -150 Q82 -166 55 -150 Q27 -166 0 -150 Q-27 -166 -55 -150 Q-82 -166 -110 -150 Z", fill: "#26262e" },
  ] },
  broom: { marks: () => [{ d: "M0 30 L0 -60", w: 7, color: "#a87a3a" }, { d: "M-6 -58 L-30 -142 L30 -142 L6 -58 Z", fill: "#d8b45a" }, { d: "M-14 -140 L-3 -62 M0 -142 L0 -62 M14 -140 L3 -62", w: 1.8, color: "#9a7a2a" }] },
  kolshi: { marks: () => [{ d: "M-46 0 a46 44 0 1 0 92 0 a46 44 0 1 0 -92 0 Z", fill: CLAY }, { d: "M-16 -42 L16 -42 L20 -58 L-20 -58 Z", fill: CLAY }, { d: "M-34 6 Q0 18 34 6", w: 3, color: "#f2c94c" }] },
  tray: { marks: () => [
    { d: "M-34 -26 L-22 -26 L-24 -6 L-32 -6 Z M10 -26 L22 -26 L20 -6 L12 -6 Z", fill: "#f3e7cf" },
    { d: "M-52 -6 L52 -6 L48 2 L-48 2 Z", fill: METAL },
  ] },
  gavel: { marks: () => [{ d: "M0 22 L0 -40", w: 6, color: WOOD }, { d: "M-24 -58 L24 -58 L24 -36 L-24 -36 Z", fill: "#7a4a24" }] },
  mic: { marks: () => [{ d: "M0 26 L0 -22", w: 11, color: "#24252e" }, { d: "M-14 -34 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0 Z", fill: "#8a8d96" }] },
  ladle: { marks: () => [{ d: "M0 30 L0 -72", w: 6, color: METAL }, { d: "M-20 -78 Q0 -60 20 -78 Q20 -100 0 -100 Q-20 -100 -20 -78 Z", fill: METAL }] },
  dhak: { marks: () => [
    { d: "M0 0 L26 34", w: 4, color: "#7a2a2a" },
    { d: "M-20 70 Q-22 32 30 28 Q82 32 80 70 Q82 108 30 112 Q-22 108 -20 70 Z", fill: "#c0392b" },
    { d: "M-20 70 Q30 82 80 70", w: 3, color: "#f2c94c" },
    { d: "M60 32 L74 -40 M66 32 L88 -34 M54 32 L58 -44", w: 7, color: "#fbfbf6" },
  ] },
  drum_stick: { marks: () => [{ d: "M0 10 Q4 -30 0 -72", w: 5, color: "#8a5a2b" }] },
  trumpet: { marks: () => [{ d: "M0 24 L0 -70", w: 7, color: BRASS }, { d: "M-6 -70 L-22 -104 L22 -104 L6 -70 Z", fill: BRASS }, { d: "M-8 -10 L8 -10 L8 10 L-8 10 Z", fill: BRASS }] },
  flask: { marks: () => [{ d: "M-8 -58 L8 -58 L8 -22 L-8 -22 Z", fill: "#e6f2f6" }, { d: "M-26 0 a26 26 0 1 0 52 0 a26 26 0 1 0 -52 0 Z", fill: "#e6f2f6" }, { d: "M-22 6 Q0 14 22 6 Q20 24 0 26 Q-20 24 -22 6 Z", fill: "#5fd17a" }] },
  camera: { marks: () => [{ d: "M-28 -22 L28 -22 L28 22 L-28 22 Z", fill: "#24252e" }, { d: "M28 -14 L48 -14 L48 14 L28 14 Z", fill: "#3a3d48" }, { d: "M-18 -30 L0 -30 L0 -22 L-18 -22 Z", fill: "#3a3d48" }] },
  scissors: { marks: (s) => { const o = Math.max(0, Math.min(1, s.open ?? 0.5)) * 16; return [{ d: `M0 0 L${(-Math.sin((o * Math.PI) / 180) * 54).toFixed(1)} -54 M0 0 L${(Math.sin((o * Math.PI) / 180) * 54).toFixed(1)} -54`, w: 5, color: METAL }, { d: "M-14 14 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M0 14 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z", fill: "#3a6ea8" }]; } },
  tape: { marks: () => [{ d: "M-22 -8 Q-26 40 -12 70 M22 -8 Q26 40 12 70", w: 5, color: "#f2c94c" }] },
  wrench: { marks: () => [{ d: "M0 22 L0 -48", w: 9, color: "#8a8d96" }, { d: "M-12 -48 L-12 -66 L-4 -66 L-4 -54 L4 -54 L4 -66 L12 -66 L12 -48 Z", fill: "#8a8d96" }] },
  letters: { marks: () => [{ d: "M-26 -38 L26 -38 L26 0 L-26 0 Z", fill: "#fbfbf6" }, { d: "M-26 -38 L0 -18 L26 -38", w: 2.5, color: "#7a7a88" }] },
  fishing_rod: { marks: () => [{ d: "M0 24 L0 -262", w: 4, color: "#6b4524" }] },
  school_bag: { marks: () => [{ d: "M0 0 L-40 80", w: 6, color: "#2b2d3a" }, { d: "M-92 12 L-34 12 L-30 104 L-96 104 Z", fill: "#2f6fb5" }] },
  ticket_notes: { marks: () => [{ d: "M-4 -30 L14 -30 L14 -2 L-4 -2 Z", fill: "#9fd39a" }, { d: "M2 -34 L22 -26 L14 0 L-4 -6 Z", fill: "#e3c96a" }] },
  hand_bell: { marks: () => [{ d: "M0 12 L0 -20", w: 7, color: WOOD }, { d: "M-8 -20 L8 -20 L22 -52 L-22 -52 Z", fill: BRASS }] },
  lamp: { marks: () => [{ d: "M-4 -14 Q-12 -34 0 -48 Q12 -34 4 -14 Z", fill: "#ffb84a" }, { d: "M-26 -14 Q0 6 26 -14 Z", fill: "#d4a63a" }, { d: "M-6 -8 L6 -8 L6 14 L-6 14 Z", fill: "#d4a63a" }] },
  card: { marks: () => [{ d: "M-15 -44 L15 -44 L15 0 L-15 0 Z", fill: "#f2c94c" }] },
  baby: { marks: () => [{ d: "M-50 -14 Q-52 18 0 20 Q52 18 50 -14 Q0 -36 -50 -14 Z", fill: "#f2d6e0" }, { d: "M30 -20 a16 16 0 1 0 32 0 a16 16 0 1 0 -32 0 Z", fill: "#e0b48a" }] },
  // the rig's own held items, drawn the same simple way so the grip sheet can show them in every style
  phone: { marks: () => [{ d: "M-10 -62 L10 -62 L10 22 L-10 22 Z", fill: "#20222e" }, { d: "M-6 -56 L6 -56 L6 14 L-6 14 Z", fill: "#8fe3ff" }] },
  book: { marks: () => [{ d: "M-44 -120 L44 -120 L44 0 L-44 0 Z", fill: "#c8402f" }, { d: "M-22 -98 L30 -98 L30 -70 L-22 -70 Z", fill: "#fff4d6" }] },
  bookUpside: { marks: () => [{ d: "M-44 -120 L44 -120 L44 0 L-44 0 Z", fill: "#c8402f" }] },
  cup: { marks: () => [{ d: "M-18 -22 H18 L13 24 H-13 Z", fill: "#fff8e0" }, { d: "M18 -10 q18 2 14 16 q-4 10 -18 8", w: 4, color: "#1d1b2e" }] },
  money: { marks: () => [{ d: "M-34 -40 L34 -40 L34 0 L-34 0 Z", fill: "#8fcf8a" }] },
  bag: { marks: () => [{ d: "M-22 -4 q22 -40 44 0", w: 5, color: "#1d1b2e" }, { d: "M-40 0 H40 L32 88 H-32 Z", fill: "#e8825a" }] },
};

const INK = "#1d1b2e", PEN = "#1f3aa0", PAPER = "#fbf6e6";
const lumOf = (hex: string) => { const m = /^#([0-9a-f]{6})$/i.exec(hex); if (!m) return 0.5; const n = parseInt(m[1], 16); return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };

/** One prop drawn in an art style, in its own frame (the caller places it with placeProp's transform). */
export const RoleProp: React.FC<{ id: string; style: HandStyle; state?: Record<string, number>; ink?: string }> = ({ id, style, state = {}, ink }) => {
  const art = PROP_ART[id];
  if (!art) return null;
  let marks: Mark[] = [];
  try { marks = art.marks(state); } catch { marks = []; }
  const round = { strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <g>
      {marks.map((m, i) => {
        if (style === "stick") {
          const col = ink ?? INK;
          return m.fill ? <path key={i} d={m.d} fill={lumOf(m.fill) < 0.3 ? col : "none"} stroke={col} strokeWidth={3.5} {...round} />
            : <path key={i} d={m.d} fill="none" stroke={col} strokeWidth={Math.max(3, (m.w ?? 4) * 0.55)} {...round} />;
        }
        if (style === "doodle") {
          const col = ink ?? PEN;
          return m.fill ? <g key={i}><path d={m.d} fill={PAPER} /><path d={m.d} fill={m.fill} opacity={0.6} transform="translate(2.5 2)" style={{ mixBlendMode: "multiply" }} /><path d={m.d} fill="none" stroke={col} strokeWidth={3} {...round} /></g>
            : <g key={i}><path d={m.d} fill="none" stroke={col} strokeWidth={Math.max(3, (m.w ?? 4) * 0.55)} {...round} />{(m.w ?? 0) > 5 ? <path d={m.d} fill="none" stroke={m.color} strokeWidth={(m.w ?? 4) * 0.5} opacity={0.5} transform="translate(2 1.5)" style={{ mixBlendMode: "multiply" }} {...round} /> : null}</g>;
        }
        const col = ink ?? INK;
        return m.fill ? <path key={i} d={m.d} fill={m.fill} stroke={col} strokeWidth={4} {...round} />
          : <g key={i}>{(m.w ?? 0) >= 4 ? <path d={m.d} fill="none" stroke={col} strokeWidth={(m.w ?? 4) + 6} {...round} /> : null}<path d={m.d} fill="none" stroke={m.color ?? col} strokeWidth={m.w ?? 4} {...round} /></g>;
      })}
    </g>
  );
};
