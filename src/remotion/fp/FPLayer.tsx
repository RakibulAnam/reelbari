import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT_STACK, fontStack } from "../fonts";
import { styleLook } from "../looks";
import { artStyle } from "../stage/styles/registry";
import { ArmBody, FpHand, armFor } from "./arms";
import { Ink, Line, PenDefs, mixC, penOf, shadeC, tintOf, type Pen } from "./pen";
import { fpFrame, planFp, type FpFrame, type FpPlan, type HandNow, type PropNow } from "./plan";
import { TABLE_Y } from "./props";
import { PropArt, bnDigits } from "./propart";
import { FP_H, FP_W, type FpScene, type FpSide } from "./types";

/**
 * The first-person layer (A13, A19): the table, the props, the viewer's two arms doing the verbs, and a tutorial's
 * step cards and result shot, all in one art style's pen. It draws what `fpFrame` solves and decides nothing, so
 * a still and a render of the same plan always agree.
 *
 *   <FPLayer plan={planFp(scene)} style="flatCartoon" />            inside a Remotion composition (uses the frame)
 *   <FPLayer plan={plan} style="notebookDoodle" sec={1.4} />        a still at a moment (the contact sheet)
 */

const f1 = (n: number) => (Number.isFinite(n) ? n.toFixed(1) : "0");
const CONTAINERS = new Set(["cup", "tea_glass", "hari", "jug", "basin"]);
const FLAT = new Set(["board", "notebook", "book", "slate", "paper", "shirt", "saree", "gamchha", "lungi", "money"]);

