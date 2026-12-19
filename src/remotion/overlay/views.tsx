import React from "react";
import { CALENDAR } from "./calendar";
import { along, arcPath, barGeom, candleGeom, lineGeom, partial, pieGeom, pushedSeries, type Pt } from "./charts";
import { BD_ISLANDS, BD_OUTLINE, BD_PLACES, BD_RIVERS, BD_VIEW_PTS, WORLD_LAND, findPlace, fitView, lerpView, project, type Box, type GeoView, type LonLat, type Place } from "./geo";
import { carryU, type CarryState } from "./handoff";
import { Icon } from "./icons";
import { backOut, clamp, digits, easeInOut, easeOut, fmtNum, r1, span, type OverlayLook } from "./look";
import type { CalloutSpec, ChartSpec, CounterSpec, DressingSpec, HudSpec, IconSpec, LowerThirdSpec, MapSpec } from "./spec";

/**
 * The overlay views (A11): one component per kind, each a plain SVG group in frame px (1080 × 1920) that takes
 * everything as props (no hooks, no frame clock), so the layer, the stage and a contact sheet all draw them the
 * same. `t` is the shot's own time (0..1), `sec` its length, `box` where the item sits.
 */
export type ViewProps<S> = { spec: S; t: number; sec: number; box: Box; look: OverlayLook; uid: string; carry?: CarryState };
/** the box the map's geography is fitted in: below the title when there is one */
const geoBox = (spec: MapSpec, box: Box): Box => (spec.title ? { x: box.x, y: box.y + 110, w: box.w, h: Math.max(80, box.h - 110) } : box);

const FPS = 30;
const P = (p: Pt) => `${r1(p.x)} ${r1(p.y)}`;
const pathOf = (pts: readonly Pt[], close = false) => (pts.length ? `M${pts.map(P).join(" L")}${close ? " Z" : ""}` : "");
/** frames since the item came on screen */
const framesIn = (spec: { t0: number }, t: number, sec: number) => Math.max(0, (t - spec.t0) * sec * FPS);

export const Txt: React.FC<{ x: number; y: number; size: number; look: OverlayLook; fill?: string; anchor?: "start" | "middle" | "end"; weight?: number; opacity?: number; halo?: string; title?: boolean; children: React.ReactNode }> = ({ x, y, size, look, fill, anchor = "middle", weight = 700, opacity = 1, halo, title, children }) => (
  <text x={r1(x)} y={r1(y)} textAnchor={anchor} fontSize={size} fontWeight={weight} fill={fill ?? look.cardInk} opacity={opacity}
    stroke={halo} strokeWidth={halo ? size * 0.16 : undefined} strokeLinejoin="round" paintOrder="stroke" style={{ fontFamily: title ? look.title : look.font }}>{children}</text>
);
/** a card behind an overlay; Notebook Doodle draws it as a ruled-paper scrap with a ballpoint edge */
export const Card: React.FC<{ box: Box; look: OverlayLook; r?: number; opacity?: number; fill?: string }> = ({ box, look, r = 28, opacity = 0.96, fill }) => (
  <g opacity={opacity}>
    {look.doodle ? null : <rect x={box.x + 6} y={box.y + 10} width={box.w} height={box.h} rx={r} fill="#000" opacity={0.18} />}
    <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={r} fill={fill ?? look.card} stroke={look.ink} strokeWidth={look.doodle ? look.line * 0.8 : look.line * 0.6} strokeDasharray={look.doodle ? "1 0" : undefined} />
  </g>
);
/** an entrance: scale from 0.6 with a little overshoot, fading in over 8 frames; and out over the last 6 */
function enter(spec: { t0: number; t1: number }, t: number, sec: number, carried = false): { s: number; a: number } {
  const fi = framesIn(spec, t, sec), fo = Math.max(0, (spec.t1 - t) * sec * FPS);
  if (t > spec.t1 + 1e-6) return { s: 0, a: 0 };
  // an item carried over a cut is already on screen: no entrance
  if (carried) return { s: 1, a: spec.t1 >= 0.999 ? 1 : clamp(fo / 6) };
  if (t < spec.t0) return { s: 0, a: 0 };
  const s = 0.6 + 0.4 * backOut(fi / 12);
  const a = Math.min(clamp(fi / 8), spec.t1 >= 0.999 ? 1 : clamp(fo / 6));
  return { s, a };
}
const pop = (box: Box, s: number) => `translate(${r1(box.x + box.w / 2)} ${r1(box.y + box.h / 2)}) scale(${s.toFixed(3)}) translate(${r1(-box.x - box.w / 2)} ${r1(-box.y - box.h / 2)})`;

// ═════════════════════════════ maps ═════════════════════════════

/** the bay south of Bangladesh, coarse, so the coast reads as a coast */
const BAY: LonLat[] = [[80, 12], [80, 16], [82.5, 17.5], [85, 19.5], [86.9, 21.4], [87.9, 21.8], [88.9, 21.7], [89.4, 21.9], [89.85, 22.0], [90.27, 21.8], [90.6, 22.2], [91.3, 22.4], [91.9, 22.0], [92.1, 21.2], [92.4, 20.6], [93, 19.4], [94.3, 18.2], [94.6, 16], [97.5, 16.5], [98, 12]];

/** the route's points on the map: a plane flies a bowed arc, everything else goes stop to stop with a gentle bend */
export function routePoints(stops: readonly Place[], mode: string, v: GeoView, box: Box): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = project(stops[i].at, v, box), b = project(stops[i + 1].at, v, box);
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    const bow = mode === "plane" ? 0.22 : 0.06;
    // the bend always bows upward-ish (towards the top of the frame), like a flight path on a news map
    const nx = -dy / d, ny = dx / d, sgn = ny > 0 ? -1 : 1;
    const c = { x: (a.x + b.x) / 2 + nx * d * bow * sgn, y: (a.y + b.y) / 2 + ny * d * bow * sgn };
    for (let k = i === 0 ? 0 : 1; k <= 24; k++) { const u = k / 24; pts.push({ x: (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * c.x + u * u * b.x, y: (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * c.y + u * u * b.y }); }
  }
  return pts;
}

