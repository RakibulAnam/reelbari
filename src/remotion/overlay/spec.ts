import { curveAt, readKeyed } from "../stage/curves";
import type { Curve, Keyed, OverlayItem } from "../stage/types";
import { findPlace } from "./geo";
import { CALENDAR_IDS, calendarId, type CalendarId } from "./calendar";

/**
 * What an overlay draws (A11, MASTER §1.7.5, §2.5): the engine's own, richer description of one overlay item. The
 * staging contract keeps an overlay item small (`OverlayItem`: kind, layer, data, anchor, icon, text, on, along, t,
 * d); `fromItem` turns one into an `OverlaySpec`, looking its data up in the script's data (`OverlayData`) or reading
 * it inline. `readOverlaySpec` reads a spec written directly (the studio, a sample, a contact sheet).
 *
 * Every reader is lenient and never throws: a junk value becomes a default, an unknown kind becomes nothing.
 * Times are shares of the shot (0..1) like everything else in a staging.
 */

export const MAP_MODES = ["plane", "boat", "launch", "bus", "train", "car", "rickshaw", "walk", "none"] as const;
export type MapMode = (typeof MAP_MODES)[number];
export const HUD_KINDS = ["health", "speed", "timer", "score", "progress", "battery"] as const;
export type HudKind = (typeof HUD_KINDS)[number];
export const SPEC_KINDS = ["map", "chart", "counter", "hud", "label", "callout", "arrow", "flow", "icon", "lower_third", "caption", "dressing"] as const;
export type SpecKind = (typeof SPEC_KINDS)[number];

/** a point on the frame (px of the 1080 × 1920 picture) or a name the layer resolves (an actor, "floor", "wall_back") */
export type Anchor = string | { x: number; y: number };
export type Candle = { o: number; h: number; l: number; c: number; label?: string };
export type Datum = { label: string; value: number };

type Base = {
  id: string; layer: "overlay" | "stage";
  /** on screen from t0 to t1 (shares of the shot) */
  t0: number; t1: number;
  /** where on the frame: a named slot or a box in frame px */
  slot?: Slot | { x: number; y: number; w: number; h: number };
  /** keep this item through the next cut (handoff.ts plans the carry) */
  carry?: boolean;
};
export const SLOTS = ["top", "upper", "middle", "lower", "bottom", "full", "lower_third", "corner_tl", "corner_tr", "corner_bl", "corner_br"] as const;
export type Slot = (typeof SLOTS)[number];

export type MapSpec = Base & {
  kind: "map"; region: "bd" | "world";
  route?: { from: string; to: string; via: string[]; mode: MapMode };
  pins: { place: string; label?: string }[];
  /** route: frame the route; country: the whole map; push: start on the whole map and push in to the route */
  zoom: "route" | "country" | "push";
  title?: string;
  /** icons that ride the route (a rain cloud drifting from the bay to Dhaka) */
  riders: { id: string; icon: string }[];
};
export type ChartSpec = Base & {
  kind: "chart"; chart: "line" | "bar" | "pie" | "candlestick";
  series: Datum[]; candles: Candle[];
  title?: string; source?: string; unit?: string; prefix?: string; decimals: number;
  /** rule 33: an illustrative chart is labelled as one; a data chart shows its source line */
  illustrative: boolean;
  highlight?: number;
  /** what a pushed chart moves to (rule 33: script values only) */
  pushTo?: number[];
};
export type CounterSpec = Base & { kind: "counter"; from: number; to: number; prefix?: string; suffix?: string; label?: string; decimals: number };
export type HudSpec = Base & {
  kind: "hud"; hud: HudKind;
  /** the value: a number or a curve over the shot (a `ui.<id>` curve on the shot overrides it) */
  value: Keyed; max: number; label?: string;
  /** timers count down from `max` when true (else up) */
  countdown: boolean;
  /** a timer with no value of its own runs on real seconds */
  clock?: boolean;
};
export type CalloutSpec = Base & { kind: "label" | "callout" | "arrow"; text?: string; target?: Anchor; from?: Anchor; side?: "left" | "right" | "up" | "down" };
export type FlowSpec = Base & { kind: "flow"; from: Anchor; to: Anchor; text?: string };
export type IconSpec = Base & { kind: "icon"; icon: string; at?: Anchor; on?: string };
export type LowerThirdSpec = Base & { kind: "lower_third" | "caption"; text: string; sub?: string };
export type DressingSpec = Base & { kind: "dressing"; dressing: CalendarId; factual: boolean; greeting: boolean };
export type OverlaySpec = MapSpec | ChartSpec | CounterSpec | HudSpec | CalloutSpec | FlowSpec | IconSpec | LowerThirdSpec | DressingSpec;

