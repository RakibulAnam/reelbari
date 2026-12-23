// STUB: finds nothing; `shots` tests heads, joints, hidden faces, eyelines, sides, air and walls here
import type { CamKey, Staging } from "../../../remotion/stage/types";

/** what is wrong with a planned key: { shot: 2, key: 1, what: "head cut: mina" } */
export type Fault = { shot: number; key: number; what: string };
export function faultsOf(_staging: Staging, _shots: readonly { cam: readonly CamKey[] }[]): Fault[] { return []; }
