import * as THREE from "three";
import { mix, shade, type PlaceLight } from "../place/light";
import type { LayerName, PartUse, PlacePlan } from "../place/types";
import { rand } from "../stage/seed";

/**
 * THE PARTS OF EVERY 3D PLACE, for any look (look3.ts): trees by species, houses by material, skylines, hills, room
 * dressing, windows and walls, each made of boxes, cylinders, balls and sticks in metres with its foot at y 0.
 *
 * A builder never knows which style it is for: it asks a Mold for shapes, and the Mold takes them from the look's
 * `Shapes` (rounded lumps for clay, bare facets for an old game console) and merges them into one mesh, coloured per
 * vertex. Without shapes of its own a Mold makes plain low-poly ones.
 */
export const fin = (v: unknown, d = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : d);
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ───────────── the mould: shapes merged into one mesh, coloured per vertex ─────────────
const E = new THREE.Euler(), Q = new THREE.Quaternion(), P0 = new THREE.Vector3(), S0 = new THREE.Vector3(), MX = new THREE.Matrix4();
const COL = new THREE.Color();
type Bit = { pos: ArrayLike<number>; nor: ArrayLike<number>; r: number; g: number; b: number };
export type Tf = { rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number; glow?: boolean };
/** cached unit shapes, so a forest of icospheres costs one geometry each */
export const UNIT = {
  box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0).toNonIndexed(),
  ball0: new THREE.IcosahedronGeometry(1, 0),
  ball1: new THREE.IcosahedronGeometry(1, 1),
  cone4: new THREE.ConeGeometry(1, 1, 4, 1).translate(0, 0.5, 0).rotateY(Math.PI / 4).toNonIndexed(),
  cone6: new THREE.ConeGeometry(1, 1, 6, 1).translate(0, 0.5, 0).toNonIndexed(),
  cone8: new THREE.ConeGeometry(1, 1, 8, 1).translate(0, 0.5, 0).toNonIndexed(),
  dome: new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(),
  plane: new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).toNonIndexed(),
  ring: new THREE.TorusGeometry(1, 0.08, 4, 14).toNonIndexed(),
  // a triangular prism: the roof of a house, ridge along x at height 1, eaves at y 0 from z -0.5 to 0.5
  gable: (() => {
    const sh = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
    return new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, steps: 1 }).rotateY(Math.PI / 2).translate(-0.5, 0, 0).toNonIndexed();
  })(),
  /** a leaf or a frond: a flat blade from the origin out along +z */
  blade: new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5).toNonIndexed(),
};
const cylCache = new Map<string, THREE.BufferGeometry>();
const cylGeo = (r0: number, r1: number, seg: number) => {
  const k = `${r0.toFixed(3)}.${r1.toFixed(3)}.${seg}`;
  let g = cylCache.get(k);
  if (!g) { g = new THREE.CylinderGeometry(r0, r1, 1, seg, 1).translate(0, 0.5, 0).toNonIndexed(); if (cylCache.size < 400) cylCache.set(k, g); }
  return g;
};

/**
 * The forms a look makes everything of. Sizes are full sizes in the mould's own units; all stand on y 0 (a ball is
 * centred, a card stands on y 0 facing +z, a blade runs out along +z). Not indexed or indexed, with normals; cache them.
 */
export type Shapes = {
  box: (w: number, h: number, d: number) => THREE.BufferGeometry;
  /** r0 the top, r1 the bottom; kx, kz squash it */
  cyl: (r0: number, r1: number, h: number, kx: number, kz: number) => THREE.BufferGeometry;
  /** the three half sizes */
  ball: (rx: number, ry: number, rz: number) => THREE.BufferGeometry;
  cone: (rx: number, h: number, rz: number, four: boolean) => THREE.BufferGeometry;
  dome: (rx: number, ry: number, rz: number) => THREE.BufferGeometry;
  /** a roof: the ridge along x */
  gable: (w: number, h: number, d: number) => THREE.BufferGeometry;
  blade: (w: number, len: number) => THREE.BufferGeometry;
  card: (w: number, h: number) => THREE.BufferGeometry;
  ring: (r: number, thick: number) => THREE.BufferGeometry;
  stick: (r: number, len: number) => THREE.BufferGeometry;
};
/** Collects shapes (in metres, base at y 0 unless said) and merges them into one vertex-coloured mesh. */
export class Mold {
  private solid: Bit[] = [];
  private glowBits: Bit[] = [];
  /** `shapes`: the look's own forms (look3.ts); left out, plain low-poly ones */
  constructor(public paint: (hex: string) => string = (c) => c, private shapes: Shapes | null = null) {}
  /** any geometry, placed by position, rotation and scale */
  add(g: THREE.BufferGeometry, col: string, x: number, y: number, z: number, t: Tf = {}) {
    const geo = g.index ? g.toNonIndexed() : g;
    const pos = geo.getAttribute("position"), nor = geo.getAttribute("normal");
    if (!pos) return this;
    E.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, "YXZ"); Q.setFromEuler(E); P0.set(x, y, z); S0.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
    MX.compose(P0, Q, S0);
    const p = new Float32Array(pos.count * 3), n = new Float32Array(pos.count * 3);
    const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(MX);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(MX); p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z;
      if (nor) { v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); n[i * 3] = v.x; n[i * 3 + 1] = v.y; n[i * 3 + 2] = v.z; }
    }
    COL.set(t.glow ? col : this.paint(col));
    (t.glow ? this.glowBits : this.solid).push({ pos: p, nor: n, r: COL.r, g: COL.g, b: COL.b });
    return this;
  }
  box(w: number, h: number, d: number, col: string, x = 0, y = 0, z = 0, t: Tf = {}) { if (this.shapes) return this.add(this.shapes.box(w * (t.sx ?? 1), h * (t.sy ?? 1), d * (t.sz ?? 1)), col, x, y, z, { ...t, sx: 1, sy: 1, sz: 1 }); return this.add(UNIT.box, col, x, y, z, { ...t, sx: w * (t.sx ?? 1), sy: h * (t.sy ?? 1), sz: d * (t.sz ?? 1) }); }
  /** a cylinder (r0 top, r1 bottom) standing on its base */
  cyl(r0: number, r1: number, h: number, col: string, x = 0, y = 0, z = 0, t: Tf & { seg?: number } = {}) { if (this.shapes) return this.add(this.shapes.cyl(r0, r1, h, (t.sx ?? 1), (t.sz ?? 1)), col, x, y, z, { ...t, sx: 1, sy: 1, sz: 1 }); return this.add(cylGeo(1, r1 / Math.max(1e-3, r0), t.seg ?? 6), col, x, y, z, { ...t, sx: r0 * (t.sx ?? 1), sy: h, sz: r0 * (t.sz ?? 1) }); }
  ball(r: number, col: string, x = 0, y = 0, z = 0, t: Tf & { fine?: boolean } = {}) { if (this.shapes) return this.add(this.shapes.ball(r * (t.sx ?? 1), r * (t.sy ?? 1), r * (t.sz ?? 1)), col, x, y, z, { ...t, sx: 1, sy: 1, sz: 1 }); return this.add(t.fine ? UNIT.ball1 : UNIT.ball0, col, x, y, z, { ...t, sx: r * (t.sx ?? 1), sy: r * (t.sy ?? 1), sz: r * (t.sz ?? 1) }); }
  cone(r: number, h: number, col: string, x = 0, y = 0, z = 0, t: Tf & { seg?: 4 | 6 | 8 } = {}) { if (this.shapes) return this.add(this.shapes.cone(r * (t.sx ?? 1), h, r * (t.sz ?? 1), t.seg === 4), col, x, y, z, { ...t, sx: 1, sy: 1, sz: 1 }); return this.add(t.seg === 4 ? UNIT.cone4 : t.seg === 8 ? UNIT.cone8 : UNIT.cone6, col, x, y, z, { ...t, sx: r * (t.sx ?? 1), sy: h, sz: r * (t.sz ?? 1) }); }
  dome(r: number, col: string, x = 0, y = 0, z = 0, t: Tf = {}) { if (this.shapes) return this.add(this.shapes.dome(r * (t.sx ?? 1), r * (t.sy ?? 1), r * (t.sz ?? 1)), col, x, y, z, { ...t, sx: 1, sy: 1, sz: 1 }); return this.add(UNIT.dome, col, x, y, z, { ...t, sx: r * (t.sx ?? 1), sy: r * (t.sy ?? 1), sz: r * (t.sz ?? 1) }); }
  /** a gabled roof: w along the ridge, d across, h from eaves to ridge */
  gable(w: number, d: number, h: number, col: string, x = 0, y = 0, z = 0, t: Tf = {}) { if (this.shapes) return this.add(this.shapes.gable(w, h, d), col, x, y, z, { ...t, sx: 1, sy: 1, sz: 1 }); return this.add(UNIT.gable, col, x, y, z, { ...t, sx: w, sy: h, sz: d }); }
  /** a leaf or frond from (x, y, z) outwards: `ry` turns it round, `rx` bends it down (+) or up (-) */
  blade(w: number, len: number, col: string, x = 0, y = 0, z = 0, t: Tf = {}) { if (this.shapes) return this.add(this.shapes.blade(w, len), col, x, y, z, { ...t, sx: 1, sy: 1, sz: 1 }); return this.add(UNIT.blade, col, x, y, z, { ...t, sx: w, sy: 0.06, sz: len }); }
  /** a flat upright card facing +z (signs, panes, cloth) */
  card(w: number, h: number, col: string, x = 0, y = 0, z = 0, t: Tf = {}) { if (this.shapes) return this.add(this.shapes.card(w, h), col, x, y, z, { ...t, sx: 1, sy: 1, sz: 1 }); return this.add(UNIT.plane, col, x, y, z, { ...t, sx: w, sy: h }); }
  ring(r: number, col: string, x = 0, y = 0, z = 0, t: Tf = {}) { if (this.shapes) return this.add(this.shapes.ring(r, r * 0.08 * (t.sz ?? 1)), col, x, y, z, { ...t, sx: 1, sy: 1, sz: 1 }); return this.add(UNIT.ring, col, x, y, z, { ...t, sx: r, sy: r, sz: r }); }
  /** a stick between two points (branches, poles, wires) */
  stick(a: [number, number, number], b: [number, number, number], r: number, col: string, seg = 5) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
    if (len < 1e-4) return this;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    const e = new THREE.Euler().setFromQuaternion(q, "YXZ");
    if (this.shapes) return this.add(this.shapes.stick(r, len), col, a[0], a[1], a[2], { rx: e.x, ry: e.y, rz: e.z });
    return this.add(cylGeo(1, 1, seg), col, a[0], a[1], a[2], { rx: e.x, ry: e.y, rz: e.z, sx: r, sy: len, sz: r });
  }
  get empty() { return !this.solid.length && !this.glowBits.length; }
  get tris() { return [...this.solid, ...this.glowBits].reduce((s, b) => s + b.pos.length / 9, 0); }
  /** everything made so far as one geometry (position, normal, colour), for a look that finishes it itself; null when empty */
  geometry(glow = false): THREE.BufferGeometry | null { const b = glow ? this.glowBits : this.solid; return b.length ? Mold.geo(b) : null; }
  private static geo(bits: Bit[]): THREE.BufferGeometry {
    const n = bits.reduce((s, b) => s + b.pos.length, 0);
    const p = new Float32Array(n), nr = new Float32Array(n), c = new Float32Array(n);
    let o = 0;
    for (const b of bits) {
      p.set(b.pos as Float32Array, o); nr.set(b.nor as Float32Array, o);
      for (let i = 0; i < b.pos.length; i += 3) { c[o + i] = b.r; c[o + i + 1] = b.g; c[o + i + 2] = b.b; }
      o += b.pos.length;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nr, 3));
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    g.computeBoundingSphere();
    return g;
  }
  /** the merged mesh (and its glowing bits as a child), or null when nothing was made */
  build(mat: THREE.Material, glowMat?: THREE.Material, shadows = true): THREE.Object3D | null {
    if (this.empty) return null;
    const g = new THREE.Group();
    if (this.solid.length) { const m = new THREE.Mesh(Mold.geo(this.solid), mat); m.castShadow = shadows; m.receiveShadow = true; g.add(m); }
    if (this.glowBits.length && glowMat) { const m = new THREE.Mesh(Mold.geo(this.glowBits), glowMat); g.add(m); }
    return g;
  }
}
/** the one look every merged part shares: matte, faceted, coloured per vertex */
export const solidMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0.02 });
/** what shines: windows at night, lamps; its colour scale is turned up after dark (bloom catches > 1) */
export const glowMat = () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true });

