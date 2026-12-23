import React from "react";
import type { ArtStyle } from "../common";
import { BONE, INK, blend, line } from "./ink";

/** the cup everybody drinks from here: the same drawing in the hand, in the air and on the ground (the rig's own shape) */
const TEA = "#a5673a", f1 = (v: number) => v.toFixed(1), edge = { stroke: INK, strokeWidth: 3.6, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const Cup: React.FC = () => <g><path d="M18 -10q18 2 14 16q-4 10 -18 8" {...line(4)} /><path d="M-18 -22H18L13 24H-13Z" fill={BONE} {...edge} /><path d="M-14 -14H14" {...line(5.6, TEA)} strokeLinecap="butt" /></g>;
/** a drink that leaves its cup: a fat arc of tea with drops flying off it, then the cup on its side in its puddle */
export const spill: NonNullable<ArtStyle["spill"]> = {
  arc: (a, b, k) => {
    const head = Math.min(1, k), tail = Math.max(0, k - 0.5) / 0.9, top = Math.min(a.y, b.y) - 120, at = (u: number) => [(1 - u) ** 2 * a.x + 2 * u * (1 - u) * ((a.x + b.x) / 2) + u * u * b.x, (1 - u) ** 2 * a.y + 2 * u * (1 - u) * top + u * u * b.y];
    if (tail >= head) return null; const n = 9, q = [...Array(n)].map((_, i) => { const [x, y] = at(tail + ((head - tail) * i) / (n - 1)); return [x, y, 5 + 19 * Math.sin((Math.PI * i) / (n - 1)) * (0.45 + (i / n) * 0.7)]; });
    const d = `M${q.map(([x, y, w]) => `${f1(x)} ${f1(y - w)}`).join("L")}L${[...q].reverse().map(([x, y, w]) => `${f1(x)} ${f1(y + w)}`).join("L")}Z`;
    // where it lands it bursts into a star of drops
    const hit = Math.max(0, k - 0.85) / 0.5;
    return <g><path d={d} fill={TEA} {...edge} strokeWidth={5} />{[0.25, 0.5, 0.75, 0.95].map((u, i) => { const [x, y] = at(tail + (head - tail) * u); return <circle key={u} cx={f1(x + 10)} cy={f1(y - 40 - (i % 2) * 18)} r={11 - i * 1.6} fill={TEA} {...edge} />; })}{hit > 0 ? [...Array(7)].map((_, i) => { const t = -Math.PI * (0.08 + (i / 6) * 0.84), l = 40 + hit * 90; return <circle key={i} cx={f1(b.x + Math.cos(t) * l)} cy={f1(b.y + Math.sin(t) * l * 0.8 + hit * hit * 70)} r={f1(12 * (1 - hit * 0.6))} fill={TEA} {...edge} />; }) : null}</g>;
  },
  up: (px) => <g transform={`scale(${f1(px / 60)})`}><g transform="translate(0 -24)"><Cup /></g></g>,
  lies: (px, _color, dir) => <g transform={`scale(${f1((dir * px) / 60)} ${f1(px / 60)})`}><path d="M10 2C20 -9 58 -10 72 -3C94 -5 100 8 82 12C64 20 24 17 13 11C2 11 2 5 10 2Z" fill={TEA} {...edge} strokeWidth={3} stroke={blend(TEA, INK, 0.5)} /><path d="M32 1q14 -4 30 -1" {...line(2.6, "#d29a62")} /><g transform="translate(-8 -13) rotate(84)"><Cup /></g></g>,
};