/** a map's stops (known places only) and the views it moves between */
export function mapPlan(spec: MapSpec, box0: Box): { stops: Place[]; pins: { place: Place; label?: string }[]; from: GeoView; to: GeoView } {
  const box = geoBox(spec, box0);
  const r = spec.route;
  const stops = r ? [r.from, ...r.via, r.to].map((n) => findPlace(n, spec.region)).filter((p): p is Place => !!p) : [];
  const pins: { place: Place; label?: string }[] = [];
  for (const p of spec.pins) { const place = findPlace(p.place, spec.region); if (place) pins.push({ place, ...(p.label ? { label: p.label } : {}) }); }
  const pts = [...stops, ...pins.map((p) => p.place)].map((p) => p.at);
  const whole = spec.region === "bd" ? fitView(BD_VIEW_PTS, box, 0.06) : fitView(pts.length ? [...pts, [-30, 55], [150, -30]] : [[-120, 60], [150, -40]], box, 0.04, 40);
  const tight = pts.length ? fitView(pts, box, spec.region === "bd" ? 0.2 : 0.16, spec.region === "bd" ? 1.6 : 14) : whole;
  const to = spec.zoom === "country" ? whole : tight;
  const from = spec.zoom === "push" ? whole : to;
  return { stops, pins, from, to };
}

/** where a map is at shot time t: its view, its route in frame px and how far along it the traveller is */
export function mapNow(spec: MapSpec, t: number, box: Box, carry?: CarryState): { v: GeoView; pts: Pt[]; routeU: number; stops: Place[]; pins: { place: Place; label?: string }[] } {
  const { stops, pins, from, to } = mapPlan(spec, box);
  const life = spec.t1 - spec.t0;
  // the push-in takes the first third; the route draws through the middle; a carried map has already arrived
  const carried = carry?.progress !== undefined;
  const zoomU = carried ? 1 : easeInOut(span(t, spec.t0 + life * 0.05, spec.t0 + life * 0.35));
  const v = lerpView(from, to, zoomU);
  const routeU = carried ? clamp(carry!.progress!) : easeInOut(span(t, spec.t0 + life * (spec.zoom === "push" ? 0.3 : 0.12), spec.t0 + life * 0.85));
  const pts = stops.length >= 2 ? routePoints(stops, spec.route?.mode ?? "none", v, geoBox(spec, box)) : [];
  return { v, pts, routeU, stops, pins };
}
/** a map rider's point (an icon riding the route, a little above it) */
export function riderAt(spec: MapSpec, i: number, t: number, box: Box, carry?: CarryState): Pt | null {
  const m = mapNow(spec, t, box, carry);
  if (!m.pts.length) return null;
  const p = along(m.pts, clamp(m.routeU * 0.9 + 0.05));
  return { x: p.x, y: p.y - 90 - i * 70 };
}

