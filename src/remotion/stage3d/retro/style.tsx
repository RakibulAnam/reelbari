import React from "react";
import { FONT_STACK } from "../../fonts";
import type { ArtStyle, BubbleProps } from "../../stage/styles/common";
import { makeWorld } from "../world3";
import { retro } from "./look";
import { Marks } from "./marks";

/** What lies over the retro world: the message box of an old game, a deep blue panel with a stepped pale frame. The words in it are never pixelled. */
const FRAME = "#dfe4ff", SHADE = "#7f8ad6", DEEP = "#0b0e2a", D = 6;
/** a box with its corners cut in steps of D */
const steps = (d: number) => `polygon(${2 * d}px 0, calc(100% - ${2 * d}px) 0, calc(100% - ${2 * d}px) ${d}px, calc(100% - ${d}px) ${d}px, calc(100% - ${d}px) ${2 * d}px, 100% ${2 * d}px, 100% calc(100% - ${2 * d}px), calc(100% - ${d}px) calc(100% - ${2 * d}px), calc(100% - ${d}px) calc(100% - ${d}px), calc(100% - ${2 * d}px) calc(100% - ${d}px), calc(100% - ${2 * d}px) 100%, ${2 * d}px 100%, ${2 * d}px calc(100% - ${d}px), ${d}px calc(100% - ${d}px), ${d}px calc(100% - ${2 * d}px), 0 calc(100% - ${2 * d}px), 0 ${2 * d}px, ${d}px ${2 * d}px, ${d}px ${d}px, ${2 * d}px ${d}px)`;
const Bubble: React.FC<BubbleProps> = ({ text, tailX, tailDown, width }) => (
  <div style={{ position: "relative", width }}>
    <div style={{ background: DEEP, clipPath: steps(D), padding: D }}>
      <div style={{ background: `linear-gradient(135deg, ${FRAME}, ${SHADE})`, clipPath: steps(D), padding: D }}>
        <div style={{ background: "linear-gradient(180deg, #2c3a9c 0%, #1a2270 55%, #12174f 100%)", clipPath: steps(D), padding: "20px 28px 25px", fontFamily: FONT_STACK, fontWeight: 700, fontSize: 50, lineHeight: 1.3, color: "#ffffff", textAlign: "center", textShadow: "3px 3px 0 #070922" }}>{text}</div>
      </div>
    </div>
    <svg width={72} height={54} viewBox="0 0 12 9" shapeRendering="crispEdges" style={{ position: "absolute", left: tailX - 36, ...(tailDown ? { bottom: -42 } : { top: -42, transform: "scaleY(-1)" }) }}>
      <path d="M0 0H12V3H11V5H10V6H9V7H8V8H7V9H5V8H4V7H3V6H2V5H1V3H0Z" fill={DEEP} /><path d="M1 0H11V3H10V5H9V6H8V7H7V8H5V7H4V6H3V5H2V3H1Z" fill={SHADE} /><path d="M2 0H10V3H9V5H8V6H7V7H5V6H4V5H3V3H2Z" fill="#12174f" />
    </svg>
  </div>
);
const Nothing: React.FC = () => null;
export const retroStyle: ArtStyle = {
  // people and places are made by the world; nothing of this style is ever drawn flat
  Actor: Nothing, Shell: Nothing, World: makeWorld(retro), head: 1.05, ownFinger: true,
  night: { mode: "own", color: "#4a3a66", deep: 0, glow: 1 },
  thing: { ink: "#0c0d1c", line: 0, fill: "solid", outline: false, shade: true, paper: "#d6dbf2" },
  Bubble, Marks, caption: { color: "#ffffff", stroke: "#0b0e2a" },
};
