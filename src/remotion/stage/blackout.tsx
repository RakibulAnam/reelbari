import React from "react";
import { H, W } from "./catalog";
import type { Thing } from "../schema";
import type { Play } from "./play";

/**
 * The lights of a place going out and coming back at a chosen moment (shot.lights), drawn over the finished picture of
 * any art style: a deep blue dark in which people stay readable as shapes, and a warm or cold circle round whatever
 * still burns (a candle, a hurricane lamp, a torch, a phone in a hand or lying about).
 */
export type Glow = { x: number; y: number; r: number; color: string };
const FLAME = /candle|lantern|lamp|diya|match|fire|মোম|হারিকেন|প্রদীপ|কুপি/i, BEAM = /torch|flashlight|phone|mobile|টর্চ|মোবাইল|ফোন/i;
export const glowOf = (words: string): { r: number; color: string } | null => (FLAME.test(words) ? { r: 430, color: "#ffb347" } : BEAM.test(words) ? { r: 300, color: "#bfe4ff" } : null);
/** every light still burning: held, lying about or standing in the set, as the caller finds it on screen */
export function glowsOf(pl: Pick<Play, "actors" | "act" | "layout" | "things" | "unlit">, at: { hand: (who: string) => { x: number; y: number }; loose: (id: string) => { x: number; y: number } | null; piece: (id: string) => { x: number; y: number } | null }, zoom = 1): Glow[] {
  const out: Glow[] = [], word = (id: string) => { const t: Thing | undefined = pl.things.get(id); return `${id} ${t?.what ?? ""}`; };
  for (const a of pl.actors) if (typeof a.held === "string") { const g = pl.unlit.has(a.held) ? null : glowOf(word(a.held)); if (g) out.push({ ...at.hand(a.who), r: g.r * zoom, color: g.color }); }
  for (const l of pl.act.loose) { const g = pl.unlit.has(l.id) ? null : glowOf(word(l.id)), p = g && at.loose(l.id); if (g && p) out.push({ ...p, r: g.r * zoom, color: g.color }); }
  for (const p of pl.layout.placed) if (p.kind === "thing" && p.thing && !pl.actors.some((a) => a.held === p.thing)) { const g = pl.unlit.has(p.thing) ? null : glowOf(word(p.thing)), q = g && at.piece(p.id); if (g && q) out.push({ ...q, r: g.r * zoom, color: g.color }); }
  return out.slice(0, 4);
}
export const Blackout: React.FC<{ k: number; glows: Glow[]; frame: number; uid: string }> = ({ k, glows, frame, uid }) => {
  if (k < 0.01) return null;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
      <defs>
        <radialGradient id={`${uid}bh`}><stop offset="0" stopColor="#000" /><stop offset="0.5" stopColor="#000" stopOpacity={0.8} /><stop offset="1" stopColor="#000" stopOpacity={0} /></radialGradient>
        {glows.map((g, i) => <radialGradient key={i} id={`${uid}bg${i}`}><stop offset="0" stopColor={g.color} stopOpacity={0.5} /><stop offset="1" stopColor={g.color} stopOpacity={0} /></radialGradient>)}
        <mask id={`${uid}bm`} maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}><rect width={W} height={H} fill="#fff" />{glows.map((g, i) => <circle key={i} cx={g.x} cy={g.y} r={g.r * (1 + Math.sin(frame / 3.1 + i) * 0.02)} fill={`url(#${uid}bh)`} />)}</mask>
      </defs>
      <g mask={`url(#${uid}bm)`}>
        <rect width={W} height={H} fill="#4a5fae" opacity={0.8 * k} style={{ mixBlendMode: "multiply" }} />
        <rect width={W} height={H} fill="#070b22" opacity={0.4 * k} />
      </g>
      {glows.map((g, i) => <circle key={i} cx={g.x} cy={g.y} r={g.r} fill={`url(#${uid}bg${i})`} opacity={0.8 * k} style={{ mixBlendMode: "screen" }} />)}
    </svg>
  );
};
