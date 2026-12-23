import React from "react";
import type { ArtStyle } from "../common";
import { INK, pen } from "./ink";
import { Shape } from "./solid";

/** A dropped drink: the splash in the air as fat drops of flat colour, and the cup on its side in what is left of it. */
const TEA = "#a8602c", f1 = (v: number) => v.toFixed(1);
export const spill: NonNullable<ArtStyle["spill"]> = {
  arc: (from, to, k) => {
    // a tongue of tea with drops ahead of it and behind it, along one throw from the hand to the shirt
    const at = (u: number, d = 0) => ({ x: from.x + (to.x - from.x) * u, y: from.y - 30 + (to.y - from.y + 30) * u - Math.sin(Math.PI * Math.min(1, u)) * 130 + d }), lead = Math.min(1, k * 1.15), tail = Math.max(0, k * 1.1 - 0.42); if (tail >= 1) return null;
    const n = 9, up: string[] = [], down: string[] = []; for (let i = 0; i <= n; i++) { const u = tail + ((lead - tail) * i) / n, w = 6 + 30 * Math.sin((Math.PI * i) / n) ** 0.7 * (i % 2 ? 1 : 0.72), p = at(u); up.push(`${f1(p.x)} ${f1(p.y - w)}`); down.unshift(`${f1(p.x)} ${f1(p.y + w)}`); }
    const smooth = (q: string[]) => q.map((p) => `L${p}`).join("");
    return <g><Shape d={`M${up[0]}${smooth(up.slice(1))}${smooth(down)}Z`} fill={TEA} o={{ w: 5, deep: 0.3, raw: true }} />
      {[[0.16, -46, 13], [0.3, 40, 10], [0.52, -62, 15], [0.68, 44, 9], [0.86, -40, 11]].map(([u, d, r], i) => { const p = at(tail + (lead - tail) * u, d); return <circle key={i} cx={p.x} cy={p.y} r={r} fill={TEA} stroke={INK} strokeWidth={4.5} />; })}
      {k > 0.82 ? <path d={[...Array(8)].map((_, i) => { const a = (i / 8) * Math.PI * 2 + 0.2, r = 58 + 46 * (k - 0.8); return `M${f1(to.x + Math.cos(a) * r)} ${f1(to.y + Math.sin(a) * r)}l${f1(Math.cos(a) * 34)} ${f1(Math.sin(a) * 34)}`; }).join("")} {...pen(8)} /> : null}</g>;
  },
  lies: (px, color, dir) => { const s = px / 100; return <g transform={`scale(${(s * dir).toFixed(3)} ${s.toFixed(3)})`}>
    <Shape d="M-96 4C-92 -14 -40 -12 -8 -10C34 -16 88 -8 84 6C82 20 40 16 14 20C-22 26 -98 22 -96 4Z" fill={TEA} o={{ w: 4, deep: 0.25, raw: true }} /><circle cx={-116} cy={8} r={8} fill={TEA} stroke={INK} strokeWidth={3.6} />
    <ellipse cx={74} cy={-3} rx={44} ry={13} fill={color} stroke={INK} strokeWidth={4.6} /><ellipse cx={74} cy={-6} rx={24} ry={6} fill="none" stroke={INK} strokeWidth={3} />
    <path d="M14 -46C22 -66 44 -62 40 -44" fill="none" stroke={INK} strokeWidth={13} strokeLinecap="round" /><path d="M14 -46C22 -66 44 -62 40 -44" fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" />
    <Shape d="M-36 -50C-10 -50 30 -48 44 -34C50 -26 48 -10 40 -4C20 6 -14 6 -36 4Z" fill={color} o={{ w: 4.6, deep: 0.34, raw: true }} />
    <ellipse cx={-36} cy={-23} rx={12} ry={27} fill="#6d3a1c" stroke={INK} strokeWidth={4.6} /></g>; },
};
