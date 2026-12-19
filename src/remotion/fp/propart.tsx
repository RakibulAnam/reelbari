import React from "react";
import { FONT_STACK, fontStack } from "../fonts";
import { Ink, Line, mixC, shadeC, tintOf, type Pen } from "./pen";
import type { PropNow } from "./plan";

/**
 * Drawing the first-person props from base parts, in a pen (pen.tsx), in their family (props.ts) and their state
 * (plan.ts). Each prop is drawn in its own frame: base centre at (0, 0), up is -y, ~1 unit = 1 px at scale 1.
 *
 * Containers are drawn in two parts, `back` (the inside, the liquid) and `front` (the body in front of the inside),
 * so the layer can draw a spoon or a washing hand BETWEEN them and it reads as being in the pot, not on top of it.
 */

const f1 = (n: number) => (Number.isFinite(n) ? n.toFixed(1) : "0");
const ell = (cx: number, cy: number, rx: number, ry: number) => `M${f1(cx - rx)} ${f1(cy)} a${f1(rx)} ${f1(ry)} 0 1 0 ${f1(rx * 2)} 0 a${f1(rx)} ${f1(ry)} 0 1 0 ${f1(-rx * 2)} 0 Z`;
const rr = (x: number, y: number, w: number, h: number, r: number) => {
  const q = Math.max(0, Math.min(r, w / 2, h / 2));
  return `M${f1(x + q)} ${f1(y)} H${f1(x + w - q)} Q${f1(x + w)} ${f1(y)} ${f1(x + w)} ${f1(y + q)} V${f1(y + h - q)} Q${f1(x + w)} ${f1(y + h)} ${f1(x + w - q)} ${f1(y + h)} H${f1(x + q)} Q${f1(x)} ${f1(y + h)} ${f1(x)} ${f1(y + h - q)} V${f1(y + q)} Q${f1(x)} ${f1(y)} ${f1(x + q)} ${f1(y)} Z`;
};
const poly = (pts: [number, number][]) => pts.map((p, i) => `${i ? "L" : "M"}${f1(p[0])} ${f1(p[1])}`).join(" ") + " Z";
const pl = (pts: [number, number][]) => pts.map((p, i) => `${i ? "L" : "M"}${f1(p[0])} ${f1(p[1])}`).join(" ");
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);
const BN = "০১২৩৪৫৬৭৮৯";
export const bnDigits = (n: number | string) => String(n).replace(/[0-9]/g, (d) => BN[Number(d)]);

/** a thick line with an outline: a handle, a spout, a spoon's stem */
const Tube: React.FC<{ pen: Pen; d: string; w: number; c: string }> = ({ pen, d, w, c }) => (
  <g>
    <path d={d} fill="none" stroke={pen.ink} strokeWidth={w + pen.ow * 2} strokeLinecap="round" strokeLinejoin="round" />
    <path d={d} fill="none" stroke={pen.style === "flat" ? c : pen.style === "doodle" ? mixC(pen.paper, c, 0.45) : mixC(pen.paper, c, 0.25)} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
  </g>
);

/** steam curls over something hot, drifting with time */
const Steam: React.FC<{ pen: Pen; x: number; y: number; sec: number; w?: number }> = ({ pen, x, y, sec, w = 60 }) => (
  <g opacity={0.75}>
    {[0, 1, 2].map((i) => {
      const ph = sec * 1.6 + i * 2.1, dx = (i - 1) * w * 0.45, rise = ((sec * 0.35 + i * 0.33) % 1);
      const y0 = y - 10 - rise * 30;
      return <path key={i} d={`M${f1(x + dx)} ${f1(y0)} q${f1(18 * Math.sin(ph))} -30 0 -60 q${f1(-18 * Math.sin(ph + 1))} -30 0 -60`} fill="none" stroke={pen.style === "flat" ? "#ffffff" : pen.ink} strokeWidth={pen.style === "flat" ? 9 : 4} strokeLinecap="round" opacity={(1 - rise) * 0.9} />;
    })}
  </g>
);

/** a checked cloth pattern over a box (gamchha, lungi): stripes both ways, clipped to the cloth */
const Checks: React.FC<{ pen: Pen; id: string; d: string; x: number; y: number; w: number; h: number; a: string; b: string; step?: number }> = ({ pen, id, d, x, y, w, h, a, b, step = 46 }) => {
  if (pen.style === "stick") return <g clipPath={`url(#${pen.uid}${id})`}><clipPath id={`${pen.uid}${id}`}><path d={d} /></clipPath>{Array.from({ length: Math.ceil(w / step) + 1 }, (_, i) => <path key={i} d={`M${f1(x + i * step)} ${f1(y)} V${f1(y + h)}`} stroke={pen.ink} strokeWidth={2} opacity={0.35} />)}</g>;
  const col = (c: string) => (pen.style === "doodle" ? mixC(pen.paper, c, 0.55) : c);
  return (
    <g>
      <clipPath id={`${pen.uid}${id}`}><path d={d} /></clipPath>
      <g clipPath={`url(#${pen.uid}${id})`} opacity={0.85}>
        {Array.from({ length: Math.ceil(w / step) + 1 }, (_, i) => <rect key={`v${i}`} x={x + i * step} y={y} width={step * 0.34} height={h} fill={col(i % 3 === 0 ? b : a)} opacity={0.55} />)}
        {Array.from({ length: Math.ceil(h / step) + 1 }, (_, i) => <rect key={`h${i}`} x={x} y={y + i * step} width={w} height={step * 0.34} fill={col(i % 3 === 0 ? b : a)} opacity={0.5} />)}
      </g>
    </g>
  );
};

type Part = "all" | "back" | "front";
type DrawProps = { p: PropNow; pen: Pen; part: Part; sec: number; uid: string };

// ───────────── containers ─────────────
function cupShape(v: number, k: number) {
  const w = [150, 140, 160, 132][v] + k * 16, h = [118, 124, 108, 100][v], bw = [100, 128, 96, 78][v];
  return { w, h, bw };
}
const Cup: React.FC<DrawProps> = ({ p, pen, part, sec }) => {
  const { c, v, k } = p.fam;
  const { w, h, bw } = cupShape(v, k);
  const top = -h - 10, rx = w / 2, ry = 17;
  const body = v === 2
    ? `M${-rx} ${top} C${-rx - 14} ${top + h * 0.55} ${-bw / 2 - 10} -12 ${-bw / 2} -12 H${bw / 2} C${bw / 2 + 10} -12 ${rx + 14} ${top + h * 0.55} ${rx} ${top} A${rx} ${ry} 0 0 1 ${-rx} ${top} Z`
    : `M${-rx} ${top} L${-bw / 2} -14 Q0 -4 ${bw / 2} -14 L${rx} ${top} A${rx} ${ry} 0 0 1 ${-rx} ${top} Z`;
  const lv = clamp01(p.state.level);
  const back = (
    <g>
      {/* the saucer */}
      <Ink pen={pen} d={ell(0, -8, w * 0.78, 22)} c={c[2] ?? c[0]} />
      <Ink pen={pen} d={ell(0, top, rx, ry)} c={shadeC(c[0], 0.35)} />
      {lv > 0.02 ? <Ink pen={pen} d={ell(0, top + 4 + (1 - lv) * 14, rx * 0.86, ry * 0.72)} c={tintOf(pen, p.state.liquid)} noLine={pen.style === "flat"} /> : null}
    </g>
  );
  const front = (
    <g>
      <Tube pen={pen} d={`M${rx - 8} ${top + 22} C${rx + 52} ${top + 18} ${rx + 52} ${top + h * 0.75} ${rx - 14} ${top + h * 0.7}`} w={14} c={c[0]} />
      <Ink pen={pen} d={body} c={c[0]} shade />
      <Line pen={pen} d={`M${-rx + 6} ${top + 24} Q0 ${top + 24 + ry} ${rx - 6} ${top + 24}`} c={c[1]} w={v === 1 ? 6 : 11} />
      {v === 1 ? <Line pen={pen} d={`M${-rx * 0.4} ${top + 60} l20 -14 l20 14`} c={c[1]} w={5} /> : null}
      <path d={`M${-rx} ${top} A${rx} ${ry} 0 0 0 ${rx} ${top}`} fill="none" stroke={pen.ink} strokeWidth={pen.ow} />
      {lv > 0.3 && p.state.liquid !== "#9fc9dc" ? <Steam pen={pen} x={0} y={top - 10} sec={sec} /> : null}
    </g>
  );
  return part === "back" ? back : part === "front" ? front : <g>{back}{front}</g>;
};

