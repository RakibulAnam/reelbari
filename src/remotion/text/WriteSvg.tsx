/**
 * Words written in the world (MASTER §1.7.7, A5 tier 1, research 10 §A5): the mask write-on in SVG with the tool
 * drawn at the reveal edge. The line is shaped whole by the browser and revealed through a mask whose head moves
 * across each grapheme cluster's measured box, so a conjunct is never drawn in pieces, and the pen, chalk or brush
 * tip IS the mask head: a writing hand that follows `writeHead()` and the ink always agree.
 *
 * Media (Write.medium): pen, marker, print (stamped cluster by cluster, no tool), chalk (grain and falling dust),
 * brush (wide soft edge), spray (overspray halo and speckles), neon (tube glow, letters sputter on), carve (cut-in
 * shading), sand and steam (a fingertip; grainy sand, a clear streak in fog).
 * After writing (Write.then): dry (the wet sheen fades), drip, smudge, wash_away. Write.fx run on the written words
 * (KineticText), inside the same mask.
 *
 * Timing follows the contract: `t` and `d` are shares of the shot; a write never runs faster than 0.4 s a word (T8).
 * This is a <g>; the stage mounts it on a surface and passes its own clock (`sec` into a `shotSec`-long shot).
 */
import React, { useId } from "react";
import { rand } from "../stage/seed";
import type { Write } from "../stage/types";
import { KineticLayout } from "./KineticText";
import { useTextLayout, type TextLayout, type TextStyleSpec } from "./measure";
import { revealCount, WRITE_SEC_PER_WORD } from "./WriteOn";
import { wordsOf } from "./graphemes";

export type WriteMedium = Write["medium"];

/** How each medium looks by default: font, ink colour, softness of the reveal edge (em) and the tool drawn. */
/** The hand tools drawn at a reveal head (shared with paints: the cone is a mehndi cone, the crayon a wax crayon). */
export type ToolKind = "pen" | "marker" | "chalk" | "brush" | "spray" | "chisel" | "finger" | "cone" | "crayon" | "none";

export const WRITE_LOOKS: Record<WriteMedium, { font: string; weight: number; color: string; feather: number; tool: ToolKind; snap?: boolean }> = {
  pen: { font: "hind", weight: 500, color: "#1d2f7a", feather: 0.12, tool: "pen" },
  marker: { font: "baloo", weight: 700, color: "#161616", feather: 0.14, tool: "marker" },
  print: { font: "anek", weight: 600, color: "#141414", feather: 0, tool: "none", snap: true },
  chalk: { font: "baloo", weight: 600, color: "#f3f0e4", feather: 0.2, tool: "chalk" },
  brush: { font: "baloo", weight: 800, color: "#c3161f", feather: 0.3, tool: "brush" },
  spray: { font: "baloo", weight: 800, color: "#ff3d9a", feather: 0.45, tool: "spray" },
  neon: { font: "anek", weight: 500, color: "#ff4fd8", feather: 0, tool: "none", snap: true },
  carve: { font: "anek", weight: 700, color: "#5b3a1c", feather: 0.06, tool: "chisel" },
  sand: { font: "baloo", weight: 600, color: "#7d5a2c", feather: 0.25, tool: "finger" },
  steam: { font: "baloo", weight: 600, color: "#eef7fb", feather: 0.35, tool: "finger" },
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** When a write runs, in seconds of the shot. Never faster than 0.4 s a word (T8), whatever `d` asks for. */
export function writeTiming(write: Pick<Write, "t" | "d" | "text">, shotSec: number): { start: number; dur: number; end: number } {
  const S = shotSec > 0 && Number.isFinite(shotSec) ? shotSec : 4;
  const start = clamp01(typeof write.t === "number" ? write.t : 0) * S;
  const words = wordsOf(write.text).length;
  const readable = Math.max(0.4, words * WRITE_SEC_PER_WORD);
  const asked = typeof write.d === "number" && write.d > 0 ? write.d * S : readable;
  const dur = Math.max(readable, asked);
  return { start, dur, end: start + dur };
}

/** The reveal head at progress p: where the tool tip is (layout units), which cluster it is in, and whether it is done. */
export function writeHead(layout: TextLayout, progress: number, snap = false): { x: number; y: number; cluster: number; line: number; part: number; done: boolean } {
  const cl = layout.clusters;
  const size = layout.size;
  if (!cl.length) return { x: 0, y: 0, cluster: -1, line: 0, part: 0, done: true };
  const { whole, part } = revealCount(cl.map((c) => c.g), progress);
  if (whole >= cl.length) {
    const last = cl[cl.length - 1];
    return { x: last.x + last.w, y: last.y - size * 0.3, cluster: cl.length - 1, line: last.line, part: 1, done: true };
  }
  const c = cl[whole];
  const pt = snap ? (part > 0 ? 1 : 0) : part;
  // the tip moves up and down through the letter as it writes, like a hand forming strokes
  const wob = Math.sin(pt * Math.PI * 4 + whole * 1.7) * size * 0.2;
  return { x: c.x + pt * c.w, y: c.y - size * 0.38 + wob, cluster: whole, line: c.line, part: pt, done: false };
}

export type WriteSvgProps = {
  write: Write;
  /** seconds into the shot and the shot's length */
  sec: number;
  shotSec: number;
  /** the surface's text box in the parent SVG's units */
  x?: number;
  y?: number;
  width?: number;
  /** overrides of the medium's font, size and ink */
  style?: TextStyleSpec;
  color?: string;
  seed?: number;
  /** draw the tool at the head (default true); the stage may hide it when a hand prop holds the tool */
  tool?: boolean;
};

/** Small seeded speckles inside a circle (spray mist, chalk dust). */
function speckles(seed: number, salt: string, n: number, cx: number, cy: number, r: number, color: string, size: number, opacity = 0.8): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  for (let k = 0; k < n; k++) {
    const a = rand(seed, `${salt}a${k}`) * Math.PI * 2;
    const d = Math.sqrt(rand(seed, `${salt}d${k}`)) * r;
    out.push(<circle key={`${salt}${k}`} cx={cx + Math.cos(a) * d} cy={cy + Math.sin(a) * d} r={size * (0.4 + rand(seed, `${salt}s${k}`) * 0.8)} fill={color} opacity={opacity} />);
  }
  return out;
}

