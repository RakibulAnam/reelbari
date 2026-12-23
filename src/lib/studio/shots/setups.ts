import type { Carrier, Purpose, SetupId } from "../../../remotion/stage/cam";
import type { AngleClass, DirectorProfile, Projection, Signature, SizeClass } from "../../looks/direction/types";
import type { Facts } from "./facts";

/**
 * The set-ups every style may use (its profile says which it never does). Angles in degrees, fov vertical, share = the
 * subject's height / the picture's. serves 0..1: how well it shows a purpose; under .6 it does not cover a must. min: seconds.
 */
export type SetupDef = {
  id: SetupId; size: SizeClass; angle: AngleClass; yaw: number; pitch: number; fov: number; share: readonly [number, number];
  serves: Partial<Record<Purpose, number>>; min: number; needs?: Signature["needs"];
};
const S = (id: SetupId, size: SizeClass, angle: AngleClass, [yaw, pitch, fov]: [number, number, number], share: [number, number], serves: SetupDef["serves"], min = 1.2, needs?: SetupDef["needs"]): SetupDef => ({ id, size, angle, yaw, pitch, fov, share, serves, min, ...(needs ? { needs } : {}) });
export const SETUPS: readonly SetupDef[] = [
  S("est-high", "est", "high", [20, 28, 34], [0.14, 0.22], { place: 1, crowd: 0.9, "close-out": 0.8, scale: 0.7, look: 0.6, result: 0.6, hook: 0.5 }, 1.6),
  S("est-side", "est", "profile", [62, 0, 30], [0.14, 0.22], { place: 0.9, crowd: 0.7, "close-out": 0.8, scale: 0.75, look: 0.65, deed: 0.6, hook: 0.5 }, 1.4),
  S("wide-front", "wide", "front", [0, 0, 32], [0.26, 0.34], { hook: 0.5, place: 0.8, deed: 0.7, talk: 0.55, crowd: 0.8, contact: 0.65, thing: 0.6, result: 0.6, "close-out": 0.6 }),
  S("wide-three", "wide", "three", [28, 0, 32], [0.26, 0.34], { hook: 0.6, place: 0.9, deed: 0.85, talk: 0.6, crowd: 0.8, contact: 0.7, thing: 0.62, result: 0.6, "close-out": 0.7 }),
  S("wide-profile", "wide", "profile", [62, 0, 30], [0.26, 0.34], { hook: 0.6, place: 0.75, deed: 0.85, talk: 0.65, look: 0.65, contact: 0.8, thing: 0.65, result: 0.6, "close-out": 0.6 }),
  S("wide-low", "wide", "low", [18, -12, 40], [0.28, 0.36], { hook: 0.8, place: 0.7, deed: 0.9, turn: 0.65, contact: 0.75, scale: 0.75, look: 0.6 }),
  S("wide-through", "wide", "three", [14, 0, 32], [0.26, 0.32], { hook: 0.7, place: 0.8, look: 0.75, listen: 0.6, talk: 0.45, "close-out": 0.5 }, 1.6),
  S("wide-behind", "wide", "behind", [150, 8, 36], [0.26, 0.36], { place: 0.75, look: 0.9, turn: 0.5, "close-out": 0.9 }, 1.5),
  S("two-front", "two", "front", [0, 0, 30], [0.36, 0.44], { talk: 0.7, listen: 0.62, contact: 0.7, thing: 0.7, deed: 0.6, turn: 0.62 }, 1.2, ["two"]),
  S("two-three", "two", "three", [28, 0, 30], [0.36, 0.44], { talk: 0.85, deed: 0.7, contact: 0.85, thing: 0.8, listen: 0.65, result: 0.6, turn: 0.6 }, 1.2, ["two"]),
  S("two-profile", "two", "profile", [62, 0, 30], [0.36, 0.44], { talk: 0.8, contact: 0.95, thing: 0.9, listen: 0.62, turn: 0.62, result: 0.6 }, 1.2, ["two"]),
  S("two-low", "two", "low", [18, -10, 32], [0.34, 0.4], { talk: 0.6, turn: 0.8, contact: 0.8, thing: 0.62 }, 1.2, ["two"]),
  S("two-high", "two", "high", [20, 26, 32], [0.34, 0.4], { talk: 0.55, result: 0.9, listen: 0.62, thing: 0.62, look: 0.6 }, 1.2, ["two"]),
  S("ots", "medium", "three", [46, 3, 34], [0.45, 0.6], { talk: 0.95, listen: 0.9, turn: 0.65 }, 1.1, ["two"]),
  S("full-front", "full", "front", [0, 0, 30], [0.44, 0.56], { hook: 0.6, talk: 0.7, deed: 0.75, listen: 0.65, turn: 0.65, result: 0.65, "close-out": 0.6 }),
  S("full-three", "full", "three", [28, 0, 30], [0.44, 0.56], { talk: 0.8, deed: 0.9, listen: 0.7, result: 0.65, turn: 0.6 }),
  S("full-profile", "full", "profile", [62, 0, 30], [0.44, 0.56], { talk: 0.7, deed: 0.85, listen: 0.65, look: 0.75, turn: 0.65, result: 0.62 }),
  S("full-low", "full", "low", [18, -12, 34], [0.44, 0.56], { hook: 0.8, talk: 0.6, deed: 0.85, turn: 0.9, look: 0.6 }),
  S("full-high", "full", "high", [20, 26, 32], [0.44, 0.56], { result: 0.95, listen: 0.62, look: 0.6, turn: 0.55, "close-out": 0.65 }),
  S("full-behind", "full", "behind", [150, 6, 34], [0.44, 0.56], { look: 0.85, turn: 0.6, "close-out": 0.8, place: 0.5 }),
  S("worm", "full", "low", [10, -24, 46], [0.5, 0.6], { hook: 0.9, turn: 0.95, scale: 0.9, place: 0.6 }),
  S("med-three", "medium", "three", [28, 0, 28], [0.7, 0.9], { talk: 0.85, listen: 0.85, turn: 0.7 }),
  S("close-three", "close", "three", [24, 0, 26], [1.8, 2.2], { turn: 1, listen: 0.95, talk: 0.55 }, 0.9),
  S("insert-hand", "insert", "high", [20, 28, 26], [0.2, 0.3], { hook: 0.8, thing: 1, result: 0.6 }, 0.8, ["thing"]),
  S("insert-pov", "insert", "high", [0, 34, 30], [0.2, 0.3], { thing: 0.95, look: 0.8 }, 0.8, ["thing"]),
  S("top", "wide", "top", [0, 75, 34], [0.14, 0.18], { crowd: 0.9, result: 0.8, place: 0.65, scale: 0.65, deed: 0.5 }, 1.4),
  S("ride-side", "wide", "profile", [62, 0, 32], [0.26, 0.36], { hook: 0.6, ride: 0.9, deed: 0.7, talk: 0.65, listen: 0.6, contact: 0.65, thing: 0.65, place: 0.7, "close-out": 0.62 }, 1.2, ["vehicle"]),
  S("ride-front", "wide", "front", [0, 0, 30], [0.3, 0.4], { hook: 0.55, ride: 0.8, deed: 0.65, talk: 0.7, listen: 0.65, contact: 0.65, thing: 0.65, turn: 0.6, "close-out": 0.6 }, 1.2, ["vehicle"]),
  S("ride-three", "two", "three", [28, 0, 32], [0.32, 0.42], { ride: 0.95, talk: 0.85, listen: 0.65, contact: 0.8, thing: 0.75, turn: 0.62 }, 1.2, ["vehicle"]),
  S("ride-low", "wide", "low", [18, -10, 38], [0.28, 0.38], { hook: 0.8, ride: 0.9, deed: 0.7, turn: 0.65 }, 1.1, ["vehicle"]),
  S("ride-mount", "medium", "three", [40, 0, 36], [0.45, 0.55], { ride: 0.85, talk: 0.85, listen: 0.75, turn: 0.65 }, 1.1, ["vehicle"]),
  S("ride-lead", "wide", "front", [10, 0, 34], [0.25, 0.4], { ride: 0.85, talk: 0.7, deed: 0.7 }, 1.2, ["vehicle"]),
  S("ride-behind", "wide", "behind", [150, 8, 36], [0.25, 0.4], { ride: 0.8, look: 0.75, "close-out": 0.85 }, 1.2, ["vehicle"]),
  S("ride-map", "est", "top", [0, 60, 34], [0.12, 0.2], { ride: 0.8, place: 0.9, "close-out": 0.65 }, 1.3, ["vehicle"]),
  S("track-side", "full", "profile", [62, 0, 32], [0.34, 0.46], { deed: 0.85, talk: 0.7, ride: 0.6 }, 1.2),
  S("track-lead", "full", "front", [10, 0, 32], [0.34, 0.46], { deed: 0.8, talk: 0.8 }, 1.2),
  S("scale", "scale", "low", [14, -8, 44], [0.1, 0.18], { scale: 1, hook: 0.9, look: 0.8, place: 0.8, crowd: 0.7 }, 1.4),
];
/** a set-up of the table by its id; a style's own signature is not in it */
export const setupOf = (id: SetupId): SetupDef | undefined => SETUPS.find((s) => s.id === id);

