import React from "react";
import { handOf } from "../looks";
import { FLOOR, H, W } from "./catalog";
import { rand } from "./seed";
import { crankPhase, pedalsAt } from "./ride";
import {
  BED_PERIOD, bedPhase, CARRIER_RIDE, carrierAnchor, regionOfCell, GROUND_Y, HORIZON, LANE_Y, LAYERS, pathAt, travelAt,
  type Bed, type LayerName, type OtherVehicle, type PropPath, type Travel, type TravelItem, type TravelLight, type TravelNow,
} from "./travel";

/**
 * Drawing for travelling sets (travel.ts holds the maths; this file is not named travel.tsx because Next resolves
 * .tsx before .ts, so a same-named pair would make `./travel` ambiguous). Pure SVG in stage space (1080 × 1920), meant to be
 * mounted by the stage in place of the outdoor shell:
 *   <TravelWorld part="back"/>  → sky, far, mid, near, the bed (road, rail, water) and the other lane's traffic
 *   <TravelCarrier/>            → the rickshaw, bus, boat… the actors ride on (seats: carrierAnchor in travel.ts)
 *   actors (drawn by the stage, offset by the ride's bob and sway)
 *   <TravelWorld part="front"/> → the poles and grass that whip past in front of everyone
 * or <VehicleWindow/> for the view from inside (the world drawn through the window holes of the interior), and
 * <PathPropView/> for a ball, a kite or a boat moving on a path in any set.
 * Every part is drawn from the same few shapes so it reads in every 2D art style; `look` picks the ink and
 * whether fills are solid or pale washes on paper (Notebook Doodle).
 */

// ───────────── colour ─────────────
export type TravelLook = { ink: string; line: number; fill: "solid" | "pale"; paper: string; /** a style that draws what goes by itself (styles/common.tsx roadItem) */ item?: (it: TravelItem) => React.ReactNode | undefined };
export const TRAVEL_LOOKS: Record<"flat" | "doodle", TravelLook> = {
  flat: { ink: "#1d1b2e", line: 4, fill: "solid", paper: "#ffffff" },
  doodle: { ink: "#2b2b55", line: 3.5, fill: "pale", paper: "#fdf8ea" },
};
/** the look for an art style; unknown keys draw flat */
export const travelLookFor = (style: string | undefined): TravelLook => TRAVEL_LOOKS[handOf(style)];