export const MapView: React.FC<ViewProps<MapSpec> & { hide?: string[] }> = ({ spec, t, sec, box, look, uid, carry, hide = [] }) => {
  const { s, a } = enter(spec, t, sec, !!carry);
  if (a <= 0) return null;
  const { v, pts, routeU, stops, pins } = mapNow(spec, t, box, carry);
  const life = spec.t1 - spec.t0;
  const mode = spec.route?.mode ?? "none";
  const drawn = partial(pts, routeU);
  const tip = pts.length ? along(pts, routeU) : null;
  const gb = geoBox(spec, box);
  const land = spec.region === "bd" ? [BD_OUTLINE, ...BD_ISLANDS] : WORLD_LAND;
  const clip = `${uid}-mapclip`;
  const L = look.line;
  const name = (p: Place) => (look.lang === "bn" ? p.bn : p.en);
  // a pin pops when the route reaches its stop (the origin at once)
  const stopShare = (i: number) => (stops.length <= 1 ? 0 : i / (stops.length - 1));
  return (
    <g opacity={a} transform={pop(box, 0.92 + 0.08 * s)}>
      <defs><clipPath id={clip}><rect x={box.x} y={box.y} width={box.w} height={box.h} rx={34} /></clipPath></defs>
      {look.doodle ? null : <rect x={box.x + 8} y={box.y + 12} width={box.w} height={box.h} rx={34} fill="#000" opacity={0.2} />}
      <g clipPath={`url(#${clip})`}>
        <rect x={box.x} y={box.y} width={box.w} height={box.h} fill={spec.region === "bd" ? look.paper : look.water} />
        {spec.region === "bd" ? <path d={pathOf(BAY.map((p) => project(p, v, gb)), true)} fill={look.water} /> : null}
        {/* faint graticule: reads as "a map" without borrowing anyone's map style */}
        {Array.from({ length: 9 }, (_, i) => { const lon = Math.round(v.lon - v.span) + Math.round((v.span * 2 * i) / 8); const p = project([lon, v.lat], v, gb); return <path key={`g${i}`} d={`M${r1(p.x)} ${box.y} V${box.y + box.h}`} stroke={look.ink} strokeOpacity={0.06} strokeWidth={2} />; })}
        {land.map((poly, i) => <path key={i} d={pathOf(poly.map((p) => project(p, v, gb)), true)} fill={look.land} stroke={look.ink} strokeWidth={spec.region === "bd" && i === 0 ? L * 1.1 : L * 0.6} strokeLinejoin="round" />)}
        {spec.region === "bd" ? BD_RIVERS.map((rv) => <path key={rv.id} d={pathOf(rv.pts.map((p) => project(p, v, gb)))} fill="none" stroke={look.doodle ? look.ink : "#5aa9d6"} strokeOpacity={look.doodle ? 0.5 : 0.9} strokeWidth={L * 1.4} strokeLinecap="round" strokeLinejoin="round" />) : null}
        {spec.region === "bd" ? BD_PLACES.filter((p) => p.seat).map((p) => { const q = project(p.at, v, gb); return <circle key={p.id} cx={r1(q.x)} cy={r1(q.y)} r={6} fill={look.muted} />; }) : null}
        {/* the route: the whole way faint and dashed, the travelled part solid */}
        {pts.length ? <path d={pathOf(pts)} fill="none" stroke={look.ink} strokeOpacity={0.35} strokeWidth={L} strokeDasharray="14 14" strokeLinecap="round" /> : null}
        {drawn.length > 1 ? <path d={pathOf(drawn)} fill="none" stroke={look.accent} strokeWidth={L * 2.2} strokeLinecap="round" strokeLinejoin="round" /> : null}
        {pins.map((p, i) => { const q = project(p.place.at, v, gb), u = backOut(span(t, spec.t0 + life * 0.1 + i * 0.04, spec.t0 + life * 0.22 + i * 0.04)); return u > 0 ? <g key={`pin${i}`} transform={`translate(${r1(q.x)} ${r1(q.y)}) scale(${(0.7 * u).toFixed(3)})`}><Icon name="pin" fill={look.accent2} ink={look.ink} line={L} accent={look.card} /></g> : null; })}
        {stops.map((p, i) => {
          const q = project(p.at, v, gb);
          const reached = routeU >= stopShare(i) - 1e-3;
          if (!reached && i > 0) return null;
          const u = i === 0 ? backOut(span(t, spec.t0, spec.t0 + 0.08)) : backOut(clamp((routeU - stopShare(i)) * 6 + 1));
          const right = q.x < box.x + box.w * 0.62;
          return (
            <g key={`stop${i}`}>
              <g transform={`translate(${r1(q.x)} ${r1(q.y)}) scale(${(0.9 * u).toFixed(3)})`}><Icon name="pin" fill={i === stops.length - 1 ? look.accent : look.accent2} ink={look.ink} line={L} accent={look.card} /></g>
              <Txt x={q.x + (right ? 34 : -34)} y={q.y + (i % 2 ? 52 : -30)} size={46} look={look} anchor={right ? "start" : "end"} fill={look.ink} halo={look.card} opacity={clamp(u)}>{name(p)}</Txt>
            </g>
          );
        })}
        {spec.riders.map((rd, i) => { if (!pts.length || hide.includes(rd.id)) return null; const p = along(pts, clamp(routeU * 0.9 + 0.05)); return <g key={rd.id} transform={`translate(${r1(p.x)} ${r1(p.y - 90 - i * 70)})`}><Icon name={rd.icon} fill={look.accent2} ink={look.ink} line={L} accent={look.card} /></g>; })}
        {tip && mode !== "none" && routeU > 0.001 ? (() => {
          // planes and boats turn with the route; land vehicles stay upright and only face left or right
          const rotates = mode === "plane";
          const left = Math.abs(tip.angle) > 90;
          const tr = rotates ? `rotate(${r1(tip.angle)})` : left ? "scale(-1 1)" : "";
          const icon = mode === "launch" ? "launch" : mode;
          return <g transform={`translate(${r1(tip.x)} ${r1(tip.y)}) ${tr} scale(1.1)`}><Icon name={icon} fill={look.accent} ink={look.ink} line={L} accent={look.card} /></g>;
        })() : null}
      </g>
      <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={34} fill="none" stroke={look.ink} strokeWidth={L} />
      {spec.title ? <g><rect x={box.x + 30} y={box.y + 28} width={Math.min(box.w - 60, 60 + [...spec.title].length * 26)} height={78} rx={20} fill={look.ink} /><Txt x={box.x + 60} y={box.y + 82} size={44} look={look} anchor="start" fill={look.card} title>{spec.title}</Txt></g> : null}
    </g>
  );
};

// ═════════════════════════════ charts ═════════════════════════════

