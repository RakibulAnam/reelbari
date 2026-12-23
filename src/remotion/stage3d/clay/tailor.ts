import type { Body, Frame, Part, Ring } from "../../recipe";
import { inOnePiece } from "../body3";
import { sits } from "../lap3";
import { shade } from "../../place/light";

/**
 * HOW CLAY PEOPLE ARE CUT. A stout recipe is as round as an egg, and rolled in one colour that is all it looks like. Here
 * a stout body stays stout but gets shoulders, a waist and arms that stand clear of it; a sari is a blouse, a wrapped
 * skirt with pleats and a border, and an end thrown over the shoulder; hair is combed from a parting, and what is worn
 * over something else always lies outside it.
 */
const squeeze = (r: number, lim: number) => (r <= lim ? r : lim + (r - lim) * 0.3);
const heightOf = (b: Body, r: Ring): number | null => { const m = /^s(\d)/.exec(r.bone); return m ? (Number(m[1]) + r.y / Math.max(1e-6, b.spine.seg)) / b.spine.n : null; };
const hash = (s: string) => { let h = 7; for (const c of s) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return h; };
/** how high a ring lies, in spine lengths above the hip; the bones of a hem run down */
const rank = (b: Body, r: Ring): number => { const t = heightOf(b, r); if (t !== null) return t; const m = /^k(\d)/.exec(r.bone); return m ? -(Number(m[1]) * (b.skirt.len / 4) + r.y) / (b.spine.seg * b.spine.n) : 2; };
type Loft = { kind: "loft"; rings: Ring[] };
const ringsOf = (p: Part) => (p.shape as Loft).rings;
const isSari = (b: Body, p: Part) => p.of?.list === "garments" && /\bsar[ei]e?\b|শাড়ি|শাড়ি/i.test(b.recipe.garments[p.of.i]?.what ?? "");

const cut = (b: Body, woman: boolean) => {
  const hr = b.head.rx, X = 1.5 * hr, Z = 1.22 * hr;
  return (r: Ring): Ring => {
    const t = heightOf(b, r), hem = /^k\d/.test(r.bone); if (t === null && !hem) return r;
    const w = woman && t !== null ? 1 - 0.17 * Math.exp(-(((t - 0.46) / 0.17) ** 2)) : 1; return { ...r, rx: squeeze(r.rx, X) * w, rz: squeeze(r.rz, Z) * w, ...(r.cz ? { cz: r.cz * 0.6 } : {}) };
  };
};
const stoutly = (b: Body) => b.form === "upright" && !b.head.onBody && b.girth(0.4).rx > 1.4 * b.head.rx;

