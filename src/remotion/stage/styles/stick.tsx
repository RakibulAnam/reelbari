import React from "react";
import { FONT_STACK } from "../../fonts";
import { FLOOR, H, W } from "../catalog";
import { fromHsl, hsl, lum, num, parse, type Paint } from "../restyle";
import { bodyOf, lookOf, wear, type Cloth, type FaceMap, type Garment } from "../look";
import type { Look } from "../design";
import { ClothArt, bodyArt, headArt, uidOf, withHeadExtras, type MarkPen } from "../lookdraw";
import { DIM, figureOf, heldItem, solve, type ActorDraw } from "../rig";
import { FigureBody, type BodyHand, type Figure, type HeadLayers } from "../../character/body";
import { AgeMarks, BROW, LID, isDress, line, mouth, wears, type ArtStyle, type BubbleProps, type P, type ShellProps } from "./common";

/**
 * Stickman: almost nothing, on purpose. People are a circle and five lines, each in their own colour so you
 * know who is who. The world is an empty page with a horizon; furniture is a thin grey diagram of itself.
 * Night turns the page black and the lines to chalk.
 */
const ink = (dark: boolean) => (dark ? "#eceef6" : "#15161c");
const page = (dark: boolean) => (dark ? "#14151c" : "#f3f2ee");
/** a person's own line colour, kept readable on the page */
const own = (c: string | null | undefined, dark: boolean) => {
  const rgb = parse(c ?? "#3f6fb5") ?? [63, 111, 181];
  const [h, s] = hsl(rgb as [number, number, number]);
  return fromHsl(h, Math.max(0.55, Math.min(0.9, s + 0.2)), dark ? 0.68 : 0.4);
};