export const ChartView: React.FC<ViewProps<ChartSpec>> = ({ spec, t, sec, box, look, uid, carry }) => {
  const { s, a } = enter(spec, t, sec, !!carry);
  if (a <= 0) return null;
  const life = spec.t1 - spec.t0;
  const grow = easeOut(span(t, spec.t0 + life * 0.06, spec.t0 + life * 0.55));
  const pushU = easeInOut(span(t, spec.t0 + life * 0.65, spec.t0 + life * 0.9));
  const series = pushedSeries(spec, pushU);
  const titleH = spec.title ? 96 : 30;
  const foot = 70;
  const inner: Box = { x: box.x + 110, y: box.y + titleH + 40, w: box.w - 160, h: box.h - titleH - foot - 120 };
  const L = look.line;
  const fmt = (v: number) => `${spec.prefix ?? ""}${fmtNum(v, look.lang, spec.decimals)}${spec.unit ? ` ${spec.unit}` : ""}`;
  const hi = (i: number) => (spec.highlight === undefined || spec.highlight === i + 1 ? look.accent : look.muted);
  let body: React.ReactNode = null;
  if (spec.chart === "bar") {
    const g = barGeom(series, inner, grow);
    body = (
      <g>
        <path d={`M${inner.x - 10} ${r1(g.zeroY)} H${inner.x + inner.w + 10}`} stroke={look.ink} strokeWidth={L} />
        {g.bars.map((b) => <g key={b.i}>
          <rect x={r1(b.x)} y={r1(b.y)} width={r1(b.w)} height={r1(Math.max(1, b.h))} rx={10} fill={look.doodle ? "none" : hi(b.i)} stroke={look.ink} strokeWidth={L * 0.7} />
          {look.doodle && b.h > 8 ? <path d={Array.from({ length: Math.floor(b.h / 22) }, (_, k) => `M${r1(b.x + 4)} ${r1(b.y + b.h - k * 22 - 6)} L${r1(b.x + b.w - 4)} ${r1(b.y + b.h - k * 22 - 18)}`).join(" ")} stroke={hi(b.i)} strokeWidth={4} /> : null}
          <Txt x={b.x + b.w / 2} y={b.y - 16} size={38} look={look} opacity={grow}>{fmt(b.value)}</Txt>
          <Txt x={b.x + b.w / 2} y={g.zeroY + 50} size={34} look={look} weight={600}>{b.label}</Txt>
        </g>)}
      </g>
    );
  } else if (spec.chart === "line") {
    const g = lineGeom(series, inner);
    const drawn = partial(g.pts, grow);
    const tip = drawn[drawn.length - 1];
    const lastV = series.length ? series[series.length - 1].value : 0;
    body = (
      <g>
        {g.range.ticks.map((v) => { const y = inner.y + inner.h - ((v - g.range.lo) / (g.range.hi - g.range.lo)) * inner.h; return <g key={v}><path d={`M${inner.x} ${r1(y)} H${inner.x + inner.w}`} stroke={look.ink} strokeOpacity={0.12} strokeWidth={2} /><Txt x={inner.x - 16} y={y + 10} size={28} look={look} anchor="end" weight={500} fill={look.muted}>{fmtNum(v, look.lang)}</Txt></g>; })}
        {drawn.length > 1 && !look.doodle ? <path d={`${pathOf(drawn)} L${r1(tip.x)} ${inner.y + inner.h} L${r1(drawn[0].x)} ${inner.y + inner.h} Z`} fill={look.accent} opacity={0.16} /> : null}
        {drawn.length > 1 ? <path d={pathOf(drawn)} fill="none" stroke={look.accent} strokeWidth={L * 2} strokeLinejoin="round" strokeLinecap="round" /> : null}
        {tip ? <circle cx={r1(tip.x)} cy={r1(tip.y)} r={12} fill={look.accent} stroke={look.card} strokeWidth={4} /> : null}
        {tip && grow >= 0.99 ? <Txt x={Math.min(tip.x, inner.x + inner.w - 40)} y={tip.y - 26} size={40} look={look} halo={look.card}>{fmt(lastV)}</Txt> : null}
        {series.map((d, i) => (i === 0 || i === series.length - 1 || series.length <= 6) && d.label ? <Txt key={i} x={g.pts[i].x} y={inner.y + inner.h + 46} size={30} look={look} weight={500}>{d.label}</Txt> : null)}
      </g>
    );
  } else if (spec.chart === "pie") {
    const r = Math.min(inner.w, inner.h) / 2.1, cx = inner.x + inner.w / 2, cy = inner.y + inner.h / 2;
    const slices = pieGeom(series, grow);
    const cols = [look.accent, look.accent2, look.muted, look.down, look.up, look.ink];
    body = (
      <g>
        {slices.map((sl) => <path key={sl.i} d={arcPath(cx, cy, r, sl.a0, sl.a1, look.doodle ? 0 : r * 0.42)} fill={look.doodle ? "none" : spec.highlight && spec.highlight !== sl.i + 1 ? look.muted : cols[sl.i % cols.length]} stroke={look.doodle ? cols[sl.i % cols.length] : look.card} strokeWidth={look.doodle ? L : 6} />)}
        {grow > 0.95 ? slices.map((sl) => sl.share >= 0.06 ? <Txt key={`l${sl.i}`} x={cx + Math.cos(sl.mid) * r * 1.02} y={cy + Math.sin(sl.mid) * r * 1.02 + 12} size={34} look={look} halo={look.card} anchor={Math.cos(sl.mid) >= 0 ? "start" : "end"}>{`${sl.label} ${fmtNum(Math.round(sl.share * 100), look.lang)}%`}</Txt> : null) : null}
      </g>
    );
  } else {
    // candlesticks: up hollow, down filled (shape AND colour, rule 25); a dashed line marks the last close
    const g = candleGeom(spec.candles, inner, grow);
    const last = g.candles[g.candles.length - 1];
    body = (
      <g>
        {g.range.ticks.map((v) => { const y = inner.y + inner.h - ((v - g.range.lo) / (g.range.hi - g.range.lo)) * inner.h; return <g key={v}><path d={`M${inner.x} ${r1(y)} H${inner.x + inner.w}`} stroke={look.ink} strokeOpacity={0.12} strokeWidth={2} /><Txt x={inner.x - 16} y={y + 10} size={28} look={look} anchor="end" weight={500} fill={look.muted}>{fmtNum(v, look.lang, spec.decimals)}</Txt></g>; })}
        {g.candles.map((c) => {
          const col = c.up ? look.up : look.down;
          const top = Math.min(c.yo, c.yc), h = Math.max(4, Math.abs(c.yc - c.yo));
          return <g key={c.i}><path d={`M${r1(c.x)} ${r1(c.yh)} V${r1(c.yl)}`} stroke={col} strokeWidth={L * 0.8} strokeLinecap="round" /><rect x={r1(c.x - c.w / 2)} y={r1(top)} width={r1(c.w)} height={r1(h)} rx={4} fill={c.up ? look.card : col} stroke={col} strokeWidth={L * 0.9} /></g>;
        })}
        {last ? <g><path d={`M${inner.x} ${r1(last.yc)} H${inner.x + inner.w + 20}`} stroke={last.up ? look.up : look.down} strokeWidth={3} strokeDasharray="10 8" /></g> : null}
        {spec.candles.map((c, i) => c.label && (i === 0 || i === spec.candles.length - 1) ? <Txt key={`cl${i}`} x={g.candles[i]?.x ?? inner.x} y={inner.y + inner.h + 46} size={28} look={look} weight={500}>{c.label}</Txt> : null)}
      </g>
    );
  }
  const notAdvice = spec.chart === "candlestick";
  const tag = spec.illustrative ? (look.lang === "bn" ? "চিত্রায়ণ" : "Illustration") : undefined;
  const source = spec.illustrative ? undefined : `${look.lang === "bn" ? "উৎস" : "Source"}: ${spec.source ?? (look.lang === "bn" ? "স্ক্রিপ্ট" : "script")}`;
  return (
    <g opacity={a} transform={pop(box, s)}>
      <defs><clipPath id={`${uid}-cc`}><rect x={box.x} y={box.y} width={box.w} height={box.h} rx={30} /></clipPath></defs>
      <Card box={box} look={look} r={30} />
      <g clipPath={`url(#${uid}-cc)`}>
        {spec.title ? <Txt x={box.x + 50} y={box.y + 84} size={50} look={look} anchor="start" title weight={800}>{spec.title}</Txt> : null}
        {body}
        {source ? <Txt x={box.x + 46} y={box.y + box.h - 30} size={28} look={look} anchor="start" weight={500} fill={look.muted}>{source}</Txt> : null}
        {tag ? <g><rect x={box.x + box.w - 250} y={box.y + box.h - 66} width={210} height={46} rx={23} fill={look.ink} /><Txt x={box.x + box.w - 145} y={box.y + box.h - 33} size={28} look={look} fill={look.card}>{tag}</Txt></g> : null}
        {notAdvice ? <g><rect x={box.x + box.w - 330} y={box.y + 34} width={290} height={52} rx={26} fill={look.ink} /><Txt x={box.x + box.w - 185} y={box.y + 70} size={30} look={look} fill={look.card}>{look.lang === "bn" ? "এটি পরামর্শ নয়" : "Not advice"}</Txt></g> : null}
      </g>
    </g>
  );
};

