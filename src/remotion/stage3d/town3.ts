import { mix, shade } from "../place/light";
import type { PartUse } from "../place/types";
import { rv, type BCtx, type Builder, type Mold, type Strip } from "./parts3";

/**
 * THE TOWN as a model maker builds it: two- and three-storey houses in strong plaster colours with a roof on each, framed
 * windows (some with the lamp on), a balcony with plants, a striped awning and a signboard over the shop below. The
 * measured blocks of parts3.ts are for a place seen whole; behind people in a tall picture a blank grey slab is all that
 * would be left of them. Metres, base at y 0, like every part.
 */
const WALL = ["#e58a5e", "#4fa8a0", "#e8b647", "#d9748c", "#6f9fd8", "#5fb8b0", "#c98ac0"], ROOF = ["#a8432f", "#2f5f8a", "#7a3f5a", "#3f7a5a", "#c2562f"], CLOTH = ["#d2382d", "#2e8b8b", "#e8a52c", "#3f6fb5", "#8a4fa0"], CREAM = "#fff0cf";
const one = (u: PartUse, k: string, l: readonly string[], not?: string) => { const i = Math.floor(rv(u, k) * l.length) % l.length; return l[i] === not ? l[(i + 1) % l.length] : l[i]; };
/** a window with a thick frame, a sill and a cross; `lit`: the lamp behind it is on */
const pane = (m: Mold, x: number, y: number, z: number, w: number, h: number, frame: string, lit: boolean, night: boolean) => { m.box(w + 0.3, h + 0.3, 0.16, frame, x, y - 0.15, z); m.box(w, h, 0.12, lit ? "#ffd37a" : night ? "#33407a" : "#8fd0e0", x, y, z + 0.08, { glow: lit }); m.box(0.09, h, 0.1, frame, x, y, z + 0.14); m.box(w, 0.09, 0.1, frame, x, y + h * 0.5, z + 0.14); m.box(w + 0.46, 0.13, 0.36, shade(frame, -0.1), x, y - 0.24, z + 0.1); };
/** an awning of rolled strips, and what stands under it */
const awning = (m: Mold, x: number, y: number, z: number, w: number, col: string) => { const n = Math.max(4, Math.round(w / 0.46)); for (let i = 0; i < n; i++) m.box(w / n + 0.01, 0.16, 1.25, i % 2 ? CREAM : col, x - w / 2 + ((i + 0.5) * w) / n, y, z + 0.5, { rx: 0.42 }); };
const sign = (m: Mold, x: number, y: number, z: number, w: number, col: string, v: number) => { m.box(w, 0.72, 0.18, col, x, y, z); m.box(w * 0.92, 0.5, 0.1, shade(col, 0.16), x, y + 0.11, z + 0.08); for (let i = 0; i < 4; i++) m.box(w * (0.1 + ((v * 7 + i * 3) % 3) * 0.035), 0.16, 0.08, CREAM, x - w * 0.33 + i * w * 0.22, y + 0.28, z + 0.14); };
const shopfront = (m: Mold, u: PartUse, c: BCtx, x: number, w: number, z: number, k: string) => {
  const col = one(u, `aw${k}`, CLOTH); m.box(w, 2.3, 0.14, "#4a3040", x, 0.1, z); m.box(w * 0.9, 1.0, 0.1, c.night ? "#ffcf80" : "#c98a52", x, 1.2, z + 0.06, { glow: c.night }); m.box(w * 1.02, 0.85, 0.7, "#a5623a", x, 0, z + 0.3);
  for (let i = 0; i < 4; i++) m.ball(0.21, ["#e8a52c", "#d2382d", "#7ab040", "#f0d060"][(i + Math.floor(rv(u, k) * 4)) % 4], x - w * 0.34 + i * w * 0.23, 0.98, z + 0.36);
  awning(m, x, 2.45, z, w * 1.12, col); sign(m, x, 3.02, z, w * 1.0, one(u, `sg${k}`, ["#2f6fb0", "#2f8f5b", "#b8433a", "#7a4fa0"], col), rv(u, `t${k}`));
};
const house: Builder = (m, u, c) => {
  const floors = 2 + Math.floor(rv(u, "f") * 1.99), w = 5 + rv(u, "w") * 1.4, d = 4, col = one(u, "col", WALL), trim = one(u, "tr", ["#fff0cf", "#7a4030", "#2f5f6a", "#f4d9a0"]), G = 3.9, F = 2.7, top = G + (floors - 1) * F, z = d / 2;
  m.box(w, top, d, col); m.box(w + 0.16, 0.4, d + 0.16, shade(col, -0.22)); m.box(w + 0.3, 0.24, d + 0.3, trim, 0, G - 0.12, 0);
  shopfront(m, u, c, -w * 0.13, w * 0.6, z, "a"); m.box(w * 0.2, 2.2, 0.2, one(u, "dr", ROOF), w * 0.35, 0, z); m.ball(0.08, "#ffd060", w * 0.4, 1.1, z + 0.14);
  for (let f = 1; f < floors; f++) {
    const y = G + (f - 1) * F + 0.75; for (let k = 0; k < 2; k++) pane(m, (k - 0.5) * w * 0.5, y, z, 1.05, 1.25, trim, rv(u, `l${f}${k}`) < (c.night ? 0.75 : 0.3), c.night);
    if (rv(u, `b${f}`) > 0.4) { const x = (rv(u, `bx${f}`) > 0.5 ? 0.25 : -0.25) * w; m.box(2, 0.18, 0.9, trim, x, y - 0.6, z + 0.4); for (let i = 0; i < 6; i++) m.cyl(0.05, 0.05, 0.55, trim, x - 0.86 + i * 0.345, y - 0.45, z + 0.78); m.box(2, 0.12, 0.14, trim, x, y + 0.08, z + 0.78); for (const s of [-1, 1]) { m.cyl(0.17, 0.12, 0.24, "#c2562f", x + s * 0.6, y - 0.42, z + 0.42); m.ball(0.28, "#5fa650", x + s * 0.6, y, z + 0.42); } }
  }
  if (rv(u, "rf") > 0.4) m.gable(w + 0.8, d + 0.9, 1.7, one(u, "ro", ROOF), 0, top, 0); else { m.box(w + 0.36, 0.55, d + 0.36, shade(col, -0.16), 0, top, 0); m.cyl(0.65, 0.7, 1.1, one(u, "ro", ROOF), w * 0.24, top + 0.5, 0); m.stick([-w * 0.4, top + 0.5, 0.6], [-w * 0.4, top + 1.6, 0.6], 0.05, "#7a4030"); m.stick([w * 0.05, top + 0.5, 0.6], [w * 0.05, top + 1.6, 0.6], 0.05, "#7a4030"); m.stick([-w * 0.4, top + 1.5, 0.6], [w * 0.05, top + 1.5, 0.6], 0.03, "#7a4030"); for (let i = 0; i < 3; i++) m.box(0.42, 0.6, 0.08, CLOTH[(i * 2 + Math.floor(rv(u, "ln") * 5)) % 5], -w * 0.32 + i * 0.62, top + 0.88, 0.6); }
};
const shops: Builder = (m, u, c) => { for (let i = 0; i < 3; i++) { const x = (i - 1) * 3.1, q = { ...u, v: (u.v * 7 + i * 0.317) % 1 }, h = 3.95 + (i % 2) * 0.35, col = one(q, "col", WALL); m.box(3.04, h, 3, col, x, 0, 0); shopfront(m, q, c, x, 2.5, 1.5, `${i}`); if (i % 2) m.gable(3.4, 3.7, 1.1, one(q, "ro", ROOF), x, h, 0); else m.box(3.2, 0.34, 3.2, shade(col, -0.2), x, h, 0); } };
/** the town far off: a row of small coloured houses, roofs, a tank, a few lamps on */
const town = (high: number): Strip => (m, u, c, span) => {
  const n = 20; for (let i = 0; i < n; i++) {
    const w = (span / n) * (0.82 + rv(u, `w${i}`) * 0.3), x = -span / 2 + (i + 0.5) * (span / n), h = 6.5 + rv(u, `h${i}`) * high, z = (i % 2) * -4, col = mix(one(u, `c${i}`, WALL), i % 2 ? c.plan.pal.farA : c.plan.pal.farB, 0.24);
    m.box(w, h, 4, col, x, 0, z); if (rv(u, `r${i}`) > 0.45) m.gable(w + 0.8, 5, 2.2, mix(one(u, `o${i}`, ROOF), c.plan.pal.farA, 0.2), x, h, z); else { m.box(w + 0.5, 0.7, 4.4, shade(col, -0.16), x, h, z); m.cyl(0.8, 0.9, 1.4, shade(col, -0.3), x + w * 0.2, h + 0.6, z); }
    for (let f = 0; f < Math.floor((h - 1.6) / 2.6); f++) for (let k = 0; k < 2; k++) { const lit = rv(u, `n${i}.${f}.${k}`) < (c.night ? 0.6 : 0.24); m.box(1.15, 1.35, 0.3, lit ? "#ffd890" : c.night ? "#2f3c70" : mix("#fff4dc", col, 0.25), x + (k - 0.5) * w * 0.46, 1.5 + f * 2.6, z + 2.05, { glow: lit }); }
  }
};
export const TOWN: Record<string, Builder> = { apartment: house, old_facade: house, glass_tower: house, shop_row: shops };
export const TOWN_FAR: Record<string, Strip> = { skyline_modern: town(11), skyline_old: town(6), skyline_domes: (m, u, c, span) => { town(5)(m, u, c, span); for (const x of [-24, 13]) { m.box(9, 9, 6, "#d8c8a0", x, 0, -9); m.ball(4, "#4fa8a0", x, 9.4, -9); m.cone(0.4, 2.2, "#e8b647", x, 13, -9); for (const s of [-6, 6]) { m.cyl(0.8, 0.9, 12.5, "#e8dcc0", x + s, 0, -9); m.cone(1.1, 2.2, "#4fa8a0", x + s, 12.5, -9); } } }, skyline_colonial: town(7) };
