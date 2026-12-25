import { legsAt, type Body, type Frame, type Part, type Ring } from "../../recipe";
import { inOnePiece } from "../body3";
import { hood } from "./cast";
import { heightOf, legRoom, outside, rank } from "../fit";
import { isSari, isSariEnd } from "../../recipe/dress";
import { sits } from "../lap3";
import { mix, shade } from "../../place/light";
import { hair } from "./hair";

/**
 * THE CUT OF A BODY FOR A PICTURE OF 360 DOTS. A stout recipe is as round as a drum: at this size that is one blob of
 * cloth with two hands stuck to it. Here the trunk keeps its character but not its girth, so sleeves, elbows and
 * forearms always stand clear of it; a woman's trunk has a waist; and a sari is what a sari is: a blouse, pleats, a
 * border, an end thrown over the shoulder, and feet under the hem.
 */
const squeeze = (r: number, lim: number) => (r <= lim ? r : lim + (r - lim) * 0.2);
const hash = (s: string) => { let h = 7; for (const c of s) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return h; };
/** what is left of a girth: how wide, how deep, and how far forward the belly lies */
const cut = (b: Body, woman: boolean) => {
  const hr = b.head.rx, X = 1.42 * hr, Z = 1.12 * hr, /* over the two thighs the trunk is never narrower than they are */ hips = legsAt(b.limbs, 0.04).x;
  return (r: Ring): Ring => {
    const t = heightOf(b, r), hem = /^k\d/.test(r.bone), w = woman && t !== null ? 1 - 0.13 * Math.exp(-(((t - 0.5) / 0.16) ** 2)) : 1, low = t !== null && t < 0.2 ? 0.9 + t * 0.5 : 1;
    if (t === null && !hem) return r; const q = { ...r, rx: Math.max(squeeze(r.rx, X) * w * (hem ? 0.96 : 1), t !== null && !woman ? Math.min(r.rx, hips * Math.max(0, 1 - Math.max(0, t - 0.12) * 0.55)) : 0), rz: squeeze(r.rz, Z) * w * low * (hem ? 0.96 : 1), ...(r.cz ? { cz: r.cz * 0.55 } : {}) }; return hem ? legRoom(b, q) : q;
  };
};
const stoutly = (b: Body) => b.form === "upright" && !b.head.onBody && b.girth(0.4).rx > 1.35 * b.head.rx;