// ═════════════════════════════ counters and HUDs ═════════════════════════════

export const CounterView: React.FC<ViewProps<CounterSpec>> = ({ spec, t, sec, box, look, carry }) => {
  const { s, a } = enter(spec, t, sec, !!carry);
  if (a <= 0) return null;
  const life = spec.t1 - spec.t0;
  const from = carry?.value ?? spec.from;
  const u = easeOut(span(t, spec.t0 + life * 0.05, spec.t0 + life * 0.6));
  const v = from + (spec.to - from) * u;
  const text = `${spec.prefix ?? ""}${fmtNum(v, look.lang, spec.decimals)}${spec.suffix ? ` ${spec.suffix}` : ""}`;
  const size = Math.min(170, (box.w / Math.max(4, [...text].length + 1)) * 1.9);
  // the landing: a tiny bounce when the count arrives
  const land = u >= 1 ? 1 + 0.06 * Math.exp(-framesIn({ t0: spec.t0 + life * 0.6 }, t, sec) / 4) : 1;
  return (
    <g opacity={a} transform={pop(box, s * land)}>
      <Card box={box} look={look} r={36} />
      <Txt x={box.x + box.w / 2} y={box.y + box.h * (spec.label ? 0.55 : 0.62)} size={size} look={look} fill={look.accent} weight={900} title>{text}</Txt>
      {spec.label ? <Txt x={box.x + box.w / 2} y={box.y + box.h * 0.84} size={44} look={look} weight={600}>{spec.label}</Txt> : null}
    </g>
  );
};

/** seconds as m:ss in the reel's language */
export const clock = (secs: number, lang: "bn" | "en") => { const s = Math.max(0, Math.floor(secs)); return digits(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`, lang); };

export const HudView: React.FC<ViewProps<HudSpec> & { value: number; prev?: number }> = ({ spec, t, sec, box, look, value, prev, carry }) => {
  const { s, a } = enter(spec, t, sec, !!carry);
  if (a <= 0) return null;
  const L = look.line;
  const share = clamp(value / spec.max);
  const bn = look.lang === "bn";
  const cx = box.x + box.w / 2;
  let body: React.ReactNode;
  switch (spec.hud) {
    case "speed": {
      // a speedometer: a half dial, ticks every 10%, a needle that swings with the value
      const r = Math.min(box.w / 2 - 20, box.h - 70), cy = box.y + box.h - 40;
      const ang = (u: number) => Math.PI + Math.PI * u;
      body = (
        <g>
          <path d={arcPath(cx, cy, r, Math.PI, Math.PI * 2, r * 0.8)} fill={look.card} stroke={look.ink} strokeWidth={L * 0.6} />
          <path d={arcPath(cx, cy, r, Math.PI, Math.PI + Math.PI * share, r * 0.8)} fill={share > 0.85 ? look.down : look.accent} />
          {Array.from({ length: 11 }, (_, i) => { const q = ang(i / 10); return <path key={i} d={`M${r1(cx + Math.cos(q) * r * 0.72)} ${r1(cy + Math.sin(q) * r * 0.72)} L${r1(cx + Math.cos(q) * r * 0.62)} ${r1(cy + Math.sin(q) * r * 0.62)}`} stroke={look.ink} strokeWidth={i % 5 === 0 ? 5 : 3} />; })}
          <path d={`M${r1(cx)} ${r1(cy)} L${r1(cx + Math.cos(ang(share)) * r * 0.7)} ${r1(cy + Math.sin(ang(share)) * r * 0.7)}`} stroke={look.ink} strokeWidth={L * 1.4} strokeLinecap="round" />
          <circle cx={r1(cx)} cy={r1(cy)} r={14} fill={look.ink} />
          <Txt x={cx} y={cy - r * 0.28} size={Math.round(r * 0.32)} look={look} fill={look.ink} halo={look.card} weight={900}>{fmtNum(value, look.lang)}</Txt>
          <Txt x={cx} y={box.y + 40} size={30} look={look} fill={look.ink} halo={look.card}>{spec.label ?? (bn ? "কিমি/ঘণ্টা" : "km/h")}</Txt>
        </g>
      );
      break;
    }
    case "timer": {
      const left = spec.countdown ? spec.max - value : value;
      const urgent = spec.countdown && left <= 5;
      body = (
        <g>
          <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={box.h / 2} fill={urgent ? look.down : look.ink} />
          <g transform={`translate(${r1(box.x + box.h / 2)} ${r1(box.y + box.h / 2)}) scale(${(box.h / 120).toFixed(3)})`}><Icon name="alarm" fill={look.accent} ink={look.ink} line={L} accent={look.card} /></g>
          <Txt x={box.x + box.h + (box.w - box.h) / 2} y={box.y + box.h * 0.68} size={box.h * 0.56} look={look} fill={look.card} weight={800}>{clock(left, look.lang)}</Txt>
        </g>
      );
      break;
    }
    case "score": {
      const bump = prev !== undefined && Math.round(prev) !== Math.round(value) ? 1.18 : 1;
      body = (
        <g>
          <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={22} fill={look.ink} />
          <Txt x={box.x + 30} y={box.y + box.h * 0.64} size={box.h * 0.36} look={look} anchor="start" fill={look.card} weight={600}>{spec.label ?? (bn ? "স্কোর" : "Score")}</Txt>
          <g transform={`translate(${r1(box.x + box.w - 30)} ${r1(box.y + box.h * 0.66)}) scale(${bump})`}><Txt x={0} y={0} size={box.h * 0.5} look={look} anchor="end" fill={look.accent} weight={900}>{fmtNum(Math.round(value), look.lang)}</Txt></g>
        </g>
      );
      break;
    }
    case "battery": {
      const w = box.w - 40;
      body = (
        <g>
          <rect x={box.x} y={box.y} width={w} height={box.h} rx={16} fill={look.card} stroke={look.ink} strokeWidth={L} />
          <rect x={box.x + w} y={box.y + box.h * 0.3} width={22} height={box.h * 0.4} rx={6} fill={look.ink} />
          <rect x={box.x + 10} y={box.y + 10} width={Math.max(0, (w - 20) * share)} height={box.h - 20} rx={10} fill={share < 0.2 ? look.down : look.up} />
          <Txt x={box.x + w / 2} y={box.y + box.h * 0.68} size={box.h * 0.45} look={look} fill={look.ink} halo={look.card}>{`${fmtNum(Math.round(share * 100), look.lang)}%`}</Txt>
        </g>
      );
      break;
    }
    default: {
      // health and progress: a bar that shortens AND changes colour (never colour alone), segmented in tens
      const low = spec.hud === "health" && share < 0.3;
      const pulse = low ? 0.75 + 0.25 * Math.cos(t * sec * Math.PI * 2 * 1.5) : 1; // 1.5 Hz, well under the flash limit
      const ix = box.x + (spec.hud === "health" ? box.h + 10 : 0), iw = box.x + box.w - ix;
      body = (
        <g>
          {spec.hud === "health" ? <g transform={`translate(${r1(box.x + box.h / 2)} ${r1(box.y + box.h / 2)}) scale(${(box.h / 90).toFixed(3)})`}><Icon name="heart" fill={look.down} ink={look.ink} line={L} /></g> : null}
          <rect x={ix} y={box.y + box.h * 0.2} width={iw} height={box.h * 0.6} rx={box.h * 0.3} fill={look.card} stroke={look.ink} strokeWidth={L} />
          <rect x={ix + 8} y={box.y + box.h * 0.2 + 8} width={Math.max(0, (iw - 16) * share)} height={box.h * 0.6 - 16} rx={box.h * 0.3 - 8} fill={spec.hud === "progress" ? look.accent : low ? look.down : look.up} opacity={pulse} />
          {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${r1(ix + (iw * (i + 1)) / 10)} ${r1(box.y + box.h * 0.2 + 6)} V${r1(box.y + box.h * 0.8 - 6)}`} stroke={look.card} strokeWidth={3} opacity={0.7} />)}
          {spec.label ? <Txt x={ix + 4} y={box.y - 8} size={30} look={look} anchor="start" fill={look.ink} halo={look.card}>{spec.label}</Txt> : null}
          <Txt x={ix + iw - 16} y={box.y + box.h * 0.66} size={box.h * 0.34} look={look} anchor="end" fill={look.ink} halo={look.card}>{spec.hud === "progress" ? `${fmtNum(Math.round(share * 100), look.lang)}%` : `${fmtNum(Math.round(value), look.lang)}/${fmtNum(spec.max, look.lang)}`}</Txt>
        </g>
      );
    }
  }
  return <g opacity={a} transform={pop(box, s)}>{body}</g>;
};

