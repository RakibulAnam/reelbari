import * as THREE from "three";
import { mix, placeLight, shade, type PlaceLight } from "../place/light";
import type { LayerName, PartUse, PlacePlan } from "../place/types";
import { FLOOR, W, type Placed, type SetPlan } from "../stage/catalog";
import type { Region } from "../stage/travel";
import { rand } from "../stage/seed";
import { Bench } from "./cast3";
import type { Hour3, Look3 } from "./look3";
import { BUILT, FAR, FLOATING, fin, type Mold, type Builder, ON_WALL, OPENINGS, optS, THINGS, TREES, WALLS, type BCtx } from "./parts3";
import { HOME } from "./home3";
import { REGION_GROUND } from "./rides3";
import { coarser } from "./coarser";
import { HOLES } from "./pieces3";
import { GOES_ON, landOf, type Land, SET, SET_FAR, SET_HUNG, setLampsOut, wallRow } from "./set3";
import { at, depthAt, stand, WALL } from "./space3";
import { grounded, laid, type Paving } from "./surface3";
import { TOWN, TOWN_FAR } from "./town3";

/**
 * THE PLACE ITSELF: a room (a wall cut open where its doors and windows are, a floor of tiles, planks or matting) or
 * the open air (a table top of ground with a painted sky, hills and houses behind it). Everything far is one still
 * picture (`far`), drawn once for a set and an hour; what is near people (`near`) stands in the scene with them and
 * takes their shadows. Built from the place plan the 2D styles use, so a bazaar has its stalls and a field its hay.
 *
 * The camera may stand anywhere, so the place is there on every side: ground from behind the lens to the
 * horizon, a sky all round, a room with side walls, a front wall and a ceiling. What stands between the lens and the people
 * is put away for that set-up (world3.tsx): a wall seen from outside is not there, as in a studio.
 */
export type Setting = { near: THREE.Group; far: THREE.Scene | null; sky: THREE.Mesh | null; hour: Hour3; seed: number; /** sides that are only there for an eye before them: a point on each and the way it faces */ sides?: { o: THREE.Object3D; at: [number, number, number]; n: [number, number, number] }[] };
/** how big a metre is in a place, in stage units: smaller than a person's, as things further off are */
const METRE = 2.05;

/** the wall `thick` units deep with openings cut out, as boards between them */
function wallWith(b: Bench, col: string, holes: { x0: number; x1: number; y0: number; y1: number }[], x0: number, x1: number, y0: number, y1: number, d: number) {
  const m = b.on("ground"), t = 0.6, xs = [x0, ...holes.flatMap((h) => [h.x0, h.x1]).filter((x) => x > x0 && x < x1), x1].sort((a, c) => a - c);
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], c = xs[i + 1]; if (c - a < 0.02) continue; let y = y0;
    const hs = holes.filter((h) => h.x0 <= a + 0.01 && h.x1 >= c - 0.01).sort((p, q) => p.y0 - q.y0);
    // boards overlap a little, so a dent never opens a crack between them
    const board = (u: number, v: number) => { if (v - u > 0.02) m.add(plate(c - a + 0.02, v - u, t), col, (a + c) / 2, (u + v) / 2, -d - t / 2); };
    for (const h of hs) { board(y, h.y0); y = Math.max(y, h.y1); } board(y, y1);
  }
}
/** a flat board with vertices to be dented at and square edges, so that many of them make one wall */
function plate(w: number, h: number, t: number): THREE.BufferGeometry { return new THREE.BoxGeometry(w, h, t, Math.max(1, Math.round(w / 0.5)), Math.max(1, Math.round(h / 0.5)), 1); }

const FLOORS: [RegExp, Paving][] = [[/wood|plank|deck|parquet/, "planks"], [/brick|cobble|paver/, "bricks"], [/mosaic|tile|marble|concrete|lino|cement/, "tiles"]];
/** a floor as one piece whose joints are worked out where they are seen (surface3.ts); a plain one is a sheet of the look's ground */
function layFloor(look: Look3, kind: Paving, col: string, seed: number, x: number, z0: number, z1: number, cell = look.lite ? 2.8 : 1.4): THREE.Mesh {
  if (kind !== "plain") return laid(look, kind, col, seed, -x, x, z0, z1, cell);
  const n = (l: number) => Math.max(1, Math.min(72, Math.round(l / cell))); return grounded(look, new THREE.PlaneGeometry(x * 2, z1 - z0, n(x * 2), n(z1 - z0)).rotateX(-Math.PI / 2).translate(0, 0, (z0 + z1) / 2), col, look.material("ground"), seed);
}

