import React from "react";
import { FONT_STACK } from "../../fonts";
import { FLOOR } from "../catalog";
import type { Ctx } from "../../place/parts/kit";
import { placeLight } from "../../place/light";
import type { PartUse } from "../../place/types";
import type { ArtStyle, BubbleProps, ShellProps } from "./common";
import { Card } from "./lightShadow/crowd";
import { LAMPS } from "./lightShadow/lamp";
import { Actor } from "./lightShadow/people";
import { phone, spill } from "./lightShadow/spill";
import { weather } from "./lightShadow/weather";
import { Cloth, drawPart, nearPaint, place, thingSew } from "./lightShadow/world";

/**
 * Light and Shadow: a shadow-puppet theatre. A lamp behind a cloth, sheets of cut paper between them, and jointed
 * near-black puppets pressed against it, with a thin lit edge, coloured translucent clothes and holes punched in them.
 * The people are lightShadow/people.tsx (on figure.tsx), the theatre lightShadow/world.tsx, the lamps lightShadow/lamp.ts.
 */
/** a set without a composed place (older reels): the same cloth, sky and ground, picked by the set's backdrop */
const Shell: React.FC<ShellProps> = ({ plan, frame, uid, night, dark }) => {
  const out = plan.place === "outdoor", L = placeLight({ mods: { hour: (out ? night : dark) ? 22 : plan.light === "evening" ? 18.2 : 12, weather: "clear" } } as Parameters<typeof placeLight>[0]), town = plan.backdrop === "city" || plan.backdrop === "market";
  const u = (v: number, x: number, y: number, o?: PartUse["o"]): PartUse => ({ part: "", x, y, s: 1, v, w: 1080, o }), at = (id: string, q: PartUse, layer: Ctx["layer"] = "far") => <g key={`${id}${q.v}`} transform={`translate(${q.x} ${q.y})`}>{drawPart(id, q, { frame, L, uid, layer, mods: { season: "sharat" }, pal: { cloth: [plan.wall, "#d8922e"] } } as unknown as Ctx)}</g>;
  return (
    <g>
      {place.page({ outdoor: out } as Parameters<typeof place.page>[0], L, { uid, frame, outdoor: out })}
      {out ? <>{at("stars", u(0.3, 540, 0))}{at(night ? "moon" : "sun", u(0.4, 820, 270))}{at("cloud_cumulus", u(0.31, 260, 330))}{at("cloud_cumulus", u(0.72, 760, 520))}{at(town ? "field_horizon" : "treeline_village", u(0.37, 540, FLOOR))}</> : <>{at("wall_plaster", u(0.4, 540, FLOOR))}{at("ceiling_concrete", u(0.4, 540, FLOOR))}</>}
      {at(out ? (plan.backdrop === "river" ? "ground_water" : town ? "ground_footpath" : "ground_grass") : "floor_wood", u(0.61, 540, FLOOR, plan.backdrop === "river" ? { shore: 0.3 } : undefined), "ground")}
    </g>
  );
};

/** a speech bubble is a sheet of parchment held up before the lamp: a pricked border and a cut tail */
const Bubble: React.FC<BubbleProps> = ({ text, tailX, tailDown, width }) => (
  <div style={{ position: "relative", width }}>
    <div style={{ background: "#ffe3a6", border: "5px solid #2a1013", borderRadius: 26, padding: "24px 36px 28px", fontFamily: FONT_STACK, fontWeight: 600, fontSize: 50, lineHeight: 1.3, color: "#2a1013", textAlign: "center", boxShadow: "0 0 0 4px #ffcf7a, 0 10px 26px rgba(40,8,4,.45)" }}>{text}</div>
    <div style={{ position: "absolute", inset: 11, border: "4px dotted #c8722e", borderRadius: 17, opacity: 0.7 }} />
    <svg width={70} height={64} style={{ position: "absolute", left: tailX - 26, ...(tailDown ? { bottom: -54 } : { top: -54, transform: "scaleY(-1)" }) }}><path d="M8 2Q24 26 20 60Q46 32 58 2Z" fill="#ffe3a6" stroke="#2a1013" strokeWidth={5} strokeLinejoin="round" /><path d="M8 0H58V6H8Z" fill="#ffe3a6" /></svg>
  </div>
);

export const lightShadow: ArtStyle = {
  Actor,
  head: 1,
  ownFinger: true,
  Shell,
  paint: nearPaint,
  place,
  Card,
  spill,
  phone,
  bare: true,
  night: { mode: "own", color: "#6d90de", deep: 0, glow: 0.55 },
  thing: { ink: "#1d1b2e", line: 4, fill: "solid", outline: true, shade: false, paper: LAMPS.oil.pale, sew: thingSew },
  Bubble,
  caption: { color: "#ffe3a6", stroke: "#1a090c" },
  weather,
  board: (uid, dark) => <Cloth lamp={dark ? LAMPS.moon : LAMPS.oil} uid={`${uid}bd`} />,
  // the lamp does not reach the corners of the cloth
  frame: (dark) => <><defs><radialGradient id={dark ? "lsEdgeN" : "lsEdgeD"} cx="50%" cy="44%" r="70%"><stop offset="0.5" stopColor={dark ? "#040a20" : "#1c0508"} stopOpacity={0} /><stop offset="0.8" stopColor={dark ? "#040a20" : "#1c0508"} stopOpacity={0.36} /><stop offset="1" stopColor={dark ? "#030716" : "#120306"} stopOpacity={0.84} /></radialGradient></defs><rect width={1080} height={1920} fill={`url(#${dark ? "lsEdgeN" : "lsEdgeD"})`} /></>,
  words: { color: "#ffeecb", said: "#ffb93f", stroke: "#1a090c", line: 0.17, shadow: "0 6px 18px rgba(20,4,4,.7)" },
};
