import React from "react";
import { H, W } from "./catalog";
import type { Thing } from "../schema";
import type { Play } from "./play";

/**
 * The lights of a place going out and coming back at a chosen moment (shot.lights), drawn over the finished picture of
 * any art style: a deep blue dark in which people stay readable as shapes, and a warm or cold circle round whatever
 * still burns (a candle, a hurricane lamp, a torch, a phone in a hand or lying about).
 */
export type Glow = { x: number; y: number; r: number; color: string; /** a torch in a hand throws its light this way */ beam?: 1 | -1 };
const FLAME = /candle|lantern|lamp|diya|match|fire|মোম|হারিকেন|প্রদীপ|কুপি/i, TORCH = /torch|flashlight|টর্চ/i, BEAM = /phone|mobile|মোবাইল|ফোন/i;
/** the wedge of light in front of a torch, a little downwards */
const beamD = (g: Glow): string => { const d = g.beam ?? 1, n = g.r * 2.3; return `M${g.x} ${g.y - 16}L${g.x + d * n} ${g.y - n * 0.2}Q${g.x + d * n * 1.14} ${g.y + n * 0.2} ${g.x + d * n * 0.94} ${g.y + n * 0.56}L${g.x} ${g.y + 16}Z`; };
export const glowOf = (words: string): { r: number; color: string } | null => (FLAME.test(words) ? { r: 430, color: "#ffb347" } : TORCH.test(words) ? { r: 420, color: "#fff0bd" } : BEAM.test(words) ? { r: 300, color: "#bfe4ff" } : null);
/** every light still burning: held, lying about or standing in the set, as the caller finds it on screen */
export function glowsOf(pl: Pick<Play, "actors" | "act" | "layout" | "things" | "unlit">, at: { hand: (who: string) => { x: number; y: number }; loose: (id: string) => { x: number; y: number } | null; piece: (id: string) => { x: number; y: number } | null }, zoom = 1): Glow[] {
  const out: Glow[] = [], word = (id: string) => { const t: Thing | undefined = pl.things.get(id); return `${id} ${t?.what ?? ""}`; };
  for (const a of pl.actors) if (typeof a.held === "string") { const g = pl.unlit.has(a.held) ? null : glowOf(word(a.held)); if (g) out.push({ ...at.hand(a.who), r: g.r * zoom, color: g.color, ...(TORCH.test(word(a.held)) ? { beam: a.face } : {}) }); }
  for (const l of pl.act.loose) { const g = pl.unlit.has(l.id) ? null : glowOf(word(l.id)), p = g && at.loose(l.id); if (g && p) out.push({ ...p, r: g.r * zoom, color: g.color }); }
  for (const p of pl.layout.placed) if (p.kind === "thing" && p.thing && !pl.actors.some((a) => a.held === p.thing)) { const g = pl.unlit.has(p.thing) ? null : glowOf(word(p.thing)), q = g && at.piece(p.id); if (g && q) out.push({ ...q, r: g.r * zoom, color: g.color }); }
  return out.slice(0, 4);
}
/**
 * The dark itself. Never a grey veil: the colours go to the blue of the moon (so a face or a red shirt can still be told),
 * the picture sinks, darkest at its edges, and the moon comes in slantwise from above onto the middle of the floor. Round
 * a flame all of this is lifted and the place is warm. `modelled`: a modelled world has put its own lamps out already.
 */
