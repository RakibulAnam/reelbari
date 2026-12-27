import type { Body, Frame, Part, Ring } from "../../recipe";
import { inOnePiece } from "../body3";
import { heightOf, legRoom, outside, rank } from "../fit";
import { isSari, isSariEnd } from "../../recipe/dress";
import { sits } from "../lap3";
import { sculptIn } from "../../recipe/build/faces";
import { shade } from "../../place/light";

/**
 * HOW CLAY PEOPLE ARE CUT. A stout recipe is as round as an egg, and rolled in one colour that is all it looks like. Here
 * a stout body stays stout but gets shoulders, a waist and arms that stand clear of it; a sari is a blouse, a wrapped
 * skirt with pleats and a border, and an end thrown over the shoulder; hair is combed from a parting, and what is worn
 * over something else always lies outside it.
 */
const squeeze = (r: number, lim: number) => (r <= lim ? r : lim + (r - lim) * 0.3);
const hash = (s: string) => { let h = 7; for (const c of s) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return h; };
type Loft = { kind: "loft"; rings: Ring[] };
const ringsOf = (p: Part) => (p.shape as Loft).rings;
const wrapped = (b: Body, p: Part) => p.of?.list === "garments" && isSari(b.recipe.garments[p.of.i]);

const cut = (b: Body, woman: boolean) => {
  const hr = b.head.rx, X = 1.5 * hr, Z = 1.22 * hr;
  return (r: Ring): Ring => {
    const t = heightOf(b, r), hem = /^k\d/.test(r.bone); if (t === null && !hem) return r;
    const w = woman && t !== null ? 1 - 0.17 * Math.exp(-(((t - 0.46) / 0.17) ** 2)) : 1; const q = { ...r, rx: squeeze(r.rx, X) * w, rz: squeeze(r.rz, Z) * w, ...(r.cz ? { cz: r.cz * 0.6 } : {}) }; return hem ? legRoom(b, q) : q;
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

/**
 * The crown and the hair round the head are one skin of clay: a ledge where the crown ends and the hair opens for the face shows as flat
 * chips. So the rings are smoothed until they run into each other, the opening begins as a point, and there are twice as many of them.
 */
function smoothHair(b: Body, parts: Part[]): Part[] {
  if (b.head.onBody) return parts;
  return parts.map((p): Part => {
    if (p.what !== "hair" || p.group !== "head" || p.shape.kind !== "loft") return p; const rs = p.shape.rings; if (rs.length < 6 || !rs.every((r) => r.bone === "head") || rs[0].arc || !rs.some((r) => r.arc)) return p;
    let l = rs.map((r) => ({ ...r })); const top = l.findIndex((r) => r.arc);
    // (never thinner than it was: the skull lies right under it)
    for (let n = 0; n < 4; n++) l = l.map((r, i) => (i < 1 || i >= l.length - 1 ? r : { ...r, rx: Math.max(rs[i].rx, (l[i - 1].rx + 2 * r.rx + l[i + 1].rx) / 4), rz: Math.max(rs[i].rz, (l[i - 1].rz + 2 * r.rz + l[i + 1].rz) / 4) }));
    const half = l.map((r, i) => (r.arc ? r.arc[0] : i === top - 1 ? 3 : 0)), out: Ring[] = [];
    l.forEach((r, i) => { const put = (q: Ring, h: number) => out.push({ ...q, arc: h > 0.5 ? [h, 360 - h] : undefined } as Ring); put(r, half[i]); const n = l[i + 1]; if (n && i < top + 3) { const m = (x: number, y: number) => (x + y) / 2; put({ ...r, y: m(r.y, n.y), rx: Math.max(m(r.rx, n.rx), 0) * (i < 3 ? 1.02 : 1), rz: m(r.rz, n.rz) * (i < 3 ? 1.02 : 1), cz: m(r.cz ?? 0, n.cz ?? 0) }, m(half[i], half[i + 1])); } });
    return { ...p, shape: { ...p.shape, rings: out } };
  });
}
/** hair combed from a parting to both sides and gathered behind: a cap that ends in flaps over the ears is a helmet */
function combed(b: Body, parts: Part[]): Part[] {
  const st = b.recipe.hair.style; if (sculptIn(b.recipe.build) || b.head.onBody || !/^(bob|bun|braid|ponytail|long)$/.test(st) || b.recipe.garments.some((g) => g.slot === "head")) return parts;
  const { h, rx, rz } = b.head, some = parts.find((p) => p.what === "hair" && p.group === "head" && p.shape.kind === "loft"); if (!some) return parts; const c = some.color, out: Part[] = [];
  const ball = (id: string, at: [number, number, number], size: [number, number, number], rot?: [number, number, number], color = c) => out.push({ ...some, id: `${some.id}.${id}`, color, layer: 1, shape: { kind: "solid", solid: "ball", bone: "head", at, size, rot: rot ?? [0, 0, 0] } } as Part);
  const keep = parts.map((p): Part => {
    if (p.what !== "hair" || p.group !== "head" || p.shape.kind !== "loft") return p; const rs = p.shape.rings;
    // the back: behind the ears and in towards the nape
    if (st !== "long" && rs.every((r) => r.bone === "head" && r.arc)) { const y0 = rs[0].y, n = rs.length; return { ...p, shape: { ...p.shape, rings: rs.map((r, i) => { const u = i / (n - 1); return { ...r, y: y0 + (-0.52 * h - y0) * u, rx: Math.min(r.rx, rx * (1.1 - 0.12 * u)), rz: Math.min(r.rz, rz * (1.1 - 0.08 * u)), arc: [82 + u * 14, 278 - u * 14] as [number, number] }; }) } }; }
    return p;
  });
  if (st === "bob") { ball("bun", [0, 0.18 * h, -1.3 * rz], [0.46 * rx, 0.44 * h, 0.42 * rz]); ball("tie", [0, 0.16 * h, -1.02 * rz], [0.3 * rx, 0.3 * h, 0.12 * rz], undefined, shade(c, -0.3)); }
  return [...keep, ...out];
}


function cutOut(b: Body): Part[] {
  if (b.form !== "upright") return inOnePiece(smoothHair(b, b.parts));
  const skirt = b.parts.find((p) => p.group === "skirt" && wrapped(b, p)), stout = stoutly(b), g = cut(b, !!skirt), src = combed(b, smoothHair(b, b.parts)); if (!stout && !skirt) return outside(b, inOnePiece(src));
  const flat = (p: Part) => p.layer === 2 && (p.group === "torso" || p.group === "back") && p.what === "worn";
  let parts = src.map((p): Part => {
    // shoes that look out from under the hem
    if (p.what === "foot" && skirt && p.shape.kind === "solid") return { ...p, shape: { ...p.shape, at: [p.shape.at[0], p.shape.at[1], p.shape.at[2] + b.head.rx * 0.26], size: [p.shape.size[0] * 1.15, p.shape.size[1] * 1.1, p.shape.size[2] * 1.25] } };
    if (p.shape.kind === "solid" && p.group === "torso" && p.what === "worn" && /^s\d/.test(p.shape.bone)) { const at = p.shape.at, r = { bone: p.shape.bone, y: at[1] } as Ring, t = heightOf(b, r); if (t !== null) { const q = b.girth(t), n = g({ ...r, rx: q.rx, rz: q.rz, cz: q.cz } as Ring), s = at[2] < 0 ? -1 : 1; return { ...p, shape: { ...p.shape, at: [at[0] * (n.rx / q.rx), at[1], at[2] - s * (q.rz + s * (q.cz ?? 0) - n.rz - s * (n.cz ?? 0))] } }; } }
    // the seat goes in with the waist above it and is as wide as ever where the thighs begin: or trousers stand off a stout one like a bowl
    if (p.shape.kind === "loft" && /^leg/.test(p.group) && p.shape.rings.length > 2 && p.shape.rings.every((r) => /^s\d/.test(r.bone))) { const n = p.shape.rings.length - 1; return { ...p, shape: { ...p.shape, rings: p.shape.rings.map((r, i) => { const q = g(r), k = Math.min(1, Math.max(0, (i / n - 0.4) / 0.5)), under = 0.88 + 0.12 * Math.min(1, i / n / 0.4) /* (what the shirt covers lies inside it) */, m = (a: number, c: number) => (a + (c - a) * k) * under; return { ...r, rx: m(q.rx, r.rx), rz: m(q.rz, r.rz), ...(r.cz ? { cz: m(q.cz ?? 0, r.cz) } : {}) }; }) } }; }
    if (p.shape.kind !== "loft" || /^(arm|leg|head)/.test(p.group)) return p;
    // a scarf or a sash moves in with the chest under it
    if (flat(p)) return { ...p, shape: { ...p.shape, rings: p.shape.rings.map((r) => { const t = heightOf(b, r); if (t === null) return r; const q = b.girth(t), n = g({ bone: r.bone, y: r.y, rx: q.rx, rz: q.rz, cz: q.cz } as Ring); /* (a belt goes all the way round: it is let in with the waist) */ if (r.rx > q.rx * 0.9) return { ...r, rx: n.rx + r.rx - q.rx, rz: n.rz + r.rz - q.rz, cz: n.cz ?? 0 }; const s = (r.cz ?? 0) < 0 ? -1 : 1; return { ...r, cz: (r.cz ?? 0) - s * (q.rz + s * (q.cz ?? 0) - n.rz - s * (n.cz ?? 0)) }; }) } };
    return { ...p, shape: { ...p.shape, rings: p.shape.rings.map(g) } };
  });
  parts = outside(b, inOnePiece(parts)); if (!skirt) return parts;
  const wrap = parts.find((p) => p.of?.list === "garments" && p.of.i === skirt.of!.i && p.shape.kind === "loft" && ringsOf(p).some((r) => /^k/.test(r.bone))), end = b.parts.find((p) => flat(p) && p.of?.list === "garments" && isSariEnd(b.recipe.garments[p.of.i]));
  return wrap ? sari(b, parts, wrap, end) : parts;
}

type Torso = { y: number; x: number; f: number; k: number };
/** what is worn over something else lies outside it at every height: a waistcoat over a shirt, a coat over a waistcoat */
function stacked(b: Body, parts: Part[]): Part[] {
  const on = (p: Part) => p.what === "garment" && p.group === "torso" && p.shape.kind === "loft" && ringsOf(p).length > 1, m = 0.012 * b.H, rows: Torso[][] = [];
  const order = parts.map((p, i) => ({ p, i })).filter((q) => on(q.p)).sort((x, y) => (x.p.layer ?? 1) - (y.p.layer ?? 1) || x.i - y.i), done = new Map<number, Part>(), of = new Map<number, number>();
  const at = (l: Torso[], y: number): Torso | null => { if (y < l[0].y - 0.02 || y > l[l.length - 1].y + 0.02) return null; let i = 0; while (i < l.length - 2 && l[i + 1].y < y) i++; const p = l[i], q = l[i + 1] ?? p, t = Math.max(0, Math.min(1, (y - p.y) / (q.y - p.y || 1))); return { y, x: p.x + (q.x - p.x) * t, f: p.f + (q.f - p.f) * t, k: p.k + (q.k - p.k) * t }; };
  for (const { p, i } of order) {
    const g = p.of?.i ?? -1, under = rows.filter((_, n) => of.get(n) !== g), rings = !under.length || (p.layer ?? 1) < 2 ? ringsOf(p) : ringsOf(p).map((r) => { const y = rank(b, r); let x = r.rx, f = (r.cz ?? 0) + r.rz, k = r.rz - (r.cz ?? 0); for (const l of under) { const u = at(l, y); if (u) { x = Math.max(x, u.x + m); f = Math.max(f, u.f + m); k = Math.max(k, u.k + m); } } return { ...r, rx: x, rz: (f + k) / 2, cz: (f - k) / 2 }; });
    done.set(i, { ...p, shape: { ...p.shape, rings } as Loft }); of.set(rows.length, g); rows.push(rings.map((r) => ({ y: rank(b, r), x: r.rx, f: (r.cz ?? 0) + r.rz, k: r.rz - (r.cz ?? 0) })).sort((q, r) => q.y - r.y));
  }
  return parts.map((p, i) => done.get(i) ?? p);
}
/** the rings of a garment named from the neck down, whichever way it was cut */
const downward = (b: Body, p: Part): Part => (sculptIn(b.recipe.build) && p.what === "garment" && p.group === "torso" && p.shape.kind === "loft" && rank(b, ringsOf(p)[0]) < rank(b, ringsOf(p)[ringsOf(p).length - 1]) ? { ...p, shape: { ...p.shape, rings: [...ringsOf(p)].reverse() } as Loft } : p);
/** a trunk of clay is one egg: cloth goes straight over the hollow of a waist and under a chest, it never shows a shelf */
const plump = (b: Body, p: Part): Part => {
  if (p.what !== "garment" || p.group !== "torso" || p.shape.kind !== "loft" || (p.of?.list === "garments" && isSari(b.recipe.garments[p.of.i]))) return p; const l = ringsOf(p), y = l.map((r) => rank(b, r)), k = b.recipe.build && /blouse|frock/.test(b.recipe.garments[p.of?.i ?? -1]?.what ?? "") ? 0.95 : 0.985;
  const hull = (v: number[]) => v.map((a, i) => { let m = a; for (let u = 0; u < i; u++) for (let d = i + 1; d < v.length; d++) if (y[u] !== y[d]) m = Math.max(m, k * (v[u] + (v[d] - v[u]) * ((y[u] - y[i]) / (y[u] - y[d])))); return m; }), X = hull(l.map((r) => r.rx)), F = hull(l.map((r) => (r.cz ?? 0) + r.rz)), K = hull(l.map((r) => r.rz - (r.cz ?? 0)));
  // (thumbed over: where two straight runs of it meet over a belly there is a curve and no edge)
  const thumb = (v: number[]) => { let o = v; for (let n = 0; n < 3; n++) o = o.map((a, i) => (i < 1 || i > o.length - 2 ? a : (o[i - 1] + 2 * a + o[i + 1]) / 4)); return o; }, x1 = thumb(X), f1 = thumb(F), k1 = thumb(K);
  const out = l.map((r, i) => ({ ...r, rx: x1[i], rz: (f1[i] + k1[i]) / 2, cz: (f1[i] - k1[i]) / 2 }));
  // (what is worn on the bare skin closes round the neck: on wide shoulders its edge stood off like the rim of a tin)
  if (!l[0].arc && y[0] > 0.9 && /^s/.test(l[0].bone)) { const n = b.girth(1), w = Math.max(n.rx * 1.12, 0.05 * b.H); if (out[0].rx > w * 1.3) out.unshift({ ...out[0], y: out[0].y + 0.022 * b.H, rx: w * 1.22, rz: Math.max(n.rz * 1.2, w * 1.05), cz: n.cz ?? 0 }); }
  return { ...p, shape: { ...p.shape, rings: out } as Loft };
};
/** a dress and a long shirt open from the waist to the hem in one line: never a barrel at the hips with a tube under it */
const bell = (b: Body, p: Part): Part => {
  if (p.what !== "garment" || p.shape.kind !== "loft" || p.group === "back") return p; const l = ringsOf(p), n = l.length - 1; if (!/^k/.test(l[n].bone) || p.of?.list !== "garments" || isSari(b.recipe.garments[p.of.i])) return p;
  const i0 = Math.max(0, l.findIndex((r) => rank(b, r) < 0.42)), y0 = rank(b, l[i0]), y1 = rank(b, l[n]), flare = b.recipe.garments[p.of.i]?.flare ?? 0.15, X = Math.max(l[n].rx, l[i0].rx * (1.02 + 0.34 * flare)), Z = Math.max(l[n].rz, l[i0].rz * (1.02 + 0.3 * flare));
  return { ...p, shape: { ...p.shape, rings: l.map((r, i) => { if (i <= i0) return r; const y = rank(b, r), t = (y0 - y) / (y0 - y1 || 1), g = y > -0.05 ? b.girth(Math.max(0, y)) : null, pad = 0.014 * b.H; return { ...r, rx: Math.max(l[i0].rx + (X - l[i0].rx) * t, g ? g.rx + pad : 0), rz: Math.max(l[i0].rz + (Z - l[i0].rz) * t, g ? g.rz + pad : 0), cz: (l[i0].cz ?? 0) * (1 - t) }; }) } as Loft };
};
/**
 * WHAT MAKES CLOTH OF CLAY READ AS CLOTH: it is thick. Every sleeve, leg and hem ends in a rolled edge, a shirt has a collar of two
 * flaps and buttons down the front, a round-necked one a rib round the neck. All of it follows the cloth as it was cut.
 */
function trimmed(b: Body, parts: Part[]): Part[] {
  const H = b.H, out: Part[] = [], th = 0.011 * H;
  for (const p of parts) {
    out.push(p); if (!["garment", "sleeve", "leg-cloth"].includes(p.what) || p.shape.kind !== "loft") continue; const l = ringsOf(p), n = l.length - 1; if (n < 1) continue;
    const g = p.of?.list === "garments" ? b.recipe.garments[p.of.i] : undefined, limb = /^(arm|leg)/.test(p.group); if (limb && /^s\d/.test(l[n].bone)) continue;
    const dir = l[n - 1].bone === l[n].bone ? Math.sign(l[n].y - l[n - 1].y) || 1 : /^s/.test(l[n].bone) ? -1 : 1, e = l[n], edge = (id: string, r: Ring, d: number, w: number, color: string) => out.push({ ...p, id: `${p.id}.${id}`, color, pattern: undefined, shape: { kind: "loft", rings: [[-2.6, 0.1], [-2.1, 0.75], [-1.1, 1], [-0.2, 0.8], [0.25, 0.1]].map(([y, k]) => ({ ...r, y: r.y + d * y * w, rx: r.rx + k * w * 0.8, rz: r.rz + k * w * 0.8 })) } } as Part);
    edge("hem", e, dir, limb ? th * 1.15 : th, shade(p.color, -0.07));
    if (limb || p.what !== "garment" || !g || p.group !== "torso" || !/^s/.test(l[0].bone) || rank(b, l[0]) < 0.8) continue;
    const top = l[0], shirt = /shirt|uniform|coat|jacket|panjabi|kurta|robe|suit/.test(g.what) && !/t-?shirt|undershirt/.test(g.what), arc = (a: number, dy: number, k: number, r: number): Ring => { const q = (a * Math.PI) / 180; return { bone: top.bone, y: top.y + dy * H, cx: Math.sin(q) * top.rx * k, cz: (top.cz ?? 0) + Math.cos(q) * top.rz * k, rx: r * H, rz: r * H } as Ring; };
    const roll = (id: string, pts: Ring[], color: string) => out.push({ ...p, id: `${p.id}.${id}`, color, pattern: undefined, layer: 2, shape: { kind: "loft", rings: pts.map((r, i) => { const u = pts[Math.max(0, i - 1)], v = pts[Math.min(pts.length - 1, i + 1)], d = [(v.cx ?? 0) - (u.cx ?? 0), v.y - u.y, (v.cz ?? 0) - (u.cz ?? 0)], m = Math.hypot(...d) || 1; return { ...r, dir: d.map((x) => x / m) as [number, number, number] }; }) } } as Part);
    if (l[0].arc) continue;
    if (!shirt) { roll("rib", Array.from({ length: 17 }, (_, i) => arc((i / 16) * 360, 0, 1.0, 0.0105)), shade(p.color, -0.1)); continue; }
    for (const s of [-1, 1]) roll(`collar${s}`, [arc(s * 180, 0.016, 0.98, 0.016), arc(s * 140, 0.015, 1, 0.017), arc(s * 100, 0.012, 1.04, 0.018), arc(s * 62, 0.004, 1.1, 0.02), arc(s * 34, -0.012, 1.2, 0.022), arc(s * 24, -0.036, 1.3, 0.012)], shade(p.color, 0.06));
    const F = l.map((r) => ({ r, y: rank(b, r), f: (r.cz ?? 0) + r.rz })).sort((x, y) => y.y - x.y), T = b.spine.n, seg = b.spine.seg;
    for (let i = 0; i < 4; i++) { const y = 0.82 - i * 0.2; let k = 0; while (k < F.length - 2 && F[k + 1].y > y) k++; const a = F[k], c = F[k + 1], t = Math.max(0, Math.min(1, (a.y - y) / (a.y - c.y || 1))), z = a.f + (c.f - a.f) * t, s = Math.max(0, Math.min(T - 1, Math.floor(y * T))); out.push({ ...p, id: `${p.id}.button${i}`, what: "worn", color: shade(p.color, -0.45), pattern: undefined, layer: 2, shape: { kind: "solid", solid: "ball", bone: `s${s}`, at: [0, (y * T - s) * seg, z + 0.002 * H], size: [0.0095 * H, 0.0095 * H, 0.006 * H], rot: [0, 0, 0] } } as Part); }
  }
  return out;
}
export function tailor(b: Body): Part[] {
  const parts = cutOut(b).map((p) => downward(b, p)); if (!sculptIn(b.recipe.build) || b.form !== "upright") return parts;
  // (under cloth that goes all round the body lies a little deeper, or its skin shows as a slit where two pieces of cloth meet)
  const clad = parts.some((p) => p.what === "garment" && p.group === "torso" && p.shape.kind === "loft" && !p.shape.rings.some((r) => r.arc)), /* (and trousers lie inside the shirt that hangs over them, or they come through its hem) */ over = parts.some((p) => p.what === "garment" && p.group === "torso" && p.shape.kind === "loft" && p.shape.rings.some((r) => rank(b, r) < 0.12)), under = (p: Part): Part => over && p.what === "leg-cloth" && p.shape.kind === "loft" && p.shape.rings.some((r) => /^s\d/.test(r.bone)) ? { ...p, shape: { ...p.shape, rings: p.shape.rings.map((r) => (/^s\d/.test(r.bone) ? { ...r, rx: r.rx * 0.88, rz: r.rz * 0.88 } : r)) } } : (clad && (p.what === "body" || /^hip/.test(p.id)) && p.shape.kind === "loft" ? { ...p, shape: { ...p.shape, rings: p.shape.rings.map((r) => (rank(b, r) > 0.82 ? r : { ...r, rx: r.rx * 0.88, rz: r.rz * 0.88 })) } } : p);
  return trimmed(b, stacked(b, parts.map((p) => under(bell(b, plump(b, p))))));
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
