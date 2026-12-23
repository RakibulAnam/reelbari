// STUB: the table is a draft from the camera study; `shots` tunes it
import type { Purpose, SetupId } from "../../../remotion/stage/cam";
import type { AngleClass, Signature, SizeClass } from "../../looks/direction/types";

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
  S("est-high", "est", "high", [20, 28, 34], [0.14, 0.22], { place: 1, crowd: 0.9, "close-out": 0.8, result: 0.4 }, 1.8),
  S("wide-front", "wide", "front", [0, 0, 32], [0.26, 0.34], { hook: 0.5, place: 0.8, deed: 0.7, talk: 0.5, crowd: 0.8, contact: 0.55, "close-out": 0.6 }),
  S("wide-three", "wide", "three", [28, 0, 32], [0.26, 0.34], { hook: 0.6, place: 0.9, deed: 0.85, talk: 0.6, crowd: 0.8, contact: 0.7, "close-out": 0.7 }),
  S("wide-low", "wide", "low", [18, -12, 40], [0.28, 0.36], { hook: 0.8, place: 0.7, deed: 0.9, turn: 0.6, contact: 0.7, scale: 0.7 }),
  S("wide-through", "wide", "three", [12, 0, 32], [0.26, 0.32], { hook: 0.7, place: 0.8, look: 0.7, listen: 0.5, talk: 0.45, "close-out": 0.5 }, 1.8),
  S("wide-behind", "wide", "behind", [150, 8, 36], [0.26, 0.36], { place: 0.8, look: 0.9, turn: 0.5, "close-out": 0.9 }, 1.6),
  S("two-front", "two", "front", [0, 0, 30], [0.36, 0.44], { talk: 0.7, contact: 0.7, deed: 0.6 }, 1.4, ["two"]),
  S("two-three", "two", "three", [28, 0, 30], [0.36, 0.44], { talk: 0.85, deed: 0.7, contact: 0.85, listen: 0.6 }, 1.4, ["two"]),
  S("two-profile", "two", "profile", [62, 0, 30], [0.36, 0.44], { talk: 0.8, contact: 0.95, turn: 0.5 }, 1.4, ["two"]),
  S("two-low", "two", "low", [18, -10, 32], [0.34, 0.4], { talk: 0.6, turn: 0.8, contact: 0.8 }, 1.4, ["two"]),
  S("two-high", "two", "high", [20, 26, 32], [0.34, 0.4], { talk: 0.5, result: 0.9, listen: 0.5 }, 1.4, ["two"]),
  S("ots", "medium", "three", [46, 3, 34], [0.45, 0.6], { talk: 0.95, listen: 0.9, turn: 0.6 }, 1.2, ["two"]),
  S("full-front", "full", "front", [0, 0, 30], [0.44, 0.56], { hook: 0.6, talk: 0.65, deed: 0.7, "close-out": 0.5 }),
  S("full-three", "full", "three", [28, 0, 30], [0.44, 0.56], { talk: 0.75, deed: 0.9, listen: 0.6 }),
  S("full-low", "full", "low", [18, -12, 34], [0.44, 0.56], { hook: 0.8, talk: 0.55, deed: 0.85, turn: 0.9 }),
  S("full-high", "full", "high", [20, 26, 32], [0.44, 0.56], { result: 0.95, listen: 0.5, "close-out": 0.6 }),
  S("full-behind", "full", "behind", [150, 6, 34], [0.44, 0.56], { look: 0.85, turn: 0.6, "close-out": 0.8, place: 0.5 }),
  S("worm", "full", "low", [10, -24, 46], [0.5, 0.6], { hook: 0.9, turn: 0.95, scale: 0.9, place: 0.6 }),
  S("med-three", "medium", "three", [28, 0, 28], [0.7, 0.9], { talk: 0.85, listen: 0.85, turn: 0.6 }),
  S("close-three", "close", "three", [24, 0, 26], [1.8, 2.2], { turn: 1, listen: 0.95, talk: 0.5 }, 1),
  S("insert-hand", "insert", "high", [20, 28, 26], [0.2, 0.3], { hook: 0.8, thing: 1, contact: 0.6 }, 0.9, ["thing"]),
  S("insert-pov", "insert", "high", [0, 34, 30], [0.2, 0.3], { thing: 0.95, look: 0.8 }, 0.9, ["thing"]),
  S("top", "wide", "top", [0, 75, 34], [0.14, 0.18], { crowd: 0.9, result: 0.8, place: 0.6, deed: 0.5 }, 1.4),
  S("ride-side", "wide", "profile", [62, 0, 32], [0.26, 0.36], { ride: 0.9, talk: 0.6, place: 0.7 }, 1.4, ["vehicle"]),
  S("ride-three", "two", "three", [28, 0, 32], [0.32, 0.42], { ride: 0.95, talk: 0.85, listen: 0.6 }, 1.4, ["vehicle"]),
  S("ride-low", "wide", "low", [18, -10, 38], [0.28, 0.38], { ride: 0.9, deed: 0.7 }, 1.2, ["vehicle"]),
  S("ride-mount", "medium", "three", [40, 0, 36], [0.45, 0.55], { ride: 0.85, talk: 0.85, turn: 0.5 }, 1.2, ["vehicle"]),
  S("ride-lead", "wide", "front", [10, 0, 34], [0.25, 0.4], { ride: 0.85, talk: 0.7, deed: 0.7 }, 1.4, ["vehicle"]),
  S("ride-behind", "wide", "behind", [150, 8, 36], [0.25, 0.4], { ride: 0.8, look: 0.7, "close-out": 0.8 }, 1.4, ["vehicle"]),
  S("ride-map", "est", "top", [0, 60, 34], [0.12, 0.2], { ride: 0.8, place: 0.9 }, 1.4, ["vehicle"]),
  S("track-side", "full", "profile", [62, 0, 32], [0.34, 0.46], { deed: 0.85, talk: 0.7 }, 1.4),
  S("track-lead", "full", "front", [10, 0, 32], [0.34, 0.46], { deed: 0.8, talk: 0.8 }, 1.4),
  S("scale", "scale", "low", [14, -8, 44], [0.1, 0.18], { scale: 1, hook: 0.9, look: 0.8, place: 0.8, crowd: 0.7 }, 1.6),
];
/** a set-up of the table by its id; a style's own signature is not in it */
export const setupOf = (id: SetupId): SetupDef | undefined => SETUPS.find((s) => s.id === id);