type Pal = Record<"sky0" | "sky1" | "far" | "mid" | "leaf" | "leaf2" | "trunk" | "wall" | "wall2" | "roof" | "thatch" | "road" | "dash" | "verge" | "soil" | "water" | "water2" | "cloud" | "win" | "metal" | "sun" | "paddy", string>;
const PAL: Record<TravelLight, Pal> = {
  day: { sky0: "#7cc4f2", sky1: "#d8f0fb", far: "#8fc3a0", mid: "#6fae7f", leaf: "#4f9a5e", leaf2: "#3d8550", trunk: "#7a5236", wall: "#e8c9a0", wall2: "#d9a77a", roof: "#b8653c", thatch: "#c9a25a", road: "#62646f", dash: "#f4f1e6", verge: "#a7c96b", soil: "#c9a36b", water: "#5fa8dc", water2: "#3f86c0", cloud: "#ffffff", win: "#e9f6fc", metal: "#9aa3ad", sun: "#fff3a6", paddy: "#8cc152" },
  evening: { sky0: "#f08a5d", sky1: "#ffd9a0", far: "#b8725c", mid: "#8d6a52", leaf: "#5d7a45", leaf2: "#4a6238", trunk: "#5e3d2a", wall: "#e0b08a", wall2: "#c98e66", roof: "#9c4f34", thatch: "#b98a4a", road: "#565262", dash: "#f2dcc0", verge: "#94a65a", soil: "#b98a5a", water: "#d98a6a", water2: "#a8604e", cloud: "#ffe3c4", win: "#ffd48a", metal: "#8e8590", sun: "#ffe08a", paddy: "#a5a64a" },
  night: { sky0: "#141c4a", sky1: "#2b3a7a", far: "#22306a", mid: "#26335e", leaf: "#1f3a45", leaf2: "#182e38", trunk: "#2a2230", wall: "#3c4270", wall2: "#323862", roof: "#2a2c52", thatch: "#3a3a58", road: "#24263a", dash: "#9aa0c0", verge: "#22384a", soil: "#30304a", water: "#22407a", water2: "#1a3060", cloud: "#4a5590", win: "#ffe9a8", metal: "#4c5274", sun: "#fff6c9", paddy: "#2a4a4a" },
};
const hex = (c: string): [number, number, number] => {
  const m = /^#([0-9a-f]{6})$/i.exec(c);
  if (m) { const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  const r = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(c.replace(/\s/g, ""));
  return r ? [+r[1], +r[2], +r[3]] : [128, 128, 128];
};
export const mix = (a: string, b: string, k: number) => { const x = hex(a), y = hex(b), q = Math.max(0, Math.min(1, k)); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * q)).join(",")})`; };
/** how much of the sky's haze each layer takes: the far line is pale, the front dark */
const HAZE: Record<LayerName, number> = { sky: 0, far: 0.42, mid: 0.16, near: 0, bed: 0, front: 0 };

type Ctx = { P: Pal; look: TravelLook; layer: LayerName; sec: number; night: boolean; c: (col: string) => string; st: React.SVGProps<SVGElement> };
function ctxFor(P: Pal, look: TravelLook, layer: LayerName, sec: number, night: boolean): Ctx {
  const haze = HAZE[layer];
  const c = (col: string) => { let out = haze ? mix(col, P.sky1, haze) : col; if (layer === "front") out = mix(out, "#000000", 0.25); return look.fill === "pale" ? mix(out, look.paper, 0.5) : out; };
  const outlined = layer !== "far" && layer !== "sky";
  const st = outlined ? { stroke: look.ink, strokeWidth: layer === "mid" ? look.line * 0.75 : look.line, strokeLinejoin: "round" as const, strokeLinecap: "round" as const } : { stroke: "none" };
  return { P, look, layer, sec, night, c, st };
}
const S = (st: Ctx["st"]) => st as React.SVGProps<SVGPathElement>;

// ───────────── the parts ─────────────
/** a rounded rect as a path (for window holes cut with evenodd) */
const rrect = (x: number, y: number, w: number, h: number, r: number) => `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`;

function treeShape(k: Ctx, v: number, big = 1): React.ReactNode {
  const h = (210 + v * 140) * big, r = (90 + v * 40) * big;
  return (
    <g>
      <path d={`M-14 0 L-8 ${-h * 0.55} L8 ${-h * 0.55} L14 0 Z`} fill={k.c(k.P.trunk)} {...S(k.st)} />
      {[[-r * 0.55, -h * 0.62, r * 0.7], [r * 0.5, -h * 0.66, r * 0.68], [0, -h * 0.85, r * 0.82]].map(([x, y, rr], i) => <circle key={i} cx={x} cy={y} r={rr} fill={k.c(i === 2 ? k.P.leaf : k.P.leaf2)} {...(k.st as React.SVGProps<SVGCircleElement>)} />)}
    </g>
  );
}
function palmShape(k: Ctx, v: number): React.ReactNode {
  const h = 300 + v * 160, bend = (v - 0.5) * 60;
  return (
    <g>
      <path d={`M0 0 Q${bend * 0.3} ${-h * 0.5} ${bend} ${-h}`} fill="none" stroke={k.c(k.P.trunk)} strokeWidth={18} strokeLinecap="round" />
      {[-150, -110, -70, -30, 10, 50].map((a) => <path key={a} transform={`translate(${bend} ${-h}) rotate(${a + Math.sin(k.sec * 1.3 + v * 9) * 3})`} d="M0 0 q60 -30 130 10 q-70 -6 -130 -10" fill={k.c(k.P.leaf)} {...S(k.st)} />)}
    </g>
  );
}
function bananaShape(k: Ctx, v: number): React.ReactNode {
  return (
    <g>
      <path d="M-10 0 L-8 -120 L8 -120 L10 0 Z" fill={k.c(k.P.leaf2)} {...S(k.st)} />
      {[-60, -20, 25, 65].map((a, i) => <path key={a} transform={`translate(0 -115) rotate(${a + v * 10})`} d={`M0 0 q30 -${70 + i * 8} 10 -${150 + i * 10} q-40 60 -10 ${150 + i * 10}`} fill={k.c(k.P.leaf)} {...S(k.st)} />)}
    </g>
  );
}
function hutShape(k: Ctx, v: number): React.ReactNode {
  const w = 170 + v * 60, h = 110;
  return (
    <g>
      <rect x={-w / 2} y={-h} width={w} height={h} fill={k.c(k.P.wall2)} {...(k.st as React.SVGProps<SVGRectElement>)} />
      <rect x={-18} y={-70} width={36} height={70} fill={k.c(k.P.trunk)} {...(k.st as React.SVGProps<SVGRectElement>)} />
      <path d={`M${-w / 2 - 26} ${-h} L0 ${-h - 95} L${w / 2 + 26} ${-h} Z`} fill={k.c(v > 0.5 ? k.P.thatch : k.P.metal)} {...S(k.st)} />
    </g>
  );
}
function buildingShape(k: Ctx, v: number, i: number): React.ReactNode {
  const w = 150 + v * 70, h = 260 + ((i * 131) % 5) * 55 + v * 60;
  const cols = 2 + (v > 0.6 ? 1 : 0), rows = Math.floor((h - 60) / 70);
  const wall = [k.P.wall, k.P.wall2, "#c9d6e3", "#e7d3b0"][Math.abs(i) % 4];
  const lit = (r: number, c: number) => (k.night ? rand(i, `${r}.${c}`) < 0.55 : true);
  return (
    <g>
      <rect x={-w / 2} y={-h} width={w} height={h} fill={k.c(k.night ? k.P.wall : wall)} {...(k.st as React.SVGProps<SVGRectElement>)} />
      <rect x={-w / 2 - 6} y={-h - 14} width={w + 12} height={16} fill={k.c(k.P.wall2)} {...(k.st as React.SVGProps<SVGRectElement>)} />
      {[...Array(rows)].map((_, r) => [...Array(cols)].map((__, c) => <rect key={`${r}${c}`} x={-w / 2 + 16 + c * ((w - 32) / cols)} y={-h + 24 + r * 70} width={(w - 32) / cols - 14} height={40} fill={lit(r, c) ? k.c(k.P.win) : k.c(k.P.wall2)} stroke={k.look.ink} strokeWidth={k.layer === "mid" ? 2 : 3} />))}
      {v > 0.45 ? <path d={`M${-w / 2 + 10} ${-h} V${-h - 50} M${-w / 2 + 2} ${-h - 40} H${-w / 2 + 30}`} stroke={k.look.ink} strokeWidth={3} fill="none" /> : null}
    </g>
  );
}
function shopShape(k: Ctx, v: number): React.ReactNode {
  const w = 200, cols = ["#e45b5b", "#f2c14e", "#3fa3d8", "#5bbf7a"], a = cols[Math.floor(v * 4) % 4];
  return (
    <g>
      <rect x={-w / 2} y={-200} width={w} height={200} fill={k.c(k.P.wall)} {...(k.st as React.SVGProps<SVGRectElement>)} />
      <rect x={-w / 2 + 14} y={-190} width={w - 28} height={36} fill={k.c(a)} {...(k.st as React.SVGProps<SVGRectElement>)} />
      {[0, 1, 2, 3, 4].map((j) => <path key={j} d={`M${-w / 2 - 8 + j * 43} -150 h43 l-10 34 h-43 Z`} fill={k.c(j % 2 ? "#ffffff" : a)} {...S(k.st)} />)}
      <rect x={-w / 2 + 20} y={-110} width={w - 40} height={110} fill={k.c(k.night ? k.P.win : k.P.metal)} {...(k.st as React.SVGProps<SVGRectElement>)} />
      {[...Array(5)].map((_, j) => <path key={j} d={`M${-w / 2 + 20} ${-100 + j * 20} h${w - 40}`} stroke={k.look.ink} strokeWidth={2} opacity={0.4} />)}
    </g>
  );
}
function mosqueShape(k: Ctx): React.ReactNode {
  return (
    <g>
      <rect x={-110} y={-170} width={220} height={170} fill={k.c("#f1ece0")} {...(k.st as React.SVGProps<SVGRectElement>)} />
      <path d="M-80 -170 Q-80 -290 0 -300 Q80 -290 80 -170 Z" fill={k.c("#7fbf9a")} {...S(k.st)} />
      <rect x={110} y={-330} width={36} height={330} fill={k.c("#f1ece0")} {...(k.st as React.SVGProps<SVGRectElement>)} />
      <path d="M106 -330 L128 -380 L150 -330 Z" fill={k.c("#7fbf9a")} {...S(k.st)} />
      {[-60, 0, 60].map((x) => <path key={x} d={`M${x - 18} 0 V-70 Q${x} -100 ${x + 18} -70 V0`} fill={k.c(k.P.wall2)} {...S(k.st)} />)}
    </g>
  );
}
function billboardShape(k: Ctx, v: number): React.ReactNode {
  const cols = ["#f2c14e", "#e45b5b", "#3fa3d8", "#9b6bd1"];
  return (
    <g>
      <path d="M-60 0 V-200 M60 0 V-200" stroke={k.c(k.P.metal)} strokeWidth={12} />
      <rect x={-130} y={-330} width={260} height={140} fill={k.c(cols[Math.floor(v * 4) % 4])} {...(k.st as React.SVGProps<SVGRectElement>)} />
      <circle cx={-70} cy={-262} r={40} fill={k.c("#ffffff")} {...(k.st as React.SVGProps<SVGCircleElement>)} />
      {[0, 1, 2].map((j) => <rect key={j} x={-10} y={-300 + j * 32} width={110 - j * 20} height={14} rx={7} fill={k.c("#ffffff")} />)}
    </g>
  );
}
function factoryShape(k: Ctx): React.ReactNode {
  return (
    <g>
      <rect x={-140} y={-150} width={280} height={150} fill={k.c(k.P.wall2)} {...(k.st as React.SVGProps<SVGRectElement>)} />
      <path d="M-140 -150 l46 -50 v50 l46 -50 v50 l46 -50 v50 l46 -50 v50" fill={k.c(k.P.metal)} {...S(k.st)} />
      <rect x={80} y={-340} width={34} height={190} fill={k.c("#b85a4a")} {...(k.st as React.SVGProps<SVGRectElement>)} />
      {[0, 1, 2].map((j) => <circle key={j} cx={97 + j * 26 + Math.sin(k.sec + j) * 8} cy={-370 - j * 36} r={22 + j * 8} fill={k.c("#d9d9d9")} opacity={0.75 - j * 0.2} />)}
    </g>
  );
}
function poleShape(k: Ctx): React.ReactNode {
  return (
    <g>
      <rect x={-9} y={-560} width={18} height={560} fill={k.c(k.P.metal)} {...(k.st as React.SVGProps<SVGRectElement>)} />
      <rect x={-70} y={-540} width={140} height={14} fill={k.c(k.P.metal)} {...(k.st as React.SVGProps<SVGRectElement>)} />
      {[-60, -20, 20, 60].map((x) => <rect key={x} x={x - 5} y={-556} width={10} height={16} fill={k.c("#ffffff")} {...(k.st as React.SVGProps<SVGRectElement>)} />)}
    </g>
  );
}
function stallShape(k: Ctx, v: number): React.ReactNode {
  return (
    <g>
      <rect x={-100} y={-120} width={200} height={120} fill={k.c(k.P.trunk)} {...(k.st as React.SVGProps<SVGRectElement>)} />
      <path d="M-120 -120 L-100 -190 H100 L120 -120 Z" fill={k.c(v > 0.5 ? "#3fa3d8" : "#e45b5b")} {...S(k.st)} />
      <rect x={-80} y={-90} width={160} height={24} fill={k.c(k.P.wall)} {...(k.st as React.SVGProps<SVGRectElement>)} />
      {[-55, -15, 25].map((x) => <path key={x} d={`M${x} -90 h22 l-4 -30 h-14 Z`} fill={k.c(["#f2c14e", "#ffffff", "#9b6bd1"][((x + 55) / 40) | 0])} {...S(k.st)} />)}
      {k.night ? <circle cx={0} cy={-150} r={14} fill="#ffe9a8" /> : null}
    </g>
  );
}
function lampShape(k: Ctx): React.ReactNode {
  return (
    <g>
      <path d="M0 0 V-420 Q0 -460 60 -460" fill="none" stroke={k.c(k.P.metal)} strokeWidth={12} strokeLinecap="round" />
      <path d="M40 -468 h50 l-8 20 h-34 Z" fill={k.c(k.P.metal)} {...S(k.st)} />
      {k.night ? <ellipse cx={65} cy={-380} rx={70} ry={90} fill="#ffe9a8" opacity={0.25} /> : null}
    </g>
  );
}
function signShape(k: Ctx, v: number): React.ReactNode {
  return (
    <g>
      <path d="M-50 0 V-230 M50 0 V-230" stroke={k.c(k.P.metal)} strokeWidth={10} />
      <rect x={-110} y={-330} width={220} height={120} rx={10} fill={k.c(v > 0.5 ? "#2f8f5b" : "#2f6fb0")} {...(k.st as React.SVGProps<SVGRectElement>)} />
      <rect x={-96} y={-318} width={192} height={96} rx={6} fill="none" stroke="#ffffff" strokeWidth={4} />
      {[0, 1].map((j) => <rect key={j} x={-70} y={-300 + j * 40} width={j ? 90 : 140} height={14} rx={7} fill="#ffffff" />)}
      <path d="M70 -258 l16 -10 v20 Z" fill="#ffffff" />
    </g>
  );
}
function fenceShape(k: Ctx): React.ReactNode {
  return <g>{[-80, -40, 0, 40, 80].map((x) => <path key={x} d={`M${x} 0 V-90`} stroke={k.c(k.P.thatch)} strokeWidth={10} strokeLinecap="round" />)}<path d="M-95 -60 H95 M-95 -30 H95" stroke={k.c(k.P.thatch)} strokeWidth={7} /></g>;
}
function cowShape(k: Ctx, v: number): React.ReactNode {
  const body = v > 0.5 ? "#f3efe6" : "#8a5a3c";
  return (
    <g>
      {[-55, -30, 35, 60].map((x) => <rect key={x} x={x - 7} y={-60} width={14} height={60} fill={k.c(body)} {...(k.st as React.SVGProps<SVGRectElement>)} />)}
      <ellipse cx={0} cy={-80} rx={80} ry={40} fill={k.c(body)} {...(k.st as React.SVGProps<SVGEllipseElement>)} />
      <path d="M70 -100 q40 -10 50 20 q-10 26 -40 16 Z" fill={k.c(body)} {...S(k.st)} />
      <path d="M86 -106 l-6 -18 M104 -104 l8 -16" stroke={k.look.ink} strokeWidth={4} />
      <path d={`M-80 -86 q-20 ${10 + Math.sin(k.sec * 3) * 10} -14 40`} stroke={k.look.ink} strokeWidth={4} fill="none" />
    </g>
  );
}
function haystackShape(k: Ctx): React.ReactNode {
  return <g><path d="M-80 0 Q-80 -150 0 -160 Q80 -150 80 0 Z" fill={k.c(k.P.thatch)} {...S(k.st)} /><path d="M0 -160 V-210" stroke={k.c(k.P.trunk)} strokeWidth={8} /></g>;
}
function paddyShape(k: Ctx, v: number): React.ReactNode {
  const w = 260;
  return (
    <g>
      <path d={`M${-w / 2} 0 L${-w / 2 + 20} -40 H${w / 2 - 20} L${w / 2} 0 Z`} fill={k.c(v > 0.7 ? "#c9b45a" : k.P.paddy)} stroke="none" />
      {[...Array(9)].map((_, j) => <path key={j} d={`M${-w / 2 + 20 + j * 28} -4 q4 -30 ${Math.sin(k.sec * 2 + j) * 6} -44`} stroke={k.c(k.P.leaf)} strokeWidth={5} fill="none" strokeLinecap="round" />)}
    </g>
  );
}
function birdShape(k: Ctx, flap: number, size = 1): React.ReactNode {
  const f = Math.sin(flap) * 10 * size;
  return <path d={`M${-20 * size} ${-f} Q${-8 * size} ${-6 * size} 0 0 Q${8 * size} ${-6 * size} ${20 * size} ${-f}`} fill="none" stroke={k.night ? "#cfd6f5" : "#2a2a3a"} strokeWidth={4} strokeLinecap="round" />;
}
function cloudShape(k: Ctx, v: number): React.ReactNode {
  const s = 0.7 + v * 0.7;
  return <g transform={`scale(${s})`} opacity={0.92}><ellipse cx={0} cy={0} rx={120} ry={36} fill={k.c(k.P.cloud)} /><ellipse cx={-50} cy={-24} rx={60} ry={32} fill={k.c(k.P.cloud)} /><ellipse cx={40} cy={-30} rx={70} ry={38} fill={k.c(k.P.cloud)} /></g>;
}
function reedsShape(k: Ctx): React.ReactNode {
  return <g>{[-40, -20, 0, 18, 36].map((x, j) => <path key={x} d={`M${x} 0 q${4 + j * 2} -70 ${Math.sin(k.sec * 1.6 + j) * 10 + (j - 2) * 8} -${120 + j * 14}`} stroke={k.c(k.P.leaf)} strokeWidth={6} fill="none" strokeLinecap="round" />)}</g>;
}
function smallBoat(k: Ctx, v: number, scale = 1): React.ReactNode {
  return (
    <g transform={`scale(${scale})`}>
      <path d="M-150 -30 Q0 40 150 -30 Q60 -6 0 -6 Q-60 -6 -150 -30 Z" fill={k.c(v > 0.5 ? "#7a4a2a" : "#3d3a4a")} {...S(k.st)} />
      {v > 0.4 ? <path d="M0 -12 V-190 Q70 -110 50 -20 Z" fill={k.c("#f4ecd8")} {...S(k.st)} /> : <path d="M-60 -12 Q-20 -80 30 -12 Z" fill={k.c(k.P.thatch)} {...S(k.st)} />}
    </g>
  );
}
function smallLaunch(k: Ctx, scale = 1): React.ReactNode {
  return (
    <g transform={`scale(${scale})`}>
      <path d="M-220 -40 H230 L200 10 H-200 Z" fill={k.c("#f1f1f1")} {...S(k.st)} />
      <rect x={-170} y={-110} width={330} height={70} fill={k.c("#3f86c0")} {...(k.st as React.SVGProps<SVGRectElement>)} />
      <rect x={-120} y={-160} width={220} height={50} fill={k.c("#f1f1f1")} {...(k.st as React.SVGProps<SVGRectElement>)} />
      <rect x={60} y={-210} width={30} height={50} fill={k.c("#e45b5b")} {...(k.st as React.SVGProps<SVGRectElement>)} />
      {[...Array(6)].map((_, j) => <rect key={j} x={-150 + j * 50} y={-96} width={30} height={30} fill={k.c(k.P.win)} />)}
    </g>
  );
}

/** one item of a layer, drawn at its base point (the caller translates) */
function drawItem(it: TravelItem, k: Ctx): React.ReactNode {
  const own = k.look.item?.(it); if (own !== undefined) return <g data-own="1">{own}</g>;
  switch (it.kind) {
    // the far line: silhouettes only, pale with haze
    case "skyline": return <g>{[0, 1, 2].map((j) => { const w = 70 + rand(it.i, `w${j}`) * 60, h = 140 + rand(it.i, `h${j}`) * 260; return <rect key={j} x={-120 + j * 80} y={-h} width={w} height={h + 4} fill={k.c(j % 2 ? k.P.far : k.P.mid)} />; })}</g>;
    case "tower": return <g><rect x={-30} y={-420} width={60} height={424} fill={k.c(k.P.mid)} /><path d="M0 -420 V-480" stroke={k.c(k.P.mid)} strokeWidth={6} /></g>;
    case "treeline": return <g>{[-90, -30, 30, 90].map((x, j) => <circle key={x} cx={x} cy={-50 - rand(it.i, `t${j}`) * 50} r={70 + rand(it.i, `r${j}`) * 30} fill={k.c(j % 2 ? k.P.far : k.P.mid)} />)}</g>;
    case "hill": return <path d={`M-260 4 Q-100 ${-200 - it.v * 160} 0 ${-150 - it.v * 100} Q120 ${-210 - it.v * 80} 260 4 Z`} fill={k.c(k.P.far)} />;
    case "flat": case "sea": case "fields": return null;
    // the middle distance and the roadside
    case "building": return buildingShape(k, it.v, it.i);
    case "shop": return shopShape(k, it.v);
    case "mosque": return mosqueShape(k);
    case "billboard": return billboardShape(k, it.v);
    case "hut": return hutShape(k, it.v);
    case "palm": return palmShape(k, it.v);
    case "banana": return bananaShape(k, it.v);
    case "tree": return treeShape(k, it.v, it.layer === "front" ? 2.2 : 1);
    case "bush": return <g>{[-40, 0, 40].map((x, j) => <circle key={x} cx={x} cy={-30 - (j === 1 ? 20 : 0)} r={42} fill={k.c(j === 1 ? k.P.leaf : k.P.leaf2)} {...(k.st as React.SVGProps<SVGCircleElement>)} />)}</g>;
    case "pond": return <ellipse cx={0} cy={-10} rx={130} ry={22} fill={k.c(k.P.water)} {...(k.st as React.SVGProps<SVGEllipseElement>)} />;
    case "haystack": return haystackShape(k);
    case "paddy": return paddyShape(k, it.v);
    case "egret": return <g><ellipse cx={0} cy={-40} rx={22} ry={14} fill="#ffffff" stroke={k.look.ink} strokeWidth={3} /><path d="M14 -46 q10 -30 22 -30 l18 6" stroke={k.look.ink} strokeWidth={3} fill="none" /><path d="M-4 -28 v28 M6 -28 v28" stroke={k.look.ink} strokeWidth={3} /></g>;
    case "factory": return factoryShape(k);
    case "boat": return smallBoat(k, it.v, 0.7);
    case "launch": return smallLaunch(k, 0.55);
    case "netpole": return <g><path d="M-40 10 V-160 M40 10 V-160" stroke={k.c(k.P.trunk)} strokeWidth={8} /><path d="M-40 -150 Q0 -60 40 -150" fill="none" stroke={k.look.ink} strokeWidth={2} strokeDasharray="6 6" /></g>;
    // a pole flashing past right in front of the lens: thin and half seen, so it never hides the riders
    case "pole": return it.layer === "front" ? <rect x={-11} y={-H} width={22} height={H} fill={k.c(k.P.metal)} opacity={0.5} /> : poleShape(k);
    case "stall": return stallShape(k, it.v);
    case "lamp": return lampShape(k);
    case "sign": return signShape(k, it.v);
    case "kmpost": return <g><rect x={-22} y={-90} width={44} height={90} rx={16} fill={k.c("#f4f1e6")} {...(k.st as React.SVGProps<SVGRectElement>)} /><path d="M-22 -70 Q0 -100 22 -70 V-62 H-22 Z" fill={k.c("#e45b5b")} /></g>;
    case "fence": return fenceShape(k);
    case "cow": return cowShape(k, it.v);
    case "scarecrow": return <g><path d="M0 0 V-200 M-60 -150 H60" stroke={k.c(k.P.trunk)} strokeWidth={10} strokeLinecap="round" /><circle cx={0} cy={-214} r={24} fill={k.c(k.P.thatch)} {...(k.st as React.SVGProps<SVGCircleElement>)} /><path d="M-40 -170 H40 L30 -100 H-30 Z" fill={k.c("#e45b5b")} {...S(k.st)} /></g>;
    case "reeds": return reedsShape(k);
    case "post": return <rect x={-10} y={-110} width={20} height={130} fill={k.c(k.P.trunk)} {...(k.st as React.SVGProps<SVGRectElement>)} />;
    case "grass": return <g>{[-60, -30, 0, 30, 60].map((x, j) => <path key={x} d={`M${x} 0 q${(j - 2) * 6} -80 ${(j - 2) * 22} -${150 + (j % 2) * 40}`} stroke={k.c(k.P.leaf2)} strokeWidth={14} fill="none" strokeLinecap="round" />)}</g>;
    case "gate": return <g><rect x={-170} y={-300} width={40} height={300} fill={k.c(k.P.wall2)} {...(k.st as React.SVGProps<SVGRectElement>)} /><rect x={130} y={-300} width={40} height={300} fill={k.c(k.P.wall2)} {...(k.st as React.SVGProps<SVGRectElement>)} /><path d="M-190 -300 Q0 -400 190 -300 V-260 Q0 -360 -190 -260 Z" fill={k.c("#e45b5b")} {...S(k.st)} /></g>;
    case "ghat": return <g><path d="M-160 -60 H160" stroke={k.c(k.P.trunk)} strokeWidth={22} />{[-140, -70, 0, 70, 140].map((x) => <path key={x} d={`M${x} -60 V40`} stroke={k.c(k.P.trunk)} strokeWidth={12} />)}<path d="M-160 -60 L-220 -10" stroke={k.c(k.P.trunk)} strokeWidth={16} /></g>;
    case "bridge": return <g><path d="M-200 0 V-70 H200 V0" fill="none" stroke={k.c(k.P.metal)} strokeWidth={10} />{[-150, -75, 0, 75, 150].map((x) => <path key={x} d={`M${x} 0 V-70`} stroke={k.c(k.P.metal)} strokeWidth={8} />)}</g>;
    case "cloud": return cloudShape(k, it.v);
    case "birds": return <g>{[0, 1, 2].map((j) => <g key={j} transform={`translate(${j * 40 - 40} ${j % 2 ? 18 : 0})`}>{birdShape(k, k.sec * 9 + j * 2)}</g>)}</g>;
    default: return null;
  }
}

// ───────────── vehicles (the other lane, and the carrier itself) ─────────────
const wheel = (k: Ctx, x: number, y: number, r: number, turn: number) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={r} fill={k.c("#2b2b33")} {...(k.st as React.SVGProps<SVGCircleElement>)} />
    <circle r={r * 0.72} fill={k.c(k.P.metal)} stroke={k.look.ink} strokeWidth={2} />
    <g transform={`rotate(${((turn / r) * 180) / Math.PI})`}>{[0, 45, 90, 135].map((a) => <path key={a} transform={`rotate(${a})`} d={`M${-r * 0.7} 0 H${r * 0.7}`} stroke={k.look.ink} strokeWidth={3} />)}</g>
    <circle r={r * 0.14} fill={k.look.ink} />
  </g>
);
/** a crank with its chainring, two arms and two pedals, turned with the distance rolled (ride.ts crankPhase) */
const crank = (k: Ctx, x: number, y: number, r: number, turn: number) => {
  const [n, f] = pedalsAt({ x, y, r }, crankPhase(turn));
  const pedal = (p: { x: number; y: number }, key: string) => <rect key={key} x={p.x - 13} y={p.y - 4} width={26} height={8} rx={3} fill={k.c("#2b2b33")} {...(k.st as React.SVGProps<SVGRectElement>)} />;
  return (
    <g>
      <path d={`M${f.x} ${f.y} L${x} ${y}`} stroke={k.c(k.P.metal)} strokeWidth={7} strokeLinecap="round" />{pedal(f, "f")}
      <circle cx={x} cy={y} r={r * 0.62} fill="none" stroke={k.look.ink} strokeWidth={5} />
      <path d={`M${x} ${y} L${n.x} ${n.y}`} stroke={k.c(k.P.metal)} strokeWidth={8} strokeLinecap="round" />{pedal(n, "n")}
    </g>
  );
};
const BUS_COLS = ["#2f8f6b", "#d94a4a", "#2f6fb0", "#e39a2f"];
/** a vehicle facing right, base (ground) at 0,0; `turn` is the distance rolled (wheels spin by it) */
export function drawVehicle(kind: string, k: Ctx, turn: number, v = 0.5, /** cut to its driver (figure/ride.ts measured) */ geo?: Travel["geo"]): React.ReactNode {
  const cr = geo?.crank ?? (kind === "cycle" ? { x: -10, y: -88, r: 30 } : { x: 150, y: -102, r: 28 }), bx = geo?.bar ? geo.bar.x - (CARRIER_RIDE[kind as Travel["carrier"]]?.bar?.x ?? geo.bar.x) : 0;
  switch (kind) {
    case "rickshaw": return (
      <g>
        {wheel(k, -60, -95, 95, turn)}{wheel(k, 285, -70, 70, turn)}
        {/* the footboard in front of the bench */}
        <path d="M30 -158 L66 -108 H128 V-94 H52 L8 -146 Z" fill={k.c("#8a5a34")} {...S(k.st)} />
        <path d="M-150 -170 H40 L60 -140 H-140 Z" fill={k.c("#3fa3d8")} {...S(k.st)} />
        <path d="M-150 -170 L-160 -260 H20 L40 -170" fill={k.c("#e45b5b")} {...S(k.st)} />
        <path d="M-170 -260 Q-150 -420 10 -400 Q60 -380 70 -300 L20 -260 Z" fill={k.c("#2f2f6a")} {...S(k.st)} />
        {[0, 1, 2].map((j) => <path key={j} d={`M${-150 + j * 18} ${-280 - j * 30} Q${-50} ${-330 - j * 28} ${40 - j * 6} ${-300 - j * 12}`} fill="none" stroke={k.c(["#f2c14e", "#5bbf7a", "#ffffff"][j])} strokeWidth={6} />)}
        <circle cx={-100} cy={-215} r={16} fill={k.c("#f2c14e")} {...(k.st as React.SVGProps<SVGCircleElement>)} />
        {/* the chain from the crank back to the axle, then the puller's bicycle front: frame, saddle, fork, handlebar */}
        <path d={`M150 ${cr.y} L-60 -95`} stroke={k.look.ink} strokeWidth={3} strokeDasharray="7 5" />
        <path d={`M40 -150 L150 ${cr.y} L172 -226 M150 ${cr.y} L262 -222 M172 -218 L262 -226 L285 -70 M262 -226 L${268 + bx} -282 L${246 + bx} -277`} fill="none" stroke={k.c("#2b2b33")} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M146 -234 H202" stroke={k.look.ink} strokeWidth={13} strokeLinecap="round" />
        {crank(k, 150, cr.y, cr.r, turn)}
      </g>
    );
    case "cycle": return (
      <g>
        {wheel(k, -126, -104, 104, turn)}{wheel(k, 176, -104, 104, turn)}
        <path d={`M-126 -104 L-10 ${cr.y} L72 -206 L-46 -196 Z M-46 -196 L-10 ${cr.y} M72 -206 L176 -104 M-46 -196 L-60 -225`} fill="none" stroke={k.c("#d94a4a")} strokeWidth={10} strokeLinejoin="round" strokeLinecap="round" />
        {/* the stem goes up in front of the hands and the bar comes back through them, its grip sticking out behind: seen past a fist, however big */}
        <path d={`M72 -206 L${118 + bx} -282`} stroke={k.c("#d94a4a")} strokeWidth={10} strokeLinecap="round" fill="none" /><path d={`M${118 + bx} -282 Q${160 + bx} -296 ${156 + bx} -270 Q${148 + bx} -250 ${56 + bx} -254`} fill="none" stroke={k.c("#2b2b33")} strokeWidth={10} strokeLinejoin="round" strokeLinecap="round" /><path d={`M${74 + bx} -254 h-24`} stroke={k.look.ink} strokeWidth={15} strokeLinecap="round" />
        <path d="M-85 -232 h50" stroke={k.look.ink} strokeWidth={12} strokeLinecap="round" />
        {/* the rack over the back wheel, on its two stays: whoever comes along sits on it */}
        <path d="M-226 -222 H-74 M-214 -220 L-126 -104 M-160 -220 L-126 -104" fill="none" stroke={k.c(k.P.metal)} strokeWidth={8} strokeLinecap="round" />
        <path d="M-216 -229 H-116" stroke={k.look.ink} strokeWidth={11} strokeLinecap="round" />
        <path d={`M-10 ${cr.y} L-126 -104`} stroke={k.look.ink} strokeWidth={3} strokeDasharray="7 5" />
        {crank(k, -10, cr.y, cr.r, turn)}
      </g>
    );
    case "motorbike": return (
      <g>
        {wheel(k, -140, -68, 68, turn)}{wheel(k, 160, -68, 68, turn)}
        <path d="M160 -68 L104 -232" fill="none" stroke={k.c(k.P.metal)} strokeWidth={11} strokeLinecap="round" />
        <path d="M-140 -68 L-30 -96 L70 -150" fill="none" stroke={k.c("#2b2b33")} strokeWidth={12} strokeLinecap="round" />
        <path d="M-44 -128 H52 L36 -58 H-34 Z" fill={k.c(k.P.metal)} {...S(k.st)} />
        <path d="M-40 -58 H-190" stroke={k.c(k.P.metal)} strokeWidth={13} strokeLinecap="round" />
        <path d="M0 -168 Q20 -214 74 -208 L112 -176 L70 -140 H6 Z" fill={k.c("#c8382c")} {...S(k.st)} />
        <path d="M-186 -172 Q-90 -190 10 -166 L4 -142 H-170 Z" fill={k.c("#2b2b33")} {...S(k.st)} />
        <path d="M-206 -140 Q-140 -156 -84 -110" fill="none" stroke={k.c("#c8382c")} strokeWidth={13} strokeLinecap="round" />
        {bx ? <path d={`M104 -232 L${100 + bx} -246`} stroke={k.c("#2b2b33")} strokeWidth={9} strokeLinecap="round" /> : null}
        <path d={`M${106 + bx} ${bx ? -246 : -236} L${88 + bx} -252`} stroke={k.look.ink} strokeWidth={12} strokeLinecap="round" />
        {geo?.rest ? <path d={`M${geo.rest.x - 26} ${geo.rest.y + 9} H${geo.rest.x + 16}`} stroke={k.look.ink} strokeWidth={10} strokeLinecap="round" /> : null}
        <circle cx={128} cy={-206} r={19} fill={k.c("#ffe08a")} {...(k.st as React.SVGProps<SVGCircleElement>)} />
      </g>
    );
    case "cng": return (
      <g>
        {wheel(k, -120, -55, 55, turn)}{wheel(k, 160, -55, 55, turn)}
        <path d="M-190 -60 V-250 Q-190 -300 -120 -300 H120 Q200 -300 215 -200 L230 -60 Z" fill={k.c("#2f9a5a")} {...S(k.st)} />
        <path d="M-150 -260 H110 V-150 H-150 Z" fill="none" stroke={k.look.ink} strokeWidth={3} />
        {[...Array(6)].map((_, j) => <path key={j} d={`M${-150 + j * 52} -260 V-150`} stroke={k.look.ink} strokeWidth={3} />)}
        <path d="M130 -260 Q190 -250 200 -160 H130 Z" fill={k.c(k.P.win)} {...S(k.st)} />
        <rect x={-190} y={-110} width={420} height={22} fill={k.c("#f2c14e")} />
      </g>
    );
    case "car": return (
      <g>
        <path d="M-210 -60 V-120 Q-200 -150 -150 -150 L-90 -230 H90 L150 -150 Q210 -145 215 -110 V-60 Z" fill={k.c(["#e45b5b", "#f4f1e6", "#3fa3d8", "#2b2b33"][Math.floor(v * 4) % 4])} {...S(k.st)} />
        <path d="M-80 -215 H-5 V-155 H-130 Z M10 -215 H82 L125 -155 H10 Z" fill={k.c(k.P.win)} {...S(k.st)} />
        {wheel(k, -130, -60, 55, turn)}{wheel(k, 135, -60, 55, turn)}
      </g>
    );
    case "bus": case "truck": {
      const col = BUS_COLS[Math.floor(v * 4) % 4];
      return kind === "truck" ? (
        <g>
          <rect x={-330} y={-330} width={460} height={260} fill={k.c("#e39a2f")} {...(k.st as React.SVGProps<SVGRectElement>)} />
          {[0, 1, 2].map((j) => <path key={j} d={`M-320 ${-300 + j * 70} h440`} stroke={k.c("#d94a4a")} strokeWidth={14} />)}
          <path d="M140 -70 V-280 H250 L320 -180 V-70 Z" fill={k.c("#2f6fb0")} {...S(k.st)} />
          <path d="M160 -260 H240 L290 -190 H160 Z" fill={k.c(k.P.win)} {...S(k.st)} />
          {wheel(k, -230, -60, 60, turn)}{wheel(k, -90, -60, 60, turn)}{wheel(k, 230, -60, 60, turn)}
        </g>
      ) : (
        <g>
          <rect x={-450} y={-440} width={900} height={370} rx={36} fill={k.c(col)} {...(k.st as React.SVGProps<SVGRectElement>)} />
          <rect x={-450} y={-190} width={900} height={30} fill={k.c("#f2c14e")} />
          <path d="M-450 -150 h900" stroke={k.c("#ffffff")} strokeWidth={8} />
          {[...Array(6)].map((_, j) => <rect key={j} x={-420 + j * 130} y={-400} width={110} height={150} rx={10} fill={k.c(k.night ? k.P.win : k.P.win)} {...(k.st as React.SVGProps<SVGRectElement>)} />)}
          <path d="M360 -400 H425 Q445 -400 445 -370 V-200 H360 Z" fill={k.c(k.P.win)} {...S(k.st)} />
          {wheel(k, -300, -70, 72, turn)}{wheel(k, 300, -70, 72, turn)}
        </g>
      );
    }
    case "train": return (
      <g>
        {[-1, 0, 1].map((c) => {
          const x0 = c * 1060 - 520;
          return (
            <g key={c}>
              <rect x={x0} y={-520} width={1040} height={420} rx={24} fill={k.c("#2f6f5b")} {...(k.st as React.SVGProps<SVGRectElement>)} />
              <rect x={x0} y={-200} width={1040} height={26} fill={k.c("#f2c14e")} />
              {[...Array(7)].map((_, j) => <rect key={j} x={x0 + 40 + j * 140} y={-470} width={100} height={130} rx={12} fill={k.c(k.P.win)} {...(k.st as React.SVGProps<SVGRectElement>)} />)}
              {[x0 + 200, x0 + 300, x0 + 740, x0 + 840].map((x) => <g key={x}>{wheel(k, x, -50, 48, turn)}</g>)}
              <rect x={x0 + 1040} y={-260} width={20} height={40} fill={k.c(k.P.metal)} />
            </g>
          );
        })}
      </g>
    );
    case "boat": return (
      <g>
        <path d="M-360 -90 Q-300 30 0 30 Q300 30 360 -110 Q200 -50 0 -50 Q-200 -50 -360 -90 Z" fill={k.c("#7a4a2a")} {...S(k.st)} />
        <path d="M-330 -80 Q0 -30 340 -100" fill="none" stroke={k.c("#f2c14e")} strokeWidth={8} />
        <path d="M-200 -52 Q-160 -250 30 -250 Q140 -250 160 -52 Z" fill={k.c(k.P.thatch)} {...S(k.st)} />
        {[-140, -80, -20, 40, 100].map((x) => <path key={x} d={`M${x} -60 Q${x + 10} -200 ${x + 30} -240`} fill="none" stroke={k.c(k.P.trunk)} strokeWidth={3} />)}
        {/* the steering oar trails at the stern */}
        <path d="M-200 -330 L-430 70" stroke={k.c(k.P.trunk)} strokeWidth={10} strokeLinecap="round" />
      </g>
    );
    case "launch": return (
      <g>
        <path d="M-560 -120 H580 L520 30 H-520 Z" fill={k.c("#f1f1f1")} {...S(k.st)} />
        <rect x={-560} y={-60} width={1140} height={24} fill={k.c("#d94a4a")} />
        <rect x={-500} y={-420} width={960} height={300} fill="none" stroke={k.look.ink} strokeWidth={k.look.line} />
        {[-500, -260, -20, 220, 460].map((x) => <rect key={x} x={x - 8} y={-420} width={16} height={300} fill={k.c(k.P.metal)} />)}
        <path d="M-500 -200 H460" stroke={k.c(k.P.metal)} strokeWidth={8} />
        <rect x={-520} y={-460} width={1000} height={44} fill={k.c("#3f86c0")} {...(k.st as React.SVGProps<SVGRectElement>)} />
        <rect x={-300} y={-620} width={600} height={160} fill={k.c("#f1f1f1")} {...(k.st as React.SVGProps<SVGRectElement>)} />
        {[...Array(6)].map((_, j) => <rect key={j} x={-270 + j * 95} y={-590} width={60} height={60} rx={8} fill={k.c(k.P.win)} />)}
        <rect x={180} y={-720} width={60} height={100} fill={k.c("#e45b5b")} {...(k.st as React.SVGProps<SVGRectElement>)} />
      </g>
    );
    case "plane": return (
      <g>
        <path d="M-300 -40 Q-300 -90 -200 -90 H260 Q330 -80 340 -40 Q330 0 260 6 H-200 Q-300 6 -300 -40 Z" fill={k.c("#f4f4f4")} {...S(k.st)} />
        <path d="M-240 -88 L-300 -190 H-250 L-150 -88 Z M-40 -20 L-140 100 H-80 L60 -20 Z" fill={k.c("#3f86c0")} {...S(k.st)} />
        {[...Array(9)].map((_, j) => <circle key={j} cx={-150 + j * 40} cy={-55} r={9} fill={k.c(k.P.win)} />)}
      </g>
    );
    default: return null;
  }
}

// ───────────── the world ─────────────
/** `overcast`: the shot's weather is rain, a storm or fog, so the sky has no sun, moon or stars, only cloud */
export type TravelProps = { travel: Travel; t: number; durSec: number; seed: number; look?: TravelLook; uid?: string; overcast?: boolean };

function Sky({ P, uid, night, light, overcast }: { P: Pal; uid: string; night: boolean; light: TravelLight; overcast?: boolean }) {
  return (
    <g>
      <defs><linearGradient id={`${uid}trsky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.sky0} /><stop offset="1" stopColor={P.sky1} /></linearGradient></defs>
      <rect x={0} y={0} width={W} height={FLOOR + 40} fill={`url(#${uid}trsky)`} />
      {/* in rain or a storm the sun, the moon and the stars are behind a low grey lid of cloud */}
      {overcast ? <g opacity={0.85}>{[...Array(7)].map((_, i) => <ellipse key={i} cx={(i * 190) % (W + 200) - 60} cy={120 + (i % 3) * 70} rx={260} ry={110} fill={night ? P.cloud : "#b4b9c4"} opacity={0.75} />)}<rect x={0} y={0} width={W} height={FLOOR + 40} fill="#5a6070" opacity={night ? 0.25 : 0.35} style={{ mixBlendMode: "multiply" }} /></g>
        : night ? <g><circle cx={830} cy={250} r={70} fill={P.sun} /><circle cx={862} cy={232} r={62} fill={P.sky0} />{[...Array(24)].map((_, i) => <circle key={i} cx={(i * 211) % W} cy={60 + ((i * 137) % 700)} r={i % 3 ? 3 : 5} fill="#fff" opacity={0.7} />)}</g>
        : <circle cx={850} cy={light === "evening" ? 760 : 260} r={84} fill={P.sun} />}
    </g>
  );
}

