import { fromHsl, hsl, lum, parse } from "../../restyle";

/**
 * The lamp behind the screen. Everything in this style is one of four things: the glowing cloth, a sheet of tinted paper
 * between the lamp and the cloth (the farther from the cloth, the paler), a near-black puppet pressed against it, or a
 * hole cut in one of those, through which the lamp shines. A lamp is only a set of these colours: oil light by day and in
 * a lit room, embers at dusk and dawn, the moon at night, a grey-green lantern under rain clouds.
 */
export type Lamp = {
  id: string;
  /** the glowing cloth, from the lamp outwards */
  glow: [string, string, string, string, string];
  /** light through a hole, and the thin lit edge of a cut sheet */
  hole: string; rim: string;
  /** what far, middle and near sheets are cut from */
  far: string; mid: string; near: string; black: string;
  /** pale things: parchment with the lamp behind it */
  pale: string;
  /** white cloth, paper money, silver hair: thin enough to glow, so white is seen to be white */
  cream: string;
  /** the ground under the puppets: at the horizon, half way down, at the foot of the picture */
  floor: [string, string, string];
  /** the colour every tinted paper leans towards */
  lean: string;
};
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** how light a colour looks, L* 0..100 */
export function bright(c: string): number { const rgb = parse(c); if (!rgb) return 50; const [r, g, b] = rgb.map((v) => { const q = v / 255; return q <= 0.04045 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4; }), y = 0.2126 * r + 0.7152 * g + 0.0722 * b; return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y; }
const ramp = (glow: readonly string[], black: string, want: number): string => { const l = [black, ...[...glow].reverse()].sort((p, q) => bright(p) - bright(q)); for (let i = 1; i < l.length; i++) { const a = bright(l[i - 1]), b = bright(l[i]); if (want <= b) return blend(l[i - 1], l[i], (want - a) / Math.max(0.01, b - a)); } return l[l.length - 1]; };
const tones = new Map<string, string>();
/** this lamp's own light at a given brightness (L*): every sheet of the world is one of these, so a picture is one colour from black to white */
export function tone(l: Lamp, want: number): string { const k = `${l.id}${Math.round(want)}`; let c = tones.get(k); if (!c) { if (tones.size > 2000) tones.clear(); tones.set(k, (c = ramp(l.glow, l.black, Math.round(want)))); } return c; }
/** a lamp from its glow (middle to edge), its black and the light in a hole */
const lampOfGlow = (id: string, glow: Lamp["glow"], black: string, hole: string): Lamp => { const t = (n: number) => ramp(glow, black, n); return { id, glow, black, hole, rim: blend(hole, glow[1], 0.4), far: t(30), mid: t(32), near: t(24), pale: t(70), cream: blend(glow[0], hole, 0.25), floor: [t(52), t(34), t(6)], lean: t(42) }; };
export const LAMPS = {
  oil: lampOfGlow("oil", ["#fff8df", "#ffdf97", "#ec9a3f", "#8c3d1d", "#1c0b10"], "#0b0609", "#ffe2a0"),
  ember: lampOfGlow("ember", ["#fff0c4", "#ffbd6a", "#dc5a2c", "#6d1a1e", "#17070f"], "#0b0508", "#ffcf8a"),
  // first light: pale gold with a cool blue edge, clear where the evening is red and heavy
  dawn: lampOfGlow("dawn", ["#fffdf0", "#fdeec4", "#dcb99a", "#7f8597", "#252c40"], "#080a12", "#fff0c4"),
  // plain daylight: a low sun, the palest gold there is
  day: lampOfGlow("day", ["#fffbe6", "#ffe6a4", "#f6b24f", "#b35d1f", "#2a1209"], "#0b0809", "#fff0c0"),
  moon: lampOfGlow("moon", ["#f4f7ea", "#b5d3df", "#4f7fae", "#1b3563", "#070c1f"], "#050812", "#fff0c4"),
  rain: lampOfGlow("rain", ["#f0f6e4", "#b9d6c8", "#6fa09c", "#27515a", "#081a22"], "#050d12", "#eef6dc"),
  // the cold light of a corridor
  tube: lampOfGlow("tube", ["#fbfff4", "#dcebdd", "#a3bdb4", "#4e6a6b", "#14211f"], "#070c0d", "#f4ffe8"),
  // under water, light only comes from above; in space there is none but the sun's
  deep: lampOfGlow("deep", ["#dff6ea", "#7fd0cb", "#2b8796", "#0e3f5c", "#041322"], "#03090f", "#dffbe8"),
  void: lampOfGlow("void", ["#fffef4", "#d9dcf2", "#6b6ea8", "#232350", "#04040d"], "#030309", "#fff6d8"),
  // a room at night: one warm lamp behind whoever acts, and the walls going off into the dark
  den: lampOfGlow("den", ["#fff3cc", "#ffcb70", "#c96a24", "#5e2716", "#12070a"], "#0a0507", "#ffdc96"),
} satisfies Record<string, Lamp>;
/** the lamp of the picture that is being drawn (light.ts sets it): whatever is drawn without being told a place takes this one */
let burning: Lamp | null = null;
export const burn = (l: Lamp | null) => { burning = l; };
export const lampNamed = (n: string): Lamp | undefined => (LAMPS as Record<string, Lamp>)[n];
/** which lamp burns: outdoors by the hour and the clouds, indoors the room's own. `lit`: its lights are on, so a night outside does not make it blue */
export function lampOf(L: { dark: number; lit?: boolean; day: { sun: number; hour?: number }; wx: { cloud: number; grey: number } }, outdoor: boolean): Lamp {
  if (burning) return burning;
  if (!outdoor && L.lit) return LAMPS.den;
  // (a cloud lid is a grey lantern however hard it rains just now: the lamp does not change with every shower)
  const day = outdoor && (L.wx.cloud >= 1 || L.wx.grey > 0.35) ? LAMPS.rain : outdoor && L.day.sun < 0.42 ? ((L.day.hour ?? 18) < 12 ? LAMPS.dawn : LAMPS.ember) : outdoor ? LAMPS.day : LAMPS.oil, k = outdoor ? Math.round(clamp((L.dark - 0.34) / 0.4) * 16) / 16 : L.dark > 0.5 ? 1 : 0;
  return k <= 0 ? day : k >= 1 ? LAMPS.moon : between(day, LAMPS.moon, k);
}
/** one lamp going down while the other comes up, in 16 steps, each made once */
const dusks = new Map<string, Lamp>();
function between(a: Lamp, b: Lamp, k: number): Lamp {
  const id = `${a.id}~${b.id}${k}`, had = dusks.get(id); if (had) return had;
  const m = (p: string, q: string) => blend(p, q, k), out: Lamp = { id, glow: a.glow.map((c, i) => m(c, b.glow[i])) as Lamp["glow"], hole: m(a.hole, b.hole), rim: m(a.rim, b.rim), far: m(a.far, b.far), mid: m(a.mid, b.mid), near: m(a.near, b.near), black: m(a.black, b.black), pale: m(a.pale, b.pale), cream: m(a.cream, b.cream), floor: a.floor.map((c, i) => m(c, b.floor[i])) as Lamp["floor"], lean: m(a.lean, b.lean) };
  dusks.set(id, out); return out;
}
export const lampFor = (dark: boolean): Lamp => burning ?? (dark ? LAMPS.moon : LAMPS.oil);