// ───────────── the parts ─────────────
export type BCtx = { plan: PlacePlan; L: PlaceLight; layer: LayerName; night: boolean; frame: number };
export type Builder = (m: Mold, u: PartUse, c: BCtx) => { sway?: number; spin?: string; floats?: boolean } | void;
/** a seeded number 0..1 for draw `i` of this use (as the 2D parts' rv) */
export const rv = (u: PartUse, i: string | number) => rand(Math.floor(fin(u.v, 0.5) * 4294967295), i);
export const pick = <T,>(u: PartUse, i: string, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(rv(u, i) * list.length))];
export const optS = (u: PartUse, k: string, d: string) => { const v = u.o?.[k]; return typeof v === "string" && v ? v : d; };

// trees: every species is a trunk and a crown, sized in metres, with its own silhouette
const palmFronds = (m: Mold, u: PartUse, top: [number, number, number], n: number, len: number, droop: number, col: string, col2: string) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rv(u, `fa${i}`) * 0.5, d = droop + (rv(u, `fd${i}`) - 0.5) * 0.3;
    m.blade(0.35, len * 0.5, i % 2 ? col : col2, top[0], top[1], top[2], { ry: a, rx: d });
    // the far half of a frond hangs lower: a second leaf from its middle, bent further
    const mx = top[0] + Math.sin(a) * Math.cos(d) * len * 0.45, mz = top[2] + Math.cos(a) * Math.cos(d) * len * 0.45, my = top[1] - Math.sin(d) * len * 0.45;
    m.blade(0.3, len * 0.55, i % 2 ? col2 : col, mx, my, mz, { ry: a, rx: d + 0.45 });
  }
};
const crown = (m: Mold, u: PartUse, x: number, y: number, z: number, r: number, cols: string[], n = 5, flat = 0.75) => {
  for (let i = 0; i < n; i++) {
    const a = rv(u, `ca${i}`) * Math.PI * 2, d = i ? r * (0.45 + rv(u, `cd${i}`) * 0.35) : 0;
    m.ball(r * (i ? 0.62 + rv(u, `cr${i}`) * 0.25 : 0.85), cols[i % cols.length], x + Math.cos(a) * d, y + (rv(u, `cy${i}`) - 0.3) * r * 0.5, z + Math.sin(a) * d * 0.8, { sy: flat, fine: true });
  }
};
export const TREES: Record<string, Builder> = {
  palm_coconut: (m, u, c) => {
    const h = 8 + rv(u, "h") * 3, lean = (rv(u, "l") - 0.5) * 0.35, trunk = "#8a7058";
    let x = 0, y = 0;
    for (let i = 0; i < 4; i++) { const a = lean * (i / 3), len = h / 4; const nx = x - Math.sin(a) * len, ny = y + Math.cos(a) * len; m.stick([x, y, 0], [nx, ny, 0], 0.2 - i * 0.02, i % 2 ? trunk : shade(trunk, -0.08)); x = nx; y = ny; }
    palmFronds(m, u, [x, y, 0], 8, 3.4, 0.35, c.plan.pal.leaf, c.plan.pal.leaf2);
    for (let i = 0; i < 3; i++) m.ball(0.22, "#6b8a2e", x + Math.cos(i * 2.1) * 0.3, y - 0.25, Math.sin(i * 2.1) * 0.3);
    return { sway: 0.025 };
  },
  palm_betel: (m, u, c) => {
    const h = 9 + rv(u, "h") * 2;
    m.cyl(0.11, 0.13, h, "#9a9080", 0, 0, 0, { seg: 5 });
    for (let i = 1; i < 6; i++) m.cyl(0.135, 0.135, 0.05, "#7a7060", 0, (h * i) / 6, 0, { seg: 5 });
    m.cyl(0.16, 0.13, 0.9, "#6f9a3a", 0, h, 0, { seg: 5 });
    palmFronds(m, u, [0, h + 0.9, 0], 6, 2, 0.15, c.plan.pal.leaf, c.plan.pal.leaf2);
    return { sway: 0.03 };
  },
  palm_date: (m, u, c) => {
    const h = 5 + rv(u, "h") * 2;
    m.cyl(0.28, 0.34, h, "#7a5a3a", 0, 0, 0, { seg: 6 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; m.blade(0.18, 2.3, i % 2 ? "#5d7a3a" : "#6f8a46", 0, h, 0, { ry: a, rx: -0.35 + (i % 3) * 0.25 }); }
    if (c.plan.mods.season === "sheet") m.cyl(0.12, 0.08, 0.5, "#b8945a", 0.3, h - 0.6, 0.2);
    return { sway: 0.015 };
  },
  banana: (m, u) => {
    const h = 2.2 + rv(u, "h") * 0.8;
    m.cyl(0.18, 0.24, h, "#8aa05a", 0, 0, 0, { seg: 6 });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + rv(u, `a${i}`); m.blade(0.7, 2.3, i % 3 ? "#5fae3a" : "#7cc04a", 0, h, 0, { ry: a, rx: -0.75 + rv(u, `p${i}`) * 0.4 }); }
    if (rv(u, "fruit") > 0.5) m.ball(0.28, "#a8b84a", 0.35, h - 0.5, 0.2, { sy: 1.5 });
    return { sway: 0.04 };
  },
  tree_broad: (m, u, c) => {
    const h = 3 + rv(u, "h") * 1.2, r = 2.4 + rv(u, "r") * 0.8, pal = c.plan.pal;
    m.cyl(0.26, 0.38, h, pal.trunk, 0, 0, 0, { seg: 6 });
    m.stick([0, h * 0.8, 0], [-1, h + 0.9, 0.2], 0.15, pal.trunk); m.stick([0, h * 0.75, 0], [1.1, h + 0.7, -0.2], 0.15, pal.trunk);
    crown(m, u, 0, h + r * 0.7, 0, r, [pal.leaf, pal.leaf2, shade(pal.leaf, -0.12)], 6);
    return { sway: 0.012 };
  },
  jackfruit: (m, u, c) => {
    const h = 3.4 + rv(u, "h") * 1.2, r = 2.6, pal = c.plan.pal;
    m.cyl(0.3, 0.42, h, shade(pal.trunk, -0.1), 0, 0, 0, { seg: 6 });
    crown(m, u, 0, h + r * 0.75, 0, r, [shade(pal.leaf, -0.2), shade(pal.leaf2, -0.15)], 6, 0.9);
    for (let i = 0; i < 3; i++) m.ball(0.3, "#9aaa3a", Math.cos(i * 2.3) * 0.38, h * (0.45 + i * 0.15), Math.sin(i * 2.3) * 0.38, { sy: 1.4 });
    return { sway: 0.008 };
  },
  kadam: (m, u, c) => {
    const h = 4, r = 2.5, pal = c.plan.pal;
    m.cyl(0.25, 0.36, h, pal.trunk, 0, 0, 0, { seg: 6 });
    crown(m, u, 0, h + r * 0.8, 0, r, [pal.leaf, pal.leaf2], 5, 0.95);
    if (c.plan.mods.season === "borsha" || c.plan.mods.season === "grishmo") for (let i = 0; i < 8; i++) m.ball(0.16, "#f2c43a", Math.cos(i * 0.8) * r * 0.9, h + r * (0.4 + rv(u, `fy${i}`) * 0.7), Math.sin(i * 0.8) * r * 0.7);
    return { sway: 0.01 };
  },
  krishnachura: (m, u, c) => {
    const h = 3.2, r = 3, pal = c.plan.pal, bloom = c.plan.mods.season === "grishmo" || c.plan.mods.season === "borsha" || c.plan.mods.season === "boshonto";
    m.cyl(0.24, 0.36, h, pal.trunk, 0, 0, 0, { seg: 6 });
    m.stick([0, h, 0], [-1.6, h + 1, 0], 0.16, pal.trunk); m.stick([0, h, 0], [1.6, h + 0.9, 0.2], 0.16, pal.trunk);
    crown(m, u, 0, h + 1.4, 0, r, bloom ? ["#e8452c", "#f26b2c", "#d93a24", pal.leaf] : [pal.leaf, pal.leaf2], 9, 0.62);
    return { sway: 0.012 };
  },
  shimul: (m, u, c) => {
    const h = 7 + rv(u, "h") * 2, pal = c.plan.pal, bloom = c.plan.mods.season === "boshonto" || c.plan.mods.season === "sheet";
    m.cyl(0.26, 0.42, h, "#8a7a6a", 0, 0, 0, { seg: 6 });
    for (let k = 0; k < 3; k++) { const y = h * (0.55 + k * 0.17), a = k * 2.1; m.stick([0, y, 0], [Math.cos(a) * 2.2, y + 0.3, Math.sin(a) * 1.2], 0.1, "#8a7a6a"); m.stick([0, y, 0], [-Math.cos(a) * 1.8, y + 0.2, -Math.sin(a) * 1], 0.09, "#8a7a6a"); }
    if (bloom) for (let i = 0; i < 18; i++) m.ball(0.2, i % 3 ? "#e0402c" : "#c8302a", (rv(u, `bx${i}`) - 0.5) * 4, h * (0.6 + rv(u, `by${i}`) * 0.45), (rv(u, `bz${i}`) - 0.5) * 2);
    else crown(m, u, 0, h, 0, 1.8, [pal.leaf, pal.leaf2], 4, 0.6);
    return { sway: 0.006 };
  },
  banyan: (m, u, c) => {
    const pal = c.plan.pal, h = 3.4, r = 4.2;
    for (const [x, z, k] of [[0, 0, 1], [-1.2, 0.4, 0.6], [1.1, -0.3, 0.55]] as const) m.cyl(0.45 * k, 0.62 * k, h, "#7a6656", x, 0, z, { seg: 7 });
    crown(m, u, 0, h + r * 0.55, 0, r, [shade(pal.leaf, -0.18), pal.leaf2, shade(pal.leaf2, -0.1)], 8, 0.55);
    for (let i = 0; i < 9; i++) { const a = rv(u, `ra${i}`) * Math.PI * 2, d = 1.5 + rv(u, `rd${i}`) * r * 0.6; m.stick([Math.cos(a) * d, h + 1.4, Math.sin(a) * d * 0.6], [Math.cos(a) * d + 0.1, 0, Math.sin(a) * d * 0.6], 0.05, "#8a7262", 4); }
    return { sway: 0.004 };
  },
  bamboo: (m, u) => {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2, lean = 0.08 + rv(u, `l${i}`) * 0.12, h = 8 + rv(u, `h${i}`) * 3;
      const b: [number, number, number] = [Math.cos(a) * 0.4, 0, Math.sin(a) * 0.3], t: [number, number, number] = [b[0] + Math.cos(a) * h * lean, h, b[2] + Math.sin(a) * h * lean];
      m.stick(b, t, 0.07, i % 2 ? "#8aa84a" : "#a8b860", 5);
      for (let k = 0; k < 4; k++) { const f = 0.55 + k * 0.13; m.cone(0.5, 0.9, "#6f9a3a", b[0] + (t[0] - b[0]) * f, h * f, b[2] + (t[2] - b[2]) * f, { rz: Math.PI * 0.6 * (k % 2 ? 1 : -1) }); }
    }
    return { sway: 0.03 };
  },
  jhau: (m, u) => {
    const h = 6 + rv(u, "h") * 2;
    m.cyl(0.14, 0.2, h * 0.4, "#6a5440", 0, 0, 0, { seg: 5 });
    for (let k = 0; k < 3; k++) m.cone(1.4 - k * 0.35, h * 0.35, k % 2 ? "#3f6a4a" : "#4a7a52", 0, h * (0.25 + k * 0.22), 0, { seg: 6 });
    return { sway: 0.02 };
  },
  bush: (m, u, c) => { const pal = c.plan.pal; for (let i = 0; i < 3; i++) m.ball(0.55 + rv(u, `b${i}`) * 0.3, i % 2 ? pal.leaf : pal.leaf2, (i - 1) * 0.6, 0.35, (rv(u, `z${i}`) - 0.5) * 0.4, { sy: 0.75, fine: true }); if (rv(u, "fl") > 0.5) for (let i = 0; i < 4; i++) m.ball(0.09, pal.flower, (i - 1.5) * 0.4, 0.75, 0.35); return { sway: 0.02 }; },
  grass_tufts: (m, u, c) => { for (let i = 0; i < 6; i++) m.cone(0.08, 0.5 + rv(u, `h${i}`) * 0.3, i % 2 ? c.plan.pal.leaf : c.plan.pal.leaf2, (i - 2.5) * 0.18, 0, (rv(u, `z${i}`) - 0.5) * 0.3, { rz: (rv(u, `r${i}`) - 0.5) * 0.6 }); return { sway: 0.05 }; },
  hyacinth: (m, u) => { for (let i = 0; i < 6; i++) m.ball(0.35, i % 2 ? "#4f9a3a" : "#5fae46", (i - 2.5) * 0.5, -0.05, (rv(u, `z${i}`) - 0.5) * 0.8, { sy: 0.4 }); for (let i = 0; i < 3; i++) m.cone(0.1, 0.35, "#a080d0", (i - 1) * 0.7, 0.05, 0.1); return { floats: true }; },
  lotus: (m, u) => { for (let i = 0; i < 4; i++) m.cyl(0.45, 0.45, 0.03, "#3f8a3a", (i - 1.5) * 0.9, -0.02, (rv(u, `z${i}`) - 0.5) * 0.9, { seg: 8 }); m.cone(0.22, 0.4, "#f0a0c0", 0.2, 0.02, 0, { seg: 6 }); m.cone(0.18, 0.32, "#f8c8d8", -1.1, 0.02, 0.3, { seg: 6 }); return { floats: true }; },
  kash: (m, u) => { for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.25, h = 1.3 + rv(u, `h${i}`) * 0.5, lx = (rv(u, `l${i}`) - 0.5) * 0.4; m.stick([x, 0, 0], [x + lx, h, 0], 0.02, "#a8a870", 3); m.ball(0.13, "#f4f2ea", x + lx * 1.1, h + 0.2, 0, { sy: 2.4, rz: -lx, fine: true }); } return { sway: 0.06 }; },
  reeds: (m, u) => { for (let i = 0; i < 10; i++) { const x = (i - 4.5) * 0.15; m.stick([x, 0, 0], [x + (rv(u, `l${i}`) - 0.5) * 0.3, 1.4 + rv(u, `h${i}`) * 0.6, 0], 0.025, i % 2 ? "#7a8a4a" : "#8a9a5a", 3); } return { sway: 0.05 }; },
};
TREES.mango = TREES.tree_broad; TREES.tree_generic = TREES.tree_broad;

