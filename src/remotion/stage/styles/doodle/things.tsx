import React from "react";
import type { ArtStyle } from "../common";
import type { Thing } from "../../../schema";
import { line, PAPER, PEN, tone } from "./pen";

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

/**
 * What somebody made of plain shapes (an oval, two boxes and a stick for a cat) he draws himself, because everybody can: a cat, a dog and
 * a baby in its cloth. On the grammar's own 100 x 100 canvas, the feet on y = 100, looking to the right. Everything else keeps its shapes.
 */
const E = (w = 3) => ({ stroke: PEN, strokeWidth: w, strokeLinejoin: "round", strokeLinecap: "round" }) as const;
const said = (t: Thing) => `${t.id} ${t.what}`.replace(/[-_]/g, " ").toLowerCase();
export function ownThing(t: Thing, f: number): React.ReactNode | null {
  if (t.repeat || t.prop || t.picture) return null; const s = said(t), col = tone(t.parts.find((p) => p.role === "body")?.color ?? t.parts[0]?.color).fill ?? PAPER, wag = Math.sin(Math.floor(f / 4) * 0.7) * 7, shut = f % 96 < 4;
  if (/\b(?:cat|kitten|kitty|tomcat)\b|বিড়াল|বিড়াল|বেড়াল/.test(s) && !/\b(?:food|bowl|box|basket|picture|poster|photo|toy)\b/.test(s)) { const wet = /\bwet|soaked|drenched|ভেজা/.test(s); return <g>
    <path transform={`rotate(${f1(wag)} 26 88)`} d="M28 90C8 92 2 74 10 62C14 56 20 60 17 66C13 76 18 80 30 78Z" fill={col} {...E()} />
    <path d="M24 98C18 74 34 56 52 54C66 54 74 66 74 98Z" fill={col} {...E()} /><path d="M58 98V80M66 98V80M34 98Q30 84 44 80" {...line(2.4)} />
    <path d="M44 44C40 34 40 22 43 12L54 20Q62 17 70 20L82 11C85 22 85 34 81 44C76 58 50 58 44 44Z" fill={col} {...E()} />
    <path d="M56 19l1 7M62 18v8M68 19l-1 7M30 66l8 5M28 74l8 4" {...line(2.4)} /><path d={shut ? "M51 34h7M69 34h7" : "M54.5 33v3M72.5 33v3"} {...line(shut ? 2.4 : 5)} />
    <path d="M61 41h5l-2.5 3Z" fill="#f2796d" {...E(1.6)} /><path d="M63.5 44v3q-4 4 -7 1M63.5 47q4 4 7 1M46 40l-11 -3M46 44l-11 2M81 40l11 -3M81 44l11 2" {...line(1.9)} />
    {wet ? <path d="M36 52v5M47 8v-5M78 6v-5M22 64l-3 4M78 60v6" {...line(2.6, "#5f9be6")} /> : null}</g>; }
  if (/\b(?:dog|puppy|doggy)\b|কুকুর/.test(s) && !/\b(?:food|bowl|house|kennel|collar|hot|picture|poster|photo|toy)\b/.test(s)) return <g>
    <path transform={`rotate(${f1(wag * 2)} 20 62)`} d="M22 64C10 60 6 48 10 42C16 44 18 52 28 56Z" fill={col} {...E()} />
    <path d="M18 98V66C20 54 44 54 62 56C70 60 70 74 68 98H59V80H30V98Z" fill={col} {...E()} />
    <path d="M52 40C50 24 66 18 78 24C84 28 84 34 92 36C100 40 96 50 86 51C78 60 54 60 52 40Z" fill={col} {...E()} /><path d="M58 25C46 24 40 40 46 52C54 52 60 40 63 27Z" fill={col} {...E()} />
    <path d={shut ? "M71 34h6" : "M74 32v3"} {...line(shut ? 2.4 : 5)} /><path d="M92 38l4 1" {...line(6)} /><path d="M88 46q-8 3 -14 0M54 57q8 5 16 2M24 70l7 -8M30 74l8 -9" {...line(2.4)} /></g>;
  if (/\b(?:baby|infant|newborn)\b|শিশু|বাচ্চা কোলে|কোলের বাচ্চা/.test(s) && !/\b(?:bottle|carriage|pram|cot|crib|toy|elephant|bird|shoes?)\b/.test(s)) return <g>
    <path d="M10 88C2 74 14 56 36 58C60 58 70 66 72 78C72 92 58 98 38 98C24 98 14 96 10 88Z" fill={col === PAPER ? "#f5a0c4" : col} {...E()} /><path d="M20 66q14 10 12 30M34 60q14 12 12 37M14 80q8 2 12 -2" {...line(2.2)} />
    <circle cx={72} cy={70} r={21} fill="#eec49a" {...E()} /><path d="M54 60C54 44 90 42 93 62Q82 50 72 54Q62 52 54 60Z" fill={col === PAPER ? "#f5a0c4" : col} {...E()} /><path d="M72 53q-5 -6 1 -8q6 1 2 6" {...line(2.4)} />
    <path d={Math.floor(f / 90) % 3 === 1 ? "M66 70v2M80 70v2" : "M62 71q3 3 7 0M76 71q3 3 7 0"} {...line(3)} /><path d="M69 80q4 3 7 0" {...line(2.4)} /><path d="M60 78h3M83 78h3" {...line(3, "#f0776c")} /><path d="M50 74C44 66 52 60 56 66C60 72 56 78 50 74Z" fill="#eec49a" {...E(2.4)} /></g>;
  return null;
}