export function blend(a: string, b: string, t: number): string {
  const p = parse(a) ?? [128, 128, 128], q = parse(b) ?? [128, 128, 128], u = clamp(t);
  return `#${p.map((v, i) => Math.round(v + (q[i] - v) * u).toString(16).padStart(2, "0")).join("")}`;
}
const memo = new Map<string, string>();
/**
 * A colour of the story as tinted paper with the lamp behind it: its hue stays (a red shirt is red), its lightness is
 * folded into `lo..hi`, and greys and whites become parchment; `glows` (what people wear and hold): white is thin cloth full of light. `lean` 0..1: how much of the lamp's own colour is in it.
 */
export function paper(c: string | undefined, lamp: Lamp, lo: number, hi: number, lean: number, glows = false): string {
  const k = `${c}|${lamp.id}|${lo}|${hi}|${lean}|${glows ? 1 : 0}`, had = memo.get(k); if (had) return had;
  const rgb = parse(c); let out = lamp.near;
  if (rgb) {
    const [h, s, l] = hsl(rgb), y = lum(rgb);
    if (glows && y > 0.76 && (s < 0.3 || l > 0.9)) out = blend(lamp.pale, lamp.cream, clamp((y - 0.66) * 4.5));
    else if (s < 0.17 || (l > 0.84 && s < 0.7)) out = blend(blend(lamp.black, lamp.near, 0.5 + lo), lamp.pale, clamp((y - 0.12) * 1.15) * (0.45 + hi));
    else out = blend(fromHsl(h, clamp(s * 1.15 + 0.12, 0, 0.86), lo + (hi - lo) * clamp(l * 1.15)), lamp.lean, lean);
  }
  if (memo.size > 4000) memo.clear(); memo.set(k, out); return out;
}
