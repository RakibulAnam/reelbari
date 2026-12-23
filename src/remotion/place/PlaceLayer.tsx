import React from "react";
import { handOf } from "../looks";
import { restyle, type Paint } from "../stage/restyle";
import { artStyle } from "../stage/styles/registry";
import { clamp, mix, placeLight, seen, type PlaceLight } from "./light";
import { partOf, type Ctx, type StyleKey } from "./parts";
import { handDown, type PlaceHand } from "../stage/styles/common";
import type { LayerName, PartUse, PlacePlan, PlanLayer } from "./types";

/**
 * Draws a PlacePlan on the 2D stage (stage coordinates 1080 x 1920), layer by layer, back to front.
 *
 *  - `part`: "back" draws sky → far → mid → ground → near (behind the actors), "front" draws the framers and the
 *    atmosphere (fog, the memory filter's vignette) in front of them, "all" both (stills, sheets).
 *  - parallax: `pan` is how far the camera has moved from the stage centre, in stage px; a layer of depth d
 *    shifts by pan × (1 − d), so the sky barely moves, the far hills a little, framers faster than the stage.
 *  - travel: a vehicle's ride scrolls the far and mid layers at their depth (plan.travel px per frame).
 *  - time and weather can be live (a timeOfDay curve): `hour` and `weatherK` override the plan's own.
 *  - the set transform: an interior rocks with the set (`setT`), an outdoor place is the world (`worldT`).
 *  - the art style: Flat Cartoon draws the parts as they are; Stickman and Notebook Doodle redraw every shape in
 *    their own pen (restyle.tsx), and their sky is the page, as in their own shells.
 *  - `ownLight`: the place darkens itself at night (true, for stills and sheets); pass false when the stage's
 *    own night layer is on, so the night is not applied twice.
 */
export type PlaceLayerProps = {
  plan: PlacePlan;
  frame: number;
  part?: "back" | "front" | "all";
  /** template id: flatCartoon, stickman, notebookDoodle */
  style?: string;
  pan?: { x: number; y: number };
  hour?: number;
  weatherK?: number;
  /** the shot's own weather, for a style with its own hand: no sun is drawn over rain */
  weather?: string;
  setT?: string;
  worldT?: string;
  ownLight?: boolean;
  uid?: string;
};

const W = 1080, H = 1920;
const INK = "#1d1b2e";
const LINE: Record<LayerName, number> = { sky: 0, far: 0, mid: 3.2, ground: 3, near: 4, framers: 4.5 };
const HAZE_SOFT: Record<LayerName, number> = { sky: 0, far: 0.35, mid: 0.12, ground: 0, near: 0, framers: 0 };
const styleKey = (s?: string): StyleKey => handOf(s);
const DOODLE_PAPER = "#fbf6e6", DOODLE_PEN = "#1f3aa0", STICK_PAGE = "#f3f2ee", STICK_NIGHT = "#14151c";

/** the last drawing of each layer, for a style with its own hand for places */
const drawn = new WeakMap<PlanLayer, { key: string; node: React.ReactNode }>();

/** the light indoors: at night the room's own lights are on unless the place is abandoned */
function roomLight(plan: PlacePlan, L: PlaceLight): PlaceLight {
  if (plan.outdoor || !L.lit || plan.mods.condition === "abandoned" || plan.mods.condition === "ruined") return L;
  return { ...L, dark: L.dark * 0.22, day: { ...L.day, k: L.day.k * 0.35, tint: mix(L.day.tint, "#fff0d0", 0.6) } };
}

function drawUse(u: PartUse, c: Ctx, key: string, dx = 0, made?: PlaceHand["part"]): React.ReactNode {
  const def = partOf(u.part);
  if (!def) return null;
  let node: React.ReactNode = null;
  const own = made ? made(u.part, u, c) : undefined;
  try { node = own !== undefined ? own : def.draw(u, c); } catch { node = null; }
  if (!node) return null;
  const x = u.x + dx;
  const t = def.strip ? `translate(${x.toFixed(1)} ${u.y.toFixed(1)})${u.flip ? " scale(-1 1)" : ""}` : `translate(${x.toFixed(1)} ${u.y.toFixed(1)}) scale(${((u.flip ? -1 : 1) * u.s).toFixed(3)} ${u.s.toFixed(3)})`;
  return <g key={key} transform={t}>{node}</g>;
}