function sari(b: Body, parts: Part[], wrap: Part, end: Part | undefined): Part[] {
  const g = cut(b, true), H = b.H, h = hash(b.key), c = wrap.color, c2 = wrap.color2 && wrap.color2 !== c ? wrap.color2 : shade(c, 0.4), hr = b.head.rx, T = b.spine.n, out: Part[] = [];
  const put = (id: string, rings: Ring[], color: string, o: Partial<Part> = {}) => out.push({ ...wrap, id: `${wrap.id}.${id}`, color, color2: c2, pattern: undefined, shape: { kind: "loft", rings }, ...o } as Part);
  // wrapped up to the waist only: the blouse is seen over it; the border round the hem is the cloth's own
  const body = ringsOf(wrap).filter((r) => rank(b, r) < 0.46).sort((p, q) => rank(b, q) - rank(b, p)), wide = (r: Ring, m: number, a0: number, a1: number): Ring => ({ ...r, rx: r.rx + m * hr, rz: r.rz + m * hr, arc: [a0, a1] });
  // a skirt opens towards its hem; straight down it is a drum
  const hem = body.map((r) => { const k = Math.max(0, -rank(b, r)) / Math.max(0.05, b.skirt.len / (b.spine.seg * T)); return { ...r, rx: r.rx * (1 + 0.16 * k), rz: r.rz * (1 + 0.16 * k) }; });
  out.push({ ...wrap, pattern: "border", color2: c2, shape: { kind: "loft", rings: hem } } as Part);
  put("belt", [0.4, 0.46].map((t) => { const q = hem[0]; return { ...q, bone: `s${Math.min(T - 1, Math.floor(t * T))}`, y: (t * T - Math.min(T - 1, Math.floor(t * T))) * b.spine.seg, rx: q.rx + 0.05 * hr, rz: q.rz + 0.05 * hr }; }), shade(c, -0.18));
  const front = hem.filter((r) => rank(b, r) < 0.22);
  // the pleats: rolls of the same clay pressed on side by side, a little apart at the hem
  if (front.length > 1) for (let i = 0; i < 5; i++) put(`pleat${i}`, front.map((r, n) => { const q = 0.8 + (0.55 * n) / (front.length - 1), a = (-34 + i * 15) * q; return wide(r, 0.075, a, a + 8.5 * q); }), shade(c, i % 2 ? -0.13 : -0.24), { group: "skirt" });
  if (end) {
    // the end: a broad cloth from the left hip across the chest over one shoulder, a border on both its edges, then down the back
    const ring = (t: number, m: number, a0: number, a1: number): Ring => { const q = b.girth(Math.min(1, t)), i = Math.min(T - 1, Math.floor(t * T)); return wide(g({ bone: `s${i}`, y: (t * T - i) * b.spine.seg, rx: q.rx + 0.03 * H * 0.5, rz: q.rz + 0.03 * H * 0.5, cz: q.cz } as Ring), m, a0, a1); };
    const F = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.99], a = (t: number): [number, number] => { const u = (t - 0.3) / 0.69; return [-92 + u * 98, -12 + u * 90]; }, B = [0.99, 0.86, 0.72, 0.58, 0.44, 0.3, 0.16], z = (t: number): [number, number] => { const u = (0.99 - t) / 0.83; return [92 + u * 16, 172 + u * 12]; };
    const band = (id: string, list: number[], f: (t: number) => [number, number], group: Part["group"]) => { put(id, list.map((t) => ring(t, 0.12, ...f(t))), shade(c, 0.1), { group, layer: 2 }); for (const s of [0, 1]) put(`${id}${s}`, list.map((t) => { const e = f(t); return ring(t, 0.17, s ? e[1] - 13 : e[0], s ? e[1] : e[0] + 13); }), c2, { group, layer: 2 }); };
    band("end", F, a, "torso"); band("fall", [...B].reverse(), z, "back"); put("tip", [ring(0.14, 0.18, 108, 184), ring(0.25, 0.18, 106, 182)], c2, { group: "back", layer: 2 });
  }
  // small flowers of the border's clay on some of them, so two in saris are never the same one
  if (h % 3) { const n = 7; for (let i = 0; i < n; i++) for (const [row, k] of [[0.35, 0], [0.7, 0.5]] as const) { const q = hem[Math.min(hem.length - 1, Math.round((hem.length - 1) * (0.35 + row * 0.55)))], A = ((i + k) / n) * Math.PI * 2 + 0.9; if (Math.abs(Math.atan2(Math.sin(A), Math.cos(A))) < 0.62) continue; out.push({ ...wrap, id: `${wrap.id}.f${i}${k}`, color: h % 3 === 1 ? c2 : shade(c, 0.38), pattern: undefined, group: "skirt", shape: { kind: "solid", solid: "ball", bone: q.bone, at: [Math.sin(A) * q.rx, q.y, Math.cos(A) * q.rz + (q.cz ?? 0)], size: [0.1 * hr, 0.1 * hr, 0.1 * hr], rot: [0, 0, 0] } } as Part); } }
  return [...parts.filter((p) => p !== wrap && p.of?.i !== wrap.of?.i && !(end && p.of?.list === "garments" && p.of?.i === end.of?.i)), ...out];
}

