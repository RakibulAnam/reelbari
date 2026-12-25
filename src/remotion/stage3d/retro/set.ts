import * as THREE from "three";
import { mix, placeLight, shade, type PlaceLight } from "../../place/light";
import type { PartUse } from "../../place/types";
import { FLOOR, W } from "../../stage/catalog";
import { rand } from "../../stage/seed";
import { Bench } from "../cast3";
import { BUILT, THINGS, TREES, type BCtx, type Builder } from "../parts3";
import { HOLES } from "../pieces3";
import { SET } from "../set3";
import { ROOM, setting3, type Opts, type Setting } from "../setting3";
import { at, WALL } from "../space3";
import { grounded, laid } from "../surface3";
import { TOWN } from "../town3";

/**
 * PLACES BUILT LIKE A LEVEL. The common place (setting3.ts) is a wall and a floor, or a field with something far off. Here it
 * is one somebody laid out by hand: panelled walls that get darker towards their corners, beams, a rug with a border, the
 * light of the window lying on the floor; and outside a path that leads somewhere, ground on two heights with steps between
 * them, a landmark, lamps with a pool of light under each, and a foreground on every side. Nothing stands where people play:
 * a clear floor twelve wide and sixteen deep. Whatever comes between the lens and somebody is put away by the stage.
 */
type G = THREE.Group;
const PEOPLE = 8.6;
const ctx = (o: Opts, L: PlaceLight): BCtx => ({ plan: o.plan!, L, layer: "mid", night: L.lit, frame: 0 });
const make = (k: string): Builder | undefined => SET[k] ?? TOWN[k] ?? TREES[k] ?? BUILT[k] ?? THINGS[k];
const colours = (g: THREE.BufferGeometry | undefined) => g?.getAttribute("color") as THREE.BufferAttribute | undefined;
/** light laid into the corners of a form once and for all */
function bake(root: THREE.Object3D, f: (x: number, y: number, z: number, up: number) => number) {
  root.updateMatrixWorld(true); const v = new THREE.Vector3(), n = new THREE.Vector3(), N = new THREE.Matrix3();
  root.traverse((o) => { const m = o as THREE.Mesh, c = colours(m.geometry), p = m.geometry?.getAttribute("position"), q = m.geometry?.getAttribute("normal"); if (!m.isMesh || !c || !p || !q) return; N.getNormalMatrix(m.matrixWorld); for (let i = 0; i < c.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); n.fromBufferAttribute(q, i).applyMatrix3(N).normalize(); const k = f(v.x, v.y, v.z, n.y); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } });
}
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** a flat form on the floor from points [x, z]: a patch of light, a path, the shade under something */
function flat(o: Opts, pts: [number, number][], y: number, col: string, seed: number, see = 1): THREE.Mesh {
  const g = new THREE.BufferGeometry(), P: number[] = [], N: number[] = [], cx = pts.reduce((a, q) => a + q[0], 0) / pts.length, cz = pts.reduce((a, q) => a + q[1], 0) / pts.length;
  pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], s = (a[0] - cx) * (b[1] - cz) - (a[1] - cz) * (b[0] - cx); for (const q of s > 0 ? [[cx, cz], b, a] : [[cx, cz], a, b]) { P.push(q[0], y, q[1]); N.push(0, 1, 0); } });
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); const m = grounded(o.look, g, col, o.look.material("ground", see < 1 ? { see } : undefined), seed); m.castShadow = false; return m;
}
const round = (x: number, z: number, r: number, k = 1, n = 9): [number, number][] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * r, z + Math.sin(a) * r * k]; });

