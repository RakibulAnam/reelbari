import React from "react";
import { FONT_STACK } from "../../fonts";
import { tailAt, tailTo, type ArtStyle, type BubbleProps } from "../../stage/styles/common";
import { makeWorld } from "../world3";
import { retro } from "./look";
import { readOwn } from "./devices";
import { Marks } from "./marks";
import { join, over } from "./over";

/** What lies over the retro world: the message box of an old game, a deep blue panel with a stepped pale frame. The words in it are never pixelled. */
const FRAME = "#dfe4ff", SHADE = "#7f8ad6", DEEP = "#0b0e2a", D = 6;
/** a box with its corners cut in steps of D: three plain blocks (the customer's renderer cannot read calc() in a clip-path) */
const Box: React.FC<React.PropsWithChildren<{ bg: string; style?: React.CSSProperties }>> = ({ bg, style, children }) => (
  <div style={{ position: "relative", ...style }}>
    {[[0, 2 * D], [D, D], [2 * D, 0]].map(([y, x]) => <div key={y} style={{ position: "absolute", top: y, bottom: y, left: x, right: x, background: bg }} />)}
    <div style={{ position: "relative" }}>{children}</div>
  </div>
);
/** the tail in whole dots of 6 px: rows that get narrower on their way to whoever speaks */
const stair = (b: number, dx: number, len: number): string => { const n = Math.max(4, Math.round(len / 6)), d = (v: number) => Math.round(v / 6) * 6; let p = ""; for (let i = 0; i < n; i++) { const u = i / (n - 1), v = Math.min(1, (i + 1) / (n - 1)), w = Math.max(6, d(b * (1 - u)), d((Math.abs(dx) * (v * v - u * u)) / 2) + 6), x = d((dx * (u * u + v * v)) / 2); p += `M${x - w} ${i * 6}h${w * 2}v7h${-w * 2}Z`; } return p; };
/** a name on its own little plate that sits on the box's edge, in a colour that is always the same person's */
const PLATE = ["#a8323e", "#1f7a6a", "#8a5a12", "#6a3a9a", "#2a62b0", "#9a3f78"];
const plate = (n: string) => { let h = 7; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PLATE[h % PLATE.length]; };
/** said word by word as the voice says it, always whole words (a Bangla letter is never cut), and a little before them: nobody waits for a word */
const typed = (text: string, said: number | undefined) => { if (said === undefined) return { a: text, b: "" }; const w = text.split(/(\s+)/), n = w.reduce((k, x) => k + x.length, 0); let i = 0, k = 0; while (i < w.length && k <= n * Math.min(1, said * 1.2 + 0.1)) k += w[i++].length; return { a: w.slice(0, i).join(""), b: w.slice(i).join("") }; };
const Bubble: React.FC<BubbleProps & { /** whose line it is */ who?: string; /** 0..1 how much of it has been said */ said?: number; /** frame of the shot, for what blinks */ tick?: number }> = ({ text, tailX, tailDown, width, tip, who, said, tick }) => { if (!tip) return null; const t = tailTo({ tailX, width, tip }), { a, b } = typed(text, said), done = said !== undefined && said >= 0.98; return (
  <div style={{ position: "relative", width }}>
    <Box bg={DEEP} style={{ padding: D }}>
      <Box bg={FRAME} style={{ padding: D }}>
        <Box bg="#1a2270" style={{ padding: "20px 28px 25px", fontFamily: FONT_STACK, fontWeight: 700, fontSize: 50, lineHeight: 1.3, color: "#ffffff", textAlign: "left", textShadow: "3px 3px 0 #070922" }}>{a}{b ? <span style={{ opacity: 0 }}>{b}</span> : null}</Box>
      </Box>
    </Box>
    {who ? <div style={{ position: "absolute", left: 30, top: -30 }}><Box bg={DEEP} style={{ padding: D }}><Box bg={plate(who)} style={{ padding: "1px 20px 4px", fontFamily: FONT_STACK, fontWeight: 700, fontSize: 32, lineHeight: 1.25, color: "#ffffff", whiteSpace: "nowrap" }}>{who}</Box></Box></div> : null}
    <svg width={1} height={1} shapeRendering="crispEdges" style={tailAt(t.root, tailDown, 6)}>{([[36, DEEP, 0], [30, SHADE, 6], [24, "#12174f", 12]] as const).map(([w, c, up]) => <path key={c} d={stair(w, t.dx, t.len - up)} fill={c} />)}</svg>
    {done && Math.floor((tick ?? 0) / 9) % 2 === 0 ? <svg width={30} height={18} shapeRendering="crispEdges" style={{ position: "absolute", right: 26, bottom: 20 }}><path d="M0 0h30v6h-6v6h-6v6h-6v-6h-6v-6h-6Z" fill="#ffcf3a" /></svg> : null}
  </div>
); };
const Nothing: React.FC = () => null;
export const retroStyle: ArtStyle = {
  // people and places are made by the world; nothing of this style is ever drawn flat
  Actor: Nothing, Shell: Nothing, World: makeWorld(retro), head: 1.05, ownFinger: true,
  night: { mode: "own", color: "#4a3a66", deep: 0, glow: 1 },
  thing: { ink: "#0c0d1c", line: 0, fill: "solid", outline: false, shade: true, paper: "#d6dbf2" },
  Bubble, Marks, caption: { color: "#ffffff", stroke: "#0b0e2a" },
  readOwn, frame: over, join, hardCut: true,
};