// ═════════════════════════════ labels, callouts, arrows ═════════════════════════════

/** a label or callout pointing at a point (an actor's head, a piece): the box sits to one side, a leader line runs to a dot */
export const CalloutView: React.FC<ViewProps<CalloutSpec> & { target: Pt; from?: Pt }> = ({ spec, t, sec, look, target, from, carry }) => {
  const { s, a } = enter(spec, t, sec, !!carry);
  if (a <= 0) return null;
  const text = spec.text ?? "";
  const L = look.line;
  const fi = framesIn(spec, t, sec);
  const tw = Math.max(120, Math.min(760, [...text].length * (look.lang === "bn" ? 30 : 26) + 70)), th = 86;
  if (spec.kind === "arrow") {
    // a hand-drawn arrow: from a point (or above the target) curving onto it, drawn on, then the text at its tail
    const f0 = from ?? { x: target.x + (target.x < 540 ? 260 : -260), y: target.y - 300 };
    const c = { x: (f0.x + target.x) / 2 + (target.y - f0.y) * 0.25, y: (f0.y + target.y) / 2 - Math.abs(target.x - f0.x) * 0.2 };
    const u = easeOut(clamp(fi / 14));
    const pts: Pt[] = Array.from({ length: 21 }, (_, i) => { const k = (i / 20) * u; return { x: (1 - k) * (1 - k) * f0.x + 2 * (1 - k) * k * c.x + k * k * target.x, y: (1 - k) * (1 - k) * f0.y + 2 * (1 - k) * k * c.y + k * k * target.y }; });
    const end = pts[pts.length - 1], prev = pts[pts.length - 2];
    const ang = Math.atan2(end.y - prev.y, end.x - prev.x);
    const head = (d: number) => `${r1(end.x + Math.cos(ang + Math.PI + d) * 40)} ${r1(end.y + Math.sin(ang + Math.PI + d) * 40)}`;
    return (
      <g opacity={a}>
        <path d={pathOf(pts)} fill="none" stroke={look.card} strokeWidth={L * 3.4} strokeLinecap="round" />
        <path d={pathOf(pts)} fill="none" stroke={look.accent} strokeWidth={L * 1.8} strokeLinecap="round" />
        {u > 0.9 ? <path d={`M${head(0.45)} L${r1(end.x)} ${r1(end.y)} L${head(-0.45)}`} fill="none" stroke={look.accent} strokeWidth={L * 1.8} strokeLinecap="round" strokeLinejoin="round" /> : null}
        {text ? <Txt x={f0.x} y={f0.y - 20} size={48} look={look} fill={look.ink} halo={look.card} weight={800} title>{text}</Txt> : null}
      </g>
    );
  }
  const side = spec.side ?? (target.x > 540 ? "left" : "right");
  const off = spec.kind === "label" ? { x: -tw / 2, y: -th - 70 } : side === "left" ? { x: -tw - 90, y: -th - 120 } : side === "right" ? { x: 90, y: -th - 120 } : side === "down" ? { x: -tw / 2, y: 110 } : { x: -tw / 2, y: -th - 160 };
  const bx = Math.max(30, Math.min(1050 - tw, target.x + off.x)), by = Math.max(150, Math.min(1700, target.y + off.y));
  const anchor = { x: Math.max(bx + 20, Math.min(bx + tw - 20, target.x)), y: by + th };
  const lineU = easeOut(clamp(fi / 10));
  const end = { x: anchor.x + (target.x - anchor.x) * lineU, y: anchor.y + (target.y - anchor.y) * lineU };
  return (
    <g opacity={a}>
      <path d={`M${P(anchor)} L${P(end)}`} stroke={look.ink} strokeWidth={L} strokeLinecap="round" />
      <circle cx={r1(target.x)} cy={r1(target.y)} r={11 * lineU} fill={look.accent} stroke={look.card} strokeWidth={4} />
      <g transform={pop({ x: bx, y: by, w: tw, h: th }, s)}>
        <rect x={bx} y={by} width={tw} height={th} rx={spec.kind === "label" ? th / 2 : 18} fill={spec.kind === "label" ? look.accent : look.card} stroke={look.ink} strokeWidth={L * 0.7} />
        <Txt x={bx + tw / 2} y={by + th * 0.66} size={46} look={look} fill={spec.kind === "label" ? look.card : look.cardInk} weight={800}>{text}</Txt>
      </g>
    </g>
  );
};

