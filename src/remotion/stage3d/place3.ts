import * as THREE from "three";
import { placeLight, mix, shade, seen, type PlaceLight } from "../place/light";
import { partOf } from "../place/parts";
import type { LayerName, PartUse, PlacePlan } from "../place/types";
import { FLOOR, W } from "../stage/catalog";
import { rand } from "../stage/seed";
import { KITS, cloudSprite, type Kit } from "./kit";
import { NOINK } from "./post/ink";

/**
 * Toon World's catch-up with the place system (MASTER item 38 part 1; §2.1, A6, A12): the composed PLACE PLAN
 * (place/plan.ts placeFor → PlacePlan, the very plan the 2D stage draws with PlaceLayer) built as a 3D world.
 *
 *  - the SKY is a dome coloured from the plan's light at the hour (placeLight: the same top and horizon colours the
 *    2D sky uses), with its sun, moon, stars, clouds and birds where the plan put them;
 *  - the GROUND is one plane whose material comes from the recipe's ground part (grass, paddy, mustard, sand, mud,
 *    swept courtyard, road, brick, paving, roof, every floor); a river or a beach brings its own water and bank;
 *  - the FAR, MID and NEAR layers are simple low-poly parts made from boxes, cylinders, cones and balls: trees by
 *    species (coconut, betel and date palms, banana, mango, jackfruit, banyan, bamboo, krishnachura...), houses by
 *    material (tin roofs, thatch, bamboo mat), apartments, shop rows, a mosque, colonial fronts, hills and skylines;
 *  - an INTERIOR is a room box (walls in the recipe's material, a ceiling, windows and doors on the back wall).
 *
 * Every part is ONE mesh (its shapes merged, coloured per vertex), plus one small mesh for what glows (lit windows,
 * lamps), so a place costs a few dozen draw calls and a few thousand triangles (BENCH.md, T8: ≤ 150 draw calls,
 * ≤ 150 k triangles). Variation comes from the plan's seeded numbers (u.v), never from Math.random: the same plan
 * builds the same world on every frame and in every render tab (T1).
 *
 * Units: one world unit is 100 stage px across (world.ts x3), a grown person is about 6.5 units tall, so a metre is
 * about 3.8 units (M below). z = 0 is the back of the stage; the camera looks from +z. Nothing here throws: a plan
 * that cannot be read gives null, and a part we have no shape for is left out (listed in `notes`).
 */

// ───────────── shared helpers (water3, crowd3, motion3 and events3 use them too) ─────────────
/** world units per metre (a 1.7 m person is ~6.5 units, world.ts S) */
export const M = 3.8;
/** world units per stage px for a body or a height at row scale 1 (world.ts: J = px / 100 * S) */
export const PX = 0.012;
const SPREAD = 1.45, U = 100;
export const fin = (v: unknown, d = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : d);
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** a stage x (px) as a world x: the same as world.ts x3 for anything that does not belong to a piece */
export const wx = (px: number) => ((fin(px, W / 2) - W / 2) * SPREAD) / U;
/** a world x back to stage px */
export const sx = (x: number) => (fin(x) * U) / SPREAD + W / 2;
/**
 * A floor row (stage px y, the 2D stage's depth) as a world z. Fitted to world.ts spot3: the back row of spots
 * (FLOOR + 222) stands at z 2.7 and the front row (FLOOR + 370) at 4.4; the foot of the back wall (FLOOR) is ~0.15.
 */
export const rowZ = (y: number) => 2.7 + (fin(y, FLOOR + 222) - (FLOOR + 222)) * 0.0115;
/** a world z back to a floor row (stage px) */
export const zRow = (z: number) => FLOOR + 222 + (fin(z, 2.7) - 2.7) / 0.0115;
/** a stage height (px above the floor line, as pieces and marks use it) as world height */
export const hy = (py: number) => ((FLOOR - fin(py, FLOOR)) / U) * 1.15;

/** Something in the 3D world that lives through a shot: a root to mount, and an update for each frame. */
export type Live3 = {
  root: THREE.Group;
  /** closed form: the state at a frame depends only on that frame (T1) */
  update: (frame: number, ctx?: Frame3) => void;
  dispose: () => void;
};
/** what an update may be told (all optional) */
export type Frame3 = {
  /** the camera this frame (billboards turn to it; the underwater tint sits in front of it) */
  camera?: THREE.Camera;
  /** the shot's live hour (shot.timeOfDay) and weather strength */
  hour?: number;
  weatherK?: number;
  /** 0..1 through the shot, the shot's length in seconds, frames per second */
  shotT?: number;
  sec?: number;
  fps?: number;
};

/** puts an object (and all below it) on the no-ink layer: sky, sprites and cards never get world outlines */
export function noInk(o: THREE.Object3D) { o.traverse((c) => c.layers.set(NOINK)); }
/** frees what an object built (geometry, materials and their canvas textures); shared kit textures are left alone */
export function disposeTree(o: THREE.Object3D, keep?: Set<THREE.Texture>) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    m.geometry?.dispose?.();
    const mats = (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) as THREE.Material[];
    for (const mt of mats) { const map = (mt as THREE.MeshBasicMaterial).map; if (map && !keep?.has(map) && map.userData?.own) map.dispose(); mt.dispose(); }
  });
}

