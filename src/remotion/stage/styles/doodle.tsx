import React from "react";
import { FONT_STACK } from "../../fonts";
import { FLOOR } from "../catalog";
import type { PartUse } from "../../place/types";
import type { Ctx } from "../../place/parts/kit";
import { placeLight } from "../../place/light";
import type { ArtStyle, BubbleProps, ShellProps } from "./common";
import { PAPER, PEN } from "./doodle/pen";
import { Card } from "./doodle/crowd";
import { Actor } from "./doodle/people";
import { nightRoom } from "./doodle/night";
import { weather } from "./doodle/weather";
import { glow, spill } from "./doodle/things";
import { roadItem } from "./doodle/road";
import { Page, defs, drawPart, place, worldPaint } from "./doodle/world";

/**
 * Notebook Doodle: drawn in the back of an exercise book, by somebody who draws well. Everybody is a confident ballpoint
 * figure made from their own recipe (doodle/people.tsx, on figure.tsx), coloured with a tin of markers that never quite
 * stay inside the lines; shade and night are hatching; the ruled page itself is the world (doodle/world.tsx).
 */
/** a set without a composed place (older reels): the same page, sky and ground, picked by the set's backdrop */
const Shell: React.FC<ShellProps> = ({ plan, frame, uid, night }) => {
  const L = placeLight({ mods: { hour: night ? 22 : plan.light === "evening" ? 18.2 : 12, weather: "clear" } } as Parameters<typeof placeLight>[0]), out = plan.place === "outdoor", town = plan.backdrop === "city" || plan.backdrop === "market";
  const u = (v: number, x: number, y: number, o?: PartUse["o"]): PartUse => ({ part: "", x, y, s: 1, v, w: 1080, o }), c = { frame, L, uid, mods: { season: "sharat" } } as unknown as Ctx;
  const at = (id: string, q: PartUse) => <g key={`${id}${q.v}`} transform={`translate(${q.x} ${q.y})`}>{drawPart(id, q, c)}</g>;
  return (
    <g>
      {out ? place.page({ outdoor: true } as Parameters<typeof place.page>[0], L, { uid, frame, outdoor: true }) : <Page />}
      {out ? <>{at(night ? "moon" : "sun", u(0.4, 820, 270))}{at("cloud_cumulus", u(0.31, 260, 330))}{at("cloud_cumulus", u(0.72, 760, 520))}{at(town ? "field_horizon" : "hills_low", u(0.37, 540, FLOOR))}</> : null}
      {at(out ? (plan.backdrop === "river" ? "ground_water" : town ? "ground_footpath" : "ground_grass") : "floor_wood", u(0.61, 540, FLOOR, plan.backdrop === "river" ? { shore: 0.3 } : undefined))}
    </g>
  );
};

/** Ballpoint and marker: every shape of a set piece or a prop becomes an outline on paper with a swipe of colour. */
const paint = worldPaint("near");

const Bubble: React.FC<BubbleProps> = ({ text, tailX, tailDown, width }) => (
  <div style={{ position: "relative", width }}>
    <div style={{ background: PAPER, border: `5px solid ${PEN}`, borderRadius: "255px 18px 225px 18px / 18px 225px 18px 255px", padding: "22px 34px 26px", fontFamily: FONT_STACK, fontWeight: 600, fontSize: 50, lineHeight: 1.3, color: PEN, textAlign: "center", boxShadow: `7px 8px 0 rgba(255,228,92,.9)` }}>{text}</div>
    <svg width={70} height={70} style={{ position: "absolute", left: tailX - 20, ...(tailDown ? { bottom: -58 } : { top: -58, transform: "scaleY(-1)" }) }}>
      <path d="M10 4 Q26 30 22 62 Q40 26 52 6" fill={PAPER} stroke={PEN} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  </div>
);

export const doodle: ArtStyle = {
  Actor,
  head: 1,
  ownFinger: true,
  Shell,
  paint,
  place: { ...place, roadItem },
  Card,
  defs,
  bare: true, glow, spill,
  night: { mode: "wash", color: "#cdd6f4", deep: 0, glow: 0 },
  nightRoom,
  thing: { ink: PEN, line: 3.6, fill: "tint", outline: true, shade: false, paper: PAPER },
  Bubble,
  caption: { color: "#ffe45c", stroke: PEN },
  weather,
  words: { color: PEN, said: PEN, stroke: PAPER, line: 0.3, mark: "#ffdf57" },
};