/** The surface behind it all: a table seen from above, a door in a wall, or a pati mat on the floor. */
const Ground: React.FC<{ pen: Pen; surface: FpPlan["surface"]; seed: number }> = ({ pen, surface, seed }) => {
  const paperLines = pen.style === "doodle" && surface !== "table" ? (
    <g>
      {Array.from({ length: 38 }, (_, i) => <path key={i} d={`M0 ${120 + i * 48} H${FP_W}`} stroke="#9cc0e0" strokeWidth={2} opacity={0.7} />)}
      <path d="M110 0 V1920" stroke="#e07a7a" strokeWidth={3} opacity={0.7} />
    </g>
  ) : null;
  if (surface === "door") {
    return (
      <g>
        <rect x={-600} y={-600} width={FP_W + 1200} height={FP_H + 1200} fill={pen.style === "flat" ? "#d9c7a4" : pen.paper} />
        {paperLines}
        {pen.style === "flat" ? Array.from({ length: 9 }, (_, i) => <rect key={i} x={0} y={i * 220} width={FP_W} height={6} fill="#000000" opacity={0.04} />) : null}
        <Ink pen={pen} d={`M0 1840 H${FP_W} V${FP_H} H0 Z`} c="#8a6a4a" />
      </g>
    );
  }
  if (surface === "floor" || surface === "lap") {
    // a pati (woven mat) on the floor: the place a lungi is tied, a shirt folded, a kantha laid out
    const mat = "#d8b46a";
    return (
      <g>
        <rect x={-600} y={-600} width={FP_W + 1200} height={FP_H + 1200} fill={pen.style === "flat" ? "#b88a5a" : pen.paper} />
        {paperLines}
        <Ink pen={pen} d={`M60 ${TABLE_Y - 200} H${FP_W - 60} L${FP_W + 500} ${FP_H + 600} H-500 Z`} c={mat} />
        {pen.style !== "stick" ? Array.from({ length: 24 }, (_, i) => <path key={i} d={`M${-120 + i * 60} ${FP_H + 40} L${60 + i * 40} ${TABLE_Y - 200}`} stroke={pen.style === "flat" ? shadeC(mat, 0.2) : pen.ink} strokeWidth={3} opacity={0.35} />) : null}
        {pen.style === "flat" ? Array.from({ length: 10 }, (_, i) => <path key={`h${i}`} d={`M-200 ${TABLE_Y - 200 + i * 150} H${FP_W + 200}`} stroke="#c0392b" strokeWidth={8} opacity={(i + seed) % 4 === 0 ? 0.35 : 0} />) : null}
      </g>
    );
  }
  // a table: the wall behind its back edge, planks running away from the viewer
  const wood = "#b97b4b";
  return (
    <g>
      <rect x={-600} y={-600} width={FP_W + 1200} height={FP_H + 1200} fill={pen.style === "flat" ? "#e9d8b8" : pen.paper} />
      {pen.style === "flat" ? <rect x={0} y={TABLE_Y - 120} width={FP_W} height={18} fill="#cdb48e" /> : null}
      {paperLines}
      {pen.style === "doodle"
        // the doodle's table is a light marker wash, so the page's ruled lines still show through it
        ? <path d={`M-400 ${TABLE_Y} H${FP_W + 400} L${FP_W + 900} ${FP_H + 600} H-900 Z`} fill={mixC(pen.paper, wood, 0.5)} opacity={0.55} stroke={pen.ink} strokeWidth={pen.ow} style={{ mixBlendMode: "multiply" }} />
        : <Ink pen={pen} d={`M-400 ${TABLE_Y} H${FP_W + 400} L${FP_W + 900} ${FP_H + 600} H-900 Z`} c={wood} />}
      {pen.style === "doodle" ? <g>{Array.from({ length: 38 }, (_, i) => <path key={i} d={`M0 ${120 + i * 48} H${FP_W}`} stroke="#9cc0e0" strokeWidth={2} opacity={0.7} />)}<path d="M110 0 V1920" stroke="#e07a7a" strokeWidth={3} opacity={0.7} /></g> : null}
      {pen.style === "flat"
        ? Array.from({ length: 7 }, (_, i) => <path key={i} d={`M${-300 + (i + 1) * ((FP_W + 600) / 8)} ${FP_H + 40} L${-40 + (i + 1) * ((FP_W + 80) / 8)} ${TABLE_Y}`} stroke={shadeC(wood, 0.25)} strokeWidth={4} opacity={0.6} />)
        : pen.style === "doodle" ? Array.from({ length: 4 }, (_, i) => <path key={i} d={`M${120 + i * 240} ${TABLE_Y + 60 + (i % 2) * 40} q40 -10 80 0`} stroke={pen.ink} strokeWidth={3} fill="none" opacity={0.6} />) : null}
      {pen.style === "flat" ? <rect x={-40} y={TABLE_Y} width={FP_W + 80} height={14} fill="#000000" opacity={0.12} /> : null}
    </g>
  );
};