/** the same place is the same place in every shot of the reel: its seed is the plan's, not the shot's */
const placeSeed = (o: Opts): number => (o.plan ? o.plan.seed % 9973 : o.set.wall.split("").reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7));
export type Opts = { /** what lies round a described place in this shot (holds3.ts deepOf) */ deep?: "water" | "vacuum" | null; /** how far back a game goes, room metres: the place stands behind it */ reach?: number; /** how far under the people's floor the land lies, room units */ low?: number; set: SetPlan; plan: PlacePlan | null; placed: readonly Placed[]; hour?: number; weatherK?: number; seed: number; out: boolean; lamp?: boolean; dark: number; look: Look3; weather?: string; /** travelling: only the ground and what is far; the roadside goes by itself (rides3.ts) */ ride?: { region: Region; water: boolean }; /** ground of the world block that has a shape of its own lies here (surface3.ts): no flat one is laid, only its colour far out; water or not */ bare?: { col: string; wet: boolean; /** water to the skyline: nothing stands round it */ sea?: boolean } };
/** a described place as the shot has it: under water and in space its own ground and things, and the deep or the stars instead of its day */
/** a road between fields is earth, not asphalt */
const EARTH_ROAD = "#c99a5e", landIn = (o: Opts): Land | null => { const l0 = !o.ride ? landOf(o.plan) : null, l = l0 && o.plan?.recipe === "country_road" ? { ...l0, col: EARTH_ROAD, dress: "stones" as const } : l0; return l && o.deep ? { ...l, sky: o.deep === "water" ? "deep" : "stars", sea: false, on: l.on === "water" ? null : l.on } : l; };
/** a cabin of metal, a cave, a vault: its walls and floor are of what it is made of, whatever colours the reel's rooms have */
export const RAW = /^bare_/, inOwn = (o: Opts): Opts => (o.plan && RAW.test(o.plan.recipe) && !o.plan.outdoor ? { ...o, set: { ...o.set, wall: o.plan.pal.wall, floor: o.plan.pal.floor } } : o);
export function setting3(o0: Opts): Setting {
  setLampsOut(!!o0.out && !o0.lamp);
  const o = inOwn(o0);
  const { set, plan } = o, indoor = o.ride ? false : plan ? !plan.outdoor : set.place === "room", L: PlaceLight | null = plan ? placeLight(o.weather ? { mods: { ...plan.mods, weather: o.weather as typeof plan.mods.weather } } : plan, o.hour ?? plan.mods.hour, o.weatherK) : null;
  const evening = set.light === "evening" ? 1 : 0, h = o.hour ?? plan?.mods.hour ?? 12, low = L ? Math.max(0, 1 - Math.abs(h - 17.9) / 2.2, 1 - Math.abs(h - 6.3) / 1.4) : evening, dark = indoor ? Math.max(o.dark, set.light === "lit" || (L?.lit ?? false) ? 0.7 : 0) : L ? Math.max(L.dark, o.dark * 0.8) : o.dark;
  const hour: Hour3 = { dark: Math.min(1, dark), low: Math.min(1, low), indoor, top: L?.top ?? (o.dark > 0.5 ? "#18235c" : evening ? "#e58a63" : "#5db2ee"), hor: L?.low ?? (o.dark > 0.5 ? "#34458f" : evening ? "#ffd29a" : "#d3eefa"), dull: L ? Math.min(1, L.wx.grey + L.wx.fog * 0.5) : 0, out: o.out, ...(o.lamp ? { lamp: true } : {}) };
  const land = landIn(o);
  // a black sky over ground in full sun, and the blue of the deep that is brighter above
  if (land?.sky === "stars") Object.assign(hour, { dark: 0.3, low: 0, top: "#04050f", hor: "#0c1026", dull: 0 }); else if (land?.sky === "deep") Object.assign(hour, { dark: Math.min(hour.dark, 0.35), low: 0, top: "#3aa6c8", hor: "#17566f", dull: 0.5 });
  const near = new THREE.Group(), sides: Setting["sides"] = [];
  // (on the roof of a train the land lies as much further down as the train is high)
  if (!indoor && o.low) { const far = outdoors(o, L, near, hour, sides); for (const g of [near, far]) for (const c of g.children) c.position.y -= o.low; return { near, far, sky: dome(hour), hour, seed: o.seed, sides }; }
  return indoor ? { near: room(o, L, near, hour, sides), far: null, sky: beyond(hour, o.set.wall), hour, seed: o.seed, sides } : { near, far: outdoors(o, L, near, hour, sides), sky: dome(hour), hour, seed: o.seed, sides };
}

