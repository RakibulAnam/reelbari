import type { LayerName, PlaceMods, PlacePlan } from "./types";

/**
 * Colour and light for places, as pure functions: no drawing here.
 *
 * Every part paints with `ctx.c(colour)`, never a raw colour, so ONE function gives every part the time of day,
 * the weather and the depth haze. A far treeline takes on the colour of the horizon (aerial perspective, the
 * cheapest depth cue there is); at dusk everything warms; at night everything sinks towards blue except what
 * shines (`ctx.glow`: lit windows, lamps, fairy lights). This is why ~120 parts can make thousands of looks.
 */

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mixN = (a: number, b: number, t: number) => a + (b - a) * t;
const rgbOf = (c: string): [number, number, number] => {
  const s = typeof c === "string" ? c.trim() : "";
  const m6 = /^#([0-9a-f]{6})$/i.exec(s);
  if (m6) { const n = parseInt(m6[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  const m3 = /^#([0-9a-f]{3})$/i.exec(s);
  if (m3) return m3[1].split("").map((h) => parseInt(h + h, 16)) as [number, number, number];
  return [128, 128, 128];
};
const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("")}`;
/** a colour part-way to another (t 0..1) */
export function mix(a: string, b: string, t: number): string {
  const p = rgbOf(a), q = rgbOf(b), u = clamp(t);
  return hex(mixN(p[0], q[0], u), mixN(p[1], q[1], u), mixN(p[2], q[2], u));
}
/** lighter (k > 0, towards white) or darker (k < 0, towards black) */
export const shade = (c: string, k: number) => (k >= 0 ? mix(c, "#ffffff", k) : mix(c, "#000000", -k));
/** greyer: 0 keeps the colour, 1 is its grey */
export function grey(c: string, k: number): string {
  const [r, g, b] = rgbOf(c), l = 0.299 * r + 0.587 * g + 0.114 * b;
  return hex(mixN(r, l, k), mixN(g, l, k), mixN(b, l, k));
}
export const lumOf = (c: string) => { const [r, g, b] = rgbOf(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

// ───────────── the day ─────────────
/** sky top, sky at the horizon, the light laid over the world, how strongly, and how dark it is (0 day .. 1 night) */
type Key = { h: number; top: string; low: string; tint: string; k: number; dark: number };
const DAY: Key[] = [
  { h: 0, top: "#0a0f2e", low: "#1c2958", tint: "#2a3878", k: 0.3, dark: 1 },
  { h: 4.4, top: "#0e1640", low: "#25356c", tint: "#2a3878", k: 0.3, dark: 0.95 },
  { h: 5.4, top: "#26306c", low: "#a8759e", tint: "#7a6aa8", k: 0.3, dark: 0.62 },
  { h: 6.2, top: "#8db6e4", low: "#ffe2bc", tint: "#ffe3cf", k: 0.18, dark: 0.16 },
  { h: 7.4, top: "#7cbcee", low: "#fff0c8", tint: "#ffeccb", k: 0.1, dark: 0.03 },
  { h: 9, top: "#56aaee", low: "#c8ecfb", tint: "#ffffff", k: 0, dark: 0 },
  { h: 13, top: "#46a2ec", low: "#d6f1fc", tint: "#fffbe8", k: 0.04, dark: 0 },
  { h: 15.8, top: "#5eaae6", low: "#efe6c2", tint: "#ffe2a8", k: 0.08, dark: 0 },
  { h: 17.3, top: "#7aa2d2", low: "#ffc77e", tint: "#ffb060", k: 0.2, dark: 0.04 },
  { h: 18.5, top: "#5e549e", low: "#ff8656", tint: "#ff7a58", k: 0.28, dark: 0.22 },
  { h: 19.5, top: "#302c68", low: "#b55c86", tint: "#6c4a9c", k: 0.3, dark: 0.55 },
  { h: 20.6, top: "#121a48", low: "#2a3876", tint: "#2a3878", k: 0.3, dark: 0.88 },
  { h: 24, top: "#0a0f2e", low: "#1c2958", tint: "#2a3878", k: 0.3, dark: 1 },
];
export type DayLight = { hour: number; top: string; low: string; tint: string; k: number; dark: number; sun: number; moon: number };
/** The sky and light at an hour (wraps; anything not a number is noon). `sun`/`moon` are 0..1 how high each is. */
export function dayAt(hour: unknown): DayLight {
  const h0 = typeof hour === "number" && Number.isFinite(hour) ? hour : 12;
  const h = ((h0 % 24) + 24) % 24;
  let i = 0;
  while (i < DAY.length - 2 && DAY[i + 1].h <= h) i++;
  const a = DAY[i], b = DAY[i + 1], u = b.h > a.h ? clamp((h - a.h) / (b.h - a.h)) : 0;
  const sun = clamp(Math.sin(((h - 6) / 12.6) * Math.PI));
  const moon = clamp(Math.sin((((h + 24 - 18.8) % 24) / 11) * Math.PI));
  return { hour: h, top: mix(a.top, b.top, u), low: mix(a.low, b.low, u), tint: mix(a.tint, b.tint, u), k: mixN(a.k, b.k, u), dark: mixN(a.dark, b.dark, u), sun, moon };
}

/** how much haze each layer gets: far things fade into the horizon colour */
const HAZE: Record<LayerName, number> = { sky: 0, far: 0.46, mid: 0.16, ground: 0.04, near: 0, framers: 0 };

export type Weather = { grey: number; dim: number; fog: number; wet: number; warm: number; dust: number; snow: number; wind: number; cloud: number };
/** what the place's weather does to the light, at a strength 0..1 */
export function weatherLook(w: PlaceMods["weather"], k = 1): Weather {
  const z: Weather = { grey: 0, dim: 0, fog: 0, wet: 0, warm: 0, dust: 0, snow: 0, wind: 0, cloud: 0.25 };
  const s = clamp(k);
  switch (w) {
    case "cloudy": return { ...z, cloud: 0.7, grey: 0.12 * s };
    case "overcast": return { ...z, cloud: 1, grey: 0.5 * s, dim: 0.24 * s, wind: 0.35 * s };
    case "drizzle": return { ...z, cloud: 1, grey: 0.4 * s, dim: 0.12 * s, wet: 0.5 * s };
    case "rain": return { ...z, cloud: 1, grey: 0.55 * s, dim: 0.2 * s, wet: 1 * s, fog: 0.15 * s };
    case "storm": return { ...z, cloud: 1, grey: 0.6 * s, dim: 0.38 * s, wet: 1 * s, wind: 1 * s, fog: 0.1 * s };
    case "nor_wester": return { ...z, cloud: 1, grey: 0.45 * s, dim: 0.3 * s, wind: 1 * s, dust: 0.25 * s };
    case "fog": return { ...z, cloud: 0.4, grey: 0.3 * s, fog: 0.75 * s };
    case "heat": return { ...z, cloud: 0, warm: 0.35 * s, fog: 0.12 * s };
    case "dust": return { ...z, cloud: 0.3, dust: 0.7 * s, fog: 0.2 * s, warm: 0.15 * s };
    case "snow": return { ...z, cloud: 0.9, grey: 0.35 * s, snow: 1 * s, fog: 0.2 * s };
    default: return z;
  }
}

/** The light of a place at a moment: what every part's colours pass through. */
export type PlaceLight = {
  day: DayLight;
  wx: Weather;
  /** the sky colours after weather */
  top: string; low: string;
  /** 0..1: how dark the world is (after weather) */
  dark: number;
  /** windows and lamps are on */
  lit: boolean;
  /** the haze colour things fade into */
  haze: string;
};
export function placeLight(plan: Pick<PlacePlan, "mods">, hour?: number, weatherK?: number): PlaceLight {
  const day = dayAt(typeof hour === "number" && Number.isFinite(hour) ? hour : plan.mods.hour);
  const wx = weatherLook(plan.mods.weather, typeof weatherK === "number" && Number.isFinite(weatherK) ? weatherK : 1);
  const greyed = (c: string) => shade(grey(c, wx.grey), -wx.dim);
  let top = greyed(day.top), low = greyed(day.low);
  // a rain or storm cloud lid hides a sunrise or a sunset: the sky goes slate, not muddy orange
  if (wx.grey > 0.35 && day.k > 0.05 && day.dark < 0.8) { const g = (wx.grey - 0.35) * 1.6; top = mix(top, "#4a5468", g * 0.7); low = mix(low, "#7a8498", g); }
  if (wx.warm) { top = mix(top, "#cfe4f0", wx.warm * 0.6); low = mix(low, "#fff0c0", wx.warm); }
  if (plan.mods.air === "rust") { const d = 1 - day.dark * 0.7; top = mix(top, "#b9744a", 0.85 * d); low = mix(low, "#eebd8c", 0.85 * d); }
  if (plan.mods.air === "moonless") { const d = 0.6 * day.dark; top = mix(top, "#04060f", d); low = mix(low, "#0a1026", d); }
  if (wx.dust) { top = mix(top, "#c9a878", wx.dust * 0.7); low = mix(low, "#e0c090", wx.dust); }
  if (wx.fog) { top = mix(top, mix("#d8dde2", day.low, 0.3), wx.fog * 0.55); low = mix(low, mix("#e6eaee", day.low, 0.25), wx.fog * 0.8); }
  if (wx.snow) { top = mix(top, "#c8d0dc", 0.4); low = mix(low, "#eef1f5", 0.5); }
  const dark = clamp(day.dark + wx.dim * 0.5);
  const haze = shade(low, day.dark > 0.5 ? -0.1 : 0.05);
  return { day, wx, top, low, dark, lit: dark > 0.35, haze };
}

/** the colour of `c` as seen in `layer` under this light; `own` = the place darkens itself (else the stage does) */
export function seen(L: PlaceLight, layer: LayerName, c: string, own = true): string {
  let out = c;
  const haze = HAZE[layer] + L.wx.fog * (layer === "far" ? 0.45 : layer === "mid" ? 0.35 : layer === "ground" ? 0.12 : 0.06);
  if (L.wx.grey) out = grey(out, L.wx.grey * 0.6);
  if (haze > 0) out = mix(out, L.haze, clamp(haze));
  // the warm or the cool light of the hour; under a rain or storm cloud there is less of it to colour things
  if (L.day.k > 0) out = mix(out, L.day.tint, L.day.k * 0.8 * (1 - L.wx.grey * 0.8));
  const night = own ? L.dark * 0.62 : L.dark * 0.12;
  if (night > 0) out = mix(out, layer === "far" ? "#141c44" : "#101634", night);
  if (L.wx.dim && own) out = shade(out, -L.wx.dim * 0.4);
  return out;
}