/** the script's numbers and routes an overlay's `data: "script:<name>"` points at */
export type OverlayData = {
  series?: Record<string, readonly (number | Datum)[]>;
  candles?: Record<string, readonly Candle[]>;
  routes?: Record<string, { from: string; to: string; via?: string[]; mode?: string; region?: string }>;
  /** where the data came from (rule 33's source line), per name */
  sources?: Record<string, string>;
};

// ───────────── small lenient readers ─────────────
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);
const t01 = (v: unknown, d: number) => { const n = num(v); return n === undefined ? d : Math.max(0, Math.min(1, n)); };
const str = (v: unknown, max = 80): string | undefined => (typeof v === "string" && v.trim() ? [...v.trim()].slice(0, max).join("") : undefined);
const ident = (v: unknown, max = 32): string | undefined => { const s = str(v, max)?.toLowerCase().replace(/[^a-z0-9_.@:>-]+/g, "_"); return s || undefined; };
const pick = <T extends string>(list: readonly T[], v: unknown, d: T): T => (typeof v === "string" && (list as readonly string[]).includes(v.trim().toLowerCase()) ? (v.trim().toLowerCase() as T) : d);
const MODE_ALIAS: Record<string, MapMode> = { flight: "plane", fly: "plane", air: "plane", aeroplane: "plane", ship: "boat", ferry: "launch", steamer: "launch", lonch: "launch", coach: "bus", rail: "train", taxi: "car", cng: "car", foot: "walk", on_foot: "walk" };
export const mapMode = (v: unknown, d: MapMode = "none"): MapMode => { const s = typeof v === "string" ? v.trim().toLowerCase().replace(/\s+/g, "_") : ""; return (MAP_MODES as readonly string[]).includes(s) ? (s as MapMode) : MODE_ALIAS[s] ?? d; };
const anchorOf = (v: unknown): Anchor | undefined => {
  if (isObj(v) && num(v.x) !== undefined && num(v.y) !== undefined) return { x: Math.max(-200, Math.min(1280, num(v.x)!)), y: Math.max(-200, Math.min(2120, num(v.y)!)) };
  return ident(v, 40);
};
const slotOf = (v: unknown): Base["slot"] => {
  if (isObj(v) && [v.x, v.y, v.w, v.h].every((k) => num(k) !== undefined)) return { x: num(v.x)!, y: num(v.y)!, w: Math.max(40, num(v.w)!), h: Math.max(40, num(v.h)!) };
  return typeof v === "string" && (SLOTS as readonly string[]).includes(v) ? (v as Slot) : undefined;
};