/** hair combed from a parting to both sides and gathered behind: a cap that ends in flaps over the ears is a helmet */
function combed(b: Body, parts: Part[]): Part[] {
  const st = b.recipe.hair.style; if (b.head.onBody || !/^(bob|bun|braid|ponytail|long)$/.test(st) || b.recipe.garments.some((g) => g.slot === "head")) return parts;
  const { h, rx, rz } = b.head, some = parts.find((p) => p.what === "hair" && p.group === "head" && p.shape.kind === "loft"); if (!some) return parts; const c = some.color, out: Part[] = [];
  const ball = (id: string, at: [number, number, number], size: [number, number, number], rot?: [number, number, number], color = c) => out.push({ ...some, id: `${some.id}.${id}`, color, layer: 1, shape: { kind: "solid", solid: "ball", bone: "head", at, size, rot: rot ?? [0, 0, 0] } } as Part);
  const keep = parts.map((p): Part => {
    if (p.what !== "hair" || p.group !== "head" || p.shape.kind !== "loft") return p; const rs = p.shape.rings;
    // the back: behind the ears and in towards the nape
    if (st !== "long" && rs.every((r) => r.bone === "head" && r.arc)) { const y0 = rs[0].y, n = rs.length; return { ...p, shape: { ...p.shape, rings: rs.map((r, i) => { const u = i / (n - 1); return { ...r, y: y0 + (-0.52 * h - y0) * u, rx: Math.min(r.rx, rx * (1.1 - 0.12 * u)), rz: Math.min(r.rz, rz * (1.1 - 0.08 * u)), arc: [82 + u * 14, 278 - u * 14] as [number, number] }; }) } }; }
    return p;
  });
  // two locks swept from the middle of the brow over the temples, and the parting between them
  const line = Math.max(b.recipe.face.eyes.y * h + b.recipe.face.eyes.size * h * 1.3 + 0.16 * h, 0.42 * h);
  for (const s of [-1, 1]) { const a = 0.62, y = line + 0.2 * h, q = Math.sqrt(Math.max(0.1, 1 - (y / h) ** 2)); ball(`lock${s}`, [s * Math.sin(a) * rx * q * 0.9, y, Math.cos(a) * rz * q * 0.9], [0.52 * rx, 0.14 * h, 0.1 * rz], [0, s * 36, -s * 26]); ball(`side${s}`, [s * 0.93 * rx, line - 0.02 * h, 0.1 * rz], [0.09 * rx, 0.3 * h, 0.4 * rz]); }
  out.push({ ...some, id: `${some.id}.part`, color: shade(c, -0.35), layer: 2, shape: { kind: "loft", rings: [0.78, 0.52, 0.2, -0.1].map((z) => ({ bone: "head", y: Math.sqrt(Math.max(0, 1 - z * z)) * h * 1.02 + 0.01 * h, rx: 0.022 * rx, rz: 0.012 * h, cz: z * rz * 1.02 })) } } as Part);
  if (st === "bob") { ball("bun", [0, 0.18 * h, -1.3 * rz], [0.46 * rx, 0.44 * h, 0.42 * rz]); ball("tie", [0, 0.16 * h, -1.02 * rz], [0.3 * rx, 0.3 * h, 0.12 * rz], undefined, shade(c, -0.3)); }
  return [...keep, ...out];
}

/** a long shirt over a lungi: the shirt lies outside at every height, never in patches with what is under it */
function outside(b: Body, parts: Part[]): Part[] {
  const long = parts.filter((p) => p.what === "garment" && p.shape.kind === "loft" && ringsOf(p).some((r) => /^k/.test(r.bone)) && !ringsOf(p).some((r) => r.arc)); if (long.length < 2) return parts;
  const low = (p: Part) => Math.min(...ringsOf(p).map((r) => rank(b, r))), [under, ...over] = [...long].sort((p, q) => low(p) - low(q)), U = ringsOf(under).map((r) => ({ y: rank(b, r), r })).sort((p, q) => p.y - q.y);
  const at = (y: number) => { let i = 0; while (i < U.length - 2 && U[i + 1].y < y) i++; const a = U[i], c = U[i + 1] ?? a, t = Math.max(0, Math.min(1, (y - a.y) / (c.y - a.y || 1))); return { rx: a.r.rx + (c.r.rx - a.r.rx) * t, rz: a.r.rz + (c.r.rz - a.r.rz) * t }; }, top = U[U.length - 1].y;
  // (above the hip nothing of what is underneath is seen, so it ends there)
  const short = { ...under, shape: { ...under.shape, rings: ringsOf(under).filter((r) => rank(b, r) < 0.12) } as Loft };
  return parts.map((p) => (p === under && ringsOf(short).length > 1 ? short : over.includes(p) ? { ...p, shape: { ...p.shape, rings: ringsOf(p).map((r) => { const y = rank(b, r); if (y > top) return r; const u = at(y), m = 0.022 * b.H; return { ...r, rx: Math.max(r.rx, u.rx + m), rz: Math.max(r.rz, u.rz + m) }; }) } as Loft } : p));
}

