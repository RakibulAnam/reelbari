import React from "react";
import type { FaceBox } from "../../screenfit";
import { PAPER, PEN, SOFT, line } from "./pen";

/** The pens themselves, and lines that are drawn while one looks. A line is a path of length 1 of which so much is there. */
export const f1 = (v: number) => (Math.round(v * 10) / 10).toString(), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (u: number) => { const x = clamp(u); return x * x * (3 - 2 * x); };
export const RED = "#d23a3a", BLACK = "#26283c";
export type Pt = [number, number];
/** a stroke, `u` of it drawn; the round end of a line of length 0 would be a dot, so nothing before it begins */
export const Drawn: React.FC<{ d: string; u: number; w?: number; c?: string; o?: number }> = ({ d, u, w = 8, c = PEN, o }) => (u <= 0.01 ? null : <path d={d} {...line(w, c)} opacity={o} {...(u >= 1 ? {} : { pathLength: 1, strokeDasharray: `${clamp(u).toFixed(3)} 2` })} />);
/** a pencil, a red pen or a ballpoint, its point at (x, y); it comes from the lower right, where the hand is */
export const Pen: React.FC<{ x: number; y: number; c?: "blue" | "red" | "black"; rot?: number; k?: number }> = ({ x, y, c = "blue", rot = -32, k = 1 }) => { const body = c === "red" ? "#f2796d" : c === "black" ? "#7d86a8" : "#ffd952"; return <g transform={`translate(${f1(x)} ${f1(y)}) rotate(${rot}) scale(${k})`}><path d="M0 0L-24 66V560H24V66Z" fill={body} stroke={PEN} strokeWidth={5} strokeLinejoin="round" /><path d="M0 0L-24 66Q-12 78 0 66Q12 78 24 66Z" fill={c === "blue" ? "#eecb98" : PAPER} stroke={PEN} strokeWidth={5} strokeLinejoin="round" /><path d="M0 0L-8 22H8Z" fill={c === "red" ? RED : PEN} /><path d="M-8 76V560M9 76V560" {...line(3, "#7a6a3a")} opacity={0.55} /></g>; };
/** a ring round something, not quite closed, gone over a little */
export const ringD = (x: number, y: number, a: number, b: number) => { const p = (q: number, k: number): Pt => [x + Math.cos(q) * a * k, y + Math.sin(q) * b * k]; let d = ""; for (let i = 0; i <= 26; i++) { const q = -2 + (i / 26) * 6.9, [u, v] = p(q, 1 + 0.06 * Math.sin(i * 0.9) + i * 0.003); d += `${i ? "L" : "M"}${f1(u)} ${f1(v)}`; } return d; };
/** an arrow in one bow: the shaft, then the head */
export const arrowD = (a: Pt, z: Pt, bow = 0.22): { d: string; head: string } => { const dx = z[0] - a[0], dy = z[1] - a[1], l = Math.hypot(dx, dy) || 1, c: Pt = [(a[0] + z[0]) / 2 - dy * bow, (a[1] + z[1]) / 2 + dx * bow], q = Math.atan2(z[1] - c[1], z[0] - c[0]), h = Math.min(46, l * 0.3), t = (k: number) => `${f1(z[0] - Math.cos(q + k) * h)} ${f1(z[1] - Math.sin(q + k) * h)}`; return { d: `M${a.map(f1).join(" ")}Q${c.map(f1).join(" ")} ${z.map(f1).join(" ")}`, head: `M${t(0.52)}L${z.map(f1).join(" ")}L${t(-0.52)}` }; };
export const crossD = (x: number, y: number, r: number) => `M${f1(x - r)} ${f1(y - r * 0.9)}L${f1(x + r * 0.95)} ${f1(y + r)}M${f1(x + r)} ${f1(y - r)}L${f1(x - r * 0.9)} ${f1(y + r * 0.92)}`;
/** a scribble to and fro inside a box, for black that spreads */
export const scrub = (x0: number, y0: number, x1: number, y1: number, n: number, seed = 0) => { let d = ""; for (let i = 0; i <= n; i++) { const u = i / n, j = Math.sin(i * 7.3 + seed) * 0.5 + 0.5; d += `${i ? "L" : "M"}${f1(i % 2 ? x1 - j * (x1 - x0) * 0.18 : x0 + j * (x1 - x0) * 0.16)} ${f1(y0 + (y1 - y0) * u + (i % 2 ? -14 : 14))}`; } return d; };
/** people before they are people: a ball, a stick */
export const Sketch: React.FC<{ faces: FaceBox[]; o: number }> = ({ faces, o }) => { let d = ""; for (const f of faces.slice(0, 4)) if (f.r > 12) { const r = f.r * 1.25, x = f.x, y = f.y; d += `M${f1(x - r)} ${f1(y)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0M${f1(x - r)} ${f1(y + r * 0.1)}Q${f1(x)} ${f1(y + r * 0.4)} ${f1(x + r)} ${f1(y + r * 0.1)}M${f1(x)} ${f1(y + r)}L${f1(x + r * 0.1)} ${f1(y + r * 3.2)}M${f1(x - r)} ${f1(y + r * 2.5)}L${f1(x)} ${f1(y + r * 1.5)}L${f1(x + r)} ${f1(y + r * 2.5)}M${f1(x - r * 0.6)} ${f1(y + r * 5)}L${f1(x + r * 0.1)} ${f1(y + r * 3.2)}L${f1(x + r * 0.7)} ${f1(y + r * 5)}`; } return d ? <path d={d} {...line(5, SOFT)} opacity={o} /> : null; };
