import React from "react";
import type { P2 } from "../../../recipe";
import { GOLD, INK, along } from "./thread";

/**
 * The lamps are out. On a quilt the dark is a dip in thin indigo, not a veil of shadow: every thread keeps its own colour under it and every face can be
 * read. Round what still burns the cloth stays undipped, inside rings of gold running stitch that breathe with the flame.
 */
type Glow = { x: number; y: number; r: number; color: string; beam?: 1 | -1 };
const ring = (r: number): P2[] => Array.from({ length: 48 }, (_, i) => [Math.cos((i / 48) * Math.PI * 2) * r, Math.sin((i / 48) * Math.PI * 2) * r]);
const none = { fill: "none", strokeLinecap: "round" as const }, all: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%" };
export const Dipped: React.FC<{ k: number; glows: Glow[]; frame: number; uid: string }> = ({ k, glows, frame, uid }) => {
  if (k < 0.01) return null; const on = Math.min(1, k * 1.4), step = Math.floor(frame / 6);
  return <>
    <svg viewBox="0 0 1080 1920" style={{ ...all, mixBlendMode: "color" }}><rect width={1080} height={1920} fill="#4f66c0" opacity={0.3 * on} mask={`url(#${uid}dm)`} /></svg>
    <svg viewBox="0 0 1080 1920" style={{ ...all, mixBlendMode: "multiply" }}><defs><radialGradient id={`${uid}dg`}><stop offset="0.5" stopColor="#000" /><stop offset="1" stopColor="#000" stopOpacity={0} /></radialGradient><mask id={`${uid}dm`} maskUnits="userSpaceOnUse" x={0} y={0} width={1080} height={1920}><rect width={1080} height={1920} fill="#fff" />{glows.map((g, i) => <circle key={i} cx={g.x} cy={g.y} r={g.r * 1.6} fill={`url(#${uid}dg)`} />)}</mask></defs><rect width={1080} height={1920} fill="#9aa6e0" opacity={on} mask={`url(#${uid}dm)`} /></svg>
    <svg viewBox="0 0 1080 1920" style={all}>{glows.map((g, i) => <g key={i} transform={`translate(${g.x.toFixed(1)} ${g.y.toFixed(1)})`} opacity={on} {...none}>{[0.24, 0.36, 0.5].map((q, j) => { const d = along(ring(g.r * (q + 0.012 * ((step + j + i) % 2))), true, 16, 18 + j * 6); return <React.Fragment key={j}><path d={d} stroke={INK} strokeWidth={9 - j * 1.5} opacity={0.35} /><path d={d} stroke={j === 1 ? "#f08a3c" : GOLD} strokeWidth={6 - j} /></React.Fragment>; })}</g>)}</svg>
  </>;
};
