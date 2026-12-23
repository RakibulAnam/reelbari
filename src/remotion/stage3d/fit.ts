import { legsAt, type Body, type Frame, type Part, type Ring, type Xf } from "../recipe";

/**
 * CLOTH FITS THE BODY THAT WEARS IT, whatever a 3D style cuts away of a stout one. A look lets a wide trunk in, but the legs
 * keep their own girth: the skirt round them has to stay outside both, standing (`legRoom`) and walking (`hemWide`), and of
 * two garments the one worn over the other lies outside it at every height (`outside`).
 */
type Loft = { kind: "loft"; rings: Ring[] };
const ringsOf = (p: Part) => (p.shape as Loft).rings;
export const heightOf = (b: Body, r: Ring): number | null => { const m = /^s(\d)/.exec(r.bone); return m ? (Number(m[1]) + r.y / Math.max(1e-6, b.spine.seg)) / b.spine.n : null; };
/** how high a ring lies, in spine lengths above the hip; the bones of a hem run down */
export const rank = (b: Body, r: Ring): number => { const t = heightOf(b, r); if (t !== null) return t; const m = /^k(\d)/.exec(r.bone); return m ? -(Number(m[1]) * (b.skirt.len / 4) + r.y) / (b.spine.seg * b.spine.n) : 2; };
/** a ring of a hem, never narrower than the two legs inside it */
export function legRoom(b: Body, r: Ring): Ring {
  const m = /^k(\d)/.exec(r.bone); if (!m || !b.skirt.len) return r; const q = legsAt(b.limbs, Math.min(1, (Number(m[1]) + r.y / (b.skirt.len / 4)) / 4)), pad = 0.026 * b.H; return { ...r, rx: Math.max(r.rx, q.x + pad), rz: Math.max(r.rz, q.z + pad) };
}
/** the narrowest cloth on each of the four hem bones, as it was cut */
export function hemCut(parts: Part[]): ({ x: number; z: number } | null)[] {
  return [0, 1, 2, 3].map((i) => { let x = Infinity, z = Infinity; for (const p of parts) if (p.what === "garment" && p.shape.kind === "loft" && ringsOf(p).every((r) => !r.arc)) for (const r of ringsOf(p)) if (r.bone === `k${i}`) { x = Math.min(x, r.rx); z = Math.min(z, r.rz); } return x < Infinity ? { x, z } : null; });
}
/** a hem bone opened until the cut cloth on it goes round the legs of this moment */
export function hemWide(f: Frame, i: number, x: Xf, own: ReturnType<typeof hemCut>): Xf {
  const c = own[i], h = f.hem?.[i]; if (!c || !h) return x; const kx = Math.max(1, h.x / (c.x * Math.hypot(...x.x))), kz = Math.max(1, h.z / (c.z * Math.hypot(...x.z))); if (kx === 1 && kz === 1) return x;
  return { ...x, x: [x.x[0] * kx, x.x[1] * kx, x.x[2] * kx], z: [x.z[0] * kz, x.z[1] * kz, x.z[2] * kz] };
}
/** a long shirt over a lungi: the shirt lies outside at every height, never in patches with what is under it */
export function outside(b: Body, parts: Part[]): Part[] {
  const long = parts.filter((p) => p.what === "garment" && p.shape.kind === "loft" && ringsOf(p).some((r) => /^k/.test(r.bone)) && !ringsOf(p).some((r) => r.arc)); if (long.length < 2) return parts;
  const low = (p: Part) => Math.min(...ringsOf(p).map((r) => rank(b, r))), [under, ...over] = [...long].sort((p, q) => low(p) - low(q)), U = ringsOf(under).map((r) => ({ y: rank(b, r), r })).sort((p, q) => p.y - q.y);
  const at = (y: number) => { let i = 0; while (i < U.length - 2 && U[i + 1].y < y) i++; const a = U[i], c = U[i + 1] ?? a, t = Math.max(0, Math.min(1, (y - a.y) / (c.y - a.y || 1))); return { rx: a.r.rx + (c.r.rx - a.r.rx) * t, rz: a.r.rz + (c.r.rz - a.r.rz) * t }; }, top = U[U.length - 1].y;
  // (above the hip nothing of what is underneath is seen, so it ends there)
  const short = { ...under, shape: { ...under.shape, rings: ringsOf(under).filter((r) => rank(b, r) < 0.12) } as Loft };
  return parts.map((p) => (p === under && ringsOf(short).length > 1 ? short : over.includes(p) ? { ...p, shape: { ...p.shape, rings: ringsOf(p).map((r) => { const y = rank(b, r); if (y > top) return r; const u = at(y), m = 0.022 * b.H; return { ...r, rx: Math.max(r.rx, u.rx + m), rz: Math.max(r.rz, u.rz + m) }; }) } as Loft } : p));
}
