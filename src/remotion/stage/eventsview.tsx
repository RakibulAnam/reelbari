import React from "react";
import { FLOOR, H, W, type Layout, type Placed } from "./catalog";
import { restyle, type Paint } from "./restyle";
import { rand } from "./seed";
import { curveAt } from "./curves";
import type { Curve, Keyed, Shot } from "./types";
import {
  collapseAt, collapsePlan, conditionAt, countAt, countKind, cutAt, dustBumps, erodeAt, erodePlan, eventSeed, fillAt,
  growAt, growKind, growPlan, pieceBox, propCurves, revealOf, riseAt, shimmer, spreadPath, timelapseAt, timelapseSubject, transformAt,
  type CollapseNow, type CollapsePlan, type ConditionNow, type CountKind, type CountNow, type CutNow, type ErodeNow, type ErodePlan, type FillNow,
  type GrowPlan, type PieceBox, type RiseNow, type TimelapseNow, type TransformNow,
} from "./events";

/**
 * Draws what events.ts plans (MASTER item 28 part 1, A7): prop states (fill, count, condition, cut) and the 2D events
 * (collapse, grow, timelapse, transform_set, erode). Every component is a plain SVG group in STAGE px (1080 × 1920),
 * drawn inside the stage's camera group like a set piece, and takes everything it needs as props (no hooks), so the
 * wiring agent mounts it and a contact sheet can render it with react-dom/server.
 *
 * The art style's pen: solid shapes (a glass, a mango, a shard, a leaf, the bank) go through the style's `paint`
 * (restyle.tsx) when one is given, exactly like set pieces, so a paper style prints them and Notebook Doodle outlines them
 * in ballpoint. Soft effects (dust, the sky's wash, a splash, a stain) are drawn after the pen in the style's `ink`,
 * because a pen drops translucent shapes and these are only ever translucent.
 */

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const f1 = (v: number) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : 0);
const poly = (pts: { x: number; y: number }[]) => pts.map((q, i) => `${i ? "L" : "M"}${f1(q.x)} ${f1(q.y)}`).join(" ") + " Z";

/** `uid` names this drawing's clip paths (unique per drawing); `penUid` is the stage's uid the style's defs were made
 *  with (Notebook Doodle fills dark shapes with a hatch pattern named after it), `uid` when not given */
export type PenProps = { paint?: Paint; dark?: boolean; uid: string; penUid?: string };
/** a style's pen over a drawing (nothing changes without one) */
export const Pen: React.FC<PenProps & { children: React.ReactNode }> = ({ paint, dark = false, uid, children }) =>
  paint ? <>{restyle(children, paint, { dark, uid })}</> : <>{children}</>;

const INK = "#2b2118";

// ═════════════════════════════ fill ═════════════════════════════

export const VESSEL_KINDS = ["glass", "cup", "kolshi", "hari", "bucket", "bowl", "bottle"] as const;
export type VesselKind = (typeof VESSEL_KINDS)[number];
export const vesselKind = (v: unknown): VesselKind => {
  const s = String(v ?? "").toLowerCase();
  if ((VESSEL_KINDS as readonly string[]).includes(s)) return s as VesselKind;
  if (/kolshi|kalash|pitcher/.test(s)) return "kolshi";
  if (/hari|handi|pot|degchi/.test(s)) return "hari";
  if (/cup|cha|tea|bhar/.test(s)) return "cup";
  if (/bucket|balti/.test(s)) return "bucket";
  if (/bowl|bati|plate/.test(s)) return "bowl";
  if (/bottle|jar/.test(s)) return "bottle";
  return "glass";
};
/** a vessel's outline and its inside, in its own frame: (0, 0) the middle of its base, up is negative; ~100 px tall */
function vesselShape(kind: VesselKind, seed: number): { out: string; inside: string; top: number; bottom: number; body: string; mouth: [number, number]; handle?: string } {
  // seeded proportions: no two reels pour into quite the same glass
  const v = (s: string, a: number) => 1 + (rand(seed, `ves.${s}`) - 0.5) * a;
  switch (kind) {
    case "cup": { const w = 46 * v("w", 0.2), h = 62 * v("h", 0.2);
      return { out: `M${-w} ${-h} L${w} ${-h} L${w * 0.72} 0 L${-w * 0.72} 0 Z`, inside: `M${-w + 6} ${-h + 6} L${w - 6} ${-h + 6} L${w * 0.72 - 5} -5 L${-w * 0.72 + 5} -5 Z`, top: -h + 6, bottom: -5, body: "#f4efe6", mouth: [-w, w], handle: `M${w * 0.9} ${-h * 0.75} q${w * 0.6} ${h * 0.05} ${w * 0.1} ${h * 0.55}` }; }
    case "kolshi": { const r = 52 * v("r", 0.16), neck = 20 * v("n", 0.2);
      return { out: `M${-neck - 10} -128 L${neck + 10} -128 L${neck} -110 C${r * 1.5} -100 ${r * 1.3} 0 0 0 C${-r * 1.3} 0 ${-r * 1.5} -100 ${-neck} -110 Z`, inside: `M${-neck + 4} -110 L${neck - 4} -110 C${r * 1.35} -98 ${r * 1.2} -6 0 -6 C${-r * 1.2} -6 ${-r * 1.35} -98 ${-neck + 4} -110 Z`, top: -110, bottom: -6, body: "#c9743f", mouth: [-neck - 10, neck + 10] }; }
    case "hari": { const w = 62 * v("w", 0.16), h = 76 * v("h", 0.16);
      return { out: `M${-w * 0.8} ${-h} L${w * 0.8} ${-h} C${w * 1.25} ${-h * 0.7} ${w * 1.1} 0 0 0 C${-w * 1.1} 0 ${-w * 1.25} ${-h * 0.7} ${-w * 0.8} ${-h} Z`, inside: `M${-w * 0.75} ${-h + 6} L${w * 0.75} ${-h + 6} C${w * 1.15} ${-h * 0.68} ${w} -6 0 -6 C${-w} -6 ${-w * 1.15} ${-h * 0.68} ${-w * 0.75} ${-h + 6} Z`, top: -h + 6, bottom: -6, body: "#8a5a3c", mouth: [-w * 0.8, w * 0.8] }; }
    case "bucket": { const w = 54 * v("w", 0.14), h = 92 * v("h", 0.14);
      return { out: `M${-w} ${-h} L${w} ${-h} L${w * 0.8} 0 L${-w * 0.8} 0 Z`, inside: `M${-w + 5} ${-h + 5} L${w - 5} ${-h + 5} L${w * 0.8 - 4} -4 L${-w * 0.8 + 4} -4 Z`, top: -h + 5, bottom: -4, body: "#4d8fc4", mouth: [-w, w], handle: `M${-w} ${-h} Q0 ${-h * 1.7} ${w} ${-h}` }; }
    case "bowl": { const w = 70 * v("w", 0.18), h = 40 * v("h", 0.2);
      return { out: `M${-w} ${-h} L${w} ${-h} C${w} ${-h * 0.2} ${w * 0.5} 0 0 0 C${-w * 0.5} 0 ${-w} ${-h * 0.2} ${-w} ${-h} Z`, inside: `M${-w + 6} ${-h + 4} L${w - 6} ${-h + 4} C${w - 8} -6 ${w * 0.45} -4 0 -4 C${-w * 0.45} -4 ${-w + 8} -6 ${-w + 6} ${-h + 4} Z`, top: -h + 4, bottom: -4, body: "#d8d8d2", mouth: [-w, w] }; }
    case "bottle": { const w = 30 * v("w", 0.16), h = 140 * v("h", 0.12);
      return { out: `M-11 ${-h} L11 ${-h} L11 ${-h * 0.72} Q${w} ${-h * 0.62} ${w} ${-h * 0.5} L${w} 0 L${-w} 0 L${-w} ${-h * 0.5} Q${-w} ${-h * 0.62} -11 ${-h * 0.72} Z`, inside: `M-7 ${-h + 4} L7 ${-h + 4} L7 ${-h * 0.72} Q${w - 4} ${-h * 0.6} ${w - 4} ${-h * 0.5} L${w - 4} -4 L${-w + 4} -4 L${-w + 4} ${-h * 0.5} Q${-w + 4} ${-h * 0.6} -7 ${-h * 0.72} Z`, top: -h + 4, bottom: -4, body: "#cfe9e2", mouth: [-11, 11] }; }
    default: { const w = 32 * v("w", 0.2), h = 96 * v("h", 0.18);
      return { out: `M${-w} ${-h} L${w} ${-h} L${w * 0.82} 0 L${-w * 0.82} 0 Z`, inside: `M${-w + 5} ${-h + 4} L${w - 5} ${-h + 4} L${w * 0.82 - 4} -5 L${-w * 0.82 + 4} -5 Z`, top: -h + 4, bottom: -5, body: "#dff1f7", mouth: [-w, w] }; }
  }
}
/** the colour of what is in it: water, milk tea, milk, a red sherbet, rice */
export const LIQUIDS: Record<string, string> = { water: "#6fb7e0", tea: "#b36a2a", cha: "#c98a4a", milk: "#f7f3e8", sherbet: "#e0485a", juice: "#f0a030", rice: "#f4f1e4", dal: "#e8b84a", oil: "#e8c84a" };