// houses and buildings: walls, a roof in the recipe's material, a door, windows; the night lights some windows
const win = (m: Mold, u: PartUse, c: BCtx, x: number, y: number, z: number, w: number, h: number, key: string, frame = "#5a4030") => {
  m.box(w + 0.12, h + 0.12, 0.08, frame, x, y - 0.06, z);
  const lit = c.night && rv(u, `lit${key}`) < 0.55;
  if (lit) m.box(w, h, 0.1, "#ffd98a", x, y, z + 0.01, { glow: true });
  else m.box(w, h, 0.1, c.night ? "#1b2444" : "#3a4a5a", x, y, z + 0.01);
};
export const BUILT: Record<string, Builder> = {
  house_tin: (m, u, c) => {
    const pal = c.plan.pal, w = 5.5 + rv(u, "w") * 2, d = 4, h = 2.8, wall = pick(u, "wall", pal.plaster);
    m.box(w + 0.4, 0.35, d + 0.4, pal.mud, 0, 0, 0);
    m.box(w, h, d, wall, 0, 0.35, 0);
    m.box(0.9, 1.9, 0.08, pal.wood, -w * 0.15, 0.35, d / 2 + 0.01);
    win(m, u, c, w * 0.25, 1.3, d / 2 + 0.01, 0.8, 0.8, "a"); win(m, u, c, -w * 0.38, 1.3, d / 2 + 0.01, 0.7, 0.8, "b");
    m.gable(w + 0.8, d + 1, 1.3, pal.roofTin, 0, h + 0.35, 0);
    m.box(w + 0.8, 0.05, 0.08, shade(pal.roofTin, -0.25), 0, h + 0.35, d / 2 + 0.5);
  },
  house_thatch: (m, u, c) => {
    const pal = c.plan.pal, w = 4.6 + rv(u, "w") * 1.5, d = 3.6, h = 2.3;
    m.box(w + 0.3, 0.4, d + 0.3, shade(pal.mud, -0.08), 0, 0, 0);
    m.box(w, h, d, pal.mud, 0, 0.4, 0);
    m.box(0.85, 1.7, 0.08, shade(pal.wood, -0.1), 0.3, 0.4, d / 2 + 0.01);
    m.cone(Math.max(w, d) * 0.82, 1.9, pal.thatch, 0, h + 0.3, 0, { seg: 4, sx: (w + 1.2) / Math.max(w, d), sz: (d + 1.2) / Math.max(w, d) });
  },
  house_beda: (m, u, c) => {
    const pal = c.plan.pal, w = 4.8 + rv(u, "w") * 1.5, d = 3.6, h = 2.5;
    m.box(w + 0.3, 0.3, d + 0.3, pal.mud, 0, 0, 0);
    m.box(w, h, d, "#c8a86a", 0, 0.3, 0);
    for (let i = 0; i < 6; i++) m.box(0.08, h, 0.04, "#9a7a48", -w / 2 + (i + 0.5) * (w / 6), 0.3, d / 2 + 0.01);
    m.box(0.8, 1.7, 0.08, pal.wood, -0.4, 0.3, d / 2 + 0.03);
    m.gable(w + 0.7, d + 0.9, 1.1, pal.roofTin, 0, h + 0.3, 0);
  },
  cowshed: (m, u, c) => {
    const pal = c.plan.pal, w = 4, d = 3;
    for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) m.cyl(0.07, 0.07, 2.2, "#8a6a40", x, 0, z, { seg: 4 });
    m.box(w + 0.6, 0.08, d + 0.8, pal.roofTin, 0, 2.2, 0, { rx: 0.12 });
    m.box(w, 0.6, 1, "#d8b860", 0, 0, -0.8);
  },
  haystack: (m) => { m.cyl(0.04, 0.04, 3.4, "#7a5a3a", 0, 0, 0, { seg: 4 }); m.cyl(1, 1.1, 1.2, "#d8b860", 0, 0, 0, { seg: 8 }); m.cone(1.05, 1.6, "#e0c070", 0, 1.2, 0, { seg: 8 }); },
  apartment: (m, u, c) => {
    const floors = 4 + Math.floor(rv(u, "f") * 3), fh = 3, w = 7 + rv(u, "w") * 3, d = 6, col = pick(u, "col", ["#d8c8a8", "#c8b8a0", "#e0d0b8", "#b8c4c8", "#e8c8a0"]);
    m.box(w, floors * fh, d, col, 0, 0, 0);
    for (let f = 0; f < floors; f++) {
      for (let k = 0; k < 3; k++) win(m, u, c, -w / 3 + (k * w) / 3, f * fh + 1, d / 2 + 0.01, 1.1, 1.2, `${f}.${k}`, "#6a6a70");
      if (f > 0 && rv(u, `bal${f}`) > 0.35) { m.box(w * 0.42, 0.15, 0.8, shade(col, -0.15), w * 0.22, f * fh, d / 2 + 0.4); m.box(w * 0.42, 0.7, 0.05, "#5a5a60", w * 0.22, f * fh + 0.15, d / 2 + 0.8); }
    }
    m.cyl(0.6, 0.6, 1.1, "#2a2a30", w * 0.3, floors * fh, 0, { seg: 8 });
  },
  old_facade: (m, u, c) => {
    const pal = c.plan.pal, col = pick(u, "col", pal.plaster), w = 6 + rv(u, "w") * 2, d = 4, floors = 3;
    m.box(w, floors * 3.2, d, col, 0, 0, 0);
    for (let f = 0; f <= floors; f++) m.box(w + 0.3, 0.2, d + 0.3, shade(col, -0.18), 0, f * 3.2, 0);
    for (let f = 0; f < floors; f++) for (let k = 0; k < 3; k++) {
      const x = -w / 3 + (k * w) / 3, y = f * 3.2 + 0.8;
      win(m, u, c, x, y, d / 2 + 0.01, 0.9, 1.6, `${f}.${k}`, "#3a6a4a");
      m.dome(0.45, shade(col, -0.2), x, y + 1.6, d / 2 + 0.06, { sz: 0.15, rx: Math.PI / 2 });
    }
  },
  shop_row: (m, u, c) => {
    const pal = c.plan.pal, n = 3, sw = 3;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * sw, col = pick(u, `c${i}`, pal.plaster);
      m.box(sw - 0.05, 4.4, 3, col, x, 0, 0);
      m.box(sw - 0.5, 2.3, 0.1, "#2a2830", x, 0.2, 1.5);
      if (c.night && rv(u, `l${i}`) > 0.3) m.box(sw - 0.7, 1.9, 0.1, "#ffd98a", x, 0.3, 1.46, { glow: true });
      m.box(sw - 0.4, 0.35, 0.4, "#6a6a70", x, 2.5, 1.5);
      m.box(sw - 0.2, 0.06, 1.2, pick(u, `aw${i}`, ["#d2382d", "#2e8b8b", "#f2c94c", "#3f6fb5"]), x, 2.95, 1.9, { rx: 0.3 });
      m.box(sw - 0.4, 0.7, 0.08, pick(u, `s${i}`, pal.sign), x, 3.4, 1.55);
    }
  },
  stall_tarp: (m, u) => {
    for (const [x, z] of [[-1.5, -1], [1.5, -1], [-1.5, 1], [1.5, 1]]) m.cyl(0.05, 0.05, 2.4, "#a88a50", x, 0, z, { seg: 4 });
    m.box(3.6, 0.04, 2.8, pick(u, "tarp", ["#2f6fb8", "#e07a2a", "#3a8a4a"]), 0, 2.45, 0, { rx: 0.15 });
    m.box(2.6, 0.9, 0.9, "#8e5d3c", 0, 0, 0.4);
    for (let i = 0; i < 5; i++) m.ball(0.18, pick(u, `f${i}`, ["#e8b040", "#7ab040", "#d24a3a"]), -1 + i * 0.5, 1, 0.4);
  },
  tea_stall_front: (m, u, c) => {
    const pal = c.plan.pal;
    m.box(3, 2.6, 2, pal.wood, 0, 0, -0.3);
    m.box(3.2, 1, 0.8, shade(pal.wood, -0.1), 0, 0, 1);
    m.cyl(0.18, 0.2, 0.4, "#9aa0a8", -0.8, 1, 1);
    for (let i = 0; i < 4; i++) m.cyl(0.12, 0.12, 0.35, "#c8e0e8", 0.1 + i * 0.3, 1, 1.1);
    m.box(3.8, 0.06, 2.8, pal.roofTin, 0, 2.6, 0.2, { rx: 0.15 });
    if (c.night) m.ball(0.1, "#ffe9a8", 0, 2.3, 1, { glow: true });
  },
  school_block: (m, u, c) => {
    const w = 14, d = 4, col = "#e8dcc0", trim = "#b8543c";
    for (let f = 0; f < 2; f++) {
      m.box(w, 3, d, col, 0, f * 3, 0);
      m.box(w + 0.2, 0.25, d + 1.6, trim, 0, f * 3 + 3, 0.8);
      m.box(w, 0.9, 0.06, "#8a8a80", 0, f * 3 + (f ? 3 : 0.05), d / 2 + 1.5);
      for (let k = 0; k < 6; k++) win(m, u, c, -w / 2 + 1.3 + k * 2.3, f * 3 + 1, d / 2 + 0.01, 1, 1.2, `${f}.${k}`, "#3a6a8a");
    }
    for (let k = 0; k < 7; k++) m.cyl(0.1, 0.1, 6, "#d8ccb0", -w / 2 + k * (w / 6), 0, d / 2 + 1.5, { seg: 5 });
  },
  mosque: (m, u, c) => {
    // drawn plainly and with care (MASTER §3.3): white walls, arches, domes and minarets; no writing, nothing comic
    const col = pick(u, "col", ["#f2f0e8", "#e8e4d8", "#f0e8d8"]), dome = pick(u, "dome", ["#f2f0e8", "#5a9a6a", "#e0e0e0"]), w = 8, d = 6;
    m.box(w, 4.4, d, col, 0, 0, 0);
    for (let k = 0; k < 3; k++) { m.box(1.1, 2.2, 0.1, "#3a4a5a", -2.2 + k * 2.2, 0.4, d / 2 + 0.01); m.dome(0.55, "#3a4a5a", -2.2 + k * 2.2, 2.6, d / 2 + 0.02, { rx: Math.PI / 2, sz: 0.1 }); }
    m.cyl(1.9, 1.9, 0.5, col, 0, 4.4, 0, { seg: 10 }); m.dome(1.9, dome, 0, 4.9, 0, { sy: 1.15 }); m.cyl(0.04, 0.04, 0.8, "#c8a040", 0, 7, 0, { seg: 4 });
    for (const s of [-1, 1]) { m.dome(0.9, dome, s * 2.8, 4.4, 0); m.cyl(0.38, 0.45, 8.5, col, s * (w / 2 + 0.3), 0, d / 2 - 0.4, { seg: 8 }); m.cyl(0.55, 0.55, 0.25, shade(col, -0.1), s * (w / 2 + 0.3), 6, d / 2 - 0.4, { seg: 8 }); m.dome(0.42, dome, s * (w / 2 + 0.3), 8.5, d / 2 - 0.4, { sy: 1.4 }); }
    if (c.night) m.box(w * 0.9, 0.1, 0.05, "#bfe8ff", 0, 4.25, d / 2 + 0.05, { glow: true });
  },
  colonial_building: (m, u, c) => {
    const col = pick(u, "col", ["#c86a4a", "#d8b070", "#e0c8a0"]), w = 12, d = 5, h = 7;
    m.box(w + 1, 0.6, d + 2, "#c8c0b0", 0, 0, 0.6);
    m.box(w, h, d, col, 0, 0.6, 0);
    for (let k = 0; k < 6; k++) { const x = -w / 2 + 1 + k * ((w - 2) / 5); m.cyl(0.28, 0.32, h - 0.4, "#f2ece0", x, 0.6, d / 2 + 0.7, { seg: 8 }); win(m, u, c, x + (k < 5 ? (w - 2) / 10 : -0.9), 2.2, d / 2 + 0.01, 0.9, 2.2, `${k}`, "#5a4030"); }
    m.box(w + 0.4, 0.5, d + 1.6, "#f2ece0", 0, h + 0.6, 0.6);
    m.gable(w * 0.45, 0.4, 1.6, "#f2ece0", 0, h + 1.1, d / 2 + 1.1, { sz: 1 });
  },
  slum_shack: (m, u) => {
    const cols = ["#8a5a3a", "#5a7a9a", "#9a9a8a", "#3a6ab0", "#a86a3a"];
    for (let i = 0; i < 3; i++) { const x = (i - 1) * 2.1, h = 2 + rv(u, `h${i}`) * 0.6; m.box(2, h, 2.4, pick(u, `w${i}`, cols), x, 0, rv(u, `z${i}`) * 0.4); m.box(2.3, 0.06, 2.8, "#8a8a90", x, h, 0, { rz: (rv(u, `r${i}`) - 0.5) * 0.25 }); m.box(0.25, 0.2, 0.25, "#a84a3a", x + 0.4, h + 0.05, 0.3); }
    m.box(1.4, 1.2, 0.05, "#3a6ab0", -1, 0.3, 1.45);
  },
  glass_tower: (m, u, c) => {
    const w = 6 + rv(u, "w") * 2, h = 26 + rv(u, "h") * 12;
    m.box(w, h, w, "#5a88b8", 0, 0, 0);
    for (let f = 1; f < h / 3; f++) m.box(w + 0.05, 0.12, w + 0.05, "#c8d8e8", 0, f * 3, 0);
    if (c.night) for (let f = 1; f < h / 3; f++) if (rv(u, `n${f}`) < 0.5) m.box(w * (0.3 + rv(u, `nw${f}`) * 0.5), 1.6, 0.05, "#ffe2a0", (rv(u, `nx${f}`) - 0.5) * w * 0.4, f * 3 + 0.5, w / 2 + 0.03, { glow: true });
  },
  boundary_wall: (m, u, c) => { const w = 10, col = rv(u, "b") > 0.5 ? c.plan.pal.brick : pick(u, "p", c.plan.pal.plaster); m.box(w, 1.8, 0.3, col, 0, 0, 0); m.box(w + 0.1, 0.12, 0.45, shade(col, -0.15), 0, 1.8, 0); for (let i = 0; i < 5; i++) m.box(0.4, 2.1, 0.45, shade(col, -0.08), -w / 2 + i * (w / 4), 0, 0); },
  rajbari_ruin: (m, u, c) => {
    const pal = c.plan.pal, w = 12;
    for (let k = 0; k < 6; k++) { const h = 3 + rv(u, `h${k}`) * 4; m.box(1.2, h, 1.2, k % 2 ? pal.brick : shade(pal.brick, -0.1), -w / 2 + k * (w / 5), 0, 0); if (rv(u, `m${k}`) > 0.4) m.ball(0.5, "#5a7a3a", -w / 2 + k * (w / 5), h, 0.3, { sy: 0.5 }); }
    m.box(w, 1, 1, shade(pal.brick, -0.15), 0, 4.5, -0.3, { rz: 0.04 });
    for (let i = 0; i < 6; i++) m.box(0.6, 0.3, 0.5, pal.brick, (rv(u, `r${i}`) - 0.5) * w, 0, 1 + rv(u, `rz${i}`));
  },
  palace_fairy: (m, u) => {
    const pastel = ["#f2c8e0", "#d8c8f2", "#f8e0b0"];
    m.box(8, 5, 5, pastel[0], 0, 0, 0);
    for (const [x, h, k] of [[-4.2, 9, 1], [4.2, 9, 1], [0, 11, 2], [-2, 7, 0], [2, 7, 0]] as const) { m.cyl(0.9, 1, h, pastel[k % 3], x, 0, 0.4, { seg: 8 }); m.cone(1.2, 2.4, "#c8a0e0", x, h, 0.4, { seg: 8 }); m.ball(0.15, "#f8d870", x, h + 2.4, 0.4, { glow: true }); }
  },
};

