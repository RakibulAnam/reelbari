// STUB: flat ground; `physics` writes it
import type { P3 } from "../recipe/math";
import type { WorldSurface } from "./types";

/** height of the ground at x, z in metres; t in SECONDS (waves run in seconds) */
export function heightAt(_s: WorldSurface, _x: number, _z: number, _t: number): number { return 0; }
export function normalAt(_s: WorldSurface, _x: number, _z: number, _t: number): P3 { return [0, 1, 0]; }
/** the point at u 0..1 along it (a rope, a slope, a wave) */
export function along(s: WorldSurface, u: number, _t: number): P3 { const a = s.from ?? [0, 0], b = s.to ?? a; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 0]; }