export type VesselProps = PenProps & { kind?: unknown; x: number; y: number; scale?: number; fill: FillNow; liquid?: string; frame: number; seed?: number; ink?: string };
/**
 * A vessel with something in it at `fill.level`: the liquid is clipped to the inside, its surface sloshes while the
 * level moves (a seeded wave, damped as `slosh` dies), and a stream pours in from above while it fills or out of
 * the lip while it empties. A glass is see-through (the liquid shows through it); a kolshi or a hari shows its
 * contents only at the mouth, as a real one would.
 */
export const Vessel: React.FC<VesselProps> = ({ kind, x, y, scale = 1, fill, liquid = "water", frame, seed = 1, uid, penUid, paint, dark, ink = INK }) => {
  const k = vesselKind(kind), sh = vesselShape(k, seed);
  const col = LIQUIDS[liquid] ?? (/^#/.test(liquid) ? liquid : LIQUIDS.water);
  const clear = k === "glass" || k === "bottle";
  const level = clamp(fill.level), surf = sh.bottom + (sh.top - sh.bottom) * level;
  const amp = 2 + fill.slosh * 9, ph = frame * 0.45;
  const wave = Array.from({ length: 9 }, (_, i) => { const u = i / 8, xx = -120 + u * 240; return `${i ? "L" : "M"}${f1(xx)} ${f1(surf + Math.sin(u * 7 + ph) * amp * Math.sin(u * Math.PI))}`; }).join(" ");
  const id = `${uid}ves`;
  const body = <path d={sh.out} fill={clear ? "#ffffff" : sh.body} fillOpacity={clear ? 0.25 : 1} stroke={ink} strokeWidth={4} strokeLinejoin="round" />;
  const liquidG = level > 0.005 ? (
    <g clipPath={`url(#${id})`}>
      <path d={`${wave} L120 20 L-120 20 Z`} fill={col} opacity={clear ? 0.85 : 1} />
      <path d={wave} fill="none" stroke="#ffffff" strokeOpacity={0.6} strokeWidth={3} />
    </g>
  ) : null;
  // a pour: a falling stream that thins at the bottom, wobbling a little
  const sx = Math.sin(frame * 0.7) * 2;
  const stream = fill.pour === "in" ? <path d={`M${-6 + sx} ${sh.top - 260} L${6 + sx} ${sh.top - 260} L${3} ${surf} L${-3} ${surf} Z`} fill={col} opacity={0.9} />
    : fill.pour === "out" ? <path d={`M${sh.mouth[1]} ${sh.top} q24 -6 30 26 L${sh.mouth[1] + 36} ${sh.top + 240} L${sh.mouth[1] + 26} ${sh.top + 240} L${sh.mouth[1] + 24} ${sh.top + 30} Z`} fill={col} opacity={0.85} /> : null;
  return (
    <g transform={`translate(${f1(x)} ${f1(y)}) scale(${f1(scale * 100) / 100})`}>
      <defs><clipPath id={id}><path d={sh.inside} /></clipPath></defs>
      {clear ? <>{liquidG}<Pen paint={paint} dark={dark} uid={penUid ?? uid}>{body}</Pen></> : <><Pen paint={paint} dark={dark} uid={penUid ?? uid}>{body}</Pen>{liquidG && <g clipPath={`url(#${id}m)`}>{liquidG}</g>}<defs><clipPath id={`${id}m`}><rect x={-200} y={sh.top - 4} width={400} height={18} /></clipPath></defs></>}
      {sh.handle ? <Pen paint={paint} dark={dark} uid={penUid ?? uid}><path d={sh.handle} fill="none" stroke={ink} strokeWidth={5} strokeLinecap="round" /></Pen> : null}
      {stream}
    </g>
  );
};

// ═════════════════════════════ count ═════════════════════════════

/** one thing of a pile, drawn at its place; `tint` (0..1) varies it a little (a riper mango, a browner roti) */
function PileThing({ kind, r, tint, ink }: { kind: CountKind; r: number; tint: number; ink: string }) {
  const sw = Math.max(2.5, r * 0.08);
  switch (kind) {
    case "mango": return <g><path d={`M0 ${-r} C${r * 1.1} ${-r} ${r * 1.05} ${r * 0.9} ${r * 0.1} ${r * 0.9} C${-r * 0.9} ${r * 0.9} ${-r * 1.05} ${-r * 0.3} 0 ${-r} Z`} fill={tint > 0.5 ? "#f2b130" : "#9cc04a"} stroke={ink} strokeWidth={sw} /><path d={`M0 ${-r} q4 -10 10 -12`} stroke="#5a3a20" strokeWidth={sw} fill="none" /></g>;
    case "fish": return <g><path d={`M${-r} 0 Q${-r * 0.2} ${-r * 0.55} ${r * 0.6} 0 Q${-r * 0.2} ${r * 0.55} ${-r} 0 Z M${r * 0.55} 0 L${r} ${-r * 0.35} L${r} ${r * 0.35} Z`} fill={tint > 0.5 ? "#a9b8c2" : "#c2ccd2"} stroke={ink} strokeWidth={sw} /><circle cx={-r * 0.6} cy={-r * 0.06} r={r * 0.08} fill={ink} /></g>;
    case "roti": case "paper": return <ellipse rx={r} ry={kind === "paper" ? r * 0.12 : r * 0.18} fill={kind === "paper" ? "#fbfaf3" : tint > 0.5 ? "#e7c58a" : "#dcb676"} stroke={ink} strokeWidth={sw} />;
    case "egg": return <ellipse rx={r * 0.78} ry={r} fill={tint > 0.6 ? "#f3e3cc" : "#fbf7ef"} stroke={ink} strokeWidth={sw} />;
    case "banana": return <path d={`M${-r} ${-r * 0.2} Q0 ${r * 0.9} ${r} ${-r * 0.3} Q0 ${r * 0.4} ${-r} ${-r * 0.2} Z`} fill="#f5d33f" stroke={ink} strokeWidth={sw} />;
    case "litchi": return <circle r={r} fill={tint > 0.5 ? "#d2384a" : "#c22d40"} stroke={ink} strokeWidth={sw} />;
    case "book": return <g><rect x={-r} y={-r * 0.22} width={r * 2} height={r * 0.44} rx={3} fill={["#c0392b", "#2f6fb5", "#3a8f5a", "#d9a23a"][Math.floor(tint * 4)]} stroke={ink} strokeWidth={sw} /><rect x={-r + 6} y={-r * 0.1} width={r * 2 - 12} height={r * 0.2} fill="#fbfaf3" /></g>;
    case "coin": return <ellipse rx={r} ry={r * 0.3} fill="#d9b23a" stroke={ink} strokeWidth={sw} />;
    case "sweet": return <circle r={r} fill={tint > 0.5 ? "#f4efe2" : "#e8d7b0"} stroke={ink} strokeWidth={sw} />;
    case "pitha": return <path d={`M${-r} ${r * 0.3} Q0 ${-r * 1.2} ${r} ${r * 0.3} Z`} fill="#f2e2bc" stroke={ink} strokeWidth={sw} />;
    case "brick": return <rect x={-r} y={-r * 0.45} width={r * 2} height={r * 0.9} fill={tint > 0.5 ? "#b5523a" : "#a8462f"} stroke={ink} strokeWidth={sw} />;
  }
}
export type PileProps = PenProps & { kind?: unknown; x: number; y: number; scale?: number; count: CountNow; ink?: string };
/** A pile on a plate or in a basket at (x, y): the things still there, and the top one leaving (lifting, tilting, fading). */
export const Pile: React.FC<PileProps> = ({ kind, x, y, scale = 1, count, uid, penUid, paint, dark, ink = INK }) => {
  const k = countKind(kind);
  const stay = count.items.slice(0, count.n).map((it, i) => {
    if (count.leaving && count.leaving.i === i) return null;
    return <g key={i} transform={`translate(${it.x} ${it.y}) rotate(${it.rot})`}><PileThing kind={k} r={it.r} tint={it.tint} ink={ink} /></g>;
  });
  const lv = count.leaving ? count.items[count.leaving.i] : undefined;
  const go = lv && count.leaving ? <g opacity={f1((1 - count.leaving.k) * 100) / 100} transform={`translate(${f1(lv.x + count.leaving.k * 40)} ${f1(lv.y - count.leaving.k * 120)}) rotate(${f1(lv.rot + count.leaving.k * 35)})`}><PileThing kind={k} r={lv.r} tint={lv.tint} ink={ink} /></g> : null;
  return (
    <g transform={`translate(${f1(x)} ${f1(y)}) scale(${f1(scale * 100) / 100})`}>
      <Pen paint={paint} dark={dark} uid={penUid ?? uid}>{stay}</Pen>
      {go}
    </g>
  );
};

// ═════════════════════════════ condition ═════════════════════════════

const WEAR_COLOUR: Record<string, string> = { dirt: "#6b4a2a", rot: "#4f5a2a", rust: "#b0522a", wet: "#1e3a5a", stain: "#7a3a2a", wear: "#ffffff" };
export type WearProps = { box: PieceBox; cond: ConditionNow; ink?: string; uid: string; round?: number };
/**
 * A prop's condition over its box: blotches that grow out from a spot (dirt, rot, rust, a wet patch, a stain, worn
 * paint) or a crack that runs out in arms. Clipped to the box (rounded by `round`), drawn in the style's ink.
 */
export const Wear: React.FC<WearProps> = ({ box, cond, ink = INK, uid, round = 12 }) => {
  if (cond.k <= 0.001 || (!cond.marks.length && !cond.cracks.length)) return null;
  const id = `${uid}wear`, X = (u: number) => box.x + u * box.w, Y = (u: number) => box.y + u * box.h, R = Math.min(box.w, box.h);
  const col = WEAR_COLOUR[cond.kind] ?? WEAR_COLOUR.dirt;
  return (
    <g>
      <defs><clipPath id={id}><rect x={box.x} y={box.y} width={box.w} height={box.h} rx={round} /></clipPath></defs>
      <g clipPath={`url(#${id})`}>
        {cond.marks.map((m, i) => <ellipse key={i} cx={f1(X(m.x))} cy={f1(Y(m.y))} rx={f1(m.r * R * (0.4 + m.a * 0.8))} ry={f1(m.r * R * (0.3 + m.a * 0.6))} fill={col} opacity={f1(m.a * (cond.kind === "wear" ? 0.55 : 0.42) * 100) / 100} />)}
        {cond.cracks.map((c, i) => <path key={i} d={`M${f1(X(c.x0))} ${f1(Y(c.y0))} L${f1(X(c.x0 + (c.x1 - c.x0) * c.a))} ${f1(Y(c.y0 + (c.y1 - c.y0) * c.a))}`} stroke={ink} strokeWidth={f1(2 + c.w * 4)} strokeLinecap="round" fill="none" />)}
      </g>
    </g>
  );
};

// ═════════════════════════════ cut ═════════════════════════════

/** what a cut reveals on the inside: a mango's flesh, a watermelon's red, bread's crumb, pale wood */
const INSIDE: Record<string, string> = { fruit: "#f6c23a", bread: "#f4e2b8", wood: "#e9c78f", paper: "#fbfaf3", cloth: "#e8e0d0", rope: "#d9b77a" };
/** the default thing to cut, centred on the box, when the caller gives none */
function CutDefault({ kind, w, h, ink }: { kind: string; w: number; h: number; ink: string }) {
  switch (kind) {
    case "paper": return <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="#fbfaf3" stroke={ink} strokeWidth={4} />;
    case "cloth": return <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={6} fill="#d0473b" stroke={ink} strokeWidth={4} />;
    case "rope": return <rect x={-w / 2} y={-8} width={w} height={16} rx={8} fill="#c9a060" stroke={ink} strokeWidth={4} />;
    case "bread": return <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h / 2.4} fill="#c98a3f" stroke={ink} strokeWidth={4} />;
    case "wood": return <rect x={-w / 2} y={-h / 4} width={w} height={h / 2} fill="#b07a44" stroke={ink} strokeWidth={4} />;
    default: return <ellipse rx={w / 2} ry={h / 2} fill="#7bb440" stroke={ink} strokeWidth={4} />;
  }
}
export type CutViewProps = PenProps & { box: PieceBox; cut: CutNow; ink?: string; children?: React.ReactNode };
/**
 * A cut across a prop: the blade's line runs down (a jagged tear for paper, cloth and bread), then the two halves part.
 * `children` is the prop's own drawing in stage px (the piece as the stage draws it); without it a plain stand-in
 * is drawn for the kind. A cut fruit shows its flesh on both faces; a cut rope's ends fall and swing.
 */