function sari(b: Body, parts: Part[], wrap: Part, end: Part | undefined): Part[] {
  const S = wrap.shape as { kind: "loft"; rings: Ring[] }, h = hash(b.key), c = wrap.color, c2 = wrap.color2 && wrap.color2 !== c ? wrap.color2 : shade(c, 0.35), out: Part[] = [], hr = b.head.rx;
  const k = (id: string, rings: Ring[], color: string, group = wrap.group, o: Partial<Part> = {}): Part => ({ ...wrap, id: `${wrap.id}.${id}`, group, color, color2: c2, pattern: undefined, shape: { kind: "loft", rings }, ...o }) as Part;
  // up to the waist only: the blouse is seen over it
  const up = S.rings.filter((r) => { const t = heightOf(b, r); return t === null || t < 0.5; }), hem = up.filter((r) => /^k/.test(r.bone)), body = [...up].sort((p, q) => rank(b, p) - rank(b, q));
  // plain, dotted, flowered or striped, by who wears it
  out.push({ ...wrap, pattern: (["none", "dots", "flowers", "stripes"] as const)[h % 4], color2: shade(c, h % 4 === 3 ? -0.22 : 0.3), shape: { kind: "loft", rings: body } } as Part);
  const front = body.filter((r) => (heightOf(b, r) ?? -1) < 0.3), wide = (r: Ring, m: number, a0: number, a1: number): Ring => ({ ...r, rx: r.rx + m * hr, rz: r.rz + m * hr, arc: [a0, a1] });
  // pleats tucked in at the middle of the front, opening a little towards the hem
  for (let i = 0; i < 4; i++) out.push(k(`pleat${i}`, front.map((r) => { const q = /^k/.test(r.bone) ? 1.25 : 1, a = (-30 + i * 17) * q; return wide(r, 0.045, a, a + 8 * q); }), shade(c, -0.26), "skirt"));
  const last = hem.sort((p, q) => rank(b, p) - rank(b, q))[0]; if (last) { const l = b.skirt.len * 0.16; out.push(k("hem", [wide({ ...last, y: last.y + 0.004 * b.H }, 0.06, 0, 360), wide({ ...last, y: last.y - l }, 0.05, 0, 360)], c2, "skirt")); }
  // the end: from the hip across the chest to one shoulder, a broad cloth with a border on both its edges, then down the back
  if (end) {
    const g = cut(b, true), T = b.spine.n, ring = (t: number, m: number, a0: number, a1: number): Ring => { const q = b.girth(Math.min(1, t)), i = Math.min(T - 1, Math.floor(t * T)), r = g({ bone: `s${i}`, y: (t * T - i) * b.spine.seg, rx: q.rx, rz: q.rz, cz: q.cz } as Ring); return wide(r, m, a0, a1); };
    const F = [0.3, 0.4, 0.52, 0.64, 0.76, 0.88, 0.98], a = (t: number): [number, number] => { const u = (t - 0.3) / 0.68; return [-84 + u * 92, -8 + u * 84]; }, B = [0.98, 0.86, 0.72, 0.58, 0.44, 0.3, 0.16], z = (t: number): [number, number] => { const u = (0.98 - t) / 0.8; return [96 + u * 12, 168 + u * 12]; };
    const band = (id: string, list: number[], f: (t: number) => [number, number], grp: string) => { out.push(k(id, list.map((t) => ring(t, 0.13, ...f(t))), shade(c, 0.07), grp as Part["group"], { layer: 2 } as Partial<Part>)); for (const [n, s] of [["a", 0], ["b", 1]] as const) out.push(k(id + n, list.map((t) => { const e = f(t); return ring(t, 0.16, s ? e[1] - 11 : e[0], s ? e[1] : e[0] + 11); }), c2, grp as Part["group"], { layer: 2 } as Partial<Part>)); };
    band("end", F, a, "torso"); band("fall", [...B].reverse(), z, "back"); out.push(k("tip", [ring(0.16, 0.17, 108, 180), ring(0.25, 0.17, 107, 179)], c2, "back"));
  }
  return [...parts.filter((p) => p !== wrap && p.of?.i !== wrap.of?.i && !(end && p.of?.list === "garments" && p.of?.i === end.of?.i)), ...out];
}
/** a shirt that ends at the hip goes into the lungi or the skirt it is worn with: cut off under the waistband, or its hem shows through the wrap in rags when the hip bends */
function tucked(b: Body, parts: Part[]): Part[] {
  const wraps = parts.filter((p) => p.what === "garment" && p.shape.kind === "loft" && p.shape.rings.some((r) => /^k\d/.test(r.bone)) && p.shape.rings.every((r) => !r.arc)), hemOf = (p: Part) => Math.max(...(p.shape as { rings: Ring[] }).rings.map((r) => heightOf(b, r) ?? -1)); if (!wraps.length) return parts;
  return parts.map((p) => { const w = p.what === "garment" && p.shape.kind === "loft" && p.group === "torso" ? wraps.find((q) => q !== p && q.of?.i !== p.of?.i) : undefined; if (!w || p.shape.kind !== "loft") return p; const band = hemOf(w), rings = p.shape.rings; if (band < 0 || band > 0.6 || rings.some((r) => /^k/.test(r.bone) || r.arc)) return p; const keep = rings.filter((r) => { const t = heightOf(b, r); return t === null || t > band - 0.07; }); return keep.length < 2 || keep.length === rings.length ? p : { ...p, shape: { ...p.shape, rings: keep } }; });
}