const TeaGlass: React.FC<DrawProps> = ({ p, pen, part, sec }) => {
  const { c, v } = p.fam;
  const h = [150, 140, 160][v], tw = [96, 104, 90][v], bw = [70, 80, 74][v];
  const body = `M${-tw / 2} ${-h} L${-bw / 2} -4 H${bw / 2} L${tw / 2} ${-h} Z`;
  const lv = clamp01(p.state.level), ly = -4 - (h - 14) * lv;
  const wAt = (y: number) => lerp(bw, tw, -y / h);
  const back = lv > 0.02 ? <Ink pen={pen} d={`M${-wAt(ly) / 2} ${ly} L${-bw / 2 + 3} -6 H${bw / 2 - 3} L${wAt(ly) / 2} ${ly} Z`} c={tintOf(pen, p.state.liquid)} noLine /> : <g />;
  const front = (
    <g>
      <path d={body} fill={pen.style === "flat" ? c[0] : pen.paper} opacity={0.35} stroke={pen.ink} strokeWidth={pen.ow} strokeLinejoin="round" />
      <path d={ell(0, -h, tw / 2, 10)} fill="none" stroke={pen.ink} strokeWidth={pen.ow * 0.8} />
      <Line pen={pen} d={`M${-tw / 2 + 14} ${-h + 20} L${-bw / 2 + 12} -20`} c="#ffffff" w={6} opacity={0.7} />
      {lv > 0.3 && p.state.liquid !== "#9fc9dc" ? <Steam pen={pen} x={0} y={-h - 8} sec={sec} w={40} /> : null}
    </g>
  );
  return part === "back" ? back : part === "front" ? front : <g>{back}{front}</g>;
};

const Kettle: React.FC<DrawProps> = ({ p, pen, sec }) => {
  const { c, v, k } = p.fam;
  const w = [230, 200, 240, 250][v] + k * 20, h = [150, 175, 140, 125][v];
  const body = v === 2 ? rr(-w / 2, -h - 10, w, h, 30) : `M${-w / 2} -10 C${-w / 2 - 10} ${-h * 0.6} ${-w * 0.32} ${-h - 10} 0 ${-h - 10} C${w * 0.32} ${-h - 10} ${w / 2 + 10} ${-h * 0.6} ${w / 2} -10 Z`;
  const sp = p.def.spout ?? { x: -178, y: -168 };
  return (
    <g>
      <Tube pen={pen} d={`M${-w * 0.36} ${-h * 0.4} Q${sp.x + 20} ${-h * 0.45} ${sp.x} ${sp.y}`} w={22} c={c[0]} />
      <Tube pen={pen} d={`M${-w * 0.3} ${-h + 10} C${-w * 0.3} ${-h - 110} ${w * 0.3} ${-h - 110} ${w * 0.3} ${-h + 10}`} w={14} c={v === 3 ? "#2b2b2b" : c[1]} />
      <Ink pen={pen} d={body} c={c[0]} shade />
      <Ink pen={pen} d={ell(0, -h - 10, w * 0.24, 14)} c={c[1]} />
      <Ink pen={pen} d={ell(0, -h - 26, 14, 10)} c={v === 3 ? "#2b2b2b" : c[1]} />
      {v === 2 ? <Line pen={pen} d={`M${-w / 2 + 6} ${-h * 0.45} H${w / 2 - 6}`} c="#ffffff" w={8} /> : null}
      {pen.style === "flat" ? <path d={`M${-w * 0.3} ${-h * 0.75} Q${-w * 0.36} ${-h * 0.4} ${-w * 0.28} ${-h * 0.2}`} stroke="#ffffff" strokeWidth={8} fill="none" opacity={0.5} strokeLinecap="round" /> : null}
      {p.state.level > 0.2 && p.state.wet > 0 ? <Steam pen={pen} x={sp.x} y={sp.y} sec={sec} w={30} /> : null}
    </g>
  );
};

const Hari: React.FC<DrawProps> = ({ p, pen, part, sec }) => {
  const { c, v, k } = p.fam;
  const w = [290, 270, 300, 260][v] + k * 20, h = [150, 165, 140, 170][v];
  const top = -h, rx = w / 2, ry = 30;
  const body = v === 1 || v === 3
    ? `M${-rx} ${top} C${-rx - 40} ${top + h * 0.6} ${-rx * 0.6} -4 0 -4 C${rx * 0.6} -4 ${rx + 40} ${top + h * 0.6} ${rx} ${top} A${rx} ${ry} 0 0 1 ${-rx} ${top} Z`
    : `M${-rx} ${top} L${-rx + 18} -16 Q0 0 ${rx - 18} -16 L${rx} ${top} A${rx} ${ry} 0 0 1 ${-rx} ${top} Z`;
  const lv = clamp01(p.state.level);
  const ripple = p.state.wet > 0 && p.state.wet < 1;
  const back = (
    <g>
      <Ink pen={pen} d={ell(0, top, rx, ry)} c={shadeC(c[0], 0.45)} />
      {lv > 0.02 ? <Ink pen={pen} d={ell(0, top + 6 + (1 - lv) * 18, rx * 0.88, ry * 0.75)} c={tintOf(pen, p.state.liquid)} noLine={pen.style === "flat"} /> : null}
      {lv > 0.02 && ripple ? [0.35, 0.65].map((r, i) => <path key={i} d={ell(Math.sin(sec * 5 + i) * 20, top + 8 + (1 - lv) * 18, rx * r * 0.8, ry * r * 0.6)} fill="none" stroke={pen.style === "flat" ? "#ffffff" : pen.ink} strokeWidth={3} opacity={0.5} />) : null}
    </g>
  );
  const front = (
    <g>
      <Ink pen={pen} d={body} c={c[0]} shade />
      <path d={`M${-rx} ${top} A${rx} ${ry} 0 0 0 ${rx} ${top}`} fill="none" stroke={pen.ink} strokeWidth={pen.ow * 1.6} />
      {v === 1 ? <Line pen={pen} d={`M${-rx * 0.8} ${top + h * 0.4} Q0 ${top + h * 0.55} ${rx * 0.8} ${top + h * 0.4}`} c={c[1]} w={6} /> : null}
      {lv > 0.3 && p.state.liquid !== "#9fc9dc" ? <Steam pen={pen} x={0} y={top - 16} sec={sec} w={90} /> : null}
    </g>
  );
  return part === "back" ? back : part === "front" ? front : <g>{back}{front}</g>;
};