/** numbers written inline: "12, 18, 9" or "Jan=12; Feb=18" or a list of numbers or {label, value} */
export function readSeries(v: unknown, max = 12): Datum[] {
  const out: Datum[] = [];
  const push = (label: unknown, value: unknown) => { const n = num(value); if (n !== undefined && out.length < max) out.push({ label: str(label, 24) ?? "", value: n }); };
  if (Array.isArray(v)) for (const x of v) isObj(x) ? push(x.label ?? x.name ?? x.x, x.value ?? x.v ?? x.y) : push("", x);
  else if (typeof v === "string") for (const part of v.split(/[;,|]/)) { const m = part.split("="); m.length === 2 ? push(m[0], m[1]) : push("", m[0]); }
  return out;
}
/** candles: [{o,h,l,c}] or "o/h/l/c, o/h/l/c"; high and low are repaired to contain open and close */
export function readCandles(v: unknown, max = 24): Candle[] {
  const raw: unknown[] = Array.isArray(v) ? v : typeof v === "string" ? v.split(/[;,|]/).map((s) => s.split("/").map(Number)) : [];
  const out: Candle[] = [];
  for (const x of raw) {
    if (out.length >= max) break;
    const a = Array.isArray(x) ? { o: x[0], h: x[1], l: x[2], c: x[3] } : isObj(x) ? { o: x.o ?? x.open, h: x.h ?? x.high, l: x.l ?? x.low, c: x.c ?? x.close, label: x.label } : null;
    if (!a) continue;
    const o = num(a.o), c = num(a.c);
    if (o === undefined || c === undefined) continue;
    const h = Math.max(o, c, num(a.h) ?? Math.max(o, c)), l = Math.min(o, c, num(a.l) ?? Math.min(o, c));
    const label = str((a as { label?: unknown }).label, 12);
    out.push({ o, h, l, c, ...(label ? { label } : {}) });
  }
  return out;
}
/** a route written inline: "bd:dhaka>coxs_bazar@bus", "world:dhaka>dubai>london@plane" */
export function readRoute(v: unknown): { region: "bd" | "world"; route?: MapSpec["route"] } | undefined {
  if (typeof v !== "string") return undefined;
  const m = v.trim().toLowerCase().match(/^(?:(bd|bangladesh|world)\s*:)?\s*([^@]+?)\s*(?:@\s*([a-z_ ]+))?$/);
  if (!m) return undefined;
  const stops = m[2].split(">").map((s) => s.trim()).filter(Boolean);
  let region: "bd" | "world" = m[1] === "world" ? "world" : "bd";
  if (!m[1] && stops.some((s) => findPlace(s, "bd")?.region === "world")) region = "world";
  if (stops.length < 2) return { region };
  return { region, route: { from: stops[0], to: stops[stops.length - 1], via: stops.slice(1, -1).slice(0, 4), mode: mapMode(m[3], region === "world" ? "plane" : "bus") } };
}

/** a ticker-like token (two to five capitals) or a currency sign: rule 43 keeps real tickers off a chart */
export function safeChartTitle(v: unknown): string | undefined {
  const s = str(v, 60);
  if (!s) return undefined;
  const clean = s.replace(/\$|€|£|\b[A-Z]{2,5}\b/g, "").replace(/\s{2,}/g, " ").trim();
  return clean || undefined;
}

function base(r: Record<string, unknown>, n: number, kind: string): Base {
  const t0 = t01(r.t0 ?? r.t ?? r.at, 0);
  const d = num(r.d);
  const t1 = num(r.t1) !== undefined ? t01(r.t1, 1) : d !== undefined ? Math.min(1, t0 + Math.max(0.05, Math.min(1, d))) : 1;
  const slot = slotOf(r.slot ?? r.box);
  return { id: ident(r.id, 24) ?? `${kind}${n + 1}`, layer: r.layer === "stage" ? "stage" : "overlay", t0, t1: Math.max(t0 + 0.02, t1), ...(slot ? { slot } : {}), ...(r.carry === true ? { carry: true } : {}) };
}