/** an original lower third (a "news channel" strap, no real channel's design): a slab, an accent stripe, two lines */
export const LowerThirdView: React.FC<ViewProps<LowerThirdSpec>> = ({ spec, t, sec, box, look, carry }) => {
  const { a } = enter(spec, t, sec, !!carry);
  if (a <= 0) return null;
  const fi = framesIn(spec, t, sec);
  const u = easeOut(clamp(fi / 12));
  if (spec.kind === "caption") {
    // a long caption wraps (two lines, then a smaller size, at most three) inside the slot, never past the frame's
    // safe edges; about 0.56 em a letter
    const room = box.w - 80;
    const wrap = (size: number) => {
      const out: string[] = [];
      let line = "";
      for (const word of spec.text.split(/\s+/).filter(Boolean)) {
        const next = line ? `${line} ${word}` : word;
        if (line && [...next].length * size * 0.56 > room) { out.push(line); line = word; } else line = next;
      }
      if (line) out.push(line);
      return out;
    };
    let size = 48, lines = wrap(size);
    if (lines.length > 2) { size = 40; lines = wrap(size); }
    lines = lines.slice(0, 3);
    const w = Math.min(box.w, Math.max(...lines.map((l) => [...l].length)) * size * 0.56 + 80);
    const lh = size * 1.3, h = lines.length * lh + 40;
    const top = box.y + box.h - 24 - h;
    return (
      <g opacity={a}>
        <rect x={540 - w / 2} y={top} width={w} height={h} rx={20} fill={look.ink} opacity={0.82} />
        {lines.map((l, i) => <Txt key={i} x={540} y={top + 20 + lh * (i + 0.74)} size={size} look={look} fill="#ffffff">{l}</Txt>)}
      </g>
    );
  }
  const w = box.w * u;
  return (
    <g opacity={a}>
      <rect x={box.x} y={box.y} width={r1(w)} height={box.h * 0.62} fill={look.ink} />
      <rect x={box.x} y={box.y} width={18} height={box.h * 0.62} fill={look.accent} />
      {spec.sub ? <rect x={box.x} y={box.y + box.h * 0.62} width={r1(w * 0.72)} height={box.h * 0.36} fill={look.accent} /> : null}
      <g opacity={clamp((fi - 6) / 8)}>
        <Txt x={box.x + 50} y={box.y + box.h * 0.45} size={box.h * 0.3} look={look} anchor="start" fill="#ffffff" weight={800} title>{spec.text}</Txt>
        {spec.sub ? <Txt x={box.x + 50} y={box.y + box.h * 0.88} size={box.h * 0.2} look={look} anchor="start" fill={look.ink} weight={700}>{spec.sub}</Txt> : null}
      </g>
    </g>
  );
};

export const IconView: React.FC<ViewProps<IconSpec> & { at: Pt; alpha?: number; scale?: number; rot?: number }> = ({ spec, t, sec, look, at, alpha = 1, scale = 1, rot = 0, carry }) => {
  const { s, a } = enter(spec, t, sec, !!carry);
  if (a * alpha <= 0) return null;
  const bob = Math.sin(t * sec * 2.2) * 6;
  return <g opacity={a * alpha} transform={`translate(${r1(at.x)} ${r1(at.y + bob)}) rotate(${r1(rot)}) scale(${(1.3 * s * scale).toFixed(3)})`}><Icon name={spec.icon} fill={look.accent} ink={look.ink} line={look.line} accent={look.card} /></g>;
};

// ═════════════════════════════ calendar dressings ═════════════════════════════

/** the Bangladesh flag drawn to its specification (10:6; the disc's radius 1/5 of the length, its centre 9/20 from
 *  the hoist) — only ever in factual formats (rule 44) */
export const FlagBD: React.FC<{ x: number; y: number; w: number }> = ({ x, y, w }) => (
  <g><rect x={x} y={y} width={w} height={w * 0.6} fill="#006a4e" /><circle cx={x + w * 0.45} cy={y + w * 0.3} r={w / 5} fill="#f42a41" /></g>
);