const blend = (a: string, b: string, t: number) => { const A = parse(a) ?? [240, 240, 240], B = parse(b) ?? [120, 120, 120]; return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`; };
/** the one colour a designed person is drawn in: the most colourful thing they wear (a white coat says nothing on a white page) */
const ownColor = (lk: Look, id: string): string => {
  const sat = (c?: string) => { const rgb = c ? parse(c) : null; if (!rgb) return 0; const [, s, l] = hsl(rgb); return l > 0.9 || l < 0.08 ? 0 : s; };
  const picks = [lk.top.color, lk.bottom?.color, ...lk.extras.flatMap((e) => e.marks.map((m) => m.color)), ...lk.face.map((m) => m.color)];
  const hit = picks.find((c) => sat(c) >= 0.3);
  return hit ?? fromHsl(([...id].reduce((a, ch) => a + ch.charCodeAt(0) * 37, 0) % 12) * 30, 0.7, 0.45);
};
/** The stickman's hand: everything is a line in the person's own colour; a dark thing is filled with it, a light one left as paper with a breath of its colour. */
const stickPen = (col: string, paper: string): MarkPen => ({
  paint: (d, color, key) => { const rgb = parse(color); return <path key={key} d={d} fill={rgb && lum(rgb) < 0.3 ? col : blend(paper, color, 0.5)} />; },
  edge: (d, key, size) => <path key={key} d={d} fill="none" stroke={col} strokeWidth={Math.max(3.5, Math.min(8, size * 0.3))} strokeLinejoin="round" strokeLinecap="round" />,
  line: (d, _c, w, key) => <path key={key} d={d} fill="none" stroke={col} strokeWidth={Math.max(5, Math.min(14, w * 0.7))} strokeLinejoin="round" strokeLinecap="round" />,
  tint: () => col,
  pat: { lw: 0.6, op: 0.55 },
});
/** the stick face is wide and sits in the middle of its circle */
const FACE: FaceMap = { ax: 1.38, bx: -0.34, by: -0.04 };

const Actor: React.FC<{ d: ActorDraw }> = ({ d }) => {
  const fig = figureOf(d);
  if (fig) return <FigureBody d={d} fig={fig} hand={stickHand(d, fig)} id={uidOf(d.char.id)} />;
  const s = solve(d.pose), c = d.char, dark = !!d.dark;
  const lk = lookOf(c), b = lk ? bodyOf(lk) : null;
  const col = own(lk ? ownColor(lk, c.id) : c.topColor, dark), paper = page(dark);
  const R = 58 * (b ? 1 + (b.headK - 1) * 0.8 : 1);
  // a designed character: the same five lines, with the design's hair, headwear, long clothes and things as line signs
  const PN = lk ? stickPen(col, paper) : null, id = uidOf(c.id);
  const w = lk ? wear(s, d.pose, lk, { tw: 22, round: 0, legW: 16 }) : null;
  const art = lk ? headArt(withHeadExtras(lk), { o: { x: 0, y: 0 }, rot: 0, u: R }, PN!, blend(paper, lk.skin, 0.32), FACE) : null;
  const ex = lk ? bodyArt(lk, s, d.pose, PN!, 14) : null;
  const cloth = (cl: Cloth, g: Garment, key: string) => <ClothArt key={key} c={cl} g={g} pen={PN!} id={id + key} fold={col} />;
  const thick = b ? b.wide : 1;
  const st = { fill: "none", stroke: col, strokeWidth: 12, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const foot = (f: P, shin: number) => { const a = (shin * Math.PI) / 180; return `M${f.x} ${f.y} l${Math.cos(a) * 28} ${-Math.sin(a) * 28}`; };
  const hair = lk ? "bald" : String(c.hair ?? "short");
  const hem = Math.max(s.ftN.y, s.ftF.y) - 34;
  return (
    <g>
      {ex?.back}
      <path d={line(s.shF, s.elF, s.haF)} {...st} opacity={0.6} />
      {ex?.handFar}
      <path d={`${line(s.hpF, s.knF, s.ftF)} ${foot(s.ftF, d.pose.legF[1])}`} {...st} opacity={0.6} />
      <path d={`${line(s.hpN, s.knN, s.ftN)} ${foot(s.ftN, d.pose.legN[1])}`} {...st} />
      {ex?.feet}
      {w ? <>{w.botLow.map((cl, i) => cloth(cl, w.bottom, `b${i}`))}{w.topLow.map((cl, i) => cloth(cl, lk!.top, `t${i}`))}</> : null}
      {!lk && isDress(c) ? <path d={`M${s.hip.x} ${s.hip.y - 70} L${Math.min(s.ftN.x, s.ftF.x) - 56} ${hem} H${Math.max(s.ftN.x, s.ftF.x) + 56} Z`} fill={paper} stroke={col} strokeWidth={10} strokeLinejoin="round" /> : null}
      <path d={line(s.hip, s.neck)} {...st} strokeWidth={14 * thick * thick} />
      {ex?.waist}{ex?.chest}{ex?.neck}
      <g transform={`translate(${s.head.x} ${s.head.y + 8 - (R - 58) * 0.7}) rotate(${s.headRot})`}>
        <StickHead d={d} col={col} paper={paper} R={R} fill={lk ? blend(paper, lk.skin, 0.32) : paper} art={art} hair={hair} plain={!lk} />
      </g>
      {heldItem(s.haN, d.held, d)}
      <path d={line(s.shN, s.elN, s.haN)} {...st} />
      {ex?.handNear}
      <circle cx={s.haN.x} cy={s.haN.y} r={9} fill={col} />
    </g>
  );
};

/** The stick head: a circle, dot eyes, a line mouth; hair, glasses and a design's marks in the person's own colour. */
const StickHead: React.FC<{ d: ActorDraw; col: string; paper: string; R: number; fill: string; art: { behind: React.ReactNode; over: React.ReactNode; top: React.ReactNode } | null; hair: string; plain: boolean; layers?: HeadLayers }> = ({ d, col, paper, R, fill, art, hair, plain, layers }) => {
  const c = d.char, dark = !!d.dark;
  const st = { fill: "none", stroke: col, strokeWidth: 12, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const lid = d.blink ? 1 : LID[d.mood];
  const br = BROW[d.mood], emotive = d.mood !== "neutral" && d.mood !== "happy";
  const m = mouth(d.mood, d.talk, 10, 24, 13);
  const eye = (cx: number, k: number) => lid >= 0.4
    ? <path key={k} d={`M${cx - 8} -8 h16`} stroke={col} strokeWidth={5} strokeLinecap="round" />
    : d.mood === "shock" ? <circle key={k} cx={cx} cy={-8} r={9} fill={paper} stroke={col} strokeWidth={4} /> : <circle key={k} cx={cx + d.look[0] * 3} cy={-8 + d.look[1] * 3} r={6} fill={col} />;
  return (
    <>
      {art?.behind}
      {layers?.behind}
      <circle r={R} fill={fill} stroke={col} strokeWidth={11} />
      {art?.over}
      {layers?.over}
      {hair === "bun" ? <circle cx={-34} cy={-56} r={20} fill={paper} stroke={col} strokeWidth={9} /> : null}
      {["long", "ponytail", "braid"].includes(hair) ? <path d={`M-50 -28 Q-84 30 -60 70`} {...st} strokeWidth={9} /> : null}
      {plain && c.gender !== "female" && hair !== "bald" ? <path d={`M-16 ${-R + 2} l-6 -22 M4 ${-R} l2 -26 M24 ${-R + 4} l10 -20`} {...st} strokeWidth={8} /> : null}
      {eye(-10, 0)}{eye(30, 1)}
      {emotive ? <path d={`M-22 ${-28 - br[1]} L-2 ${-28 - br[0]} M20 ${-28 - br[0]} L42 ${-28 - br[1]}`} stroke={col} strokeWidth={5} strokeLinecap="round" /> : null}
      {plain && wears(c, "glasses") ? <path d="M-26 -22 h30 v26 h-30 Z M14 -22 h30 v26 h-30 Z M4 -10 h10" fill="none" stroke={col} strokeWidth={4} strokeLinejoin="round" /> : null}
      <path d={m.d} fill={m.open ? col : "none"} stroke={col} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      {d.grey ? <AgeMarks grey={d.grey} ink={col} hair={dark ? "#9da0ab" : "#a9a9a4"} ex={48} ey={-10} fx0={-24} fx1={44} fy={-40} top={-R - 4} w={3.5} /> : null}
      {art?.top}
      {layers?.top}
      {d.mood === "nervous" ? <path d={`M-40 ${-50 + ((d.frame * 1.6) % 26)} q-7 10 0 16 q7 -6 0 -16 Z`} fill="none" stroke={col} strokeWidth={4} /> : null}
    </>
  );
};
/** the one colour a composed figure is drawn in on the page: the most colourful thing they wear */
const figColor = (f: Figure, id: string): string => {
  const sat = (c?: string) => { const rgb = c ? parse(c) : null; if (!rgb) return 0; const [, s, l] = hsl(rgb); return l > 0.9 || l < 0.08 ? 0 : s; };
  const picks = [f.upper.kind === "blouse" || f.upper.kind === "vest" ? f.lower.color : f.upper.color, f.lower.color, f.drape !== "none" ? f.drapeColor : undefined, f.head !== "none" ? f.headColor : undefined, f.upper.color];
  return picks.find((c) => sat(c) >= 0.3) ?? fromHsl(([...id].reduce((a, ch) => a + ch.charCodeAt(0) * 37, 0) % 12) * 30, 0.7, 0.45);
};
/**
 * Stickman's hand for a composed figure (character/body): five lines in the person's own colour; the clothes that
 * change the outline (a lungi tube, a saree, a burqa, a hijab, long hair, an orna) as outlines on paper; no skin.
 */
const stickHand = (d: ActorDraw, f: Figure): BodyHand => {
  const dark = !!d.dark, col = own(figColor(f, d.char.id), dark), paper = page(dark);
  const st = { fill: "none", stroke: col, strokeWidth: 12, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return {
    pen: stickPen(col, paper),
    ink: col,
    skin: () => paper,
    limb: (a, b, c, _w, _skin, _cloth, _reach, far, key) => <path key={key} d={line(a, b, c)} {...st} opacity={far ? 0.6 : 1} />,
    hand: (p, _skin, _r, far, key) => <circle key={key} cx={p.x} cy={p.y} r={9} fill={col} opacity={far ? 0.6 : 1} />,
    foot: (p, shin, _kind, _color, _skin, far, k, key) => { const a = (shin * Math.PI) / 180; return <path key={key} d={`M${p.x} ${p.y} l${Math.cos(a) * 28 * k} ${-Math.sin(a) * 28 * k}`} {...st} opacity={far ? 0.6 : 1} />; },
    neck: () => null,
    spine: (hip, neck, w) => <path d={line(hip, neck)} {...st} strokeWidth={14 * w * w} />,
    head: { frame: { cx: 0, cy: 0, rx: 58, ry: 58, eyes: [{ x: -10, y: -8 }, { x: 30, y: -8 }], mouth: { x: 10, y: 24 } }, dy: 8, draw: (dd, layers) => <g transform="translate(0 8)"><StickHead d={dd} col={col} paper={paper} R={58} fill={blend(paper, f.skin, 0.32)} art={null} hair="bald" plain={false} layers={layers} /></g> },
    held: (at, dd) => heldItem(at, dd.held, dd),
    sparse: true,
    fold: col,
    limbK: 0.42,
    torsoK: 0.5,
  };
};

const Shell: React.FC<ShellProps> = ({ plan, frame, dark, night }) => {
  const k = ink(dark), bg = page(dark), faint = dark ? "#3a3d4e" : "#cfcec8";
  return (
    <g>
      <rect width={W} height={H} fill={bg} />
      <rect x={0} y={FLOOR} width={W} height={H - FLOOR} fill={dark ? "#1b1d27" : "#e9e8e2"} />
      <path d={`M0 ${FLOOR} H${W}`} stroke={k} strokeWidth={4} />
      {plan.place === "room" ? (
        <g>
          {/* one corner, one skirting line, a bare bulb */}
          <path d={`M150 0 V${FLOOR}`} stroke={faint} strokeWidth={3} />
          <path d={`M0 ${FLOOR - 26} H${W}`} stroke={faint} strokeWidth={3} />
          <path d="M540 0 V120" stroke={k} strokeWidth={3} /><circle cx={540} cy={140} r={20} fill={night && !dark ? "#ffe45c" : bg} stroke={k} strokeWidth={4} />
        </g>
      ) : (
        <g>
          {night ? <path d="M830 180 a70 70 0 1 0 50 124 a56 56 0 0 1 -50 -124" fill="none" stroke={k} strokeWidth={5} /> : <circle cx={830} cy={250} r={64} fill="none" stroke={k} strokeWidth={5} />}
          {night ? [...Array(14)].map((_, i) => <circle key={i} cx={(i * 211) % W} cy={80 + ((i * 163) % 760)} r={3} fill={k} opacity={0.5 + 0.5 * Math.sin(frame / 12 + i)} />) : [0, 1].map((i) => <path key={i} transform={`translate(${((i * 500 + frame * 0.4) % (W + 300)) - 150} ${260 + i * 200})`} d="M0 0 h150 M30 -22 h90" stroke={faint} strokeWidth={5} strokeLinecap="round" />)}
          {plan.backdrop === "city" || plan.backdrop === "market"
            ? [...Array(8)].map((_, i) => <rect key={i} x={i * 140 + 10} y={FLOOR - 200 - ((i * 137) % 320)} width={110} height={200 + ((i * 137) % 320)} fill="none" stroke={faint} strokeWidth={3} />)
            : <path d={`M0 ${FLOOR - 50} q180 -130 360 -30 q200 -150 420 -20 q140 -70 300 30`} fill="none" stroke={faint} strokeWidth={3} />}
          {[...Array(10)].map((_, i) => <path key={i} d={`M${60 + ((i * 251) % 940)} ${FLOOR + 120 + ((i * 173) % 520)} h${40 + (i % 3) * 24}`} stroke={faint} strokeWidth={3} strokeLinecap="round" />)}
        </g>
      )}
    </g>
  );
};

/** A diagram of a set: thin lines, four greys, and no small details. */
const paint: Paint = (tag, p, { dark }) => {
  if (num(p.opacity, 1) < 0.75) return null;
  if (tag === "circle" && num(p.r) < 8) return null;
  if (tag === "rect" && (num(p.width) < 16 || num(p.height) < 16) && parse(p.fill)) return null;
  if (tag === "text") return { ...p, fill: ink(dark) };
  const out = { ...p } as typeof p;
  const rgb = parse(p.fill);
  if (rgb) {
    const l = lum(rgb);
    const steps = dark ? ["#d8dbe8", "#4a4e62", "#2c2f3d", "#20222d"] : ["#3b3d48", "#b4b5bd", "#dcdcd8", "#fbfbf8"];
    out.fill = steps[l < 0.25 ? 0 : l < 0.5 ? 1 : l < 0.8 ? 2 : 3];
  }
  if (p.stroke && p.stroke !== "none") {
    const s = parse(p.stroke);
    // a thick coloured stroke is a solid part (a bench leg): keep it as a grey bar; an outline becomes a thin ink line
    if (s && lum(s) > 0.3 && num(p.strokeWidth, 1) >= 10) { out.stroke = dark ? "#4a4e62" : "#b4b5bd"; }
    else { out.stroke = ink(dark); out.strokeWidth = Math.max(2.5, Math.min(num(p.strokeWidth, 4) * 0.62, 9)); }
  }
  return out;
};

const Bubble: React.FC<BubbleProps> = ({ text, tailX, tailDown, width }) => (
  <div style={{ position: "relative", width }}>
    <div style={{ padding: "10px 12px 14px", fontFamily: FONT_STACK, fontWeight: 700, fontSize: 54, lineHeight: 1.25, color: "#15161c", textAlign: "center", background: "#fbfbf8", borderBottom: "6px solid #15161c", borderTop: "6px solid #15161c" }}>{text}</div>
    <div style={{ position: "absolute", left: tailX - 3, ...(tailDown ? { bottom: -56 } : { top: -56 }), width: 6, height: 56, background: "#15161c" }} />
  </div>
);

export const stick: ArtStyle = {
  Actor,
  head: 0.82,
  Shell,
  paint,
  night: { mode: "own", color: "#000000", deep: 0, glow: 0.5 },
  thing: { ink: "#15161c", line: 4.5, fill: "paper", outline: true, shade: false, paper: "#f3f2ee" },
  Bubble,
  caption: { color: "#ffffff", stroke: "#15161c" },
};
