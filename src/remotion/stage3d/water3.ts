import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { FLOOR, H, W } from "../stage/catalog";
import { SET_PX, containerDrop, depthPxAt, floatAt, inRegion, rainRings, raised, rowScale, waterRegions, waveAt, type FloatInput, type WaterRegion, type WaterSetHint } from "../stage/waterplan";
import { M, PX, Mold, clamp, disposeTree, fin, noInk, rowZ, solidMat, sx, wx, zRow, type Frame3, type Live3 } from "./place3";

/**
 * Water with depth in Toon World (MASTER item 38, A6 in 3D): the SAME regions the 2D stage cuts with (waterplan.ts
 * waterRegions: a river in front, a pond as a pool, a room flood, the sea behind, a bath), built as real surfaces.
 *
 *  - a region is a wave-moved plane over its patch of floor (stage px → world: x by world.ts x3, floor rows by rowZ);
 *    a room flood (RAISED) stands at its depth above the floor; a river, a pond or the sea (SUNKEN) lies at the
 *    floor and its bed falls away, so a body walking in sinks (the 2D rule, waterplan.ts `raised`);
 *  - WATERLINE CLIPPING: `cutAt` says where a body standing at a world point is cut and how far it sinks, and `clip`
 *    puts that cut on the body's materials as a clipping plane (the renderer needs `localClippingEnabled`; call
 *    `enableWaterClipping(gl)` once). `unclip` takes it off again;
 *  - FLOATING: shot.water.floats bob, drift with the flow and sink on the 2D closed form (floatAt), as low-poly
 *    shapes chosen by kind (a paper boat, a pot, a slipper, a log, a leaf);
 *  - RAIN on water: rings that open and fade (rainRings), one instanced mesh;
 *  - UNDERWATER VIEW: when the camera is below the surface the picture is tinted and fogged (a card just in front of
 *    the camera, cut at the waterline so a split shot shows both worlds) and `underwater` reports it for the grade;
 *  - REFLECTIONS: "fake" by default (the surface takes the sky's colour towards the horizon and a sun glint), or one
 *    cheap planar mirror (`reflect: "planar"`, a Reflector at a low resolution: T8 allows one reflector per 3D shot).
 *
 * Closed form throughout (T1), lenient (junk water reads as no water), never throws.
 */

export type Water3 = Live3 & {
  regions: WaterRegion[];
  /** where a body at world (x, z) meets the water this frame: the surface height, how far it sinks, how deep (0..1+) */
  cutAt: (x: number, z: number, frame: number, heightWorld?: number) => { y: number; sink: number; depth: number; region: WaterRegion } | null;
  /** cuts an object at the waterline (a clipping plane on its materials: only what is above shows); null removes it */
  clip: (obj: THREE.Object3D, y: number | null) => void;
  /** is this camera under the surface (and where the surface is) */
  underwater: (camera: THREE.Camera, frame: number) => { under: boolean; split: boolean; y: number; tint: string } | null;
  cost: { tris: number; calls: number };
};
export type Water3Opts = {
  /** the shot's resolved level (play.ts pl.waterLevel) */
  level?: number | null;
  hint?: WaterSetHint;
  seed?: number;
  levels?: Record<string, number>;
  /** rain on the water, 0..1 (the shot's rain at its weather intensity) */
  rain?: number;
  /** "fake" (default) or "planar" (one Reflector, ~2x the cost of the water) */
  reflect?: "fake" | "planar" | "none";
  /** the sky's horizon colour, for the fake reflection (place3's light, or the kit's sky) */
  skyLow?: string;
  /** shot.water.floats */
  floats?: unknown;
};

/** turns on the clipping the waterline cut needs (once per renderer; harmless if already on) */
export function enableWaterClipping(gl: THREE.WebGLRenderer | null | undefined) { if (gl) gl.localClippingEnabled = true; }

/** world z of a floor row, reaching out to the world's edges for regions that run off the stage */
const zOf = (y: number) => (y <= FLOOR + 1 ? -90 : y >= H + 30 ? 70 : rowZ(y));
const xOf = (x: number) => (x <= 1 ? -130 : x >= W - 1 ? 130 : wx(x));
/** px of water depth at a row (they include the row's perspective scale) as world units */
const depthW = (px: number, y: number) => (fin(px) / rowScale(y)) * PX;

