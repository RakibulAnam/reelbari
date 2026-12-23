import React from "react";
import type { ArtStyle } from "../common";
import { Outline, sewShape } from "./sew";
import { INK, along, flatten } from "./thread";

/** A dropped drink, sewn: brown stitches swinging from the hand to the shirt, then the same cup on its side in a brown patch. */
const TEA = "#8a4a22", DARK = "#5e2f14", f1 = (v: number) => v.toFixed(1), none = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
const PUDDLE = "M-104 6C-100 -12 -44 -13 -8 -10C38 -16 96 -8 92 8C88 23 40 18 10 22C-30 28 -108 24 -104 6Z", CUP = "M-34 -52C-8 -52 24 -50 40 -38C46 -30 46 -14 40 -8C24 4 -8 6 -34 6Z", EAR = "M6 -50C10 -76 40 -74 36 -44";
export const spill: NonNullable<ArtStyle["spill"]> = {
  // rows of running stitch that go the way of the throw; each stitch stays on its place in the arc, the arc is sewn from the hand on
  arc: (a, b, k) => {
    const lead = Math.min(1, k * 1.15), tail = Math.max(0, k * 1.1 - 0.45); if (tail >= 1) return null;
    const at = (u: number, off: number) => { const w = off * Math.sin(Math.PI * (0.12 + 0.76 * u)); return [a.x + (b.x - a.x) * u ** 0.62, a.y - 10 + (b.y - a.y + 10) * u - Math.sin(Math.PI * u) * 34 + w] as const; };
    const row = (off: number, shift: number) => { let d = ""; const n = 13; for (let i = 0; i < n; i++) { const u0 = (i + shift) / n, u1 = u0 + 0.72 / n; if (u0 < tail || u1 > lead) continue; const p = at(u0, off), q = at(u1, off); d += `M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}`; } return d; };
    const rows = [-24, -12, 0, 12, 24].map((o, i) => row(o, (i % 2) * 0.45)), drops = [[0.24, -52], [0.46, 46], [0.68, -58], [0.88, 38]].filter(([u]) => u > tail && u < lead);
    return <g {...none}><path d={rows.join("")} stroke={INK} strokeWidth={15} opacity={0.75} /><path d={rows[0] + rows[2] + rows[4]} stroke={TEA} strokeWidth={10.5} /><path d={rows[1] + rows[3]} stroke="#b56a35" strokeWidth={10.5} />
      {drops.map(([u, o], i) => { const [x, y] = at(u, o); return <g key={i}><path d={`M${f1(x)} ${f1(y - 6)}v12`} stroke={INK} strokeWidth={17} /><path d={`M${f1(x)} ${f1(y - 6)}v12`} stroke={TEA} strokeWidth={11} /></g>; })}</g>;
  },
  lies: (px, color, dir) => { const s = px / 92, line = (d: string, w = 4.2) => <Outline under={d} d={flatten(d, 4).map((q) => along(q.line, q.closed, 13, 3.4)).join("")} w={w} />;
    return <g transform={`scale(${(s * dir).toFixed(3)} ${s.toFixed(3)})`}>
      {sewShape("path", { d: PUDDLE, fill: TEA, stroke: DARK, strokeWidth: 4 }, "near", 1)}
      <path d={EAR} {...none} stroke={INK} strokeWidth={13} /><path d={EAR} {...none} stroke={color} strokeWidth={6} />
      {sewShape("path", { d: CUP, fill: color, stroke: "none" }, "near", 1)}{line(CUP)}
      {sewShape("ellipse", { cx: -34, cy: -23, rx: 12, ry: 29, fill: DARK, stroke: INK, strokeWidth: 4 }, "near", 1)}
    </g>; },
};
