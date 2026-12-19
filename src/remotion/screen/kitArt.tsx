import React from "react";
import { rand } from "../stage/seed";
import type { Ctx } from "./atoms";
import { ol, pf } from "./atoms";
import { mix } from "./screenArt";

/**
 * The little drawn pictures inside screens: a person on a video call, a news anchor, a selfie face, the photo in a
 * social post, a short video's frame, a CCTV room. They are drawn in the art style (outlines, greys, washes), from
 * a seed, never photos. Faces are generic (no real person), mouths move when `talk` is on.
 */

const SKINS = ["#c98e62", "#d9a77e", "#a8704a", "#8d5a3b", "#e8b98f", "#b9805a"];
const HAIRS = ["#1d1b1a", "#2b1d14", "#3a2a1e", "#4a3426", "#151515"];
const TOPS = ["#c0392b", "#2f7a5a", "#3d6aa3", "#7d3c98", "#e1a23b", "#d2577a", "#2b2f45", "#f2f2ee"];

/** a head-and-shoulders person centred at x, with the chin at y; `s` is the head height in px */
export const Portrait: React.FC<{ C: Ctx; x: number; y: number; s: number; seed: number; talk?: number; female?: boolean; look?: "front" | "down"; scarf?: boolean }> = ({ C, x, y, s, seed, talk = 0, female, look = "front", scarf }) => {
  const r = (k: string) => rand(seed, `portrait.${k}`);
  const fem = female ?? r("f") < 0.5;
  const skin = pf(C, SKINS[Math.floor(r("skin") * SKINS.length)]);
  const hair = pf(C, HAIRS[Math.floor(r("hair") * HAIRS.length)]);
  const top = pf(C, TOPS[Math.floor(r("top") * TOPS.length)]);
  const ink = C.L.style === "stick" || C.L.style === "ink" ? C.L.ink : mix(skin, "#000000", 0.55);
  const hw = s * 0.4, hh = s * 0.5;
  const cy = y - hh;
  const mouthOpen = talk > 0 ? Math.abs(Math.sin(talk * 11)) * s * 0.05 : 0;
  const eyeY = cy + (look === "down" ? s * 0.06 : -s * 0.02);
  const blink = talk > 0 && Math.floor(talk * 0.7 + seed) % 5 === 0 && (talk * 0.7 + seed) % 1 < 0.08;
  const wearScarf = scarf ?? (fem && r("scarf") < 0.35);
  return (
    <g>
      {/* shoulders */}
      <path d={`M${x - s * 1.05} ${y + s * 1.2} C${x - s} ${y + s * 0.2} ${x - s * 0.5} ${y + s * 0.08} ${x} ${y + s * 0.08} C${x + s * 0.5} ${y + s * 0.08} ${x + s} ${y + s * 0.2} ${x + s * 1.05} ${y + s * 1.2} Z`} fill={top} {...ol(C, 1)} />
      <rect x={x - s * 0.13} y={y - s * 0.12} width={s * 0.26} height={s * 0.24} fill={skin} />
      {/* long hair behind */}
      {fem && !wearScarf ? <path d={`M${x - hw * 1.1} ${cy - hh * 0.2} C${x - hw * 1.3} ${y + s * 0.2} ${x - hw * 0.2} ${y + s * 0.1} ${x} ${y} C${x + hw * 0.2} ${y + s * 0.1} ${x + hw * 1.3} ${y + s * 0.2} ${x + hw * 1.1} ${cy - hh * 0.2} Z`} fill={hair} {...ol(C, 0.8)} /> : null}
      {wearScarf ? <ellipse cx={x} cy={cy + s * 0.05} rx={hw * 1.3} ry={hh * 1.22} fill={pf(C, TOPS[Math.floor(r("scarfc") * TOPS.length)])} {...ol(C, 0.8)} /> : null}
      <ellipse cx={x} cy={cy} rx={hw} ry={hh} fill={skin} {...ol(C, 0.9)} />
      {/* hair cap */}
      {!wearScarf ? <path d={`M${x - hw * 1.02} ${cy - hh * 0.05} C${x - hw * 1.1} ${cy - hh * 1.25} ${x + hw * 1.1} ${cy - hh * 1.25} ${x + hw * 1.02} ${cy - hh * 0.05} C${x + hw * 0.6} ${cy - hh * 0.6} ${x - hw * 0.3} ${cy - hh * 0.75} ${x - hw * 1.02} ${cy - hh * 0.05} Z`} fill={hair} {...ol(C, 0.8)} /> : null}
      {/* eyes, brows, mouth */}
      {blink ? (
        <path d={`M${x - hw * 0.5} ${eyeY} h${hw * 0.28} M${x + hw * 0.22} ${eyeY} h${hw * 0.28}`} stroke={ink} strokeWidth={s * 0.03} strokeLinecap="round" />
      ) : (
        <>
          <ellipse cx={x - hw * 0.36} cy={eyeY} rx={s * 0.045} ry={s * 0.06} fill={ink} />
          <ellipse cx={x + hw * 0.36} cy={eyeY} rx={s * 0.045} ry={s * 0.06} fill={ink} />
        </>
      )}
      <path d={`M${x - hw * 0.55} ${eyeY - s * 0.12} q${hw * 0.2} ${-s * 0.04} ${hw * 0.4} 0 M${x + hw * 0.15} ${eyeY - s * 0.12} q${hw * 0.2} ${-s * 0.04} ${hw * 0.4} 0`} stroke={ink} strokeWidth={s * 0.025} fill="none" strokeLinecap="round" />
      {mouthOpen > 1 ? (
        <ellipse cx={x} cy={cy + hh * 0.5} rx={hw * 0.22} ry={mouthOpen} fill={pf(C, "#7a2e2e")} stroke={ink} strokeWidth={s * 0.015} />
      ) : (
        <path d={`M${x - hw * 0.25} ${cy + hh * 0.45} q${hw * 0.25} ${s * 0.06} ${hw * 0.5} 0`} stroke={ink} strokeWidth={s * 0.028} fill="none" strokeLinecap="round" />
      )}
    </g>
  );
};