/** the bed: the band the carrier runs on, drawn from its scroll phase so it tiles without a seam */
/** the colours of a light and one thing of the roadside, base at (0, 0): for the road that is seen through a lens (world/kits/road.tsx) */
export const roadPalette = (light: TravelLight): Record<string, string> => PAL[light] ?? PAL.day;
export const roadsideArt = (it: TravelItem, light: TravelLight, look: TravelLook, sec: number): React.ReactNode => drawItem(it, ctxFor(PAL[light] ?? PAL.day, look, it.layer, sec, light === "night"));

function BedBand({ bed, now, k, dir, roof }: { bed: Bed; now: TravelNow; k: Ctx; dir: 1 | -1; roof?: boolean }) {
  const per = BED_PERIOD[bed], ph = bedPhase(now, bed) * dir;
  const reps = Math.ceil(W / per) + 2;
  const xs = [...Array(reps)].map((_, j) => j * per - ph - per);
  const P = k.P;
  if (bed === "water") return (
    <g>
      <rect x={0} y={LAYERS.mid.y - 10} width={W} height={FLOOR + 160 - LAYERS.mid.y} fill={k.c(P.verge)} />
      <rect x={0} y={FLOOR + 150} width={W} height={H - FLOOR - 150} fill={k.c(P.water)} />
      <rect x={0} y={GROUND_Y + 40} width={W} height={H - GROUND_Y} fill={k.c(P.water2)} opacity={0.6} />
      {[0, 1, 2, 3].map((row) => { const f = 0.45 + row * 0.25, off = (((now.offset.bed * f) % per) + per) % per * dir; return <g key={row}>{[...Array(reps)].map((_, j) => <path key={j} d={`M${j * per - off - per + (row % 2) * 90} ${FLOOR + 190 + row * 120} q30 -12 60 0 q30 12 60 0`} stroke={k.c("#ffffff")} strokeWidth={4 + row} fill="none" opacity={0.55} />)}</g>; })}
    </g>
  );
  if (bed === "rail") return (
    <g>
      <rect x={0} y={LAYERS.mid.y - 10} width={W} height={H} fill={k.c(P.verge)} />
      <path d={`M0 ${GROUND_Y - 30} H${W} V${GROUND_Y + 80} H0 Z`} fill={k.c("#8a8378")} />
      {xs.map((x, j) => <rect key={j} x={x} y={GROUND_Y - 12} width={per * 0.45} height={22} fill={k.c(P.trunk)} />)}
      <path d={`M0 ${GROUND_Y - 14} H${W} M0 ${GROUND_Y + 2} H${W}`} stroke={k.c(P.metal)} strokeWidth={8} />
      {[...Array(18)].map((_, j) => { const x = ((j * 157 - now.offset.bed * 1.15 * dir) % W + W) % W; return <ellipse key={j} cx={x} cy={GROUND_Y + 140 + (j % 4) * 50} rx={20} ry={6} fill={k.c(P.leaf2)} />; })}
    </g>
  );
  if (bed === "air") return null;
  // road or path: verge, tarmac or dirt with scrolling marks, the near shoulder with pebbles
  const top = LAYERS.bed.y, road = bed === "road";
  // a flat roof: a low wall at its edge, bare slabs with their joints going by, nothing that grows
  if (roof) { const slab = mix(P.wall, "#8b8d94", 0.45), joint = mix(slab, "#000000", 0.22), wall = mix(slab, "#ffffff", 0.22), wide = per * 2; return (
    <g>
      <rect x={0} y={top - 34} width={W} height={H - top + 34} fill={k.c(slab)} />
      <rect x={0} y={top - 74} width={W} height={56} fill={k.c(wall)} /><path d={`M0 ${top - 74} H${W} M0 ${top - 18} H${W}`} stroke={k.c(joint)} strokeWidth={6} />
      {[GROUND_Y - 40, GROUND_Y + 90, GROUND_Y + 300].map((y) => <path key={y} d={`M0 ${y} H${W}`} stroke={k.c(joint)} strokeWidth={5} opacity={0.7} />)}
      {[...Array(Math.ceil(W / wide) + 3)].map((_, j) => { const x = (j - 1) * wide - (((now.offset.bed % wide) + wide) % wide) * dir; return <path key={j} d={`M${x + 70} ${top - 18} L${x} ${GROUND_Y + 90} L${x - 120} ${H}`} stroke={k.c(joint)} strokeWidth={5} fill="none" opacity={0.7} />; })}
    </g>
  ); }
  return (
    <g>
      <rect x={0} y={LAYERS.mid.y - 10} width={W} height={top - LAYERS.mid.y + 20} fill={k.c(P.verge)} />
      <rect x={0} y={top} width={W} height={GROUND_Y - top + 60} fill={k.c(road ? P.road : P.soil)} />
      {road ? <path d={`M0 ${top + 8} H${W} M0 ${GROUND_Y + 52} H${W}`} stroke={k.c(P.dash)} strokeWidth={6} /> : null}
      {road ? xs.map((x, j) => <rect key={j} x={x} y={LANE_Y + 50} width={per * 0.5} height={12} fill={k.c(P.dash)} />) : xs.map((x, j) => <ellipse key={j} cx={x + 40} cy={top + 90 + (j % 3) * 50} rx={26} ry={6} fill={k.c(mix(P.soil, "#000000", 0.15))} />)}
      <rect x={0} y={GROUND_Y + 60} width={W} height={H - GROUND_Y} fill={k.c(P.soil)} />
      {xs.map((x, j) => <g key={j}><ellipse cx={x + 60} cy={GROUND_Y + 120 + (j % 3) * 40} rx={18} ry={6} fill={k.c(mix(P.soil, "#000000", 0.2))} /><path d={`M${x + 150} ${GROUND_Y + 210} q4 -30 12 -40 M${x + 160} ${GROUND_Y + 210} q6 -24 22 -30`} stroke={k.c(P.leaf2)} strokeWidth={5} fill="none" /></g>)}
    </g>
  );
}

