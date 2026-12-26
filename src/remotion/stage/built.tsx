import React from "react";
import { FONT_STACK } from "../fonts";
import { FLOOR, frameOf, partAt, partOver, type BuildFrame } from "./catalog";
import type { Build, Solid } from "./design";
import type { PieceArt, PP } from "./pieces";
import { fromHsl, hsl, lum, parse } from "./restyle";
import type { Light } from "./types";

/**
 * A piece designed for the script (design.ts), drawn on the flat stage: each of its solids as the shape it
 * shows from the front, far ones first. The stage looks very slightly down, so what stands further back sits a
 * little higher and a low box shows its top. Like every kit piece it only says WHAT is there, as plain filled
 * shapes with an ink outline: the art style repaints each one in its own hand (restyle.tsx).
 */
const INK = "#1d1b2e";
const o = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round" as const };
/** the smallest a shape is drawn: thinner than this, a line style throws it away */
const MIN = 16;
const shade = (c: string, dl: number, ds = 1): string => {
  const rgb = parse(c);
  if (!rgb) return c;
  const [h, s, l] = hsl(rgb);
  return fromHsl(h, Math.max(0, Math.min(1, s * ds)), Math.max(0.05, Math.min(0.96, l + dl)));
};
const n1 = (v: number) => Math.round(v * 10) / 10;

type Drawn = { s: Solid; i: number; zf: number; over: boolean };
function order(b: Build, f: BuildFrame): Drawn[] {
  return b.parts.map((s, i) => ({ s, i, zf: partAt(s, f)[2] + s.size[2] / 2, over: partOver(b, s, f) })).sort((p, q) => p.zf - q.zf || p.i - q.i);
}