/** a room behind a person on a call: a wall, a shelf or window, a lamp, from the seed */
export const RoomBack: React.FC<{ C: Ctx; x: number; y: number; w: number; h: number; seed: number }> = ({ C, x, y, w, h, seed }) => {
  const wall = pf(C, ["#e9dcc7", "#cfe0e8", "#e8d3d8", "#d8e4cf", "#efe6d2"][Math.floor(rand(seed, "room.wall") * 5)]);
  const win = rand(seed, "room.win") < 0.55;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={wall} />
      {win ? (
        <g>
          <rect x={x + w * 0.58} y={y + h * 0.12} width={w * 0.3} height={h * 0.32} fill={pf(C, "#9fd3f0")} {...ol(C, 0.8)} />
          <path d={`M${x + w * 0.73} ${y + h * 0.12} V${y + h * 0.44} M${x + w * 0.58} ${y + h * 0.28} H${x + w * 0.88}`} stroke={C.L.outline ? C.L.ink : "#fff"} strokeWidth={C.L.line} />
        </g>
      ) : (
        <g>
          <rect x={x + w * 0.08} y={y + h * 0.3} width={w * 0.34} height={h * 0.03} fill={pf(C, "#8a5a3b")} {...ol(C, 0.6)} />
          {[0, 1, 2, 3].map((i) => <rect key={i} x={x + w * (0.1 + i * 0.07)} y={y + h * (0.2 + (i % 2) * 0.02)} width={w * 0.05} height={h * (0.1 - (i % 2) * 0.02)} fill={pf(C, TOPS[(i + Math.floor(seed)) % TOPS.length])} {...ol(C, 0.5)} />)}
        </g>
      )}
      <rect x={x} y={y + h * 0.82} width={w} height={h * 0.18} fill={mix(wall, "#000000", 0.12)} />
    </g>
  );
};

/** a small outdoor picture (the photo in a post, a short video's frame): sky, hills or a river, a house or a tree */
export const Picture: React.FC<{ C: Ctx; x: number; y: number; w: number; h: number; seed: number; sec?: number; night?: boolean }> = ({ C, x, y, w, h, seed, sec = 0, night }) => {
  const r = (k: string) => rand(seed, `pic.${k}`);
  const sky = pf(C, night ? "#1f2a52" : ["#8fd0f5", "#f7c58b", "#bfe3f2", "#f4a6a0"][Math.floor(r("sky") * 4)]);
  const ground = pf(C, ["#7cc56b", "#5aa35a", "#9bc96a"][Math.floor(r("g") * 3)]);
  const river = r("river") < 0.5;
  const clip = `${C.uid}pic${Math.round(x)}_${Math.round(y)}`;
  const sunX = x + w * (0.2 + r("sun") * 0.6) + Math.sin(sec * 0.4) * 6;
  return (
    <g>
      <defs><clipPath id={clip}><rect x={x} y={y} width={w} height={h} /></clipPath></defs>
      <g clipPath={`url(#${clip})`}>
        <rect x={x} y={y} width={w} height={h} fill={sky} />
        <circle cx={sunX} cy={y + h * 0.25} r={h * 0.09} fill={pf(C, night ? "#f4f1d0" : "#ffd23f")} {...ol(C, 0.6)} />
        <path d={`M${x} ${y + h * 0.62} Q${x + w * 0.25} ${y + h * 0.42} ${x + w * 0.5} ${y + h * 0.6} T${x + w} ${y + h * 0.55} V${y + h} H${x} Z`} fill={ground} {...ol(C, 0.8)} />
        {river ? <path d={`M${x} ${y + h * 0.8} Q${x + w * 0.4} ${y + h * 0.7} ${x + w} ${y + h * 0.84} V${y + h} H${x} Z`} fill={pf(C, "#5bb2e0")} {...ol(C, 0.7)} /> : null}
        {r("house") < 0.6 ? (
          <g>
            <rect x={x + w * 0.62} y={y + h * 0.5} width={w * 0.18} height={h * 0.14} fill={pf(C, "#e8d1a8")} {...ol(C, 0.7)} />
            <path d={`M${x + w * 0.6} ${y + h * 0.5} L${x + w * 0.71} ${y + h * 0.4} L${x + w * 0.82} ${y + h * 0.5} Z`} fill={pf(C, "#b5532e")} {...ol(C, 0.7)} />
          </g>
        ) : null}
        <g>
          <rect x={x + w * 0.2} y={y + h * 0.42} width={w * 0.025} height={h * 0.2} fill={pf(C, "#7a4e2d")} />
          <circle cx={x + w * 0.212} cy={y + h * 0.4} r={h * 0.1} fill={pf(C, "#3f8f4a")} {...ol(C, 0.7)} />
        </g>
      </g>
      <rect x={x} y={y} width={w} height={h} fill="none" {...ol(C, 0.8)} />
    </g>
  );
};