export const CutView: React.FC<CutViewProps> = ({ box, cut, ink = INK, uid, penUid, paint, dark, children }) => {
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  const art = children ?? <g transform={`translate(${f1(cx)} ${f1(cy)})`}><CutDefault kind={cut.kind} w={box.w} h={box.h} ink={ink} /></g>;
  const drawn = <Pen paint={paint} dark={dark} uid={penUid ?? uid}>{art}</Pen>;
  if (cut.phase === "whole") return drawn;
  // the cut line: down the middle (across the middle, for a rope); torn kinds zig-zag
  const rope = cut.kind === "rope";
  const pts = cut.jag.length ? cut.jag.map((j, i) => ({ x: cx + j * box.w, y: box.y - 10 + ((box.h + 20) * i) / (cut.jag.length - 1) })) : [{ x: cx, y: box.y - 10 }, { x: cx, y: box.y + box.h + 10 }];
  const left = `M${box.x - 400} ${box.y - 400} L${f1(pts[0].x)} ${box.y - 400} ${pts.map((q) => `L${f1(q.x)} ${f1(q.y)}`).join(" ")} L${f1(pts[pts.length - 1].x)} ${box.y + box.h + 400} L${box.x - 400} ${box.y + box.h + 400} Z`;
  const right = `M${box.x + box.w + 400} ${box.y - 400} L${f1(pts[0].x)} ${box.y - 400} ${pts.map((q) => `L${f1(q.x)} ${f1(q.y)}`).join(" ")} L${f1(pts[pts.length - 1].x)} ${box.y + box.h + 400} L${box.x + box.w + 400} ${box.y + box.h + 400} Z`;
  if (cut.phase === "cutting") {
    const n = Math.max(2, Math.ceil(pts.length * cut.line));
    const run = pts.slice(0, n);
    const lineD = rope ? `M${f1(cx)} ${f1(cy - 14)} L${f1(cx)} ${f1(cy - 14 + 28 * cut.line)}` : `M${run.map((q) => `${f1(q.x)} ${f1(Math.min(q.y, box.y - 10 + (box.h + 20) * cut.line))}`).join(" L")}`;
    return <g>{drawn}<path d={lineD} stroke={ink} strokeWidth={4} fill="none" strokeLinecap="round" /></g>;
  }
  const L = `${uid}cutL`, Rr = `${uid}cutR`;
  // each half turns about its outer bottom corner (a fruit falls open), or its outer end (a rope's ends drop)
  const half = (side: -1 | 1) => {
    const px = side < 0 ? box.x : box.x + box.w, py = rope ? cy : box.y + box.h;
    const tr = `translate(${f1(side * cut.gap)} ${f1(cut.drop * (rope ? 0.3 : 1))}) rotate(${f1(side * (rope ? -cut.tilt : cut.tilt))} ${f1(px)} ${f1(py)})`;
    const face = cut.kind === "fruit" || cut.kind === "bread" || cut.kind === "wood"
      ? <path d={`M${pts.map((q) => `${f1(q.x)} ${f1(clamp(q.y, box.y + 4, box.y + box.h - 4))}`).join(" L")}`} stroke={INSIDE[cut.kind]} strokeWidth={cut.kind === "fruit" ? 14 : 9} fill="none" /> : null;
    return <g transform={tr}><g clipPath={`url(#${side < 0 ? L : Rr})`}>{drawn}{face}</g></g>;
  };
  return (
    <g>
      <defs><clipPath id={L}><path d={left} /></clipPath><clipPath id={Rr}><path d={right} /></clipPath></defs>
      {half(-1)}{half(1)}
    </g>
  );
};

