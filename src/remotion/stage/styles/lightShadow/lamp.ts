import { fromHsl, hsl, lum, parse } from "../../restyle";

/**
 * The lamp behind the screen. Everything in this style is one of four things: the glowing cloth, a sheet of tinted paper
 * between the lamp and the cloth (the farther from the cloth, the paler), a near-black puppet pressed against it, or a
 * hole cut in one of those, through which the lamp shines. A lamp is only a set of these colours: oil light by day and in
 * a lit room, embers at dusk and dawn, the moon at night, a grey-green lantern under rain clouds.
 */
export type Lamp = {
  id: "oil" | "ember" | "dawn" | "moon" | "rain" | "den";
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
export const LAMPS: Record<Lamp["id"], Lamp> = {
  oil: { id: "oil", glow: ["#fff6d2", "#ffd987", "#f39a38", "#b64a1a", "#3a0f10"], hole: "#ffd58a", rim: "#ffcf7a", far: "#7a2c10", mid: "#6b2a14", near: "#3d1712", black: "#170a0d", pale: "#c98846", cream: "#ffe6b4", floor: ["#b04c1c", "#712a16", "#14060a"], lean: "#a8461c" },
  ember: { id: "ember", glow: ["#ffe9b4", "#ffb25e", "#e4622e", "#8f2a22", "#2a0b16"], hole: "#ffc27c", rim: "#ffb56e", far: "#6b1c1c", mid: "#5c1b1c", near: "#371218", black: "#160810", pale: "#c4703f", cream: "#ffdca6", floor: ["#93341f", "#5c1c1c", "#17070d"], lean: "#96301f" },
  // first light: pale gold with a cool blue edge, clear where the evening is red and heavy
  dawn: { id: "dawn", glow: ["#fffbe6", "#ffeeb8", "#f3cf96", "#9fb0bd", "#33486a"], hole: "#fff0c4", rim: "#ffe9b8", far: "#5d6f80", mid: "#4b5564", near: "#2f3546", black: "#111420", pale: "#c9b08a", cream: "#fff2d2", floor: ["#b39a78", "#6a6672", "#151a28"], lean: "#8e8a84" },
  moon: { id: "moon", glow: ["#f1f3dc", "#a5c6d8", "#4672a8", "#1c3670", "#080f2a"], hole: "#fff0bf", rim: "#e2d3a0", far: "#152a63", mid: "#172a5c", near: "#131d45", black: "#070a1c", pale: "#a3abc0", cream: "#eee7cc", floor: ["#2b477a", "#16274e", "#040816"], lean: "#2c4694" },
  rain: { id: "rain", glow: ["#eef5e6", "#c3dcc9", "#7faea8", "#3f6d73", "#122a33"], hole: "#e4f2d8", rim: "#b9dcc8", far: "#1f4a50", mid: "#1c4148", near: "#142b33", black: "#081216", pale: "#88ab9c", cream: "#e9f0d6", floor: ["#35606a", "#1e3f48", "#081417"], lean: "#2f5f66" },
  // a room at night: one warm lamp behind whoever acts, and the walls going off into the dark
  den: { id: "den", glow: ["#fff0c0", "#ffc563", "#c4641f", "#5b2417", "#150809"], hole: "#ffd58a", rim: "#f0bd68", far: "#5c2311", mid: "#4a1f14", near: "#321611", black: "#140a0d", pale: "#b57a40", cream: "#ffe6b4", floor: ["#8c3d18", "#4d1f14", "#12060a"], lean: "#8a3c18" },
};
/** which lamp burns: outdoors by the hour and the clouds, indoors the room's own. `lit`: its lights are on, so a night outside does not make it blue */
export function lampOf(L: { dark: number; lit?: boolean; day: { sun: number; hour?: number }; wx: { cloud: number; grey: number } }, outdoor: boolean): Lamp {
  if (!outdoor && L.lit) return LAMPS.den;
  // (a cloud lid is a grey lantern however hard it rains just now: the lamp does not change with every shower)
  const day = outdoor && (L.wx.cloud >= 1 || L.wx.grey > 0.35) ? LAMPS.rain : outdoor && L.day.sun < 0.42 ? ((L.day.hour ?? 18) < 12 ? LAMPS.dawn : LAMPS.ember) : LAMPS.oil, k = outdoor ? Math.round(clamp((L.dark - 0.34) / 0.4) * 16) / 16 : L.dark > 0.5 ? 1 : 0;
  return k <= 0 ? day : k >= 1 ? LAMPS.moon : between(day, LAMPS.moon, k);
}
/** one lamp going down while the other comes up, in 16 steps, each made once */
const dusks = new Map<string, Lamp>();
function between(a: Lamp, b: Lamp, k: number): Lamp {
  const id = `${a.id}~${b.id}${k}`, had = dusks.get(id); if (had) return had;
  const m = (p: string, q: string) => blend(p, q, k), out: Lamp = { id: id as Lamp["id"], glow: a.glow.map((c, i) => m(c, b.glow[i])) as Lamp["glow"], hole: m(a.hole, b.hole), rim: m(a.rim, b.rim), far: m(a.far, b.far), mid: m(a.mid, b.mid), near: m(a.near, b.near), black: m(a.black, b.black), pale: m(a.pale, b.pale), cream: m(a.cream, b.cream), floor: a.floor.map((c, i) => m(c, b.floor[i])) as Lamp["floor"], lean: m(a.lean, b.lean) };
  dusks.set(id, out); return out;
}
export const lampFor = (dark: boolean): Lamp => (dark ? LAMPS.moon : LAMPS.oil);

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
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
