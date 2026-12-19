import React from "react";
import type { Curve, ShotEvent } from "../stage/types";
import { dressingRefused } from "./calendar";
import { chartSocket, type Pt } from "./charts";
import { CARRY_FRAMES, carryBox, endState, handoffAt, slotBox, type CarryOut, type CarryState } from "./handoff";
import { Icon } from "./icons";
import { clamp, easeOut, overlayLook, r1, type OverlayLook } from "./look";
import { hudValue, type Anchor, type ChartSpec, type FlowSpec, type OverlaySpec } from "./spec";
import { STAMP_ID, StampView } from "./stamp";
import { CalloutView, ChartView, CounterView, DressingView, HudView, IconView, LowerThirdView, MapView, Txt, riderAt } from "./views";

/**
 * The overlay layer (A11, MASTER §1.7.5): draws a shot's overlay specs at shot time `t`.
 *
 *  - `OverlayLayer` is an <svg> over the whole picture (frame px, 1080 × 1920) with the items on the overlay layer:
 *    maps, charts, counters, HUDs, labels and callouts pointing at actors, lower thirds, calendar dressings.
 *  - `StageOverlayGroup` is a <g> for INSIDE the stage's camera group (stage px), with the items on the stage layer:
 *    arrows painted on the ground, a chart on the back wall the cast can use; it moves with the camera and sits in
 *    the set's depth order (the stage mounts it after the back pieces, before the actors).
 *
 * Actors and pieces are found through `anchors` (id → point, from the stage's layout for this frame); names like
 * "floor_left" or "wall_back" fall back to fixed points of the stage. A `handoff` event (stage/types.ts ShotEvent)
 * flies an overlay icon into the world; `handoffNow` tells the stage how far its world target has faded in.
 * Items that continue from the shot before (`carried`) glide from where they were instead of popping in.
 *
 * Back-compatible: a shot with no overlay specs draws nothing. Nothing here throws on junk.
 */
export type OverlayProps = {
  specs: readonly OverlaySpec[];
  /** shot time 0..1 and the shot's length in seconds */
  t: number; sec: number;
  style?: string; lang?: "bn" | "en";
  /** actor and piece points for this frame (frame px for the overlay layer, stage px for the stage group) */
  anchors?: Record<string, Pt>;
  /** the shot's curves: `ui.<id>` curves drive HUDs */
  curves?: readonly Curve[];
  /** the shot's events: handoffs are played here */
  events?: readonly ShotEvent[];
  /** end states of the shot before, and which ids arrive carried (handoff.ts planCarry) */
  carry?: CarryOut; carried?: ReadonlySet<string>;
  /** the shot's tone: solemn dressings refuse a comic shot */
  tone?: { register?: string; intensity?: number };
  uid?: string;
  fps?: number;
};

/** fixed points of the stage for anchor names nobody supplied (stage px; equal to frame px at the wide shot) */
const NAMED: Record<string, Pt> = {
  floor: { x: 540, y: 1460 }, floor_center: { x: 540, y: 1460 }, floor_centre: { x: 540, y: 1460 }, floor_left: { x: 250, y: 1490 }, floor_right: { x: 830, y: 1490 },
  floor_front: { x: 540, y: 1720 }, floor_back: { x: 540, y: 1300 }, wall: { x: 540, y: 690 }, wall_back: { x: 540, y: 690 }, wall_left: { x: 260, y: 800 }, wall_right: { x: 820, y: 800 },
  sky: { x: 540, y: 380 }, top: { x: 540, y: 320 }, left: { x: 220, y: 900 }, right: { x: 860, y: 900 }, center: { x: 540, y: 960 }, centre: { x: 540, y: 960 },
};
/** a point for an anchor: a point as given, an actor or piece from `anchors` (".head" lifts to the head), a named stage point, else the centre */
export function resolveAnchor(a: Anchor | undefined, anchors: Record<string, Pt> = {}): Pt {
  if (a && typeof a === "object" && Number.isFinite(a.x) && Number.isFinite(a.y)) return a;
  const name = typeof a === "string" ? a : "";
  const [id, part] = name.split(".");
  const hit = anchors[name] ?? anchors[id];
  if (hit) return part === "head" && !anchors[name] ? { x: hit.x, y: hit.y - 300 } : hit;
  return NAMED[name] ?? NAMED[id] ?? NAMED.center;
}