// ───────────── the mould: shapes merged into one mesh, coloured per vertex ─────────────
const E = new THREE.Euler(), Q = new THREE.Quaternion(), P0 = new THREE.Vector3(), S0 = new THREE.Vector3(), MX = new THREE.Matrix4();
const COL = new THREE.Color();
type Bit = { pos: ArrayLike<number>; nor: ArrayLike<number>; r: number; g: number; b: number };
type Tf = { rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number; glow?: boolean };
/** cached unit shapes, so a forest of icospheres costs one geometry each */
const UNIT = {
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

/** Collects shapes (in metres, base at y 0 unless said) and merges them into one vertex-coloured mesh. */
export class Mold {
  private solid: Bit[] = [];
  private glowBits: Bit[] = [];
  constructor(public paint: (hex: string) => string = (c) => c) {}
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
  box(w: number, h: number, d: number, col: string, x = 0, y = 0, z = 0, t: Tf = {}) { return this.add(UNIT.box, col, x, y, z, { ...t, sx: w * (t.sx ?? 1), sy: h * (t.sy ?? 1), sz: d * (t.sz ?? 1) }); }
  /** a cylinder (r0 top, r1 bottom) standing on its base */
  cyl(r0: number, r1: number, h: number, col: string, x = 0, y = 0, z = 0, t: Tf & { seg?: number } = {}) { return this.add(cylGeo(1, r1 / Math.max(1e-3, r0), t.seg ?? 6), col, x, y, z, { ...t, sx: r0 * (t.sx ?? 1), sy: h, sz: r0 * (t.sz ?? 1) }); }
  ball(r: number, col: string, x = 0, y = 0, z = 0, t: Tf & { fine?: boolean } = {}) { return this.add(t.fine ? UNIT.ball1 : UNIT.ball0, col, x, y, z, { ...t, sx: r * (t.sx ?? 1), sy: r * (t.sy ?? 1), sz: r * (t.sz ?? 1) }); }
  cone(r: number, h: number, col: string, x = 0, y = 0, z = 0, t: Tf & { seg?: 4 | 6 | 8 } = {}) { return this.add(t.seg === 4 ? UNIT.cone4 : t.seg === 8 ? UNIT.cone8 : UNIT.cone6, col, x, y, z, { ...t, sx: r * (t.sx ?? 1), sy: h, sz: r * (t.sz ?? 1) }); }
  dome(r: number, col: string, x = 0, y = 0, z = 0, t: Tf = {}) { return this.add(UNIT.dome, col, x, y, z, { ...t, sx: r * (t.sx ?? 1), sy: r * (t.sy ?? 1), sz: r * (t.sz ?? 1) }); }
  /** a gabled roof: w along the ridge, d across, h from eaves to ridge */
  gable(w: number, d: number, h: number, col: string, x = 0, y = 0, z = 0, t: Tf = {}) { return this.add(UNIT.gable, col, x, y, z, { ...t, sx: w, sy: h, sz: d }); }
  /** a leaf or frond from (x, y, z) outwards: `ry` turns it round, `rx` bends it down (+) or up (-) */
  blade(w: number, len: number, col: string, x = 0, y = 0, z = 0, t: Tf = {}) { return this.add(UNIT.blade, col, x, y, z, { ...t, sx: w, sy: 0.06, sz: len }); }
  /** a flat upright card facing +z (signs, panes, cloth) */
  card(w: number, h: number, col: string, x = 0, y = 0, z = 0, t: Tf = {}) { return this.add(UNIT.plane, col, x, y, z, { ...t, sx: w, sy: h }); }
  ring(r: number, col: string, x = 0, y = 0, z = 0, t: Tf = {}) { return this.add(UNIT.ring, col, x, y, z, { ...t, sx: r, sy: r, sz: r }); }
  /** a stick between two points (branches, poles, wires) */
  stick(a: [number, number, number], b: [number, number, number], r: number, col: string, seg = 5) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
    if (len < 1e-4) return this;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    const e = new THREE.Euler().setFromQuaternion(q, "YXZ");
    return this.add(cylGeo(1, 1, seg), col, a[0], a[1], a[2], { rx: e.x, ry: e.y, rz: e.z, sx: r, sy: len, sz: r });
  }
  get empty() { return !this.solid.length && !this.glowBits.length; }
  get tris() { return [...this.solid, ...this.glowBits].reduce((s, b) => s + b.pos.length / 9, 0); }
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

// ───────────── textures (canvas, cached; plain colours where there is no document) ─────────────
const TEX = new Map<string, THREE.Texture>();
function canvasTex(key: string, size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, rep = 1): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const hit = TEX.get(key);
  if (hit) return hit;
  try {
    const c = document.createElement("canvas"); c.width = c.height = size;
    const g = c.getContext("2d"); if (!g) return null;
    draw(g, size);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8;
    if (TEX.size > 120) TEX.clear();
    TEX.set(key, t);
    return t;
  } catch { return null; }
}
const lcg = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const speckle = (g: CanvasRenderingContext2D, s: number, base: string, amt: number, seed: number) => {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  const r = lcg(seed);
  for (let i = 0; i < (s * s) / 14; i++) { g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * amt})` : `rgba(0,0,0,${r() * amt})`; g.fillRect(r() * s, r() * s, 1 + r() * 3, 1 + r() * 3); }
};

/** What a ground part is in 3D: its base colour and a tiling texture drawn once (and how many world units a tile spans). */
type GroundLook = { base: string; tile: number; draw?: (g: CanvasRenderingContext2D, s: number, c: (h: string) => string) => void; rough: number; shiny?: boolean };
function groundLook(id: string, p: PlacePlan, wet: number): GroundLook {
  const pal = p.pal, sea = p.mods.season;
  const lines = (g: CanvasRenderingContext2D, s: number, col: string, n: number, w: number, dir: "x" | "y") => { g.fillStyle = col; for (let i = 0; i < n; i++) { const k = (i * s) / n; if (dir === "x") g.fillRect(0, k, s, w); else g.fillRect(k, 0, w, s); } };
  switch (id) {
    case "ground_grass": return { base: pal.ground2, tile: 10, rough: 1, draw: (g, s, c) => { speckle(g, s, c(pal.ground2), 0.12, 3); const r = lcg(9); g.strokeStyle = c(shade(pal.ground2, -0.25)); g.lineWidth = 2; for (let i = 0; i < 160; i++) { const x = r() * s, y = r() * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y - 8); g.moveTo(x, y); g.lineTo(x + 3, y - 9); g.stroke(); } } };
    case "ground_paddy": {
      const col = sea === "hemonto" ? "#e2b23c" : sea === "sheet" ? "#c8a868" : sea === "grishmo" ? "#a8844e" : sea === "boshonto" ? "#8ccc5a" : "#5cb84a";
      const flooded = sea === "borsha" || p.mods.condition === "flooded";
      const base = flooded ? mix(pal.water, col, 0.25) : col;
      return { base, tile: 8, rough: flooded ? 0.3 : 1, shiny: flooded, draw: (g, s, c) => { speckle(g, s, c(base), 0.1, 4); lines(g, s, c(shade(col, flooded ? 0.15 : -0.2)), 16, 5, "y"); g.fillStyle = c(pal.path); g.fillRect(0, s - 14, s, 14); } };
    }
    case "ground_mustard": return { base: "#e8c82a", tile: 8, rough: 1, draw: (g, s, c) => { speckle(g, s, c("#e8c82a"), 0.1, 5); const r = lcg(6); g.fillStyle = c("#fff070"); for (let i = 0; i < 400; i++) g.fillRect(r() * s, r() * s, 3, 3); lines(g, s, c("#a8a830"), 10, 2, "y"); } };
    case "ground_sand": return { base: pal.ground, tile: 12, rough: 1, draw: (g, s, c) => { speckle(g, s, c(pal.ground), 0.1, 7); const r = lcg(8); g.strokeStyle = c(shade(pal.ground, -0.08)); g.lineWidth = 3; for (let i = 0; i < 14; i++) { const y = r() * s; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(s * 0.3, y - 8, s * 0.6, y + 8, s, y); g.stroke(); } } };
    case "ground_mud_path": return { base: pal.ground2, tile: 10, rough: 1, draw: (g, s, c) => { speckle(g, s, c(pal.ground2), 0.12, 11); } };
    case "ground_uthan": return { base: pal.ground, tile: 14, rough: 1, draw: (g, s, c) => { speckle(g, s, c(pal.ground), 0.06, 12); g.strokeStyle = c(shade(pal.ground, -0.08)); g.lineWidth = 3; const r = lcg(13); for (let i = 0; i < 22; i++) { const x = r() * s, y = r() * s; g.beginPath(); g.arc(x, y, 18 + r() * 20, Math.PI * 1.1, Math.PI * 1.7); g.stroke(); } } };
    case "ground_road": return { base: mix("#5a5e66", pal.path, 0.15), tile: 12, rough: 0.8, shiny: wet > 0.2, draw: (g, s, c) => speckle(g, s, c(mix("#5a5e66", pal.path, 0.15)), 0.1, 14) };
    case "ground_brick": { const b = mix(pal.brick, "#8a6a5a", 0.3); return { base: b, tile: 4, rough: 0.9, draw: (g, s, c) => { g.fillStyle = c(shade(b, -0.3)); g.fillRect(0, 0, s, s); for (let r = 0; r < 8; r++) for (let k = 0; k < 4; k++) { g.fillStyle = c(shade(b, ((r * 7 + k * 3) % 5 - 2) * 0.04)); g.fillRect(((k + (r % 2) * 0.5) * s) / 4 + 2 - (r % 2 ? s / 8 : 0), (r * s) / 8 + 2, s / 4 - 4, s / 8 - 4); } } }; }
    case "ground_footpath": return { base: "#c8c4b8", tile: 4, rough: 0.9, draw: (g, s, c) => { speckle(g, s, c("#c8c4b8"), 0.06, 15); lines(g, s, c("#a8a498"), 4, 3, "x"); lines(g, s, c("#a8a498"), 4, 3, "y"); } };
    case "ground_roof": return { base: "#b8b4ac", tile: 12, rough: 0.95, draw: (g, s, c) => { speckle(g, s, c("#b8b4ac"), 0.08, 16); const r = lcg(17); g.fillStyle = c("#9a968c"); g.globalAlpha = 0.4; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(r() * s, r() * s, 30 + r() * 40, 10 + r() * 14, 0, 0, Math.PI * 2); g.fill(); } g.globalAlpha = 1; } };
    case "floor_red_cement": return { base: "#b8543c", tile: 10, rough: 0.45, shiny: true, draw: (g, s, c) => { speckle(g, s, c("#b8543c"), 0.04, 18); lines(g, s, c("#a2462f"), 3, 2, "x"); lines(g, s, c("#a2462f"), 3, 2, "y"); } };
    case "floor_tile": { const a = pal.floor, check = rand(p.seed, "tile.check") < 0.3; return { base: a, tile: 6, rough: 0.4, shiny: true, draw: (g, s, c) => { g.fillStyle = c(a); g.fillRect(0, 0, s, s); if (check) { g.fillStyle = c(shade(a, -0.15)); for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) if ((r + k) % 2) g.fillRect((k * s) / 4, (r * s) / 4, s / 4, s / 4); } lines(g, s, c(shade(a, -0.12)), 4, 2, "x"); lines(g, s, c(shade(a, -0.12)), 4, 2, "y"); } }; }
    case "floor_wood": case "floor_deck": { const w = id === "floor_deck" ? pal.wood2 : pal.wood; return { base: w, tile: 8, rough: 0.6, draw: (g, s, c) => { for (let i = 0; i < 8; i++) { g.fillStyle = c(shade(w, ((i * 37) % 7 - 3) * 0.03)); g.fillRect(0, (i * s) / 8, s, s / 8); g.fillStyle = c(shade(w, -0.3)); g.fillRect(0, (i * s) / 8, s, 2); g.fillRect(((i * 173) % s), (i * s) / 8, 2, s / 8); } } }; }
    case "floor_mosaic": return { base: "#d8d0c0", tile: 6, rough: 0.5, shiny: true, draw: (g, s, c) => { speckle(g, s, c("#d8d0c0"), 0.04, 19); const r = lcg(20); for (let i = 0; i < 500; i++) { g.fillStyle = c(r() > 0.7 ? "#b86a4a" : "#8a8478"); g.fillRect(r() * s, r() * s, 2 + r() * 3, 2 + r() * 3); } } };
    case "floor_clay": return { base: mix(pal.mud, "#a87a50", 0.3), tile: 12, rough: 1, draw: (g, s, c) => speckle(g, s, c(mix(pal.mud, "#a87a50", 0.3)), 0.06, 21) };
    case "floor_carpet": return { base: "#a8282e", tile: 10, rough: 1, draw: (g, s, c) => { g.fillStyle = c("#a8282e"); g.fillRect(0, 0, s, s); g.strokeStyle = c("#e8b040"); g.lineWidth = 6; g.strokeRect(16, 16, s - 32, s - 32); g.fillStyle = c("#e8b040"); g.beginPath(); g.moveTo(s / 2, s / 2 - 30); g.lineTo(s / 2 + 30, s / 2); g.lineTo(s / 2, s / 2 + 30); g.lineTo(s / 2 - 30, s / 2); g.fill(); } };
    case "void_grid": return { base: pal.floor, tile: 6, rough: 0.6, draw: (g, s, c) => { g.fillStyle = c(pal.floor); g.fillRect(0, 0, s, s); lines(g, s, c(shade(pal.floor, 0.3)), 4, 2, "x"); lines(g, s, c(shade(pal.floor, 0.3)), 4, 2, "y"); } };
    default: return { base: pal.ground, tile: 10, rough: 1, draw: (g, s, c) => speckle(g, s, c(pal.ground), 0.08, 22) };
  }
}
/** A ground material by recipe: a tiling canvas texture where we can draw one, a plain colour where we cannot. */
export function groundMaterial(id: string, plan: PlacePlan, L: PlaceLight, kit: Kit = KITS.toonWorld): THREE.MeshStandardMaterial {
  const wet = L.wx.wet;
  const look = groundLook(id, plan, wet);
  const c = (h: string) => kit.color(mix(h, shade(h, -0.35), wet * 0.6));
  const tex = look.draw ? canvasTex(`g3.${id}.${plan.pal.ground}.${plan.pal.ground2}.${plan.pal.floor}.${plan.mods.season}.${Math.round(wet * 4)}`, 256, (g, s) => look.draw!(g, s, c)) : null;
  const m = new THREE.MeshStandardMaterial({ color: tex ? "#ffffff" : c(look.base), map: tex, roughness: look.shiny || wet > 0.3 ? Math.min(look.rough, 0.35) : look.rough, metalness: 0.02 });
  m.userData.tile = look.tile;
  return m;
}

// ───────────── the parts ─────────────
type BCtx = { plan: PlacePlan; L: PlaceLight; layer: LayerName; night: boolean; frame: number };
type Builder = (m: Mold, u: PartUse, c: BCtx) => { sway?: number; spin?: string; floats?: boolean } | void;
/** a seeded number 0..1 for draw `i` of this use (as the 2D parts' rv) */
const rv = (u: PartUse, i: string | number) => rand(Math.floor(fin(u.v, 0.5) * 4294967295), i);
const pick = <T,>(u: PartUse, i: string, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(rv(u, i) * list.length))];
const optS = (u: PartUse, k: string, d: string) => { const v = u.o?.[k]; return typeof v === "string" && v ? v : d; };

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
const TREES: Record<string, Builder> = {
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
    crown(m, u, 0, h + 1.4, 0, r, bloom ? ["#e8452c", "#f26b2c", "#d93a24", pal.leaf] : [pal.leaf, pal.leaf2], 7, 0.45);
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
const BUILT: Record<string, Builder> = {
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
type Strip = (m: Mold, u: PartUse, c: BCtx, span: number) => void;
const hill = (m: Mold, x: number, z: number, r: number, h: number, col: string) => m.ball(r, col, x, -r * 0.2, z, { sy: h / r, fine: true });
const FAR: Record<string, Strip> = {
  treeline_village: (m, u, c, span) => {
    const pal = c.plan.pal;
    for (let i = 0; i < 26; i++) { const x = -span / 2 + (i + rv(u, `x${i}`) * 0.6) * (span / 26), r = 3 + rv(u, `r${i}`) * 3; m.ball(r, i % 2 ? mix(pal.farA, pal.leaf, 0.4) : mix(pal.farB, pal.leaf2, 0.4), x, r * 0.6, rv(u, `z${i}`) * 4, { sy: 0.85, fine: true }); }
    for (let i = 0; i < 5; i++) { const x = -span / 2 + rv(u, `px${i}`) * span; m.cyl(0.35, 0.45, 13, mix(pal.farB, "#6a5a4a", 0.4), x, 0, 3, { seg: 4 }); m.ball(2.2, mix(pal.farA, pal.leaf, 0.3), x, 13.5, 3, { sy: 0.5 }); }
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
const THINGS: Record<string, Builder> = {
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
const ON_WALL = new Set(["wall_clock", "calendar", "photo_frame", "blackboard", "notice_board", "tube_light", "window_grille", "window_glass", "door_wood", "door_steel", "shutter", "bars_cell", "arch", "porthole", "bus_windows", "shelf_wall"]);
const FLOATING = new Set(["boat_nouka", "hyacinth", "lotus"]);
const TALL_GRASS = new Set(["kash", "reeds", "tall_grass", "sugarcane", "bamboo_clump", "jute"]);
const BIG_BUILT = new Set(["apartment", "old_facade", "school_block", "mosque", "colonial_building", "glass_tower", "rajbari_ruin", "palace_fairy"]);

/** Openings in a room's back wall (class F): frames, panes (lit by the hour's sky), bars, doors. */
const OPENINGS: Record<string, (m: Mold, u: PartUse, c: BCtx, pane: Mold) => void> = {
  window_grille: (m, u, c, pane) => { m.box(1.5, 1.5, 0.12, "#6a4a30", 0, 0, 0); pane.card(1.3, 1.3, "#ffffff", 0, 0.1, 0.02); for (let i = 0; i < 5; i++) m.box(0.03, 1.3, 0.04, "#2a2a30", -0.52 + i * 0.26, 0.1, 0.08); for (let i = 0; i < 3; i++) m.box(1.3, 0.03, 0.04, "#2a2a30", 0, 0.42 + i * 0.35, 0.08); },
  window_glass: (m, u, c, pane) => { m.box(1.7, 1.5, 0.1, "#e8e8e0", 0, 0, 0); pane.card(1.5, 1.3, "#ffffff", 0, 0.1, 0.02); m.box(0.04, 1.3, 0.05, "#e8e8e0", 0, 0.1, 0.06); },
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
const WALLS: Record<string, (c: BCtx, u: PartUse) => string> = {
  wall_plaster: (c, u) => pick(u, "c", c.plan.pal.plaster), wall_mud: (c) => c.plan.pal.mud, wall_bamboo: () => "#c8a86a", wall_tin: (c) => c.plan.pal.roofTin,
  wall_brick: (c) => c.plan.pal.brick, wall_tile: () => "#e8eef0", wall_wood: (c) => c.plan.pal.wood, wall_concrete: () => "#a8a8a0",
};

// ───────────── the world ─────────────
export type Part3 = {
  id: string; layer: LayerName; obj: THREE.Object3D;
  /** where it stands (its base) and its scale, as built: events and set motion animate from these */
  base: THREE.Vector3; scale: number;
  sway: number; spin?: string; floats: boolean; v: number;
};
export type PlaceWorld3 = Live3 & {
  plan: PlacePlan;
  /** the parts that stand on the set (ground, mid and near): mount inside the set transform group */
  onSet: THREE.Group;
  /** sky, far strips and open water: they never move with the set (a boat rocks, the river does not) */
  parts: Part3[];
  /** the ground mesh (null indoors when the room box carries its own floor) */
  ground: THREE.Mesh | null;
  /** the river or sea the recipe itself brings (ground_water, a beach's surf): its surface height and near bank z */
  water: { y: number; bankZ: number; color: string; mesh: THREE.Mesh } | null;
  sky: THREE.Mesh | null;
  /** a set's colour for World3D.usePlace: the room's wall (interiors) */
  wall: string | null;
  outdoor: boolean;
  /** what was left out or guessed */
  notes: string[];
  /** the cost: triangles and draw calls as built (BENCH T8) */
  cost: { tris: number; calls: number };
  /** a quake: every standing part jolts by up to `k` world units this frame (motion3 drives it) */
  shake: (k: number, frame: number) => void;
};

/** the sky dome: a gradient sphere coloured from the place's light (top, horizon, haze below the horizon) */
function skyDome(L: PlaceLight): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(L.top) }, low: { value: new THREE.Color(L.low) }, haze: { value: new THREE.Color(L.haze) } },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "uniform vec3 top; uniform vec3 low; uniform vec3 haze; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(low, top, pow(clamp(h*3.2,0.0,1.0),0.75)) : mix(low, haze, clamp(-h*4.0,0.0,1.0)); gl_FragColor = vec4(c,1.0);\n#include <colorspace_fragment>\n}",
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(700, 24, 12), mat);
  m.renderOrder = -10; m.frustumCulled = false; m.name = "sky3";
  return m;
}
const setSky = (sky: THREE.Mesh, L: PlaceLight) => { const u = (sky.material as THREE.ShaderMaterial).uniforms; u.top.value.set(L.top); u.low.value.set(L.low); u.haze.value.set(L.haze); };

/**
 * The 3D world of a place plan. `hour` and `weatherK` are the shot's (defaults: the plan's own); `kit` the art
 * style's kit (Toon World's when left out). Mount `root` in the scene and `onSet` inside the set transform group,
 * call `update(frame, { hour, camera })` every frame. Null when there is no plan.
 */
export function placeWorld3(plan: PlacePlan | null | undefined, opts: { hour?: number; weatherK?: number; kit?: Kit; shadows?: boolean } = {}): PlaceWorld3 | null {
  if (!plan || typeof plan !== "object" || !Array.isArray(plan.layers) || !plan.pal) return null;
  try { return buildPlace(plan, opts); } catch { return null; }
}

function buildPlace(plan: PlacePlan, opts: { hour?: number; weatherK?: number; kit?: Kit; shadows?: boolean }): PlaceWorld3 {
  const kit = opts.kit ?? KITS.toonWorld;
  const hour0 = Number.isFinite(opts.hour) ? (opts.hour as number) : plan.mods.hour;
  const L = placeLight(plan, hour0, opts.weatherK);
  const night = L.lit;
  const notes: string[] = [];
  const root = new THREE.Group(), onSet = new THREE.Group();
  root.name = "place3"; onSet.name = "place3.set";
  const solid = solidMat(), glow = glowMat(), paneMat = new THREE.MeshBasicMaterial({ color: "#ffffff", fog: false });
  const parts: Part3[] = [];
  const outdoor = !!plan.outdoor;
  const vehicle = plan.group === "vehicle";
  const items = (n: LayerName) => plan.layers.find((l) => l.name === n)?.items ?? [];
  const ctx = (layer: LayerName): BCtx => ({ plan, L, layer, night, frame: 0 });
  const paint = (layer: LayerName) => (h: string) => { try { return kit.color(seen(L, layer, h, false)); } catch { return h; } };
  const shadows = opts.shadows !== false;

  // ── the ground, and the water a river or a beach brings with it ──
  const gUse = items("ground")[0];
  const gid = gUse?.part ?? (outdoor ? "ground_grass" : "floor_red_cement");
  let water: PlaceWorld3["water"] = null, ground: THREE.Mesh | null = null;
  const wetBase = gid === "ground_water" ? fin(gUse?.o?.shore, 1) : gid === "ground_sand" && fin(gUse?.o?.surf, 0) ? 0.25 : gid === "flood_water" ? 1 : 0;
  const kindW = gUse ? optS(gUse, "kind", gid === "ground_sand" ? "sea" : gid === "flood_water" ? "flood" : "river") : "river";
  const bankZ = gid === "ground_water" ? Math.min(1.6, rowZ(FLOOR + fin(gUse?.o?.h, 760) * wetBase)) : gid === "ground_sand" ? -4 : 60;
  const groundId = gid === "ground_water" ? (optS(gUse!, "bank", "") ? "ground_sand" : "ground_uthan") : gid === "flood_water" ? "ground_mud_path" : gid;
  // all water and a boat in the near layer (nouka): the people stand in that boat. It is the carrier: a hull under
  // the stage that rides the set (so it rolls with setMotion) while the river lies all round it
  const carrier = gid === "ground_water" && wetBase >= 0.95 && items("near").some((u) => u.part === "boat_nouka");
  if (!carrier) {
    const deck = gid === "floor_deck";
    const gm = groundMaterial(groundId, plan, L, kit);
    const z0 = wetBase > 0 && gid !== "flood_water" ? bankZ : -80, z1 = deck ? 9 : 60, w = deck ? 18 : outdoor ? 260 : 18.4;
    const geo = new THREE.PlaneGeometry(w, Math.max(1, z1 - z0));
    if (gm.map) { const t = gm.userData.tile as number; const uv = geo.getAttribute("uv"); for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / t, (uv.getY(i) * (z1 - z0)) / t); }
    ground = new THREE.Mesh(geo, gm);
    ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, (z0 + z1) / 2); ground.receiveShadow = true; ground.name = "ground3";
    onSet.add(ground);
    // a mud road runs towards the viewer down the middle; a city road has a kerb and a footpath in front
    if (gid === "ground_mud_path") { const p = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: kit.color(mix(plan.pal.path, shade(plan.pal.path, -0.35), L.wx.wet * 0.6)), roughness: 1 })); p.scale.set(7, 140, 1); p.rotation.x = -Math.PI / 2; p.position.set(0, 0.01, -10); p.receiveShadow = true; onSet.add(p); }
    if (gid === "ground_road") {
      const mold = new Mold(paint("ground"));
      // as in 2D: the road runs from the far side to a kerb just in front of the people, a footpath beyond it; the
      // far side has its own footpath under the buildings
      const kerb = Math.max(6.2, rowZ(FLOOR + fin(gUse?.o?.h, 760) * 0.62));
      for (let i = 0; i < 24; i++) mold.box(1.8, 0.02, 0.22, "#f2f2e8", -60 + i * 5, 0.005, -1.5);
      if (fin(gUse?.o?.zebra, 0)) for (let i = 0; i < 7; i++) mold.box(0.7, 0.02, 2.2, "#f2f2e8", -4.2 + i * 1.4, 0.006, kerb - 1.6);
      mold.box(260, 0.25, 0.35, "#b9b4a8", 0, 0, kerb);
      mold.box(260, 0.22, 6, "#c8c4b8", 0, 0, kerb + 3.1);
      mold.box(260, 0.25, 0.35, "#b9b4a8", 0, 0, -6.2);
      mold.box(260, 0.22, 4, "#c8c4b8", 0, 0, -8.3);
      const o = mold.build(solid, undefined, false); if (o) onSet.add(o);
    }
    if (deck) {
      // a boat: the deck is its floor; gunwales along the sides, the bow beyond the edge of the frame
      const mold = new Mold(paint("ground"));
      for (const s of [-1, 1]) mold.box(0.5, 1.2, 18, plan.pal.wood2, s * 9.2, -0.9, 0);
      mold.box(18.4, 1.2, 0.5, shade(plan.pal.wood2, -0.15), 0, -0.9, 9);
      mold.box(18.4, 1.6, 18, shade(plan.pal.wood2, -0.3), 0, -1.7, 0);
      const o = mold.build(solid, undefined, false); if (o) { o.position.z = 0; onSet.add(o); }
    }
  }
  // the water a recipe brings: open water from the horizon to the near bank (a boat's water lies all round it)
  if (wetBase > 0 || gid === "floor_deck") {
    const col = kindW === "sea" ? mix(plan.pal.water, "#1c4a7a", 0.3) : kindW === "pond" ? mix(plan.pal.water, "#3a6a4a", 0.35) : kindW === "flood" ? mix(plan.pal.water, "#8a7a5a", 0.45) : plan.pal.water;
    const surf = kit.color(mix(seen(L, "ground", col, false), L.low, 0.25));
    const z1 = gid === "floor_deck" || carrier || (gid === "ground_water" && wetBase >= 0.95) ? 70 : gid === "flood_water" ? 60 : bankZ, z0 = -300;
    const geo = new THREE.PlaneGeometry(600, z1 - z0, 1, 24);
    // the fake reflection: deep water near the bank, the sky's horizon colour towards the far side (a river reads
    // as a river even at the stage's low camera, where it is a band seen almost edge-on)
    { const pos = geo.getAttribute("position"), cols = new Float32Array(pos.count * 3), near = new THREE.Color(kit.color(seen(L, "ground", shade(col, -0.12), false))), far = new THREE.Color(kit.color(mix(seen(L, "mid", col, false), L.low, 0.22)));
      // (the stage camera sees the river almost edge-on: the deep colour holds out to the middle distance, or the whole
      // band takes the sky's colour and a boat seems to float on air)
      for (let i = 0; i < pos.count; i++) { const t = clamp((pos.getY(i) + (z1 - z0) / 2) / (z1 - z0)); const c3 = near.clone().lerp(far, Math.pow(clamp((t * (z1 - z0)) / 260), 1.4)); cols[i * 3] = c3.r; cols[i * 3 + 1] = c3.g; cols[i * 3 + 2] = c3.b; }
      geo.setAttribute("color", new THREE.BufferAttribute(cols, 3)); }
    const wm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0.15, transparent: gid === "flood_water", opacity: gid === "flood_water" ? 0.82 : 1 });
    const mesh = new THREE.Mesh(geo, wm);
    mesh.rotation.x = -Math.PI / 2;
    const y = gid === "floor_deck" ? -1.2 : carrier ? -0.7 : gid === "flood_water" ? 0.25 : -0.22;
    mesh.position.set(0, y, (z0 + z1) / 2); mesh.receiveShadow = true; mesh.name = "placewater3";
    root.add(mesh);
    water = { y, bankZ: z1, color: surf, mesh };
    // the near bank's lip: a little earth step down into the water, and foam where the sea breaks on sand
    if ((gid === "ground_water" || gid === "ground_sand") && z1 < 60) {
      const mold = new Mold(paint("ground"));
      mold.box(260, 0.5, 0.6, shade(gid === "ground_sand" ? plan.pal.ground : plan.pal.ground, -0.2), 0, -0.5, bankZ + 0.3);
      if (gid === "ground_sand") mold.box(260, 0.04, 0.8, "#f4f6f8", 0, -0.18, bankZ - 0.5);
      const o = mold.build(solid, undefined, false); if (o) onSet.add(o);
    }
  }

  // ── interiors: a room box (back wall behind World3D's own, side walls, ceiling) ──
  let wall: string | null = null;
  if (!outdoor) {
    const wUse = items("far").find((u) => WALLS[u.part]);
    wall = wUse ? WALLS[wUse.part](ctx("far"), wUse) : plan.pal.wall;
    const wm = new THREE.MeshStandardMaterial({ color: kit.color(wall), roughness: 0.92 });
    const box = new THREE.Group(); box.name = "room3";
    const back = new THREE.Mesh(new THREE.PlaneGeometry(18.4, 17), wm); back.position.set(0, 8.5, -0.32); back.receiveShadow = true;
    const ceilPart = items("far").find((u) => u.part.startsWith("ceiling_"))?.part;
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(18.4, 60), new THREE.MeshStandardMaterial({ color: kit.color(ceilPart === "ceiling_tin" ? plan.pal.roofTin : ceilPart === "ceiling_thatch" ? plan.pal.thatch : shade(wall, 0.1)), roughness: 0.95, side: THREE.DoubleSide }));
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 17, 29);
    box.add(back, ceil);
    // a tin roof shows its rafters; a thatched one its bamboo frame
    if (ceilPart === "ceiling_tin" || ceilPart === "ceiling_thatch") { const mold = new Mold(paint("mid")); for (let i = 0; i < 5; i++) mold.box(0.12, 0.25, 16, "#6a4a30", -8 + i * 4, 16.6, 8); const o = mold.build(solid, undefined, false); if (o) box.add(o); }
    onSet.add(box);
  }

  // ── sky (outdoors) ──
  let sky: THREE.Mesh | null = null;
  const skyBits = new THREE.Group(); skyBits.name = "sky3.bits";
  const stars: THREE.Points[] = [], clouds: { s: THREE.Sprite; x0: number; v: number }[] = [], birds: { g: THREE.Group; i: number; wings: THREE.Mesh[] }[] = [];
  let sun: THREE.Mesh | null = null, moon: THREE.Mesh | null = null;
  if (outdoor) {
    sky = skyDome(L); root.add(sky);
    for (const u of items("sky")) {
      if (u.part === "sun" || u.part === "moon") {
        const isSun = u.part === "sun";
        const m = new THREE.Mesh(new THREE.CircleGeometry(isSun ? 14 : 9, 24), new THREE.MeshBasicMaterial({ color: isSun ? "#fff3b0" : "#f4f0d8", fog: false, transparent: true }));
        m.userData.x = wx(u.x) * 14; if (isSun) sun = m; else moon = m; skyBits.add(m);
      } else if (u.part === "stars") {
        const n = 260, pos = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { const a = rv(u, `sa${i}`) * Math.PI * 2, e = 0.12 + rv(u, `se${i}`) * 1.2; pos[i * 3] = Math.cos(a) * Math.cos(e) * 600; pos[i * 3 + 1] = Math.sin(e) * 600; pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 600 - 0; }
        const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        const p = new THREE.Points(g, new THREE.PointsMaterial({ color: "#ffffff", size: 2.2, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false }));
        stars.push(p); skyBits.add(p);
      } else if (u.part.startsWith("cloud_") || u.part === "fog_bank") {
        const s = cloudSprite();
        const mat = (s.material as THREE.SpriteMaterial).clone(); s.material = mat;
        const dark = u.part === "cloud_monsoon" || u.part === "cloud_anvil";
        mat.color.set(dark ? mix("#8a94a8", L.low, 0.2) : mix("#ffffff", L.low, L.dark * 0.7));
        mat.opacity = u.part === "cloud_wisp" ? 0.6 : u.part === "fog_bank" ? 0.5 : 0.95;
        const k = fin(u.s, 1) * (u.part === "cloud_wisp" ? 0.7 : dark ? 1.6 : 1.1);
        s.scale.set(60 * k, (u.part === "cloud_wisp" ? 12 : 26) * k, 1);
        const x0 = wx(u.x) * 8;
        s.position.set(x0, u.part === "fog_bank" ? 6 : 70 + (900 - fin(u.y, 400)) * 0.09, u.part === "fog_bank" ? -60 : -230 - rv(u, "z") * 60);
        clouds.push({ s, x0, v: 0.02 + rv(u, "v") * 0.03 }); skyBits.add(s);
      } else if (u.part === "birds") {
        for (let i = 0; i < 4; i++) {
          const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: "#2b2a3a", side: THREE.DoubleSide, fog: false });
          const wings = [-1, 1].map((sd) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.24), mat); w.position.x = sd * 0.66; g.add(w); return w; });
          g.position.set(wx(u.x) * 3, 34 + i * 2.2, -60 - i * 4); birds.push({ g, i, wings }); skyBits.add(g);
        }
      } else if (u.part === "rainbow") {
        const r = new THREE.Mesh(new THREE.TorusGeometry(180, 9, 4, 40, Math.PI), new THREE.MeshBasicMaterial({ color: "#ffd8f0", transparent: true, opacity: 0.25, fog: false, depthWrite: false }));
        r.position.set(wx(u.x) * 10, -40, -420); skyBits.add(r);
      } else if (u.part === "kite" || u.part === "plane") {
        const mold = new Mold();
        if (u.part === "kite") mold.cone(1.2, 2.6, pick(u, "k", ["#e8452c", "#f2c94c", "#3a6ad2"]), 0, -1.3, 0, { seg: 4, sz: 0.1 });
        else { mold.box(6, 0.7, 0.7, "#e8e8f0", 0, 0, 0); mold.box(1.2, 0.1, 6, "#d8d8e0", 0.3, 0.3, 0); }
        const o = mold.build(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
        if (o) { o.position.set(wx(u.x) * 4, 40 + (700 - fin(u.y, 400)) * 0.04, -80); o.userData.kind = u.part; skyBits.add(o); }
      }
    }
    root.add(skyBits);
    noInk(skyBits); noInk(sky);
  }

  // ── far, mid and near parts ──
  const addPart = (u: PartUse, layer: LayerName) => {
    const def = partOf(u.part);
    const c = ctx(layer);
    // (a room's wall face, its arches and windows, is the room itself: no distance haze on it)
    const mold = new Mold(!outdoor && OPENINGS[u.part] ? (h: string) => h : paint(layer)), pane = new Mold();
    let info: ReturnType<Builder> = undefined, isFar = false, wallHung = false;
    if (FAR[u.part]) { FAR[u.part](mold, u, c, 240); isFar = true; }
    else if (WALLS[u.part] || u.part.startsWith("ceiling_") || u.part.startsWith("overlay_") || u.part.startsWith("ground_") || u.part.startsWith("floor_") || u.part === "void_grid" || u.part === "flood_water") return;
    else if (OPENINGS[u.part]) { OPENINGS[u.part](mold, u, c, pane); wallHung = true; }
    else if (TREES[u.part]) info = TREES[u.part](mold, u, c);
    else if (BUILT[u.part]) info = BUILT[u.part](mold, u, c);
    else if (THINGS[u.part]) info = THINGS[u.part](mold, u, c);
    else if (def?.cls === "G") info = TREES.tree_broad(mold, u, c);
    else if (def?.cls === "C") BUILT.house_tin(mold, u, c);
    else if (def?.cls === "B") { FAR.treeline_village(mold, u, c, 240); isFar = true; }
    else { if (def && def.cls !== "K" && def.cls !== "L" && def.cls !== "A") notes.push(`${u.part}: no 3D shape yet, left out`); return; }
    const obj = mold.build(solid, glow, shadows && !isFar && layer !== "far");
    if (!obj) return;
    if (!pane.empty) { const pm = pane.build(paneMat, undefined, false); if (pm) obj.add(pm); }
    // where it stands: far strips at the horizon, mid parts behind the stage (on the far bank when the ground is
    // water), near parts on the floor rows in front, wall things on a room's back wall
    const s = fin(u.s, 1);
    let x = 0, y = 0, z = 0, k = M * s;
    if (isFar) { z = layer === "far" ? -28 - rv(u, "fz") * 4 : -24; x = 0; k = 1; y = gid === "ground_water" || gid === "ground_sand" ? -0.3 : 0; }
    else if (!outdoor && (wallHung || ON_WALL.has(u.part))) { x = wx(u.x) * (18.4 / 15.7); y = Math.max(0.3, hy(u.y) * 0.9); z = 0.05; k = M * Math.min(1.3, s); }
    else if (!outdoor && u.part === "ceiling_fan") { x = wx(u.x) * 0.6; y = 17; z = 4; k = M * 0.9; }
    else if (!outdoor && layer === "mid" && fin(u.y, FLOOR) < FLOOR - 40) { x = wx(u.x); y = Math.max(0.5, hy(u.y) * 0.9); z = 0.4; k = M * Math.min(1.2, s); }
    else if (layer === "mid" || (layer === "near" && !outdoor && fin(u.y, FLOOR) < FLOOR + 120)) {
      if (outdoor) {
        const floats = FLOATING.has(u.part) || info?.floats;
        // the mid layer stands well back (2D parallax 0.5): a yard's houses and trees, a street's far side
        z = (gid === "ground_road" ? -10 : -8) - clamp((1330 - fin(u.y, 1290)) / 90) * 12 - rv(u, "z") * 2;
        // on a river the land things are on the far bank; on a boat everything not afloat is ashore, further off
        // a big building (a mosque, an apartment block, a school) stands further off than a hut or a tree
        if (BIG_BUILT.has(u.part)) z -= 6;
        // the sea has no far bank: things on a beach stand on the sand to the sides
        if (water && !floats && kindW === "sea") { z = bankZ + 0.5 + rv(u, "zb") * 2; }
        else if (water && !floats && z < bankZ + 2 && gid !== "floor_deck") z = -25 - rv(u, "zb") * 2;
        if (gid === "floor_deck" && !floats) z = -26 - rv(u, "zb") * 4;
        x = wx(u.x) * (1 + Math.max(0, -z) / 40) * 1.3;
        y = floats && water ? water.y : 0;
        k = M * s * (floats ? 0.9 : 0.7);
      } else { x = wx(u.x) * (18.4 / 15.7); z = 0.6 + clamp((fin(u.y, FLOOR) - FLOOR) / 120) * 1.2; k = M * Math.min(1.1, s); }
    } else {
      // near: on the rows in front; the stage's middle stays clear for the people
      x = wx(u.x); z = rowZ(fin(u.y, FLOOR + 300));
      // (a near part in the middle would stand among the people, in front of their legs: it steps out to the side)
      if (outdoor && Math.abs(x) < 6.5) { z = Math.min(z, 2.1); x = (x < 0 || (x === 0 && rv(u, "side") < 0.5) ? -1 : 1) * (7 + Math.abs(x) * 0.3); }
      if (!outdoor) { x = Math.max(-8.2, Math.min(8.2, x)); z = Math.min(z, 2.2); }
      if (water && (FLOATING.has(u.part) || info?.floats) && z < water.bankZ) y = water.y;
      if (u.part === "jetty_bamboo" || u.part === "ghat_steps") { z = water ? water.bankZ + 0.2 : z; y = 0; }
      k = M * s * 0.9;
      // tall grass in front (kash, reeds) frames the bottom corners in 2D; full size in 3D it is a fence of poles in
      // front of everyone's face, so it stands knee to hip high
      if (TALL_GRASS.has(u.part)) k *= 0.5;
    }
    obj.position.set(x, y, z);
    obj.scale.set((u.flip ? -1 : 1) * k, k, k);
    obj.name = `part3.${u.part}`;
    (isFar || layer === "far" || (layer === "mid" && outdoor && z < -20) ? root : onSet).add(obj);
    parts.push({ id: u.part, layer, obj, base: obj.position.clone(), scale: k, sway: info?.sway ?? 0, spin: info?.spin, floats: !!info?.floats || FLOATING.has(u.part), v: fin(u.v, 0.5) });
  };
  if (carrier) {
    // a country boat (nouka) under the stage: a deck of planks, low sides, the bow and stern rising out of the frame
    const mold = new Mold(paint("near")), w2 = plan.pal.wood2;
    mold.box(26, 0.2, 9, w2, 0, -0.2, 3.5);
    for (let i = 0; i < 9; i++) mold.box(26, 0.02, 0.06, shade(w2, -0.25), 0, 0.001, -0.5 + i);
    for (const s2 of [-1, 1]) { mold.box(26, 1.3, 0.35, shade(w2, -0.12), 0, -1.1, 3.5 + s2 * 4.6); mold.box(26, 0.15, 0.5, shade(w2, 0.1), 0, 0.15, 3.5 + s2 * 4.6); }
    mold.box(26, 0.3, 9.4, shade(w2, -0.35), 0, -1.3, 3.5);
    for (const s2 of [-1, 1]) { mold.stick([s2 * 13, -0.2, 3.5], [s2 * 17, 2.4, 3.5], 0.9, shade(w2, -0.15), 6); mold.cyl(0.08, 0.08, 1.4, "#6a4a30", s2 * 11, 0, 3.5, { seg: 4 }); }
    // the bamboo roof (chhoi) over the back of the boat
    mold.cyl(4.2, 4.2, 7, "#c8a86a", 9, 0.4, 3.5, { rz: Math.PI / 2, seg: 10, sz: 1 });
    const o = mold.build(solid, undefined, shadows);
    if (o) { o.name = "part3.carrier"; onSet.add(o); parts.push({ id: "boat_carrier", layer: "near", obj: o, base: o.position.clone(), scale: 1, sway: 0, floats: false, v: 0.5 }); }
  }
  for (const layer of ["far", "mid", "near", "framers"] as LayerName[]) for (const u of items(layer)) {
    if (carrier && layer === "near" && u.part === "boat_nouka") continue;
    // a framer is a camera foreground in 2D: only the ceiling fan has a place in the 3D room
    if (layer === "framers" && u.part !== "ceiling_fan") continue;
    try { addPart(u, layer); } catch { notes.push(`${u.part}: could not be built`); }
  }
  if (outdoor && !items("far").length && !vehicle) { try { addPart({ part: "treeline_village", x: 540, y: 1240, s: 1, v: (plan.seed % 997) / 997 }, "far"); } catch { /* the sky alone will do */ } }
  root.add(onSet);

  // the cost, for the validator and the sheet (T8)
  let tris = 0, calls = 0;
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh || (o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite) { calls++; const g = m.geometry; if (g) tris += g.index ? g.index.count / 3 : (g.getAttribute("position")?.count ?? 0) / 3; } });

  const travel = (fin(plan.travel, 0) * SPREAD) / U;
  const gMap = ground ? (ground.material as THREE.MeshStandardMaterial).map : null;
  if (travel && ground && gMap) { const own = gMap.clone(); own.needsUpdate = true; own.userData.own = true; (ground.material as THREE.MeshStandardMaterial).map = own; }
  let lastHour = hour0, lastK = fin(opts.weatherK, 1), shakeK = 0, shakeF = 0;
  const glowFor = (Lx: PlaceLight) => { glow.color.setScalar(Lx.lit ? 1.7 : 0.62); paneMat.color.set(Lx.lit ? "#1b2444" : mix(Lx.low, "#ffffff", 0.35)); };
  glowFor(L);
  const update = (frame: number, f: Frame3 = {}) => {
    const fr = fin(frame, 0);
    // the hour can move inside a shot (a curve): the sky, the stars, the sun and what glows follow it
    const hr = Number.isFinite(f.hour) ? (f.hour as number) : hour0, wk = Number.isFinite(f.weatherK) ? (f.weatherK as number) : lastK;
    let Ln = L;
    if (Math.abs(hr - lastHour) > 0.02 || Math.abs(wk - lastK) > 0.02) { Ln = placeLight(plan, hr, wk); lastHour = hr; lastK = wk; if (sky) setSky(sky, Ln); glowFor(Ln); }
    else if (lastHour !== hour0) Ln = placeLight(plan, lastHour, lastK);
    const day = Ln.day;
    for (const p of stars) { (p.material as THREE.PointsMaterial).opacity = clamp((Ln.dark - 0.35) * 1.8) * (1 - Ln.wx.cloud * 0.8); p.visible = Ln.dark > 0.35; }
    const orb = (m: THREE.Mesh | null, up: number, phase: number) => { if (!m) return; m.visible = up > 0.02; const e = 0.05 + up * 0.75; m.position.set(fin(m.userData.x) + Math.cos(phase) * 160, Math.sin(e) * 520, -Math.cos(e) * 520); m.lookAt(0, 0, 40); };
    orb(sun, day.sun, ((day.hour - 6) / 12.6) * Math.PI); orb(moon, day.moon, (((day.hour + 24 - 18.8) % 24) / 11) * Math.PI);
    if (sun) (sun.material as THREE.MeshBasicMaterial).color.set(day.sun < 0.25 ? "#ffb070" : "#fff3b0");
    for (const c of clouds) c.s.position.x = ((c.x0 + fr * c.v + 300) % 600 + 600) % 600 - 300;
    for (const b of birds) { const loop = (v: number, span: number) => ((v % span) + span) % span - span / 2; b.g.position.x = loop(fr * (0.08 + b.i * 0.012) + b.i * 17, 90); b.g.position.y = 34 + b.i * 2.2 + Math.sin(fr / 20 + b.i) * 0.6; const fl = Math.sin(fr / 2.8 + b.i * 2) * 0.6; b.wings[0].rotation.z = -fl; b.wings[1].rotation.z = fl; b.g.visible = !Ln.lit; }
    for (const o of skyBits.children) if (o.userData.kind === "kite") { o.position.y = 40 + Math.sin(fr / 23) * 2; o.rotation.z = Math.sin(fr / 17) * 0.25; }
    // trees and cloth sway in the wind (stronger in a storm), a fan turns, floating things bob
    const wind = 1 + Ln.wx.wind * 3;
    for (const p of parts) {
      const jx = shakeK && shakeF === fr ? (rand(p.v * 1e6, `q${fr}`) - 0.5) * shakeK * (p.layer === "far" ? 0.1 : 1) : 0;
      if (p.sway) p.obj.rotation.z = Math.sin(fr / 30 + p.v * 40) * p.sway * wind + Math.sin(fr / 11 + p.v * 9) * p.sway * 0.3 * Ln.wx.wind;
      if (p.spin === "y") p.obj.rotation.y = fr * 0.35;
      if (p.floats && water) { p.obj.position.y = water.y + Math.sin(fr / 13 + p.v * 30) * 0.06; p.obj.rotation.z = Math.sin(fr / 17 + p.v * 20) * 0.04; }
      // a ride (plan.travel, px per frame): everything on the ground slides past at the same world speed, so the
      // parallax is the camera's own; parts wrap round out of sight. Far strips and the sky stay.
      const tx = travel && !(p.layer === "far" || p.obj.parent === root) ? (((p.base.x - fr * travel + 80) % 160) + 160) % 160 - 80 : p.base.x;
      if (jx || p.obj.position.x !== tx) p.obj.position.x = tx + jx;
      if (shakeK && shakeF === fr && p.layer !== "far") p.obj.rotation.x = (rand(p.v * 1e6, `qr${fr}`) - 0.5) * shakeK * 0.04;
      else if (p.obj.rotation.x) p.obj.rotation.x = 0;
    }
    if (water) water.mesh.position.x = travel ? -((fr * travel) % 50) : Math.sin(fr / 40) * 0.2;
    const gm = ground ? (ground.material as THREE.MeshStandardMaterial) : null;
    if (travel && gm?.map) gm.map.offset.x = (fr * travel) / fin(gm.userData.tile, 10);
  };
  update(0);
  return {
    root, onSet, plan, parts, ground, water, sky, wall, outdoor, notes, cost: { tris: Math.round(tris), calls },
    update: (frame, f) => { try { update(frame, f); } catch { /* a bad frame never stops the render */ } },
    shake: (k, frame) => { shakeK = Math.max(0, fin(k)); shakeF = fin(frame); },
    dispose: () => { disposeTree(root); solid.dispose(); glow.dispose(); paneMat.dispose(); },
  };
}

/** the part ids this file has a 3D shape for (the sheet and the check list the rest) */
export const PART3_IDS = [...Object.keys(TREES), ...Object.keys(BUILT), ...Object.keys(FAR), ...Object.keys(THINGS), ...Object.keys(OPENINGS), ...Object.keys(WALLS)];