/** the page a pen style draws on, in place of a painted sky */
function page(style: StyleKey, plan: PlacePlan, L: PlaceLight, uid: string): React.ReactNode {
  if (style === "doodle") {
    const night = L.dark > 0.55;
    return (
      <g>
        <rect x={-300} y={-300} width={W + 600} height={H + 600} fill={DOODLE_PAPER} />
        {[...Array(34)].map((_, i) => <path key={i} d={`M-300 ${36 + i * 62 - 124} H${W + 300}`} stroke="#9db4ea" strokeWidth={2.5} opacity={0.55} />)}
        <path d={`M96 -300 V${H + 300}`} stroke="#ef7f7a" strokeWidth={3.5} opacity={0.75} />
        {night && plan.outdoor ? <rect x={-300} y={-300} width={W + 600} height={1240 + 300} fill={`url(#${uid}hatch)`} opacity={0.85} /> : null}
      </g>
    );
  }
  const dark = L.dark > 0.55 && plan.outdoor;
  return <rect x={-300} y={-300} width={W + 600} height={H + 600} fill={dark ? STICK_NIGHT : STICK_PAGE} />;
}

/**
 * Notebook Doodle colours a shape with a marker swipe; on a whole wall or a whole ground that becomes a solid
 * sheet of marker, which the style never does (its own rooms are a few pen lines on paper). Big fills stay paper.
 */
function doodleBig(paint: Paint): Paint {
  return (tag, p, ctx) => {
    const w = Number(p.width), h = Number(p.height);
    if (tag === "rect" && w >= 700 && h >= 300 && typeof p.fill === "string" && p.fill.startsWith("#")) return { ...p, fill: DOODLE_PAPER, stroke: "none" };
    return paint(tag, p, ctx);
  };
}

/** the memory and dream filters as SVG colour matrices (they draw the same in the browser and in any rasteriser) */
function filterDefs(uid: string) {
  return (
    <>
      <filter id={`${uid}mem`} colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="0.42 0.68 0.17 0 0.04  0.36 0.62 0.15 0 0.03  0.27 0.48 0.12 0 0.01  0 0 0 1 0" /></filter>
      <filter id={`${uid}drm`} colorInterpolationFilters="sRGB"><feColorMatrix type="saturate" values="1.25" /><feComponentTransfer><feFuncR type="linear" slope="0.92" intercept="0.08" /><feFuncG type="linear" slope="0.9" intercept="0.06" /><feFuncB type="linear" slope="0.88" intercept="0.12" /></feComponentTransfer></filter>
      <radialGradient id={`${uid}vig`} cx="0.5" cy="0.48" r="0.75"><stop offset="0.55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#1a1008" stopOpacity="0.75" /></radialGradient>
    </>
  );
}