export const Blackout: React.FC<{ k: number; glows: Glow[]; frame: number; uid: string; modelled?: boolean }> = ({ k, glows, frame, uid, modelled }) => {
  if (k < 0.01) return null; const on = Math.min(1, k * 1.4), d = modelled ? on * 0.22 : on, flick = (i: number) => 1 + Math.sin(frame / 3.1 + i) * 0.02 + Math.sin(frame / 1.7 + i * 2) * 0.012;
  // (one picture per layer, each blended as a whole: a blend inside a masked group would only see the group)
  const all: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%" }, lifted = (id: string) => (<defs>
    <radialGradient id={`${uid}h${id}`}><stop offset="0" stopColor="#000" /><stop offset="0.42" stopColor="#000" stopOpacity={0.86} /><stop offset="0.75" stopColor="#000" stopOpacity={0.35} /><stop offset="1" stopColor="#000" stopOpacity={0} /></radialGradient>
    <mask id={`${uid}m${id}`} maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}><rect width={W} height={H} fill="#fff" />{glows.map((g, i) => <circle key={i} cx={g.x} cy={g.y} r={g.r * 1.25 * flick(i)} fill={`url(#${uid}h${id})`} />)}{glows.map((g, i) => (g.beam ? <path key={`b${i}`} d={beamD(g)} fill="#000" opacity={0.75} style={{ filter: "blur(16px)" }} /> : null))}</mask></defs>);
  return (
    <>
      {modelled ? null : <svg viewBox={`0 0 ${W} ${H}`} style={{ ...all, mixBlendMode: "color" }}>{lifted("a")}<rect width={W} height={H} fill="#5b74d6" opacity={0.6 * d} mask={`url(#${uid}ma)`} /></svg>}
      <svg viewBox={`0 0 ${W} ${H}`} style={{ ...all, mixBlendMode: "multiply" }}>{lifted("b")}<rect width={W} height={H} fill="#5f74cc" opacity={0.95 * d} mask={`url(#${uid}mb)`} /></svg>
      <svg viewBox={`0 0 ${W} ${H}`} style={all}>{lifted("c")}
        <defs><radialGradient id={`${uid}be`} gradientUnits="userSpaceOnUse" cx={W * 0.52} cy={H * 0.66} r={H * 0.66}><stop offset="0" stopColor="#050a26" stopOpacity={0} /><stop offset="0.45" stopColor="#050a26" stopOpacity={0.1} /><stop offset="1" stopColor="#050a26" stopOpacity={0.62} /></radialGradient></defs>
        <rect width={W} height={H} fill={`url(#${uid}be)`} opacity={d} mask={`url(#${uid}mc)`} />
      </svg>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ ...all, mixBlendMode: "screen" }}>{lifted("d")}
        <defs>
          <linearGradient id={`${uid}bs`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bcd0ff" stopOpacity={0} /><stop offset="0.35" stopColor="#bcd0ff" stopOpacity={0.5} /><stop offset="1" stopColor="#bcd0ff" stopOpacity={0.12} /></linearGradient>
          {glows.map((g, i) => <radialGradient key={i} id={`${uid}bg${i}`}><stop offset="0" stopColor={g.color} stopOpacity={0.6} /><stop offset="0.4" stopColor={g.color} stopOpacity={0.24} /><stop offset="1" stopColor={g.color} stopOpacity={0} /></radialGradient>)}
        </defs>
        {modelled ? null : <g mask={`url(#${uid}md)`}><path d={`M${W * 0.62} ${H * 0.3}L${W * 0.86} ${H * 0.3}L${W * 0.74} ${H * 0.95}L${W * 0.12} ${H * 0.95}Z`} fill={`url(#${uid}bs)`} opacity={0.3 * d} style={{ filter: "blur(26px)" }} /></g>}
        {glows.map((g, i) => <circle key={i} cx={g.x} cy={g.y} r={g.r * 1.1 * flick(i)} fill={`url(#${uid}bg${i})`} opacity={g.beam ? Math.max(0.85, on) : 0.75 * on} />)}
        {glows.map((g, i) => (g.beam ? <g key={`b${i}`}><radialGradient id={`${uid}bb${i}`} gradientUnits="userSpaceOnUse" cx={g.x} cy={g.y} r={g.r * 2.4}><stop offset="0" stopColor="#fffbe6" stopOpacity={0.85} /><stop offset="0.3" stopColor={g.color} stopOpacity={0.42} /><stop offset="1" stopColor={g.color} stopOpacity={0} /></radialGradient><path d={beamD(g)} fill={`url(#${uid}bb${i})`} style={{ filter: "blur(9px)" }} /><circle cx={g.x} cy={g.y} r={g.r * 0.09} fill="#fffdf0" style={{ filter: "blur(5px)" }} /></g> : null))}
      </svg>
    </>
  );
};
/** a phone alight in a pocket: its screen through the cloth, and a cold breath round it, as a call blinks */
export const PocketLight: React.FC<{ x: number; y: number; r: number; age: number; uid: string }> = ({ x, y, r, age, uid }) => {
  const on = Math.min(1, age / 4) * (0.72 + 0.28 * Math.cos(age / 5)), w = r * 0.34, h = r * 0.58;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
      <radialGradient id={uid}><stop offset="0" stopColor="#d9f6ff" stopOpacity={0.95} /><stop offset="0.35" stopColor="#6fd0ff" stopOpacity={0.6} /><stop offset="1" stopColor="#3aa8ff" stopOpacity={0} /></radialGradient>
      <g opacity={on}><circle cx={x} cy={y} r={r * 1.15} fill={`url(#${uid})`} /><rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={w * 0.2} fill="#eefbff" transform={`rotate(8 ${x} ${y})`} /></g>
    </svg>
  );
};