function SolidView({ s, f, night }: { s: Solid; f: BuildFrame; night: boolean }) {
  const [x, y, z] = partAt(s, f), { k } = f;
  const cx = f.wpx / 2 + x * k;
  let w = s.size[0] * k, h = s.size[1] * k;
  const zf = z + s.size[2] / 2;
  // the front face
  const cy = f.base - y * k - (f.d - zf) * f.ok;
  if (s.shape !== "ball" && s.shape !== "cone") { w = Math.max(MIN * 0.5, w); h = Math.max(MIN * 0.5, h); }
  const x0 = cx - w / 2, y0 = cy - h / 2;
  const lit = !!s.glow && night;
  const fill = lit ? shade(s.color, 0.12) : s.color;
  const topC = shade(s.color, 0.1, 0.9);
  // how much of its top shows: only what is below the eye
  const lid = y + s.size[1] / 2 < 150 ? s.size[2] * f.ok : 0;
  const r = Math.max(0, Math.min(1, s.round ?? 0)) * Math.min(w, h) / 2;
  const kids: React.ReactNode[] = [];
  if (lit) kids.push(<ellipse key="halo" cx={cx} cy={cy} rx={w * 0.5 + 46} ry={h * 0.5 + 46} fill={shade(s.color, 0.2)} opacity={0.4} style={{ filter: "blur(22px)" }} />);

  // a rod, a rail, a clock hand: too thin for a face, so it is a line of its colour with an ink edge
  const thin = (s.shape === "box" || s.shape === "panel" || s.shape === "cyl") && Math.min(s.size[0], s.size[1]) * k < 14 && !s.label;
  // what is spilt lies flat: it is seen a little from above, not as a line
  if (s.shape === "cyl" && !s.lie && s.size[1] <= 4 && s.size[0] >= 40 && s.size[2] >= 25) kids.push(<ellipse key="f" cx={n1(cx)} cy={n1(cy)} rx={n1(w / 2)} ry={n1(Math.min(s.size[2] * k * 0.24, w * 0.3))} fill={fill} />);
  else if (thin) {
    const tw = Math.max(4, Math.min(s.size[0], s.size[1]) * k), up = s.size[1] >= s.size[0];
    const L = Math.max(s.size[0], s.size[1]) * k / 2 - tw / 2;
    const d = up ? `M${n1(cx)} ${n1(cy - L)} V${n1(cy + L)}` : `M${n1(cx - L)} ${n1(cy)} H${n1(cx + L)}`;
    kids.push(<path key="e" d={d} stroke={INK} strokeWidth={n1(tw + 7)} strokeLinecap="round" fill="none" />);
    kids.push(<path key="f" d={d} stroke={fill} strokeWidth={n1(tw)} strokeLinecap="round" fill="none" />);
  } else if (s.shape === "box" || s.shape === "panel") {
    if (s.shape === "box" && lid >= 5) kids.push(<rect key="top" x={n1(x0)} y={n1(y0 - lid)} width={n1(w)} height={n1(lid + Math.min(r, h / 2) + 2)} rx={n1(Math.min(r, lid / 2))} fill={topC} {...o} />);
    kids.push(<rect key="f" x={n1(x0)} y={n1(y0)} width={n1(w)} height={n1(h)} rx={n1(r)} fill={fill} {...o} />);
    // a little of what it is made of
    if (s.finish === "wood" && w > 70 && h > 40) kids.push(<path key="g" d={`M${n1(x0 + w * 0.12)} ${n1(y0 + h * 0.36)} H${n1(x0 + w * 0.7)} M${n1(x0 + w * 0.3)} ${n1(y0 + h * 0.68)} H${n1(x0 + w * 0.88)}`} stroke={shade(s.color, -0.12)} strokeWidth={3} strokeLinecap="round" fill="none" />);
    if (s.finish === "brick" && w > 90 && h > 70) {
      const rows = Math.max(2, Math.min(9, Math.round(h / 46))), rh = h / rows;
      let d = "";
      for (let j = 1; j < rows; j++) d += `M${n1(x0 + 4)} ${n1(y0 + j * rh)} H${n1(x0 + w - 4)} `;
      for (let j = 0; j < rows; j++) for (let c = j % 2 ? 0.5 : 1; c * rh * 2.2 < w - 8; c++) d += `M${n1(x0 + c * rh * 2.2)} ${n1(y0 + j * rh)} v${n1(rh)} `;
      kids.push(<path key="g" d={d} stroke={shade(s.color, -0.16)} strokeWidth={3} fill="none" />);
    }
    if (s.finish === "glass" && w > 50 && h > 50) kids.push(<path key="g" d={`M${n1(x0 + w * 0.18)} ${n1(y0 + h * 0.62)} L${n1(x0 + w * 0.5)} ${n1(y0 + h * 0.16)} M${n1(x0 + w * 0.42)} ${n1(y0 + h * 0.72)} L${n1(x0 + w * 0.62)} ${n1(y0 + h * 0.44)}`} stroke="#ffffff" strokeWidth={5} strokeLinecap="round" fill="none" />);
    if (s.finish === "water" && w > 80) kids.push(<path key="g" d={`M${n1(x0 + w * 0.15)} ${n1(cy)} q${n1(w * 0.09)} -12 ${n1(w * 0.18)} 0 t${n1(w * 0.18)} 0 t${n1(w * 0.18)} 0`} stroke="#ffffff" strokeWidth={4} strokeLinecap="round" fill="none" />);
  } else if (s.shape === "cyl" && !s.lie && Math.abs(s.size[0] - s.size[1]) < s.size[0] * 0.25 && s.size[2] < s.size[0] * 0.45) {
    // as high as it is wide and thin: a wheel seen from its flat side
    kids.push(<ellipse key="f" cx={n1(cx)} cy={n1(cy)} rx={n1(w / 2)} ry={n1(h / 2)} fill={fill} {...o} />);
  } else if (s.shape === "cyl") {
    if (s.lie) {
      // on its side, along the stage: a bar with rounded ends
      kids.push(<rect key="f" x={n1(x0)} y={n1(y0)} width={n1(w)} height={n1(h)} rx={n1(Math.min(h / 2, w / 2) * 0.7)} fill={fill} {...o} />);
    } else {
      const ry = Math.min(s.size[2] * f.ok * 0.5, w * 0.3);
      if (ry < 4 || lid < 5) kids.push(<rect key="f" x={n1(x0)} y={n1(y0)} width={n1(w)} height={n1(h)} rx={n1(Math.min(w, h) * 0.18)} fill={fill} {...o} />);
      else {
        kids.push(<path key="f" d={`M${n1(x0)} ${n1(y0 - ry)} V${n1(y0 + h - ry)} A${n1(w / 2)} ${n1(ry)} 0 0 0 ${n1(x0 + w)} ${n1(y0 + h - ry)} V${n1(y0 - ry)} Z`} fill={fill} {...o} />);
        kids.push(<ellipse key="top" cx={n1(cx)} cy={n1(y0 - ry)} rx={n1(w / 2)} ry={n1(ry)} fill={topC} {...o} />);
      }
    }
  } else if (s.shape === "ball") {
    kids.push(<ellipse key="f" cx={n1(cx)} cy={n1(cy)} rx={n1(Math.max(MIN / 2, w / 2))} ry={n1(Math.max(MIN / 2, h / 2))} fill={fill} {...o} />);
    // a flat disc facing us is a wheel, a clock face, a plate: it has a middle
    const disc = s.size[2] < Math.min(s.size[0], s.size[1]) * 0.4 && Math.min(w, h) > 70 && !s.label;
    if (disc) kids.push(<circle key="hub" cx={n1(cx)} cy={n1(cy)} r={n1(Math.max(9, Math.min(w, h) * 0.1))} fill={shade(s.color, lum(parse(s.color) ?? [0, 0, 0]) < 0.4 ? 0.3 : -0.25)} stroke={INK} strokeWidth={4} />);
  } else {
    // a cone: point up, or pointing along the stage when it lies
    const d = s.lie ? `M${n1(x0)} ${n1(y0)} L${n1(x0 + w)} ${n1(cy)} L${n1(x0)} ${n1(y0 + h)} Z` : `M${n1(x0)} ${n1(y0 + h)} L${n1(cx)} ${n1(y0)} L${n1(x0 + w)} ${n1(y0 + h)} Z`;
    kids.push(<path key="f" d={d} fill={fill} {...o} />);
  }
  if (s.label) {
    const light = lum(parse(s.color) ?? [0, 0, 0]) > 0.55;
    const size = Math.max(18, Math.min(h * 0.62, (w * 0.88) / Math.max(1, s.label.length * 0.56), 120));
    kids.push(<text key="t" x={n1(cx)} y={n1(cy + size * 0.34)} textAnchor="middle" fontFamily={FONT_STACK} fontWeight={700} fontSize={n1(size)} fill={light ? INK : "#fff8e0"} textLength={s.label.length * size * 0.56 > w * 0.9 ? n1(w * 0.86) : undefined} lengthAdjust="spacingAndGlyphs">{s.label}</text>);
  }
  return <g transform={s.tilt ? `rotate(${s.tilt} ${n1(cx)} ${n1(cy)})` : undefined}>{kids}</g>;
}