export const PlaceLayer: React.FC<PlaceLayerProps> = ({ plan: plan0, weather, frame, part = "all", style, pan, hour, weatherK, setT, worldT, ownLight = true, uid = "pl" }) => {
  const plan = plan0 && weather && /^(rain|storm|fog|snow)$/.test(weather) && artStyle(style ?? "").place ? { ...plan0, mods: { ...plan0.mods, weather: weather as PlacePlan["mods"]["weather"] } } : plan0;
  if (!plan || !Array.isArray(plan.layers)) return null;
  const sk = styleKey(style);
  const art = artStyle(style ?? "flatCartoon");
  const id = `${uid}p`;
  const L0 = placeLight(plan, hour, weatherK);
  const Lr = roomLight(plan, L0);
  const flat = sk === "flat" && !art.place;
  const stickDark = sk === "stick" && L0.dark > 0.55 && plan.outdoor;
  const px = Number.isFinite(pan?.x) ? pan!.x : 0, py = Number.isFinite(pan?.y) ? pan!.y : 0;
  const travel = Number.isFinite(plan.travel) ? plan.travel : 0;

  const ctxFor = (layer: PlanLayer): Ctx => {
    const L = plan.outdoor ? L0 : Lr;
    const c = flat
      ? (hex: string) => seen(L, layer.name, hex, ownLight)
      // a pen style keeps its own page: no night darkening, only a soft depth fade (doodle fades into paper)
      : (hex: string) => (HAZE_SOFT[layer.name] ? mix(hex, sk === "doodle" ? DOODLE_PAPER : STICK_PAGE, HAZE_SOFT[layer.name]) : hex);
    return { layer: layer.name, c, glow: (hex: string) => hex, L, pal: plan.pal, mods: plan.mods, frame, ink: INK, lw: LINE[layer.name], style: sk, uid: id };
  };

  const drawLayer = (layer: PlanLayer): React.ReactNode => (art.place ? byHand(art.place, layer) : drawLayer0(layer));
  /** a style with its own hand for places: its own parts, everything else through its pen; a drawing is kept while nothing in it moves */
  const byHand = (h: PlaceHand, layer: PlanLayer): React.ReactNode => {
    const k = 1 - layer.depth, moving = travel !== 0 && (layer.name === "far" || layer.name === "mid" || layer.name === "near") && plan.outdoor;
    const L = plan.outdoor ? L0 : Lr, slow = layer.name === "sky" ? frame : Math.floor(frame / 5) * 5, key = moving ? "" : `${style}|${id}|${slow}|${L.dark.toFixed(2)}|${L.day.sun.toFixed(2)}|${L.wx.cloud.toFixed(2)}|${L.wx.wet.toFixed(2)}`;
    let kept = drawn.get(layer); if (!kept || !key || kept.key !== key) {
      const c: Ctx = { ...ctxFor(layer), c: (hex) => hex, L, frame: slow }, pen = h.paint?.(layer.name === "sky" || layer.name === "far" ? "far" : layer.name === "mid" ? "mid" : "near"), off = moving ? frame * travel * Math.max(0.15, layer.depth) : 0;
      const items = (nodeOf: (u: PartUse, k2: string, dx?: number) => React.ReactNode) => layer.items.map((u, i) => { const def = partOf(u.part); if (!def) return null; if (!moving) return nodeOf(u, `${layer.name}${i}`); if (def.strip) { const P = u.w ?? W, o = ((off % P) + P) % P; return <g key={`${layer.name}${i}`}>{nodeOf(u, "a", -o)}{nodeOf(u, "b", P - o)}</g>; } const P = W + 700; return nodeOf({ ...u, x: ((((u.x - off) % P) + P) % P) - 350 }, `${layer.name}${i}`); });
      const node = items((u, k2, dx = 0) => { const own = h.part?.(u.part, u, c); const n = drawUse(u, c, k2, dx, own === undefined ? undefined : () => own); return own === undefined && pen ? restyle(handDown(n), pen, { dark: L.dark > 0.5, uid: id }, `ph${k2}`) : n; });
      kept = { key, node: <g>{node}</g> }; if (key) drawn.set(layer, kept);
    }
    return <g key={layer.name} transform={k ? `translate(${(px * k).toFixed(1)} ${(py * k).toFixed(1)})` : undefined}>{kept.node}</g>;
  };
  const drawLayer0 = (layer: PlanLayer): React.ReactNode => {
    const c = ctxFor(layer);
    // the pen styles draw their sky as the page: the painted dome and the stars are left out
    const items = flat ? layer.items : layer.items.filter((u) => u.part !== "sky_dome" && !(sk === "doodle" && u.part === "stars"));
    const k = 1 - layer.depth;
    const moving = travel !== 0 && (layer.name === "far" || layer.name === "mid" || layer.name === "near") && plan.outdoor;
    const off = moving ? frame * travel * Math.max(0.15, layer.depth) : 0;
    const nodes = items.map((u, i) => {
      const def = partOf(u.part);
      if (!moving || !def) return drawUse(u, c, `${layer.name}${i}`);
      if (def.strip) { const P = u.w ?? W, o = ((off % P) + P) % P; return <g key={`${layer.name}${i}`}>{drawUse(u, c, "a", -o)}{drawUse(u, c, "b", P - o)}</g>; }
      const P = W + 700, x = ((((u.x - off) % P) + P) % P) - 350;
      return drawUse({ ...u, x }, c, `${layer.name}${i}`);
    });
    let out: React.ReactNode = <g key={layer.name} transform={k ? `translate(${(px * k).toFixed(1)} ${(py * k).toFixed(1)})` : undefined}>{nodes}</g>;
    if (!flat && art.paint) out = restyle(out, sk === "doodle" ? doodleBig(art.paint) : art.paint, { dark: stickDark, uid: id }, `rs${layer.name}`);
    return out;
  };

  const back = plan.layers.filter((l) => l.name !== "framers");
  const front = plan.layers.filter((l) => l.name === "framers");
  const wrapT = (t: string | undefined, n: React.ReactNode) => (t ? <g transform={t}>{n}</g> : n);
  const filt = plan.filter === "memory" ? `url(#${id}mem)` : plan.filter === "dream" ? `url(#${id}drm)` : undefined;
  const fog = flat ? clamp(L0.wx.fog) : 0;

  const backNode = (
    <g filter={filt}>
      {art.place ? art.place.page(plan, L0, { uid: id, frame, outdoor: plan.outdoor }) : flat ? null : page(sk, plan, L0, id)}
      {back.map(drawLayer)}
    </g>
  );
  const frontNode = (
    <g>
      <g filter={filt}>{front.map(drawLayer)}</g>
      {fog > 0.15 ? <g opacity={fog * 0.55}>{[0, 1, 2].map((i) => <ellipse key={i} cx={((i * 420 + frame * (0.6 + i * 0.2)) % (W + 800)) - 400} cy={1240 + 60 + i * 120} rx={700} ry={110} fill={mix(L0.low, "#f2f4f6", 0.6)} opacity={0.5} />)}</g> : null}
      {flat && L0.wx.dust > 0.1 ? <rect x={-300} y={-300} width={W + 600} height={H + 600} fill="#d8b884" opacity={L0.wx.dust * 0.25} /> : null}
      {plan.filter === "memory" ? <rect x={-300} y={-300} width={W + 600} height={H + 600} fill={`url(#${id}vig)`} /> : null}
      {plan.filter === "dream" ? <rect x={-300} y={-300} width={W + 600} height={H + 600} fill="#fff0fa" opacity={0.12} /> : null}
    </g>
  );
  return (
    <g>
      <defs>{filterDefs(id)}{art.defs?.(id)}{sk === "doodle" && !art.place ? <pattern id={`${id}hatch`} width={16} height={16} patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width={16} height={16} fill={DOODLE_PAPER} /><path d="M0 4 H16 M0 12 H16" stroke={DOODLE_PEN} strokeWidth={3.4} /></pattern> : null}</defs>
      {part !== "front" ? wrapT(plan.outdoor ? worldT : setT, backNode) : null}
      {part !== "back" ? frontNode : null}
    </g>
  );
};

/**
 * A drop-in for an art style's Shell (styles/common.tsx ShellProps): when a set carries a place recipe
 * (contract.ts placeSpecOf), the stage can draw `<PlaceShell plan={...} />` where it drew `<style.Shell />`.
 * The stage keeps its own night layer, so the place does not darken itself.
 */
export const PlaceShell: React.FC<{ plan: PlacePlan; frame: number; uid: string; style?: string; hour?: number; weatherK?: number; pan?: { x: number; y: number } }> = ({ plan, frame, uid, style, hour, weatherK, pan }) => (
  <PlaceLayer plan={plan} frame={frame} uid={uid} style={style} hour={hour} weatherK={weatherK} pan={pan} part="back" ownLight={false} />
);