// ───────────── a room ─────────────
const HOME = /home|house|living|bed|flat_|sitting|village_kitchen|party|cafe/, PLAIN = /cell|garage|store|station|airport|gym|clinic|lab|shop_aisle|bank|metro|space|cave/;
function inside(o: Opts, s: Setting, game = false): Setting {
  const { look, plan, set } = o, id = plan?.recipe ?? "home_living", seed = plan ? plan.seed % 9973 : 7, R = (k: string) => rand(seed, `retro${k}`), dark = s.hour.dark, wallC = set.wall, home = HOME.test(id), bare = PLAIN.test(id), g = new THREE.Group();
  const px = (x: number) => ((x - W / 2) * WALL) / 3000, py = (y: number) => at(0, y, WALL)[1], wood = ["#6b4128", "#7a4a2c", "#5a3a34", "#6e4c26"][seed % 4], panel = bare ? mix(wallC, "#54606a", 0.55) : mix(wood, wallC, 0.18), H = bare ? 3.2 : 3.6;
  const holes = o.placed.filter((p) => HOLES[p.kind]).map((p) => { const [x, , w] = HOLES[p.kind], y = HOLES[p.kind][1] + HOLES[p.kind][3], x0 = p.x + (p.flip ? p.w - x - w : x); return { a: px(x0) - 0.25, b: px(x0 + w) + 0.25, low: py(FLOOR + y) }; }).filter((h) => h.low < H);
  // every wall: panels up to a rail, posts in the corners, and the dark that gathers there
  const clad = (w: number, z: number, gaps: { a: number; b: number }[]) => { const b = new Bench(look), m = b.on(); let x = -w / 2; for (const q of [...gaps].sort((c, d) => c.a - d.a).concat([{ a: w / 2, b: w / 2 }])) { if (q.a - x > 0.3) { m.box(q.a - x, H, 0.05, panel, (q.a + x) / 2, 0, z); m.box(q.a - x, 0.2, 0.2, shade(panel, 0.24), (q.a + x) / 2, H, z + 0.03); if (!bare) for (let i = 0, n = Math.max(1, Math.round((q.a - x) / 1.75)); i < n; i++) m.box(0.16, H - 0.5, 0.1, shade(panel, -0.24), x + ((i + 0.5) / n) * (q.a - x) + 0.6, 0.4, z + 0.02); } x = Math.max(x, q.b); } for (const e of [-1, 1]) m.box(0.5, ROOM.y, 0.36, shade(panel, -0.12), e * (w / 2 - 0.2), 0, z); return b.build({ seed, shadow: false }); };
  for (const q of s.sides ?? []) {
    if (q.n[1] < 0) { // the ceiling: boards between beams, never a pale nothing
      const m = q.o as THREE.Mesh, c = colours(m.geometry), p = m.geometry?.getAttribute("position"); if (c && p) { const k0 = new THREE.Color(mix(wallC, bare ? "#8a929a" : wood, bare ? 0.4 : 0.6)), k = new THREE.Color(); for (let i = 0; i < c.count; i++) { const f = Math.hypot(p.getX(i) / 13, (p.getZ(i) + m.position.z + 30) / 26); k.copy(k0).multiplyScalar(Math.max(0.16, 0.62 - 0.4 * f) * (1 - 0.62 * dark)); c.setXYZ(i, k.r, k.g, k.b); } }
      const b = new Bench(look); for (let i = 0; i < 6; i++) b.on().box(ROOM.x * 2, 0.62, 0.5, shade(wood, -0.3), 0, -0.62, -20 + i * 7.6); const beams = b.build({ seed, shadow: false }); m.add(beams); continue;
    }
    const back = q.n[2] > 0, w = q.n[0] ? WALL + ROOM.z + 0.2 : ROOM.x * 2 + 0.2, part = clad(w, back ? -WALL + 0.03 : 0.03, back ? holes : []); q.o.add(part);
    bake(q.o, (x, y, z) => { const e = q.n[0] ? Math.min(z + WALL, ROOM.z - z) : ROOM.x - Math.abs(x); return (0.6 + 0.4 * smooth(0, 3.4, e)) * (0.74 + 0.26 * smooth(-0.3, 4.4, y)) * (1 - 0.42 * smooth(7, ROOM.y, y)); });
  }
  // the floor: quieter than the people, darker along the walls
  const old = s.near.children[0] as THREE.Mesh, c = colours(old?.geometry), p = old?.geometry?.getAttribute("position"); if (old?.isMesh && c && p) { const t = new THREE.Color(look.tint(mix(shade(set.floor, -0.12), /gym|sport|hall/.test(id) ? "#a87c4a" : "#6e5140", 0.68), "set")), k = new THREE.Color(); for (let i = 0; i < c.count; i++) { const e = Math.min(ROOM.x - Math.abs(p.getX(i)), p.getZ(i) + WALL), v = 0.52 + 0.48 * smooth(-0.6, 4, e); k.setRGB(c.getX(i), c.getY(i), c.getZ(i)).lerp(t, 0.72).multiplyScalar(v); c.setXYZ(i, k.r, k.g, k.b); } }
  // a camera that hangs above the beams looks into the dark under the roof, not into a pale nothing
  { const m = new THREE.Mesh(new THREE.BoxGeometry(150, 90, 150), new THREE.MeshBasicMaterial({ color: "#211d27", side: THREE.BackSide, fog: false })); m.position.set(0, 20, -20); m.castShadow = m.receiveShadow = false; m.renderOrder = -5; s.near.add(m); }
  if (game) return s;
  if (home) { // a woven rug: a border, a field, a row of diamonds, fringes
    const pal = [["#8a3038", "#e2c48c", "#2c5560"], ["#27566a", "#e6cf9a", "#a8492e"], ["#7a5a2a", "#ecd8a6", "#7a2f40"], ["#4f6238", "#e6d6a4", "#9a4a2c"]][seed % 4], z0 = -34.2, z1 = -26.4, X = 6.4, add = (x0: number, x1: number, a: number, b: number, y: number, col: string) => { const m = grounded(look, new THREE.PlaneGeometry(x1 - x0, b - a, 4, 3).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (a + b) / 2), col, look.material("ground"), seed); g.add(m); };
    add(-X, X, z0, z1, 0.05, pal[0]); add(-X + 0.35, X - 0.35, z0 + 0.35, z1 - 0.35, 0.065, pal[1]); add(-X + 0.62, X - 0.62, z0 + 0.62, z1 - 0.62, 0.08, pal[2]); add(-X + 1.5, X - 1.5, z0 + 1.5, z1 - 1.5, 0.095, pal[0]);
    for (let i = 0; i < 5; i++) { const x = -3.7 + i * 1.85, z = (z0 + z1) / 2; g.add(flat(o, [[x - 0.85, z], [x, z - 1.5], [x + 0.85, z], [x, z + 1.5]], 0.11, pal[1], seed + i), flat(o, [[x - 0.45, z], [x, z - 0.8], [x + 0.45, z], [x, z + 0.8]], 0.125, pal[2], seed + i)); }
    const b = new Bench(look); for (const e of [-1, 1]) for (let i = 0; i < 15; i++) b.on().box(0.34, 0.03, 0.13, pal[1], e * (X + 0.16), 0.02, z0 + 0.25 + i * 0.52); g.add(b.build({ seed, shadow: false }));
  }
  // by day the window lies on the floor, bars and all
  if (dark < 0.45 && !s.hour.out && !bare) { const tint = mix(mix(set.floor, "#8a6a50", 0.4), s.hour.low > 0.4 ? "#ffb870" : "#ffe9bc", 0.72); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = -8.6 + i * 1.5, z = -24.6 + j * 2.1, k = 0.55; g.add(flat(o, [[x + (z + 24) * k, z], [x + 1.28 + (z + 24) * k, z], [x + 1.28 + (z + 25.8) * k, z + 1.8], [x + (z + 25.8) * k, z + 1.8]], 0.035, tint, seed)); } }
  // what stands in the corners and along the side walls: never where somebody stands
  if (plan) { const L = placeLight(plan, o.hour ?? plan.mods.hour), busy = (x: number) => o.placed.some((q) => q.def.row !== "floor" && px(q.x) < x + 1.4 && px(q.x + q.w) > x - 1.4), put = (k: string, x: number, z: number, sc: number, turn: number, v: number) => { const f = make(k); if (!f) return; const b = new Bench(look), u: PartUse = { part: k, x: 0, y: 0, s: 1, v }; f(b.on(), u, ctx(o, L)); const q = b.build({ size: 1 / sc, seed: Math.round(v * 99) }); q.scale.setScalar(sc); q.position.set(x, 0, z); q.rotation.y = turn; q.userData.prop = true; g.add(q, flat(o, round(x, z, sc * 0.75, 0.8), 0.03, "#1c1420", 3, 0.42)); };
    const list: [string, number, number, number, number][] = bare ? [["crates", -9.4, -35.6, 2.3, 0.2], ["barrel", 9.4, -35.8, 2.3, 0], ["locker_row", -10.2, -26, 2.5, Math.PI / 2], ["bin", 9.8, -29, 2.4, 0]] : /office|school|court|bank/.test(id) ? [["filing", -9.8, -35.8, 2.6, 0], ["house_plant", 9.7, -35.6, 2.7, 0], ["book_case", -10.3, -27, 2.7, Math.PI / 2], ["bin", 9.9, -28, 2.3, 0]] : [["house_plant", -9.7, -35.7, 2.7, 0], ["floor_lamp", 9.8, -35.8, 2.7, 0], ["book_case", -10.4, -28, 2.7, Math.PI / 2], ["armchair", 9.4, -24, 2.6, -1.25], ["house_plant", -9.8, -15, 2.7, 0]];
    for (const [k, x, z, sc, t] of list) if (z > -33 || !busy(x)) put(k, x, z, sc, t, R(k)); }
  s.near.add(g); return s;
}

