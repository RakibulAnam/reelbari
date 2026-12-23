import type { Look } from "./design";
import { cleanLook } from "./lookclean";

export type Garment = Look["top"];

export { cleanLook };
const cache = new WeakMap<object, Look | null>();
/** The look a character was designed with, if any (read once per stored design). */
export function lookOf(c: { look2?: unknown } | null | undefined): Look | undefined {
  const raw = c?.look2;
  if (!raw || typeof raw !== "object") return undefined;
  let l = cache.get(raw);
  if (l === undefined) { l = cleanLook(raw) ?? null; cache.set(raw, l); }
  return l ?? undefined;
}

// ───────────── the body: height and weight ─────────────
/** the figure's scale against an average grown-up (1 when nothing was designed) */
export const heightOf = (c: { look2?: unknown } | null | undefined) => lookOf(c)?.height ?? 1;