// ═════════════════════════════ collapse ═════════════════════════════

/** colours of a fallen piece's broken faces, by what it is made of */
const RUBBLE: Record<string, [string, string]> = { hut: ["#b88a55", "#d9b26a"], building: ["#b9b3a8", "#8d867b"], wall: ["#b5523a", "#8e3c29"], stall: ["#a8784a", "#d6b06a"], tree: ["#6b4a2a", "#4f8a3a"], default: ["#a89a88", "#7d7266"] };
export type CollapseViewProps = PenProps & { plan: CollapsePlan; now: CollapseNow; material?: string; ink?: string; dust?: string; seed?: number; /** (new reels) no line round a shard: its outline is wider than the drawing in it, and hung in the air as an empty frame */ clean?: boolean; /** it falls into water: no dust */ wet?: boolean; children?: React.ReactNode };
/**
 * A collapse: each shard is the piece's own drawing (`children`, in stage px) clipped to the shard's outline and
 * moved as the shard falls, so a hut falls apart in its own art style; without children the shards are filled
 * with the material's colours and outlined. A dust front rises from the base and thins out over it.
 */
export const CollapseView: React.FC<CollapseViewProps> = ({ plan, now, material = "default", ink = INK, dust = "#cbbba5", seed = 1, uid, penUid, paint, dark, clean, wet, children }) => {
  const [c0, c1] = RUBBLE[material] ?? RUBBLE.default;
  const shards = plan.shards.map((s, i) => {
    const n = now.shards[i] ?? { dx: 0, dy: 0, rot: 0 };
    const tr = `translate(${n.dx} ${n.dy}) rotate(${n.rot} ${s.cx} ${s.cy})`;
    const d = poly(s.poly);
    if (children) return <g key={i} transform={tr}><clipPath id={`${uid}sh${i}`}><path d={d} /></clipPath><g clipPath={`url(#${uid}sh${i})`}>{children}</g>{clean ? null : <path d={d} fill="none" stroke={ink} strokeWidth={3} opacity={now.started ? 1 : 0} />}</g>;
    return <path key={i} d={d} transform={tr} fill={i % 3 ? c0 : c1} stroke={ink} strokeWidth={4} strokeLinejoin="round" />;
  });
  const bumps = dustBumps(seed);
  const dd = wet ? null : now.dust;
  return (
    <g>
      {children ? shards : <Pen paint={paint} dark={dark} uid={penUid ?? uid}>{shards}</Pen>}
      {dd && dd.a > 0.01 ? (
        <g opacity={dd.a}>
          {bumps.map((b, i) => { const u = (i + 0.5) / bumps.length; return <ellipse key={i} cx={f1(dd.x - dd.w / 2 + u * dd.w)} cy={f1(dd.y - dd.h * b * 0.55)} rx={f1(dd.w / bumps.length * 1.1)} ry={f1(dd.h * b * 0.55)} fill={dust} opacity={0.8} />; })}
          <rect x={f1(dd.x - dd.w / 2)} y={f1(dd.y - dd.h * 0.3)} width={f1(dd.w)} height={f1(dd.h * 0.3 + 30)} rx={30} fill={dust} opacity={0.85} />
        </g>
      ) : null}
    </g>
  );
};

// ═════════════════════════════ grow ═════════════════════════════

export type GrowViewProps = PenProps & { plan: GrowPlan; p: number; frame?: number; seed?: number; ink?: string; bark?: string; leaf?: string; bloom?: string };
/**
 * A plant growing at growth p: each stem or branch draws out from its base as far as its share, leaves and clumps
 * swell from nothing, a bloom opens last. A mound of earth marks the seed before anything shows. Leaves stir a
 * little with a seeded shimmer once grown.
 */