const ctxOf = (plan: PlacePlan, L: PlaceLight, layer: LayerName): BCtx => ({ plan, L, layer, night: L.lit, frame: 0 });
/** the room: half its width, where its front wall stands, how high its ceiling is */
export const ROOM = { x: 11, z: 5, y: 13.6 };
function room(o: Opts, L: PlaceLight | null, near: THREE.Group, hour: Hour3, sides: NonNullable<Setting["sides"]>): THREE.Group {
  const { plan, set, look } = o, seed = placeSeed(o), items = (n: LayerName) => plan?.layers.find((l) => l.name === n)?.items ?? [], wUse = items("far").find((u) => WALLS[u.part]);
  const wall = plan && L && wUse ? mix(WALLS[wUse.part](ctxOf(plan, L, "far"), wUse), set.wall || plan.pal.wall, 0.25) : set.wall, fUse = items("ground")[0]?.part ?? "", kind = FLOORS.find(([re]) => re.test(fUse))?.[1] ?? "tiles", floor = plan ? mix(plan.pal.floor, set.floor, 0.5) : set.floor;
  const b = new Bench(look), px = (x: number) => ((x - W / 2) * WALL) / 3000, py = (y: number) => at(0, y, WALL)[1];
  const holes = o.placed.filter((p) => HOLES[p.kind]).map((p) => { const [x, y, w, h] = HOLES[p.kind], x0 = p.x + (p.flip ? p.w - x - w : x); return { x0: px(x0), x1: px(x0 + w), y0: py(FLOOR + y + h) < 0.1 ? -0.3 : py(FLOOR + y + h), y1: py(FLOOR + y) }; });
  const raw = !!plan && RAW.test(plan.recipe), warm = raw ? wall : rich(wall, seed); const wide = ROOM.x + 0.1; wallWith(b, warm, holes, -wide, wide, -0.3, ROOM.y + 0.1, WALL);
  // the skirting board, a picture rail, and the ceiling's edge
  const cut = (y: number, h: number, t: number, col: string) => { let x = -wide; for (const q of [...holes.filter((g) => g.y0 < y && g.y1 > y).sort((a, c) => a.x0 - c.x0), { x0: wide, x1: wide }]) { if (q.x0 - x > 0.05) b.on().box(q.x0 - x, h, t, col, (q.x0 + x) / 2, y, -WALL + t / 2 - 0.05); x = q.x1; } };
  cut(0, 0.46, 0.24, shade(floor, -0.3)); cut(py(330), 0.16, 0.18, shade(warm, -0.16));
  const back = new THREE.Group(); back.add(b.build({ seed })); /* (the lens often stands outside, looking in over a wall that is not there then: the floor goes on under it) */ near.add(layFloor(look, kind, raw ? floor : rich(floor, seed + 2), seed, ROOM.x + 26, -WALL - 26, ROOM.z + 26));
  // (the wall we know is one of the four: seen from behind it is not there, with all that hangs on it)
  near.add(back); sides.push({ o: back, at: [0, 0, -WALL], n: [0, 0, 1] });
  for (const q of around(o, L, warm, shade(floor, -0.3), seed, hour)) { near.add(q.o); sides.push(q); }
  // what hangs on the wall or stands against it, where the set's own pieces leave room
  const busy = o.placed.filter((p) => p.def.row !== "floor").map((p) => [p.x - 10, p.x + p.w + 10] as const), wallBusy = o.placed.filter((p) => HOLES[p.kind] || /clock|calendar|picture|blackboard|sign|tv/.test(p.kind)).map((p) => [p.x - 30, p.x + p.w + 30] as const);
  const up: (readonly [number, number])[] = [];
  const shop = items("mid").some((u) => u.part === "counter_shop"), free = (u: PartUse): PartUse => {
    // what makes a shop a shop is not left out because a table stands there: it goes to the nearest free floor
    if (!shop || !/^(?:counter_shop|sacks)$/.test(u.part)) return u; const half = u.part === "sacks" ? 90 : 150, clear = (x: number) => !busy.some(([a, c]) => x + half > a && x - half < c); if (clear(u.x)) return u;
    for (let d = 20; d < 900; d += 20) for (const x of [u.x - d, u.x + d]) if (x > 40 && x < W - 40 && clear(x)) { busy.push([x - half, x + half]); return { ...u, x }; } return u;
  };
  // strings of little packets hang from a shop's ceiling, and a room full of dust has webs in its corners
  const extra: PartUse[] = [...(shop ? [{ part: "shop_strings", x: W / 2, y: 236, s: 1, v: 0.3 } as PartUse] : []), ...(o.weather === "dust" ? [{ part: "web_corners", x: W / 2, y: 236, s: 1, v: 0.6 } as PartUse] : [])];
  for (const u of extra) { const q = new Bench(look); OWN[u.part](q.on(), u, plan && L ? ctxOf(plan, L, "mid") : (null as never)); const g = q.build({ size: 0.36, seed: 5 }); stand(g, u.x, u.y, WALL - 0.7, 1); near.add(g); g.userData.prop = true; }
  if (plan && L) for (const u0 of [...items("mid"), ...items("near")]) {
    const u = free(u0), open = OPENINGS[u.part], hung = hasOwn(OPENINGS, u.part) || ON_WALL.has(u.part) || SET_HUNG.has(u.part) || fin(u.y, FLOOR) < FLOOR - 40, half = hung ? 110 : 150; if ((hung ? wallBusy : busy).some(([a, c]) => u.x + half > a && u.x - half < c)) continue;
    // nothing hangs over what already hangs there: a lamp is not nailed across a notice board
    if (hung) { const c = [u.x, u.y] as const; if (up.some(([x, y]) => Math.abs(x - c[0]) < 190 && Math.abs(y - c[1]) < 230)) continue; up.push(c); }
    const q = new Bench(look), pane = new Bench(look, (h) => h), build = hasOwn(OPENINGS, u.part) ? null : SET[u.part] ?? OWN[u.part] ?? THINGS[u.part] ?? BUILT[u.part] ?? TREES[u.part]; if (!hasOwn(OPENINGS, u.part) && !build) continue;
    if (hasOwn(OPENINGS, u.part)) open(q.on(), u, ctxOf(plan, L, "mid"), pane.on("glow")); else build!(q.on(), u, ctxOf(plan, L, "mid"));
    const g = q.build({ size: 0.36, seed: Math.round(u.x) }); if (hung && !build) { const sky = pane.on("glow").geometry(); if (sky) { paneSky(sky, hour); g.add(new THREE.Mesh(sky, look.material("glow"))); } }
    // a lamp that is out does not shine
    if (hour.out && /tube_light|bulb|lamp|pendant|chandelier/.test(u.part)) { const lit = look.material("glow"), off = look.material("matte"); g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.material === lit) m.material = off; }); }
    const s = fin(u.s, 1) * 2.7 * (hung ? 0.86 : 1); if (hung) stand(g, u.x, u.y, WALL - 0.12, s); else stand(g, u.x, Math.max(FLOOR + 30, Math.min(u.y, FLOOR + 110)), depthAt(Math.max(FLOOR + 30, Math.min(u.y, FLOOR + 110))), s * 0.9);
    // a wide shelf ends where the door or the window beside it begins
    if (u.part === "shelf_wall") { const wide = 1.08 * s * (3000 / WALL), l = Math.max(30, ...wallBusy.filter(([, c]) => c <= u.x + 60).map(([, c]) => c)), r = Math.min(W - 30, ...wallBusy.filter(([a]) => a >= u.x - 60).map(([a]) => a)), k = Math.min(1, (r - l) / (2 * wide)); g.scale.x *= k; g.position.x = at(Math.max(l + wide * k, Math.min(r - wide * k, u.x)), u.y, WALL - 0.12)[0]; }
    if (u.flip) g.scale.x *= -1; if (!hung) g.userData.prop = true; (hung ? back : near).add(g);
  }
  // a curtain along the back of a stage, the lanes of a pool
  for (const u of items("far")) if (SET_FAR[u.part]) { const q = new Bench(look); wallRow(q.on(), u.part, 9); const g = q.build({ size: 0.36, seed }); stand(g, W / 2, FLOOR + 10, WALL - 0.3, 2.4); back.add(g); }
  return near;
}
/** the walls to the left and right of the room, the one behind the lens and the ceiling, each with what belongs on it: thin, facing inwards */
function around(o: Opts, L: PlaceLight | null, col: string, skirt: string, seed: number, hour: Hour3): NonNullable<Setting["sides"]> {
  const { look, plan } = o, z0 = -WALL - 0.1, z1 = ROOM.z + 0.1, long = z1 - z0, mid = (z0 + z1) / 2, out: NonNullable<Setting["sides"]> = [], ground = look.material("ground"), R = (k: string) => rand(seed, `side${k}`);
  const sheet = (w: number, h: number, c: string, s: number) => { const m = grounded(look, new THREE.PlaneGeometry(w, h, Math.round(w / 1.6), Math.round(h / 1.6)), c, ground, seed + s); m.castShadow = false; return m; };
  /** a wall in its own measure: x along it, its foot at 0, facing +z */
  const wall = (w: number, c: string, s: number, hangs: [string, number, number, number][]) => {
    const g = new THREE.Group(), m = sheet(w, ROOM.y + 0.4, c, s); m.position.y = ROOM.y / 2; g.add(m); const b = new Bench(look); b.on().box(w, 0.46, 0.24, skirt, 0, 0, 0.08); b.on().box(w, 0.16, 0.18, shade(c, -0.16), 0, 11.2, 0.05); g.add(b.build({ seed: seed + s, shadow: false }));
    if (plan && L) for (const [part, x, y, k] of hangs) {
      const u: PartUse = { part, x: 0, y: 0, s: 1, v: R(`${part}${s}`) }, q = new Bench(look), pane = new Bench(look, (h) => h), open = hasOwn(OPENINGS, part), make = OWN[part] ?? THINGS[part]; if (!open && !make) continue;
      if (open) OPENINGS[part](q.on(), u, ctxOf(plan, L, "mid"), pane.on("glow")); else make(q.on(), u, ctxOf(plan, L, "mid")); const f = q.build({ size: 0.36, seed: seed + s, shadow: false }), sky = open ? pane.on("glow").geometry() : null; if (sky) { paneSky(sky, hour); f.add(new THREE.Mesh(sky, look.material("glow"))); } f.position.set(x, y, 0.12); f.scale.setScalar(k); g.add(f);
    }
    return g;
  };
  // the same windows, doors and arches as the wall we know; people stand about z -30, so that is where the wall has something to show
  const parts = plan?.layers.filter((l) => l.name === "mid").flatMap((l) => l.items.map((u) => u.part)) ?? [], arch = parts.find((p) => /arcade|colonnade|vault|scifi|bus_windows|station_window/.test(p)), win = arch ?? parts.find((p) => /^window/.test(p)) ?? (hasOwn(OPENINGS, "window_grille") ? "window_grille" : "window_glass"), door = arch ?? parts.find((p) => /^door/.test(p)) ?? "door_wood", bare = !!plan && /cave|cell|jail|prison|lab|space|ship|submarine|^bare_|court|gym|garage|store_/.test(plan.recipe), k = arch ? 2.7 : 2.9;
  const row = (list: [string, number, number, number][]) => (bare && !arch ? [] : arch ? [-13, 0, 13].map((x) => [arch, x, 0.2, 2.7] as [string, number, number, number]) : list), at0 = (z: number, s: 1 | -1) => (z - mid) * s;
  const add = (g: THREE.Object3D, at: [number, number, number], n: [number, number, number], turn: number) => { g.position.set(...at); g.rotation.y = turn; out.push({ o: g, at, n }); };
  add(wall(long, col, 11, row([[win, at0(-29, -1), 4.2, k], ["photo_frame", at0(-22, -1), 6.6, 2.4], ["calendar", at0(-35, -1), 5.6, 2.4]])), [-ROOM.x, 0, mid], [1, 0, 0], Math.PI / 2);
  add(wall(long, col, 12, row([[door, at0(-33.4, 1), 0, 2.9], ["wall_clock", at0(-28, 1), 8.6, 2.6], [win, at0(-22.5, 1), 4.2, k]])), [ROOM.x, 0, mid], [-1, 0, 0], -Math.PI / 2);
  add(wall(ROOM.x * 2 + 0.2, col, 13, row([[door, -5, 0, 2.9], [win, 4, 4.2, k]])), [0, 0, ROOM.z], [0, 0, -1], Math.PI);
  const lid = sheet(ROOM.x * 2 + 0.2, long, mix(col, "#fff6e6", 0.55), 14); lid.geometry.rotateX(Math.PI / 2); /* (no lamp ever shines on it from below: it has the light of the room in its own colour) */ { const c = lid.geometry.getAttribute("color") as THREE.BufferAttribute, d = new THREE.Color(shade(mix(col, "#fff6e6", 0.4), -0.08 - 0.72 * hour.dark)); for (let i = 0; i < c.count; i++) c.setXYZ(i, d.r, d.g, d.b); lid.material = look.material("glow"); lid.receiveShadow = false; } lid.position.set(0, ROOM.y, mid); out.push({ o: lid, at: [0, ROOM.y, 0], n: [0, -1, 0] }); return out;
}
/** a wall of trees: trunks in the gloom under crowns no bigger than a hand's worth of clay */
const grove: typeof FAR[string] = (m, u, c, span) => { const pal = c.plan.pal, R = (k: string) => rand(Math.round(u.v * 1e4), k); for (let i = 0; i < 46; i++) { const x = -span / 2 + (i + R(`x${i}`)) * (span / 46), back = i % 2, r = 2.3 + R(`r${i}`) * 1.5, y = 7.2 + back * 3.2 + R(`y${i}`) * 2, z = -back * 5; m.cyl(0.38, 0.55, y, "#6e4a34", x, 0, z); m.ball(r, i % 3 ? shade(mix(pal.farA, pal.leaf, 0.5), -0.1 - back * 0.12) : mix(pal.farB, pal.leaf2, 0.5), x, y + 0.6, z, { sy: 0.85 }); m.ball(r * 0.7, shade(pal.leaf, back * -0.16), x + r * 0.7, y - 0.4, z + 0.8, { sy: 0.8 }); if (i % 3 === 0) m.ball(1.5, shade(pal.leaf2, -0.1), x + 1.4, 0.7, 2, { sy: 0.8 }); } };
/** animals that only stand about: modelled, not built of boxes; a metre is a unit */
const beast = (goat: boolean) => (m: Mold, u: PartUse) => { const c = goat ? "#e9dcc6" : ["#a5623a", "#f0e4d0", "#5a4038"][Math.floor(u.v * 3) % 3], d = shade(c, -0.25), k = goat ? 0.55 : 1, B = (r: number, col: string, x: number, y: number, z: number, t = {}) => m.ball(r * k, col, x * k, y * k, z * k, t); B(0.52, c, 0, 1.02, 0, { sx: 1.7, sy: 0.86, sz: 0.8 }); B(0.3, c, 0.98, 1.36, 0.04, { sx: 1.05 }); B(0.2, goat ? c : "#e8b8a0", 1.26, 1.26, 0.06); for (const x of [-0.56, 0.56]) for (const z of [-0.24, 0.24]) m.cyl(0.11 * k, 0.12 * k, 0.72 * k, d, x * k, 0, z * k); for (const z of [-1, 1]) { m.cone(0.06 * k, 0.3 * k, "#f4ecd8", 0.92 * k, 1.58 * k, z * 0.15 * k, { rx: z * 0.4 }); B(0.12, c, 0.82, 1.42, z * 0.3, { sx: 0.6, sy: 0.6 }); } B(0.055, "#1d1a22", 1.12, 1.44, 0.24); B(0.055, "#1d1a22", 1.2, 1.44, -0.1); m.stick([-0.88 * k, 1.2 * k, 0], [-1.06 * k, 0.6 * k, 0.05], 0.04 * k, d); B(0.09, d, -1.07, 0.55, 0.05); };
/** a clock with a rim, marks and two hands, round however near the camera comes */
const clock: Builder = (m) => { m.ball(0.29, "#c8382c", 0, 0, 0, { sz: 0.25 }); m.ball(0.24, "#fff7e2", 0, 0, 0.04, { sz: 0.2 }); for (let i = 0; i < 12; i++) m.ball(i % 3 ? 0.012 : 0.022, "#2b2118", Math.sin(i * 0.5236) * 0.18, Math.cos(i * 0.5236) * 0.18, 0.075); m.stick([0, 0, 0.1], [0.07, 0.08, 0.1], 0.016, "#2b2118"); m.stick([0, 0, 0.1], [-0.03, 0.16, 0.1], 0.012, "#2b2118"); };
const OWN: Record<string, Builder> = { cow: beast(false), goat: beast(true), wall_clock: clock, ...TOWN, ...HOME };
const hasOwn = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
/** a wall is never the grey of a real office: a pale story colour leans to a warm or a cool paint, chosen by the reel */
function rich(c: string, seed: number): string { const v = new THREE.Color(c), h = { h: 0, s: 0, l: 0 }; v.getHSL(h, THREE.SRGBColorSpace); if (h.s > 0.22) return c; return mix(c, ["#e0a878", "#8fb8b0", "#d9b06a", "#9aa8d0", "#c99a94"][seed % 5], 0.62); }
/** what a window shows: sky above, a strip of green at the bottom */
function paneSky(g: THREE.BufferGeometry, h: Hour3) { const p = g.getAttribute("position"), c = g.getAttribute("color") as THREE.BufferAttribute, n = h.dark > 0.5 || h.out, top = new THREE.Color(n ? "#232f72" : "#62bdf0"), low = new THREE.Color(n ? "#4a5ca8" : h.low > 0.5 ? "#ffc98a" : "#d9f0f6"), k = new THREE.Color(); g.computeBoundingBox(); const b = g.boundingBox!, H = b.max.y - b.min.y || 1; for (let i = 0; i < c.count; i++) { k.copy(low).lerp(top, (p.getY(i) - b.min.y) / H); c.setXYZ(i, k.r, k.g, k.b); } }

