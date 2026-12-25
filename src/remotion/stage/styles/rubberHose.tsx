import React from "react";
import { FONT_STACK } from "../../fonts";
import { FLOOR } from "../catalog";
import type { PartUse } from "../../place/types";
import type { Ctx } from "../../place/parts/kit";
import { placeLight } from "../../place/light";
import { manner } from "../manner/rubberHose";
import type { ArtStyle, BubbleProps, ShellProps } from "./common";
import { BONE, INK } from "./rubberHose/ink";
import { Card } from "./rubberHose/crowd";
import { Film, weather } from "./rubberHose/film";
import { Marks } from "./rubberHose/marks";
import { matter } from "./rubberHose/matter";
import { join } from "./rubberHose/joins";
import { frame, mute } from "./rubberHose/over";
import { page } from "./rubberHose/page";
import { readOwn } from "./rubberHose/show";
import { Actor } from "./rubberHose/people";
import { spill } from "./rubberHose/spill";
import { defs, drawPart, nightfall, place, worldPaint } from "./rubberHose/world";

/**
 * Rubber Hose: a cartoon of the 1930s, in designs of our own. Everybody is made from their recipe and hangs on hoses that
 * bend without elbows (rubberHose/people.tsx); the trunk bobs to two beats a second over feet that stay put. Behind them
 * a painted watercolour world (rubberHose/world.tsx), in front of them the wear of old film, kept away from the words
 * (rubberHose/film.tsx). Natural skin, bare hands, thin mouths: nothing here comes from the minstrel stage.
 */
/** a set without a composed place: the same sky, land and boards, picked by the set's backdrop */
const Shell: React.FC<ShellProps> = ({ plan, frame, uid, night }) => {
  const L = placeLight({ mods: { hour: night ? 22 : plan.light === "evening" ? 18.2 : 12, weather: "clear" } } as Parameters<typeof placeLight>[0]), out = plan.place === "outdoor", town = plan.backdrop === "city" || plan.backdrop === "market";
  const u = (v: number, x: number, y: number, o?: PartUse["o"]): PartUse => ({ part: "", x, y, s: 1, v, w: 1080, o }), c = { frame, L, uid, mods: { season: "sharat" } } as unknown as Ctx;
  const at = (id: string, q: PartUse) => <g key={`${id}${q.v}`} transform={`translate(${q.x} ${q.y})`}>{drawPart(id, q, c)}</g>;
  return (
    <g>
      {place.page({ outdoor: out, layers: [] } as unknown as Parameters<typeof place.page>[0], L, { uid, frame, outdoor: out })}
      {out ? <>{at(night ? "moon" : "sun", u(0.4, 820, 300))}{at("cloud_cumulus", u(0.31, 260, 330))}{at("cloud_cumulus", u(0.72, 760, 560))}{at(town ? "field_horizon" : "hills_low", u(0.37, 540, FLOOR))}</> : null}
      {at(out ? (plan.backdrop === "river" ? "ground_water" : town ? "ground_footpath" : "ground_grass") : "floor_wood", u(0.61, 540, FLOOR, plan.backdrop === "river" ? { shore: 0.3 } : undefined))}
    </g>
  );
};

/** the words large, and a tail that swings all the way to the mouth they come from */
const Bubble: React.FC<BubbleProps> = ({ text, tailX, tailDown, width, tip }) => {
  if (!tip) return null;
  const l = Math.min(640, Math.max(62, tip.y + 6)), x = Math.max(-190, Math.min(190, tip.x - tailX)), b = 27, svg = 360;
  return (
    <div style={{ position: "relative", width }}>
      <div style={{ background: BONE, border: `7px solid ${INK}`, borderRadius: 60, padding: "18px 30px 22px", fontFamily: FONT_STACK, fontWeight: 700, fontSize: 56, lineHeight: 1.24, color: INK, textAlign: "center" }}>{text}</div>
      <svg width={svg} height={l + 16} style={{ position: "absolute", left: tailX - svg / 2, overflow: "visible", ...(tailDown ? { bottom: -l - 8 } : { top: -l - 8, transform: "scaleY(-1)" }) }}>
        <path d={`M${svg / 2 - b} 5C${svg / 2 - b + 4} ${l * 0.45} ${svg / 2 + x * 0.6} ${l * 0.78} ${svg / 2 + x} ${l}C${svg / 2 + b + x * 0.7} ${l * 0.72} ${svg / 2 + b + 4} ${l * 0.4} ${svg / 2 + b} 5`} fill={BONE} stroke={INK} strokeWidth={7} strokeLinejoin="round" strokeLinecap="round" /><rect x={svg / 2 - b + 3} y={-3} width={b * 2 - 6} height={10} fill={BONE} />
      </svg>
    </div>
  );
};

export const rubberHose: ArtStyle = {
  Actor,
  head: 1,
  ownFinger: true,
  Shell,
  paint: worldPaint("near"),
  place,
  Card,
  defs,
  bare: true,
  tilt: (i) => [-1.1, 1.3, -0.7, 0.9][i % 4],
  night: { mode: "dark", color: "#a9abc0", deep: 0.04, glow: 0.75 },
  thing: { ink: INK, line: 4.6, fill: "solid", outline: true, shade: false, paper: BONE },
  Bubble,
  caption: { color: BONE, stroke: INK },
  weather,
  spill,
  phone: (ring) => <g><rect x={-24} y={-92} width={48} height={92} rx={11} fill="#23262b" stroke={INK} strokeWidth={5} /><rect x={-17} y={-80} width={34} height={62} rx={4} fill={ring ? "#dff0dc" : "#4a5560"} /><path d="M-10 -70L6 -46M2 -74L-6 -54" stroke={ring ? "#7fa49a" : "#93a2a8"} strokeWidth={3} strokeLinecap="round" /><circle cy={-9} r={4} fill="#93a2a8" /></g>,
  Marks,
  // the dark falls as a soft wash, and the moon comes up smiling
  nightfall: (frame, uid) => nightfall(frame, uid),
  film: (frame, uid) => <Film frame={frame} uid={uid} />,
  // light is painted as light was in ink: a pale wash and short rays that turn on twos, never a blur over a face
  glow: (at, r, age) => { const t = Math.floor(age / 6) % 2, q = r * 0.42; return <g transform={`translate(${at.x} ${at.y})`}><circle r={q} fill="#f2b53c" opacity={0.2} /><path d={[...Array(10)].map((_, i) => { const a = ((i + t * 0.5) / 10) * Math.PI * 2, k = r * (i % 2 ? 0.66 : 0.8); return `M${(Math.cos(a) * r * 0.5).toFixed(1)} ${(Math.sin(a) * r * 0.5).toFixed(1)}L${(Math.cos(a) * k).toFixed(1)} ${(Math.sin(a) * k).toFixed(1)}`; }).join("")} fill="none" stroke="#e3a02c" strokeWidth={7} strokeLinecap="round" /></g>; },
  page,
  readOwn,
  frame,
  mute,
  join,
  matter,
  manner,
  projection: "drum",
  fullRate: "drum",
  near: (d) => ({ ink: d ? "#0d0f18" : "#1c120d", rim: d ? "#232637" : "#3a271c" }),
  words: { color: "#fff3d6", said: "#f2b53c", stroke: INK, line: 0.24 },
};