/** One overlay written directly (rich form). Unknown kinds come back null; nothing throws. */
export function readOverlaySpec(raw: unknown, n = 0): OverlaySpec | null {
  try {
    if (!isObj(raw)) return null;
    const kind = typeof raw.kind === "string" ? raw.kind.trim().toLowerCase() : "";
    const b = base(raw, n, kind || "ov");
    switch (kind) {
      case "map": {
        const inline = readRoute(raw.data ?? raw.route);
        const ro = isObj(raw.route) ? raw.route : undefined;
        const region = raw.region === "world" ? "world" : raw.region === "bd" ? "bd" : inline?.region ?? "bd";
        const route = ro && str(ro.from) && str(ro.to) ? { from: str(ro.from)!, to: str(ro.to)!, via: (Array.isArray(ro.via) ? ro.via : []).map((x) => str(x, 40)).filter((x): x is string => !!x).slice(0, 4), mode: mapMode(ro.mode, region === "world" ? "plane" : "bus") } : inline?.route;
        const pins = (Array.isArray(raw.pins) ? raw.pins : []).slice(0, 8).map((p) => (typeof p === "string" ? { place: p } : isObj(p) && str(p.place) ? { place: str(p.place)!, ...(str(p.label, 30) ? { label: str(p.label, 30)! } : {}) } : null)).filter((p): p is { place: string; label?: string } => !!p);
        const riders = (Array.isArray(raw.riders) ? raw.riders : []).slice(0, 2).map((x, i) => (typeof x === "string" ? { id: `rider${i + 1}`, icon: x } : isObj(x) && str(x.icon) ? { id: ident(x.id) ?? `rider${i + 1}`, icon: ident(x.icon)! } : null)).filter((x): x is { id: string; icon: string } => !!x);
        return { ...b, kind: "map", region, ...(route ? { route } : {}), pins, zoom: pick(["route", "country", "push"] as const, raw.zoom, route ? "push" : "country"), ...(str(raw.title ?? raw.text, 40) ? { title: str(raw.title ?? raw.text, 40)! } : {}), riders };
      }
      case "chart": case "bar": case "line": case "pie": case "candlestick": {
        const chart = pick(["line", "bar", "pie", "candlestick"] as const, kind === "chart" ? raw.chart : kind, "bar");
        const series = readSeries(raw.series ?? raw.data ?? raw.values);
        const candles = chart === "candlestick" ? readCandles(raw.candles ?? raw.data) : [];
        const hl = num(raw.highlight);
        const pushTo = readSeries(raw.pushTo).map((d) => d.value);
        return {
          ...b, kind: "chart", chart, series, candles, decimals: Math.max(0, Math.min(2, Math.round(num(raw.decimals) ?? 0))), illustrative: raw.illustrative === true,
          ...(safeChartTitle(raw.title ?? raw.text) ? { title: safeChartTitle(raw.title ?? raw.text)! } : {}),
          ...(str(raw.source, 60) ? { source: str(raw.source, 60)! } : {}), ...(str(raw.unit, 10) ? { unit: str(raw.unit, 10)! } : {}), ...(str(raw.prefix, 4) ? { prefix: str(raw.prefix, 4)! } : {}),
          ...(hl !== undefined ? { highlight: Math.round(hl) } : {}), ...(pushTo.length ? { pushTo } : {}),
        };
      }
      case "counter": case "count": {
        return { ...b, kind: "counter", from: num(raw.from) ?? 0, to: num(raw.to ?? raw.value) ?? 0, decimals: Math.max(0, Math.min(2, Math.round(num(raw.decimals) ?? 0))), ...(str(raw.prefix, 4) ? { prefix: str(raw.prefix, 4)! } : {}), ...(str(raw.suffix, 10) ? { suffix: str(raw.suffix, 10)! } : {}), ...(str(raw.label ?? raw.text, 40) ? { label: str(raw.label ?? raw.text, 40)! } : {}) };
      }
      case "hud": case "health": case "speed": case "speedometer": case "timer": case "score": case "progress": case "battery": {
        const hud = pick(HUD_KINDS, kind === "hud" ? raw.hud : kind === "speedometer" ? "speed" : kind, "health");
        const max = Math.max(1, num(raw.max) ?? (hud === "speed" ? 120 : hud === "timer" ? 60 : hud === "score" ? 9999 : 100));
        const given = readKeyed(raw.value ?? raw.keys, -1e6, 1e6);
        // a timer with no value runs on the clock (seconds since the shot started)
        const value = given ?? max;
        return { ...b, kind: "hud", hud, value, max, countdown: raw.countdown === true, ...(hud === "timer" && given === undefined ? { clock: true } : {}), ...(str(raw.label ?? raw.text, 24) ? { label: str(raw.label ?? raw.text, 24)! } : {}) };
      }
      case "label": case "callout": case "arrow": {
        const target = anchorOf(raw.target ?? raw.on ?? raw.anchor), from = anchorOf(raw.from);
        return { ...b, kind, ...(str(raw.text, 60) ? { text: str(raw.text, 60)! } : {}), ...(target ? { target } : {}), ...(from ? { from } : {}), ...(typeof raw.side === "string" && ["left", "right", "up", "down"].includes(raw.side) ? { side: raw.side as CalloutSpec["side"] } : {}) };
      }
      case "flow": {
        const from = anchorOf(raw.from) ?? { x: 300, y: 1500 }, to = anchorOf(raw.to ?? raw.target) ?? { x: 800, y: 1450 };
        return { ...b, kind: "flow", from, to, ...(str(raw.text, 40) ? { text: str(raw.text, 40)! } : {}) };
      }
      case "icon": {
        const icon = ident(raw.icon, 24);
        if (!icon) return null;
        const at = anchorOf(raw.at ?? raw.anchor);
        return { ...b, kind: "icon", icon, ...(at ? { at } : {}), ...(ident(raw.on) ? { on: ident(raw.on)! } : {}) };
      }
      case "lower_third": case "caption": {
        const text = str(raw.text, 80);
        if (!text) return null;
        return { ...b, kind, text, ...(str(raw.sub, 60) ? { sub: str(raw.sub, 60)! } : {}) };
      }
      case "dressing": case "calendar": {
        const id = calendarId(raw.dressing ?? raw.pack ?? raw.id);
        if (!id) return null;
        return { ...b, id: ident(raw.id, 24) ?? `dress${n + 1}`, kind: "dressing", dressing: id, factual: raw.factual === true, greeting: raw.greeting !== false };
      }
      default: return null;
    }
  } catch {
    return null;
  }
}