const Jug: React.FC<DrawProps> = ({ p, pen, part }) => {
  const { c, v } = p.fam;
  const w = [130, 140, 120][v], h = 176;
  const lv = clamp01(p.state.level);
  const back = (
    <g>
      <Ink pen={pen} d={ell(0, -h, w / 2, 14)} c={shadeC(c[0], 0.35)} />
      {lv > 0.05 ? <Ink pen={pen} d={ell(0, -h + 6, w / 2 - 8, 10)} c={tintOf(pen, p.state.liquid)} noLine /> : null}
    </g>
  );
  const front = (
    <g>
      <Tube pen={pen} d={`M${w / 2 - 4} ${-h + 30} C${w / 2 + 50} ${-h + 30} ${w / 2 + 50} ${-h + 120} ${w / 2 - 6} ${-h + 128}`} w={14} c={c[0]} />
      <Ink pen={pen} d={`M${-w / 2} ${-h} Q${-w / 2 - 22} ${-h - 10} ${-w / 2 - 26} ${-h - 4} L${-w / 2 + 4} -10 Q0 0 ${w / 2 - 4} -10 L${w / 2} ${-h} A${w / 2} 14 0 0 1 ${-w / 2} ${-h} Z`} c={c[0]} shade />
      <path d={`M${-w / 2} ${-h} A${w / 2} 14 0 0 0 ${w / 2} ${-h}`} fill="none" stroke={pen.ink} strokeWidth={pen.ow} />
    </g>
  );
  return part === "back" ? back : part === "front" ? front : <g>{back}{front}</g>;
};

const Basin: React.FC<DrawProps> = ({ p, pen, part, sec }) => {
  const { c, v } = p.fam;
  const w = [440, 400, 460][v], h = [160, 190, 150][v], rx = w / 2, ry = 46, top = -h;
  const wet = p.state.wet > 0 && p.state.wet < 1;
  const back = (
    <g>
      <Ink pen={pen} d={ell(0, top, rx, ry)} c={shadeC(c[0], 0.3)} />
      <Ink pen={pen} d={ell(0, top + 12, rx * 0.9, ry * 0.75)} c={tintOf(pen, c[2] ?? "#9fd0e8")} noLine={pen.style === "flat"} />
      {wet ? [0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={Math.sin(sec * 3 + i * 2) * rx * 0.6} cy={top + 6 + Math.cos(sec * 2 + i) * ry * 0.4} r={10 + (i % 3) * 6} fill="#ffffff" opacity={0.8} stroke={pen.style === "flat" ? "none" : pen.ink} strokeWidth={2} />) : null}
    </g>
  );
  const front = (
    <g>
      <Ink pen={pen} d={`M${-rx} ${top} Q${-rx + 10} -10 ${-rx * 0.55} -6 H${rx * 0.55} Q${rx - 10} -10 ${rx} ${top} A${rx} ${ry} 0 0 1 ${-rx} ${top} Z`} c={c[0]} shade />
      <path d={`M${-rx} ${top} A${rx} ${ry} 0 0 0 ${rx} ${top}`} fill="none" stroke={pen.ink} strokeWidth={pen.ow * 1.5} />
      {wet ? [0, 1, 2].map((i) => { const u = (sec * 1.3 + i / 3) % 1; return <path key={i} d={ell(-rx * 0.5 + i * rx * 0.5, top - 20 + u * 60, 6, 9)} fill={tintOf(pen, "#9fd0e8")} stroke={pen.ink} strokeWidth={2} opacity={1 - u} />; }) : null}
    </g>
  );
  return part === "back" ? back : part === "front" ? front : <g>{back}{front}</g>;
};

// ───────────── tools ─────────────
const Spoon: React.FC<DrawProps> = ({ p, pen }) => {
  const { c, v } = p.fam;
  const leaves = p.state.liquid === "#4a2a14" && p.state.level > 0.3;
  return (
    <g>
      <Tube pen={pen} d={`M0 -40 L0 ${v === 1 ? -240 : -220}`} w={v === 1 ? 18 : 13} c={c[0]} />
      <Ink pen={pen} d={ell(0, -22, v === 2 ? 28 : 24, 30)} c={c[0]} />
      {leaves && p.heldBy ? [0, 1, 2, 3, 4].map((i) => <circle key={i} cx={-10 + (i % 3) * 10} cy={-30 + Math.floor(i / 3) * 12} r={5} fill={pen.style === "stick" ? pen.ink : "#4a2a14"} />) : null}
    </g>
  );
};
const Knife: React.FC<DrawProps> = ({ p, pen }) => {
  const { c, v } = p.fam;
  const blade = v === 1 ? poly([[-170, -4], [40, -46], [40, 0], [-150, 0]]) : v === 2 ? poly([[-130, -18], [40, -36], [40, 0], [-120, 0]]) : `M-165 -20 Q-60 -54 40 -46 L40 0 L-150 0 Q-168 -6 -165 -20 Z`;
  return (
    <g>
      <Ink pen={pen} d={blade} c={c[0]} />
      {pen.style === "flat" ? <path d="M-130 -10 L30 -12" stroke="#ffffff" strokeWidth={5} opacity={0.6} /> : null}
      <Ink pen={pen} d={rr(40, -38, 130, 34, 14)} c={c[1]} />
      <circle cx={80} cy={-21} r={4} fill={pen.ink} /><circle cx={130} cy={-21} r={4} fill={pen.ink} />
    </g>
  );
};
const Peeler: React.FC<DrawProps> = ({ p, pen }) => (
  <g>
    <Ink pen={pen} d={`M-110 -34 H-30 V-6 H-110 Z`} c="#d0d5d9" />
    <Line pen={pen} d="M-104 -20 H-36" c="#6b7076" w={3} />
    <Ink pen={pen} d={rr(-30, -32, 150, 26, 12)} c={p.fam.c[1]} />
  </g>
);
const Pen_: React.FC<DrawProps> = ({ p, pen }) => {
  const { c, v } = p.fam;
  return (
    <g>
      <Ink pen={pen} d={poly([[0, 0], [-8, -26], [8, -26]])} c="#c9ced3" />
      <Ink pen={pen} d={rr(-11, -190, 22, 166, 8)} c={v === 2 ? "#2b2b2b" : c[1]} />
      <Ink pen={pen} d={rr(-12, -190, 24, 60, 8)} c={c[0]} />
      {v !== 1 ? <Line pen={pen} d="M14 -180 V-140" c={c[0]} w={5} /> : null}
    </g>
  );
};