/**
 * The travelling world. `part`: "back" draws everything behind the carrier (sky to the other lane), "front" only
 * the layer that passes in front of everyone, "all" both (no carrier between them). Drawing order within a layer
 * is by cell, so it is the same every frame.
 */
export const TravelWorld: React.FC<TravelProps & { part?: "back" | "front" | "all" }> = ({ travel, t, durSec, seed, look = TRAVEL_LOOKS.flat, uid = "tr", part = "all", overcast }) => {
  const now = travelAt(travel, t, durSec, seed);
  const P = PAL[travel.light] ?? PAL.day, night = travel.light === "night", sec = t * durSec;
  const k = (layer: LayerName) => ctxFor(P, look, layer, sec, night);
  const at = (it: TravelItem) => `translate(${it.x.toFixed(1)} ${(it.y + (it.sink ?? 0)).toFixed(1)}) scale(${it.s.toFixed(3)})`;
  const items = (layer: LayerName) => now.items.filter((it) => it.layer === layer);
  const fast = now.speed * LAYERS.front.factor > 1400;
  const blurId = `${uid}trblur`;
  const front = (
    <g filter={fast ? `url(#${blurId})` : undefined}>
      {items("front").map((it) => <g key={`f${it.i}`} transform={at(it)}>{drawItem(it, k("front"))}</g>)}
    </g>
  );
  if (part === "front") return <g><defs><filter id={blurId} x="-50%" y="-10%" width="200%" height="120%"><feGaussianBlur stdDeviation="14 0" /></filter></defs>{front}</g>;
  if (travel.through[0] === "sky" || now.bed === "air") return <g><AerialWorld travel={travel} t={t} durSec={durSec} seed={seed} look={look} uid={uid} />{part === "all" ? front : null}</g>;
  const kf = k("far"), km = k("mid"), kn = k("near");
  // the near poles carry wires: a sagging line from each pole to the next one along
  const poles = items("near").filter((it) => it.kind === "pole").sort((a, b) => a.x - b.x);
  return (
    <g>
      <defs><filter id={blurId} x="-50%" y="-10%" width="200%" height="120%"><feGaussianBlur stdDeviation="14 0" /></filter></defs>
      <Sky P={P} uid={uid} night={night} light={travel.light} overcast={overcast} />
      {items("sky").map((it) => <g key={`s${it.i}`} transform={`translate(${it.x.toFixed(1)} ${it.y.toFixed(1)})`}>{drawItem(it, k("sky"))}</g>)}
      {/* the far line's ground, then its silhouettes; a sea or a river region lays its water first */}
      <rect x={0} y={HORIZON - 6} width={W} height={LAYERS.mid.y - HORIZON + 20} fill={kf.c(P.far)} />
      {items("far").map((it) => it.kind === "sea" ? <rect key={`w${it.i}`} x={it.x - LAYERS.far.cell / 2 - 2} y={HORIZON - 30} width={LAYERS.far.cell + 4} height={60} fill={kf.c(P.water)} /> : null)}
      {items("far").map((it) => <g key={`a${it.i}`} transform={at(it)}>{drawItem(it, kf)}</g>)}
      {/* a region with water in the middle distance (a river, the sea) draws its band cell by cell, so it ends where the region does */}
      <MidWater now={now} k={km} travel={travel} durSec={durSec} />
      {items("mid").map((it) => <g key={`m${it.i}`} transform={at(it)}>{drawItem(it, km)}</g>)}
      <BedBand bed={now.bed} now={now} k={kn} dir={travel.dir} roof={travel.through[0] === "roofs"} />
      {poles.slice(1).map((b, j) => { const a = poles[j]; const y = (p: TravelItem) => p.y - 548 * p.s; return <path key={`w${b.i}`} d={`M${a.x} ${y(a)} Q${(a.x + b.x) / 2} ${(y(a) + y(b)) / 2 + 40} ${b.x} ${y(b)} M${a.x} ${y(a) + 10} Q${(a.x + b.x) / 2} ${(y(a) + y(b)) / 2 + 52} ${b.x} ${y(b) + 10}`} fill="none" stroke={look.ink} strokeWidth={2} opacity={0.7} />; })}
      {items("near").map((it) => <g key={`n${it.i}`} transform={`translate(${it.x.toFixed(1)} ${(now.bed === "water" ? FLOOR + 160 : it.y).toFixed(1)}) scale(${it.s.toFixed(3)})`}>{drawItem(it, kn)}</g>)}
      {now.others.map((o) => <OtherOne key={`o${o.k}`} o={o} k={kn} turn={now.dist} />)}
      {part === "all" ? front : null}
    </g>
  );
};

