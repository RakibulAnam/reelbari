import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { FONT_STACK } from "../fonts";
import { frameOf, partAt, partOver, seatCm, type BuildFrame } from "../stage/catalog";
import type { Build, Solid } from "../stage/design";
import { lum, parse } from "../stage/restyle";
import { labelPlane, surface, type Kit } from "./kit";

/**
 * A piece designed for the script (stage/design.ts), built as a real model: every solid is a mesh of its own
 * size, in the kit's materials, casting and taking shadow. One world unit is 100 stage pixels, so a centimetre
 * is the same size here as on the flat stage (frameOf().k / 100).
 */
const ROAD = 3.2;
/** Toon World's people are built a little bigger than the flat stage draws them at the back of a set (and do
 *  not shrink with distance), so its pieces are too: a 2 m doorway has to clear a standing head here as well. */
export const BIG = 1.09;
export type Place3 = {
  f: BuildFrame;
  /** world units per cm, and how much its depth was squeezed to stay behind the people */
  u: number; zs: number;
  /** its depth in the world, where its back is, and how far it is lifted (wall pieces) */
  dz: number; z0: number; lift: number;
};
const places = new WeakMap<object, Place3>();
/** Where a designed piece stands in the world. */
export function place3(b: Build): Place3 {
  const hit = places.get(b);
  if (hit) return hit;
  const f = frameOf(b), u = (f.k / 100) * BIG;
  // what only dresses the place (a canopy, a stall, a goal, a shelf) stays behind the back row of people, so it never
  // comes forward over their heads; what people use keeps its real depth
  const deep = b.use === "vehicle" ? 3.4 : b.use === "decor" || b.use === "light" || b.use === "screen" ? 1.6 : 3.3;
  const zs = Math.min(1, deep / (f.d * u));
  const dz = f.d * u * zs;
  let z0 = 0.12, lift = 0;
  if (f.wall) { z0 = 0.02; lift = (-f.base / 100) * BIG; }
  else if (b.use === "doorway") z0 = -Math.min(0.25, dz / 2);
  // a vehicle stands out on the road, in front of whatever lines the back
  else if (b.use === "vehicle") z0 = 1.5 - dz / 2 + ROAD;
  // a counter leaves room behind it for whoever serves
  else if (b.use === "counter") z0 = Math.max(0.12, 1.05 - counterBack(b, f) * u * zs);
  const p = { f, u, zs, dz, z0, lift };
  places.set(b, p);
  return p;
}
/** the back face (cm) of the part of a counter people are served over */
const counterBack = (b: Build, f: BuildFrame) => Math.min(f.d, ...b.parts.filter((s) => partOver(b, s, f)).map((s) => partAt(s, f)[2] - s.size[2] / 2));
/** Where somebody using the piece is (in the piece's own space: add the piece's world x). */
export function builtSpot(b: Build, name: string, kind: "stand" | "sit" | "lie"): { y: number; z: number } | null {
  const { f, u, zs, dz, z0 } = place3(b);
  const seat = seatCm(b, f) * u;
  if (kind === "lie") return { y: seat, z: z0 + dz / 2 };
  if (kind === "sit") return { y: seat, z: z0 + dz * (b.use === "seat" ? 0.62 : 0.5) };
  if (name.endsWith(".behind")) return { y: 0, z: Math.max(0.45, z0 + counterBack(b, f) * u * zs - 0.6) };
  return null;
}

const bricks = (): THREE.Texture => {
  const key = "__bricks";
  const cache = bricks as unknown as Record<string, THREE.Texture>;
  if (cache[key]) return cache[key];
  const c = document.createElement("canvas"); c.width = 256; c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "rgba(60,30,20,.34)";
  for (let r = 0; r < 8; r++) { g.fillRect(0, r * 32, 256, 4); for (let x = r % 2 ? 32 : 0; x < 256; x += 64) g.fillRect(x, r * 32, 4, 32); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.anisotropy = 8;
  cache[key] = t;
  return t;
};
function material(k: Kit, s: Solid, night: boolean): THREE.Material {
  if (s.glow) return k.mat(s.color, { glow: s.color });
  const color = k.color(s.color);
  switch (s.finish) {
    case "wood": return new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.02, map: surface("wood") });
    case "cloth": return new THREE.MeshStandardMaterial({ color, roughness: 0.97, map: surface("cloth") });
    case "leaf": return new THREE.MeshStandardMaterial({ color, roughness: 1, map: surface("cloth") });
    case "metal": return new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.55 });
    case "brick": return new THREE.MeshStandardMaterial({ color, roughness: 0.95, map: bricks() });
    case "glass": return new THREE.MeshStandardMaterial({ color, roughness: 0.08, metalness: 0.1, transparent: true, opacity: night ? 0.7 : 0.5 });
    case "water": return new THREE.MeshStandardMaterial({ color, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.85 });
    default: return k.mat(s.color);
  }
}