// far strips: built across the whole width of the world, in world units directly (they are scenery, not things)
export type Strip = (m: Mold, u: PartUse, c: BCtx, span: number) => void;
const hill = (m: Mold, x: number, z: number, r: number, h: number, col: string) => m.ball(r, col, x, -r * 0.2, z, { sy: h / r, fine: true });
export const FAR: Record<string, Strip> = {
  treeline_village: (m, u, c, span) => {
    const pal = c.plan.pal;
    for (let i = 0; i < 26; i++) { const x = -span / 2 + (i + rv(u, `x${i}`) * 0.6) * (span / 26), r = 3 + rv(u, `r${i}`) * 3; m.ball(r, i % 2 ? mix(pal.farA, pal.leaf, 0.4) : mix(pal.farB, pal.leaf2, 0.4), x, r * 0.6, rv(u, `z${i}`) * 4, { sy: 0.85, fine: true }); }
    for (let i = 0; i < 5; i++) { const x = -span / 2 + rv(u, `px${i}`) * span; m.cyl(0.35, 0.45, 13, mix(pal.farB, "#6a5a4a", 0.4), x, 0, 3, { seg: 4 }); for (let k = 0; k < 7; k++) m.blade(1.1, 3.4, mix(pal.farA, pal.leaf, 0.3), x, 13.2, 3, { ry: (k / 7) * Math.PI * 2, rx: 0.3 + (k % 2) * 0.35 }); }
  },
  field_horizon: (m, u, c, span) => { const pal = c.plan.pal; for (let i = 0; i < 9; i++) { const x = -span / 2 + rv(u, `x${i}`) * span, r = 1.8 + rv(u, `r${i}`) * 1.5; m.ball(r, mix(pal.farA, pal.leaf, 0.3), x, r * 0.7, 0, { sy: 0.9 }); } m.box(span, 0.6, 6, mix(pal.farB, pal.ground2, 0.5), 0, 0, 0); },
  river_far_bank: (m, u, c, span) => {
    const pal = c.plan.pal;
    m.box(span, 1.2, 6, mix(pal.farB, pal.ground, 0.4), 0, -0.4, 0);
    for (let i = 0; i < 18; i++) { const x = -span / 2 + (i + rv(u, `x${i}`)) * (span / 18), r = 2 + rv(u, `r${i}`) * 2.6; if (rv(u, `g${i}`) > 0.25) m.ball(r, i % 2 ? mix(pal.farA, pal.leaf, 0.4) : mix(pal.farB, pal.leaf2, 0.4), x, r * 0.7, -1, { sy: 0.8, fine: true }); }
    for (let i = 0; i < 3; i++) { const x = -span / 2 + rv(u, `h${i}`) * span; m.box(3.5, 2.2, 2.4, mix(pal.farB, "#c8b090", 0.5), x, 0.8, 1); m.gable(4, 3, 1, mix(pal.farB, pal.roofTin, 0.5), x, 3, 1); }
  },
  sea_horizon: (m, u, c, span) => { if (rv(u, "boat") > 0.4) { const x = (rv(u, "bx") - 0.5) * span * 0.5; m.box(4, 0.8, 1.2, "#4a3a30", x, -0.3, 0); m.box(0.12, 4, 0.12, "#4a3a30", x, 0.5, 0); m.box(2.2, 2.6, 0.05, "#e8d8b8", x + 1, 1.2, 0); } },
  hills_low: (m, u, c, span) => { const pal = c.plan.pal; for (let i = 0; i < 7; i++) hill(m, -span / 2 + (i + rv(u, `x${i}`) * 0.5) * (span / 6.5), rv(u, `z${i}`) * -8, 12 + rv(u, `r${i}`) * 8, 6 + rv(u, `h${i}`) * 6, i % 2 ? pal.farA : pal.farB); },
  hills_tea: (m, u, c, span) => {
    const pal = c.plan.pal;
    for (let i = 0; i < 6; i++) { const x = -span / 2 + (i + 0.5) * (span / 6), r = 12 + rv(u, `r${i}`) * 6, h = 7 + rv(u, `h${i}`) * 4; hill(m, x, rv(u, `z${i}`) * -6, r, h, i % 2 ? mix(pal.farA, "#3f7a3a", 0.4) : mix(pal.farB, "#4f8a42", 0.4)); for (let k = 0; k < 3; k++) m.box(r * 1.4, 0.3, 1, mix(pal.farA, "#2f5a2a", 0.4), x, h * (0.3 + k * 0.22), r * 0.35 - k * 1.5); }
  },
  jungle_canopy: (m, u, c, span) => { const pal = c.plan.pal; for (let i = 0; i < 24; i++) { const x = -span / 2 + (i + rv(u, `x${i}`)) * (span / 24), r = 4 + rv(u, `r${i}`) * 4; m.ball(r, i % 3 ? shade(mix(pal.farA, pal.leaf, 0.5), -0.15) : mix(pal.farB, pal.leaf2, 0.5), x, r * 0.9 + rv(u, `y${i}`) * 3, rv(u, `z${i}`) * 6, { fine: true, sy: 0.9 }); } },
};
const skyline = (kind: "modern" | "old" | "domes" | "colonial" | "future"): Strip => (m, u, c, span) => {
  const pal = c.plan.pal, n = kind === "old" ? 22 : 16;
  for (let i = 0; i < n; i++) {
    const x = -span / 2 + (i + rv(u, `x${i}`) * 0.4) * (span / n), bw = span / n * (0.7 + rv(u, `w${i}`) * 0.4);
    const h = kind === "modern" ? 10 + rv(u, `h${i}`) * 22 : kind === "future" ? 18 + rv(u, `h${i}`) * 34 : kind === "old" ? 5 + rv(u, `h${i}`) * 9 : 7 + rv(u, `h${i}`) * 8;
    const col = mix(i % 2 ? pal.farA : pal.farB, kind === "future" ? "#8aa8d8" : "#b8b0a8", 0.35);
    m.box(bw, h, 4, col, x, 0, rv(u, `z${i}`) * -6);
    if (kind === "old" && rv(u, `t${i}`) > 0.5) m.cyl(0.6, 0.6, 1, shade(col, -0.25), x, h, 0, { seg: 6 });
    if (kind === "future") { m.cyl(0.08, 0.2, 5, shade(col, 0.2), x, h, 0, { seg: 4 }); if (c.night) m.box(bw * 0.9, 0.2, 0.1, "#9ad8ff", x, h * 0.6, 2.05, { glow: true }); }
    if (c.night && kind !== "future") for (let k = 0; k < 3; k++) if (rv(u, `n${i}.${k}`) < 0.4) m.box(0.6, 0.7, 0.1, "#ffd98a", x + (k - 1) * bw * 0.25, 1.5 + rv(u, `ny${i}.${k}`) * (h - 2.5), 2.05, { glow: true });
  }
  if (kind === "domes") for (let i = 0; i < 4; i++) { const x = -span / 2 + rv(u, `d${i}`) * span; m.dome(3, mix(pal.farA, "#e8e4d8", 0.5), x, 9, 0); m.cyl(0.5, 0.6, 15, mix(pal.farB, "#e8e4d8", 0.5), x + 4, 0, 0, { seg: 6 }); }
  if (kind === "colonial") { const x = (rv(u, "ct") - 0.5) * span * 0.4; m.box(3, 18, 3, mix(pal.farA, "#c86a4a", 0.4), x, 0, 1); m.cone(2.4, 3, mix(pal.farB, "#8a5040", 0.4), x, 18, 1, { seg: 4 }); m.cyl(0.9, 0.9, 0.2, "#f2ece0", x, 15, 2.55, { rx: Math.PI / 2, seg: 10 }); }
};
FAR.skyline_modern = skyline("modern"); FAR.skyline_old = skyline("old"); FAR.skyline_domes = skyline("domes"); FAR.skyline_colonial = skyline("colonial"); FAR.skyline_future = skyline("future");