/** The writing tool, tip at (0,0), drawn leaning right like a right hand holds it. */
export const WriteTool: React.FC<{ kind: ToolKind; size: number; color: string }> = ({ kind, size, color }) => {
  const s = size / 56;
  switch (kind) {
    case "pen":
      return (
        <g transform={`scale(${s}) rotate(-35)`}>
          <path d="M0 0 L-4 -12 L4 -12 Z" fill="#2a2a2a" />
          <rect x={-5} y={-74} width={10} height={62} rx={3} fill="#2e5fbf" />
          <rect x={-5.5} y={-80} width={11} height={10} rx={2} fill="#1c1c1c" />
        </g>
      );
    case "marker":
      return (
        <g transform={`scale(${s}) rotate(-30)`}>
          <path d="M-4 0 L4 0 L7 -14 L-7 -14 Z" fill={color} />
          <rect x={-9} y={-78} width={18} height={64} rx={5} fill="#f2f2f2" stroke="#999" strokeWidth={1} />
          <rect x={-9} y={-78} width={18} height={14} rx={4} fill={color} />
        </g>
      );
    case "chalk":
      return (
        <g transform={`scale(${s}) rotate(-50)`}>
          <rect x={-6} y={-40} width={12} height={40} rx={4} fill="#f6f4ec" stroke="#cfcab8" strokeWidth={1} />
        </g>
      );
    case "brush":
      return (
        <g transform={`scale(${s}) rotate(-28)`}>
          <path d="M0 2 C-7 -6 -8 -16 -5 -24 L5 -24 C8 -16 7 -6 0 2 Z" fill={color} />
          <rect x={-5} y={-32} width={10} height={9} fill="#b7b7b7" />
          <rect x={-3.5} y={-96} width={7} height={65} rx={3} fill="#8a5a2b" />
        </g>
      );
    case "spray":
      return (
        <g transform={`scale(${s}) translate(34 -40)`}>
          <path d="M-30 40 L-8 4 L-2 10 Z" fill={color} opacity={0.18} />
          <rect x={-2} y={-8} width={26} height={60} rx={8} fill="#d9d9d9" stroke="#8c8c8c" strokeWidth={1.5} />
          <rect x={-2} y={10} width={26} height={22} fill={color} />
          <rect x={4} y={-16} width={10} height={9} rx={2} fill="#444" />
        </g>
      );
    case "chisel":
      return (
        <g transform={`scale(${s}) rotate(-40)`}>
          <path d="M-3 0 L3 0 L5 -20 L-5 -20 Z" fill="#9aa3ab" />
          <rect x={-6} y={-72} width={12} height={52} rx={4} fill="#7a4b22" />
        </g>
      );
    case "finger":
      return (
        <g transform={`scale(${s})`}>
          <path d="M-9 4 C-11 -10 -10 -40 -6 -70 L12 -70 C14 -40 12 -10 9 4 C6 10 -6 10 -9 4 Z" fill="#c68b5e" stroke="#8b5a36" strokeWidth={1.5} transform="rotate(-20)" />
        </g>
      );
    case "cone":
      return (
        <g transform={`scale(${s}) rotate(-35)`}>
          <path d="M0 0 L-11 -60 L11 -60 Z" fill="#e9dcc0" stroke="#a08a5c" strokeWidth={1.5} />
          <path d="M-11 -60 L11 -60 L8 -70 L-8 -70 Z" fill="#c9b27a" />
          <circle cx={0} cy={0} r={2.5} fill={color} />
        </g>
      );
    case "crayon":
      return (
        <g transform={`scale(${s}) rotate(-40)`}>
          <path d="M0 0 L-6 -14 L6 -14 Z" fill={color} />
          <rect x={-6} y={-60} width={12} height={46} fill={color} />
          <rect x={-6} y={-48} width={12} height={22} fill="#fff7e0" opacity={0.85} />
        </g>
      );
    default:
      return null;
  }
};