/** several, keeping at most `max` (the contract's budget is six per shot) */
export function readOverlaySpecs(raw: unknown, max = 6): OverlaySpec[] {
  if (!Array.isArray(raw)) return [];
  const out: OverlaySpec[] = [];
  for (const [i, r] of raw.entries()) { const s = readOverlaySpec(r, i); if (s) out.push(s); if (out.length >= max) break; }
  return out;
}

const HUD_ICONS: Record<string, HudKind> = { health: "health", health_bar: "health", hp: "health", speed: "speed", speedometer: "speed", timer: "timer", clock_hud: "timer", stopwatch: "timer", score: "score", scoreboard: "score", progress: "progress", battery: "battery" };

/**
 * A contract overlay item (stage/types.ts `OverlayItem`) as a spec, its `data` looked up in the script's data or
 * read inline. HUDs and counters arrive as icons (`icon: "health" | "speed" | "timer" | "score" | "counter"`) since
 * the contract's kinds are fixed; a HUD's value then comes from a `ui.<id>` curve on the shot (see `hudValue`).
 * Returns null for kinds the overlay layer does not draw (xray, cutaway, scale_zoom: other files).
 */
export function fromItem(item: OverlayItem, data: OverlayData = {}, n = 0): OverlaySpec | null {
  try {
    if (!item || typeof item !== "object") return null;
    const t0 = t01(item.t, 0), t1 = item.d !== undefined ? Math.min(1, t0 + Math.max(0.05, item.d)) : 1;
    const ref = typeof item.data === "string" ? item.data.trim() : "";
    const name = ref.replace(/^script:/, "");
    const common = { id: item.id, layer: item.layer, t0, t1, ...(item.anchor ? { anchor: item.anchor } : {}) };
    switch (item.kind) {
      case "chart": {
        const series = data.series?.[name] ? readSeries([...data.series[name]]) : readSeries(ref);
        const candles = item.chart === "candlestick" ? (data.candles?.[name] ? readCandles([...data.candles[name]]) : readCandles(ref)) : [];
        const source = data.sources?.[name];
        return readOverlaySpec({ ...common, kind: "chart", chart: item.chart, series, candles, title: item.text, source, illustrative: item.illustrative === true }, n);
      }
      case "map": {
        const r = data.routes?.[item.along ?? name];
        const route = r ? { from: r.from, to: r.to, via: r.via, mode: r.mode } : undefined;
        return readOverlaySpec({ ...common, kind: "map", region: r?.region, route, data: route ? undefined : ref, title: item.text }, n);
      }
      case "icon": {
        const icon = item.icon ?? "";
        if (HUD_ICONS[icon]) {
          const max = num(/max=(\d+(\.\d+)?)/.exec(ref)?.[1]);
          return readOverlaySpec({ ...common, kind: "hud", hud: HUD_ICONS[icon], max, label: item.text, countdown: /countdown/.test(ref) }, n);
        }
        if (icon === "counter" || icon === "count") {
          const m = /(-?\d+(?:\.\d+)?)\s*>\s*(-?\d+(?:\.\d+)?)/.exec(ref);
          return readOverlaySpec({ ...common, kind: "counter", from: m ? Number(m[1]) : 0, to: m ? Number(m[2]) : num(ref) ?? 0, label: item.text }, n);
        }
        if (icon.startsWith("dressing_") || (CALENDAR_IDS as readonly string[]).includes(icon)) return readOverlaySpec({ ...common, kind: "dressing", dressing: icon.replace(/^dressing_/, ""), factual: /factual/.test(ref) }, n);
        return readOverlaySpec({ ...common, kind: "icon", icon, on: item.on, at: item.anchor }, n);
      }
      case "label": case "callout": case "arrow":
        return readOverlaySpec({ ...common, kind: item.kind, text: item.text, target: item.on ?? item.anchor }, n);
      case "flow":
        return readOverlaySpec({ ...common, kind: "flow", from: item.anchor ?? "floor_left", to: item.on ?? "floor_right", text: item.text }, n);
      case "lower_third": case "caption":
        return readOverlaySpec({ ...common, kind: item.kind, text: item.text }, n);
      default: return null;
    }
  } catch {
    return null;
  }
}