export const GrowView: React.FC<GrowViewProps> = ({ plan, p, frame = 0, seed = 1, ink = INK, bark, leaf = "#4f9a3e", bloom = "#e8476a", uid, penUid, paint, dark }) => {
  const trunk = bark ?? (plan.kind === "bamboo" ? "#7fae4a" : plan.kind === "paddy" ? "#7fb24a" : plan.kind === "plant" || plan.kind === "flower" ? "#5f9a3a" : "#7a5232");
  const segs = plan.segs.map((s, i) => {
    const k = revealOf(s.th0, s.th1, p);
    if (k <= 0) return null;
    return <path key={i} d={`M${s.x0} ${s.y0} L${f1(s.x0 + (s.x1 - s.x0) * k)} ${f1(s.y0 + (s.y1 - s.y0) * k)}`} stroke={s.root ? "#8a6a4a" : trunk} strokeWidth={f1(Math.max(2, s.w * (0.5 + 0.5 * k)))} strokeLinecap="round" fill="none" />;
  });
  const leaves = plan.leaves.map((l, i) => {
    const k = revealOf(l.th0, l.th1, p);
    if (k <= 0) return null;
    const stir = k >= 1 ? shimmer(seed, `lf${i}`, frame) * 4 : 0;
    if (l.kind === "clump") return <circle key={i} cx={l.x} cy={l.y} r={f1(l.r * k)} fill={leaf} stroke={ink} strokeWidth={4} />;
    if (l.kind === "bloom") return <g key={i} transform={`translate(${l.x} ${l.y}) scale(${f1(k * 100) / 100})`}>{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} rx={l.r * 0.45} ry={l.r * 0.8} transform={`rotate(${a}) translate(0 ${-l.r * 0.55})`} fill={bloom} stroke={ink} strokeWidth={3} />)}<circle r={l.r * 0.3} fill="#f6d34a" stroke={ink} strokeWidth={3} /></g>;
    if (l.kind === "grain") return <ellipse key={i} cx={l.x} cy={l.y} rx={f1(l.r * 0.45 * k)} ry={f1(l.r * k)} transform={`rotate(${l.rot} ${l.x} ${l.y})`} fill="#e2c35a" stroke={ink} strokeWidth={2.5} />;
    return <ellipse key={i} cx={l.x} cy={l.y} rx={f1(l.r * 0.42 * k)} ry={f1(l.r * k)} transform={`rotate(${f1(l.rot + stir)} ${l.x} ${l.y}) translate(0 ${f1(-l.r * k * 0.8)})`} fill={leaf} stroke={ink} strokeWidth={3} />;
  });
  const mound = <ellipse cx={plan.base.x} cy={plan.base.y} rx={46} ry={14} fill="#7a5a3a" stroke={ink} strokeWidth={3} />;
  return <Pen paint={paint} dark={dark} uid={penUid ?? uid}>{mound}{segs}{leaves}</Pen>;
};

// ═════════════════════════════ timelapse ═════════════════════════════

export type TimelapseProps = { now: TimelapseNow; seed?: number; uid: string; ink?: string };
/**
 * The sky half of a time-lapse (drawn BEHIND the set): the sun or moon on its arc and clouds racing across. The
 * stage's own backdrop stays; this rides over it at the horizon line.
 */
export const TimelapseSky: React.FC<TimelapseProps> = ({ now, seed = 1, ink = INK }) => {
  const clouds = [0, 1, 2].map((i) => {
    const y = 260 + i * 170 + rand(seed, `tl.cy.${i}`) * 60, w = 180 + rand(seed, `tl.cw.${i}`) * 120;
    const x = ((rand(seed, `tl.cx.${i}`) * (W + 400) + now.clouds * (1 + i * 0.35)) % (W + 400)) - 200;
    return <g key={i} opacity={0.85}><ellipse cx={f1(x)} cy={f1(y)} rx={w / 2} ry={36} fill="#ffffff" /><ellipse cx={f1(x - w * 0.18)} cy={f1(y - 22)} rx={w / 4} ry={34} fill="#ffffff" /><ellipse cx={f1(x + w * 0.15)} cy={f1(y - 28)} rx={w / 3.5} ry={40} fill="#ffffff" /></g>;
  });
  const s = now.sun;
  return (
    <g>
      {s.moon ? <g><circle cx={s.x} cy={s.y} r={44} fill="#f4f1dc" stroke={ink} strokeWidth={3} /><circle cx={s.x + 16} cy={s.y - 10} r={40} fill={now.sky.color} opacity={0.9} /></g>
        : <g><circle cx={s.x} cy={s.y} r={78} fill="#ffd34a" opacity={0.3} /><circle cx={s.x} cy={s.y} r={52} fill="#ffcc33" stroke={ink} strokeWidth={3} /></g>}
      {clouds}
    </g>
  );
};
/** The light half (drawn OVER the set): the sky's colour washed over the picture, and a shadow swinging round a piece's base. */
export const TimelapseWash: React.FC<TimelapseProps & { base?: { x: number; y: number; h: number; w?: number } }> = ({ now, base }) => {
  const sh = base && now.shadow.a > 0.02 ? (() => {
    const len = base.h * now.shadow.len * 0.6, dx = now.shadow.dx * base.h * 0.6, w = base.w ?? 120;
    return <path d={`M${f1(base.x - w / 2)} ${f1(base.y)} L${f1(base.x + w / 2)} ${f1(base.y)} L${f1(base.x + w / 2 + dx)} ${f1(base.y + Math.min(160, len * 0.18))} L${f1(base.x - w / 2 + dx)} ${f1(base.y + Math.min(160, len * 0.18))} Z`} fill="#000" opacity={now.shadow.a} />;
  })() : null;
  return <g>{sh}{now.sky.a > 0.01 ? <rect x={0} y={0} width={W} height={H} fill={now.sky.color} opacity={now.sky.a} style={{ mixBlendMode: "multiply" }} /> : null}</g>;
};
export type RiseViewProps = PenProps & { box: PieceBox; rise: RiseNow; ink?: string; wall?: string };
/** A building rising floor by floor in a time-lapse: scaffold and a crane first, walls bottom-up, windows lit at the end. */
export const RiseView: React.FC<RiseViewProps> = ({ box, rise, ink = INK, wall = "#d9cdb8", uid, penUid, paint, dark }) => {
  const solid = rise.floors.map((f, i) => f.walls <= 0 ? null : (
    <g key={i} opacity={f1(Math.min(1, f.walls * 1.4) * 100) / 100}>
      <rect x={box.x} y={f1(f.y + f.h * (1 - f.walls))} width={box.w} height={f1(f.h * f.walls)} fill={wall} stroke={ink} strokeWidth={4} />
      {f.walls >= 1 ? [0.2, 0.5, 0.8].map((u) => <rect key={u} x={f1(box.x + box.w * u - 22)} y={f1(f.y + f.h * 0.25)} width={44} height={f1(f.h * 0.45)} fill={f.lit > 0.5 ? "#ffe08a" : "#5a6a7a"} stroke={ink} strokeWidth={3} />) : null}
    </g>
  ));
  const scaffold = rise.scaffold > 0.01 ? (
    <g opacity={rise.scaffold} stroke="#8a6a3a" strokeWidth={5}>
      {[0, 0.5, 1].map((u) => <line key={u} x1={f1(box.x + box.w * u)} y1={box.y + box.h} x2={f1(box.x + box.w * u)} y2={box.y - 20} />)}
      {rise.floors.map((f, i) => <line key={i} x1={box.x - 10} y1={f.y} x2={box.x + box.w + 10} y2={f.y} />)}
    </g>
  ) : null;
  const crane = rise.crane > 0.01 ? <g opacity={rise.crane} stroke="#e0a020" strokeWidth={8} fill="none"><path d={`M${box.x + box.w + 60} ${box.y + box.h} V${box.y - 160} H${box.x - 40} M${box.x + box.w + 60} ${box.y - 160} H${box.x + box.w + 160}`} /><path d={`M${box.x + 40} ${box.y - 160} V${box.y - 60}`} strokeWidth={3} /></g> : null;
  return <g>{scaffold}<Pen paint={paint} dark={dark} uid={penUid ?? uid}>{solid}</Pen>{crane}</g>;
};