// ───────────── food ─────────────
const Potato: React.FC<DrawProps> = ({ p, pen }) => {
  const { c, v } = p.fam;
  const w = v === 3 ? 190 : v === 1 ? 120 : 140, h = v === 3 ? 74 : v === 1 ? 110 : 96;
  const sl = Math.max(0, Math.min(6, p.state.slices));
  const cut = Math.min(0.75, sl * 0.12);
  const right = w / 2 - cut * w;
  const shape = v === 2
    ? `M0 ${-h - 18} C${w * 0.7} ${-h * 0.8} ${w * 0.55} 0 0 -2 C${-w * 0.55} 0 ${-w * 0.7} ${-h * 0.8} 0 ${-h - 18} Z`
    : v === 3
      ? `M${-w / 2} ${-h / 2} C${-w / 2} ${-h - 6} ${right} ${-h + 10} ${right} ${-h / 2} C${right} -6 ${-w / 2} 4 ${-w / 2} ${-h / 2} Z`
      : `M${-w / 2} ${-h / 2} C${-w / 2} ${-h - 8} ${right - 10} ${-h - 4} ${right} ${-h / 2} C${right + 4} -4 ${-w / 2 + 6} 6 ${-w / 2} ${-h / 2} Z`;
  const flesh = v === 2 ? "#f3e2f0" : v === 3 ? "#e8f0c8" : "#f3e3a8";
  const pe = clamp01(p.state.peel);
  return (
    <g>
      <Ink pen={pen} d={shape} c={c[0]} shade />
      {pe > 0 ? <g><clipPath id={`${pen.uid}peel${p.id}`}><rect x={-w} y={-h - 30} width={w * 2} height={(h + 30) * pe} /></clipPath><g clipPath={`url(#${pen.uid}peel${p.id})`}><Ink pen={pen} d={shape} c={flesh} /></g></g> : null}
      {v === 2 ? <Line pen={pen} d={`M0 ${-h - 10} Q${-w * 0.25} ${-h / 2} 0 -6 M0 ${-h - 10} Q${w * 0.25} ${-h / 2} 0 -6`} c={c[1]} w={3} /> : null}
      {v === 3 ? <Ink pen={pen} d={`M${-w / 2 - 4} ${-h / 2} q-26 -10 -30 -26 q16 2 34 14 Z`} c="#3c7a3a" /> : null}
      {v < 2 && pe < 0.9 ? [[-0.2, -0.6], [0.15, -0.35], [-0.05, -0.75]].map(([x, y], i) => <circle key={i} cx={x * w} cy={y * h} r={4} fill={c[1]} stroke={pen.style === "flat" ? "none" : pen.ink} strokeWidth={1.5} />) : null}
      {sl > 0 ? Array.from({ length: sl }, (_, i) => <g key={i} transform={`translate(${right + 26 + i * 24} ${-h / 2 + (i % 2) * 8}) rotate(${12 + i * 6})`}><Ink pen={pen} d={ell(0, 0, 11, h * 0.42)} c={flesh} w={pen.ow * 0.7} /></g>) : null}
      {sl > 0 ? <Ink pen={pen} d={ell(right, -h / 2, 10, h * 0.42)} c={flesh} w={pen.ow * 0.7} /> : null}
    </g>
  );
};
const TeaTin: React.FC<DrawProps> = ({ p, pen }) => {
  const { c } = p.fam;
  return (
    <g>
      <Ink pen={pen} d={rr(-62, -150, 124, 146, 14)} c={c[0]} shade />
      <Ink pen={pen} d={rr(-66, -164, 132, 30, 10)} c={shadeC(c[0], 0.2)} />
      <Ink pen={pen} d={`M0 -110 C30 -110 34 -70 0 -48 C-34 -70 -30 -110 0 -110 Z`} c={c[1]} w={pen.ow * 0.7} />
      <Line pen={pen} d="M0 -104 V-54" c={c[0]} w={3} />
    </g>
  );
};

// ───────────── paper things ─────────────
const Writing: React.FC<{ pen: Pen; text: string; ink: number; x: number; y: number; w: number; color: string; size?: number; chalk?: boolean; id: string }> = ({ pen, text, ink, x, y, w, color, size = 46, chalk, id }) => {
  const e = clamp01(ink);
  if (e <= 0) return null;
  // the words are revealed left to right as the pen goes (two lines: the text is split at a space near the middle)
  const words = (text || "").split(" ");
  const half = Math.ceil(words.length / 2);
  const lines = text ? [words.slice(0, half).join(" "), words.slice(half).join(" ")].filter(Boolean) : [];
  const col = pen.style === "flat" ? color : chalk ? "#f4f1e6" : pen.ink;
  return (
    <g>
      {lines.length ? lines.map((ln, i) => {
        const shown = clamp01(e * lines.length - i);
        if (shown <= 0) return null;
        return (
          <g key={i}>
            <clipPath id={`${pen.uid}${id}w${i}`}><rect x={x - 10} y={y + i * 70 - size - 6} width={(w + 20) * shown} height={size + 30} /></clipPath>
            <text x={x} y={y + i * 70} fontFamily={fontStack("baloo")} fontSize={size} fill={chalk ? "#f4f1e6" : col} clipPath={`url(#${pen.uid}${id}w${i})`} opacity={chalk ? 0.9 : 1}>{ln}</text>
          </g>
        );
      }) : <path d={Array.from({ length: Math.ceil(e * 14) }, (_, i) => `${i ? "" : `M${x} ${y}`} q10 -24 20 0 t20 0`).join(" ")} fill="none" stroke={col} strokeWidth={4} />}
    </g>
  );
};