/** a float's look by its kind: a few shapes cover what reels float (MASTER A6: slipper, pot, paper boat, leaf...) */
function floatShape(kind: string, size: number): THREE.Object3D | null {
  const k = String(kind ?? "").toLowerCase(), m = new Mold(), s = clamp(size / 110, 0.3, 3);
  if (/boat|nouka|paper/.test(k)) { m.gable(0.9, 0.5, 0.35, "#f4f2ea", 0, 0, 0, { rz: Math.PI }); m.gable(0.5, 0.12, 0.35, "#f4f2ea", 0, 0, 0); }
  else if (/pot|kolshi|pitcher|jar/.test(k)) { m.ball(0.3, "#b86a3a", 0, 0, 0, { fine: true }); m.cyl(0.12, 0.16, 0.2, "#a85a2a", 0, 0.25, 0, { seg: 8 }); }
  else if (/slipper|sandal|shoe|chappal/.test(k)) { m.box(0.32, 0.06, 0.12, "#3a6ad2", 0, 0, 0); m.box(0.12, 0.05, 0.13, "#2a2a30", 0.05, 0.05, 0); }
  else if (/log|wood|plank|branch|banana/.test(k)) m.cyl(0.12, 0.12, 1.2, "#8a6a40", -0.6, 0, 0, { rz: -Math.PI / 2, seg: 6 });
  else if (/leaf|hyacinth|lotus|flower/.test(k)) { m.cyl(0.3, 0.3, 0.03, "#4f9a3a", 0, 0, 0, { seg: 8 }); if (/flower|lotus/.test(k)) m.cone(0.1, 0.18, "#f0a0c0", 0, 0.03, 0); }
  else if (/ball/.test(k)) m.ball(0.22, "#e8452c", 0, 0.05, 0, { fine: true });
  else if (/bottle/.test(k)) m.cyl(0.07, 0.07, 0.38, "#7ab8a0", -0.19, 0.05, 0, { rz: -Math.PI / 2, seg: 6 });
  else if (/duck|hash/.test(k)) { m.ball(0.2, "#f4f2ea", 0, 0.08, 0, { sx: 1.4 }); m.ball(0.1, "#f4f2ea", 0.22, 0.28, 0); m.cone(0.04, 0.1, "#f2a03a", 0.32, 0.27, 0, { rz: -Math.PI / 2 }); }
  else m.box(0.5, 0.4, 0.5, "#a8844e", 0, -0.12, 0);
  const o = m.build(solidMat(), undefined, true);
  if (o) o.scale.setScalar(M * s * 0.7);
  return o;
}

/**
 * The 3D water of a shot. `water` is shot.water (or a list of regions), read exactly as the 2D stage reads it.
 * Null when there is no water. Mount `root` outside the set transform (the river does not rock with the boat).
 */
export function water3(water: unknown, opts: Water3Opts = {}): Water3 | null {
  let regions: WaterRegion[] = [];
  try { regions = waterRegions(water, { level: opts.level, hint: opts.hint, seed: opts.seed, levels: opts.levels }); } catch { regions = []; }
  if (!regions.length) return null;
  try { return buildWater(regions, water, opts); } catch { return null; }
}