// furniture, dressing and lights: small things in metres, base at y 0
export const THINGS: Record<string, Builder> = {
  khaat: (m, u, c) => { const w = c.plan.pal.wood; m.box(2, 0.3, 1.4, w, 0, 0.45, 0); m.box(1.9, 0.15, 1.3, "#e8e0d0", 0, 0.75, 0); for (const [x, z] of [[-0.95, -0.65], [0.95, -0.65], [-0.95, 0.65], [0.95, 0.65]]) m.box(0.1, 0.45, 0.1, shade(w, -0.15), x, 0, z); },
  almirah_steel: (m) => { m.box(1, 1.9, 0.55, "#8a96a0", 0, 0, 0); m.box(0.04, 1.7, 0.02, "#5a6470", 0, 0.1, 0.28); m.box(0.05, 0.2, 0.04, "#d8d8d8", 0.08, 1, 0.3); },
  plastic_chair: (m, u) => { const col = pick(u, "c", ["#d23a3a", "#3a6ad2", "#f2f2f2", "#3a9a5a"]); m.box(0.48, 0.05, 0.46, col, 0, 0.45, 0); m.box(0.48, 0.48, 0.05, col, 0, 0.48, -0.22, { rx: -0.1 }); for (const [x, z] of [[-0.21, -0.2], [0.21, -0.2], [-0.21, 0.2], [0.21, 0.2]]) m.box(0.05, 0.45, 0.05, col, x, 0, z); },
  wood_chair: (m, u, c) => { const w = c.plan.pal.wood; m.box(0.48, 0.05, 0.46, w, 0, 0.45, 0); m.box(0.48, 0.55, 0.05, w, 0, 0.48, -0.22); for (const [x, z] of [[-0.21, -0.2], [0.21, -0.2], [-0.21, 0.2], [0.21, 0.2]]) m.box(0.05, 0.45, 0.05, shade(w, -0.1), x, 0, z); },
  wood_table: (m, u, c) => { const w = c.plan.pal.wood; m.box(1.4, 0.06, 0.8, w, 0, 0.74, 0); for (const [x, z] of [[-0.62, -0.32], [0.62, -0.32], [-0.62, 0.32], [0.62, 0.32]]) m.box(0.07, 0.74, 0.07, shade(w, -0.12), x, 0, z); },
  study_table: (m, u, c) => { THINGS.wood_table(m, u, c); m.box(0.3, 0.2, 0.22, "#3a6ab0", -0.4, 0.8, 0); m.box(0.25, 0.04, 0.2, "#e8e0d0", 0.2, 0.8, 0.1); m.cyl(0.08, 0.1, 0.4, "#2a2a30", 0.5, 0.8, -0.2, { seg: 6 }); },
  school_bench: (m, u, c) => { const w = shade(c.plan.pal.wood, -0.1); m.box(1.8, 0.05, 0.35, w, 0, 0.45, 0); m.box(1.8, 0.05, 0.4, w, 0, 0.75, -0.45, { rx: 0.15 }); for (const x of [-0.8, 0.8]) { m.box(0.06, 0.45, 0.3, w, x, 0, 0); m.box(0.06, 0.75, 0.06, w, x, 0, -0.45); } },
  blackboard: (m) => { m.box(2.6, 1.3, 0.06, "#6a4a30", 0, 0, 0); m.box(2.45, 1.15, 0.07, "#2f4a3a", 0, 0.08, 0.01); },
  office_desk: (m) => { m.box(1.6, 0.06, 0.8, "#8a6a4a", 0, 0.74, 0); m.box(0.5, 0.7, 0.75, "#7a5a3a", 0.5, 0.04, 0); m.box(0.5, 0.35, 0.05, "#2a2a30", -0.2, 0.8, -0.15); },
  cubicle: (m) => { m.box(1.8, 1.4, 0.06, "#8a96a8", 0, 0, -0.6); m.box(0.06, 1.4, 1.2, "#8a96a8", -0.9, 0, 0); THINGS.office_desk(m, { part: "", x: 0, y: 0, s: 1, v: 0.2 }, {} as BCtx); },
  boss_desk: (m) => { m.box(2.1, 0.08, 1, "#5a3a24", 0, 0.76, 0); m.box(2.1, 0.74, 0.08, "#4a2e1c", 0, 0.02, 0.45); m.box(0.7, 1.3, 0.7, "#2a2a30", 0, 0, -0.9); },
  hospital_bed: (m) => { m.box(2, 0.12, 0.9, "#c8ccd0", 0, 0.6, 0); m.box(1.9, 0.15, 0.85, "#f2f4f6", 0, 0.72, 0); m.box(0.05, 0.6, 0.9, "#a8b0b8", -1, 0.6, 0); for (const [x, z] of [[-0.9, -0.4], [0.9, -0.4], [-0.9, 0.4], [0.9, 0.4]]) m.box(0.05, 0.6, 0.05, "#a8b0b8", x, 0, z); },
  drip_stand: (m) => { m.cyl(0.02, 0.02, 1.9, "#b8c0c8", 0, 0, 0, { seg: 4 }); m.box(0.14, 0.24, 0.06, "#e8f2f8", 0.08, 1.65, 0); },
  shelf_wall: (m, u, c) => { const w = c.plan.pal.wood; for (let k = 0; k < 4; k++) m.box(1.1, 0.04, 0.3, w, 0, k * 0.45, 0); m.box(0.04, 1.4, 0.3, w, -0.55, 0, 0); m.box(0.04, 1.4, 0.3, w, 0.55, 0, 0); for (let i = 0; i < 6; i++) m.box(0.08, 0.3, 0.22, pick(u, `b${i}`, ["#b8543c", "#3a6ab0", "#e8b040", "#3a9a5a"]), -0.4 + i * 0.15, 0.04 + (i % 3) * 0.45, 0); },
  counter_shop: (m, u, c) => { m.box(2.4, 1, 0.7, c.plan.pal.wood, 0, 0, 0); m.box(2.5, 0.05, 0.8, "#c8d8e0", 0, 1, 0); for (let i = 0; i < 4; i++) m.cyl(0.1, 0.1, 0.3, pick(u, `j${i}`, ["#e8b040", "#d24a3a", "#7ab040"]), -0.8 + i * 0.5, 1.05, -0.1, { seg: 6 }); },
  sofa_set: (m, u) => { const col = pick(u, "c", ["#7a3a3a", "#3a5a7a", "#8a7a5a"]); m.box(1.9, 0.45, 0.85, col, 0, 0, 0); m.box(1.9, 0.5, 0.22, shade(col, -0.1), 0, 0.45, -0.32); for (const s of [-1, 1]) m.box(0.22, 0.65, 0.85, shade(col, -0.08), s * 0.95, 0, 0); },
  showcase: (m, u, c) => { const w = c.plan.pal.wood; m.box(1.3, 1.8, 0.45, w, 0, 0, 0); m.box(1.1, 1, 0.05, "#c8e0e8", 0, 0.7, 0.21); for (let i = 0; i < 4; i++) m.cyl(0.07, 0.07, 0.2, "#e8e4f0", -0.35 + i * 0.23, 1.05, 0.05, { seg: 6 }); },
  tv_cabinet: (m, u, c) => { m.box(1.5, 0.5, 0.45, c.plan.pal.wood, 0, 0, 0); m.box(1.1, 0.65, 0.06, "#1a1a20", 0, 0.55, 0); },
  clay_chula: (m, u, c) => { m.cyl(0.35, 0.42, 0.35, c.plan.pal.mud, 0, 0, 0, { seg: 8 }); m.cyl(0.28, 0.25, 0.25, "#6a6a70", 0, 0.35, 0, { seg: 8 }); },
  gas_stove: (m) => { m.box(0.7, 0.1, 0.4, "#2a2a30", 0, 0.8, 0); m.box(1.2, 0.8, 0.55, "#d8d0c0", 0, 0, 0); },
  ceiling_fan: (m) => { m.cyl(0.03, 0.03, 0.6, "#4a4a50", 0, -0.6, 0, { seg: 4 }); m.cyl(0.14, 0.14, 0.12, "#e8e8e0", 0, -0.7, 0, { seg: 8 }); for (let i = 0; i < 3; i++) m.box(0.75, 0.02, 0.14, "#e8e8e0", Math.cos((i * Math.PI * 2) / 3) * 0.45, -0.66, Math.sin((i * Math.PI * 2) / 3) * 0.45, { ry: -(i * Math.PI * 2) / 3 }); return { spin: "y" }; },
  bunk: (m) => { for (const y of [0.4, 1.4]) { m.box(1.9, 0.1, 0.9, "#6a7a8a", 0, y, 0); m.box(1.8, 0.12, 0.8, "#e0d8c8", 0, y + 0.1, 0); } for (const [x, z] of [[-0.95, -0.45], [0.95, -0.45], [-0.95, 0.45], [0.95, 0.45]]) m.box(0.06, 1.9, 0.06, "#5a6a7a", x, 0, z); },
  wedding_stage: (m, u) => { m.box(4, 0.4, 2, "#c8303a", 0, 0, 0); m.box(4.2, 2.6, 0.1, "#f2d0a0", 0, 0.4, -0.95); for (let i = 0; i < 9; i++) m.ball(0.2, pick(u, `f${i}`, ["#f2c94c", "#e8452c", "#f8f0e0"]), -1.8 + i * 0.45, 2.9, -0.9); m.box(1.6, 0.5, 0.6, "#e8c060", 0, 0.4, -0.4); },
  bus_seats: (m) => { for (let r = 0; r < 3; r++) for (const s of [-1, 1]) { m.box(0.9, 0.45, 0.45, "#2a5a8a", s * 0.9, 0.45, -r * 0.9); m.box(0.9, 0.6, 0.1, "#2a5a8a", s * 0.9, 0.9, -r * 0.9 - 0.2); } },
  kolshi: (m) => { m.ball(0.22, "#b86a3a", 0, 0.22, 0, { fine: true }); m.cyl(0.09, 0.12, 0.16, "#a85a2a", 0, 0.38, 0, { seg: 8 }); m.cyl(0.13, 0.1, 0.04, "#a85a2a", 0, 0.54, 0, { seg: 8 }); },
  clothesline: (m, u) => { m.cyl(0.03, 0.04, 1.9, "#8a6a40", -1.8, 0, 0, { seg: 4 }); m.cyl(0.03, 0.04, 1.9, "#8a6a40", 1.8, 0, 0, { seg: 4 }); m.stick([-1.8, 1.85, 0], [1.8, 1.8, 0], 0.01, "#4a4a4a", 3); for (let i = 0; i < 4; i++) m.card(0.6, 0.7, pick(u, `c${i}`, ["#d23a3a", "#3a6ad2", "#f2c94c", "#2e8b8b", "#f2f2f2"]), -1.2 + i * 0.8, 1.1, 0, { rz: 0 }); return { sway: 0.02 }; },
  tube_well: (m) => { m.box(0.8, 0.15, 0.8, "#b8b0a0", 0, 0, 0); m.cyl(0.07, 0.07, 0.9, "#2a5a4a", 0, 0.15, 0, { seg: 6 }); m.box(0.15, 0.2, 0.15, "#2a5a4a", 0, 1, 0); m.stick([0, 1.1, 0], [0.6, 1.25, 0], 0.025, "#2a5a4a", 4); m.stick([0, 0.85, 0.07], [0.05, 0.7, 0.3], 0.03, "#2a5a4a", 4); },
  bicycle: (m) => { m.ring(0.33, "#2a2a30", -0.5, 0.33, 0); m.ring(0.33, "#2a2a30", 0.5, 0.33, 0); m.stick([-0.5, 0.33, 0], [0, 0.75, 0], 0.02, "#2a2a30"); m.stick([0, 0.75, 0], [0.5, 0.33, 0], 0.02, "#2a2a30"); m.stick([-0.5, 0.33, 0], [0.4, 0.8, 0], 0.02, "#2a2a30"); m.box(0.25, 0.05, 0.1, "#3a3a3a", -0.05, 0.8, 0); },
  electric_pole: (m) => { m.cyl(0.08, 0.12, 9, "#8a8a90", 0, 0, 0, { seg: 6 }); m.box(1.6, 0.1, 0.1, "#6a6a70", 0, 8.4, 0); m.cyl(0.2, 0.2, 0.5, "#5a6a70", 0.25, 7.6, 0.1, { seg: 6 }); },
  wall_clock: (m) => { m.cyl(0.25, 0.25, 0.05, "#f2f0e8", 0, 0, 0, { rx: Math.PI / 2, seg: 12 }); m.box(0.02, 0.16, 0.02, "#2a2a30", 0, 0, 0.04); },
  calendar: (m, u) => { m.box(0.4, 0.55, 0.02, "#f2f0e8", 0, 0, 0); m.box(0.4, 0.2, 0.03, pick(u, "c", ["#d23a3a", "#3a6ad2"]), 0, 0.35, 0); },
  photo_frame: (m) => { m.box(0.45, 0.35, 0.03, "#6a4a30", 0, 0, 0); m.box(0.37, 0.27, 0.04, "#c8b8a0", 0, 0.04, 0); },
  bunting: (m, u) => { for (let i = 0; i < 14; i++) m.cone(0.12, 0.25, pick(u, `b${i}`, ["#d23a3a", "#f2c94c", "#3a9a5a", "#3a6ad2", "#e07a2a"]), -3.5 + i * 0.5, 0.25, 0, { rx: Math.PI, seg: 4 }); return { sway: 0.01 }; },
  banner: (m, u) => { m.cyl(0.03, 0.03, 2.6, "#8a6a40", -1.6, 0, 0, { seg: 4 }); m.cyl(0.03, 0.03, 2.6, "#8a6a40", 1.6, 0, 0, { seg: 4 }); m.card(3.2, 0.8, pick(u, "c", ["#f2f0e8", "#f2c94c", "#d8e8f0"]), 0, 1.7, 0); return { sway: 0.01 }; },
  sacks: (m) => { for (let i = 0; i < 4; i++) m.ball(0.3, "#c8b080", (i % 2) * 0.55 - 0.25, 0.22 + Math.floor(i / 2) * 0.4, 0, { sy: 0.75, sx: 1.2 }); },
  rickshaw_parked: (m, u) => { const col = pick(u, "c", ["#d23a3a", "#2e8b8b", "#f2c94c"]); m.ring(0.3, "#2a2a30", -0.6, 0.3, 0.45, { ry: 0 }); m.ring(0.3, "#2a2a30", -0.6, 0.3, -0.45); m.ring(0.3, "#2a2a30", 0.9, 0.3, 0); m.box(0.9, 0.35, 0.9, col, -0.6, 0.55, 0); m.box(0.8, 0.1, 0.8, "#2a2a30", -0.6, 0.9, 0); m.dome(0.55, col, -0.75, 1.2, 0, { rz: 0.4, sx: 1.1 }); m.stick([-0.2, 0.6, 0], [0.9, 0.8, 0], 0.03, "#5a5a60"); m.box(0.25, 0.05, 0.2, "#2a2a30", 0.6, 1, 0); },
  cng_parked: (m) => { m.box(2, 1.2, 1.2, "#3a8a3a", 0, 0.3, 0); m.box(2, 0.5, 1.1, "#3a8a3a", 0, 1.5, 0, { rx: 0 }); for (let i = 0; i < 5; i++) m.box(0.03, 0.9, 1.2, "#2a2a30", -0.8 + i * 0.4, 0.5, 0); m.ring(0.25, "#1a1a20", -0.7, 0.25, 0.6); m.ring(0.25, "#1a1a20", -0.7, 0.25, -0.6); m.ring(0.25, "#1a1a20", 0.8, 0.25, 0); },
  // ── the packs' furniture (packs/*.ts): plain low-poly stand-ins with the right shape and colour ──
  // (a low dais against the back: a seated person on it stays the size of a person, never a block filling the frame)
  throne_dais: (m) => { const gold = "#d4a12a"; m.box(1.9, 0.2, 1.1, "#7a2a2a", 0, 0, -0.3); m.box(1.6, 0.14, 0.9, "#e8dcc4", 0, 0.2, -0.3); m.box(0.9, 0.3, 0.6, "#b5483a", 0, 0.34, -0.35); m.box(0.9, 0.8, 0.1, gold, 0, 0.34, -0.65); for (const sx of [-1, 1]) { m.cyl(0.04, 0.04, 2.1, gold, sx * 0.85, 0.34, -0.75, { seg: 5 }); m.box(0.18, 0.3, 0.6, gold, sx * 0.45, 0.34, -0.35); } m.box(1.9, 0.06, 0.9, "#7a2a2a", 0, 2.44, -0.5); for (let i = 0; i < 9; i++) m.box(0.05, 0.18, 0.03, gold, -0.85 + i * 0.2125, 2.26, -0.05); },
  takht: (m, u, c) => { const w = c.plan.pal.wood; m.box(2.2, 0.12, 1.4, w, 0, 0.42, 0); m.box(2.1, 0.08, 1.3, "#e8e0d0", 0, 0.54, 0); for (const [x, z] of [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]]) m.box(0.1, 0.42, 0.1, shade(w, -0.15), x, 0, z); },
  judge_bench: (m, u, c) => { const w = shade(c.plan.pal.wood, -0.15); m.box(3, 1.1, 0.8, w, 0, 0, 0); m.box(3.1, 0.08, 0.9, shade(w, 0.1), 0, 1.1, 0); m.box(1, 1.6, 0.12, shade(w, -0.1), 0, 1.1, -0.45); },
  witness_box: (m, u, c) => { const w = shade(c.plan.pal.wood, -0.1); m.box(1, 0.2, 1, w, 0, 0, 0); for (const sx of [-1, 1]) m.box(0.08, 1.1, 1, w, sx * 0.48, 0.2, 0); m.box(1, 1.1, 0.08, w, 0, 0.2, 0.46); },
  law_shelf: (m, u, c) => THINGS.shelf_wall(m, u, c),
  post_counter: (m, u, c) => { m.box(2.6, 1.05, 0.7, c.plan.pal.wood, 0, 0, 0); m.box(2.6, 0.7, 0.04, "#c8d8e0", 0, 1.05, 0.2); for (let i = 0; i < 3; i++) m.box(0.06, 0.7, 0.06, "#6a5a4a", -1.2 + i * 1.2, 1.05, 0.2); },
  post_box: (m) => { m.cyl(0.28, 0.28, 1.2, "#c8302a", 0, 0, 0, { seg: 10 }); m.dome(0.3, "#c8302a", 0, 1.2, 0); m.box(0.3, 0.05, 0.06, "#2a2a30", 0, 0.95, 0.27); },
  sewing_line: (m, u) => { for (let i = 0; i < 3; i++) { const x = -2 + i * 2; m.box(1.5, 0.05, 0.7, "#c8c4b8", x, 0.75, 0); for (const sx of [-0.65, 0.65]) m.box(0.05, 0.75, 0.6, "#6a6a70", x + sx, 0, 0); m.box(0.45, 0.3, 0.22, pick(u, `s${i}`, ["#e8e8e8", "#2a2a30"]), x, 0.8, 0); m.box(0.12, 0.2, 0.2, "#e8e8e8", x - 0.2, 1.1, 0); } },
  production_board: (m) => { m.box(1.6, 1.1, 0.06, "#f2f2ee", 0, 0.9, 0); m.box(1.6, 0.18, 0.07, "#2a6ab0", 0, 1.82, 0.01); for (const sx of [-0.7, 0.7]) m.cyl(0.03, 0.03, 0.95, "#6a6a70", sx, 0, 0, { seg: 4 }); },
  cloth_bundles: (m, u) => { for (let i = 0; i < 6; i++) m.box(0.6, 0.3, 0.45, pick(u, `c${i}`, ["#d23a3a", "#3a6ad2", "#f2c94c", "#2e8b8b", "#e8e0d0", "#8e44ad"]), (i % 3) * 0.62 - 0.62, Math.floor(i / 3) * 0.3, 0); },
  brick_stacks: (m, u, c) => { for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) m.box(1.1, 0.24, 0.6, shade(c.plan.pal.brick, (k % 2) * -0.06), -1.3 + i * 1.3, k * 0.25, 0); },
  console_bank: (m) => { m.box(2.6, 0.9, 0.8, "#4a5260", 0, 0, 0); m.box(2.6, 0.05, 0.85, "#2a3038", 0, 0.9, 0, { rx: -0.2 }); for (let i = 0; i < 3; i++) m.box(0.7, 0.45, 0.04, "#3ab8e8", -0.85 + i * 0.85, 1.15, -0.25, { glow: true }); },
  boat_nouka: (m, u, c) => {
    const w = c.plan.pal.wood2, L = 5 + rv(u, "l") * 1.5;
    m.ball(L / 2, shade(w, -0.15), 0, 0.3, 0, { sy: 0.7 / (L / 2), sz: 0.75 / (L / 2) });
    m.box(L * 0.7, 0.08, 1.2, w, 0, 0.32, 0);
    m.cyl(0.75, 0.75, L * 0.32, "#c8a86a", -0.2, 0.3, 0, { rz: Math.PI / 2, seg: 8, sz: 1 });
    m.stick([L * 0.42, 0.3, 0], [L * 0.5, 0.75, 0], 0.07, shade(w, -0.2));
    return { floats: true };
  },
  cow: (m, u) => { const col = pick(u, "c", ["#f2ece0", "#8a5a3a", "#c8a880", "#3a3030"]); m.box(1.6, 0.75, 0.6, col, 0, 0.7, 0); for (const [x, z] of [[-0.6, -0.2], [0.6, -0.2], [-0.6, 0.2], [0.6, 0.2]]) m.box(0.12, 0.7, 0.12, shade(col, -0.1), x, 0, z); m.box(0.4, 0.4, 0.35, col, 0.95, 1.05, 0, { rz: -0.4 }); m.cone(0.04, 0.22, "#d8c8a0", 1.0, 1.4, 0.12); m.cone(0.04, 0.22, "#d8c8a0", 1.0, 1.4, -0.12); m.stick([-0.8, 1.35, 0], [-0.95, 0.8, 0], 0.03, col, 3); return { sway: 0.004 }; },
  goat: (m, u) => { const col = pick(u, "c", ["#2a2424", "#f2ece0", "#8a5a3a"]); m.box(0.8, 0.4, 0.3, col, 0, 0.42, 0); for (const [x, z] of [[-0.3, -0.1], [0.3, -0.1], [-0.3, 0.1], [0.3, 0.1]]) m.box(0.07, 0.42, 0.07, col, x, 0, z); m.box(0.22, 0.25, 0.2, col, 0.5, 0.7, 0, { rz: -0.3 }); },
  chickens: (m, u) => { for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.5, col = pick(u, `c${i}`, ["#f2ece0", "#a85a2a", "#3a3030"]); m.ball(0.15, col, x, 0.2, (rv(u, `z${i}`) - 0.5) * 0.4, { sx: 1.3 }); m.ball(0.07, col, x + 0.15, 0.36, 0); m.box(0.04, 0.05, 0.03, "#d23a3a", x + 0.16, 0.42, 0); } },
  scarecrow: (m) => { m.cyl(0.04, 0.04, 2, "#8a6a40", 0, 0, 0, { seg: 4 }); m.box(1.2, 0.05, 0.05, "#8a6a40", 0, 1.5, 0); m.box(0.6, 0.7, 0.2, "#3a6ad2", 0, 1, 0); m.ball(0.2, "#e8d8b0", 0, 1.9, 0); m.cone(0.35, 0.25, "#c8a060", 0, 2, 0); },
  sandbags: (m) => { for (let r = 0; r < 2; r++) for (let i = 0; i < 4 - r; i++) m.ball(0.3, "#b8a878", -0.75 + i * 0.5 + r * 0.25, 0.15 + r * 0.28, 0, { sy: 0.5, sx: 0.9 }); },
  notice_board: (m) => { m.box(1.4, 1, 0.06, "#6a4a30", 0, 0, 0); m.box(1.25, 0.85, 0.07, "#c8a070", 0, 0.07, 0.01); for (let i = 0; i < 3; i++) m.box(0.3, 0.4, 0.08, "#f2f0e8", -0.4 + i * 0.4, 0.3, 0.02); },
  flower_pots: (m, u, c) => { for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.5; m.cyl(0.15, 0.11, 0.25, "#b86a3a", x, 0, 0, { seg: 6 }); m.ball(0.2, c.plan.pal.leaf, x, 0.35, 0); m.ball(0.07, c.plan.pal.flower, x, 0.5, 0.1); } },
  water_tank: (m) => { m.cyl(0.6, 0.6, 1.1, "#2a2a30", 0, 0, 0, { seg: 10 }); },
  satellite_dish: (m) => { m.dome(0.4, "#e8e8e0", 0, 0.6, 0, { rx: -1.1, sy: 0.4 }); m.cyl(0.03, 0.03, 0.6, "#8a8a90", 0, 0, 0, { seg: 4 }); },
  tv_antenna: (m) => { m.cyl(0.02, 0.02, 2.2, "#8a8a90", 0, 0, 0, { seg: 4 }); for (let i = 0; i < 4; i++) m.box(0.9 - i * 0.15, 0.02, 0.02, "#8a8a90", 0, 1.6 + i * 0.15, 0); },
  parapet: (m, u, c) => { m.box(9, 0.9, 0.25, pick(u, "c", c.plan.pal.plaster), 0, 0, 0); },
  puddles: (m) => { for (let i = 0; i < 3; i++) m.cyl(0.6 + i * 0.2, 0.6 + i * 0.2, 0.01, "#7a8aa0", (i - 1) * 1.6, 0.01, (i % 2) * 0.5, { seg: 10, sz: 0.45 }); },
  ghat_steps: (m, u, c) => { const col = mix(c.plan.pal.brick, "#a89a88", 0.5); for (let k = 0; k < 5; k++) m.box(5, 0.25, 0.6, k % 2 ? col : shade(col, -0.08), 0, -k * 0.25, k * 0.6); },
  jetty_bamboo: (m) => { for (let i = 0; i < 4; i++) { m.cyl(0.04, 0.04, 1, "#a88a50", -0.5, -0.6, -i * 0.8, { seg: 4 }); m.cyl(0.04, 0.04, 1, "#a88a50", 0.5, -0.6, -i * 0.8, { seg: 4 }); } m.box(1.1, 0.05, 2.8, "#b89a60", 0, 0.25, -1.3); for (let i = 0; i < 3; i++) m.cyl(0.03, 0.03, 0.9, "#a88a50", 0.55, 0.25, -i * 1.1, { seg: 4 }); },
  // light sources: they glow after dark (their glow mesh's colour is turned up by the hour)
  lamp_post: (m) => { m.cyl(0.07, 0.1, 5, "#4a4d58", 0, 0, 0, { seg: 6 }); m.stick([0, 5, 0], [0.7, 5.2, 0], 0.04, "#4a4d58"); m.box(0.4, 0.12, 0.22, "#ffe9a8", 0.75, 5, 0, { glow: true }); },
  kupi: (m) => { m.cyl(0.08, 0.1, 0.15, "#6a5a40", 0, 0, 0, { seg: 6 }); m.cone(0.035, 0.1, "#ffcf6a", 0, 0.17, 0, { glow: true }); },
  hurricane_lamp: (m) => { m.cyl(0.12, 0.14, 0.1, "#8a3a2a", 0, 0, 0, { seg: 8 }); m.cyl(0.1, 0.1, 0.22, "#ffe2a0", 0, 0.1, 0, { glow: true, seg: 8 }); m.ring(0.1, "#4a4a4a", 0, 0.4, 0); },
  tube_light: (m) => { m.box(1.2, 0.06, 0.06, "#f2fbff", 0, 0, 0.03, { glow: true }); m.box(1.25, 0.04, 0.04, "#d8d8d0", 0, 0.06, 0); },
  bulb_bare: (m) => { m.cyl(0.01, 0.01, 0.5, "#2a2a2a", 0, 0, 0, { seg: 3 }); m.ball(0.07, "#fff2c0", 0, -0.05, 0, { glow: true }); },
  fairy_lights: (m, u) => { for (let i = 0; i < 18; i++) m.ball(0.045, pick(u, `l${i}`, ["#ffe08a", "#ff8a8a", "#8ad0ff", "#a8ff9a"]), -4 + i * 0.47, -Math.sin((i / 17) * Math.PI) * 0.4, 0, { glow: true }); },
  candles: (m) => { for (let i = 0; i < 3; i++) { m.cyl(0.035, 0.035, 0.18 + i * 0.05, "#f2ece0", (i - 1) * 0.15, 0, 0, { seg: 6 }); m.cone(0.02, 0.06, "#ffcf6a", (i - 1) * 0.15, 0.19 + i * 0.05, 0, { glow: true }); } },
};
/** wall-hung things are drawn on the back wall; light sources that hang from a ceiling too */
export const ON_WALL = new Set(["wall_clock", "calendar", "photo_frame", "blackboard", "notice_board", "tube_light", "window_grille", "window_glass", "door_wood", "door_steel", "shutter", "bars_cell", "arch", "porthole", "bus_windows", "shelf_wall", "shelf_pots"]);
export const FLOATING = new Set(["boat_nouka", "hyacinth", "lotus"]);
export const TALL_GRASS = new Set(["kash", "reeds", "tall_grass", "sugarcane", "bamboo_clump", "jute"]);
export const BIG_BUILT = new Set(["apartment", "old_facade", "school_block", "mosque", "colonial_building", "glass_tower", "rajbari_ruin", "palace_fairy"]);