const Notebook: React.FC<DrawProps> = ({ p, pen }) => {
  const { c } = p.fam;
  const w = 290, h = 380;
  const left = poly([[-w - 6, 0], [-10, 6], [-14, -h], [-w + 22, -h + 10]]), right = poly([[w + 6, 0], [10, 6], [14, -h], [w - 22, -h + 10]]);
  const turn = clamp01(p.state.turn);
  return (
    <g>
      <Ink pen={pen} d={poly([[-w - 18, 10], [w + 18, 10], [w - 8, -h - 6], [-w + 8, -h - 6]])} c={c[0]} />
      <Ink pen={pen} d={left} c={c[1]} />
      <Ink pen={pen} d={right} c={c[1]} />
      {[1, 2, 3, 4, 5, 6, 7].map((i) => <g key={i}><path d={`M${-w + 30} ${-h + i * 48} H-26 M26 ${-h + i * 48} H${w - 26}`} stroke={pen.style === "stick" ? pen.ink : "#8fb3d9"} strokeWidth={2} opacity={pen.style === "stick" ? 0.25 : 0.8} /></g>)}
      <path d={`M${50} ${-h + 10} V-4`} stroke="#e07a7a" strokeWidth={2} opacity={pen.style === "stick" ? 0 : 0.8} />
      <Writing pen={pen} id={`nb${p.id}`} text={p.state.text} ink={p.state.ink} x={70} y={-h + 92} w={210} color="#1f3aa0" size={40} />
      {turn > 0 ? <PageCurl pen={pen} w={w} h={h} turn={turn} c={c[1]} /> : null}
    </g>
  );
};
const PageCurl: React.FC<{ pen: Pen; w: number; h: number; turn: number; c: string }> = ({ pen, w, h, turn, c }) => {
  // a page lifts at the corner and swings over the spine: its outer edge runs from +w to -w, rising in the middle
  const x = w * Math.cos(turn * Math.PI), lift = Math.sin(turn * Math.PI) * 120;
  return <Ink pen={pen} d={`M0 4 L${f1(x)} ${f1(-lift * 0.3)} Q${f1(x * 1.05)} ${f1(-h / 2 - lift)} ${f1(x * 0.95)} ${f1(-h - lift * 0.5)} L0 ${-h} Z`} c={mixC(c, "#ffffff", 0.3)} />;
};
const Book: React.FC<DrawProps> = ({ p, pen }) => {
  const { c } = p.fam;
  const w = 290, h = 380;
  return (
    <g>
      <Ink pen={pen} d={poly([[-w - 18, 12], [w + 18, 12], [w + 4, -h - 8], [-w - 4, -h - 8]])} c={c[0]} />
      <Ink pen={pen} d={`M${-w} 0 Q${-w / 2} -10 -6 6 L-6 ${-h} Q${-w / 2} ${-h - 16} ${-w + 8} ${-h} Z`} c={c[1]} />
      <Ink pen={pen} d={`M${w} 0 Q${w / 2} -10 6 6 L6 ${-h} Q${w / 2} ${-h - 16} ${w - 8} ${-h} Z`} c={c[1]} />
      {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${-w + 34} ${-h + 40 + i * 36} H-34 M34 ${-h + 40 + i * 36} H${w - 34 - (i === 8 ? 90 : 0)}`} stroke={pen.style === "flat" ? "#8a8578" : pen.ink} strokeWidth={5} opacity={0.35} strokeDasharray={i % 3 === 1 ? "60 14 30 14" : "90 12"} />)}
      <text x={w - 40} y={-14} fontFamily={FONT_STACK} fontSize={22} fill={pen.ink} opacity={0.6}>{bnDigits(12 + Math.floor(p.state.page) * 2)}</text>
      {p.state.turn > 0 ? <PageCurl pen={pen} w={w} h={h} turn={p.state.turn} c={c[1]} /> : null}
    </g>
  );
};
const Slate: React.FC<DrawProps> = ({ p, pen }) => {
  const { c } = p.fam;
  const d = clamp01(p.state.dirty) * (1 - clamp01(p.state.wiped));
  return (
    <g>
      <Ink pen={pen} d={rr(-220, -320, 440, 320, 16)} c={c[1]} />
      <Ink pen={pen} d={rr(-196, -296, 392, 272, 6)} c={pen.style === "flat" ? c[0] : "#3a3f3c"} />
      <Writing pen={pen} id={`sl${p.id}`} text={p.state.text} ink={p.state.ink} x={-170} y={-210} w={340} color="#f4f1e6" size={48} chalk />
      {d > 0 ? <ellipse cx={-40} cy={-160} rx={150 * d} ry={70 * d} fill="#f4f1e6" opacity={0.28} /> : null}
    </g>
  );
};
const Paper: React.FC<DrawProps> = ({ p, pen, sec }) => {
  const { c } = p.fam;
  const f = Math.max(0, Math.min(6, p.state.fold));
  const a = Math.floor(f), t = f - a;
  // the step set of a paper boat: each fold lands on a drawn state; between two, a quick cross-fade (the smear)
  const S = (i: number) => {
    const W = 190, H = 380;
    switch (i) {
      case 0: return [poly([[-W, 0], [W, 0], [W, -H], [-W, -H]])];
      case 1: return [poly([[-W, 0], [W, 0], [W, -H / 2], [-W, -H / 2]])];
      case 2: return [poly([[-W, 0], [W, 0], [W, -40], [0, -H * 0.62], [-W, -40]]), pl([[-W, -40], [W, -40]])];
      case 3: return [poly([[-W - 10, -20], [W + 10, -20], [0, -H * 0.66]]), pl([[-W, -54], [W, -54]])];
      case 4: return [poly([[0, 0], [W * 0.72, -H * 0.36], [0, -H * 0.72], [-W * 0.72, -H * 0.36]]), pl([[0, 0], [0, -H * 0.72]])];
      case 5: return [poly([[-W * 0.7, -30], [W * 0.7, -30], [0, -H * 0.52]]), pl([[-W * 0.6, -60], [W * 0.6, -60]])];
      default: return [poly([[-W * 1.05, -110], [W * 1.05, -110], [W * 0.66, -8], [-W * 0.66, -8]]), poly([[-W * 0.42, -110], [0, -H * 0.62], [W * 0.42, -110]])];
    }
  };
  const draw = (i: number, op: number) => (
    <g opacity={op} transform={i === 6 ? `rotate(${Math.sin(sec * 2) * 2})` : undefined}>
      {S(i).map((d, j) => (d.endsWith("Z") ? <Ink key={j} pen={pen} d={d} c={j ? shadeC(c[0], 0.06) : c[0]} /> : <Line key={j} pen={pen} d={d} c={c[1]} w={3} />))}
    </g>
  );
  return <g>{t > 0.02 ? <>{draw(a, 1 - t)}{draw(Math.min(6, a + 1), t)}</> : draw(a, 1)}</g>;
};

// ───────────── machines ─────────────
const Laptop: React.FC<DrawProps> = ({ p, pen, sec }) => {
  const { c } = p.fam;
  const lines = Math.max(0, Math.min(6, p.state.lines));
  return (
    <g>
      <Ink pen={pen} d={rr(-300, -640, 600, 390, 18)} c={c[1]} />
      <Ink pen={pen} d={rr(-276, -616, 552, 340, 8)} c={pen.style === "stick" ? pen.paper : c[2]} />
      {Array.from({ length: Math.ceil(lines) }, (_, i) => <rect key={i} x={-246} y={-580 + i * 44} width={i === Math.ceil(lines) - 1 ? 420 * (lines - i) : 420 - (i % 2) * 120} height={16} rx={8} fill={pen.style === "flat" ? "#3a4048" : pen.ink} opacity={0.6} />)}
      {Math.floor(sec * 2) % 2 ? <rect x={-246 + Math.min(420, (lines % 1) * 420 + 6)} y={-584 + Math.floor(lines) * 44} width={6} height={26} fill={pen.ink} /> : null}
      <Ink pen={pen} d={poly([[-330, 0], [330, 0], [290, -250], [-290, -250]])} c={c[0]} />
      {Array.from({ length: 4 }, (_, r) => Array.from({ length: 11 }, (_, i) => {
        const y = -225 + r * 42, inset = 18 + (3 - r) * 8, x = -290 + inset + i * ((580 - inset * 2) / 11);
        return <rect key={`${r}${i}`} x={x} y={y} width={(580 - inset * 2) / 11 - 8} height={30} rx={4} fill={pen.style === "flat" ? c[1] : "none"} stroke={pen.style === "flat" ? "none" : pen.ink} strokeWidth={2} opacity={0.8} />;
      }))}
      <rect x={-90} y={-50} width={180} height={34} rx={6} fill={pen.style === "flat" ? shadeC(c[0], 0.15) : "none"} stroke={pen.ink} strokeWidth={2} />
    </g>
  );
};
const Phone: React.FC<DrawProps> = ({ p, pen }) => {
  const { c } = p.fam;
  const scroll = p.state.scroll * 150;
  const cards = [c[1], c[2], "#f2c14e", "#56b38a", "#e85d75", "#3d7fd8"];
  return (
    <g>
      <Ink pen={pen} d={rr(-80, -330, 160, 326, 26)} c={c[0]} />
      <clipPath id={`${pen.uid}ph${p.id}`}><rect x={-68} y={-312} width={136} height={290} rx={14} /></clipPath>
      <rect x={-68} y={-312} width={136} height={290} rx={14} fill={pen.style === "flat" ? "#f7f7f7" : pen.paper} />
      <g clipPath={`url(#${pen.uid}ph${p.id})`}>
        {Array.from({ length: 8 }, (_, i) => {
          const y = -300 + i * 150 - (scroll % 900);
          return <g key={i}><rect x={-58} y={y} width={116} height={86} rx={10} fill={pen.style === "stick" ? "none" : tintOf(pen, cards[i % cards.length])} stroke={pen.style === "flat" ? "none" : pen.ink} strokeWidth={2} /><rect x={-58} y={y + 96} width={80} height={10} rx={5} fill={pen.ink} opacity={0.35} /><rect x={-58} y={y + 114} width={104} height={10} rx={5} fill={pen.ink} opacity={0.2} /></g>;
        })}
      </g>
      <circle cx={0} cy={-322} r={4} fill={pen.ink} />
    </g>
  );
};
const Button: React.FC<DrawProps> = ({ p, pen }) => {
  const { c, v } = p.fam;
  if (v === 1) {
    // a lift's call panel: one round button that lights
    const lit = p.state.on >= 0.5;
    return (
      <g>
        <Ink pen={pen} d={rr(-90, -240, 180, 230, 16)} c="#c7ccd2" />
        <Ink pen={pen} d={ell(0, -115 + p.state.pressed * 4, 46, 46)} c={lit ? "#ffd23f" : c[1]} />
        <path d="M-16 -104 L0 -128 L16 -104 Z" fill={pen.ink} />
        {lit ? <circle cx={0} cy={-115} r={70} fill="#ffd23f" opacity={0.25} /> : null}
      </g>
    );
  }
  return (
    <g>
      <Ink pen={pen} d={rr(-160, -220, 320, 210, 14)} c={c[0]} />
      {[-90, 0, 90].map((x, i) => {
        const on = i === 1 ? p.state.on >= 0.5 : i === 0;
        return (
          <g key={x}>
            <Ink pen={pen} d={rr(x - 30, -170, 60, 110, 8)} c={c[1]} w={pen.ow * 0.7} />
            <Ink pen={pen} d={on ? rr(x - 24, -164, 48, 50, 6) : rr(x - 24, -116, 48, 50, 6)} c={c[2] === "#c0392b" && on ? "#c0392b" : shadeC(c[0], 0.12)} w={pen.ow * 0.6} />
          </g>
        );
      })}
      <circle cx={130} cy={-196} r={8} fill={p.state.on >= 0.5 ? "#e74c3c" : "#7f8c8d"} stroke={pen.ink} strokeWidth={2} />
    </g>
  );
};

// ───────────── the door ─────────────
const Door: React.FC<DrawProps> = ({ p, pen }) => {
  const { c, v } = p.fam;
  const W = 660, H = 1560, hinge = -330;
  const open = clamp01(p.state.open);
  const a = (open * 72 * Math.PI) / 180, cw = Math.cos(a) * W, sk = Math.sin(a) * 60;
  const rx = hinge + cw;
  const turn = clamp01(p.state.handle) * 35;
  const hx = hinge + (600 / W) * cw, hy = -800;
  return (
    <g>
      {/* the frame and what is beyond: a bright courtyard with a guava tree, so an opening door lets light in */}
      <Ink pen={pen} d={rr(-380, -H - 60, 760, H + 60, 4)} c={c[1]} />
      <rect x={-330} y={-H} width={W} height={H} fill={pen.style === "flat" ? "#fff2c8" : pen.paper} />
      {open > 0.05 ? (
        <g opacity={Math.min(1, open * 2)}>
          <rect x={-330} y={-H * 0.42} width={W} height={H * 0.42} fill={tintOf(pen, "#9cc76a")} />
          <Ink pen={pen} d={rr(120, -H * 0.8, 40, H * 0.4, 10)} c="#7a5236" />
          <Ink pen={pen} d={ell(140, -H * 0.82, 150, 110)} c="#4f8a3d" />
          <Line pen={pen} d={`M-300 ${-H * 0.42} H300`} c="#6a8f4a" w={4} />
          <circle cx={-180} cy={-H * 0.8} r={50} fill={tintOf(pen, "#ffd23f")} />
        </g>
      ) : null}
      <Ink pen={pen} d={poly([[hinge, 0], [rx, sk], [rx, -H - sk], [hinge, -H]])} c={c[0]} shade />
      {/* panels: two tall (v0, v1), four (v2) or planks with a kada ring (v3) */}
      {v === 3
        ? Array.from({ length: 5 }, (_, i) => <Line key={i} pen={pen} d={`M${hinge + (cw * (i + 1)) / 6} ${sk * ((i + 1) / 6)} V${-H - sk * ((i + 1) / 6)}`} c={shadeC(c[0], 0.25)} w={4} />)
        : (v === 2 ? [[0.1, 0.08, 0.38, 0.42], [0.55, 0.08, 0.38, 0.42], [0.1, 0.55, 0.38, 0.38], [0.55, 0.55, 0.38, 0.38]] : [[0.12, 0.08, 0.76, 0.38], [0.12, 0.53, 0.76, 0.4]]).map(([x, y, w, h], i) => (
          <Ink key={i} pen={pen} d={poly([[hinge + cw * x, -H + H * y + sk * x], [hinge + cw * (x + w), -H + H * y + sk * (x + w)], [hinge + cw * (x + w), -H + H * (y + h) - sk * (x + w) * 0.3], [hinge + cw * x, -H + H * (y + h) - sk * x * 0.3]])} c={shadeC(c[0], 0.12)} w={pen.ow * 0.7} />
        ))}
      {/* the handle: a lever that turns down, or an iron kada ring (v3) */}
      {v === 3
        ? <g><path d={ell(hx, hy + 60, 34, 34)} fill="none" stroke={pen.ink} strokeWidth={16} /><path d={ell(hx, hy + 60, 34, 34)} fill="none" stroke={pen.style === "flat" ? "#5f6267" : pen.paper} strokeWidth={8} /><circle cx={hx} cy={hy + 26} r={12} fill={pen.ink} /></g>
        : <g transform={`rotate(${turn} ${hx} ${hy})`}><Ink pen={pen} d={ell(hx, hy, 22, 22)} c={c[2]} /><Ink pen={pen} d={rr(hx - 90, hy - 13, 96, 26, 13)} c={c[2]} /></g>}
      {v !== 3 ? <Ink pen={pen} d={ell(hx, hy + 70, 9, 16)} c={pen.ink} /> : null}
    </g>
  );
};

// ───────────── boxes ─────────────
const Box: React.FC<DrawProps> = ({ p, pen, sec }) => {
  const { c, v } = p.fam;
  const trunk = p.kind === "trunk";
  const w = trunk ? 500 : 380, h = trunk ? 250 : 220;
  const open = clamp01(p.state.open);
  const lidH = trunk ? 70 : 64;
  const lift = open * 150, tilt = 1 - open * 0.7;
  return (
    <g>
      <Ink pen={pen} d={poly([[-w / 2, -h], [w / 2, -h], [w / 2 - 30, -h - 60], [-w / 2 + 30, -h - 60]])} c={shadeC(c[0], 0.5)} />
      {open > 0.2 ? (
        <g opacity={Math.min(1, (open - 0.2) * 2)}>
          {trunk
            ? [0, 1, 2].map((i) => <Ink key={i} pen={pen} d={rr(-w / 2 + 40 + i * 20, -h - 40 + i * 16, w - 120, 40, 8)} c={[c[2], "#f2e2b8", c[1]][i]} />)
            : v === 0 ? [[-70, 0], [0, -10], [70, 0], [-35, -40], [35, -40]].map(([x, y], i) => <Ink key={i} pen={pen} d={ell(x, -h - 20 + y, 34, 26)} c={i % 2 ? "#f6efe0" : "#8a4a1f"} />)
              : v === 1 ? <Ink pen={pen} d={rr(-130, -h - 50, 260, 50, 10)} c="#c0392b" /> : <Ink pen={pen} d={rr(-110, -h - 60, 220, 60, 8)} c={c[1]} />}
          {[0, 1, 2, 3].map((i) => <path key={i} d={`M${-120 + i * 80} ${-h - 90 - ((sec * 60 + i * 30) % 60)} l8 -16 l8 16 l-8 16 Z`} fill="#ffd23f" opacity={0.85} />)}
        </g>
      ) : null}
      <Ink pen={pen} d={rr(-w / 2, -h, w, h, trunk ? 10 : 6)} c={c[0]} shade />
      {trunk
        ? <g>{[-0.3, 0, 0.3].map((x, i) => <g key={i}><Ink pen={pen} d={ell(x * w, -h / 2, 30, 26)} c={c[2]} w={pen.ow * 0.6} /><circle cx={x * w} cy={-h / 2} r={9} fill={c[1]} /></g>)}<Line pen={pen} d={`M${-w / 2 + 14} -24 H${w / 2 - 14}`} c={c[1]} w={6} /><Ink pen={pen} d={rr(-22, -h + 6, 44, 40, 6)} c="#c0c6cc" /></g>
        : <g><rect x={-18} y={-h} width={36} height={h} fill={pen.style === "stick" ? "none" : tintOf(pen, c[1])} stroke={pen.style === "flat" ? "none" : pen.ink} strokeWidth={2} /></g>}
      <g transform={`translate(0 ${-h - lift}) scale(1 ${tilt.toFixed(3)})`}>
        <Ink pen={pen} d={rr(-w / 2 - 10, -lidH, w + 20, lidH, 8)} c={trunk ? shadeC(c[0], 0.08) : c[0]} />
        {trunk ? <Line pen={pen} d={`M${-w / 2 + 10} ${-lidH / 2} H${w / 2 - 10}`} c={c[1]} w={6} /> : <rect x={-18} y={-lidH} width={36} height={lidH} fill={pen.style === "stick" ? "none" : tintOf(pen, c[1])} />}
        {!trunk ? <g><Ink pen={pen} d={`M0 ${-lidH} C-70 ${-lidH - 70} -110 ${-lidH - 10} 0 ${-lidH} Z`} c={c[1]} /><Ink pen={pen} d={`M0 ${-lidH} C70 ${-lidH - 70} 110 ${-lidH - 10} 0 ${-lidH} Z`} c={c[1]} /></g> : null}
      </g>
    </g>
  );
};

// ───────────── money ─────────────
const Note: React.FC<{ pen: Pen; c: string[]; x: number; y: number; r: number }> = ({ pen, c, x, y, r }) => (
  <g transform={`translate(${f1(x)} ${f1(y)}) rotate(${f1(r)})`}>
    <Ink pen={pen} d={rr(-120, -56, 240, 112, 6)} c={c[2]} w={pen.ow * 0.7} />
    <rect x={-104} y={-42} width={208} height={84} rx={4} fill="none" stroke={pen.style === "flat" ? c[1] : pen.ink} strokeWidth={3} opacity={0.7} />
    <circle cx={50} cy={0} r={26} fill={pen.style === "flat" ? c[0] : "none"} stroke={pen.style === "flat" ? c[1] : pen.ink} strokeWidth={3} opacity={0.8} />
    <text x={-80} y={14} fontFamily={FONT_STACK} fontSize={40} fontWeight={700} fill={pen.style === "flat" ? c[1] : pen.ink}>৳</text>
    <text x={-46} y={12} fontFamily={FONT_STACK} fontSize={26} fill={pen.style === "flat" ? c[1] : pen.ink}>১০০</text>
  </g>
);
const Money: React.FC<DrawProps> = ({ p, pen }) => {
  const { c } = p.fam;
  const moved = Math.max(0, Math.min(12, Math.floor(p.state.count)));
  const left = Math.max(1, 8 - Math.min(7, moved));
  return (
    <g>
      {Array.from({ length: left }, (_, i) => <Note key={`l${i}`} pen={pen} c={c} x={-70 + i * 1.5} y={-30 - i * 5} r={-4 + (i % 3)} />)}
      {Array.from({ length: moved }, (_, i) => <Note key={`r${i}`} pen={pen} c={c} x={200 + i * 4} y={-24 - i * 4} r={8 + (i % 3) * 5} />)}
    </g>
  );
};

// ───────────── cloth ─────────────
/** A flat cloth (gamchha, saree, lungi panel) in a state: spread, folded (halving), knotted, pleated, bunched in a hand. */
const Cloth: React.FC<DrawProps & { w: number; h: number; border?: string; fringe?: boolean; pleatable?: boolean }> = ({ p, pen, w, h, border, fringe, pleatable }) => {
  const { c } = p.fam;
  const fold = Math.max(0, Math.min(3, p.state.fold));
  const knot = clamp01(p.state.knot);
  if (p.heldBy && p.kind === "gamchha") {
    // bunched in a fist to wipe with: a crumpled wad with its ends hanging
    const d = `M-80 -20 C-110 -90 -30 -130 20 -100 C90 -120 120 -40 80 0 C60 40 -40 40 -80 -20 Z`;
    return <g><Ink pen={pen} d={`M40 10 C60 80 30 120 60 170 L20 175 C0 120 20 80 0 20 Z`} c={c[1]} /><Ink pen={pen} d={d} c={c[1]} /><Checks pen={pen} id={`ck${p.id}b`} d={d} x={-120} y={-140} w={250} h={190} a={c[0]} b={c[2]} step={34} /><path d={d} fill="none" stroke={pen.ink} strokeWidth={pen.ow} /></g>;
  }
  // folding halves the depth (the near edge goes over to the far one); a pleat narrows into an accordion
  const hh = h * Math.pow(0.5, Math.min(2, fold)) * (fold > 2 ? 0.8 : 1);
  const ww = pleatable && knot > 0 ? w * (1 - knot * 0.7) : w * (fold > 2 ? 0.55 : 1);
  const twist = !pleatable ? knot : 0;
  const pinch = twist * w * 0.32;
  const d = `M${-ww / 2} 0 L${ww / 2} 0 L${ww / 2} ${-hh} Q0 ${-hh + pinch * 0.6} ${-ww / 2} ${-hh} Z`;
  const shape = twist > 0 ? `M${-ww / 2} 0 Q0 ${-pinch} ${ww / 2} 0 L${ww / 2} ${-hh} Q0 ${-hh + pinch} ${-ww / 2} ${-hh} Z` : d;
  return (
    <g>
      <Ink pen={pen} d={shape} c={c[1]} />
      <Checks pen={pen} id={`ck${p.id}`} d={shape} x={-ww / 2} y={-hh} w={ww} h={hh} a={c[0]} b={c[2]} />
      {border ? <Line pen={pen} d={`M${-ww / 2 + 8} -14 H${ww / 2 - 8}`} c={border} w={18} /> : null}
      {fold >= 1 ? <Line pen={pen} d={`M${-ww / 2} ${-hh + 6} H${ww / 2}`} c={shadeC(c[1], 0.3)} w={3} /> : null}
      {pleatable && knot > 0 ? Array.from({ length: 6 }, (_, i) => <Line key={i} pen={pen} d={`M${-ww / 2 + (i + 1) * (ww / 7)} 0 V${-hh}`} c={shadeC(c[1], 0.3)} w={3} />) : null}
      {fringe && fold < 1 ? [-1, 1].map((s) => <path key={s} d={Array.from({ length: 7 }, (_, i) => `M${s * ww / 2} ${-hh + 10 + i * (hh - 20) / 6} h${s * 18}`).join(" ")} stroke={pen.style === "flat" ? c[0] : pen.ink} strokeWidth={4} />) : null}
      {twist > 0.2 ? <Ink pen={pen} d={ell(0, -hh / 2, 34 + 24 * twist, 26 + 18 * twist)} c={shadeC(c[1], 0.1)} /> : null}
      {twist > 0.2 ? <Line pen={pen} d={`M-24 ${-hh / 2 - 12} q24 20 48 0 M-20 ${-hh / 2 + 10} q20 -16 40 0`} c={shadeC(c[1], 0.4)} w={4} /> : null}
      <path d={shape} fill="none" stroke={pen.ink} strokeWidth={pen.ow} strokeLinejoin="round" />
    </g>
  );
};
const Shirt: React.FC<DrawProps> = ({ p, pen }) => {
  const { c } = p.fam;
  const f = Math.max(0, Math.min(3, p.state.fold));
  const a = Math.floor(f), t = f - a;
  const S = (i: number): string[] => {
    switch (i) {
      case 0: return [`M-110 -340 L-230 -270 L-190 -200 L-130 -240 L-130 0 L130 0 L130 -240 L190 -200 L230 -270 L110 -340 Q0 -300 -110 -340 Z`];
      case 1: return [`M-130 -340 L-130 0 L130 0 L130 -340 Q0 -300 -130 -340 Z`, `M-130 -300 L-60 -120 M130 -300 L60 -120`];
      case 2: return [`M-130 -170 L-130 0 L130 0 L130 -170 Z`, `M-130 -170 H130`];
      default: return [`M-90 -170 L-90 0 L90 0 L90 -170 Z`, `M-40 -170 L0 -140 L40 -170`];
    }
  };
  const draw = (i: number, op: number) => <g opacity={op}>{S(i).map((d, j) => (d.endsWith("Z") ? <Ink key={j} pen={pen} d={d} c={c[0]} shade /> : <Line key={j} pen={pen} d={d} c={c[1]} w={4} />))}{i === 0 ? <Ink pen={pen} d="M-40 -330 L0 -290 L40 -330 L0 -318 Z" c={c[1]} /> : null}{i <= 1 ? [-200, -150, -100, -50].map((y) => <circle key={y} cx={0} cy={y} r={6} fill={pen.ink} />) : null}</g>;
  return <g>{t > 0.02 ? <>{draw(a, 1 - t)}{draw(Math.min(3, a + 1), t)}</> : draw(a, 1)}</g>;
};
const Lungi: React.FC<DrawProps> = ({ p, pen }) => {
  const { c } = p.fam;
  const fold = clamp01(p.state.fold), knot = clamp01(p.state.knot);
  const W = 960, H = 520;
  const d = `M${-W / 2} 0 L${-W / 2 + 40} ${-H} Q0 ${-H - 20} ${W / 2 - 40} ${-H} L${W / 2} 0 Z`;
  const flap = `M${W / 2 - 40} ${-H} L${lerp(W / 2, -W * 0.1, fold)} ${-H + 10} L${lerp(W / 2, -W * 0.05, fold)} 0 L${W / 2} 0 Z`;
  return (
    <g>
      <Ink pen={pen} d={d} c={c[1]} />
      <Checks pen={pen} id={`lg${p.id}`} d={d} x={-W / 2} y={-H - 20} w={W} h={H + 20} a={c[0]} b={c[2]} step={60} />
      <path d={d} fill="none" stroke={pen.ink} strokeWidth={pen.ow} />
      {fold > 0.02 ? <g><Ink pen={pen} d={flap} c={shadeC(c[1], 0.06)} /><Checks pen={pen} id={`lgf${p.id}`} d={flap} x={-W / 2} y={-H} w={W} h={H} a={c[0]} b={c[2]} step={60} /><path d={flap} fill="none" stroke={pen.ink} strokeWidth={pen.ow} /></g> : null}
      {knot > 0.05 ? <g><Ink pen={pen} d={ell(0, -H + 30, 50 + 50 * knot, 34 + 20 * knot)} c={shadeC(c[1], 0.12)} /><Line pen={pen} d={`M-40 ${-H + 20} q40 30 80 0 M-30 ${-H + 44} q30 -20 60 0`} c={shadeC(c[1], 0.45)} w={5} /></g> : null}
      <Line pen={pen} d={`M${-W / 2 + 40} ${-H} Q0 ${-H - 20} ${W / 2 - 40} ${-H}`} c={shadeC(c[1], 0.35)} w={10} />
    </g>
  );
};

/** Draw one prop (`part`: all, or just the inside/back or the body/front of a container). */
export const PropArt: React.FC<{ p: PropNow; pen: Pen; part?: Part; sec: number }> = ({ p, pen, part = "all", sec }) => {
  if (!p.visible) return null;
  const props: DrawProps = { p, pen, part, sec, uid: p.id };
  const k = p.kind;
  const body =
    k === "cup" ? <Cup {...props} /> : k === "tea_glass" ? <TeaGlass {...props} /> : k === "kettle" ? <Kettle {...props} /> : k === "hari" ? <Hari {...props} /> :
    k === "jug" ? <Jug {...props} /> : k === "basin" ? <Basin {...props} /> : k === "spoon" ? <Spoon {...props} /> : k === "knife" ? <Knife {...props} /> :
    k === "peeler" ? <Peeler {...props} /> : k === "pen" ? <Pen_ {...props} /> : k === "potato" ? <Potato {...props} /> : k === "tea_tin" ? <TeaTin {...props} /> :
    k === "notebook" ? <Notebook {...props} /> : k === "book" ? <Book {...props} /> : k === "slate" ? <Slate {...props} /> : k === "paper" ? <Paper {...props} /> :
    k === "laptop" ? <Laptop {...props} /> : k === "phone" ? <Phone {...props} /> : k === "button" ? <Button {...props} /> : k === "door" ? <Door {...props} /> :
    k === "box" || k === "trunk" ? <Box {...props} /> : k === "money" ? <Money {...props} /> :
    k === "gamchha" ? <Cloth {...props} w={400} h={230} fringe /> : k === "saree" ? <Cloth {...props} w={500} h={290} border={p.fam.c[1]} pleatable /> :
    k === "shirt" ? <Shirt {...props} /> : k === "lungi" ? <Lungi {...props} /> :
    k === "board" ? <Board {...props} /> : null;
  // only containers have a separate front; anything else drawn in the "front" pass is skipped
  if (part !== "all" && !["cup", "tea_glass", "hari", "jug", "basin"].includes(k)) return part === "back" ? <G p={p}>{body}</G> : null;
  return <G p={p}>{body}</G>;
};
const G: React.FC<{ p: PropNow; children: React.ReactNode }> = ({ p, children }) => (
  <g transform={`translate(${f1(p.x)} ${f1(p.y)}) rotate(${f1(p.rot)}) scale(${((p.flip ? -1 : 1) * p.scale).toFixed(4)} ${p.scale.toFixed(4)})`}>{children}</g>
);
const Board: React.FC<DrawProps> = ({ p, pen }) => {
  const { c, v } = p.fam;
  const w = 460, h = 230;
  const d = v === 1 ? rr(-w / 2, -h, w, h, 110) : poly([[-w / 2, 0], [w / 2, 0], [w / 2 - 26, -h], [-w / 2 + 26, -h]]);
  const dirt = clamp01(p.state.dirty);
  return (
    <g>
      <Ink pen={pen} d={d} c={c[0]} />
      {[0.25, 0.5, 0.75].map((y) => <Line key={y} pen={pen} d={`M${-w / 2 + 40} ${-h * y} q${w / 3} ${-8} ${w - 80} 0`} c={c[1]} w={3} opacity={0.6} />)}
      {v === 2 ? <circle cx={w / 2 - 50} cy={-h / 2} r={14} fill={pen.paper} stroke={pen.ink} strokeWidth={pen.ow * 0.7} /> : null}
      {dirt > 0 ? [[-120, -80, 60], [40, -140, 48], [110, -70, 36], [-30, -60, 30]].map(([x, y, r], i) => {
        // each spill is gone once the cloth has passed it (the wipe works across in strokes)
        const gone = clamp01((p.state.wiped - i * 0.2) * 3);
        return <ellipse key={i} cx={x} cy={y} rx={r * (1 - gone)} ry={r * 0.55 * (1 - gone)} fill={tintOf(pen, "#8a4a1f")} opacity={0.75 * dirt} />;
      }) : null}
    </g>
  );
};