/** the frame box an item is drawn in (its slot, or its kind's natural place; a stage chart sits on the back wall) */
export function specBox(s: OverlaySpec, anchors?: Record<string, Pt>): { x: number; y: number; w: number; h: number } {
  if (s.layer === "stage" && !s.slot && (s.kind === "chart" || s.kind === "map" || s.kind === "counter")) {
    const c = resolveAnchor((s as { anchor?: string }).anchor ?? "wall_back", anchors);
    return { x: c.x - 380, y: c.y - 330, w: 760, h: 620 };
  }
  if (s.kind === "hud" && !s.slot) {
    const sizes: Record<string, [number, number]> = { speed: [420, 280], timer: [330, 96], score: [380, 100], battery: [260, 90], health: [520, 80], progress: [520, 70] };
    const [w, h] = sizes[s.hud] ?? [480, 80];
    return { x: s.hud === "timer" || s.hud === "score" ? 1080 - 50 - w : 50, y: s.hud === "speed" ? 1380 : 190, w, h };
  }
  return slotBox(s.slot, s.kind);
}

/** where a chart or other stage item's socket is ("price.line@0.6"); null when the id is not on this shot */
export function overlaySocket(specs: readonly OverlaySpec[], ref: string, anchors?: Record<string, Pt>): Pt | null {
  const [id, ...rest] = String(ref ?? "").split(".");
  const s = specs.find((x) => x.id === id);
  if (!s) return null;
  const box = specBox(s, anchors);
  if (s.kind === "chart") return chartSocket(s, chartInner(s, box), rest.join(".") || "top");
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
}
/** the plotting area inside a chart card (views.tsx ChartView uses the same) */
export const chartInner = (s: ChartSpec, box: { x: number; y: number; w: number; h: number }) => { const titleH = s.title ? 96 : 30; return { x: box.x + 110, y: box.y + titleH + 40, w: box.w - 160, h: box.h - titleH - 70 - 120 }; };

/** what each item shows at the end of this shot, for the next shot's carry */
export function endStates(specs: readonly OverlaySpec[], anchors?: Record<string, Pt>): CarryOut {
  const out: CarryOut = {};
  for (const s of specs) out[s.id] = endState(s, specBox(s, anchors));
  return out;
}

/** a handoff's state for the stage: how far the world target has faded in (0 before, 1 after) */
export function handoffNow(ev: Extract<ShotEvent, { kind: "handoff" }>, specs: readonly OverlaySpec[], t: number, sec: number, anchors?: Record<string, Pt>, fps = 30) {
  const from = handoffFrom(ev.from, specs, t, anchors) ?? resolveAnchor(ev.from, anchors);
  const to = resolveAnchor(ev.to.over ?? ev.to.id ?? "center", anchors);
  return handoffAt(ev, from, to, t, sec, fps);
}
function handoffFrom(id: string, specs: readonly OverlaySpec[], t: number, anchors?: Record<string, Pt>): Pt | null {
  for (const s of specs) {
    if (s.id === id) { if (s.kind === "icon") return resolveAnchor(s.at ?? "top", anchors); const b = specBox(s, anchors); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }
    if (s.kind === "map") { const i = s.riders.findIndex((r) => r.id === id); if (i >= 0) return riderAt(s, i, t, specBox(s, anchors)); }
  }
  return null;
}

// ───────────── the stage layer: drawn in the world ─────────────

