import React from "react";
import { FONT_STACK } from "../../fonts";
import { tailAt, tailTo, type ArtStyle, type BubbleProps } from "../../stage/styles/common";
import { makeWorld } from "../world3";
import { join } from "./joins";
import { clay } from "./look";
import { Marks } from "./marks";

/** What lies over the clay world: a slab of pale clay for speech, pressed at the edges, with a pinched tail; warm white words. */
const CREAM = "#fbf0dc", EDGE = "#d8c09a", INK = "#43261b";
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
  Bubble, Marks, join, hardCut: true, caption: { color: "#fff6e4", stroke: "#4a2415" },
};