/** the river or the sea in the middle distance, cell by cell where the region has water */
function MidWater({ now, k, travel, durSec }: { now: TravelNow; k: Ctx; travel: Travel; durSec: number }) {
  const cell = LAYERS.mid.cell, off = now.offset.mid;
  const first = Math.floor((off - 300) / cell), last = Math.floor((off + W + 300) / cell);
  // the same region rule as the items (travel.ts regionOfCell), so the water ends where the bank's parts change
  const wet = (i: number) => { const r = regionOfCell(travel, "mid", i, durSec); return r === "river" || r === "beach"; };
  const out: React.ReactNode[] = [];
  for (let i = first; i <= last; i++) {
    if (!wet(i)) continue;
    const sx = i * cell - off, x = travel.dir === 1 ? sx : W - sx - cell;
    out.push(<rect key={i} x={x - 1} y={HORIZON + 8} width={cell + 2} height={LAYERS.mid.y - HORIZON + 10} fill={k.c(k.P.water)} />);
    out.push(<path key={`r${i}`} d={`M${x + 30} ${HORIZON + 50 + (i % 3) * 20} q30 -8 60 0`} stroke={k.c("#ffffff")} strokeWidth={3} fill="none" opacity={0.6} />);
  }
  return <g>{out}</g>;
}