export const WriteSvg: React.FC<WriteSvgProps> = ({ write, sec, shotSec, x = 0, y = 0, width, style, color, seed = 0, tool = true }) => {
  const medium: WriteMedium = write && write.medium in WRITE_LOOKS ? write.medium : "pen";
  const look = WRITE_LOOKS[medium];
  const st: TextStyleSpec = { font: look.font, weight: look.weight, size: 56, ...style };
  const text = typeof write?.text === "string" ? write.text : "";
  const layout = useTextLayout(text, st, width);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  if (!text || !layout.clusters.length) return null;

  const S = shotSec > 0 && Number.isFinite(shotSec) ? shotSec : 4;
  const now = Number.isFinite(sec) ? sec : S;
  const { start, dur, end } = writeTiming(write, S);
  if (now < start) return null;
  const p = clamp01((now - start) / dur);
  const size = layout.size;
  const ink = color ?? look.color;
  const head = writeHead(layout, p, look.snap);
  const after = Math.max(0, now - end);
  const then = write.then;
  const q = then ? clamp01(after / (then === "wash_away" ? 1.6 : 1.2)) : 0;

  // ── the reveal mask: lines before the head's line are open, the head's line opens up to the head with a soft edge
  const feather = look.feather * size;
  const top = (ly: number) => ly - size * 1.1;
  const tall = size * 1.6;
  const maskRects: React.ReactNode[] = [];
  if (!head.done) {
    layout.lines.forEach((ln, k) => {
      if (k < head.line) maskRects.push(<rect key={k} x={ln.x - size} y={top(ln.y)} width={ln.w + size * 2} height={tall} fill="#fff" />);
      else if (k === head.line) {
        const solidTo = head.x - feather;
        maskRects.push(<rect key={k} x={ln.x - size} y={top(ln.y)} width={Math.max(0, solidTo - (ln.x - size))} height={tall} fill="#fff" />);
        if (feather > 0) maskRects.push(<rect key={`f${k}`} x={solidTo} y={top(ln.y)} width={feather} height={tall} fill={`url(#${uid}g)`} />);
      }
    });
  }

  // ── neon: the newest letters sputter as they light (the flicker stays well under the flash limits)
  const neonFlick = medium === "neon" && !head.done ? (rand(seed, `neon${Math.floor(now * 12)}`) < 0.35 ? 0.45 : 1) : 1;

  // ── after the write: drying sheen, smudge, wash-away
  const wet = then === "dry" ? 1 - q : 0;
  const blur = then === "smudge" ? q * size * 0.05 : then === "wash_away" ? q * size * 0.08 : medium === "steam" ? size * 0.025 : medium === "spray" ? size * 0.012 : 0;
  const fade = then === "wash_away" ? 1 - q : 1;
  const sink = then === "wash_away" ? q * size * 0.35 : 0;

  const filterId = `${uid}f`;
  const needsFilter = blur > 0 || medium === "chalk" || medium === "sand";
  const body = (fill: string, extra?: { dx?: number; dy?: number; opacity?: number }) => (
    <KineticLayout layout={layout} fx={write.fx} sec={now} shotSec={S} x={extra?.dx ?? 0} y={extra?.dy ?? 0} fill={fill} seed={seed} opacity={extra?.opacity ?? 1} />
  );

  const drips: React.ReactNode[] = [];
  if (then === "drip") {
    for (const c of layout.clusters) {
      if (c.space || rand(seed, `drip${c.i}`) > 0.4) continue;
      // a drip starts once its letter has been written, then runs down and slows
      const writtenAt = start + dur * ((c.i + 1) / layout.clusters.length);
      const r = clamp01((now - writtenAt - 0.25) / 1.4);
      if (r <= 0) continue;
      const len = size * (0.35 + rand(seed, `dripl${c.i}`) * 0.9) * (1 - (1 - r) * (1 - r));
      const dx = c.x + c.w * (0.25 + rand(seed, `dripx${c.i}`) * 0.5);
      const w = size * (0.05 + rand(seed, `dripw${c.i}`) * 0.04);
      drips.push(
        <g key={`d${c.i}`}>
          <line x1={dx} y1={c.y - size * 0.05} x2={dx} y2={c.y + len} stroke={ink} strokeWidth={w} strokeLinecap="round" />
          <circle cx={dx} cy={c.y + len} r={w * 0.9} fill={ink} />
        </g>,
      );
    }
  }

  // chalk dust falls from the tip for a moment after it passes
  const dust: React.ReactNode[] = [];
  if (medium === "chalk" || medium === "sand") {
    for (let k = 0; k < 10; k++) {
      const born = now - k * 0.06;
      if (born < start || born > end) continue;
      const h = writeHead(layout, clamp01((born - start) / dur));
      const age = now - born;
      const fall = age * age * size * 2.2 + age * size * 0.4;
      const drift = (rand(seed, `dust${Math.floor(born * 100)}`) - 0.5) * size * 0.4 * age;
      dust.push(<circle key={`u${k}`} cx={h.x + drift} cy={h.y + size * 0.3 + fall} r={size * (0.02 + 0.02 * rand(seed, `dr${k}`))} fill={ink} opacity={0.7 * (1 - age / 0.6)} />);
    }
  }

  const content = (
    <g filter={needsFilter ? `url(#${filterId})` : undefined}>
      {medium === "neon" && (
        <g opacity={0.85 * neonFlick} filter={`url(#${uid}glow)`}>
          {body(ink)}
        </g>
      )}
      {medium === "spray" && <g opacity={0.3} filter={`url(#${uid}halo)`}>{body(ink)}</g>}
      {medium === "carve" && body("#f1dfc0", { dx: size * 0.025, dy: size * 0.025 })}
      {then === "smudge" && q > 0 && body(ink, { dx: size * 0.22 * q, dy: size * 0.06 * q, opacity: 0.35 * q })}
      {medium === "neon" ? <g opacity={neonFlick}>{body("#fff4fd")}</g> : body(ink)}
      {wet > 0 && body("#ffffff", { dx: -size * 0.015, dy: -size * 0.02, opacity: 0.28 * wet })}
      {drips}
    </g>
  );

  return (
    <g transform={`translate(${x} ${y + sink})`} opacity={fade}>
      <defs>
        {!head.done && (
          <>
            <linearGradient id={`${uid}g`} gradientUnits="objectBoundingBox" x1={0} x2={1} y1={0} y2={0}>
              <stop offset="0" stopColor="#fff" />
              <stop offset="1" stopColor="#000" />
            </linearGradient>
            <mask id={`${uid}m`} maskUnits="userSpaceOnUse" x={-size * 2} y={-size * 2} width={layout.width + size * 4} height={layout.height + size * 4}>
              {maskRects}
            </mask>
          </>
        )}
        {needsFilter && (
          <filter id={filterId} x="-10%" y="-30%" width="120%" height="160%">
            {medium === "chalk" || medium === "sand" ? (
              <>
                {/* grain: noise thresholded into the letter's alpha, so the stroke looks dusty and broken */}
                <feTurbulence type="fractalNoise" baseFrequency={medium === "chalk" ? 0.9 : 1.4} numOctaves={2} seed={seed % 997} result="n" />
                <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.75" result="grain" />
                <feComposite in="SourceGraphic" in2="grain" operator="in" result="g" />
                <feGaussianBlur in="g" stdDeviation={blur} />
              </>
            ) : (
              <feGaussianBlur stdDeviation={blur} />
            )}
          </filter>
        )}
        {medium === "neon" && (
          <filter id={`${uid}glow`} x="-30%" y="-60%" width="160%" height="220%">
            <feGaussianBlur stdDeviation={size * 0.09} />
          </filter>
        )}
        {medium === "spray" && (
          <filter id={`${uid}halo`} x="-20%" y="-50%" width="140%" height="200%">
            <feGaussianBlur stdDeviation={size * 0.08} />
          </filter>
        )}
      </defs>
      <g mask={head.done ? undefined : `url(#${uid}m)`}>{content}</g>
      {dust}
      {medium === "spray" && !head.done && speckles(seed, `sp${Math.floor(now * 30)}`, 18, head.x, head.y, size * 0.45, ink, size * 0.012, 0.75)}
      {tool && !head.done && look.tool !== "none" && (
        <g transform={`translate(${head.x.toFixed(2)} ${head.y.toFixed(2)})`}>
          <WriteTool kind={look.tool} size={size} color={ink} />
        </g>
      )}
    </g>
  );
};