// ───────────── what a style can choose from ─────────────
/** how near a size is; two steps or more is another picture */
export const RANK: Record<SizeClass, number> = { est: 0, scale: 0, wide: 1, two: 2, full: 2.6, medium: 3.6, close: 5, insert: 5.5 };
export const AIRY: readonly SizeClass[] = ["est", "scale", "wide", "two", "full"];
export const isFlat = (p: Projection): boolean => p === "flat" || p === "drum" || p === "page";
/** a set-up as one style takes it: `own` = one of his signatures; page = a picture of its own on the cloth, the drum or the page */
export type Cand = SetupDef & { own: boolean; page: boolean; max: number; sig?: Signature };

export function sizeOf(v: Signature): SizeClass {
  const s = v.view.share ?? 0.3; if (v.for.includes("thing") && v.needs?.includes("thing")) return "insert";
  return s >= 1 ? "close" : s >= 0.62 ? "medium" : v.view.near?.kind === "shoulder" ? "medium" : s >= 0.44 ? "full" : v.needs?.includes("two") ? "two" : s >= 0.36 ? "full" : s >= 0.24 ? "wide" : "est";
}
export function angleOf(yaw: number, pitch: number): AngleClass { const y = Math.abs(yaw); return pitch >= 55 ? "top" : pitch >= 18 ? "high" : pitch <= -8 ? "low" : y >= 110 ? "behind" : y >= 45 ? "profile" : y >= 12 ? "three" : "front"; }

