import React from "react";
import { FONT_STACK } from "../../fonts";
import { FLOOR } from "../catalog";
import type { Ctx } from "../../place/parts/kit";
import { placeLight } from "../../place/light";
import type { PartUse } from "../../place/types";
import { tailAt, tailTo, type ArtStyle, type BubbleProps, type ShellProps } from "./common";
import { Card } from "./lightShadow/crowd";
import { LAMPS, blend, lampFor } from "./lightShadow/lamp";
import { join } from "./lightShadow/joins";
import { light, shine } from "./lightShadow/light";
import { dark as darkRound } from "./lightShadow/shine";
import { readLightPlan } from "../lightplan";
import { manner } from "../manner/lightShadow";
import { Actor } from "./lightShadow/people";
import { phone, spill } from "./lightShadow/spill";
import { weather } from "./lightShadow/weather";
import { Cloth, creaturePaint, drawPart, matter, nearPaint, place, thingSew } from "./lightShadow/world";

/**
 * Light and Shadow: black people before one light that moves. The light of a frame is worked out once (lightShadow/light.ts); the wall, the floor,
 * the lit edge of everybody and their long shadows all go by it.
 * People: lightShadow/people.tsx; light, wall and dark: shine.tsx; the world: world.tsx; the lamps: lamp.ts; cuts: joins.tsx.
 */
/** a set without a composed place: the same cloth, sky and ground, picked by the set's backdrop */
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

/** what is said is a patch of light, thrown on the wall a little askew: no line round it, only its glow */
const Bubble: React.FC<BubbleProps> = ({ text, tailX, tailDown, width, tip }) => { if (!tip) return null; const t = tailTo({ tailX, width, tip }), L = shine()?.lamp ?? LAMPS.oil, c = blend(L.glow[0], L.hole, 0.45); return (
  <div style={{ position: "relative", width }}>
    <div style={{ position: "absolute", inset: -13, background: c, opacity: 0.22, clipPath: "polygon(0 5%, 99% 0, 100% 96%, 1.5% 100%)" }} />
    <svg width={1} height={1} style={tailAt(t.root, tailDown, 4)}><path d={t.d} fill={c} /></svg>
    <div style={{ position: "relative", background: c, clipPath: "polygon(0 4%, 99.4% 0, 100% 97%, 0.8% 100%)", padding: "26px 38px 30px", fontFamily: FONT_STACK, fontWeight: 700, fontSize: 50, lineHeight: 1.3, color: L.black, textAlign: "center" }}>{text}</div>
  </div>
); };

export const lightShadow: ArtStyle = {
  Actor,
  head: 1,
  ownFinger: true,
  Shell,
  // (an animal is drawn with this same pen; its drawing is named with a k at the end: creature/draw.tsx)
  paint: Object.assign(((tag, p, ctx) => (/k$/.test(ctx.uid) ? creaturePaint : nearPaint)(tag, p, ctx)) as typeof nearPaint, { tree: nearPaint.tree }),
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
  frame: (_dark, more) => darkRound(more?.scene ?? 0, more?.own),
  // asked first of all, before anything is drawn: here the light of this frame is worked out. It never answers with a page
  page: { at: (sf, dur, fps, more) => { light(sf, dur, fps, more?.own ?? null); return null; } },
  readOwn: readLightPlan,
  fullRate: "lamp",
  near: (dark) => { const L = lampFor(dark); return { ink: L.black, rim: blend(L.black, L.rim, 0.22) }; },
  join,
  matter,
  manner,
  words: { color: "#ffeecb", said: "#ffb93f", stroke: "#1a090c", line: 0.17, shadow: "0 6px 18px rgba(20,4,4,.7)" },
};