/** A step card (numbered, in the pen) over a dimmed frame; the step chip stays at the top while the hands work. */
const StepCard: React.FC<{ pen: Pen; n: number; of: number; text: string; t: number; lang: "bn" | "en" }> = ({ pen, n, of, text, t, lang }) => {
  const a = Math.min(1, t * 5);
  const num = lang === "bn" ? bnDigits(n) : String(n);
  const ofs = lang === "bn" ? `ধাপ ${num} / ${bnDigits(of)}` : `Step ${n} of ${of}`;
  const accent = pen.style === "flat" ? "#e85d3a" : pen.style === "doodle" ? "#f2c14e" : pen.paper;
  return (
    <g opacity={a}>
      <rect x={0} y={0} width={FP_W} height={FP_H} fill={pen.style === "flat" ? "#1d1b2e" : pen.paper} opacity={pen.style === "flat" ? 0.55 : 0.82} />
      <g transform={`translate(540 860) scale(${f1(0.85 + 0.15 * Math.min(1, t * 4))})`}>
        <Ink pen={pen} d="M-420 -260 H420 V300 H-420 Z" c={pen.style === "flat" ? "#fff8ec" : pen.paper} w={pen.ow * 1.4} />
        <Ink pen={pen} d="M-110 -260 a110 110 0 1 0 220 0 a110 110 0 1 0 -220 0 Z" c={accent} w={pen.ow * 1.4} />
        <text x={0} y={-226} textAnchor="middle" fontFamily={fontStack("baloo")} fontSize={120} fontWeight={700} fill={pen.style === "flat" ? "#ffffff" : pen.ink}>{num}</text>
        <text x={0} y={-40} textAnchor="middle" fontFamily={FONT_STACK} fontSize={40} fill={pen.ink} opacity={0.7}>{ofs}</text>
        <text x={0} y={90} textAnchor="middle" fontFamily={fontStack("anek")} fontSize={text.length > 18 ? 58 : 74} fontWeight={700} fill={pen.ink}>{text}</text>
        {pen.style === "doodle" ? <path d="M-300 150 q150 26 300 0 t300 0" stroke={pen.ink} strokeWidth={5} fill="none" /> : null}
      </g>
    </g>
  );
};
const StepChip: React.FC<{ pen: Pen; n: number; text: string; lang: "bn" | "en" }> = ({ pen, n, text, lang }) => (
  <g transform="translate(60 130)">
    <Ink pen={pen} d={`M0 -70 H${Math.min(960, 140 + text.length * 30)} a40 40 0 0 1 0 100 H0 Z`} c={pen.style === "flat" ? "#fff8ec" : pen.paper} />
    <Ink pen={pen} d="M8 -20 a50 50 0 1 0 100 0 a50 50 0 1 0 -100 0 Z" c={pen.style === "flat" ? "#e85d3a" : "#f2c14e"} />
    <text x={58} y={0} textAnchor="middle" fontFamily={fontStack("baloo")} fontSize={52} fontWeight={700} fill={pen.style === "flat" ? "#ffffff" : pen.ink}>{lang === "bn" ? bnDigits(n) : n}</text>
    <text x={128} y={0} fontFamily={fontStack("anek")} fontSize={46} fontWeight={700} fill={pen.ink}>{text}</text>
  </g>
);

const ResultBadge: React.FC<{ pen: Pen; text: string; t: number; sec: number }> = ({ pen, text, t, sec }) => {
  const pop = Math.min(1, t * 4), s = 0.6 + 0.4 * pop + Math.sin(Math.min(1, t * 4) * Math.PI) * 0.12;
  return (
    <g>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2 + sec * 0.4, r = 300 + 60 * Math.sin(sec * 3 + i);
        return <path key={i} d={`M${f1(540 + Math.cos(a) * r)} ${f1(900 + Math.sin(a) * r * 0.7)} l12 -26 l12 26 l-12 26 Z`} fill={tintOf(pen, "#ffd23f")} stroke={pen.style === "flat" ? "none" : pen.ink} strokeWidth={2} opacity={pop} />;
      })}
      <g transform={`translate(540 300) scale(${f1(s)}) rotate(-4)`}>
        <Ink pen={pen} d="M-300 -90 H300 L330 0 L300 90 H-300 L-330 0 Z" c={pen.style === "flat" ? "#3c8a5a" : pen.paper} w={pen.ow * 1.4} />
        <text x={0} y={30} textAnchor="middle" fontFamily={fontStack("anek")} fontSize={86} fontWeight={800} fill={pen.style === "flat" ? "#ffffff" : pen.ink}>{text}</text>
      </g>
    </g>
  );
};