// ═════════════════════════════ transform_set ═════════════════════════════

export type TransformViewProps = { /** a style that is paint on paper: no hard-edged cells */ soft?: boolean; now: TransformNow; uid: string; from: React.ReactNode; to: React.ReactNode };
/**
 * One place becoming another inside a shot: `from` and `to` are the two places drawn in stage px (the wiring draws
 * both sets; a decorated room is the same set with TransformDressing on top). Before the event only `from` shows,
 * after it only `to`; between, the new place shows through the growing mask.
 */
export const TransformView: React.FC<TransformViewProps> = ({ now, uid, from, to, soft }) => {
  if (!now.started) return <>{from}</>;
  if (now.done) return <>{to}</>;
  const m = now.mask, id = `${uid}tf`;
  switch (m.kind) {
    case "circle": return <g>{from}<defs><clipPath id={id}><path d={spreadPath(m) || "M0 0 Z"} /></clipPath></defs><g clipPath={`url(#${id})`}>{to}</g></g>;
    // the squares are a screen's trick: on paper, cloth or film the new light comes up softly over the old
    case "cells": if (soft) return <g>{from}<g opacity={f1(now.p * 100) / 100}>{to}</g></g>; return <g>{from}<defs><clipPath id={id}>{m.cells.length ? m.cells.map((c, i) => <rect key={i} x={c.x} y={c.y} width={c.w} height={c.h} />) : <rect x={0} y={0} width={0} height={0} />}</clipPath></defs><g clipPath={`url(#${id})`}>{to}</g></g>;
    case "fold": { const k = m.k, sy = Math.max(0.001, Math.cos((k * Math.PI) / 2));
      // the old place folds up towards the top like a page turned up; its underside darkens as it goes
      return <g>{to}<g transform={`translate(0 0) scale(1 ${f1(sy * 1000) / 1000})`}>{from}<rect x={0} y={0} width={W} height={H} fill="#000" opacity={f1(k * 0.5 * 100) / 100} /></g></g>; }
    case "stretch": return <g>{to}<g opacity={f1((1 - m.k) * 100) / 100} transform={`translate(${W / 2} ${H / 2}) scale(${f1((1 + m.k * 1.6) * 100) / 100} 1) translate(${-W / 2} ${-H / 2})`}>{from}</g></g>;
    case "slide": return <g><g transform={`translate(${f1(m.x - W)} 0)`}>{from}</g><g transform={`translate(${m.x} 0)`}>{to}</g></g>;
  }
};
export const DRESSINGS = ["decorated", "night", "ruined", "empty"] as const;
/**
 * A built-in change of dressing for transform_set's `to` when it names a state of the same place rather than another
 * place: "decorated" (marigold garlands and paper bunting across the top, a string of fairy lights), "night" (the
 * dark falls, windows and a lamp glow), "ruined" (cracks, a fallen beam, debris), "empty" (nothing: the wiring
 * leaves the crowd and the stalls out). Drawn over the set in stage px.
 */
