import React from "react";
import { FONT_STACK } from "../../fonts";
import { tailAt, tailTo, type ArtStyle, type BubbleProps } from "../../stage/styles/common";
import { makeWorld } from "../world3";
import { retro } from "./look";
import { Marks } from "./marks";

/** What lies over the retro world: the message box of an old game, a deep blue panel with a stepped pale frame. The words in it are never pixelled. */
const FRAME = "#dfe4ff", SHADE = "#7f8ad6", DEEP = "#0b0e2a", D = 6;
/** a box with its corners cut in steps of D */
const steps = (d: number) => `polygon(${2 * d}px 0, calc(100% - ${2 * d}px) 0, calc(100% - ${2 * d}px) ${d}px, calc(100% - ${d}px) ${d}px, calc(100% - ${d}px) ${2 * d}px, 100% ${2 * d}px, 100% calc(100% - ${2 * d}px), calc(100% - ${d}px) calc(100% - ${2 * d}px), calc(100% - ${d}px) calc(100% - ${d}px), calc(100% - ${2 * d}px) calc(100% - ${d}px), calc(100% - ${2 * d}px) 100%, ${2 * d}px 100%, ${2 * d}px calc(100% - ${d}px), ${d}px calc(100% - ${d}px), ${d}px calc(100% - ${2 * d}px), 0 calc(100% - ${2 * d}px), 0 ${2 * d}px, ${d}px ${2 * d}px, ${d}px ${d}px, ${2 * d}px ${d}px)`;
/** the tail in whole dots of 6 px: rows that get narrower on their way to whoever speaks */
const stair = (b: number, dx: number, len: number): string => { const n = Math.max(4, Math.round(len / 6)), d = (v: number) => Math.round(v / 6) * 6; let p = ""; for (let i = 0; i < n; i++) { const u = i / (n - 1), v = Math.min(1, (i + 1) / (n - 1)), w = Math.max(6, d(b * (1 - u)), d((Math.abs(dx) * (v * v - u * u)) / 2) + 6), x = d((dx * (u * u + v * v)) / 2); p += `M${x - w} ${i * 6}h${w * 2}v7h${-w * 2}Z`; } return p; };
const Bubble: React.FC<BubbleProps> = ({ text, tailX, tailDown, width, tip }) => { if (!tip) return null; const t = tailTo({ tailX, width, tip }); return (
  <div style={{ position: "relative", width }}>
    <div style={{ background: DEEP, clipPath: steps(D), padding: D }}>
      <div style={{ background: `linear-gradient(135deg, ${FRAME}, ${SHADE})`, clipPath: steps(D), padding: D }}>
        <div style={{ background: "linear-gradient(180deg, #2c3a9c 0%, #1a2270 55%, #12174f 100%)", clipPath: steps(D), padding: "20px 28px 25px", fontFamily: FONT_STACK, fontWeight: 700, fontSize: 50, lineHeight: 1.3, color: "#ffffff", textAlign: "center", textShadow: "3px 3px 0 #070922" }}>{text}</div>
      </div>
    </div>
    <svg width={1} height={1} shapeRendering="crispEdges" style={tailAt(t.root, tailDown, 6)}>{([[36, DEEP, 0], [30, SHADE, 6], [24, "#12174f", 12]] as const).map(([b, c, up]) => <path key={c} d={stair(b, t.dx, t.len - up)} fill={c} />)}</svg>
  </div>
); };
const Nothing: React.FC = () => null;
export const retroStyle: ArtStyle = {
  // people and places are made by the world; nothing of this style is ever drawn flat
  Actor: Nothing, Shell: Nothing, World: makeWorld(retro), head: 1.05, ownFinger: true,
  night: { mode: "own", color: "#4a3a66", deep: 0, glow: 1 },
  thing: { ink: "#0c0d1c", line: 0, fill: "solid", outline: false, shade: true, paper: "#d6dbf2" },
  Bubble, Marks, caption: { color: "#ffffff", stroke: "#0b0e2a" },
};