export const DressingView: React.FC<ViewProps<DressingSpec>> = ({ spec, t, sec, look, carry }) => {
  const { a } = enter(spec, t, sec, !!carry);
  if (a <= 0) return null;
  const d = CALENDAR[spec.dressing];
  const pal = d.palette;
  const T = t * sec; // seconds, for gentle loops
  const solemn = d.tone === "solemn";
  const greet = spec.greeting ? (look.lang === "bn" ? d.greet.bn : d.greet.en) : "";
  const greetY = 250;
  const motif = (name: string, x: number, y: number, k = 1, rot = 0, fill = pal.a, accent = pal.b) => <g key={`${name}-${r1(x)}-${r1(y)}`} transform={`translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)}) scale(${k})`}><Icon name={name} fill={fill} ink={pal.ink} line={4} accent={accent} /></g>;
  let art: React.ReactNode = null;
  switch (spec.dressing) {
    case "boishakh":
      art = <g>
        <rect x={0} y={0} width={1080} height={120} fill={pal.a} /><path d={Array.from({ length: 28 }, (_, i) => `M${i * 40} 120 l20 22 l20 -22`).join(" ")} fill={pal.b} stroke={pal.a} strokeWidth={3} />
        <rect x={0} y={1800} width={1080} height={120} fill={pal.a} /><path d={Array.from({ length: 28 }, (_, i) => `M${i * 40} 1800 l20 -22 l20 22`).join(" ")} fill={pal.b} stroke={pal.a} strokeWidth={3} />
        {motif("alpana", 90, 60, 0.8, T * 10, pal.a, pal.b)}{motif("alpana", 990, 60, 0.8, -T * 10, pal.a, pal.b)}
        {motif("alpana", 90, 1860, 0.8, -T * 10, pal.a, pal.b)}{motif("alpana", 990, 1860, 0.8, T * 10, pal.a, pal.b)}
        {motif("fish", 300, 1860, 0.7, 0, pal.c)}{motif("fish", 780, 1860, 0.7, 0, pal.c)}
      </g>;
      break;
    case "eid":
      art = <g>
        <path d="M0 40 Q270 150 540 60 Q810 150 1080 40" fill="none" stroke={pal.b} strokeWidth={4} />
        {[140, 330, 540, 750, 940].map((x, i) => motif("lantern", x, 120 + (i % 2) * 40 + Math.sin(T * 1.4 + i) * 6, 0.9, Math.sin(T * 1.2 + i) * 4, pal.a, pal.b))}
        {motif("crescent", 960, 300, 1.1, -20, pal.b)}
        {[[880, 240], [1010, 380], [900, 400]].map(([x, y], i) => <g key={i} opacity={0.6 + 0.4 * Math.sin(T * 2 + i)}>{motif("star", x, y, 0.3, 0, pal.b)}</g>)}
      </g>;
      break;
    case "durga_puja":
      art = <g>
        {Array.from({ length: 12 }, (_, i) => motif("kash", 45 + i * 90, 1700, 1.1, Math.sin(T * 1.3 + i * 0.7) * 6, pal.a, pal.c))}
        {motif("dhak", 130, 1540, 1.2, Math.sin(T * 6) * 3, pal.a, pal.b)}{motif("prodip", 950, 1590, 1.3, 0, pal.b)}
        <rect x={0} y={0} width={1080} height={26} fill={pal.a} /><rect x={0} y={26} width={1080} height={10} fill={pal.b} />
      </g>;
      break;
    case "ekushe":
      // solemn: still, black and white with one red; the minar small and centred, never a background gag
      art = <g>
        <rect x={0} y={1560} width={1080} height={360} fill={pal.a} />
        {motif("minar", 540, 1640, 2.2, 0, pal.b, pal.c)}
        {[[180, 1640], [300, 1690], [790, 1650], [920, 1700]].map(([x, y], i) => motif("krishnachura", x, y, 0.8, i * 30, pal.c))}
      </g>;
      break;
    case "victory_day":
      art = <g>
        {spec.factual ? <FlagBD x={810} y={150} w={200} /> : null}
        {Array.from({ length: 6 }, (_, i) => motif("bunting", 90 + i * 180, 70 + Math.sin(T * 1.1 + i) * 4, 1.5, 0, pal.a, pal.b))}
        <rect x={0} y={1880} width={1080} height={40} fill={pal.a} />
      </g>;
      break;
    case "monsoon":
      art = <g>
        {Array.from({ length: 70 }, (_, i) => { const x = (i * 157) % 1080, y = ((i * 263 + T * 1400) % 2100) - 100; return <path key={i} d={`M${x} ${r1(y)} l-10 44`} stroke={pal.b} strokeWidth={3} strokeLinecap="round" opacity={0.55} />; })}
        {motif("kadam", 90, 1660, 1.1, T * 8)}{motif("kadam", 200, 1700, 0.8, -T * 8)}{motif("umbrella", 950, 1620, 1.4, Math.sin(T) * 4, pal.a)}
        {motif("paper_boat", 540, 1690 + Math.sin(T * 2) * 6, 1, Math.sin(T * 1.6) * 5, pal.a, "#ffffff")}
      </g>;
      break;
    case "winter_pitha":
      art = <g>
        <rect x={0} y={1520} width={1080} height={400} fill={pal.b} opacity={0.35} />
        <path d={Array.from({ length: 27 }, (_, i) => `M${i * 40} 1890 l20 -18 l20 18`).join(" ")} fill="none" stroke={pal.a} strokeWidth={6} />
        {motif("pitha", 170, 1660, 1.7, 0, pal.c, pal.b)}{motif("pitha", 910, 1670, 1.5, 0, pal.c, pal.b)}
        {[170, 910].map((x, i) => <g key={i} opacity={0.5 + 0.3 * Math.sin(T * 1.5 + i)} transform={`translate(0 ${r1(-((T * 30) % 40))})`}>{motif("steam", x, 1570, 1.4, 0, "#ffffff")}</g>)}
      </g>;
      break;
  }
  return (
    <g opacity={a * (solemn ? 0.95 : 1)}>
      {art}
      {greet ? <Txt x={540} y={greetY} size={solemn ? 66 : 76} look={look} fill={solemn ? pal.ink : pal.a} halo="#ffffff" weight={800} title opacity={clamp(framesIn(spec, t, sec) / 12)}>{greet}</Txt> : null}
    </g>
  );
};