export const TransformDressing: React.FC<PenProps & { to: string; frame: number; seed?: number; ink?: string }> = ({ to, frame, seed = 1, ink = INK, uid, penUid, paint, dark }) => {
  if (to === "decorated" || to === "festive" || to === "wedding") {
    const strings = [0, 1].map((s) => {
      const y0 = 180 + s * 140, sag = 70 + s * 20, n = 11;
      const at = (u: number) => ({ x: u * W, y: y0 + Math.sin(u * Math.PI) * sag });
      const flags = Array.from({ length: n }, (_, i) => { const u = (i + 0.5) / n, p = at(u); return <path key={i} d={`M${f1(p.x - 22)} ${f1(p.y)} L${f1(p.x + 22)} ${f1(p.y)} L${f1(p.x)} ${f1(p.y + 44)} Z`} fill={["#e8476a", "#f6c23a", "#3a8fd0", "#5ab04a"][(i + s + Math.floor(rand(seed, `dr.${s}.${i}`) * 2)) % 4]} stroke={ink} strokeWidth={2.5} />; });
      return <g key={s}><path d={`M0 ${y0} Q${W / 2} ${y0 + sag * 2} ${W} ${y0}`} stroke={ink} strokeWidth={3} fill="none" />{flags}</g>;
    });
    const marigold = Array.from({ length: 14 }, (_, i) => <circle key={i} cx={60 + (i % 2) * 6} cy={120 + i * 34} r={16} fill={i % 3 ? "#f5a623" : "#f6d34a"} stroke={ink} strokeWidth={2.5} />);
    const marigoldR = Array.from({ length: 14 }, (_, i) => <circle key={i} cx={W - 60 - (i % 2) * 6} cy={120 + i * 34} r={16} fill={i % 3 ? "#f5a623" : "#f6d34a"} stroke={ink} strokeWidth={2.5} />);
    const lights = Array.from({ length: 16 }, (_, i) => { const u = (i + 0.5) / 16; const on = (Math.floor(frame / 8) + i) % 3 !== 0; return <circle key={i} cx={f1(u * W)} cy={f1(560 + Math.sin(u * Math.PI) * 50)} r={8} fill={on ? "#fff3a0" : "#b8a860"} />; });
    return <g><Pen paint={paint} dark={dark} uid={penUid ?? uid}>{strings}{marigold}{marigoldR}</Pen><path d={`M0 560 Q${W / 2} 660 ${W} 560`} stroke={ink} strokeWidth={2} fill="none" />{lights}</g>;
  }
  if (to === "night") return <g><rect x={0} y={0} width={W} height={H} fill="#141a3a" opacity={0.55} />{[0, 1, 2].map((i) => <circle key={i} cx={200 + i * 340} cy={FLOOR - 300 - (i % 2) * 120} r={90} fill="#ffd77a" opacity={0.18} />)}</g>;
  if (to === "ruined") {
    const cracks = Array.from({ length: 5 }, (_, i) => { const x = 120 + rand(seed, `ru.${i}`) * 840, y = 300 + rand(seed, `ru.y.${i}`) * 600; return <path key={i} d={`M${f1(x)} ${f1(y)} l${f1(-30 + rand(seed, `ru.a${i}`) * 60)} 60 l${f1(-20 + rand(seed, `ru.b${i}`) * 40)} 50 l${f1(-25 + rand(seed, `ru.c${i}`) * 50)} 70`} stroke={ink} strokeWidth={5} fill="none" />; });
    const debris = Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${f1(100 + i * 100 + rand(seed, `db.${i}`) * 40)} ${FLOOR + 60 + rand(seed, `db.y${i}`) * 200} l30 -24 l34 20 l-12 22 Z`} fill="#9a8a78" stroke={ink} strokeWidth={3} />);
    return <g>{cracks}<Pen paint={paint} dark={dark} uid={penUid ?? uid}><rect x={260} y={FLOOR - 420} width={520} height={34} fill="#7a5a3a" stroke={ink} strokeWidth={4} transform={`rotate(-14 520 ${FLOOR - 400})`} />{debris}</Pen></g>;
  }
  return null;
};

// ═════════════════════════════ erode ═════════════════════════════

export type ErodeViewProps = PenProps & { plan: ErodePlan; now: ErodeNow; frame: number; seed?: number; ink?: string; earth?: string; grass?: string; water?: string };
/**
 * A riverbank breaking into the river: the water on its side, the land behind its retreating edge, and each chunk
 * as its own slab that cracks off, leans out and slides under, with a splash ring where it hits. The water is drawn
 * again over the sinking chunks below its line, so they go IN rather than in front of the river.
 */
export const ErodeView: React.FC<ErodeViewProps> = ({ plan, now, frame, seed = 1, ink = INK, earth = "#9a6a42", grass = "#6aa84a", water = "#5a9ac8", uid, penUid, paint, dark }) => {
  const L = plan.land, side = plan.side;
  // the land that never goes: from the far edge to the innermost chunk's back
  const inner = plan.chunks.length ? plan.chunks[plan.chunks.length - 1].poly[2].x : side > 0 ? L.x + L.w : L.x;
  const solid = side > 0 ? { x0: L.x, x1: inner } : { x0: inner, x1: L.x + L.w };
  const waterX0 = side > 0 ? Math.min(...plan.chunks.map((c) => c.poly[2].x), L.x + L.w) : 0, waterX1 = side > 0 ? W : Math.max(...plan.chunks.map((c) => c.poly[2].x), L.x);
  const ripple = (y: number, i: number) => <path key={i} d={`M${f1(waterX0)} ${f1(y)} ${Array.from({ length: 12 }, (_, k) => { const x = waterX0 + ((k + 1) / 12) * (waterX1 - waterX0); return `Q${f1(x - (waterX1 - waterX0) / 24)} ${f1(y - 6 + shimmer(seed, `rp${i}`, frame + k * 3) * 4)} ${f1(x)} ${f1(y)}`; }).join(" ")}`} stroke="#ffffff" strokeOpacity={0.5} strokeWidth={3} fill="none" />;
  const waterRect = (y0: number, op: number) => <rect x={f1(waterX0)} y={f1(y0)} width={f1(waterX1 - waterX0)} height={f1(H - y0)} fill={water} opacity={op} />;
  const chunks = plan.chunks.map((c, i) => {
    const n = now.chunks[i];
    if (!n || n.gone) return null;
    const tr = `translate(${n.dx} ${n.dy}) rotate(${n.rot} ${c.pivot.x} ${c.pivot.y})`;
    const top = c.poly.slice(0, 3);
    return (
      <g key={i} transform={tr} opacity={n.a}>
        <path d={poly(c.poly)} fill={earth} stroke={ink} strokeWidth={4} strokeLinejoin="round" />
        <path d={`M${top.map((q) => `${f1(q.x)} ${f1(q.y)}`).join(" L")} L${f1(top[2].x)} ${f1(top[2].y + 14)} L${f1(top[0].x)} ${f1(top[0].y + 14)} Z`} fill={grass} />
      </g>
    );
  });
  // the crack opening behind each chunk before it goes
  const cracks = plan.chunks.map((c, i) => {
    const n = now.chunks[i];
    if (!n || n.crack <= 0 || n.gone || n.rot !== 0) return null;
    const x = c.poly[2].x, y0 = c.poly[2].y, y1 = y0 + (c.poly[3].y - y0) * 0.6 * n.crack;
    return <path key={i} d={`M${f1(x)} ${f1(y0)} L${f1(x + 6)} ${f1(y0 + (y1 - y0) * 0.4)} L${f1(x - 4)} ${f1(y0 + (y1 - y0) * 0.7)} L${f1(x + 3)} ${f1(y1)}`} stroke={ink} strokeWidth={4} fill="none" />;
  });
  return (
    <g>
      {waterRect(plan.waterY, 1)}
      {[0, 1, 2].map((i) => ripple(plan.waterY + 40 + i * 120, i))}
      <Pen paint={paint} dark={dark} uid={penUid ?? uid}>
        <rect x={f1(solid.x0)} y={L.y} width={f1(Math.max(0, solid.x1 - solid.x0))} height={L.h} fill={earth} stroke={ink} strokeWidth={4} />
        <rect x={f1(solid.x0)} y={L.y} width={f1(Math.max(0, solid.x1 - solid.x0))} height={16} fill={grass} />
        {chunks}
      </Pen>
      {cracks}
      {/* the river over whatever has gone below its line */}
      <defs><clipPath id={`${uid}er`}><rect x={f1(waterX0 - 200 * (side < 0 ? 0 : 1))} y={plan.waterY + 8} width={f1(waterX1 - waterX0 + 200)} height={H} /></clipPath></defs>
      <g clipPath={`url(#${uid}er)`}>{waterRect(plan.waterY + 8, 0.78)}</g>
      {now.splashes.map((s, i) => <g key={i} opacity={s.a}><ellipse cx={s.x} cy={s.y} rx={s.r} ry={f1(s.r * 0.25)} fill="none" stroke="#ffffff" strokeWidth={5} />{[-1, -0.4, 0.3, 1].map((u, k) => <circle key={k} cx={f1(s.x + u * s.r * 0.5)} cy={f1(s.y - (1 - Math.abs(u)) * s.r * 0.6 - 10)} r={7} fill="#ffffff" />)}</g>)}
    </g>
  );
};

// ═════════════════════════════ convenience: a whole shot ═════════════════════════════

/** what a piece is, in words a prop-state kind can be read from (its label, the designed thing, its kind) */
const wordsOf = (p: Placed) => `${p.label ?? ""} ${p.thing ?? ""} ${p.kind}`.toLowerCase();
/** a count kind from a piece's words (a basket of mangoes, a plate of roti...) */
export const countKindOf = (p: Placed): CountKind => { const w = wordsOf(p); return (["mango", "fish", "roti", "egg", "banana", "litchi", "book", "coin", "paper", "sweet", "pitha", "brick"] as const).find((k) => w.includes(k)) ?? (/aam/.test(w) ? "mango" : /mach|maach/.test(w) ? "fish" : /mishti|rosogolla/.test(w) ? "sweet" : "mango"); };

export type PieceStatesProps = PenProps & {
  layout: Pick<Layout, "placed">; curves: readonly Curve[] | undefined; t: number; sec: number; frame: number; seed: number; ink?: string;
  /** per piece, which condition and cut kind to use (else read from its words) */
  kinds?: Record<string, { condition?: string; cut?: string; vessel?: string; count?: string; liquid?: string }>;
};
/**
 * The prop states of every piece in a shot that carries a fill, count, condition or cut curve, drawn over the piece:
 * a vessel with its fill on the piece, a pile on top of it, wear over it, a cut across it. Only pieces with such a
 * curve draw anything; a shot without them draws nothing.
 */
export const PieceStates: React.FC<PieceStatesProps> = ({ layout, curves, t, sec, frame, seed, ink = INK, kinds = {}, uid, penUid, paint, dark }) => {
  if (!Array.isArray(curves) || !curves.length) return null;
  const out: React.ReactNode[] = [];
  for (const p of layout.placed ?? []) {
    const cv = propCurves(curves, p.id);
    if (!cv.fill && !cv.count && !cv.condition && !cv.cut) continue;
    const box = pieceBox(layout, p.id);
    if (!box) continue;
    const kd = kinds[p.id] ?? {}, w = wordsOf(p), s = eventSeed(seed, p.id), key = `${uid}${p.id}`;
    const keyed = (c: Curve | undefined): Keyed | undefined => c?.keys;
    if (cv.cut) out.push(<CutView key={`${key}c`} uid={`${key}c`} box={box} cut={cutAt(curveAt(cv.cut.keys, t, 0, !!cv.cut.step), kd.cut ?? (/rope|dori/.test(w) ? "rope" : /paper|letter|kagoj|chithi/.test(w) ? "paper" : /bread|pauruti/.test(w) ? "bread" : /cloth|sari|kapor/.test(w) ? "cloth" : /wood|kath/.test(w) ? "wood" : "fruit"), s, Math.max(box.w, box.h))} ink={ink} paint={paint} dark={dark} penUid={penUid ?? uid} />);
    if (cv.fill) out.push(<Vessel key={`${key}f`} uid={`${key}f`} kind={kd.vessel ?? w} x={box.x + box.w / 2} y={box.y + box.h} scale={Math.min(2.2, Math.max(0.6, box.h / 140))} fill={fillAt(keyed(cv.fill), t, sec)} liquid={kd.liquid ?? (/cha|tea/.test(w) ? "cha" : /milk|dudh/.test(w) ? "milk" : "water")} frame={frame} seed={s} ink={ink} paint={paint} dark={dark} penUid={penUid ?? uid} />);
    if (cv.count) out.push(<Pile key={`${key}n`} uid={`${key}n`} kind={kd.count ?? countKindOf(p)} x={box.x + box.w / 2} y={box.y + 6} count={countAt(keyed(cv.count), t, { step: !!cv.count.step, kind: kd.count ?? countKindOf(p), seed: s })} ink={ink} paint={paint} dark={dark} penUid={penUid ?? uid} />);
    if (cv.condition) out.push(<Wear key={`${key}w`} uid={`${key}w`} box={box} cond={conditionAt(curveAt(cv.condition.keys, t, 0, !!cv.condition.step), kd.condition ?? (/wall|deyal|glass|mirror|plate/.test(w) ? "crack" : /fruit|mango|bread/.test(w) ? "rot" : /iron|tin|trunk|almirah/.test(w) ? "rust" : "dirt"), s)} ink={ink} />);
  }
  return out.length ? <g>{out}</g> : null;
};

export type ShotEventsProps = PenProps & {
  shot: Pick<Shot, "events"> | null | undefined; layout: Pick<Layout, "placed">; t: number; sec: number; frame: number; seed: number; ink?: string;
  /** the piece's own drawing in stage px, for shards that keep the art style's look (optional) */
  pieceArt?: (id: string) => React.ReactNode;
  /** which layer to draw: the sky behind the set, the things on the set, or the light over everything */
  layer: "back" | "set" | "front";
  /** the ground is under water now */ wet?: boolean;
};
/**
 * Every 2D event of a shot except transform_set (which needs both places drawn, see TransformView), on one layer:
 *  back:  a time-lapse's sun, moon and racing clouds
 *  set:   collapse shards and dust, growing plants, a rising building, an eroding bank
 *  front: a time-lapse's sky wash and sweeping shadow
 * A shot with no events draws nothing on any layer.
 */
export const ShotEvents: React.FC<ShotEventsProps> = ({ shot, layout, t, sec, frame, seed, ink = INK, pieceArt, layer, uid, penUid, paint, dark, wet }) => {
  const evs = Array.isArray(shot?.events) ? shot!.events : [];
  if (!evs.length) return null;
  const out: React.ReactNode[] = [];
  evs.forEach((e, i) => {
    if (!e || typeof e !== "object") return;
    const key = `${uid}ev${i}`;
    if (e.kind === "timelapse") {
      const kind = layout.placed?.find((p) => p.id === e.on)?.kind, subj = timelapseSubject(kind), box = pieceBox(layout, e.on);
      const now = timelapseAt(e, t, subj);
      if (layer === "back") out.push(<TimelapseSky key={key} uid={key} now={now} seed={seed} ink={ink} />);
      else if (layer === "front") out.push(<TimelapseWash key={key} uid={key} now={now} base={box ? { x: box.x + box.w / 2, y: box.y + box.h, h: box.h, w: box.w * 0.8 } : undefined} />);
      else if (box && subj === "building") out.push(<RiseView key={key} uid={key} box={box} rise={riseAt(box, now.rise, eventSeed(seed, e.on))} ink={ink} paint={paint} dark={dark} penUid={penUid ?? uid} />);
      else if (box && subj === "plant") out.push(<GrowView key={key} uid={key} plan={growPlan(growKind(e.to, kind), box, eventSeed(seed, e.on))} p={now.grow} frame={frame} seed={seed} ink={ink} paint={paint} dark={dark} penUid={penUid ?? uid} />);
      return;
    }
    if (layer !== "set") return;
    if (e.kind === "collapse") {
      const box = pieceBox(layout, e.on);
      if (!box) return;
      const kind = layout.placed?.find((p) => p.id === e.on)?.kind ?? "default";
      const plan = collapsePlan(box, eventSeed(seed, e.on)), now = collapseAt(e, plan, t, sec);
      if (!now.started) return; // the piece still stands and draws itself
      out.push(<CollapseView key={key} uid={key} wet={wet} clean={!!(shot as { world?: unknown }).world} plan={plan} now={now} material={kind} ink={ink} seed={eventSeed(seed, e.on)} paint={paint} dark={dark} penUid={penUid ?? uid}>{pieceArt?.(e.on)}</CollapseView>);
    } else if (e.kind === "grow") {
      const box = pieceBox(layout, e.on);
      if (!box) return;
      const kind = layout.placed?.find((p) => p.id === e.on)?.kind;
      // a plant grows taller than its pot box: give it the height a tree would have
      const gk = growKind(e.to, kind), tall = gk === "tree" || gk === "banyan" ? 900 : gk === "bamboo" ? 760 : Math.max(box.h, 420);
      const gb = { x: box.x + box.w / 2 - Math.max(box.w, tall * 0.7) / 2, y: box.y + box.h - tall, w: Math.max(box.w, tall * 0.7), h: tall };
      out.push(<GrowView key={key} uid={key} plan={growPlan(gk, gb, eventSeed(seed, e.on))} p={growAt(e, t)} frame={frame} seed={seed} ink={ink} paint={paint} dark={dark} penUid={penUid ?? uid} />);
    } else if (e.kind === "erode") {
      const plan = erodePlan(e.region, eventSeed(seed, e.region), pieceBox(layout, e.region));
      out.push(<ErodeView key={key} uid={key} plan={plan} now={erodeAt(e, plan, t)} frame={frame} seed={seed} ink={ink} paint={paint} dark={dark} penUid={penUid ?? uid} />);
    }
  });
  return out.length ? <g>{out}</g> : null;
};
/** the shot's transform_set at time t, planned (null when the shot has none) */
export function shotTransform(shot: Pick<Shot, "events"> | null | undefined, t: number, seed: number, originOf?: (id: string) => { x: number; y: number } | null): TransformNow & { to: string; from?: string } | null {
  const e = (Array.isArray(shot?.events) ? shot!.events : []).find((x) => x && x.kind === "transform_set");
  if (!e || e.kind !== "transform_set") return null;
  const o = e.origin ? originOf?.(e.origin) ?? null : null;
  return { ...transformAt(e, t, eventSeed(seed, e.to), o), to: e.to, ...(e.from ? { from: e.from } : {}) };
}

