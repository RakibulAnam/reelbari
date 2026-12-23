import { shade } from "../place/light";
import { rv, type Builder } from "./parts3";

/** WHAT MAKES A VILLAGE KITCHEN and a flat roof look lived in: a stove that burns, a shelf of pots, a clothesline, a parapet. Metres, base at y 0. */
const CLAY = "#a8623c", TIN = "#b9c0c8", CLOTH = ["#d2382d", "#2e8b8b", "#e8b13c", "#3f6fb5", "#f0e6d2", "#b0568f"];
/** a double clay stove with fire in its mouth, a pot steaming on it and firewood beside it */
const chula: Builder = (m, _u, c) => {
  const mud = shade(c.plan.pal.mud ?? CLAY, -0.05); m.box(1.5, 0.42, 0.8, mud); m.cyl(0.36, 0.42, 0.16, shade(mud, 0.08), -0.36, 0.4, 0); m.cyl(0.36, 0.42, 0.16, shade(mud, 0.08), 0.4, 0.4, 0);
  for (const x of [-0.36, 0.4]) { m.box(0.44, 0.3, 0.06, "#1b0f10", x, 0.04, 0.39); for (let i = 0; i < 3; i++) m.cone(0.09, 0.24 - (i % 2) * 0.07, i === 1 ? "#ffd84a" : "#ff8a2a", x - 0.11 + i * 0.11, 0.06, 0.45, { glow: true }); }
  m.ball(0.36, "#4a4650", -0.36, 0.78, 0, { sy: 0.8 }); m.cyl(0.3, 0.26, 0.1, TIN, -0.36, 1.0, 0); m.cyl(0.32, 0.22, 0.24, TIN, 0.4, 0.56, 0); m.stick([0.62, 0.72, 0.1], [0.98, 1.06, 0.2], 0.03, "#8a5a34");
  for (let i = 0; i < 4; i++) m.stick([-0.6 + i * 0.12, 0.06 + (i % 2) * 0.1, 0.5], [-1.15 + i * 0.1, 0.08 + (i % 2) * 0.1, 0.72], 0.05, i % 2 ? "#8a5a34" : "#6e4428");
};
/** two boards on the wall with pots, jars and a lit lantern on a nail */
const shelf: Builder = (m, u, c) => {
  for (const y of [0, 0.72]) { m.box(2.3, 0.08, 0.42, "#8a5a34", 0, y, 0.2); for (const x of [-0.9, 0.9]) m.box(0.08, 0.24, 0.3, "#6e4428", x, y - 0.22, 0.15); }
  for (let i = 0; i < 5; i++) { const x = -0.86 + i * 0.43, k = Math.floor(rv(u, `p${i}`) * 4); if (k === 0) { m.ball(0.19, CLAY, x, 0.24, 0.2); m.cyl(0.13, 0.11, 0.08, shade(CLAY, -0.12), x, 0.38, 0.2); } else if (k === 1) m.cyl(0.16, 0.16, 0.34, "#d8a53a", x, 0.08, 0.2); else if (k === 2) { m.cyl(0.19, 0.14, 0.24, TIN, x, 0.08, 0.2); } else { m.cyl(0.12, 0.12, 0.36, "#8fc0b0", x, 0.08, 0.2); m.cyl(0.13, 0.13, 0.06, "#c8432f", x, 0.44, 0.2); } }
  for (let i = 0; i < 4; i++) m.cyl(0.2, 0.2, 0.05, i % 2 ? TIN : "#e8dcc0", -0.7 + i * 0.46, 0.98, 0.1, { rx: 1.35 });
  // the lantern hangs from the upper board
  m.stick([1.02, 0.7, 0.36], [1.02, 0.5, 0.4], 0.015, "#3a3038"); m.cyl(0.08, 0.12, 0.08, "#b8432f", 1.02, 0.42, 0.4); m.cyl(0.1, 0.1, 0.24, c.night ? "#ffd070" : "#f0e2b8", 1.02, 0.18, 0.4, { glow: c.night }); m.cyl(0.13, 0.14, 0.08, "#b8432f", 1.02, 0.1, 0.4);
};
/** washing between two poles: shirts, a sari, a lungi, each with a fold in it */
const washing: Builder = (m, u) => {
  for (const x of [-2.1, 2.1]) { m.cyl(0.05, 0.06, 2.3, "#8a5a34", x, 0, 0); m.stick([x - 0.3, 2.2, 0], [x + 0.3, 2.2, 0], 0.035, "#8a5a34"); } m.stick([-2.1, 2.2, 0], [2.1, 2.2, 0], 0.02, "#e8dcc0");
  for (let i = 0; i < 5; i++) { const c = CLOTH[Math.floor(rv(u, `c${i}`) * CLOTH.length) % CLOTH.length], x = -1.6 + i * 0.8, long = i % 2 ? 1.25 : 0.8; for (let k = 0; k < 4; k++) m.box(0.165, long, 0.05, k % 2 ? shade(c, -0.14) : c, x - 0.25 + k * 0.165, 2.2 - long, k % 2 ? 0.03 : 0); if (!(i % 2)) for (const s of [-1, 1]) m.box(0.2, 0.32, 0.05, shade(c, -0.08), x + s * 0.4, 1.84, 0, { rz: s * 0.5 }); }
  return { sway: 0.02 };
};
/** the wall round a flat roof: panels between posts, a coping, a pipe along its foot */
const parapet: Builder = (m, _u, c) => { const p = shade(c.plan.pal.plaster?.[0] ?? "#d8c8a8", -0.04); for (let i = 0; i < 12; i++) { const x = -11 + i * 2; m.box(1.8, 0.78, 0.2, i % 2 ? p : shade(p, -0.05), x, 0, 0); m.box(0.26, 1.0, 0.34, shade(p, -0.14), x + 1, 0, 0); } m.box(24, 0.12, 0.42, shade(p, 0.1), 0, 0.78, 0); m.stick([-12, 0.16, 0.3], [12, 0.16, 0.3], 0.07, "#6a8fa8"); m.stick([3.2, 0.16, 0.3], [3.2, 1.3, 0.3], 0.07, "#6a8fa8"); m.stick([3.2, 1.3, 0.3], [4.2, 1.3, 0.3], 0.07, "#6a8fa8"); };
/** a shop's wall: four boards full of jars, tins, packets and bundles; at night a few of the jars shine from inside. One of a kind on each board, never a gap to see the wall through */
const goods: Builder = (m, u, c) => {
  const w = c.plan.pal.wood, d = shade(w, -0.25), P = ["#d2382d", "#e8b13c", "#2e8b8b", "#3f6fb5", "#7ab040", "#b0568f", "#f0e6d2"], hue = (k: string) => P[Math.floor(rv(u, k) * P.length) % P.length];
  m.box(2.16, 2.0, 0.05, shade(w, -0.42), 0, 0, 0); for (const x of [-1.08, 0, 1.08]) m.box(0.07, 2.06, 0.4, d, x, 0, 0.18); for (let k = 0; k < 5; k++) m.box(2.2, 0.055, 0.42, k === 4 ? shade(w, 0.08) : w, 0, k * 0.5, 0.19);
  for (let k = 0; k < 4; k++) for (let s = 0; s < 2; s++) { const y = k * 0.5 + 0.055, x0 = s ? 0.05 : -1.03, kind = Math.floor(rv(u, `s${k}${s}`) * 5 + k + s * 2) % 5;
    if (kind === 0) for (let i = 0; i < 3; i++) { const g = c.night && i !== 1, h = ["#7fffc0", "#ffc860", "#c89aff"][(k + s + i) % 3], x = x0 + 0.18 + i * 0.32; m.cyl(0.12, 0.12, 0.28, g ? h : ["#9fd8c8", "#e8b860", "#c8a8d8"][(k + s + i) % 3], x, y, 0.22, { glow: g }); m.cyl(0.1, 0.11, 0.07, hue(`l${k}${s}${i}`), x, y + 0.28, 0.22); }
    else if (kind === 1) for (let i = 0; i < 4; i++) { m.box(0.19, 0.3 + (i % 2) * 0.05, 0.2, hue(`b${k}${s}${i}`), x0 + 0.13 + i * 0.24, y, 0.2); m.box(0.12, 0.1, 0.21, "#f4ead6", x0 + 0.13 + i * 0.24, y + 0.12, 0.201); }
    else if (kind === 2) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) m.cyl(0.13, 0.13, 0.17, (i + j) % 2 ? hue(`t${k}${s}`) : TIN, x0 + 0.17 + i * 0.32, y + j * 0.175, 0.2);
    else if (kind === 3) for (let i = 0; i < 6; i++) m.box(0.11, 0.26 + rv(u, `h${k}${s}${i}`) * 0.12, 0.24, hue(`k${k}${s}${i}`), x0 + 0.1 + i * 0.145, y, 0.2, i === 5 ? { rz: 0.22 } : {});
    else for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - (i === 1 ? 1 : 0); j++) m.box(0.29, 0.1, 0.28, j % 2 ? hue(`f${k}${s}${i}`) : shade(hue(`f${k}${s}${i}`), 0.2), x0 + 0.17 + i * 0.32, y + j * 0.108, 0.2); }
  for (const [x, col] of [[-0.8, "#a8623c"], [-0.3, "#b9c0c8"], [0.35, "#a8623c"], [0.82, "#d8a53a"]] as const) { m.ball(0.17, col, x, 2.2, 0.18); m.cyl(0.1, 0.12, 0.08, shade(col, -0.15), x, 2.32, 0.18); }
};
/** the counter: panels in front, a glass box of sweets, jars and an old pair of scales on top */
const counter: Builder = (m, _u, c) => {
  const w = c.plan.pal.wood; m.box(2.3, 0.92, 0.7, shade(w, -0.12), 0, 0, 0); for (let i = 0; i < 4; i++) m.box(0.46, 0.62, 0.05, shade(w, 0.1), -0.84 + i * 0.56, 0.14, 0.36); m.box(2.44, 0.09, 0.84, shade(w, 0.2), 0, 0.92, 0);
  for (const [i, h] of ["#e8b040", "#d24a3a", "#7ab040"].entries()) { m.cyl(0.13, 0.13, 0.3, h, -0.96 + i * 0.32, 1.01, -0.08); m.cyl(0.12, 0.13, 0.07, "#c8432f", -0.96 + i * 0.32, 1.31, -0.08); }
  m.box(0.3, 0.05, 0.22, "#4a4650", 0.55, 1.01, 0); m.stick([0.55, 1.04, 0], [0.55, 1.5, 0], 0.025, "#d8a53a"); m.stick([0.22, 1.46, 0], [0.88, 1.5, 0], 0.022, "#d8a53a"); for (const x of [0.22, 0.88]) { m.stick([x, 1.48, 0], [x, 1.24, 0], 0.012, "#8a5a34"); m.cyl(0.15, 0.09, 0.05, "#d8a53a", x, 1.19, 0); }
};
/** strips of packets from the ceiling, as every small shop has them. Stage units, hung from y 0 */
const strings: Builder = (m) => { const P = ["#d2382d", "#e8b13c", "#2e8b8b", "#3f6fb5", "#7ab040", "#b0568f"]; m.box(10.4, 0.12, 0.12, "#5a3a28", 0, 0, 0); for (let i = 0; i < 9; i++) { const x = -4.7 + i * 1.17, n = 3 + ((i * 5) % 3); if (i === 4) continue; m.box(0.03, 0.3 + n * 0.42, 0.03, "#e8dcc0", x, -0.3 - n * 0.42, 0); for (let j = 0; j < n; j++) { m.box(0.42, 0.36, 0.08, P[i % 6], x, -0.62 - j * 0.42, 0.04); m.box(0.26, 0.1, 0.09, "#f4ead6", x, -0.5 - j * 0.42, 0.045); } } };
/** old webs across the two upper corners of a room */
const webs: Builder = (m) => { for (const s of [-1, 1]) { const X = s * 5.6, P = (a: number, r: number): [number, number, number] => [X - s * Math.cos(a) * r, 0.3 - Math.sin(a) * r, 0.1]; for (let i = 0; i < 5; i++) m.stick([X, 0.3, 0.1], P(0.05 + i * 0.36, 3.1 - (i % 2) * 0.5), 0.022, "#c9c6d8"); for (const r of [0.8, 1.5, 2.2]) for (let i = 0; i < 4; i++) m.stick(P(0.05 + i * 0.36, r), P(0.05 + (i + 1) * 0.36, r), 0.017, "#aeabc4"); } };
export const HOME: Record<string, Builder> = { shelf_wall: goods, counter_shop: counter, shop_strings: strings, web_corners: webs,  clay_chula: chula, shelf_pots: shelf, clothesline: washing, parapet };