const Cutaway: React.FC<{ pen: Pen; text: string; sec: number }> = ({ pen, text, sec }) => (
  <g>
    <rect x={0} y={0} width={FP_W} height={FP_H} fill={pen.style === "flat" ? "#2b2d42" : pen.paper} />
    {pen.style === "doodle" ? Array.from({ length: 38 }, (_, i) => <path key={i} d={`M0 ${120 + i * 48} H${FP_W}`} stroke="#9cc0e0" strokeWidth={2} opacity={0.7} />) : null}
    {/* a clock's hand sweeping: the time that the cut skipped */}
    <g transform="translate(540 820)">
      <circle r={150} fill={pen.style === "flat" ? "#fff8ec" : pen.paper} stroke={pen.ink} strokeWidth={pen.ow * 1.5} />
      <path d={`M0 0 L${f1(Math.sin(sec * 6) * 110)} ${f1(-Math.cos(sec * 6) * 110)}`} stroke={pen.ink} strokeWidth={10} strokeLinecap="round" />
      <path d="M0 0 L0 -70" stroke={pen.ink} strokeWidth={14} strokeLinecap="round" />
    </g>
    <text x={540} y={1120} textAnchor="middle" fontFamily={fontStack("anek")} fontSize={72} fontWeight={700} fill={pen.style === "flat" ? "#ffffff" : pen.ink}>{text}</text>
  </g>
);

const Stream: React.FC<{ pen: Pen; s: FpFrame["streams"][number]; sec: number }> = ({ pen, s, sec }) => {
  const mid = { x: (s.from.x + s.to.x) / 2 + 6 * Math.sin(sec * 20), y: (s.from.y + s.to.y) / 2 };
  const d = `M${f1(s.from.x)} ${f1(s.from.y)} Q${f1(mid.x - 20)} ${f1(mid.y)} ${f1(s.to.x)} ${f1(s.to.y)}`;
  if (s.bits) {
    return <g>{Array.from({ length: 9 }, (_, i) => { const u = ((i / 9) + sec * 2.4) % 1; return <circle key={i} cx={s.from.x + (s.to.x - s.from.x) * u + Math.sin(i * 3) * 8} cy={s.from.y + (s.to.y - s.from.y) * u} r={6} fill={pen.style === "stick" ? pen.ink : s.color} />; })}</g>;
  }
  return (
    <g>
      <path d={d} fill="none" stroke={pen.ink} strokeWidth={s.width + pen.ow * 2} strokeLinecap="round" opacity={pen.style === "flat" ? 0.9 : 1} />
      <path d={d} fill="none" stroke={tintOf(pen, s.color)} strokeWidth={s.width} strokeLinecap="round" />
      {pen.style === "flat" ? <path d={d} fill="none" stroke="#ffffff" strokeWidth={3} opacity={0.5} transform="translate(-4 0)" /> : null}
      {[0, 1, 2].map((i) => { const a = sec * 9 + i * 2.1; return <circle key={i} cx={s.to.x + Math.cos(a) * 26} cy={s.to.y - Math.abs(Math.sin(a)) * 22} r={5} fill={tintOf(pen, s.color)} stroke={pen.ink} strokeWidth={1.5} />; })}
    </g>
  );
};

/** One side's arm, hand and whatever it holds, in order: arm, palm, held thing, fingers round it. */
const Side: React.FC<{ fr: FpFrame; side: FpSide; plan: FpPlan; pen: Pen; ghost?: boolean; skip?: Set<string> }> = ({ fr, side, plan, pen, ghost, skip }) => {
  const h: HandNow = fr.hands[side];
  if (!h.visible) return null;
  const arm = armFor(h, plan.look);
  const held: PropNow[] = fr.props.filter((p) => p.heldBy === side && !skip?.has(p.id));
  return (
    <g>
      <ArmBody arm={arm} look={plan.look} pen={pen} />
      <FpHand hand={h} arm={arm} look={plan.look} pen={pen} sec={fr.sec} layer="back" />
      {ghost ? null : held.map((p) => <PropArt key={p.id} p={p} pen={pen} sec={fr.sec} />)}
      <FpHand hand={h} arm={arm} look={plan.look} pen={pen} sec={fr.sec} layer="front" />
    </g>
  );
};

