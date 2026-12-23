import React from "react";
import type { ArtStyle } from "../common";
import { line, PAPER, PEN } from "./pen";

/** What the stage draws with light or paint elsewhere, by pen and marker. */
const f1 = (v: number) => v.toFixed(1);
/** a light that shines: short strokes of yellow marker all round the thing, every other one longer, redrawn twice a second; never a blur over a face */
export function glow(at: { x: number; y: number }, r: number, age: number): React.ReactNode {
  const beat = Math.floor(age / 8) % 2, n = 12; let long = "", short = "";
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + beat * 0.13, a0 = r * 1.15, a1 = r * ((i + beat) % 2 ? 1.75 : 2.3), d = `M${f1(at.x + Math.cos(a) * a0)} ${f1(at.y + Math.sin(a) * a0)}L${f1(at.x + Math.cos(a) * a1)} ${f1(at.y + Math.sin(a) * a1)}`; if (i % 2) long += d; else short += d; }
  return <g><path d={long + short} {...line(Math.max(8, r * 0.24), "#ffd952")} opacity={0.95} /><path d={long} {...line(Math.max(2.4, r * 0.06), "#e8992a")} /></g>;
}

/** A dropped drink: brown marker swinging through the air from the hand to the shirt, and the clay cup in two pieces in its puddle. */
const TEA = "#b8743c", CLAY = "#d3935f";
export const spill: NonNullable<ArtStyle["spill"]> = {
  arc: (from, to, k) => {
    const at = (u: number, d = 0) => `${f1(from.x + (to.x - from.x) * u)} ${f1(from.y - 30 + (to.y - from.y + 30) * u - Math.sin(Math.PI * Math.min(1, u)) * 130 + d)}`, lead = Math.min(1, k * 1.15), tail = Math.max(0, k * 1.1 - 0.42); if (tail >= 1) return null;
    const run = (d: number, a = 0, b = 1) => [...Array(9)].map((_, i) => `${i ? "L" : "M"}${at(tail + (lead - tail) * (a + ((b - a) * i) / 8), d * Math.sin((Math.PI * i) / 8))}`).join("");
    return <g><path d={run(0)} {...line(44, TEA)} opacity={0.85} /><path d={run(-28)} {...line(4.4)} /><path d={run(28, 0.08, 0.94)} {...line(4.4)} /><path d={run(-6, 0.2, 0.7)} {...line(5, PAPER)} opacity={0.8} />
      {[[0.2, -58, 10], [0.42, 56, 8], [0.7, -62, 12], [0.95, 40, 9]].map(([u, d, r], i) => { const [cx, cy] = at(tail + (lead - tail) * u, d).split(" "); return <circle key={i} cx={cx} cy={cy} r={r} fill={TEA} stroke={PEN} strokeWidth={3.6} />; })}</g>;
  },
  lies: (px, _color, dir) => { const s = px / 84; return <g transform={`scale(${(s * dir).toFixed(3)} ${s.toFixed(3)})`}>
    <path d="M-92 6C-88 -12 -34 -14 0 -10C38 -16 92 -8 88 8C84 24 34 18 6 22C-30 28 -98 24 -92 6Z" fill={TEA} opacity={0.6} /><path d="M-92 6C-88 -12 -34 -14 0 -10C38 -16 92 -8 88 8C84 24 34 18 6 22C-30 28 -98 24 -92 6Z" {...line(3.4)} /><path d="M-62 8q18 -8 40 -4M20 12q22 4 40 -4" {...line(2.8, PAPER)} opacity={0.9} />
    {/* the bottom half still stands, its edge broken; the other half lies beside it */}
    <path d="M-48 -42L-34 -30L-24 -46L-10 -32L4 -44L-2 2Q-22 10 -40 2Z" fill={CLAY} stroke={PEN} strokeWidth={4.2} strokeLinejoin="round" /><path d="M-36 -8l12 -16M-26 -2l16 -20M-14 0l10 -14" {...line(2.6)} opacity={0.7} />
    <path d="M22 4C18 -18 40 -34 62 -26L54 -14L68 -10L56 0L66 8Q42 14 22 4Z" fill={CLAY} stroke={PEN} strokeWidth={4.2} strokeLinejoin="round" /><path d="M30 0Q30 -14 46 -18" {...line(2.8)} opacity={0.7} /><path d="M84 -6l12 -8l4 12Z" fill={CLAY} stroke={PEN} strokeWidth={3.4} strokeLinejoin="round" /></g>; },
};
