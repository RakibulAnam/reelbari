import React from "react";
import type { ArtStyle } from "../common";
import { blend, lampFor, tone } from "./lamp";

const f1 = (n: number) => Math.round(n * 10) / 10;
/** What was in a cup, cut out of tea-brown leather: the stream on its way to a shirt, then the cup on its side with its handle up and a puddle at its mouth. */
export const spill: NonNullable<ArtStyle["spill"]> = {
  arc: (a, b, k) => {
    const L = lampFor(false), TEA = blend(tone(L, 30), "#8a4316", 0.35);
    const head = Math.min(1, k), tail = Math.max(0, k - 0.45) / 0.95, top = Math.min(a.y, b.y) - 90, at = (u: number) => [(1 - u) ** 2 * a.x + 2 * u * (1 - u) * ((a.x + b.x) / 2) + u * u * b.x, (1 - u) ** 2 * a.y + 2 * u * (1 - u) * top + u * u * b.y];
    if (tail >= head) return null;
    const p = [...Array(9)].map((_, i) => { const u = tail + ((head - tail) * i) / 8, [x, y] = at(u), w = 5 + 13 * Math.sin((Math.PI * i) / 8) * (0.5 + i / 16); return [x, y, w]; }), d = `M${p.map(([x, y, w]) => `${f1(x)} ${f1(y - w)}`).join("L")}L${[...p].reverse().map(([x, y, w]) => `${f1(x)} ${f1(y + w)}`).join("L")}Z`;
    return <g strokeLinejoin="round"><path d={d} fill={TEA} stroke={L.rim} strokeWidth={2.6} />{[0.3, 0.6, 0.86].map((q, i) => { const [x, y] = at(tail + (head - tail) * q); return <circle key={i} cx={f1(x + 6)} cy={f1(y - 30 - i * 7)} r={7 - i} fill={TEA} stroke={L.rim} strokeWidth={2} />; })}</g>;
  },
  lies: (px, _color, dir) => {
    const s = px / 140, L = lampFor(false), TEA = blend(tone(L, 26), "#8a4316", 0.35), CUP = blend(L.glow[0], "#ffe9bd", 0.3);
    return <g transform={`scale(${f1(dir * 100) / 100} 1)`}><g transform={`scale(${f1(s * 100) / 100})`} strokeLinejoin="round" strokeLinecap="round">
      <path d="M36 2C52 -12 92 -8 104 0C128 -2 138 12 116 16C94 26 52 22 38 14C24 12 24 4 36 2Z" fill={TEA} stroke={L.rim} strokeWidth={2} opacity={0.92} />
      <g transform="translate(-6 -30) rotate(12)">
        <path d="M-20 -26C-24 -58 18 -58 12 -30" fill="none" stroke={L.rim} strokeWidth={15} /><path d="M-20 -26C-24 -58 18 -58 12 -30" fill="none" stroke={CUP} strokeWidth={10} />
        <path d="M-42 -20C-42 -26 -38 -28 -32 -28L34 -36V36L-32 28C-38 28 -42 26 -42 20Z" fill={CUP} stroke={L.rim} strokeWidth={3} /><path d="M-22 -26V26M-14 -27V27" stroke={tone(L, 44)} strokeWidth={4} />
        <ellipse cx={34} cy={0} rx={13} ry={36} fill={TEA} stroke={L.rim} strokeWidth={3} />
      </g>
    </g></g>;
  },
};
/** the phone nobody holds: the black slab with one bright screen that is in people's hands too (world.tsx handPaint), 92 px high on 0,0; ringing, its screen is blue */
export const phone: NonNullable<ArtStyle["phone"]> = (ring) => { const L = lampFor(false); return (
  <g strokeLinejoin="round"><rect x={-25} y={-92} width={50} height={92} rx={9} fill={L.black} stroke={ring ? "#8fdcff" : L.rim} strokeWidth={3.4} /><rect x={-18} y={-82} width={36} height={68} rx={4} fill={ring ? "#a9ecff" : "#d5eef4"} /><path d="M18 -72L8 -66L12 -54M8 -66L-1 -70L-6 -82M8 -66L2 -56L-8 -54M2 -56L4 -44" fill="none" stroke={L.black} strokeWidth={1.8} opacity={0.7} /><circle cx={0} cy={-7} r={3} fill={ring ? "#8fdcff" : L.rim} /></g>
); };
