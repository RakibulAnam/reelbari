import type { Assembly } from "../types";
import { build } from "./build";
import { mountOn } from "./mount";
import type { Machine } from "./shapes"; import { bridgeOver, towLine } from "./span";
import { attrsOf } from "./words";

export type { Machine, Shape } from "./shapes";
export { attrsOf, nounIn, nounsIn, NOUNS, type Attrs } from "./words";
/**
 * The machine behind an entry of `shot.world.assemblies`. The block says which (`what`), how big, and what of it is special in this
 * shot: a part's `keys` (the crane's boom goes up at 0.4), a seat, what it gives. The solids are never stored: they follow from the words.
 */
const made = new Map<string, Machine>();
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
export function machineOf(a: Pick<Assembly, "id" | "what"> & Partial<Assembly>): Machine {
  const key = JSON.stringify([a.id, a.what, a.size, a.parts, a.seats, a.goes, a.gives]), had = made.get(key); if (had) return had;
  const w = attrsOf(a.what, hash(a.what)), s = a.size; if (s && s.every((v) => v > 0.05)) w.size = w.size.map((v, i) => Math.max(v * 0.3, Math.min(v * 3, s[i]))) as typeof w.size;
  const m = a.what.startsWith("underfoot ") ? mountOn(a.id, a.what) : a.what === "great bridge" ? bridgeOver(a.id, a.what) : a.what === "tow line" ? towLine(a.id, a.what) : build(a.id, a.what, w);
  for (const p of a.parts ?? []) { const q = m.parts.find((x) => x.id === p.id); if (!q) continue; if (p.drive) q.drive = p.drive; if (p.joint?.range && q.joint) q.joint = { ...q.joint, range: p.joint.range }; if (p.layer) q.layer = p.layer; }
  if (a.goes) m.goes = { ...m.goes, ...a.goes }; if (a.gives?.length) m.gives = a.gives.filter((g) => m.grips[g.at] || m.parts.some((p) => p.id === g.at)); if (a.state !== undefined) m.state = a.state;
  if (made.size > 60) made.delete(made.keys().next().value!); made.set(key, m); return m;
}