function solid(k: Kit, s: Solid, w: number, h: number, d: number, night: boolean): THREE.Object3D {
  const mat = material(k, s, night);
  const round = Math.max(0, Math.min(1, s.round ?? 0));
  let m: THREE.Mesh;
  if (s.shape === "box" || s.shape === "panel") {
    const r = Math.max(Math.min(0.04, Math.min(w, h, d) * 0.12), round * Math.min(w, h, d) * 0.5);
    m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, round > 0.2 ? 5 : 2, Math.min(r, Math.min(w, h, d) * 0.499)), mat);
  } else if (s.shape === "cyl") {
    if (s.lie) { m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 32), mat); m.scale.set(h, w, d); m.rotation.z = Math.PI / 2; }
    else { m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 32), mat); m.scale.set(w, h, d); }
  } else if (s.shape === "ball") {
    // a flat ball facing us is a disc: a wheel, a clock face, a plate
    if (d < Math.min(w, h) * 0.4) { m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 40), mat); m.scale.set(w, d, h); m.rotation.x = Math.PI / 2; }
    else { m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 24), mat); m.scale.set(w, h, d); }
  } else {
    m = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1, 32), mat);
    if (s.lie) { m.scale.set(h, w, d); m.rotation.z = -Math.PI / 2; } else m.scale.set(w, h, d);
  }
  m.castShadow = s.finish !== "glass"; m.receiveShadow = true;
  const g = new THREE.Group();
  g.add(m);
  if (s.label) {
    const light = lum(parse(s.color) ?? [0, 0, 0]) > 0.55;
    const lw = w * 0.9, lh = Math.min(h * 0.8, lw * 0.5);
    const lbl = labelPlane(s.label, lw, Math.max(0.2, lh), k.color(s.color), light ? "#1d1b2e" : "#fff8e0", false, FONT_STACK);
    lbl.position.z = d / 2 + 0.015;
    g.add(lbl);
  }
  // leaning right is clockwise as we look at it
  if (s.tilt) g.rotation.z = (-s.tilt * Math.PI) / 180;
  return g;
}

/** The model. Its origin is the middle of its width, on the floor, at its back. */
export function builtGroup(k: Kit, b: Build, o: { night: boolean; dark: boolean; room: boolean }): THREE.Group {
  const { f, u, zs, z0, lift } = place3(b);
  const g = new THREE.Group();
  let lamps = 0;
  for (const s of b.parts) {
    const [x, y, z] = partAt(s, f);
    const w = Math.max(0.03, s.size[0] * u), h = Math.max(0.03, s.size[1] * u), d = Math.max(0.03, s.size[2] * u * zs);
    const m = solid(k, s, w, h, d, o.night);
    m.position.set(x * u, y * u + lift, z0 + z * u * zs);
    g.add(m);
    if (s.glow && o.night && lamps++ < 2) { const l = new THREE.PointLight(s.color, o.dark ? 45 : 10, 18, 1.5); l.position.set(x * u, y * u + lift, z0 + z * u * zs + d / 2 + 0.5); g.add(l); }
  }
  // what is seen through a doorway in a room: the next room, not the sky
  if (b.use === "doorway" && o.room) {
    const hall = new THREE.Mesh(new THREE.PlaneGeometry(f.w * u + 3, f.h * u + 1), new THREE.MeshBasicMaterial({ color: o.night ? "#ffe2a0" : "#cdb48c" }));
    hall.position.set(0, (f.h * u) / 2, -3.2);
    g.add(hall);
  }
  return g;
}

/** How high the middle of a designed piece is in the world (for the camera's insert), or nothing for a kit piece. */
export function builtMidY(b: Build | undefined): number | undefined {
  if (!b) return undefined;
  const { f, u, lift } = place3(b);
  return lift + (f.h * u) / 2;
}