/** an arrow painted on the ground: foreshortened (wider nearer the camera), drawn on, then chevrons marching along */
export const GroundArrow: React.FC<{ spec: FlowSpec; t: number; sec: number; look: OverlayLook; from: Pt; to: Pt }> = ({ spec, t, sec, look, from, to }) => {
  const fi = Math.max(0, (t - spec.t0) * sec * 30);
  if (t < spec.t0 || t > spec.t1) return null;
  const u = easeOut(clamp(fi / 18));
  const end = { x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u };
  const half = (y: number) => 22 + Math.max(0, y - 1240) * 0.09;
  const dx = end.x - from.x, dy = end.y - from.y, d = Math.hypot(dx, dy) || 1;
  // perpendicular on the ground: flattened, because the floor is seen at a slant
  const nx = -dy / d, ny = (dx / d) * 0.38;
  const hb = half(from.y), he = half(end.y);
  const shaft = { x: end.x - (dx / d) * he * 2.4, y: end.y - (dy / d) * he * 2.4 };
  const pts = [
    { x: from.x + nx * hb, y: from.y + ny * hb }, { x: shaft.x + nx * he, y: shaft.y + ny * he }, { x: shaft.x + nx * he * 2.2, y: shaft.y + ny * he * 2.2 }, end,
    { x: shaft.x - nx * he * 2.2, y: shaft.y - ny * he * 2.2 }, { x: shaft.x - nx * he, y: shaft.y - ny * he }, { x: from.x - nx * hb, y: from.y - ny * hb },
  ];
  const fade = Math.min(1, (spec.t1 - t) * sec * 5);
  const march = ((t * sec * 1.5) % 1);
  return (
    <g opacity={0.9 * fade}>
      <path d={`M${pts.map((p) => `${r1(p.x)} ${r1(p.y)}`).join(" L")} Z`} fill={look.accent} stroke={look.ink} strokeWidth={look.line * 0.8} strokeLinejoin="round" opacity={0.85} />
      {u >= 1 ? Array.from({ length: 3 }, (_, i) => { const k = (i + march) / 3.4; const c = { x: from.x + dx * k, y: from.y + dy * k }; const w = half(c.y) * 0.7; return <path key={i} d={`M${r1(c.x + nx * w - (dx / d) * w)} ${r1(c.y + ny * w - (dy / d) * w * 0.4)} L${r1(c.x)} ${r1(c.y)} L${r1(c.x - nx * w - (dx / d) * w)} ${r1(c.y - ny * w - (dy / d) * w * 0.4)}`} fill="none" stroke={look.card} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />; }) : null}
      {spec.text ? <g transform={`translate(${r1((from.x + to.x) / 2)} ${r1((from.y + to.y) / 2 + 70)}) scale(1 0.55)`}><Txt x={0} y={0} size={56} look={look} fill={look.ink} halo={look.card} weight={800}>{spec.text}</Txt></g> : null}
    </g>
  );
};

/** One item, wherever it is drawn. */
function Item({ s, p, look, box, uid, hideRiders }: { s: OverlaySpec; p: OverlayProps; look: OverlayLook; box: { x: number; y: number; w: number; h: number }; uid: string; hideRiders: string[] }): React.ReactElement | null {
  const carriedIn = p.carried?.has(s.id) ? p.carry?.[s.id] : undefined;
  const frame = Math.max(0, p.t * p.sec * (p.fps ?? 30));
  // a carried item glides from its old box and skips its entrance (the views read `carry`)
  const sp = s;
  const b = carriedIn ? carryBox(carriedIn.box, box, frame) : box;
  const common = { t: p.t, sec: p.sec, box: b, look, uid: `${uid}-${s.id}`, carry: carriedIn as CarryState | undefined };
  switch (sp.kind) {
    case "map": return <MapView spec={sp} {...common} hide={hideRiders} />;
    case "chart": return <ChartView spec={sp} {...common} />;
    case "counter": return <CounterView spec={sp} {...common} />;
    case "hud": {
      const v = hudValue(sp, p.t, p.curves, p.sec);
      const prev = hudValue(sp, Math.max(0, p.t - 3 / Math.max(1, p.sec * 30)), p.curves, p.sec);
      return <HudView spec={sp} {...common} value={v} prev={prev} />;
    }
    case "label": case "callout": case "arrow":
      return <CalloutView spec={sp} {...common} target={resolveAnchor(sp.target ?? "center", p.anchors)} from={sp.from ? resolveAnchor(sp.from, p.anchors) : undefined} />;
    case "lower_third": case "caption": return sp.kind === "caption" && STAMP_ID.test(sp.id) ? <StampView spec={sp} t={p.t} sec={p.sec} look={look} /> : <LowerThirdView spec={sp} {...common} />;
    case "dressing": return dressingRefused(sp.dressing, p.tone) ? null : <DressingView spec={sp} {...common} />;
    case "icon": return <IconView spec={sp} {...common} at={sp.at ? resolveAnchor(sp.at, p.anchors) : { x: b.x + b.w / 2, y: b.y + b.h / 2 }} />;
    case "flow": return <GroundArrow spec={sp} t={p.t} sec={p.sec} look={look} from={resolveAnchor(sp.from, p.anchors)} to={resolveAnchor(sp.to, p.anchors)} />;
    default: return null;
  }
}