/** Openings in a room's back wall (class F): frames, panes (lit by the hour's sky), bars, doors. */
export const OPENINGS: Record<string, (m: Mold, u: PartUse, c: BCtx, pane: Mold) => void> = {
  window_grille: (m, u, c, pane) => { m.box(1.5, 1.5, 0.12, "#6a4a30", 0, 0, 0); pane.card(1.3, 1.3, "#ffffff", 0, 0.1, 0.048); for (let i = 0; i < 5; i++) m.box(0.03, 1.3, 0.04, "#2a2a30", -0.52 + i * 0.26, 0.1, 0.08); for (let i = 0; i < 3; i++) m.box(1.3, 0.03, 0.04, "#2a2a30", 0, 0.42 + i * 0.35, 0.08); },
  window_glass: (m, u, c, pane) => { m.box(1.7, 1.5, 0.1, "#e8e8e0", 0, 0, 0); pane.card(1.5, 1.3, "#ffffff", 0, 0.1, 0.048); m.box(0.04, 1.3, 0.05, "#e8e8e0", 0, 0.1, 0.06); },
  door_wood: (m, u, c) => { m.box(1.1, 2.15, 0.1, shade(c.plan.pal.wood, -0.2), 0, 0, 0); m.box(0.95, 2.05, 0.12, c.plan.pal.wood, 0, 0, 0.01); m.ball(0.04, "#c8a040", 0.35, 1, 0.1); },
  door_steel: (m) => { m.box(1.1, 2.15, 0.1, "#5a6470", 0, 0, 0); m.box(0.95, 2.05, 0.12, "#7a8a96", 0, 0, 0.01); },
  shutter: (m) => { m.box(2.6, 2.4, 0.1, "#8a96a0", 0, 0, 0); for (let i = 0; i < 12; i++) m.box(2.6, 0.02, 0.12, "#6a7680", 0, 0.1 + i * 0.2, 0.01); },
  bars_cell: (m) => { for (let i = 0; i < 10; i++) m.cyl(0.025, 0.025, 2.3, "#3a3a40", -1.2 + i * 0.27, 0, 0.3, { seg: 5 }); m.box(2.6, 0.08, 0.08, "#3a3a40", 0, 1.2, 0.3); },
  arch: (m, u, c) => { const col = shade(pick(u, "c", c.plan.pal.plaster), -0.15); m.box(0.3, 2.2, 0.2, col, -0.8, 0, 0); m.box(0.3, 2.2, 0.2, col, 0.8, 0, 0); m.ring(0.8, col, 0, 2.2, 0, { sz: 2 }); },
  porthole: (m, u, c, pane) => { m.ring(0.35, "#c8a040", 0, 0.4, 0, { sz: 1.5 }); pane.card(0.55, 0.55, "#ffffff", 0, 0.12, 0); },
  bus_windows: (m, u, c, pane) => { for (let i = 0; i < 3; i++) { m.box(1.5, 0.9, 0.08, "#c8ccd0", -1.7 + i * 1.7, 0, 0); pane.card(1.35, 0.75, "#ffffff", -1.7 + i * 1.7, 0.07, 0.02); } },
  // ── the era and region packs' walls (packs/*.ts), built across the whole back wall: the room's own face ──
  // a Mughal hall: a run of cusped arches in pale stone over a red dado, an inlay band above
  mughal_arcade: (m, u) => arcade(m, pick(u, "c", ["#eadcc4", "#e8d8c0", "#d8b48a"]), "#7a2a2a", "#3a2a2a", 5, true),
  // a panchayet's verandah wall: plain columns and round arches in lime plaster
  wall_colonnade: (m, u, c) => arcade(m, pick(u, "c", c.plan.pal.plaster), shade(pick(u, "c", c.plan.pal.plaster), -0.25), "#5a4a3a", 4, false),
  // a covered bazaar: brick vaults and shop arches in shadow
  bazaar_vault: (m, u, c) => arcade(m, c.plan.pal.brick, shade(c.plan.pal.brick, -0.2), "#2a1e1a", 3, false),
  // a space station: panels, light strips and a hatch
  wall_scifi: (m) => { m.box(4.9, 4.6, 0.06, "#c8ccd4", 0, -0.08, 0); for (let i = 0; i < 6; i++) m.box(0.06, 4.6, 0.1, "#8a929c", -2.1 + i * 0.84, -0.08, 0.02); m.box(4.9, 0.08, 0.1, "#6ad8ff", 0, 2.2, 0.03, { glow: true }); m.box(1.1, 2.1, 0.1, "#6a7480", 0, -0.08, 0.04); },
  station_window: (m, u, c, pane) => { m.box(2.2, 1.4, 0.12, "#8a929c", 0, 0, 0); pane.card(2.0, 1.2, "#0a0e2a", 0, 0.1, 0.02); for (let i = 0; i < 5; i++) m.ball(0.02, "#ffffff", -0.8 + i * 0.4, 0.4 + (i % 2) * 0.5, 0.08, { glow: true }); },
  carpet_hang: (m, u) => { for (let i = 0; i < 3; i++) m.card(0.8, 1.3, pick(u, `k${i}`, ["#8a2a2a", "#2a4a7a", "#a8742a", "#5a2a5a"]), -1 + i, 0.4, 0.04); },
  pigeonholes: (m, u, c) => { const w = c.plan.pal.wood; m.box(1.8, 1.4, 0.35, shade(w, -0.1), 0, 0, 0); for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) m.box(0.26, 0.28, 0.05, rv(u, `p${r}${k}`) > 0.5 ? "#f2ead8" : "#3a2e24", -0.72 + k * 0.29, 0.1 + r * 0.33, 0.16); },
};