const Part: (over: boolean) => React.FC<PP> = (over) => function BuiltPart({ p, night, room }) {
  const b = p.build;
  if (!b) return null;
  const f = frameOf(b);
  const list = order(b, f).filter((d) => d.over === over);
  if (!list.length) return null;
  return (
    <g>
      {/* it stands on the floor: a soft patch of shade under it */}
      {!over && !f.wall && b.use !== "doorway" ? <ellipse cx={f.wpx / 2} cy={f.base - 2} rx={f.wpx * 0.5} ry={Math.max(10, Math.min(26, f.d * f.ok * 0.3))} fill="#000000" opacity={0.14} /> : null}
      {/* through a doorway in a room you see the next room, not this room's wall */}
      {!over && b.use === "doorway" && room ? <rect x={10} y={n1(f.base - f.hpx + 10)} width={n1(f.wpx - 20)} height={n1(f.hpx - 10)} fill={night ? "#f4d58a" : "#5b4636"} /> : null}
      {list.map((d) => <SolidView key={d.i} s={d.s} f={f} night={night} />)}
    </g>
  );
};

/** in the dark, whatever glows lights the place round it */
function lights({ p, night }: PP): Light[] {
  const b = p.build;
  if (!b || !night) return [];
  const f = frameOf(b);
  return b.parts.filter((s) => s.glow).slice(0, 3).map((s) => {
    const [x, y, z] = partAt(s, f);
    return { kind: "spot" as const, x: p.x + f.wpx / 2 + x * f.k, y: FLOOR + f.base - y * f.k - (f.d - z) * f.ok, r: Math.max(260, Math.min(700, Math.max(s.size[0], s.size[1]) * f.k * 2.4)), strength: 0.8, color: shade(s.color, 0.15) };
  });
}

export const BuiltArt: PieceArt = { Back: Part(false), Over: Part(true), lights };