/** handoffs flying out of this layer's items: the icon on its arc, a burst ring, and a text or weather target drawn here */
function Handoffs({ p, look, specs }: { p: OverlayProps; look: OverlayLook; specs: readonly OverlaySpec[] }) {
  const evs = (p.events ?? []).filter((e): e is Extract<ShotEvent, { kind: "handoff" }> => !!e && e.kind === "handoff" && specs.some((s) => s.id === e.from || (s.kind === "map" && s.riders.some((r) => r.id === e.from))));
  return <>{evs.map((e, i) => {
    const now = handoffNow(e, specs, p.t, p.sec, p.anchors, p.fps);
    if (now.phase === "before") return null;
    const icon = specs.find((s) => s.id === e.from)?.kind === "icon" ? (specs.find((s) => s.id === e.from) as { icon: string }).icon : specs.flatMap((s) => (s.kind === "map" ? s.riders : [])).find((r) => r.id === e.from)?.icon ?? "star";
    const to = resolveAnchor(e.to.over ?? e.to.id ?? "center", p.anchors);
    return (
      <g key={`ho${i}`}>
        {now.iconAlpha > 0 ? <g opacity={now.iconAlpha} transform={`translate(${r1(now.x)} ${r1(now.y)}) rotate(${r1(now.rot)}) scale(${(1.3 * now.scale).toFixed(3)})`}><Icon name={icon} fill={look.accent2} ink={look.ink} line={look.line} accent={look.card} /></g> : null}
        {now.burst > 0 ? <circle cx={r1(to.x)} cy={r1(to.y)} r={r1(40 + 110 * now.burst)} fill="none" stroke={look.accent} strokeWidth={8 * (1 - now.burst) + 2} opacity={1 - now.burst * 0.6} /> : null}
        {e.to.kind === "text" && now.targetAlpha > 0 ? <Txt x={to.x} y={to.y} size={64} look={look} fill={look.ink} halo={look.card} weight={800} opacity={now.targetAlpha} title>{e.to.preset ?? e.to.id ?? ""}</Txt> : null}
        {e.to.kind === "weather" && now.targetAlpha > 0 ? (
          // a local shower over the target: the cloud stays, rain falls under it (the stage's own weather may take over)
          <g opacity={now.targetAlpha}>
            <g transform={`translate(${r1(to.x)} ${r1(to.y - 320)}) scale(2.2)`}><Icon name="rain_cloud" fill={look.accent2} ink={look.ink} line={look.line * 0.6} accent={look.card} /></g>
            {Array.from({ length: 18 }, (_, k) => { const x = to.x - 90 + ((k * 37) % 180), y = to.y - 260 + ((k * 53 + p.t * p.sec * 900) % 300); return <path key={k} d={`M${r1(x)} ${r1(y)} l-6 26`} stroke={look.accent2} strokeWidth={4} strokeLinecap="round" opacity={0.7} />; })}
          </g>
        ) : null}
      </g>
    );
  })}</>;
}

function hidden(p: OverlayProps): string[] {
  // a rider that has been handed off leaves the map
  return (p.events ?? []).filter((e) => e && e.kind === "handoff" && p.t >= e.t).map((e) => (e as { from: string }).from);
}

/** the overlay-layer items as a <g> in frame px (for a parent <svg>) */
export const OverlayGroup: React.FC<OverlayProps & { layer?: "overlay" | "stage" }> = (p) => {
  const look = overlayLook(p.style, p.lang);
  const layer = p.layer ?? "overlay";
  const uid = p.uid ?? "ov";
  const specs = (p.specs ?? []).filter((s) => s && s.layer === layer);
  if (!specs.length) return null;
  const hide = hidden(p);
  // dressings go under everything else; icons that were handed off leave once their flight starts
  const order = [...specs].sort((a, b) => (a.kind === "dressing" ? -1 : 0) - (b.kind === "dressing" ? -1 : 0));
  return (
    <g>
      {order.map((s) => (s.kind === "icon" && hide.includes(s.id) ? null : <Item key={s.id} s={s} p={p} look={look} box={specBox(s, p.anchors)} uid={uid} hideRiders={hide} />))}
      <Handoffs p={p} look={look} specs={specs} />
    </g>
  );
};

/** the stage-layer items as a <g> in stage px, for inside the stage's camera group */
export const StageOverlayGroup: React.FC<OverlayProps> = (p) => <OverlayGroup {...p} layer="stage" uid={p.uid ?? "sov"} />;

/** the overlay layer as its own <svg> over the whole picture */
export const OverlayLayer: React.FC<OverlayProps> = (p) => {
  if (!p.specs?.some((s) => s && s.layer === "overlay")) return null;
  return (
    <svg viewBox="0 0 1080 1920" width="100%" height="100%" style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}>
      <OverlayGroup {...p} layer="overlay" />
    </svg>
  );
};

export { CARRY_FRAMES };
