import * as THREE from "three";
import { mix, shade } from "../../place/light";
import { Bench } from "../cast3";
import type { Look3 } from "../look3";
import { ROOM, setting3, type Opts, type Setting } from "../setting3";
import type { PlacePlan } from "../../place/types";
import { WALL } from "../space3";
import { grounded, laid, type Paving } from "../surface3";

/**
 * A ROOM ON A TABLE. The common room (setting3.ts) is cut off in front of the people, as a set is: the floor is a slab of clay with
 * a rolled edge, its layers seen from the side, and it lies on the maker's wooden bench. The walls end where the slab ends. Its
 * floor is quieter than its people: joints pressed in with a ruler, hardly another colour. In a home a woven rug lies in the middle.
 */
/** where the slab ends towards the lens: just before the nearest row somebody can stand on */
export const EDGE = -19;
const SIDE = ROOM.x + 0.5, BENCH = -0.95;
const KINDS: [RegExp, Exclude<Paving, "plain">][] = [[/wood|plank|deck|parquet/, "planks"], [/brick|cobble|paver/, "bricks"], [/mosaic|tile|marble|concrete|lino|cement/, "tiles"]];
const HOME = /home|house|living|bed|flat|sitting|family|village_room|hut|study|parlou?r|room$/;
/** everything of a wall that reaches past the slab ends with it */
function cutOff(o: THREE.Object3D) {
  o.updateMatrixWorld(true); const v = new THREE.Vector3(), back = new THREE.Matrix4();
  o.traverse((m) => { const g = (m as THREE.Mesh).geometry as THREE.BufferGeometry | undefined; if (!g) return; const p = g.getAttribute("position"); back.copy(m.matrixWorld).invert(); let past = 0;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (v.z <= EDGE) continue; past++; v.z = EDGE; v.applyMatrix4(back); p.setXYZ(i, v.x, v.y, v.z); }
    if (past === p.count) m.visible = false; else if (past) p.needsUpdate = true; });
}
function roll(look: Look3, len: number, r: number, y: number, col: string, seed: number, along: "x" | "z", at: [number, number]): THREE.Mesh {
  const g = new THREE.CylinderGeometry(r, r, len, look.round.small <= 5 ? 6 : 9, Math.max(2, Math.round(len / (look.round.small <= 5 ? 2.2 : 0.7))), false).rotateZ(Math.PI / 2); if (along === "z") g.rotateY(Math.PI / 2); g.translate(at[0], y, at[1]);
  const m = grounded(look, g, col, look.material("matte"), seed); m.castShadow = true; return m;
}
function rug(look: Look3, seed: number): THREE.Group {
  const lite = look.round.small <= 5;
  const g = new THREE.Group(), pal = [["#b8473a", "#f0d9a8", "#2f6f73"], ["#2f6f86", "#f2dfb8", "#c9603a"], ["#c98a2e", "#f4e6c6", "#8a3b46"], ["#6a7f3f", "#f0e2bc", "#b5562f"]][seed % 4], n = [[5.6, 1], [5.05, 0], [4.7, 2], [3.7, 0], [3.5, 1], [2.1, 2], [1.7, 1]];
  (lite ? [n[0], n[1], n[2], n[4], n[5]] : n).forEach(([r, c], i) => { const q = new THREE.CircleGeometry(r, lite ? 22 : 40).rotateX(-Math.PI / 2).scale(1, 1, 0.62).translate(0.3, 0.05 + i * 0.012, -30.6); g.add(grounded(look, q, pal[c], look.material("ground"), seed + i)); });
  // its rim is one long roll laid round it
  const rim = new THREE.TorusGeometry(5.6, 0.11, lite ? 4 : 5, lite ? 22 : 44).rotateX(Math.PI / 2).scale(1, 0.7, 0.62).translate(0.3, 0.04, -30.6); g.add(grounded(look, rim, shade(pal[1], -0.1), look.material("matte"), seed)); return g;
}
/** what a kit of a place puts down only to fill it. In clay a set is a few large shapes: anything else stands there because the story said so, and then it is a thing of the story */
const FILLER = /sign|lamp|pole|wire|hedge|bin\b|fence|scarecrow|hay|crate|parasol|bird|egret|kite|bench|bamboo|bush|tufts|reeds|rock|flag|banner|poster|cycle|rickshaw|van|cart|cow|goat|hen|duck|bunting|lantern|string|pump|well\b|drum|sack|bucket|barrel|swing|slide|stall|umbrella/;
const WOODS = /forest|jungle|wood|orchard|park|garden|grove|mangrove/;
const quiet = (p: PlacePlan): PlacePlan => {
  let trees = 0; const many = WOODS.test(p.recipe); return { ...p, layers: p.layers.map((l) => (l.name === "sky" || l.name === "ground" ? l : { ...l, items: l.items.filter((u) => { if (FILLER.test(u.part)) return false; if (/tree|palm|banyan|shimul|banana/.test(u.part) && !/treeline/.test(u.part)) return many || trees++ < 1; return l.name !== "near"; }) })) };
};
/** the land goes up behind the people in a few great soft hills, one before the other, paler the farther they lie */
function hills(s: Setting, o: Opts, seed: number) {
  if (!s.far || !o.plan) return; const { look, plan } = o, rnd = (k: number) => ((Math.sin(seed * 7.3 + k * 91.7) * 43758.5) % 1 + 1) % 1, dry = /road|desert|sand|dune|beach/.test(plan.recipe), near = mix(dry ? "#b9a860" : plan.pal.leaf, "#8f9a4a", 0.45);
  for (let i = 0; i < 11; i++) { const back = i % 2, t = (i / 11) * Math.PI * 2 + rnd(i) * 0.25, l = back ? 62 : 47, r = (back ? 26 : 17) * (0.8 + rnd(i + 20) * 0.5), g = new THREE.SphereGeometry(1, look.lite ? 14 : 48, look.lite ? 5 : 20, 0, Math.PI * 2, 0, Math.PI / 2).scale(r, r * (back ? 0.42 : 0.3), r * 0.7).rotateY(-t).translate(Math.sin(t) * l, -0.5, -30 - Math.cos(t) * l); s.far.add(grounded(look, g, mix(shade(near, (rnd(i + 40) - 0.5) * 0.12), s.hour.hor, back ? 0.34 : 0.1), look.material("ground"), seed + i)); }
}
/** a road is pressed earth between two green sides, and goes on to the hills */
function verges(s: Setting, o: Opts, seed: number) {
  if (!s.far || !o.plan) return; const { look, plan } = o, col = mix(plan.pal.leaf, "#8c8f34", 0.6), HALF = 6.4;
  for (const side of [-1, 1]) { const w = 60, g = new THREE.PlaneGeometry(w, 130, look.lite ? 8 : 48, look.lite ? 22 : 100).rotateX(-Math.PI / 2), p = g.getAttribute("position"); for (let i = 0; i < p.count; i++) { const u = (side * p.getX(i) + w / 2) / w, z = p.getZ(i); p.setX(i, side * (HALF + u * u * w + (1 - u) * (Math.sin(z * 0.31 + seed + side) * 0.5 + Math.sin(z * 0.13 + side * 2) * 0.7))); p.setY(i, Math.min(0.34, u * 9) + Math.sin(u * 40 + z * 0.4) * 0.03 * Math.min(1, u * 6)); } if (side < 0) { const q = g.index!; for (let i = 0; i < q.count; i += 3) { const a = q.getX(i); q.setX(i, q.getX(i + 1)); q.setX(i + 1, a); } } g.translate(0, 0, -30); g.computeVertexNormals(); s.far.add(grounded(look, g, mix(col, s.hour.hor, 0.06), look.material("ground"), seed + side)); }
}
const OPEN = /road|meadow|field|village|green|river|hill|farm|path|yard|desert|beach|lake|garden|park|forest|bank/;
export function clayRoom(o0: Opts): Setting | null {
  const o = o0.plan?.outdoor && !o0.ride ? { ...o0, plan: quiet(o0.plan) } : o0;
  const s = setting3(o); if (o.plan?.outdoor && !s.hour.indoor && !o.ride && !o.deep && !o.bare && OPEN.test(o.plan.recipe) && !/city|town|street|market/.test(o.plan.recipe)) { hills(s, o, o.plan.seed % 9973); if (/road|path/.test(o.plan.recipe)) verges(s, o, o.plan.seed % 9973); }
  if (!s.hour.indoor || o.reach || o.bare || o.ride || o.deep) return s;
  const { look, plan, set } = o, seed = plan ? plan.seed % 9973 : 7, fUse = plan?.layers.find((l) => l.name === "ground")?.items[0]?.part ?? "", kind = KINDS.find(([re]) => re.test(fUse))?.[1] ?? "tiles";
  const old = s.near.children[0] as THREE.Mesh; if (!old?.isMesh) return s; s.near.remove(old); old.geometry.dispose();
  const c0 = plan ? mix(plan.pal.floor, set.floor, 0.5) : set.floor, col = mix(c0, "#a8744c", 0.3), slab = new THREE.Group(), long = EDGE + WALL + 1.2, z0 = -WALL - 1.2;
  const top = laid(look, kind, col, seed, -SIDE, SIDE, z0, EDGE, look.round.small <= 5 ? 2.6 : 1.4); top.name = "slab"; slab.add(top);
  // the slab from the side: the floor's own roll, a pale layer, a dark foot
  const under = shade(col, -0.34), pale = mix(col, "#f2dfc0", 0.55), R: [number, number, string][] = [[0.24, -0.225, shade(col, -0.06)], [0.23, -0.52, pale], [0.27, -0.76, under]];
  R.forEach(([r, y, c], i) => { slab.add(roll(look, SIDE * 2 + r * 2, r, y, c, seed + i, "x", [0, EDGE])); for (const q of [-1, 1]) slab.add(roll(look, long, r, y, c, seed + 9 + i, "z", [q * SIDE, (z0 + EDGE) / 2])); });
  // the maker's bench, pale worn wood
  const bench = laid(look, "planks", mix("#c98a5a", shade(col, 0.1), 0.25), 5, -80, 80, -110, 40, 12); bench.position.y = BENCH; slab.add(bench);
  if (HOME.test(plan?.recipe ?? "room")) slab.add(rug(look, seed));
  // two crumbs and a ball of the clay it was made of, left at the foot of the slab
  const b = new Bench(look), rnd = (k: number) => ((Math.sin(seed * 12.9 + k * 78.2) * 43758.5) % 1 + 1) % 1; for (let i = 0; i < 6; i++) { const r = 0.12 + rnd(i) * 0.3; b.on().ball(r, [pale, "#c8453a", "#2f7f8a", "#e2a63a"][i % 4], -9 + rnd(i + 9) * 18, BENCH + r * 0.8, EDGE + 0.9 + rnd(i + 20) * 2.2); }
  // and his tools, laid down where he left them: a roller, a wooden knife, a loop of wire on its handle
  { const m = b.on(), y = BENCH, z = EDGE + 1.5, s = seed % 2 ? 1 : -1; m.stick([s * 2.2, y + 0.3, z + 1.1], [s * 5.6, y + 0.3, z + 0.5], 0.3, "#e0b070"); for (const q of [[1.6, 1.2], [5.6, 0.5]] as const) m.stick([s * q[0], y + 0.3, z + q[1]], [s * (q[0] + 0.55), y + 0.3, z + q[1] - 0.1], 0.13, "#8a4a2c"); m.stick([-s * 3, y + 0.12, z + 0.7], [-s * 5.4, y + 0.12, z + 1.5], 0.12, "#d8a868"); m.box(0.5, 0.07, 1.1, "#f0d8a8", -s * 2.7, y + 0.08, z + 0.55, { ry: 1.25 }); }
  slab.add(b.build({ seed, kind: "small" }));
  // who looks from behind the people looks out of the set: there, far off in the dusk, is the wall of the workshop with one shelf (one-sided: a lens beyond it looks through)
  const shop = mix(set.wall, "#a8704c", 0.6), wall = new THREE.PlaneGeometry(170, 60, 6, 3).rotateY(Math.PI).translate(0, 29, 39), board = new THREE.PlaneGeometry(90, 1.2, 4, 1).rotateY(Math.PI).translate(6, 9, 38.6);
  slab.add(grounded(look, wall, shop, look.material("ground"), seed), grounded(look, board, mix(shop, "#8a5a3a", 0.5), look.material("ground"), seed + 3));
  s.near.add(slab);
  // walls to the left and right and the ceiling end with the slab; the one behind the lens is not built: there sits the maker, in the dark
  for (const q of s.sides ?? []) { if (q.n[2] < 0) { s.near.remove(q.o); q.o.traverse((m) => (m as THREE.Mesh).geometry?.dispose()); continue; } if (q.n[2] > 0) continue; cutOff(q.o);
    // the ceiling is above the lamp's shade: the dusk of the workshop begins there, a little lighter over the lamp
    if (q.n[1] < 0) { const m = q.o as THREE.Mesh, c = m.geometry?.getAttribute("color"), p = m.geometry?.getAttribute("position"); if (c && p) { const w = new THREE.Color(mix(set.wall, "#7a5a48", 0.35)), k = new THREE.Color(); for (let i = 0; i < c.count; i++) { const f = Math.min(1, Math.hypot(p.getX(i), p.getZ(i) + m.position.z + 31) / 12); k.copy(w).multiplyScalar((0.62 - 0.4 * f) * (1 - 0.55 * s.hour.dark)); c.setXYZ(i, k.r, k.g, k.b); } } } }
  s.sides = s.sides?.filter((q) => q.n[2] >= 0);
  // round the set it is the dusk of a workshop, warm and never black
  const sky = s.sky?.geometry.getAttribute("color"); if (sky) { const p = s.sky!.geometry.getAttribute("position"), hi = new THREE.Color(mix(shade(set.wall, -0.45), "#4a3040", 0.5)), lo = new THREE.Color(mix(shade(set.wall, -0.6), "#2c1c28", 0.6)), k = new THREE.Color(); hi.lerp(lo, s.hour.dark * 0.6); for (let i = 0; i < sky.count; i++) { k.copy(lo).lerp(hi, Math.max(0, Math.min(1, p.getY(i) / 180 + 0.15))); sky.setXYZ(i, k.r, k.g, k.b); } }
  return s;
}