/** a back wall of `n` arches: the wall face, piers, arch heads (cusped: three lobes), dark recesses, a dado, a band */
function arcade(m: Mold, stone: string, dado: string, deep: string, n: number, cusped: boolean) {
  const W = 4.9, H = 4.6, step = W / n, y0 = -0.08;
  m.box(W, H, 0.06, stone, 0, y0, 0);
  m.box(W, 0.55, 0.1, dado, 0, y0, 0.02);
  m.box(W, 0.12, 0.1, shade(stone, -0.2), 0, y0 + 3.3, 0.03);
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + step * (i + 0.5), r = step * 0.36;
    // the recess, then its head: a half-round (with two small lobes each side when cusped) inside a carved frame
    m.box(r * 2, 1.9, 0.04, deep, x, y0 + 0.55, 0.05);
    m.dome(r + 0.09, shade(stone, -0.14), x, y0 + 2.45, 0.035, { sz: 0.02 / (r + 0.09) });
    m.dome(r, deep, x, y0 + 2.45, 0.05, { sz: 0.04 / r });
    if (cusped) for (const dx of [-1, 1]) m.dome(r * 0.42, deep, x + dx * r * 0.6, y0 + 2.45, 0.055, { sz: 0.04 / (r * 0.42) });
  }
  for (let i = 0; i <= n; i++) m.box(0.16, 2.45, 0.16, shade(stone, -0.08), -W / 2 + step * i, y0, 0.08);
}
/** a room's wall colour and finish, by its wall part */
export const WALLS: Record<string, (c: BCtx, u: PartUse) => string> = {
  wall_plaster: (c, u) => pick(u, "c", c.plan.pal.plaster), wall_mud: (c) => c.plan.pal.mud, wall_bamboo: () => "#c8a86a", wall_tin: (c) => c.plan.pal.roofTin,
  wall_brick: (c) => c.plan.pal.brick, wall_tile: () => "#e8eef0", wall_wood: (c) => c.plan.pal.wood, wall_concrete: () => "#a8a8a0",
};