// ───────────── the open air ─────────────
type Spot = [part: string, x: number, z: number, scale: number, turn: number, y?: number];
type Kit = { spots: Spot[]; lamps?: [number, number][]; /** where the way goes, [x, z], from behind the lens to the far end */ way?: [number, number][]; wide?: number; /** higher ground: x, z, half width, half depth, height, and the side its steps are on */ high?: [number, number, number, number, number, 1 | -1][]; kerb?: boolean; fence?: [number, number][] };
const NATURE = /village|meadow|park|river|woods|country|garden|farm|field|forest|jungle|hill|yard|school_front|suburb/, STREET = /street|lane|market|square|station_road|bazaar|plaza|city|town/;
const kitOf = (id: string, bd: boolean): Kit | null => {
  if (/roof/.test(id)) return { spots: [["water_tank", -12.5, -41, 2.5, 0.3], ["roof_shed", 13.5, -43, 2.6, -0.3], ["tv_antenna", 9.6, -37.5, 2.5, 0], ["satellite_dish", -9.8, -36.5, 2.3, 0.5], ["flower_pots", -9.4, -25, 2.3, 1], ["clothesline", 12, -31, 2.4, 1.4], ["crates", 10, -17, 2.2, 0.4], ["flower_pots", -10, -13, 2.3, 2]], lamps: [[9.4, -39]] };
  if (/beach|shore|island/.test(id)) return { spots: [["palm", -13, -40, 2.7, 0], ["palm", -16.5, -35, 3, 1], ["rocks", 13, -42, 2.8, 0], ["boat_nouka", 11.5, -35, 2.4, 0.5], ["parasol", -10, -26, 2.6, 0.4], ["rocks", -12, -14, 2.4, 1], ["pier", 19, -48, 2.8, 0.4], ["signpost", 9, -22, 2.3, 0]], way: [[2, 8], [4, -12], [9, -28], [15, -44]], wide: 2.6 };
  if (/wood|forest|jungle/.test(id)) return { spots: [["pine", -11, -41, 3, 0], ["round_tree", 13, -42, 3, 0], ["rocks", 9.4, -36, 2.4, 0], ["pine", -14, -30, 3.2, 1], ["pine", 13.5, -27, 3, 2], ["bush", -9.4, -36, 2.4, 0], ["signpost", -9, -24, 2.4, 0.5], ["pine", -12, -10, 3, 1], ["bush", 10, -12, 2.6, 1]], high: [[-17, -47, 6, 5, 2.2, 1]], way: [[-3, 8], [0, -10], [2, -26], [-2, -42], [4, -60]], wide: 2.4, lamps: [[8.8, -40]] };
  if (STREET.test(id) && !/village|yard/.test(id)) return { kerb: true, spots: [["bench", -11.5, -34, 2.5, 1.2], ["mail_box", 9.7, -34.5, 2.5, -0.5], ["crates", 11.2, -41, 2.5, 0.3], ["barrel", 9.7, -43.5, 2.4, 0], [bd ? "tea_stall_front" : "bus_shelter", 14.5, -36, 2.5, -1.2], ["hydrant", -9.6, -28, 2.4, 0], ["bin", -10, -40, 2.4, 0], [bd ? "rickshaw_parked" : "parked_car", -13, -45, 2.5, 1.3], ["signpost", 9.4, -20, 2.4, 0], ["round_tree", -13, -21, 2.8, 0], ["crates", 11, -12, 2.4, 1]], lamps: [[-9.3, -36.5], [9.3, -30], [-9.3, -17], [9.3, -48], [9.3, -10]] };
  if (NATURE.test(id)) return bd && /village|yard|farm|river|country/.test(id)
    ? { spots: [["banyan", -16.5, -46.5, 2.9, 0, 2], ["kolshi", -9.6, -36.4, 2.6, 0], ["haystack", 11.4, -40, 2.5, 0], ["tube_well", 9.6, -34, 2.5, -0.6], ["banana", 14, -35, 2.7, 0], ["palm_coconut", 18, -44, 2.8, 0], ["flower_pots", -9.4, -29, 2.3, 0.6], ["bamboo", -15, -31, 2.8, 0], ["banana", -13, -14, 2.7, 1], ["bush", 11, -14, 2.6, 0]], high: [[-16, -46, 6.4, 5, 2, 1]], way: [[1, 9], [-1.5, -10], [1.5, -26], [5, -40], [3, -52], [10, -70]], wide: 3, fence: [[4.8, -43.6], [8, -42.4], [16, -40.6], [22, -34]], lamps: [[-8.9, -40.4]] }
    : { spots: [["tree_broad", -16.5, -46.5, 2.9, 0, 2], ["bench", -9.8, -36, 2.5, 0.9], ["round_tree", 14, -42, 2.9, 0], ["hedge", 12, -36, 2.5, -0.9], ["fountain", 11.5, -45, 2.5, 0], ["bin", 9.4, -33, 2.4, 0], ["bush", -13, -29, 2.6, 0], ["round_tree", -14, -14, 2.8, 1], ["hedge", 12, -14, 2.5, 1.2], ["signpost", 9.2, -26, 2.4, 0.3]], high: [[-16, -46, 6.4, 5, 2, 1]], way: [[1, 9], [-1.5, -10], [1.5, -26], [5, -40], [3, -52], [10, -70]], wide: 2.8, lamps: [[-8.9, -40.4], [9.2, -38], [9.2, -18]] };
  return null;
};
/** a sky with a horizon: a warm band over the edge of the world, then a long climb to a deeper colour */
function sky(s: Setting) {
  const c = colours(s.sky?.geometry), p = s.sky?.geometry.getAttribute("position"), h = s.hour; if (!c || !p) return; const n = h.dark, k = new THREE.Color(), low = new THREE.Color(mix(mix(h.hor, "#ffe3b0", 0.35 * (1 - n) * (1 - h.dull)), "#8a5a7a", n * 0.5)), mid = new THREE.Color(mix(h.hor, h.top, 0.45)), top = new THREE.Color(mix(h.top, n > 0.5 ? "#0c1038" : "#1f6fc0", 0.35 * (1 - h.dull)));
  for (let i = 0; i < c.count; i++) { const t = p.getY(i) / 300; if (t < 0.12) k.copy(low).lerp(mid, smooth(-0.01, 0.12, t)); else k.copy(mid).lerp(top, smooth(0.12, 0.6, t)); c.setXYZ(i, k.r, k.g, k.b); }
}
function outside(o: Opts, s: Setting): Setting {
  const { look, plan } = o; if (o.deep) return s; sky(s); if (!plan || o.ride) return s;
  const id = plan.recipe, bd = plan.mods.culture !== "global", kit = kitOf(id, bd); if (!kit) return s; const seed = plan.seed % 9973, R = (k: string) => rand(seed, `lvl${k}`), L = placeLight(plan, o.hour ?? plan.mods.hour), g = new THREE.Group(), night = s.hour.dark > 0.45, flip = seed % 2 ? -1 : 1, ground = plan.pal.ground ?? "#a88452", open = !o.bare && !o.reach;
  const own = (part: G | THREE.Mesh, prop = true) => { part.userData.prop = prop; g.add(part); };
  if (open) {
    if (kit.way) { const w = kit.wide ?? 2.4, col = mix(mix(ground, "#d8b884", 0.55), "#8a6a4a", night ? 0.25 : 0), P = kit.way.flatMap((q, i, l) => { const e = l[i + 1]; return e ? Array.from({ length: 4 }, (_, j) => [q[0] + ((e[0] - q[0]) * j) / 4, q[1] + ((e[1] - q[1]) * j) / 4]) : [q]; }); for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], u = w * (0.86 + R(`w${i - 1}`) * 0.28), v = w * (0.86 + R(`w${i}`) * 0.28); g.add(flat(o, [[flip * (a[0] - u), a[1]], [flip * (a[0] + u), a[1]], [flip * (b[0] + v), b[1]], [flip * (b[0] - v), b[1]]], 0.045, col, seed)); } const b = new Bench(look); for (let i = 1; i < P.length; i++) for (const e of [-1, 1]) if (R(`s${i}${e}`) > 0.35) b.on().add(look.shapes.ball(0.2 + R(`r${i}${e}`) * 0.24, 0.16 + R(`h${i}${e}`) * 0.12, 0.22), mix("#8d8478", ground, 0.3), flip * (P[i][0] + e * (w + 0.35)), 0.06, P[i][1] + R(`z${i}${e}`)); g.add(b.build({ seed, kind: "small" })); }
    if (kit.kerb) for (const e of [-1, 1]) { const c1 = mix(ground, "#b9ae9c", 0.65), slab = laid(look, "tiles", c1, seed + e, e < 0 ? -27 : 8.6, e < 0 ? -8.6 : 27, -72, 8, 2.6); slab.position.y = 0.36; bake(slab, (x) => 0.66 + 0.34 * smooth(24, 14, Math.abs(x))); const b = new Bench(look); for (let i = 0; i < 20; i++) b.on().box(0.42, 0.42, 3.9, i % 2 ? shade(c1, -0.3) : shade(c1, 0.12), e * PEOPLE, 0, -70 + i * 4); g.add(slab, b.build({ seed, shadow: false })); g.add(flat(o, round(e * 5.4, -40 + e * 3, 0.85, 0.9, 8), 0.05, "#3a3640", 2)); }
  }
  for (const [x0, z, w, d, h, side] of open ? kit.high ?? [] : []) { // higher ground: stone in courses, earth on top, steps up to it
    const x = x0 * flip, b = new Bench(look), stone = mix(ground, "#8e8478", 0.62), m = b.on(), e = side * flip; for (let i = 0; i < 3; i++) m.box(w * 2 - i * 0.16, h / 3, d * 2 - i * 0.16, shade(stone, [-0.22, -0.08, 0.06][i]), x, (i * h) / 3, z); m.box(w * 2 + 0.2, 0.22, d * 2 + 0.2, shade(stone, 0.26), x, h - 0.04, z); for (let i = 0; i < 5; i++) m.box(0.62, (h * (5 - i)) / 5, 3.4, shade(stone, 0.14 - (i % 2) * 0.12), x + e * (w + 0.3 + i * 0.6), 0, z + d - 2.2); const q = b.build({ seed }); own(q); g.add(flat(o, [[x - w + 0.3, z - d + 0.3], [x + w - 0.3, z - d + 0.3], [x + w - 0.3, z + d - 0.3], [x - w + 0.3, z + d - 0.3]], h + 0.2, mix(plan.pal.leaf ?? "#7a9a4a", ground, 0.35), seed));
  }
  if (open && kit.fence) { const b = new Bench(look), m = b.on(), c = "#7a5636"; kit.fence.forEach((q, i, l) => { const e = l[i + 1]; if (!e) return; const n = Math.max(1, Math.round(Math.hypot(e[0] - q[0], e[1] - q[1]) / 0.8)); for (let j = 0; j < n; j++) { const x = flip * (q[0] + ((e[0] - q[0]) * j) / n), z = q[1] + ((e[1] - q[1]) * j) / n; m.stick([x, 0, z], [x + (R(`f${i}${j}`) - 0.5) * 0.2, 2 + R(`g${i}${j}`) * 0.5, z], 0.1, j % 3 ? c : shade(c, 0.2)); } for (const y of [0.7, 1.5]) m.stick([flip * q[0], y, q[1]], [flip * e[0], y, e[1]], 0.08, shade(c, -0.15)); }); own(b.build({ seed })); }
  for (const [k, x0, z, sc, t, y] of kit.spots) { const f = make(k); if (!f || !open) continue; const x = x0 * flip, b = new Bench(look), v = R(`${k}${x0}`), u: PartUse = { part: k, x: 0, y: 0, s: 1, v }; f(b.on(), u, ctx(o, L)); const q = b.build({ size: 1 / sc, seed: Math.round(v * 99) + 1 }), up = (y ?? 0) + (kit.kerb && Math.abs(x) > PEOPLE ? 0.36 : 0); q.scale.set(sc * (flip < 0 ? -1 : 1), sc, sc); q.position.set(x, up, z); q.rotation.y = t * flip; own(q); g.add(flat(o, round(x, z, sc * 0.95, 0.75), up + (y ? 0.24 : 0.07), "#1a1822", 3, 0.4)); }
  for (const [x0, z] of open ? kit.lamps ?? [] : []) { const x = x0 * flip, b = new Bench(look), y = kit.kerb && Math.abs(x) > 9 ? 0.36 : 0, e = x > 0 ? -1 : 1, iron = "#2c3440"; b.on().cyl(0.22, 0.3, 0.5, iron, x, y, z); b.on().cyl(0.09, 0.13, 7.4, iron, x, y, z); b.on().stick([x, y + 7.2, z], [x + e * 1.5, y + 7.7, z], 0.09, iron); b.on().cone(0.62, 0.55, iron, x + e * 1.5, y + 7.3, z); b.on(night ? "glow" : "matte").ball(0.3, night ? "#ffd88a" : "#e8e2cc", x + e * 1.5, y + 7.2, z); own(b.build({ seed })); if (night) g.add(flat(o, round(x + e * 1.6, z, 3, 0.8, 12), y + 0.055, mix(ground, "#ffc470", 0.6), 4, 0.6), flat(o, round(x + e * 1.6, z, 1.7, 0.8, 10), y + 0.065, mix(ground, "#ffe0a0", 0.8), 4)); }
  // the world has a rim: two blue ranges behind everything there is
  if (s.far && !/roof|beach|sea/.test(id) && !o.bare?.sea) for (const [r, hgt, k] of [[150, 26, 0.62], [128, 15, 0.42]] as const) { const n = 40, P: number[] = [], C: number[] = [], base = new THREE.Color(look.tint(mix(mix("#4a6a8a", plan.pal.farB ?? "#6a8a7a", 0.3), s.hour.hor, k + s.hour.dull * 0.2), "far")).multiplyScalar(1 - 0.62 * s.hour.dark), top = (i: number) => { const a = ((i % n) + n) % n; return 5 + hgt * Math.abs(Math.sin(a * 0.9 + r) * 0.6 + Math.sin(a * 0.37 + r * 2) * 0.5) * (0.7 + 0.3 * R(`m${r}${a}`)); }; const pt = (i: number, y: number) => { const a = (i / n) * Math.PI * 2; return [Math.sin(a) * r, y, -30 - Math.cos(a) * r]; }; for (let i = 0; i < n; i++) { const a = pt(i, -2), b = pt(i + 1, -2), c = pt(i + 1, top(i + 1)), d = pt(i, top(i)); for (const q of [a, b, c, a, c, d]) P.push(...q); const l = 0.88 + (top(i + 1) > top(i) ? 0.16 : -0.08); for (let j = 0; j < 6; j++) C.push(base.r * l, base.g * l, base.b * l); } const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(P, 3)).setAttribute("color", new THREE.Float32BufferAttribute(C, 3)), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false })); s.far.add(m); }
  s.near.add(g); return s;
}
export function retroSet(o: Opts): Setting { const s = setting3(o); return s.hour.indoor ? (o.bare || o.ride || o.deep ? s : inside(o, s, !!o.reach)) : outside(o, s); }
