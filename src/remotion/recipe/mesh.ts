import type { Part, Ring } from "./body";
import { at, cross, len, turned, unit, type P3, type Xf } from "./math";
import type { Frame } from "./solve";

/**
 * A part as points and triangles, for the 3D styles. `meshOf` is made ONCE per part: every vertex belongs to one bone
 * and is given in that bone's own space, so a style can load it as a skinned mesh, or a lump per bone, and afterwards
 * only moves bones. `placeMesh` gives the same vertices in body space for one frame.
 */
export type PartMesh = { bones: string[]; /** per vertex: which of `bones` */ skin: Uint16Array; /** xyz per vertex, in its bone's space */ local: Float32Array; index: Uint32Array };

/** the points of one ring in its bone's space, from arc[0] to arc[1] (all the way round when there is no arc) */
export function ringPoints(r: Ring, k = 16): P3[] {
  const [a0, a1] = r.arc ?? [0, 360], n = r.n ?? 2, steps = r.arc ? k + 1 : k;
  let u: P3 = [1, 0, 0], v: P3 = [0, 0, 1];
  if (r.dir) { const d = unit(r.dir); u = unit(cross(Math.abs(d[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], d)); if (len(cross(Math.abs(d[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], d)) < 1e-4) u = [1, 0, 0]; v = cross(u, d); }
  return Array.from({ length: steps }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / k) * Math.PI) / 180, s = Math.sin(a), c = Math.cos(a), q = n > 2.05 ? Math.pow(Math.abs(s) ** n + Math.abs(c) ** n, -1 / n) : 1;
    const x = s * q * r.rx, z = c * q * r.rz;
    return [(r.cx ?? 0) + u[0] * x + v[0] * z, r.y + u[1] * x + v[1] * z, (r.cz ?? 0) + u[2] * x + v[2] * z];
  });
}
/** a bar's rings with round ends */
export function rounded(rings: Ring[]): Ring[] {
  const first = rings[0], last = rings[rings.length - 1]; if (!first.dir || !last.dir) return rings;
  const cap = (r: Ring, s: 1 | -1): Ring[] => [0.5, 0.86, 0.985].map((q) => { const k = Math.sqrt(1 - q * q), d = r.dir!; return { ...r, cx: (r.cx ?? 0) + d[0] * r.rx * q * s, y: r.y + d[1] * r.rx * q * s, cz: (r.cz ?? 0) + d[2] * r.rx * q * s, rx: r.rx * k, rz: r.rz * k }; });
  return [...cap(first, -1).reverse(), ...rings, ...cap(last, 1)];
}