/** a CCTV room: a corridor, a shop, a gate or a stairwell in grey-green, from the seed; `who` draws a figure at 0..1 across */
export const CctvRoom: React.FC<{ x: number; y: number; w: number; h: number; seed: number; who?: number | null; ink: string }> = ({ x, y, w, h, seed, who, ink }) => {
  const kind = Math.floor(rand(seed, "cctv.kind") * 4);
  const c1 = "#5d6b61", c2 = "#7c8a80", c3 = "#3b463f";
  const vx = x + w * (0.4 + rand(seed, "cctv.vx") * 0.2), vy = y + h * 0.42;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={c2} />
      {/* a corridor seen from a high corner: floor, walls to a vanishing point */}
      <path d={`M${x} ${y + h} L${vx - w * 0.12} ${vy + h * 0.1} L${vx + w * 0.12} ${vy + h * 0.1} L${x + w} ${y + h} Z`} fill={c1} stroke={ink} strokeWidth={2} />
      <rect x={vx - w * 0.12} y={vy - h * 0.18} width={w * 0.24} height={h * 0.28} fill={c3} stroke={ink} strokeWidth={2} />
      {kind === 1 ? [0, 1, 2].map((i) => <rect key={i} x={x + w * 0.04} y={y + h * (0.2 + i * 0.18)} width={w * 0.2} height={h * 0.05} fill={c3} stroke={ink} strokeWidth={1.5} />) : null}
      {kind === 2 ? <path d={`M${x + w * 0.62} ${y + h * 0.95} V${y + h * 0.45} M${x + w * 0.7} ${y + h * 0.95} V${y + h * 0.45} M${x + w * 0.78} ${y + h * 0.95} V${y + h * 0.45} M${x + w * 0.86} ${y + h * 0.95} V${y + h * 0.45}`} stroke={ink} strokeWidth={4} /> : null}
      {kind === 3 ? [0, 1, 2, 3].map((i) => <path key={i} d={`M${x + w * (0.1 + i * 0.06)} ${y + h * (0.9 - i * 0.1)} h${w * 0.1}`} stroke={ink} strokeWidth={3} />) : null}
      <rect x={x + w * 0.78} y={y + h * 0.1} width={w * 0.12} height={h * 0.06} fill="#d9e6dc" opacity={0.7} />
      {who != null ? (
        <g transform={`translate(${x + w * who} ${y + h * 0.78})`}>
          <circle cy={-h * 0.3} r={h * 0.06} fill={c3} stroke={ink} strokeWidth={2} />
          <path d={`M${-h * 0.07} ${-h * 0.22} H${h * 0.07} L${h * 0.06} ${h * 0.02} H${-h * 0.06} Z`} fill={c3} stroke={ink} strokeWidth={2} />
          <path d={`M${-h * 0.04} ${h * 0.02} V${h * 0.14} M${h * 0.04} ${h * 0.02} V${h * 0.14}`} stroke={c3} strokeWidth={h * 0.03} />
        </g>
      ) : null}
    </g>
  );
};

/** static noise: deterministic grey blocks for a frame (a dead CCTV tile, a frozen call) */
export const Static: React.FC<{ x: number; y: number; w: number; h: number; frame: number; cell?: number; opacity?: number }> = ({ x, y, w, h, frame, cell = 24, opacity = 1 }) => {
  const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
  const out: React.ReactNode[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const v = Math.floor(rand(frame, `st.${i}.${j}`) * 200 + 30);
    out.push(<rect key={`${i}.${j}`} x={x + i * cell} y={y + j * cell} width={cell + 0.5} height={cell + 0.5} fill={`rgb(${v},${v},${v})`} />);
  }
  return <g opacity={opacity}>{out}</g>;
};
