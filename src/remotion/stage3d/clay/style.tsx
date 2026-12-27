import React from "react";
import { FONT_STACK } from "../../fonts";
import { tailAt, tailTo, type ArtStyle, type BubbleProps } from "../../stage/styles/common";
import { makeWorld } from "../view3";
import { join } from "./joins";
import { clay } from "./look";
import { Marks } from "./marks";

/** What lies over the clay world: a slab of pale clay for speech, pressed at the edges, with a pinched tail; warm white words. */
const CREAM = "#fbf0dc", EDGE = "#d8c09a", INK = "#43261b";
/** a long line is several slabs, one after the other, as it is said: whole words, a break after a stop or a comma where there is one */
const LONG = 84, PAGE = 58;
export function pageOf(text: string, said: number): string {
  if (text.length <= LONG) return text; const n = Math.ceil(text.length / PAGE), aim = text.length / n, out: string[] = [""]; let done = 0;
  for (const w of text.split(/\s+/)) { const c = out[out.length - 1], full = c.length + w.length > aim * 1.18, stop = c.length > aim * 0.62 && /[.!?,;।…]$/.test(c); if (c && (full || stop) && out.length < n + 1) { out.push(w); } else out[out.length - 1] = c ? `${c} ${w}` : w; }
  const at = Math.max(0, Math.min(0.999, said + 0.02)) * text.length; for (const p of out) { done += p.length + 1; if (at < done) return p; } return out[out.length - 1];
}
const Bubble: React.FC<BubbleProps> = ({ text, tailX, tailDown, width, tip }) => { if (!tip) return null; const t = tailTo({ tailX, width, tip }, 24); return (
  <div style={{ position: "relative", width }}>
    <svg width={1} height={1} style={tailAt(t.root, tailDown, 6)}><path d={t.d} transform="translate(0 9)" fill={EDGE} stroke={EDGE} strokeWidth={10} strokeLinejoin="round" /><path d={t.d} fill={CREAM} stroke={CREAM} strokeWidth={10} strokeLinejoin="round" /></svg>
    <div style={{ position: "relative", background: CREAM, borderRadius: "46px 54px 44px 58px / 52px 44px 58px 46px", padding: "22px 32px 27px", fontFamily: FONT_STACK, fontWeight: 700, fontSize: 50, lineHeight: 1.3, color: INK, textAlign: "center", boxShadow: `0 9px 0 ${EDGE}, 0 22px 26px rgba(40,18,10,.30)` }}>{text}</div>
  </div>
); };
const Nothing: React.FC = () => null;
export const clayStyle: ArtStyle = {
  // people and places are made by the world; nothing of this style is ever drawn flat
  Actor: Nothing, Shell: Nothing, World: makeWorld(clay), head: 1.05, ownFinger: true,
  night: { mode: "own", color: "#5f6fc0", deep: 0, glow: 1 },
  thing: { ink: INK, line: 0, fill: "solid", outline: false, shade: true, paper: CREAM },
  ...({ ownVfx: ["fire", "smoke", "steam"], sheet: pageOf } as object), Bubble, Marks, join, hardCut: true, caption: { color: "#ffd21f", stroke: "#3a1a0c" }, words: { font: "baloo", latin: "caprasimo", color: "#ffd21f", said: "#ffd21f", stroke: "rgba(58,26,12,.55)", line: 0.07, shadow: "0 4px 10px rgba(30,12,4,.55), 0 2px 0 rgba(58,26,12,.6)" },
};