const kept = new WeakMap<DirectorProfile, Cand[]>();
/** the set-ups this director uses: the table without what he never does and, on a flat page, without angles he has no share for; then his own */
export function candidatesOf(p: DirectorProfile): Cand[] {
  const had = kept.get(p); if (had) return had; const flat = isFlat(p.projection);
  const table = SETUPS.filter((s) => !p.never.includes(s.id) && (!flat || !!p.angles[s.angle])).map((s): Cand => ({ ...s, own: false, page: false, max: s.id === "worm" || s.size === "close" ? 2 : 99,
    fov: p.lens.normal === p.lens.power ? p.lens.normal : s.size === "medium" || s.size === "close" || s.size === "insert" ? p.lens.tender : s.pitch <= -20 || s.size === "scale" ? p.lens.power : s.fov >= 38 ? (p.lens.normal + p.lens.power) / 2 : p.lens.normal }));
  const own = p.signatures.map((g): Cand => { const v = g.view, yaw = v.yaw ?? 0, pitch = v.pitch ?? 0, share = v.share ?? 0.3, size = sizeOf(g);
    return { id: g.id, size, angle: angleOf(yaw, pitch), yaw, pitch, fov: v.fov ?? p.lens.normal, share: [share * 0.85, share], serves: Object.fromEntries(g.for.map((x, k) => [x, k ? 0.88 : 0.96])), min: size === "insert" || size === "close" ? 0.9 : 1.1, ...(g.needs ? { needs: g.needs } : {}), own: true, page: flat, max: g.max, sig: g }; });
  const all = [...table, ...own]; kept.set(p, all); return all;
}
/** what the set-up needs is there. people: how many can be framed now */
export function hasNeeds(c: Pick<SetupDef, "needs">, f: Facts, people: number): boolean {
  return (c.needs ?? []).every((n) => n === "two" ? people >= 2 : n === "three" ? people >= 3 : n === "vehicle" ? f.vehicles.length > 0 : n === "thing" ? !!f.thing : n === "door" ? f.door : n === "window" ? f.window : n === "water" ? f.water : n === "crowd" ? f.crowd : n === "indoor" ? f.indoor : n === "outdoor" ? !f.indoor : f.night);
}
const EMPTY: readonly Carrier[] = ["emptyPlace", "sound", "light"];
/** nobody is in the picture yet: the place, a light or a sound alone */
export const isEmpty = (by?: Carrier): boolean => !!by && EMPTY.includes(by);
/** what a set-up shows when it cannot show what was asked: his opening with the shoes shows the shoes, not an empty room */
export function carrierIn(c: Cand, by: Carrier | undefined, thing: boolean, shows: readonly Carrier[]): Carrier {
  if (carries(c, by)) return by ?? "person"; if (c.own && /shoe|boot|kerb/.test(c.id) && shows.includes("feet")) return "feet";
  if (c.own && thing && c.needs?.includes("thing")) return shows.includes("thing") ? "thing" : shows.includes("hands") ? "hands" : "person"; return "person";
}
/** can this set-up be filled by that carrier */
export function carries(c: Cand, by: Carrier | undefined): boolean {
  if (c.own && c.serves["close-out"] && !isEmpty(by) && by !== "thing" && by !== "hands" && by !== "feet") return true; // his last picture is made for how he ends
  switch (by) {
    case undefined: case "person": return c.size !== "insert";
    case "reaction": return ["two", "full", "medium", "close"].includes(c.size) || c.own && c.size === "wide";
    case "hands": case "thing": return c.size === "insert" || c.own && !!c.needs?.includes("thing");
    case "feet": return c.angle === "low" && c.size !== "est" || /shoe|boot|feet|kerb|turntable|curtain/.test(c.id);
    case "emptyPlace": case "sound": return ["est", "wide", "scale"].includes(c.size);
    case "light": return ["est", "wide", "scale"].includes(c.size) || c.own;
    case "shadow": return c.size !== "insert" && c.size !== "close" && c.angle !== "top";
    default: return true; // border, note, drawing, panel: drawn into any of his pictures
  }
}
