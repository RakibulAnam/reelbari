import React from "react";
import { restyle } from "../stage/restyle";
import { artStyle } from "../stage/styles/registry";
import { clamp, mix, placeLight, seen, type PlaceLight } from "./light";
import { partOf, type Ctx } from "./parts";
import { GONE_OUT } from "./things";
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
 *  - the art style: a style with its own hand for places (ArtStyle.place) draws its own parts on its own page and
 *    redraws every other shape in its pen (restyle.tsx); without one the parts are drawn as they are.
 *  - `ownLight`: the place darkens itself at night (true, for stills and sheets); pass false when the stage's
 *    own night layer is on, so the night is not applied twice.
 */
export type PlaceLayerProps = {
  plan: PlacePlan;
  frame: number;
  part?: "back" | "front" | "all";
  /** template id, or "plain" */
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
  /** 0..1: the lamps of the place have gone out (Play.blackout) */
  unlit?: number;
  /** the layers alone, on whatever is behind them */
  only?: boolean;
};

const W = 1080, H = 1920;
const INK = "#1d1b2e";
const LINE: Record<LayerName, number> = { sky: 0, far: 0, mid: 3.2, ground: 3, near: 4, framers: 4.5 };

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

export const PlaceLayer: React.FC<PlaceLayerProps> = ({ plan: plan0, weather, frame, part = "all", style, pan, hour, weatherK, setT, worldT, ownLight = true, uid = "pl", unlit = 0, only }) => {
  const plan = plan0 && weather && /^(rain|storm|fog|snow|overcast)$/.test(weather) && artStyle(style ?? "").place ? { ...plan0, mods: { ...plan0.mods, weather: weather as PlacePlan["mods"]["weather"] } } : plan0;
  if (!plan || !Array.isArray(plan.layers)) return null;
  const art = artStyle(style ?? "plain");
  const id = `${uid}p`;
  // (a style with its own hand keeps its drawings while the light stands still: in small steps, so that a slow evening has the same ones whichever frame was drawn first)
  const even = (v: number | undefined, n: number) => (art.place && v !== undefined ? Math.round(v * n) / n : v), L0 = placeLight(plan, even(hour, 20), even(weatherK, 50));
  const Lr = roomLight(plan, L0);
  const flat = !art.place;
  const px = Number.isFinite(pan?.x) ? pan!.x : 0, py = Number.isFinite(pan?.y) ? pan!.y : 0;
  const travel = Number.isFinite(plan.travel) ? plan.travel : 0;

  const ctxFor = (layer: PlanLayer): Ctx => {
    const L = plan.outdoor ? L0 : Lr;
    const c = (hex: string) => seen(L, layer.name, hex, ownLight);
    return { layer: layer.name, c, glow: (hex: string) => (unlit > 0.02 ? mix(hex, c(GONE_OUT), Math.min(1, unlit * 1.4)) : hex), L, pal: plan.pal, mods: plan.mods, frame, ink: INK, lw: LINE[layer.name], uid: id };
  };

  const drawLayer = (layer: PlanLayer): React.ReactNode => (art.place ? byHand(art.place, layer) : drawLayer0(layer));
  /** a style with its own hand for places: its own parts, everything else through its pen; a drawing is kept while nothing in it moves */
  const byHand = (h: PlaceHand, layer: PlanLayer): React.ReactNode => {
    const k = 1 - layer.depth, moving = travel !== 0 && (layer.name === "far" || layer.name === "mid" || layer.name === "near") && plan.outdoor;
    const L = plan.outdoor ? L0 : Lr, slow = layer.name === "sky" ? frame : Math.floor(frame / 5) * 5, key = moving ? "" : `${style}|${id}|${slow}|${L.dark.toFixed(2)}|${L.day.sun.toFixed(2)}|${L.wx.cloud.toFixed(2)}|${L.wx.wet.toFixed(2)}|${unlit.toFixed(1)}`;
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
    const k = 1 - layer.depth;
    const moving = travel !== 0 && (layer.name === "far" || layer.name === "mid" || layer.name === "near") && plan.outdoor;
    const off = moving ? frame * travel * Math.max(0.15, layer.depth) : 0;
    const nodes = layer.items.map((u, i) => {
      const def = partOf(u.part);
      if (!moving || !def) return drawUse(u, c, `${layer.name}${i}`);
      if (def.strip) { const P = u.w ?? W, o = ((off % P) + P) % P; return <g key={`${layer.name}${i}`}>{drawUse(u, c, "a", -o)}{drawUse(u, c, "b", P - o)}</g>; }
      const P = W + 700, x = ((((u.x - off) % P) + P) % P) - 350;
      return drawUse({ ...u, x }, c, `${layer.name}${i}`);
    });
    return <g key={layer.name} transform={k ? `translate(${(px * k).toFixed(1)} ${(py * k).toFixed(1)})` : undefined}>{nodes}</g>;
  };

  const back = plan.layers.filter((l) => l.name !== "framers");
  const front = plan.layers.filter((l) => l.name === "framers");
  const wrapT = (t: string | undefined, n: React.ReactNode) => (t ? <g transform={t}>{n}</g> : n);
  const filt = plan.filter === "memory" ? `url(#${id}mem)` : plan.filter === "dream" ? `url(#${id}drm)` : undefined;
  const fog = flat ? clamp(L0.wx.fog) : 0;

  const backNode = (
    <g filter={filt}>
      {only ? null : art.place?.page(plan, L0, { uid: id, frame, outdoor: plan.outdoor })}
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
      <defs>{filterDefs(id)}{art.defs?.(id)}</defs>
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