function OtherOne({ o, k, turn }: { o: OtherVehicle; k: Ctx; turn: number }) {
  return <g transform={`translate(${o.x.toFixed(1)} ${o.y}) scale(${(o.s * o.face).toFixed(3)} ${o.s})`}>{o.kind === "boat" ? smallBoat(k, o.v, 1.2) : o.kind === "launch" ? smallLaunch(k, 1) : drawVehicle(o.kind, k, turn * o.face, o.v)}</g>;
}

/** from an aeroplane: two decks of cloud rushing past over a patchwork of fields and rivers far below */
export const AerialWorld: React.FC<TravelProps> = ({ travel, t, durSec, seed, look = TRAVEL_LOOKS.flat, uid = "tr" }) => {
  const now = travelAt(travel, t, durSec, seed), P = PAL[travel.light] ?? PAL.day, night = travel.light === "night";
  const k = ctxFor(P, look, "far", t * durSec, night);
  const hz = 620, patch = 220, off = now.offset.far * 1.5;
  const first = Math.floor(off / patch) - 1;
  const greens = night ? ["#1f3a45", "#22384a", "#2a3a50"] : ["#8cc152", "#6fae7f", "#c9b45a", "#a7c96b"];
  return (
    <g>
      <defs><linearGradient id={`${uid}trair`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={P.sky0} /><stop offset="1" stopColor={P.sky1} /></linearGradient></defs>
      <rect x={0} y={0} width={W} height={H} fill={`url(#${uid}trair)`} />
      {/* the ground far below, in rows that foreshorten towards the horizon */}
      {[0, 1, 2, 3, 4, 5].map((row) => {
        const y0 = hz + 40 + row * row * 38 + row * 40, hgt = 40 + row * 46, sc = 0.4 + row * 0.25;
        return <g key={row}>{[...Array(Math.ceil(W / (patch * sc)) + 3)].map((_, j) => { const i = first + j, x = (i * patch - off) * sc + ((W * (1 - sc)) / 2) % (patch * sc); const xs = travel.dir === 1 ? x : W - x - patch * sc; return <rect key={j} x={xs} y={y0} width={patch * sc + 1} height={hgt} fill={k.c(greens[Math.floor(rand(seed, `air.${row}.${i}`) * greens.length)])} />; })}</g>;
      })}
      <path d={`M0 ${hz + 400} Q${W / 2} ${hz + 300 + Math.sin(now.dist / 900) * 60} ${W} ${hz + 460}`} stroke={k.c(P.water)} strokeWidth={22} fill="none" />
      <rect x={0} y={hz} width={W} height={60} fill={P.sky1} opacity={0.75} />
      {[0, 1].map((deck) => {
        const f = deck ? 3.2 : 1.2, cell = deck ? 700 : 420, o = now.offset.far * f, fi = Math.floor(o / cell) - 1;
        return <g key={deck} opacity={deck ? 0.95 : 0.8}>{[...Array(Math.ceil(W / cell) + 3)].map((_, j) => { const i = fi + j; if (rand(seed, `cl.${deck}.${i}`) < 0.35) return null; const x = i * cell - o + rand(seed, `cl.${deck}.${i}.x`) * cell * 0.5; const xs = travel.dir === 1 ? x : W - x; return <g key={i} transform={`translate(${xs} ${deck ? 1250 + rand(seed, `cl.y${i}`) * 400 : hz + 120 + rand(seed, `cl.y${i}`) * 300}) scale(${deck ? 2.4 : 1.1})`}>{cloudShape(k, rand(seed, `cl.v${i}`))}</g>; })}</g>;
      })}
    </g>
  );
};

/**
 * The carrier in side view at its anchor (carrierAnchor), riding the bob and sway; mirrored when heading left.
 * Actors on its seats should be drawn after it, offset by the same bob and sway (rideTransform).
 */
export const TravelCarrier: React.FC<TravelProps> = ({ travel, t, durSec, seed, look = TRAVEL_LOOKS.flat }) => {
  const now = travelAt(travel, t, durSec, seed);
  if (travel.carrier === "feet") return null;
  const a = carrierAnchor(travel), P = PAL[travel.light] ?? PAL.day;
  const k = ctxFor(P, look, "near", t * durSec, travel.light === "night");
  return <g transform={`${rideTransform(travel, now)} translate(${a.x} ${a.y}) scale(${travel.dir * (travel.big ?? 1)} ${travel.big ?? 1})`}>{drawVehicle(travel.carrier, k, now.dist, 0.4, travel.geo)}</g>;
};

/** the SVG transform of the ride (bounce and sway about the carrier's base): wrap the carrier and its riders in it */
export function rideTransform(travel: Travel, now: TravelNow): string {
  const a = carrierAnchor(travel);
  return `translate(0 ${(-now.bob).toFixed(2)}) rotate(${(now.sway * travel.dir).toFixed(2)} ${a.x} ${a.y})`;
}

// ───────────── the view from inside a vehicle ─────────────
type Hole = { d: string };
const INTERIOR: Record<string, { wall: string; trim: string; shift: number; holes: Hole[] }> = {
  bus: { wall: "#d9c9a0", trim: "#2f8f6b", shift: -380, holes: [{ d: rrect(50, 520, 470, 560, 40) }, { d: rrect(560, 520, 470, 560, 40) }] },
  train: { wall: "#5b7f6f", trim: "#2f4f45", shift: -330, holes: [{ d: rrect(110, 440, 860, 700, 60) }] },
  car: { wall: "#3a3a48", trim: "#22222c", shift: -360, holes: [{ d: "M120 560 Q140 470 260 460 H880 Q960 470 980 560 L1000 1080 H100 Z" }] },
  cng: { wall: "#2f7a4a", trim: "#1f5a35", shift: -300, holes: [{ d: rrect(80, 420, 920, 760, 30) }] },
  rickshaw: { wall: "#2f2f6a", trim: "#e45b5b", shift: -260, holes: [{ d: "M40 470 Q540 330 1040 470 V1260 H40 Z" }] },
  launch: { wall: "#e9e4d6", trim: "#3f86c0", shift: -430, holes: [{ d: rrect(30, 330, 480, 900, 16) }, { d: rrect(570, 330, 480, 900, 16) }] },
  boat: { wall: "#b98a4a", trim: "#7a4a2a", shift: -250, holes: [{ d: "M60 1240 Q60 380 540 340 Q1020 380 1020 1240 Z" }] },
  plane: { wall: "#e7e9ee", trim: "#c4c8d2", shift: 0, holes: [{ d: "M300 600 Q300 380 540 380 Q780 380 780 600 V1060 Q780 1280 540 1280 Q300 1280 300 1060 Z" }] },
};

/**
 * The world seen from inside the carrier: the travelling world (or the sky, from a plane) moves past the window
 * holes of an interior wall. The interior is bolted to the camera; the world bounces the other way. Riders sit in
 * front (the stage draws them after this). A carrier with no interior (cycle, feet) falls back to the side view.
 */
export const VehicleWindow: React.FC<TravelProps> = ({ travel, t, durSec, seed, look = TRAVEL_LOOKS.flat, uid = "tr" }) => {
  const spec = INTERIOR[travel.carrier];
  if (!spec) return <TravelWorld travel={travel} t={t} durSec={durSec} seed={seed} look={look} uid={uid} />;
  const now = travelAt(travel, t, durSec, seed);
  const P = PAL[travel.light] ?? PAL.day, night = travel.light === "night";
  const k = ctxFor(P, look, "near", t * durSec, night);
  const pale = (c: string) => (look.fill === "pale" ? mix(c, look.paper, 0.5) : night ? mix(c, "#101428", 0.35) : c);
  const wall = `M0 0 H${W} V${H} H0 Z ${spec.holes.map((h) => h.d).join(" ")}`;
  const world = travel.carrier === "plane" ? <AerialWorld travel={travel} t={t} durSec={durSec} seed={seed} look={look} uid={uid} /> : <TravelWorld travel={travel} t={t} durSec={durSec} seed={seed} look={look} uid={uid} part="all" />;
  const clipId = `${uid}trwin`;
  return (
    <g>
      <defs><clipPath id={clipId}>{spec.holes.map((h, i) => <path key={i} d={h.d} />)}</clipPath></defs>
      {/* the world, shifted so its horizon sits in the window, bouncing against the ride */}
      <g clipPath={`url(#${clipId})`}><g transform={`translate(0 ${(spec.shift + now.bob * 0.8).toFixed(2)})`}>{world}</g></g>
      {/* glass: a faint reflection streak */}
      {spec.holes.map((h, i) => <path key={`g${i}`} d={h.d} fill="#ffffff" opacity={0.06} />)}
      <g clipPath={`url(#${clipId})`}>{[0, 1].map((j) => <path key={j} d={`M${200 + j * 520} 300 l140 0 l-420 1000 l-140 0 Z`} fill="#ffffff" opacity={0.08} />)}</g>
      <path d={wall} fillRule="evenodd" fill={pale(spec.wall)} stroke={look.ink} strokeWidth={look.line * 1.5} />
      {spec.holes.map((h, i) => <path key={`t${i}`} d={h.d} fill="none" stroke={pale(spec.trim)} strokeWidth={22} />)}
      <Interior travel={travel} k={k} pale={pale} trim={spec.trim} now={now} />
    </g>
  );
};

/** the furniture of each interior: seat backs, grab rails, a table, curtains, a railing, a cage */
function Interior({ travel, k, pale, trim, now }: { travel: Travel; k: Ctx; pale: (c: string) => string; trim: string; now: TravelNow }) {
  const ink = k.look.ink, lw = k.look.line;
  const swing = now.sway * 2 + Math.sin(now.dist / 160) * 4;
  switch (travel.carrier) {
    case "bus": return (
      <g>
        <path d="M0 300 H1080" stroke={pale(k.P.metal)} strokeWidth={16} />
        {[180, 540, 900].map((x) => <g key={x} transform={`translate(${x} 300) rotate(${swing})`}><path d="M0 0 V70" stroke={pale(k.P.metal)} strokeWidth={6} /><ellipse cx={0} cy={96} rx={22} ry={28} fill="none" stroke={pale("#e45b5b")} strokeWidth={8} /></g>)}
        <rect x={0} y={800} width={W} height={14} fill={pale(trim)} />
        {[0, 540].map((x) => <path key={x} d={`M${x + 30} ${H} V1300 Q${x + 30} 1180 ${x + 150} 1180 H${x + 420} Q${x + 510} 1180 ${x + 510} 1300 V${H} Z`} fill={pale("#2f6fb0")} stroke={ink} strokeWidth={lw} />)}
        {[0, 540].map((x) => <rect key={`h${x}`} x={x + 140} y={1160} width={270} height={40} rx={20} fill={pale("#e9e4d6")} stroke={ink} strokeWidth={lw} />)}
      </g>
    );
    case "train": return (
      <g>
        <path d={`M110 440 q60 ${180 + swing * 3} 30 700 H110 Z M970 440 q-60 ${180 - swing * 3} -30 700 H970 Z`} fill={pale("#e45b5b")} stroke={ink} strokeWidth={lw} />
        <rect x={60} y={1150} width={960} height={70} rx={14} fill={pale("#8a5a3c")} stroke={ink} strokeWidth={lw} />
        <path d="M300 1150 l-30 -60 h80 l10 60 Z" fill={pale("#f4f1e6")} stroke={ink} strokeWidth={lw - 1} />
        <path d="M640 1150 v-70 h60 v70" fill={pale("#7fbf9a")} stroke={ink} strokeWidth={lw - 1} />
        <rect x={0} y={1220} width={W} height={H - 1220} fill={pale("#3d5a50")} />
      </g>
    );
    case "launch": return (
      <g>
        {[30, 510, 570, 1050].map((x) => <rect key={x} x={x - 14} y={300} width={28} height={980} fill={pale(k.P.trunk)} stroke={ink} strokeWidth={lw} />)}
        <path d="M0 1060 H1080 M0 1150 H1080" stroke={pale(trim)} strokeWidth={14} />
        {[...Array(12)].map((_, j) => <path key={j} d={`M${45 + j * 90} 1060 V1240`} stroke={pale(k.P.metal)} strokeWidth={8} />)}
        <rect x={0} y={1240} width={W} height={H - 1240} fill={pale("#9c7a52")} />
        {[...Array(8)].map((_, j) => <path key={`p${j}`} d={`M0 ${1300 + j * 80} H${W}`} stroke={ink} strokeWidth={2} opacity={0.3} />)}
        <path d="M0 260 H1080 V330 H0 Z" fill={pale(trim)} stroke={ink} strokeWidth={lw} />
      </g>
    );
    case "cng": return <g>{[...Array(9)].map((_, j) => <path key={j} d={`M${80 + j * 115} 420 V1180`} stroke={pale(trim)} strokeWidth={14} />)}<path d="M80 800 H1000" stroke={pale(trim)} strokeWidth={14} /><rect x={0} y={1180} width={W} height={H - 1180} fill={pale("#3a3a48")} /></g>;
    case "rickshaw": return <g>{[0, 1, 2].map((j) => <path key={j} d={`M40 ${520 + j * 40} Q540 ${380 + j * 40} 1040 ${520 + j * 40}`} stroke={pale(["#f2c14e", "#5bbf7a", "#ffffff"][j])} strokeWidth={10} fill="none" />)}<rect x={0} y={1260} width={W} height={H - 1260} fill={pale("#3fa3d8")} stroke={ink} strokeWidth={lw} /><circle cx={540} cy={1340} r={30} fill={pale("#f2c14e")} stroke={ink} strokeWidth={lw} /></g>;
    case "car": return <g><rect x={0} y={1080} width={W} height={H - 1080} fill={pale("#3a3a48")} /><path d="M100 1180 H980" stroke={pale(k.P.metal)} strokeWidth={10} /><rect x={760} y={1220} width={160} height={40} rx={20} fill={pale(k.P.metal)} stroke={ink} strokeWidth={lw} /></g>;
    case "boat": return <g>{[...Array(7)].map((_, j) => <path key={j} d={`M${60 + j * 160} 1240 Q${80 + j * 150} ${600 - Math.abs(j - 3) * 40} 540 360`} stroke={pale("#7a4a2a")} strokeWidth={6} fill="none" opacity={0.7} />)}<path d={`M0 1240 H${W} V${H} H0 Z`} fill={pale("#8a5a3c")} /><path d="M0 1240 H1080" stroke={ink} strokeWidth={lw} /></g>;
    case "plane": return <g><path d="M300 600 Q300 380 540 380 Q780 380 780 600 V1060 Q780 1280 540 1280 Q300 1280 300 1060 Z" fill="none" stroke={pale("#c4c8d2")} strokeWidth={46} /><rect x={420} y={330} width={240} height={26} rx={13} fill={pale("#c4c8d2")} stroke={ink} strokeWidth={lw - 1} /><path d={`M0 1420 H${W}`} stroke={pale("#c4c8d2")} strokeWidth={8} /><path d="M120 1560 h200 v360 h-200 Z M760 1560 h200 v360 h-200 Z" fill={pale("#2f4f7a")} stroke={ink} strokeWidth={lw} /></g>;
    default: return null;
  }
}

// ───────────── props on paths ─────────────
/** a ball, a kite, a boat… on its path (pathAt): drawn in stage space, so mount it inside the set group */
export const PathPropView: React.FC<{ spec: PropPath; t: number; durSec: number; seed: number; look?: TravelLook; light?: TravelLight; groundY?: number }> = ({ spec, t, durSec, seed, look = TRAVEL_LOOKS.flat, light = "day", groundY }) => {
  const p = pathAt(spec, t, durSec, seed), P = PAL[light] ?? PAL.day, sec = t * durSec;
  const k = ctxFor(P, look, "near", sec, light === "night");
  const s = p.scale;
  let body: React.ReactNode = null;
  switch (spec.prop) {
    case "ball": body = <g><circle r={28} fill={k.c("#ffffff")} {...(k.st as React.SVGProps<SVGCircleElement>)} /><path d="M-28 0 Q0 -14 28 0 M0 -28 Q12 0 0 28" stroke={k.c("#e45b5b")} strokeWidth={6} fill="none" /><circle r={28} fill="none" stroke={look.ink} strokeWidth={look.line} /></g>; break;
    case "kite": body = <g><path d="M0 -70 L48 0 L0 80 L-48 0 Z" fill={k.c("#e45b5b")} {...S(k.st)} /><path d="M0 -70 V80 M-48 0 H48" stroke={look.ink} strokeWidth={3} /><path d="M0 -70 L48 0 L0 0 Z" fill={k.c("#f2c14e")} /><path d={`M0 80 q${Math.sin(sec * 4) * 20} 40 0 80 q${-Math.sin(sec * 4) * 20} 40 0 80`} stroke={k.c("#3fa3d8")} strokeWidth={5} fill="none" /></g>; break;
    case "boat": body = smallBoat(k, 0.6, 1); break;
    case "paper_plane": body = <path d="M-50 -6 L60 0 L-50 20 L-30 4 Z M-30 4 L60 0" fill={k.c("#ffffff")} {...S(k.st)} />; break;
    case "bird": body = birdShape(k, sec * 10, 2); break;
    case "leaf": body = <path d="M-26 0 Q0 -22 26 0 Q0 22 -26 0 Z M-26 0 H26" fill={k.c(P.leaf)} {...S(k.st)} />; break;
    case "balloon": body = <g><path d="M0 40 q10 50 -6 120" stroke={look.ink} strokeWidth={2} fill="none" /><ellipse cx={0} cy={0} rx={40} ry={50} fill={k.c("#e45b5b")} {...(k.st as React.SVGProps<SVGEllipseElement>)} /></g>; break;
    case "cow": body = <g transform="scale(0.8)">{cowShape(k, 0.7)}</g>; break;
    default: body = <g transform={`scale(${0.42})`}>{drawVehicle(spec.prop, k, p.u * Math.abs(spec.to.x - spec.from.x) / 0.42, 0.3)}</g>;
  }
  const flip = spec.prop === "kite" || spec.prop === "ball" || spec.prop === "balloon" ? 1 : p.face;
  // a ball (and anything bouncing) has a shadow on the ground under it, smaller the higher it is
  const gy = groundY ?? Math.max(spec.from.y, spec.to.y);
  const shadow = spec.path === "bounce" || spec.prop === "ball" ? <ellipse cx={p.x} cy={gy + 26 * s} rx={30 * s * Math.max(0.3, 1 - (gy - p.y) / 900)} ry={8 * s} fill="#000" opacity={0.18} /> : null;
  return (
    <g>
      {p.string ? <path d={`M${p.string.x} ${p.string.y} Q${(p.string.x + p.x) / 2 + 40} ${(p.string.y + p.y) / 2 + 120} ${p.x} ${p.y + 80 * s}`} stroke={look.ink} strokeWidth={2} fill="none" /> : null}
      {shadow}
      <g transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(2)}) scale(${(s * flip).toFixed(3)} ${s.toFixed(3)})`}>{body}</g>
    </g>
  );
};

/**
 * The whole travelling shot in one piece (for sheets and for a stage that wants it whole): side view = world
 * behind, carrier, `riders` (whatever the stage draws on the seats, wrapped in the ride), front layer; window
 * view = the interior with the world outside, then `riders`.
 */
export const TravelScene: React.FC<TravelProps & { riders?: React.ReactNode }> = (props) => {
  const { travel, t, durSec, seed, riders } = props;
  if (travel.view === "window" || travel.carrier === "plane") return <g><VehicleWindow {...props} />{riders}</g>;
  const now = travelAt(travel, t, durSec, seed);
  return (
    <g>
      <TravelWorld {...props} part="back" />
      <TravelCarrier {...props} />
      {riders ? <g transform={rideTransform(travel, now)}>{riders}</g> : null}
      <TravelWorld {...props} part="front" />
    </g>
  );
};
