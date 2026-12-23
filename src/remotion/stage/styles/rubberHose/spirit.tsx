import React from "react";
import type { P2, Recipe } from "../../../recipe";
import type { Fig } from "../figure";
import { INK, blend, line } from "./ink";

/**
 * Somebody who is not made of flesh: of rain, light, smoke or fire, or a ghost. The recipe's words say so, and then the
 * whole body is of that stuff: one pale colour a little see-through, a gown that ends in drops instead of legs, long hair
 * that keeps flowing, a glow of flat rings round it. They act with the same bones as everybody else.
 */
const f1 = (v: number) => v.toFixed(1);
export type Look = { /** the body */ skin: string; gown: string; hair: string; light: string; /** things that rise or fall in it */ up: 1 | -1 };
const LOOKS: Record<string, Look> = {
  water: { skin: "#f3fffb", gown: "#c6f0ee", hair: "#6fc0cd", light: "#e2fffa", up: 1 },
  light: { skin: "#fff3c8", gown: "#fbe08c", hair: "#eeb54c", light: "#fff0ad", up: -1 },
  smoke: { skin: "#e2ddd3", gown: "#c4bdb1", hair: "#8f887f", light: "#ece6da", up: -1 },
  fire: { skin: "#ffe0a0", gown: "#f3a64c", hair: "#d95f32", light: "#ffd27a", up: -1 },
  ghost: { skin: "#eef3ea", gown: "#d5e3da", hair: "#8fa9a4", light: "#eaf6ee", up: -1 },
};
export const OWN: ReadonlySet<string> = new Set(Object.values(LOOKS).flatMap((l) => [l.skin, l.gown, l.hair]));
const STUFF: [RegExp, keyof typeof LOOKS][] = [[/rain|water|drops?|mist|dew|river|wave|tears|snow|ice/, "water"], [/light|stars?|sun|moon|gold/, "light"], [/smoke|fog|cloud|wind|dust|steam|shadow/, "smoke"], [/fire|flames?|ember/, "fire"]];
const seen = new WeakMap<Recipe, { recipe: Recipe; look: Look } | null>();
/** what a body is made of, and its recipe in that stuff; null: flesh and cloth */
export function spiritOf(r: Recipe): { recipe: Recipe; look: Look } | null {
  const had = seen.get(r); if (had !== undefined) return had; let out: { recipe: Recipe; look: Look } | null = null;
  const says = r.says.toLowerCase(), of = /\b(?:made|formed|built|woven|shaped|born)\s+(?:up\s+)?(?:entirely\s+|only\s+|out\s+)?(?:of|from|by)\s+((?:[a-z-]+\s*){1,4})/.exec(says)?.[1], kind = of ? STUFF.find(([re]) => re.test(of))?.[1] : /\b(?:ghost|spirit|phantom|apparition)\b/.test(says) ? "ghost" : undefined;
  if (kind && r.plan === "biped") {
    const look = LOOKS[kind], long = r.hair.style !== "none" && r.hair.style !== "bald", recipe: Recipe = { ...r, hair: { ...r.hair, color: look.hair, style: long && !/short|bob|crop/.test(r.hair.style) ? "crop" : r.hair.style }, colors: { ...r.colors, skin: look.skin, second: look.skin, pattern: "none" }, garments: [{ what: "gown", slot: "full", shape: "flared", color: look.gown, pattern: "none", length: 0.9, flare: 0.45, sleeve: 0.55, parts: [] } as unknown as Recipe["garments"][number]], face: { ...r.face, nose: { ...r.face.nose, color: undefined } } };
    out = { recipe, look };
  }
  seen.set(r, out); return out;
}
/** the glow round it, one soft disc that breathes slowly */
export const Aura: React.FC<{ fig: Fig; look: Look; sec: number }> = ({ fig, look, sec }) => {
  const id = `aura${React.useId().replace(/[^\w]/g, "")}`, h = -fig.head.y + fig.head.r, k = 1 + 0.04 * Math.sin(sec * 1.6), c = blend(look.light, "#ffffff", 0.5);
  return <g><defs><radialGradient id={id}><stop offset="0.35" stopColor={c} stopOpacity={0.96} /><stop offset="0.7" stopColor={c} stopOpacity={0.55} /><stop offset="1" stopColor={c} stopOpacity={0} /></radialGradient></defs><ellipse cx={f1(fig.head.x * 0.5)} cy={f1(-h * 0.55)} rx={f1(h * 0.6 * k)} ry={f1(h * 0.82 * k)} fill={`url(#${id})`} /></g>;
};
/** long hair behind the head, three waves of it, always in a slow current; the figure looks to the right */
export const Tresses: React.FC<{ fig: Fig; look: Look; sec: number; w: number }> = ({ fig, look, sec, w }) => {
  const { x, y, r } = fig.head, H = -y + r, L = H * 0.62;
  const lock = (i: number) => { const x0 = x - r * (0.2 + i * 0.3), y0 = y - r * (0.72 - i * 0.26), len = L * (1 - i * 0.12), a: P2[] = [], b: P2[] = [], n = 14; for (let j = 0; j <= n; j++) { const t = j / n, s = Math.sin(t * 8.4 - sec * 1.9 - i * 0.7) * r * 0.62 * Math.min(1, t * 2.2), cx = x0 - r * 0.62 * Math.sin(t * 1.9) - i * r * 0.12 * t + s, cy = y0 + len * t, q = r * (0.62 * (1 - t) ** 0.62 + 0.03); a.push([cx - q, cy]); b.push([cx + q * 0.9, cy + q * 0.3]); } const all = [...a, ...b.reverse()]; return `M${all.map((p) => `${f1(p[0])} ${f1(p[1])}`).join("L")}Z`; };
  return <g>{[2, 1, 0].map((i) => <path key={i} d={lock(i)} fill={look.hair} stroke={INK} strokeWidth={w * 0.8} strokeLinejoin="round" />)}</g>;
};
const DROP = "M0 -1.5C0.5 -0.6 0.86 -0.2 0.86 0.28C0.86 0.78 0.46 1.1 0 1.1C-0.46 1.1 -0.86 0.78 -0.86 0.28C-0.86 -0.2 -0.5 -0.6 0 -1.5Z";
/** drops that run through the gown, and the hem that ends in them */
export const Drip: React.FC<{ line: P2[][]; look: Look; sec: number; w: number; hem: boolean }> = ({ line: ls, look, sec, w, hem }) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const l of ls) for (const [x, y] of l) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const W = x1 - x0, h = y1 - y0, n = 7, d = (x: number, y: number, s: number, o: number, k: string, ink: boolean) => <path key={k} d={DROP} transform={`translate(${f1(x)} ${f1(y)}) scale(${s.toFixed(2)})`} fill={ink ? look.gown : look.skin} opacity={o} {...(ink ? { stroke: INK, strokeWidth: (w * 0.8) / s } : {})} />;
  return (
    <g>
      {[...Array(6)].map((_, i) => { const u = (((sec * 0.42 * look.up + i * 0.37) % 1) + 1) % 1; return d(x0 + W * (0.2 + 0.6 * ((i * 0.618) % 1)), y0 + h * (0.1 + 0.8 * u), W * 0.028, 0.95 * Math.sin(u * Math.PI), `r${i}`, false); })}
      {hem ? <g>{[...Array(n)].map((_, i) => { const u = (((sec * 0.55 + i * 0.29) % 1) + 1) % 1; return d(x0 + W * ((i + 0.5) / n), y1 + W * 0.05 + u * W * 0.2, W * 0.05 * (1 - u * 0.4), 1 - u * u, `f${i}`, true); })}{[...Array(n)].map((_, i) => d(x0 + (W * (i + 0.5)) / n, y1 - W * 0.01 + Math.sin(sec * 3 + i * 1.7) * W * 0.012, W * 0.078, 1, `h${i}`, true))}<path d={`M${f1(x0 + W * 0.06)} ${f1(y1 - W * 0.16)}H${f1(x1 - W * 0.06)}V${f1(y1 - W * 0.01)}H${f1(x0 + W * 0.06)}Z`} fill={look.gown} stroke={look.gown} strokeWidth={5} /></g> : null}
      {hem ? <path d={`M${f1(x0 + W * 0.3)} ${f1(y0 + h * 0.35)}q${f1(-W * 0.05)} ${f1(h * 0.25)} ${f1(W * 0.01)} ${f1(h * 0.42)}M${f1(x0 + W * 0.62)} ${f1(y0 + h * 0.3)}q${f1(W * 0.05)} ${f1(h * 0.28)} ${f1(-W * 0.005)} ${f1(h * 0.5)}`} {...line(w * 0.6, look.skin)} /> : null}
    </g>
  );
};