/** The money counter: the count so far, big, the way people count notes aloud. */
const Counter: React.FC<{ pen: Pen; n: number; lang: "bn" | "en" }> = ({ pen, n, lang }) => (
  <g transform="translate(860 520)">
    <Ink pen={pen} d="M-110 -80 H110 V80 H-110 Z" c={pen.style === "flat" ? "#fff8ec" : pen.paper} />
    <text x={0} y={34} textAnchor="middle" fontFamily={fontStack("baloo")} fontSize={110} fontWeight={700} fill={pen.ink}>{lang === "bn" ? bnDigits(n) : n}</text>
  </g>
);

export type FPLayerProps = {
  /** a plan (planFp) or a scene to plan */
  plan?: FpPlan; scene?: Partial<FpScene>;
  /** the art style: flatCartoon | notebookDoodle | stickman (toonWorld draws with the flat pen) */
  style: string;
  /** a fixed moment (seconds); absent = the composition's current frame */
  sec?: number;
};

/** The layer at the frame Remotion is rendering (or at `sec`). */
export const FPLayer: React.FC<FPLayerProps> = ({ plan: given, scene, style, sec }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return <FPLayerAt plan={given} scene={scene} style={style} sec={sec ?? frame / Math.max(1, fps)} />;
};

/** The same layer at a given second, with no Remotion hooks (a still, a sheet cell, a server-side check). */
export const FPLayerAt: React.FC<FPLayerProps & { sec: number; bare?: boolean; uid?: string }> = ({ plan: given, scene, style, sec, bare, uid = "fp" }) => {
  const plan = useMemo(() => given ?? planFp(scene), [given, scene]);
  const pen = penOf(style, uid);
  const fr = fpFrame(plan, sec);
  const ghost = fr.cover?.kind === "smear" ? fpFrame(plan, Math.max(0, sec - 2 / 30)) : null;
  // a container being stirred into or washed in is drawn in two parts so the spoon or the hands go INTO it
  const dipHeld = new Set(fr.active.filter((k) => k.verb === "stir" || k.verb === "pour").map((k) => k.onId ?? ""));
  const dipHands = new Set(fr.active.filter((k) => k.verb === "wash").map((k) => k.onId ?? ""));
  // wall things first, then what lies flat (a board, a khata, a cloth: other things stand ON them), then by depth
  const layerOf = (p: PropNow) => (p.def.wall ? 0 : FLAT.has(p.kind) ? 1 : 2);
  const free = fr.props.filter((p) => !p.heldBy).sort((a, b) => layerOf(a) - layerOf(b) || a.y - b.y);
  // only split a container while something really goes into it (a held tool over it, or hands in it)
  const intoNow = new Set(fr.active.filter((k) => (k.verb === "stir" || k.verb === "pour") && k.toolId && fr.props.some((p) => p.id === k.toolId && p.heldBy)).map((k) => k.onId ?? ""));
  const split = (p: PropNow) => CONTAINERS.has(p.kind) && ((dipHeld.has(p.id) && intoNow.has(p.id)) || dipHands.has(p.id));
  const cam = fr.cam;
  const world = `translate(${f1(540 + cam.bx)} ${f1(1150 + cam.by)}) scale(${cam.zoom.toFixed(4)}) translate(${f1(-cam.cx)} ${f1(-cam.cy)})`;
  const counting = fr.active.find((k) => k.verb === "count_money");
  const counted = counting ? fr.props.find((p) => p.id === counting.onId)?.state.count ?? 0 : 0;
  const card = fr.card, chip = !card ? plan.cards.filter((c) => c.t0 <= sec).pop() : null;
  const inResult = !!fr.result;
  const dipTools = inResult ? [] : fr.props.filter((p) => p.heldBy && fr.active.some((k) => (k.verb === "stir" || k.verb === "pour") && k.toolId === p.id && dipHeld.has(k.onId ?? "")) && free.some((q) => split(q) && dipHeld.has(q.id)));
  const dipIds = new Set(dipTools.map((p) => p.id));
  const handsT = `translate(${f1(cam.bx * 0.6)} ${f1(cam.by * 0.6)})`;
  const svg = (
    <svg viewBox={`0 0 ${FP_W} ${FP_H}`} width="100%" height="100%" style={{ display: "block" }}>
      <PenDefs pen={pen} />
      <g filter={pen.style === "doodle" ? `url(#${pen.uid}-wobble)` : undefined}>
        <g transform={world}>
          <Ground pen={pen} surface={plan.surface} seed={plan.seed} />
          {free.map((p) => <PropArt key={p.id} p={p} pen={pen} sec={sec} part={split(p) ? "back" : "all"} />)}
          {fr.streams.map((s, i) => <Stream key={i} pen={pen} s={s} sec={sec} />)}
        </g>
        {/* a spoon in the pot, a kettle over the cup: drawn before the container's front, so it goes in */}
        {dipTools.length ? <g transform={handsT}>{dipTools.map((p) => <PropArt key={p.id} p={p} pen={pen} sec={sec} />)}</g> : null}
        {dipTools.length ? <g transform={world}>{free.filter((p) => split(p) && dipHeld.has(p.id)).map((p) => <PropArt key={p.id} p={p} pen={pen} sec={sec} part="front" />)}</g> : null}
        {/* hands are fixed to the camera (a first-person view-model), so the push-in of a result shot leaves them be */}
        {inResult ? null : (
          <g transform={handsT}>
            {ghost ? <g filter={`url(#${pen.uid}-smear)`} opacity={0.55}><Side fr={ghost} side="L" plan={plan} pen={pen} ghost /><Side fr={ghost} side="R" plan={plan} pen={pen} ghost /></g> : null}
            {(["L", "R"] as FpSide[]).map((side) => <Side key={side} fr={fr} side={side} plan={plan} pen={pen} skip={dipIds} />)}
            {free.some((p) => split(p) && dipHands.has(p.id)) ? <g transform={world}>{free.filter((p) => split(p) && dipHands.has(p.id)).map((p) => <PropArt key={p.id} p={p} pen={pen} sec={sec} part="front" />)}</g> : null}
            {/* speed lines on a smear beat */}
            {ghost ? (["L", "R"] as FpSide[]).map((side) => {
              const a = fr.hands[side].g, b = ghost.hands[side].g;
              const d = Math.hypot(a.x - b.x, a.y - b.y);
              if (d < 12 || !fr.hands[side].visible) return null;
              return <g key={`s${side}`}>{[-40, 0, 40].map((o) => <Line key={o} pen={pen} d={`M${f1(b.x + o)} ${f1(b.y + o * 0.5)} L${f1(a.x + o - (a.x - b.x) * 0.3)} ${f1(a.y + o * 0.5 - (a.y - b.y) * 0.3)}`} c="#ffffff" w={6} opacity={0.7} />)}</g>;
            }) : null}
          </g>
        )}
        {counting ? <Counter pen={pen} n={counted} lang={plan.lang} /> : null}
        {chip && !inResult ? <StepChip pen={pen} n={chip.n} text={chip.text} lang={plan.lang} /> : null}
        {card ? <StepCard pen={pen} n={card.n} of={card.of} text={card.text} t={sec - card.t0} lang={plan.lang} /> : null}
        {fr.result ? <ResultBadge pen={pen} text={fr.result.text} t={sec - fr.result.t0} sec={sec} /> : null}
        {fr.cutaway ? <Cutaway pen={pen} text={fr.cutaway.text} sec={sec} /> : null}
      </g>
    </svg>
  );
  // a style that draws in its own material redraws the whole first-person picture itself, as it does a screen
  const look = styleLook(style), drawn = (look.fp?.own && artStyle(look.id).paint?.tree?.(svg, { dark: false, uid }, "fp")) || svg;
  if (bare) return drawn as React.ReactElement;
  return <AbsoluteFill style={{ backgroundColor: pen.style === "flat" ? "#e9d8b8" : mixC(pen.paper, "#ffffff", 0) }}>{drawn}</AbsoluteFill>;
};