/** a shirt over trousers hangs clear of the hips at its hem, or they come through it in rags */
const clear = (b: Body, p: Part): Part => { if (p.what !== "garment" || p.group !== "torso" || p.shape.kind !== "loft" || p.shape.rings.some((r) => /^k/.test(r.bone) || r.arc)) return p; return { ...p, shape: { ...p.shape, rings: p.shape.rings.map((r) => { const t = heightOf(b, r); if (t === null || t > 0.34) return r; const w = 1 + 0.13 * Math.min(1, (0.34 - t) / 0.24); return { ...r, rx: r.rx * w, rz: r.rz * w }; }) } }; };
/** whoever only stands about in a crowd wears the dust of the place: the eye goes to the ones the story is about */
const dusty = (b: Body, p: Part): Part => (/^crowd/.test((b.recipe as { id?: string }).id ?? "") ? { ...p, color: mix(shade(p.color, -0.34), "#5a5868", 0.3), ...(p.color2 ? { color2: mix(shade(p.color2, -0.34), "#5a5868", 0.3) } : {}) } : p);
export const tailor = (b: Body): Part[] => { hair.is(b.recipe.hair.color); return [...tucked(b, cutOut(b)), ...hood(b)].map((p) => dusty(b, spectacles(b, clear(b, p)))); };
/** glasses lie on the face and turn round it with the brow; as flat rings before the eyes the far one hangs in the air beside the head */
function spectacles(b: Body, p: Part): Part {
  if (p.what !== "glasses" || p.shape.kind !== "solid" || p.shape.solid !== "ring" || b.head.onBody) return p; const { at, size } = p.shape, side = at[0] / b.head.rx, z = b.head.rz * Math.sqrt(Math.max(0.1, 1 - (at[1] / b.head.h) ** 2 - side ** 2)) + size[1] * 0.6;
  return { ...p, shape: { ...p.shape, at: [at[0] * 0.96, at[1], Math.min(at[2], z)], size: [size[0] * 0.88, size[1], size[2] * 0.88], rot: [p.shape.rot[0], p.shape.rot[1], p.shape.rot[2]] } };
}
function cutOut(b: Body): Part[] {
  if (b.form !== "upright") return inOnePiece(b.parts);
  const skirt = b.parts.find((p) => p.group === "skirt" && p.of?.list === "garments" && isSari(b.recipe.garments[p.of.i])), stout = stoutly(b), g = cut(b, !!skirt);
  if (!stout && !skirt) return outside(b, inOnePiece(b.parts));
  const flat = (p: Part) => p.layer === 2 && (p.group === "torso" || p.group === "back") && p.what === "worn" && p.shape.kind === "loft" && p.shape.rings.every((r) => !r.arc && r.rz < 0.05 * b.H);
  let parts = b.parts.map((p): Part => {
    // a buckle, a badge or a pocket moves in with the front it sits on
    if (p.shape.kind === "solid" && p.what === "worn" && p.group === "torso" && /^s\d/.test(p.shape.bone)) { const t = heightOf(b, { bone: p.shape.bone, y: p.shape.at[1] } as Ring) ?? 0.4, q = b.girth(t), n = g({ bone: p.shape.bone, y: p.shape.at[1], rx: q.rx, rz: q.rz, cz: q.cz } as Ring), s = p.shape.at[2] < 0 ? -1 : 1; return { ...p, shape: { ...p.shape, at: [p.shape.at[0], p.shape.at[1], p.shape.at[2] - s * (q.rz + s * (q.cz ?? 0) - n.rz - s * (n.cz ?? 0))] } }; }
    // the seat of the trousers is cut with the trunk above it, or somebody stout stands in a tub
    if (stout && p.shape.kind === "loft" && /^leg/.test(p.group) && /^s\d/.test(p.shape.rings[0].bone)) return { ...p, shape: { ...p.shape, rings: p.shape.rings.map((r) => { const cx = r.cx ?? 0, out = Math.abs(cx) + r.rx, n = g({ ...r, rx: out, cx: 0 }), k = Math.min(1, (n.rx + 0.003 * b.H) / out); return { ...r, rx: r.rx * k, cx: cx * k, rz: Math.min(r.rz, n.rz + 0.003 * b.H) }; }) } };
    if (p.shape.kind !== "loft" || /^(arm|leg|head)/.test(p.group)) return p.what === "foot" && skirt && p.shape.kind === "solid" ? { ...p, shape: { ...p.shape, at: [p.shape.at[0], p.shape.at[1], p.shape.at[2] + b.head.rx * 0.22], size: [p.shape.size[0] * 1.15, p.shape.size[1] * 1.1, p.shape.size[2] * 1.25] } } : p;
    // a scarf or a sash moves in with the chest under it
    if (flat(p)) return { ...p, shape: { ...p.shape, rings: p.shape.rings.map((r) => { const t = heightOf(b, r); if (t === null) return r; const q = b.girth(t), n = g({ bone: r.bone, y: r.y, rx: q.rx, rz: q.rz, cz: q.cz } as Ring), s = (r.cz ?? 0) < 0 ? -1 : 1; return { ...r, cz: (r.cz ?? 0) - s * (q.rz + s * (q.cz ?? 0) - n.rz - s * (n.cz ?? 0)) }; }) } };
    return { ...p, shape: { ...p.shape, rings: p.shape.rings.map(g) } };
  });
  parts = outside(b, inOnePiece(parts)); if (!skirt) return parts;
  const wrap = parts.find((p) => p.of?.list === "garments" && p.of.i === skirt.of!.i && p.shape.kind === "loft" && (p.shape as { rings: Ring[] }).rings.some((r) => /^k/.test(r.bone))), end = b.parts.find((p) => flat(p) && p.of?.list === "garments" && isSariEnd(b.recipe.garments[p.of.i]));
  return wrap ? sari(b, parts, wrap, end) : parts;
}