export function tailor(b: Body): Part[] {
  if (b.form !== "upright") return inOnePiece(b.parts);
  const skirt = b.parts.find((p) => p.group === "skirt" && isSari(b, p)), stout = stoutly(b), g = cut(b, !!skirt), src = combed(b, b.parts); if (!stout && !skirt) return outside(b, inOnePiece(src));
  const flat = (p: Part) => p.layer === 2 && (p.group === "torso" || p.group === "back") && p.what === "worn";
  let parts = src.map((p): Part => {
    // shoes that look out from under the hem
    if (p.what === "foot" && skirt && p.shape.kind === "solid") return { ...p, shape: { ...p.shape, at: [p.shape.at[0], p.shape.at[1], p.shape.at[2] + b.head.rx * 0.26], size: [p.shape.size[0] * 1.15, p.shape.size[1] * 1.1, p.shape.size[2] * 1.25] } };
    if (p.shape.kind === "solid" && p.group === "torso" && p.what === "worn" && /^s\d/.test(p.shape.bone)) { const at = p.shape.at, r = { bone: p.shape.bone, y: at[1] } as Ring, t = heightOf(b, r); if (t !== null) { const q = b.girth(t), n = g({ ...r, rx: q.rx, rz: q.rz, cz: q.cz } as Ring), s = at[2] < 0 ? -1 : 1; return { ...p, shape: { ...p.shape, at: [at[0] * (n.rx / q.rx), at[1], at[2] - s * (q.rz + s * (q.cz ?? 0) - n.rz - s * (n.cz ?? 0))] } }; } }
    if (p.shape.kind !== "loft" || /^(arm|leg|head)/.test(p.group)) return p;
    // a scarf or a sash moves in with the chest under it
    if (flat(p)) return { ...p, shape: { ...p.shape, rings: p.shape.rings.map((r) => { const t = heightOf(b, r); if (t === null) return r; const q = b.girth(t), n = g({ bone: r.bone, y: r.y, rx: q.rx, rz: q.rz, cz: q.cz } as Ring); /* (a belt goes all the way round: it is let in with the waist) */ if (r.rx > q.rx * 0.9) return { ...r, rx: n.rx + r.rx - q.rx, rz: n.rz + r.rz - q.rz, cz: n.cz ?? 0 }; const s = (r.cz ?? 0) < 0 ? -1 : 1; return { ...r, cz: (r.cz ?? 0) - s * (q.rz + s * (q.cz ?? 0) - n.rz - s * (n.cz ?? 0)) }; }) } };
    return { ...p, shape: { ...p.shape, rings: p.shape.rings.map(g) } };
  });
  parts = outside(b, inOnePiece(parts)); if (!skirt) return parts;
  const wrap = parts.find((p) => p.of?.list === "garments" && p.of.i === skirt.of!.i && p.shape.kind === "loft" && ringsOf(p).some((r) => /^k/.test(r.bone))), end = b.parts.find((p) => flat(p) && p.of?.list === "garments" && /end|drape|anchal|pallu|আঁচল/i.test(b.recipe.garments[p.of.i]?.what ?? ""));
  return wrap ? sari(b, parts, wrap, end) : parts;
}

/** a stout one's thighs are hidden by the belly when they sit: they come forward until there is a lap to see and to lay the hands on */
export function stance(f: Frame): void {
  const b = f.body; if (b.form !== "upright" || b.head.onBody) return; const way = sits(f); if (way !== "seat" && way !== "ground") return;
  const up = f.bones.s0, g = cut(b, false)({ bone: "s0", y: 0, rx: b.girth(0.35).rx, rz: b.girth(0.35).rz, cz: b.girth(0.35).cz } as Ring), belly = g.rz + (g.cz ?? 0) + 0.62 * b.head.rx;
  for (const l of b.limbs) {
    if (l.use !== "leg" || l.seg.length !== 2) continue; const h = f.bones[`${l.id}.0`], k = f.bones[`${l.id}.1`], e = f.bones[`${l.id}.e`]; if (!h || !k || !e) continue;
    const d = [k.p[0] - h.p[0], k.p[1] - h.p[1], k.p[2] - h.p[2]], fwd = d[0] * up.z[0] + d[1] * up.z[1] + d[2] * up.z[2], m = Math.hypot(...d) || 1, level = Math.max(0, Math.min(1, (fwd / m - 0.35) / 0.4)); if (level <= 0 || fwd >= belly) continue;
    const q = 1 + (Math.min(1.9, belly / Math.max(fwd, 0.4 * m)) - 1) * level, mv = d.map((v) => v * (q - 1));
    f.bones[`${l.id}.0`] = { ...h, y: [h.y[0] * q, h.y[1] * q, h.y[2] * q] }; for (const [id, x] of [[`${l.id}.1`, k], [`${l.id}.e`, e]] as const) f.bones[id] = { ...x, p: [x.p[0] + mv[0], x.p[1] + mv[1] * 0.2, x.p[2] + mv[2]] };
  }
}
