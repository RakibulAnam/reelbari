import React from "react";
import { FONT_STACK } from "../../fonts";
import type { ArtStyle, BubbleProps } from "../../stage/styles/common";
import { makeWorld } from "../world3";
import { clay } from "./look";
import { Marks } from "./marks";

/** What lies over the clay world: a slab of pale clay for speech, pressed at the edges, with a pinched tail; warm white words. */
const CREAM = "#fbf0dc", EDGE = "#d8c09a", INK = "#43261b";
const Bubble: React.FC<BubbleProps> = ({ text, tailX, tailDown, width }) => (
  <div style={{ position: "relative", width }}>
    <svg width={84} height={64} viewBox="0 0 84 64" style={{ position: "absolute", left: tailX - 42, ...(tailDown ? { bottom: -48 } : { top: -46, transform: "scaleY(-1)" }) }}>
      <path d="M6 4 Q20 40 38 58 Q46 64 50 54 Q62 28 80 4 Z" fill={tailDown ? EDGE : CREAM} /><path d="M10 0 Q24 34 39 49 Q46 53 49 45 Q60 22 76 0 Z" fill={CREAM} />
    </svg>
    <div style={{ position: "relative", background: CREAM, borderRadius: "46px 54px 44px 58px / 52px 44px 58px 46px", padding: "22px 32px 27px", fontFamily: FONT_STACK, fontWeight: 700, fontSize: 50, lineHeight: 1.3, color: INK, textAlign: "center", boxShadow: `0 9px 0 ${EDGE}, 0 22px 26px rgba(40,18,10,.30)` }}>{text}</div>
  </div>
);
const Nothing: React.FC = () => null;
export const clayStyle: ArtStyle = {
  // people and places are made by the world; nothing of this style is ever drawn flat
  Actor: Nothing, Shell: Nothing, World: makeWorld(clay), head: 1.05, ownFinger: true,
  night: { mode: "own", color: "#5f6fc0", deep: 0, glow: 1 },
  thing: { ink: INK, line: 0, fill: "solid", outline: false, shade: true, paper: CREAM },
  Bubble, Marks, caption: { color: "#fff6e4", stroke: "#4a2415" },
};