const solidMesh = (s: Extract<Part["shape"], { kind: "solid" }>, k: number): { p: P3[]; i: number[] } => {
  const p: P3[] = [], i: number[] = [], [X, Y, Z] = s.size;
  const grid = (rows: { y: number; r: number }[]) => { rows.forEach((q) => { for (let a = 0; a < k; a++) { const t = (a / k) * Math.PI * 2; p.push([Math.sin(t) * q.r * X, q.y * Y, Math.cos(t) * q.r * Z]); } }); for (let r = 0; r < rows.length - 1; r++) for (let a = 0; a < k; a++) { const b = (a + 1) % k, o = r * k, u = o + k; i.push(o + a, o + b, u + b, o + a, u + b, u + a); } };
  switch (s.solid) {
    case "box": case "sheet": { const c = Math.min(0.35, s.round ?? 0.18), z = s.solid === "sheet" ? Math.min(Z, Math.min(X, Y) * 0.12) : Z; const sq = (y: number, e: number) => { for (let a = 0; a < 16; a++) { const t = (a / 16) * Math.PI * 2, S = Math.sin(t), C = Math.cos(t), q = Math.pow(Math.abs(S) ** 8 + Math.abs(C) ** 8, -1 / 8) * e; p.push([S * q * X, y * Y, C * q * z]); } }; ([[-1, 0.001], [-1, 1 - c * 0.4], [-1 + c * 0.4, 1], [1 - c * 0.4, 1], [1, 1 - c * 0.4], [1, 0.001]] as const).forEach(([y, e]) => sq(y, e)); for (let r = 0; r < 5; r++) for (let a = 0; a < 16; a++) { const b = (a + 1) % 16, o = r * 16, u = o + 16; i.push(o + a, o + b, u + b, o + a, u + b, u + a); } break; }
    case "cylinder": grid([{ y: -1, r: 0.001 }, { y: -1, r: 0.94 }, { y: -0.9, r: 1 }, { y: 0.9, r: 1 }, { y: 1, r: 0.94 }, { y: 1, r: 0.001 }]); break;
    case "cone": grid([{ y: -1, r: 0.001 }, { y: -1, r: 1 }, { y: -0.92, r: 1 }, { y: 0.9, r: 0.08 }, { y: 1, r: 0.001 }]); break;
    case "capsule": { const e = Math.min(1, Math.max(X, Z) / Math.max(1e-6, Y)); grid([-1, -0.86, -0.5, 0].map((q) => ({ y: -1 + e * (1 + q), r: Math.sqrt(1 - q * q) + 0.001 })).concat([0, 0.5, 0.86, 1].map((q) => ({ y: 1 - e * (1 - q), r: Math.sqrt(1 - q * q) + 0.001 })))); break; }
    case "ring": { const m = 8; for (let a = 0; a < k; a++) for (let b = 0; b < m; b++) { const t = (a / k) * Math.PI * 2, q = (b / m) * Math.PI * 2, w = Y * Math.cos(q); p.push([Math.sin(t) * (X + w), Y * Math.sin(q), Math.cos(t) * (Z + w)]); } for (let a = 0; a < k; a++) for (let b = 0; b < m; b++) { const a2 = (a + 1) % k, b2 = (b + 1) % m; i.push(a * m + b, a * m + b2, a2 * m + b2, a * m + b, a2 * m + b2, a2 * m + b); } break; }
    default: grid(Array.from({ length: 9 }, (_, q) => { const t = (q / 8 - 0.5) * Math.PI; return { y: Math.sin(t), r: Math.max(0.001, Math.cos(t)) }; }));
  }
  const f = turned(s.at, s.rot[0], s.rot[1], s.rot[2]);
  return { p: p.map((q) => at(f, q)), i };
};
const kept = new WeakMap<Part, Map<number, PartMesh>>();
/** `round`: how many points go round it (6 for a low-poly look, 20 for a smooth one). Triangles face outwards. */
export function meshOf(part: Part, round = 16): PartMesh {
  let m = kept.get(part); if (!m) { m = new Map(); kept.set(part, m); }
  const had = m.get(round); if (had) return had;
  let out: PartMesh;
  if (part.shape.kind === "solid") { const s = solidMesh(part.shape, round); out = { bones: [part.shape.bone], skin: new Uint16Array(s.p.length), local: new Float32Array(s.p.flat()), index: new Uint32Array(s.i) }; }
  else {
    const rings = rounded(part.shape.rings), bones = [...new Set(rings.map((r) => r.bone))], pts = rings.map((r) => ringPoints(r, round)), w = pts[0].length, open = !!rings.some((r) => r.arc), skin: number[] = [], local: number[] = [], index: number[] = [];
    // rings of one loft all have an arc or none; a full ring among arcs is walked the same number of steps
    const even = rings.map((r, i) => (pts[i].length === w ? pts[i] : ringPoints({ ...r, arc: r.arc ?? [0, 360] }, round))), W2 = open ? round + 1 : w;
    (open ? rings.map((r) => ringPoints({ ...r, arc: r.arc ?? [0, 360] }, round)) : even).forEach((q, i) => { for (const v of q) { local.push(...v); skin.push(bones.indexOf(rings[i].bone)); } });
    for (let r = 0; r < rings.length - 1; r++) for (let a = 0; a < (open ? W2 - 1 : W2); a++) { const b = open ? a + 1 : (a + 1) % W2, o = r * W2, u = o + W2; index.push(o + a, o + b, u + b, o + a, u + b, u + a); }
    if (!open) for (const [r, flip] of [[0, true], [rings.length - 1, false]] as [number, boolean][]) { const c = rings[r]; if (c.rx < 0.002) continue; const o = local.length / 3; local.push(c.cx ?? 0, c.y, c.cz ?? 0); skin.push(bones.indexOf(c.bone)); for (let a = 0; a < W2; a++) { const b = (a + 1) % W2; index.push(...(flip ? [o, r * W2 + b, r * W2 + a] : [o, r * W2 + a, r * W2 + b])); } }
    out = { bones, skin: new Uint16Array(skin), local: new Float32Array(local), index: new Uint32Array(index) };
  }
  m.set(round, out); return out;
}
/** the mesh's vertices in body space for this frame (xyz per vertex) */
export function placeMesh(m: PartMesh, f: Pick<Frame, "bones">, out = new Float32Array(m.local.length)): Float32Array {
  const bs = m.bones.map((b) => f.bones[b]);
  for (let i = 0; i < m.skin.length; i++) { const b = bs[m.skin[i]]; if (!b) continue; const q = at(b, [m.local[i * 3], m.local[i * 3 + 1], m.local[i * 3 + 2]]); out[i * 3] = q[0]; out[i * 3 + 1] = q[1]; out[i * 3 + 2] = q[2]; }
  return out;
}
/** a bone as a 4x4 matrix, column by column (three.js Matrix4.fromArray) */
export const matrixOf = (f: Xf): number[] => [...f.x, 0, ...f.y, 0, ...f.z, 0, ...f.p, 1];
