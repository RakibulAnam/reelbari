// STUB: nothing arrives and nobody is hit; `physics` writes it
import type { P3 } from "../recipe/math";
import type { Force } from "./types";

/** the SECOND at which it reaches p; Infinity = never */
export function arrive(_f: Force, _p: P3): number { return Infinity; }
/** how hard p is hit at t SECONDS */
export function hitAt(_f: Force, _p: P3, _t: number): 0 | 1 | 2 | 3 { return 0; }