function buildWater(regions: WaterRegion[], water: unknown, opts: Water3Opts): Water3 {
  const root = new THREE.Group(); root.name = "water3";
  const seed = fin(opts.seed, 1);
  type Body = { r: WaterRegion; mesh: THREE.Mesh; base: Float32Array; xs: Float32Array; rows: Float32Array; surf: () => number; bed: THREE.Mesh | null };
  const bodies: Body[] = [];
  let mirror: Reflector | null = null;
  for (const r of regions) {
    const x0 = xOf(r.x0), x1 = xOf(r.x1), z0 = zOf(r.y0), z1 = zOf(r.y1);
    const pool = r.place === "pool";
    // a vessel's or a pool's water is an ellipse; open water a rectangle, cut fine enough for its waves
    const geo = pool ? new THREE.CircleGeometry(0.5, 40, 0, Math.PI * 2) : new THREE.PlaneGeometry(1, 1, Math.min(96, Math.max(8, Math.round((x1 - x0) / 2))), Math.min(48, Math.max(4, Math.round((z1 - z0) / 2))));
    geo.rotateX(-Math.PI / 2);
    geo.scale(x1 - x0, 1, z1 - z0);
    geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    // fake reflection: the surface darkens from the horizon colour (far) to the deep colour (near), per vertex
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3), cA = new THREE.Color(opts.skyLow ?? r.palette.top).lerp(new THREE.Color(r.palette.top), 0.45), cB = new THREE.Color(r.palette.deep).lerp(new THREE.Color(r.palette.top), 0.35);
    const xs = new Float32Array(pos.count), rows = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i), t = clamp((z - (-90)) / 160);
      const c = cA.clone().lerp(cB, opts.reflect === "fake" || opts.reflect === undefined ? Math.pow(t, 0.6) : 0.5);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      xs[i] = sx(pos.getX(i)); rows[i] = zRow(z);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: Math.min(0.92, r.palette.opacity + 0.06), roughness: 0.16, metalness: 0.12, depthWrite: true, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true; mesh.renderOrder = 2; mesh.name = `water3.${r.id}`;
    const base = new Float32Array(pos.array as Float32Array);
    // the surface height above the ground (world units): a flood's depth; open water lies at the bank's level;
    // a vessel's water sits in its rim
    const surf = () => (raised(r) ? r.level * SET_PX * PX : r.container ? Math.max(0.05, (r.level * (r.y1 - r.y0) * 1.6 - containerDrop(r)) * PX * 0.9) : 0.03);
    // open water's bed: a darker floor under the transparent surface, so a sinking body goes into depth, not grass
    let bed: THREE.Mesh | null = null;
    if (!raised(r) && !r.container) {
      const bg = pool ? new THREE.CircleGeometry(0.5, 32) : new THREE.PlaneGeometry(1, 1);
      bg.rotateX(-Math.PI / 2); bg.scale(x1 - x0, 1, z1 - z0); bg.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
      bed = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: r.palette.deep, roughness: 1 }));
      bed.position.y = -Math.max(1.5, r.level * SET_PX * PX * 0.9); bed.name = `water3.bed.${r.id}`;
      root.add(bed);
    }
    if (r.container) {
      // a bath or a bucket: a rim round its water
      const rim = new Mold(), w = x1 - x0, d = z1 - z0, hgt = (r.y1 - r.y0) * 1.6 * PX;
      rim.cyl(0.5, 0.48, 1, "#c8ccd0", 0, 0, 0, { seg: 20, sx: w * 1.04, sz: d * 1.04, sy: hgt });
      const o = rim.build(solidMat()); if (o) { o.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); o.scale.y = 1; root.add(o); }
      mesh.position.y = 0;
    }
    root.add(mesh);
    bodies.push({ r, mesh, base, xs, rows, surf, bed });
    // one planar mirror at most (T8), on the open region, under a thin surface
    if (opts.reflect === "planar" && !mirror && !r.container) {
      try {
        const rg = pool ? new THREE.CircleGeometry(0.5, 32) : new THREE.PlaneGeometry(1, 1);
        rg.scale(x1 - x0, z1 - z0, 1);
        mirror = new Reflector(rg, { textureWidth: 384, textureHeight: 384, color: new THREE.Color(r.palette.tint).lerp(new THREE.Color("#808080"), 0.4), clipBias: 0.003 });
        mirror.rotation.x = -Math.PI / 2; mirror.position.set((x0 + x1) / 2, surf() - 0.01, (z0 + z1) / 2);
        mirror.renderOrder = 1; root.add(mirror);
        mat.opacity = 0.55;
      } catch { mirror = null; }
    }
  }

  // ── floating things, on the first open region (2D: the floaters belong to the open water) ──
  const open = regions.find((r) => !r.container) ?? regions[0];
  const floatsRaw = Array.isArray(opts.floats) ? opts.floats : water && typeof water === "object" && Array.isArray((water as { floats?: unknown }).floats) ? (water as { floats: unknown[] }).floats : [];
  const floats: { it: FloatInput & { kind?: string }; o: THREE.Object3D; i: number }[] = [];
  floatsRaw.slice(0, 12).forEach((it, i) => {
    if (!it || typeof it !== "object") return;
    const f = it as FloatInput & { kind?: string };
    const o = floatShape(String(f.kind ?? "crate"), fin(f.size, 110));
    if (o) { root.add(o); floats.push({ it: f, o, i }); }
  });

  // ── rain on the water: rings that open and fade (one instanced mesh, ≤ 26 rings) ──
  const ringGeo = new THREE.RingGeometry(0.8, 1, 20); ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: open.palette.foam, transparent: true, opacity: 0.55, depthWrite: false });
  const rings = new THREE.InstancedMesh(ringGeo, ringMat, 26);
  rings.count = 0; rings.frustumCulled = false; rings.renderOrder = 3; root.add(rings);
  noInk(rings);

  // ── the underwater card: a tinted quad held just in front of the camera, cut at the waterline ──
  const uwGeo = new THREE.BufferGeometry();
  uwGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(27), 3));
  const uw = new THREE.Mesh(uwGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(open.palette.tint).lerp(new THREE.Color(open.palette.deep), 0.4), transparent: true, opacity: 0.42, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  uw.renderOrder = 999; uw.frustumCulled = false; uw.visible = false; uw.name = "water3.under";
  root.add(uw); noInk(uw);

  const V = new THREE.Vector3(), Dv = new THREE.Vector3();
  /** the surface height (world y) of a region at world x and frame f, waves included */
  const surfaceY = (b: Body, x: number, row: number, f: number) => b.surf() + (-waveAt(b.r, sx(x), f, rowScale(row) * 0.5) / rowScale(row)) * PX;

  const cutAt: Water3["cutAt"] = (x, z, frame, heightWorld) => {
    try {
      // beyond the stage's own rows (the camera's side, the far side) a region is read at its nearest row
      const px = sx(x), row = Math.max(FLOOR + 1, Math.min(H - 1, zRow(z)));
      for (const b of bodies) {
        if (!inRegion(b.r, px, row)) continue;
        const d = depthPxAt(b.r, px, row);
        if (d < 2) continue;
        const dw = depthW(d, row), y = surfaceY(b, x, row, frame);
        // a flood and a vessel lift the surface round a body; open water lets the body sink into its bed
        return { y, sink: raised(b.r) || b.r.container ? 0 : dw, depth: dw / fin(heightWorld, BODY_WORLD), region: b.r };
      }
    } catch { /* dry */ }
    return null;
  };

  const clipped = new WeakMap<THREE.Material, THREE.Plane>();
  const clip: Water3["clip"] = (obj, y) => {
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      const mats = (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) as THREE.Material[];
      for (const mt of mats) {
        if (y === null || !Number.isFinite(y)) { if (clipped.has(mt)) { mt.clippingPlanes = null; clipped.delete(mt); mt.needsUpdate = true; } continue; }
        let pl = clipped.get(mt);
        if (!pl) { pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); clipped.set(mt, pl); mt.clippingPlanes = [pl]; mt.needsUpdate = true; }
        pl.constant = -(y as number);
      }
    });
  };

  const underwater: Water3["underwater"] = (camera, frame) => {
    try {
      const p = camera.getWorldPosition(V);
      const c = cutAt(p.x, p.z, frame);
      const b = bodies.find((q) => q.r === c?.region);
      if (!c || !b) return null;
      const y = c.y;
      const dir = camera.getWorldDirection(Dv);
      // the camera's own height relative to the surface; a split shot has the surface across the picture
      const under = p.y < y;
      const split = Math.abs(p.y - y) < 1.2 && Math.abs(dir.y) < 0.6;
      return { under, split, y, tint: b.r.palette.tint };
    } catch { return null; }
  };

  const update = (frame: number, f: Frame3 = {}) => {
    const fr = fin(frame, 0), shotT = clamp(fin(f.shotT, 0));
    // waves: each vertex follows the region's own closed-form wave at its stage x and row
    for (const b of bodies) {
      const pos = b.mesh.geometry.getAttribute("position") as THREE.BufferAttribute, arr = pos.array as Float32Array, s0 = b.surf();
      for (let i = 0; i < pos.count; i++) { const row = Math.min(H - 1, Math.max(FLOOR + 1, b.rows[i])), k = rowScale(row); arr[i * 3 + 1] = b.base[i * 3 + 1] + s0 + (-waveAt(b.r, b.xs[i], fr, k * 0.5) / k) * PX; }
      pos.needsUpdate = true;
      b.mesh.geometry.computeVertexNormals();
      if (b.bed) b.bed.visible = true;
    }
    if (mirror) { const b = bodies.find((q) => !q.r.container); if (b) mirror.position.y = b.surf() - 0.02; }
    // floats ride the surface of the open region on the 2D closed form (bob, drift with the flow, sink)
    const ob = bodies.find((q) => q.r === open);
    for (const { it, o, i } of floats) {
      const n = floatAt(open, it, i, fr, shotT, seed);
      const row = it.y !== undefined ? (fin(it.y, 0.5) <= 1 ? FLOOR + fin(it.y, 0.5) * (H - FLOOR) : fin(it.y, FLOOR + 300)) : open.place === "all" ? FLOOR + 200 + ((i * 131) % 380) : clamp((open.y0 + open.y1) / 2 + ((i * 97) % 120) - 60, open.y0 + 20, Math.min(open.y1, H) - 20);
      const k = rowScale(row);
      const surfRow = raised(open) ? row - (depthPxAt(open, n.x, row) || open.level * SET_PX * k) : row + containerDrop(open);
      const x = wx(n.x), z = rowZ(Math.min(row, H + 30));
      o.visible = n.visible;
      o.position.set(x, (ob ? ob.surf() : 0.03) + ((surfRow - n.y) / k) * PX, z);
      o.rotation.set(0, (i * 1.7) % 6.28, (-n.rot * Math.PI) / 180);
    }
    // rain rings, in the region's own seeded places
    const rk = clamp(fin(opts.rain, 0));
    if (rk > 0.01 && ob) {
      const list = rainRings(open, fr, rk, seed);
      const m4 = new THREE.Matrix4();
      rings.count = Math.min(26, list.length);
      for (let i = 0; i < rings.count; i++) {
        const c = list[i], k = rowScale(c.y), r = (c.rx / k) * PX;
        m4.makeScale(r, 1, r * 0.95).setPosition(wx(c.x), ob.surf() + 0.04, rowZ(c.y));
        rings.setMatrixAt(i, m4);
      }
      rings.instanceMatrix.needsUpdate = true;
      ringMat.opacity = 0.35 + 0.3 * rk;
    } else rings.count = 0;
    // under the surface: a tinted card in front of the camera, only below the waterline
    const cam = f.camera;
    uw.visible = false;
    if (cam) {
      const u = underwater(cam, fr);
      if (u && (u.under || u.split)) {
        const pc = (cam as THREE.PerspectiveCamera);
        const d = Math.max(0.05, (pc.near ?? 0.3) * 1.5), hh = Math.tan(THREE.MathUtils.degToRad((pc.fov ?? 30) / 2)) * d * 1.2, ww = hh * (pc.aspect ?? W / H) * 1.2;
        const corners = [[-ww, -hh], [ww, -hh], [ww, hh], [-ww, hh]].map(([a, b]) => new THREE.Vector3(a, b, -d).applyMatrix4(cam.matrixWorld));
        // keep the part of the quad below the surface (a polygon clipped against the plane y = u.y)
        const below: THREE.Vector3[] = [];
        for (let i = 0; i < 4; i++) {
          const a = corners[i], b = corners[(i + 1) % 4], ia = a.y < u.y, ib = b.y < u.y;
          if (ia) below.push(a);
          if (ia !== ib) below.push(a.clone().lerp(b, (u.y - a.y) / (b.y - a.y)));
        }
        if (below.length >= 3) {
          const arr = uwGeo.getAttribute("position") as THREE.BufferAttribute, out = new Float32Array(27);
          // a fan of triangles from the first corner (a quad cut by a line has at most five corners: three triangles)
          let n = 0;
          for (let i = 1; i + 1 < below.length && n < 3; i++, n++) { for (const [j, p] of [below[0], below[i], below[i + 1]].entries()) { out[n * 9 + j * 3] = p.x; out[n * 9 + j * 3 + 1] = p.y; out[n * 9 + j * 3 + 2] = p.z; } }
          (arr.array as Float32Array).set(out); arr.needsUpdate = true; uwGeo.setDrawRange(0, n * 3); uwGeo.computeBoundingSphere();
          (uw.material as THREE.MeshBasicMaterial).opacity = u.under ? 0.55 : 0.5;
          uw.visible = true;
        }
      }
    }
  };
  update(0);
  let tris = 0, calls = 0;
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { calls++; const g = m.geometry; tris += g.index ? g.index.count / 3 : (g.getAttribute("position")?.count ?? 0) / 3; } });
  return {
    root, regions, cutAt, clip, underwater, cost: { tris: Math.round(tris), calls: calls + (mirror ? 1 : 0) },
    update: (frame, f) => { try { update(frame, f); } catch { /* a bad frame never stops the render */ } },
    dispose: () => { mirror?.dispose(); disposeTree(root); },
  };
}

/** A body's world height for the cut: a person is ~6.5 units tall (a designed thing passes its own) */
export const BODY_WORLD = 6.5;
