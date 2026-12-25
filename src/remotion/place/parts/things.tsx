import React from "react";
import { FAR_M, NEAR_M } from "../bare";
import { shade } from "../light";
import { INK, THING_IDS, setThing, shines, type SetThing, type Solid } from "../things";
import type { PartUse } from "../types";
import { f1, ol, type Ctx, type PartClass, type PartArt } from "./kit";

/** The things of things.ts from the front, for every 2D style: each solid a flat shape with its shaded side, drawn back to front. The styles redraw them in their own pen. */
function solid(q: Solid, k: number, c: Ctx, i: number, /** only this much of it is seen */ seen?: [number, number]): React.ReactNode {
  if (seen && q.s !== "l" && !q.r) {
    const x0 = q.x * k - (q.w * k) / 2, x1 = q.x * k + (q.w * k) / 2; if (x1 < seen[0] || x0 > seen[1]) return null;
    // (a long step of a stand: the piece before the lens, its shaded side where it was)
    if (q.s === "b" && (x0 < seen[0] || x1 > seen[1])) { const hex = INK[q.c] ?? q.c, lit = shines(q.c), a = Math.max(x0, seen[0]), b = Math.min(x1, seen[1]), y = f1(-q.y * k), top = f1(-(q.y + q.h) * k), s = Math.max(a, q.x * k + ((q.w * k) / 2) * 0.56), box = (l: number, r: number) => `M${f1(l)} ${y}L${f1(l)} ${top}L${f1(r)} ${top}L${f1(r)} ${y}Z`; return <g key={i}><path d={box(a, b)} fill={lit ? c.glow(hex) : c.c(hex)} {...ol(c, 0.8)} />{lit || s >= b || q.h * k < 12 ? null : <path d={box(s, b)} fill={c.c(shade(hex, -0.16))} />}</g>; }
  }
  const lit = shines(q.c), hex = INK[q.c] ?? q.c, fill = lit ? c.glow(hex) : c.c(hex), dark = lit ? fill : c.c(shade(hex, -0.16)), o = ol(c, 0.8), x = q.x * k, y = -q.y * k, w = q.w * k, h = q.h * k, turn = q.r ? `rotate(${q.r} ${f1(x)} ${f1(y - h / 2)})` : undefined;
  if (q.s === "l") { const t = Math.max(2.5, q.d * k), d = `M${f1(x)} ${f1(y)}L${f1(w)} ${f1(-h)}`; return <g key={i} fill="none" strokeLinecap="round">{c.lw && t > 5 ? <path d={d} stroke={c.ink} strokeWidth={f1(t + c.lw * 1.6)} /> : null}<path d={d} stroke={fill} strokeWidth={f1(t)} /></g>; }
  if (q.s === "o" || q.s === "e") return <g key={i} transform={q.r ? `rotate(${q.r} ${f1(x)} ${f1(y)})` : undefined}><ellipse cx={f1(x)} cy={f1(y)} rx={f1(w / 2)} ry={f1(h / 2)} fill={fill} {...o} />{lit || q.s === "e" || w < 26 ? null : <path d={`M${f1(x + w * 0.2)} ${f1(y - h * 0.44)}A${f1(w / 2)} ${f1(h / 2)} 0 0 1 ${f1(x - w * 0.2)} ${f1(y + h * 0.44)}A${f1(w * 0.62)} ${f1(h * 0.56)} 0 0 0 ${f1(x + w * 0.2)} ${f1(y - h * 0.44)}Z`} fill={dark} />}</g>;
  if (q.s === "d") return <path key={i} d={`M${f1(x - w / 2)} ${f1(y)}A${f1(w / 2)} ${f1(h)} 0 0 1 ${f1(x + w / 2)} ${f1(y)}Z`} fill={fill} {...o} />;
  // (q.d is a round post's top; a roof seen from the front is a slope with its ridge a little shorter)
  const top = q.s === "k" ? 0 : q.s === "c" ? (q.d * k) / 2 : q.s === "g" ? (w > h * 2.4 ? w * 0.42 : 0) : w / 2, b = w / 2, side = 0.56;
  return <g key={i} transform={turn}><path d={`M${f1(x - b)} ${f1(y)}L${f1(x - top)} ${f1(y - h)}L${f1(x + top)} ${f1(y - h)}L${f1(x + b)} ${f1(y)}Z`} fill={fill} {...o} />{lit || w < 24 || Math.abs(h) < 12 ? null : <path d={`M${f1(x + b * side)} ${f1(y)}L${f1(x + top * side)} ${f1(y - h)}L${f1(x + top)} ${f1(y - h)}L${f1(x + b)} ${f1(y)}Z`} fill={dark} />}</g>;
}
function draw(t: SetThing, u: PartUse, c: Ctx): React.ReactNode {
  const k = u.o?.in || c.layer === "near" ? NEAR_M : FAR_M, art = (seen?: [number, number]) => <>{t.solids.map((q, i) => ({ q, i })).sort((a, b) => a.q.z - b.q.z || a.i - b.i).map(({ q, i }) => solid(q, k, c, i, seen))}</>;
  if (t.band !== "T") return art(); const step = t.w * k, n = Math.ceil((u.w ?? 1080) / step / 2);
  // (a copy that begins farther out than any lens looks is never seen, but the phone would read all of it in every frame)
  return <g>{Array.from({ length: n * 2 + 1 }, (_, i) => Math.abs(i - n) * step - step / 2 >= 1500 ? null : <g key={i} transform={`translate(${f1((i - n) * step)} 0)`}>{art(u.seen && [u.seen[0] - (i - n) * step, u.seen[1] - (i - n) * step])}</g>)}</g>;
}
const CLS: Record<SetThing["band"], PartClass> = { F: "C", M: "I", N: "I", W: "H", H: "I", C: "J", S: "A", T: "B" };
export const THING_PARTS: PartArt[] = THING_IDS.map((id) => { const t = setThing(id)!, name = id.replace(/_/g, " "); return { id, cls: CLS[t.band], layer: t.band === "S" ? "sky" : t.band === "T" ? "far" : t.band === "N" ? "near" : "mid", name: { en: name }, tags: t.tags.length ? t.tags : ["any"], size: [t.w * FAR_M, t.h * FAR_M], ...(t.band === "T" ? { strip: true } : {}), draw: (u, c) => draw(t, u, c) }; });