/** one blade of a tuft, 1 high: hundreds stand about, so it has no more corners than it needs */
const BLADE = new THREE.CylinderGeometry(0.018, 0.075, 1, 6, 2, true).translate(0, 0.5, 0);
const GROUND: [RegExp, string | null, Paving, string][] = [[/road|asphalt/, "#6d6a78", "plain", "none"], [/roof/, "#b3aa9e", "tiles", "none"], [/brick|paver|cobble/, null, "bricks", "none"], [/tile|marble|plaza|cement|concrete|platform/, "#c9b79a", "tiles", "none"], [/sand|beach|desert/, "#e6c27e", "plain", "stones"], [/mud|uthan|path|earth|dirt/, "#c08a52", "plain", "tufts"], [/snow/, "#eef2fa", "plain", "stones"], [/paddy|grass|field|tea/, null, "plain", "grass"]];
/** where a place has its middle */
const MID = -30;
function outdoors(o: Opts, L: PlaceLight | null, near: THREE.Group, hour: Hour3, sides: NonNullable<Setting["sides"]>): THREE.Scene {
  const { plan, set, look } = o, seed = placeSeed(o), items = (n: LayerName) => plan?.layers.find((l) => l.name === n)?.items ?? [], gid = items("ground")[0]?.part ?? (/city|market/.test(set.backdrop) ? "ground_brick" : "ground_grass"), land = landIn(o), rule: (typeof GROUND)[number] = land ? [/./, land.col, land.paving, land.dress] : gid === "ground_footpath" ? [/./, "#c9bfae", "tiles", "none"] : o.ride ? GROUND[GROUND.length - 1] : GROUND.find(([re]) => re.test(gid)) ?? GROUND[GROUND.length - 1];
  const leaf = plan?.pal.leaf ?? "#6fae4e", base = rule[1] ?? (rule[2] === "bricks" ? plan?.pal.brick ?? "#b8674a" : mix(leaf, "#b6c94f", 0.35)), wetGround = land ? land.on === "water" : o.ride ? o.ride.water : /water|flood/.test(gid), col = land ? land.col : o.ride ? REGION_GROUND[o.ride.region] : wetGround ? mix(plan?.pal.ground ?? "#b98a54", "#c08a52", 0.5) : mix(base, set.floor, 0.18);
  const floor = (far: boolean) => layFloor(look, rule[2], col, seed, far ? 98 : 32, far ? -110 : -58, far ? 66 : 12, far ? 4 : 2.2);
  const dress = (b: Bench, far: boolean) => {
    const m = b.on(), R = (s: string) => rand(seed, s);
    if (rule[3] !== "none" && !(o.ride && !far)) for (let i = 0; i < (far ? 90 : 48); i++) {
      const t = R(`a${i}`) * Math.PI * 2, l = far ? 24 + R(`d${i}`) * 26 : 5 + R(`d${i}`) * 20, d = -MID - Math.cos(t) * l, x = Math.sin(t) * l; 
      if (rule[3] === "stones" || R(`k${i}`) < 0.2) m.ball(0.12 + R(`r${i}`) * 0.14, mix("#a89a86", col, 0.3), x, 0.03, -d, { sy: 0.6 });
      else for (let j = 0; j < 4; j++) m.add(BLADE, j % 2 ? shade(leaf, 0.12) : leaf, x + (j - 1.5) * 0.1, -0.02, -d + (j % 2) * 0.1, { rz: (1.5 - j) * 0.24, sy: 0.34 + R(`h${i}${j}`) * 0.3 });
    }
  };
  const noFloor = !!land && land.on !== "ground", deck = !!land && land.paving === "planks" && land.sea;
  const nb = new Bench(look); if (!o.bare && !noFloor) dress(nb, false); const ng = nb.build({ seed }); if (deck) near.add(aboard(look, col, seed, items("far").some((u) => u.part === "ship_rail"))); else { if (!o.bare && !noFloor) ng.add(floor(false)); fade(ng); near.add(ng); }
  // ── the far picture ──
  const far = new THREE.Scene(), fb = new Bench(look); if (deck) far.add(grounded(look, new THREE.PlaneGeometry(240, 240, 48, 48).rotateX(-Math.PI / 2).translate(0, -4, -20), mix("#2f86b8", hour.hor, 0.12), look.material("water"), seed, 3)); else if (noFloor && !o.bare) { /* water is laid below; in the dark there is nothing to stand on */ } else if (!o.bare) { dress(fb, true); far.add(fb.build({ seed, shadow: false })); far.add(floor(true)); if (land?.sea) far.add(grounded(look, new THREE.PlaneGeometry(240, 80, 48, 16).rotateX(-Math.PI / 2).translate(0, 0.12, -88), mix("#2f86b8", hour.hor, 0.12), look.material("water"), seed, 3)); }
  else far.add(grounded(look, new THREE.PlaneGeometry(200, 180, 30, 27).rotateX(-Math.PI / 2).translate(0, -0.4, -20), o.bare.col, look.material(o.bare.wet ? "water" : "ground"), seed, 3));
  const add = (g: THREE.Object3D) => far.add(g), sk = new Bench(look, (h) => h), R = (s: string) => rand(seed, s), night = hour.dark > 0.5, starry = land?.sky === "stars", clear = !land || land.sky === "day" || land.sky === "clouds";
  const sun = items("sky").find((u) => u.part === (night ? "moon" : "sun")), sx = fin(sun?.x, 830), sy = fin(sun?.y, 270);
  if (hour.dull < 0.4 && clear && plan?.mods.air !== "moonless") { const g = new Bench(look, (h) => h); g.on("glow").ball(1, night ? "#fff0c0" : hour.low > 0.4 ? "#ffd070" : "#ffe98f"); const q = g.build({ size: 0.4 }); stand(q, sx, hour.low > 0.5 && !night ? Math.max(sy, 560) : sy, 180, night ? 0.82 : 0.92); q.scale.z *= 0.3; add(q); }
  if (night && hour.dull < 0.5) { const g = new Bench(look, (h) => h); for (let i = 0; i < 40; i++) { const p = at(R(`sx${i}`) * 1500 - 210, R(`sy${i}`) * 800 - 40, 170); g.on("glow").ball(0.16 + (i % 3) * 0.1, "#fff4cf", p[0], p[1], p[2]); } add(g.build({ size: 1, shadow: false })); }
  if (starry) { const g = new Bench(look, (h) => h); for (let i = 0; i < 150; i++) { const t = R(`st${i}`) * Math.PI * 2, y = R(`sy${i}`) ** 1.4 * 150, l = Math.sqrt(Math.max(400, 170 * 170 - y * y)); g.on("glow").ball(0.4 + (i % 4) * 0.2, i % 5 ? "#fff4cf" : "#bcd8ff", Math.sin(t) * l, y + (land?.on ? 2 : (i % 2 ? -1 : 0) * y * 2), MID - Math.cos(t) * l); } add(g.build({ size: 1, shadow: false })); }
  // (in space there is no way up and no north: what hangs there is before whatever eye looks, world3.tsx turns it to each set-up)
  const hung = new THREE.Group(); hung.name = "hung";
  for (const u of items("sky")) if (SET[u.part] && plan && L) { const b = new Bench(look); SET[u.part](b.on(), u, ctxOf(plan, L, "sky")); const g = b.build({ size: 0.4, seed, shadow: false }); stand(g, u.x, u.y, 165, 1.15 * fin(u.s, 1)); if (o.deep === "vacuum" && land?.on !== "ground") hung.add(g); else add(g); }
  if (hung.children.length) add(hung);
  if (land?.sky === "clouds") { const g = new Bench(look, (h) => h); for (let i = 0; i < 90; i++) { const t = R(`ka${i}`) * Math.PI * 2, l = 12 + R(`kl${i}`) * 80, r = 3 + R(`kr${i}`) * 5; g.on().ball(r, mix("#ffffff", hour.hor, R(`kc${i}`) * 0.3), Math.sin(t) * l, -9 - R(`ky${i}`) * 3, MID - Math.cos(t) * l, { sy: 0.55 }); } add(g.build({ size: 3, kind: "far", seed, shadow: false })); }
  const clouds = items("sky").filter((u) => u.part.startsWith("cloud")), cs = clouds.length ? clouds : land ? [] : set.backdrop && !night ? [{ x: 180, y: 330, s: 0.9 }, { x: 640, y: 250, s: 0.8 }, { x: 960, y: 480, s: 0.7 }] : [];
  // no cloud lies over the sun: one that would is moved past its nearer side
  const off = (u: { x?: number; y?: number; s?: number }) => { const x = fin(u.x), y = fin(u.y, 300), wide = 190 * fin(u.s, 1) + 110; return hour.dull < 0.4 && Math.abs(y - (hour.low > 0.5 && !night ? Math.max(sy, 560) : sy)) < 150 && Math.abs(x - sx) < wide ? sx + (x >= sx && sx < W - 260 ? wide : -wide) - x : 0; };
  cs.forEach((u, i) => { const ox = off(u), c = night ? mix("#5a6ab0", hour.top, 0.4) : hour.dull > 0.4 ? "#a9aebb" : mix("#ffffff", hour.hor, 0.25 + hour.low * 0.3); for (let j = 0; j < 5; j++) { const p = at(fin(u.x) + ox + (j - 2) * 62 * fin(u.s, 1), fin(u.y, 300) - (j % 2 ? 26 : 0) + R(`c${i}${j}`) * 14, 120), r = (0.62 + (j === 2 ? 0.5 : R(`q${i}${j}`) * 0.3)) * 3.4 * fin(u.s, 1); sk.on().ball(r * 0.62, c, p[0], p[1], p[2], { sy: 0.72, sz: 0.5 }); } });
  if (cs.length) add(sk.build({ size: 3.4, kind: "far", seed, shadow: false }));
  const paint = (k: number) => (h: string) => look.tint(mix(h, hour.hor, k * (1 - hour.dark * 0.6)), "far");
  // the horizon: rolling hills behind everything, then the plan's own strips, nearer than any far-off world would have them
  // (an eye right at the water looks under its edge: there it is deep, not sky)
  if (o.bare?.sea) { const m = new THREE.Mesh(new THREE.SphereGeometry(150, 40, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#123f60", side: THREE.BackSide, fog: false })); m.position.set(0, -0.4, MID); far.add(m); }
  if (o.ride?.region === "sky" || o.bare?.sea) return far;
  const hb = new Bench(look, paint(0.3)), green = plan ? mix(plan.pal.farA, plan.pal.leaf, 0.35) : "#7fb573"; if (land) { const top = land.hills === "mountains"; if (land.hills !== "none") for (let i = 0; i < 26; i++) { const t = (i / 26) * Math.PI * 2 + R(`hx${i}`) * 0.12, r = 13 + R(`hr${i}`) * 9, l = 80 + (i % 2) * 8, x = Math.sin(t) * l, z = MID - Math.cos(t) * l, c = shade(top ? mix(plan!.pal.farA, "#8f8a94", 0.5) : mix(col, "#8a7a68", 0.3), (R(`hs${i}`) - 0.5) * 0.2); if (top) { hb.on().cone(r, r * 1.7, c, x, -2, z); if (i % 2) hb.on().cone(r * 0.36, r * 0.64, "#f2f5fb", x, r * 1.7 * 0.65 - 2, z); } else hb.on().ball(r, c, x, -2.6, z, { sy: 0.5 }); } } else for (let i = 0; i < 26; i++) { const t = (i / 26) * Math.PI * 2 + R(`hx${i}`) * 0.12, r = 13 + R(`hr${i}`) * 7, l = 78 + (i % 2) * 7; hb.on().ball(r, shade(green, (R(`hs${i}`) - 0.5) * 0.2), Math.sin(t) * l, -2.6, MID - Math.cos(t) * l, { sy: 0.56 }); } add(hb.build({ size: 5, kind: "far", seed, shadow: false }));
  const strips = items("far").filter((u) => (land && /^(?:field_horizon|hills_low|sea_horizon|ship_rail)$/.test(u.part) ? false : FAR[u.part] ?? SET_FAR[u.part])), use: PartUse[] = strips.length || land ? strips : [{ part: /city|market/.test(set.backdrop) ? "skyline_dhaka" : "treeline_village", x: 540, y: 1240, s: 1, v: 0.4 }];
  if (plan && L) for (const u of use) { const f = u.part === "jungle_canopy" ? grove : SET_FAR[u.part] ?? TOWN_FAR[u.part] ?? FAR[u.part] ?? FAR.treeline_village; const b = new Bench(look, paint(0.12)); f(b.on(), u, ctxOf(plan, L, "far"), 150); const g = b.build({ size: 1.6, kind: "far", seed: Math.round(u.v * 90), shadow: false }); if (look.lite) coarser(g, 0.5); g.position.set(0, -0.4, Math.min(-64, -30 - (o.reach ?? 0) * 3.14 - 22)); g.scale.setScalar(0.86); add(g); ring(g, add); }
  else { const b = new Bench(look, paint(0.12)); for (let i = 0; i < 18; i++) b.on().ball(2.2 + R(`tr${i}`) * 2, i % 3 ? "#5fa652" : "#4a8f4c", -36 + i * 4.2 + R(`tx${i}`) * 2, 1.4, -62 - R(`tz${i}`) * 4, { sy: 0.9 }); const g = b.build({ size: 1.8, kind: "far", seed, shadow: false }); add(g); g.children.forEach((m) => (m as THREE.Mesh).geometry.translate(0, 0, 64)); g.position.z = -64; ring(g, add); }
  if (plan && L && !o.ride) {
    const put = (u: PartUse, layer: LayerName) => {
      const build = SET[u.part] ?? OWN[u.part] ?? TREES[u.part] ?? BUILT[u.part] ?? THINGS[u.part]; if (!build) return;
      const b = new Bench(look, layer === "mid" ? paint(0.1) : undefined), info = build(b.on(), u, ctxOf(plan, L, layer)), y = Math.max(FLOOR - 40, Math.min(FLOOR + 90, fin(u.y, 1290))), k = Math.min(1.1, fin(u.s, 1)) * (SET[u.part] ? 1 : /palm|bamboo|shimul/.test(u.part) ? 0.8 : TREES[u.part] && !/tufts|bush|reeds|kash|lotus|hyacinth/.test(u.part) ? (/banyan/.test(u.part) ? 0.3 : 0.42) : 1);
      if (layer === "mid") { const g = b.build({ size: 0.5, seed: Math.round(u.x) }); if (look.lite) coarser(g, 0.24); stand(g, u.x, y - 70, depthAt(y - 70), METRE * k); if (u.flip) g.scale.x *= -1; void info; add(g);
        // (nothing of the place stands on the field: it goes back behind the game, as wide of the middle as it looked)
        if (o.reach) { const z = Math.min(g.position.z, -30 - o.reach * 3.14 - 8 + R(`far${u.x}`) * 4), k = (z - 12) / (g.position.z - 12); g.position.set(g.position.x * k, g.position.y, z); }
        // from behind them these houses would stand between us and the people, and the far picture hangs behind everybody: they are not there then
        sides.push({ o: g, at: [0, 0, g.position.z + 1], n: [0, 0, 1] });
        // the lane goes on to both sides: the same houses and trees once more, seen from where we now stand
        if (beside.length < 8 && (!SET[u.part] || GOES_ON.test(u.part)) && !/boundary|fence|wall|bridge|jetty/.test(u.part)) beside.push(g); return; }
      // what stands among the people keeps to the sides
      const side = u.x < W / 2 ? Math.min(u.x, 90) : Math.max(u.x, W - 90), row = Math.max(FLOOR + 190, Math.min(fin(u.y, FLOOR + 240), FLOOR + 330)), g = b.build({ size: 0.4, seed: Math.round(u.x) }); stand(g, side, row, depthAt(row), 2.5 * k); if (u.flip) g.scale.x *= -1; g.userData.prop = true; near.add(g);
    }, beside: THREE.Object3D[] = [];
    // tea is combed over the slope in rows, from behind the people to the hills
    if (gid === "ground_tea") { const b = new Bench(look); /* (the nearest rows only at the sides: the people stand in the lane between them) */ for (let r = -6; r < 10; r++) for (let i = -10; i <= 10; i++) { const x = i * 2.3 * (1 + Math.max(0, r) * 0.14) + (r % 2) * 1.1, y = 0.3 + Math.max(0, r) * 0.45, z = MID - 3.4 - r * 4.2; if (r < -2 && Math.abs(x) < (r < -4 ? 7 : 11)) continue; const k = R(`tw${r}${i}`) * 0.25; b.on().ball(1.6 + k, mix(plan.pal.leaf, "#123a20", 0.6), x, y, z, { sy: 0.85 }); b.on().ball(1.25 + k, mix(plan.pal.leaf, "#1f6b34", i % 3 ? 0.45 : 0.2), x, y + 0.62, z, { sy: 0.7 }); } add(b.build({ size: 0.9, seed })); }
    for (const u of items("mid")) if (!FLOATING.has(u.part) || wetGround) put(u, "mid");
    for (const u of items("near")) if (!FLOATING.has(u.part) && !(u.part in OWN) && !o.placed.some((p) => u.x > p.x - 60 && u.x < p.x + p.w + 60)) put(u, "near");
    for (const side of [-1, 1] as const) {
      const w = new THREE.Group(); beside.forEach((g, i) => { if ((i % 2 ? 1 : -1) !== side && beside.length > 3) return; const q = g.clone(), a = Math.floor(i / (beside.length > 3 ? 2 : 1)); const z = -38 + a * 8.5 + R(`bz${i}`) * 2; /* (nearer to us than the people they stand further out: from behind, a house wall would be all there is) */ q.position.set(side * (17 + R(`bx${i}`) * 5 + Math.max(0, z + 28) * 1.1), g.position.y, z); q.rotation.y = -side * (1.35 + R(`br${i}`) * 0.3); w.add(q); });
      add(w); sides.push({ o: w, at: [side * 13, 0, MID], n: [-side, 0, 0] });
    }
  }
  if (!o.bare && !o.deep && (wetGround || fin(items("ground")[0]?.o?.surf, 0))) {
    const kind = optS(items("ground")[0], "kind", "river"), c = mix(plan?.pal.water ?? "#3f9cc4", kind === "sea" ? "#1f7ac0" : "#3f9cc4", 0.45), b = new Bench(look), sh = o.ride ? 1980 : 1240 + 150; const d0 = land ? -16 : depthAt(sh);
    for (const [bench, z0] of [[b, -108]] as const) { bench.on("water").add(new THREE.BoxGeometry(190, 0.3, -d0 - z0, 40, 1, 30), look.tint(mix(c, hour.hor, 0.12)), 0, -0.02, (z0 - d0) / 2); for (let i = 0; i < 40; i++) { const d = d0 + 0.6 + R(`wd${i}`) * 20; bench.on().ball(0.5 + R(`wl${i}`) * 0.6, mix(c, "#ffffff", 0.45), (R(`wx${i}`) - 0.5) * 30, 0.14, -d, { sy: 0.05, sz: 0.1 }); } }
    const w = b.build({ size: 1.4, seed, shadow: false }); near.add(w); far.add(w.clone());
  }
  return far;
}
/** the far strip (houses, a treeline) once more to the left, to the right and behind: nobody turns the camera into nothing */
function ring(g: THREE.Object3D, add: (o: THREE.Object3D) => void) { for (const [x, z, t, m] of [[-66, MID, 1.42, -1], [66, MID, -1.42, 1], [0, 34, Math.PI, 1]] as const) { const q = g.clone(); q.position.set(x, g.position.y, z); q.rotation.y = t; q.scale.x *= m; add(q); } }
/** the near ground grows out of the far one: every edge but the one behind the lens is see-through */
function fade(g: THREE.Group) {
  g.traverse((o) => { const m = o as THREE.Mesh; const c = m.geometry?.getAttribute("color") as THREE.BufferAttribute | undefined, p = m.geometry?.getAttribute("position") as THREE.BufferAttribute | undefined; if (!c || !p || c.itemSize !== 3) return;
    const a = new Float32Array(c.count * 4); for (let i = 0; i < c.count; i++) { a[i * 4] = c.getX(i); a[i * 4 + 1] = c.getY(i); a[i * 4 + 2] = c.getZ(i); a[i * 4 + 3] = Math.max(0, Math.min(1, (27 - Math.hypot(p.getX(i), Math.min(0, p.getZ(i) - MID))) / 5)); }
    m.geometry.setAttribute("color", new THREE.BufferAttribute(a, 4)); const mat = m.material as THREE.MeshStandardMaterial; m.material = faded(mat); m.castShadow = false; });
}
const fades = new WeakMap<THREE.Material, THREE.Material>();
const faded = (m: THREE.MeshStandardMaterial) => { let f = fades.get(m); if (!f) { f = m.clone(); f.transparent = true; f.onBeforeCompile = m.onBeforeCompile; const k = m.customProgramCacheKey(); f.customProgramCacheKey = () => `${k}|fade`; fades.set(m, f); } return f; };
/** a ship's deck under the people: boards from side to side, the rail along both of them and at the far end, the sea below */
function aboard(look: Look3, col: string, seed: number, rail: boolean): THREE.Group {
  const g = new THREE.Group(), X = 11, z0 = -46, z1 = 8, b = new Bench(look), m = b.on(); g.add(layFloor(look, "planks", col, seed, X, z0, z1, 2.2)); m.box(X * 2 + 0.6, 4, 0.5, "#8c2f2a", 0, -4, z0 - 0.2); for (const s of [-1, 1]) m.box(0.5, 4, z1 - z0, "#8c2f2a", s * (X + 0.2), -4, (z0 + z1) / 2);
  g.add(b.build({ seed })); if (!rail) return g;
  // (nearest the lens there is none: it would cross every face)
  const r = new Bench(look), q = r.on(), bar = (a: [number, number, number], c: [number, number, number]) => { for (const [y, t] of [[2.6, 0.13], [1.7, 0.07], [0.85, 0.07]]) q.stick([a[0], y, a[2]], [c[0], y, c[2]], t, "#f4f1e8"); };
  bar([-X, 0, z0], [X, 0, z0]); for (const s of [-1, 1]) { bar([s * X, 0, z0], [s * X, 0, -20]); for (let z = z0; z <= -20; z += 3.6) q.cyl(0.1, 0.12, 2.6, "#f4f1e8", s * X, 0, z); } for (let x = -X; x <= X; x += 2.75) q.cyl(0.1, 0.12, 2.6, "#f4f1e8", x, 0, z0); g.add(r.build({ seed })); return g;
}
/** what is behind a room whose nearest wall is away: the dark of the studio in the room's own colour, never a black hole */
/** what is round a room seen from outside or over its walls: the paint of its own walls going on, a shade deeper, never a grey nothing */
function beyond(h: Hour3, wall: string): THREE.Mesh { const c = shade(rich(wall, 0), -0.1 - h.dark * 0.55); return dome({ ...h, top: shade(mix(c, "#fff6e6", 0.3 * (1 - h.dark)), -0.02), hor: c }); }
/** a sky all round and overhead, painted by how high one looks; it goes where the eye goes (world3.tsx) */
function dome(h: Hour3): THREE.Mesh {
  const g = new THREE.SphereGeometry(300, 16, 18), p = g.getAttribute("position"), c = new Float32Array(p.count * 3), top = new THREE.Color(h.top), hor = new THREE.Color(h.hor), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const t = Math.max(0, Math.min(1, (p.getY(i) / 300 + 0.02) / 0.52)); k.copy(hor).lerp(top, Math.pow(t, 0.75)); c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.BackSide, depthWrite: false })); m.frustumCulled = false; m.userData.sky = true; return m;
}
