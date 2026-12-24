import type { Fault } from "../types";
/** Which scenes are staged one rung lower after a check: those where bodies ended up inside each other, twice or nowhere. null: nothing left to lower. */
export function lower(faults: readonly Fault[], low: ReadonlySet<number>): ReadonlySet<number> | null {
  const next = new Set(low); for (const f of faults) if (f.scene !== undefined && /^(?:C8|C12|C5)$/.test(f.code)) next.add(f.scene); return next.size > low.size ? next : null;
}