/** a stout one's thighs are hidden by the belly when they sit: they come forward until the knees are seen before it */
export function stance(f: Frame): void {
  const b = f.body; if (b.form !== "upright" || b.head.onBody || sits(f) !== "seat") return; const up = f.bones.s0, g = cut(b, false)({ bone: "s0", y: 0, rx: b.girth(0.35).rx, rz: b.girth(0.35).rz, cz: b.girth(0.35).cz } as Ring), belly = g.rz + (g.cz ?? 0) + 0.45 * b.head.rx;
  for (const l of b.limbs) {
    if (l.use !== "leg" || l.seg.length !== 2) continue; const h = f.bones[`${l.id}.0`], k = f.bones[`${l.id}.1`], e = f.bones[`${l.id}.e`]; if (!h || !k || !e) continue;
    const d = [k.p[0] - h.p[0], k.p[1] - h.p[1], k.p[2] - h.p[2]], fwd = d[0] * up.z[0] + d[1] * up.z[1] + d[2] * up.z[2], m = Math.hypot(...d) || 1, level = Math.max(0, Math.min(1, (fwd / m - 0.35) / 0.4)); if (level <= 0 || fwd >= belly) continue;
    const q = 1 + (Math.min(2, belly / Math.max(fwd, 0.4 * m)) - 1) * level, mv = d.map((v) => v * (q - 1));
    f.bones[`${l.id}.0`] = { ...h, y: [h.y[0] * q, h.y[1] * q, h.y[2] * q] }; for (const [id, x] of [[`${l.id}.1`, k], [`${l.id}.e`, e]] as const) f.bones[id] = { ...x, p: [x.p[0] + mv[0], x.p[1] + mv[1] * 0.2, x.p[2] + mv[2]] };
  }
}