/** a shot's overlay items as specs (icons that ride a map become that map's riders) */
export function specsFromShot(items: readonly OverlayItem[] | undefined, data: OverlayData = {}): OverlaySpec[] {
  if (!Array.isArray(items)) return [];
  const specs = items.map((it, i) => fromItem(it, data, i)).filter((s): s is OverlaySpec => !!s);
  const maps = new Map(specs.filter((s): s is MapSpec => s.kind === "map").map((m) => [m.id, m]));
  return specs.filter((s) => {
    if (s.kind === "icon" && s.on && maps.has(s.on)) { maps.get(s.on)!.riders.push({ id: s.id, icon: s.icon }); return false; }
    return true;
  });
}

/** a HUD's value at shot time t: a `ui.<id>` curve on the shot wins (HUD curves), else its own value */
export function hudValue(spec: HudSpec, t: number, curves?: readonly Curve[], sec?: number): number {
  const c = Array.isArray(curves) ? curves.find((k) => k && (k.target === `ui.${spec.id}` || k.target === spec.id) && ["value", spec.hud].includes(k.param)) : undefined;
  if (c) return curveAt(c.keys, t, spec.max, !!c.step);
  if (spec.clock) return Math.max(0, t) * (Number.isFinite(sec) ? sec! : 0);
  return typeof spec.value === "number" ? spec.value : curveAt(spec.value, t, spec.max);
}

export { CALENDAR_IDS };
