import * as THREE from "three";
import { bareOf, type Bare } from "../place/bare";
import { GONE_OUT, INK, eachThing, setThing, shines, type SetThing } from "../place/things";
import { ANY_BARE } from "../place/recipes";
import type { PlacePlan } from "../place/types";
import type { Builder, Mold, Strip } from "./parts3";
import type { Paving } from "./surface3";

/**
 * DESCRIBED PLACES in 3D (place/bare.ts, place/things.ts): every thing built from its solids, and what a place's ground, sky
 * and horizon are when its id says so. Nothing is added that the id does not say: no hill behind the moon, no treeline on a sea bed.
 */
const RAD = Math.PI / 180;
/** a ball for what only stands far off: a stand has hundreds of heads, and in a look's own balls they cost more than everybody in the picture */
const DOT = new THREE.SphereGeometry(1, 6, 4).toNonIndexed();
/** the lamps of the place that is being built are out (setting3) */
let lampsOut = false;
export const setLampsOut = (v: boolean): void => { lampsOut = v; };
function put(m: Mold, t: SetThing, ox = 0, k = 1, far = false) {
  for (const q of t.solids) {
    const lit = shines(q.c), col = lit && lampsOut ? GONE_OUT : INK[q.c] ?? q.c, x = ox + q.x * k, y = q.y * k, z = q.z * k, w = q.w * k, h = q.h * k, d = Math.max(0.03, q.d * k), f = { rz: -q.r * RAD, glow: lit && !lampsOut };
    if (q.s === "l") { m.stick([x, y, z], [ox + w, h, z], Math.max(0.02, d / 2), col); continue; }
    if (far && (q.s === "o" || q.s === "e") && Math.max(w, h) < 1.8) { m.add(DOT, col, x, y, z, { ...f, sx: w / 2, sy: h / 2, sz: q.s === "e" ? Math.max(0.05, d * 0.7) : d / 2 }); continue; }
    if (q.s === "o") { m.ball(1, col, x, y, z, { ...f, sx: w / 2, sy: h / 2, sz: d / 2 }); continue; }
    if (q.s === "e") { m.ball(1, col, x, y, z, { ...f, sx: w / 2, sy: h / 2, sz: Math.max(0.05, d * 0.7) }); continue; }
    if (q.s === "d") { m.dome(w / 2, col, x, y, z, { ...f, sy: h / (w / 2) }); continue; }
    // (a turned board turns about its middle, as it is drawn)
    const px = q.r ? x - Math.sin(-f.rz) * (h / 2) : x, py = q.r ? y + (h / 2) * (1 - Math.cos(f.rz)) : y;
    if (q.s === "g") m.gable(w, d, h, col, px, py, z, f);
    else if (q.s === "k") { if (h < 0) m.cone(w / 2, -h, col, x, y, z, { ...f, rz: Math.PI }); else m.cone(w / 2, h, col, x, y, z, f); }
    else if (q.s === "c") m.cyl(d / 2, w / 2, h, col, x, y, z, f);
    else m.box(w, h, d, col, px, py, z, f);
  }
}
/** a row of the same thing from side to side, `span` long */
const row = (t: SetThing, k: number): Strip => (m, _u, _c, span) => { const step = t.w * k, n = Math.min(12, Math.ceil(span / step)); /* (what goes from end to end of the thing, a step, a roof, is one long piece) */ const long = t.solids.filter((q) => q.s === "b" && !q.r && q.w >= t.w * 0.98), rest = { ...t, solids: t.solids.filter((q) => !long.includes(q)) };
  put(m, { ...t, solids: long.map((q) => ({ ...q, w: q.w * n })) }, 0, k, true); for (let i = 0; i < n; i++) put(m, rest, (i - (n - 1) / 2) * step, k, true); };
export const SET: Record<string, Builder> = {}, SET_FAR: Record<string, Strip> = {}, SET_HUNG = new Set<string>();
/** what is seen again to the left and the right of a place: houses and trees, never a second rocket */
export const GOES_ON = /^(?:house|terrace|flats|shopfront|office_block|hedge|reef|boulder|stands|crates|coral|dune|iceberg)$|tree$|pine$|^palm$/;
eachThing((id) => { const t = setThing(id)!; if (t.tags.includes("bridge") && t.band === "T") SET[id] = (m, u, c) => { row(t, 1)(m, u, c, 60); return undefined as never; }; else if (t.band === "T") SET_FAR[id] = row(t, id === "stands" ? 1.9 : 1.6); else SET[id] = (m) => put(m, t); if (/[HC]/.test(t.band)) SET_HUNG.add(id); });
/** a row that stands against a room's wall, `w` metres of it */
export const wallRow = (m: Mold, id: string, w: number) => { const t = setThing(id)!, n = Math.ceil(w / t.w); for (let i = 0; i < n; i++) put(m, t, (i - (n - 1) / 2) * t.w); };

export type Land = { col: string; paving: Paving; dress: "none" | "stones" | "grass"; /** what shines or ripples under them */ on: "ground" | "water" | null; hills: "none" | "hills" | "mountains"; sea: boolean; sky: "day" | "stars" | "deep" | "clouds" };
const LAND: Record<Bare["ground"], [string | null, Paving, Land["dress"]]> = {
  earth: [null, "plain", "stones"], grass: [null, "plain", "grass"], sand: [null, "plain", "stones"], rust: [null, "plain", "stones"], rock: [null, "plain", "stones"], snow: ["#eef3fa", "plain", "none"], ice: ["#cfe6f2", "plain", "none"], road: ["#6d6a78", "plain", "none"],
  tiles: ["#c9bfae", "tiles", "none"], planks: ["#a5703a", "planks", "none"], metal: ["#98a2ae", "tiles", "none"], water: ["#3f9cc4", "plain", "none"], cloud: ["#f4f6fb", "plain", "none"], none: [null, "plain", "none"],
};
/** the ground, the sky and the horizon a described place has; null: a composed one */
export function landOf(plan: PlacePlan | null): Land | null {
  const b = plan && (bareOf(plan.recipe) ?? ANY_BARE[plan.recipe.split("~")[0]]); if (!b || !plan.outdoor) return null; const [col, paving, dress] = LAND[b.ground];
  return { col: col ?? (b.ground === "grass" ? plan.pal.ground2 : plan.pal.ground), paving, dress, on: b.ground === "none" ? null : b.ground === "water" ? "water" : "ground", hills: b.horizon === "hills" || b.horizon === "mountains" ? b.horizon : "none", sea: b.horizon === "sea", sky: b.night || b.shell === "void" ? "stars" : b.horizon === "none" ? "deep" : b.ground === "cloud" ? "clouds" : "day" };
}
