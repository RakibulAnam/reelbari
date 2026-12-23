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
import { HOLES } from "./pieces3";
import { at, depthAt, stand, WALL } from "./space3";
import { TOWN, TOWN_FAR } from "./town3";

/**
 * THE PLACE ITSELF: a room (a wall cut open where its doors and windows are, a floor of tiles, planks or matting) or
 * the open air (a table top of ground with a painted sky, hills and houses behind it). Everything far is one still
 * picture (`far`), drawn once for a set and an hour; what is near people (`near`) stands in the scene with them and
 * takes their shadows. Built from the place plan the 2D styles use, so a bazaar has its stalls and a field its hay.
 */
export type Setting = { near: THREE.Group; far: THREE.Scene | null; sky: THREE.Mesh | null; hour: Hour3; seed: number };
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

const FLOORS: [RegExp, "tiles" | "planks" | "bricks" | "plain"][] = [[/wood|plank|deck|parquet/, "planks"], [/brick|cobble|paver/, "bricks"], [/mosaic|tile|marble|concrete|lino|cement/, "tiles"]];
/** a floor laid by hand: slabs side by side, no two quite the same colour */
function layFloor(b: Bench, kind: "tiles" | "planks" | "bricks" | "plain", col: string, seed: number, x: number, z0: number, z1: number) {
  const m = b.on("ground"), alt = shade(col, -0.13);
  m.add(new THREE.BoxGeometry(x * 2, 0.4, z1 - z0, 20, 1, 20), kind === "plain" ? col : shade(col, -0.34), 0, -0.24 - (kind === "plain" ? -0.04 : 0.02), (z0 + z1) / 2);
  if (kind === "plain") return;
  const [w, d] = kind === "planks" ? [5.2, 0.92] : kind === "bricks" ? [1.5, 0.78] : [1.7, 1.7]; let r = 0;
  for (let z = z1; z > z0; z -= d, r++) for (let i = 0, X = -x + (kind === "tiles" ? 0 : r % 2 ? -w / 2 : 0); X < x; X += w, i++) { const k = rand(seed, `t${r}.${i}`); m.box(w - 0.07, 0.2, d - 0.07, shade(kind === "tiles" ? ((r + i) % 2 ? col : alt) : col, (k - 0.5) * 0.14), X + w / 2, -0.17 + (k - 0.5) * 0.02, z - d / 2); }
}

/** the same place is the same place in every shot of the reel: its seed is the plan's, not the shot's */
const placeSeed = (o: Opts): number => (o.plan ? o.plan.seed % 9973 : o.set.wall.split("").reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7));
type Opts = { set: SetPlan; plan: PlacePlan | null; placed: readonly Placed[]; hour?: number; weatherK?: number; seed: number; out: boolean; lamp?: boolean; dark: number; look: Look3; weather?: string; /** travelling: only the ground and what is far; the roadside goes by itself (rides3.ts) */ ride?: { region: Region; water: boolean } };
export function setting3(o: Opts): Setting {
  const { set, plan } = o, indoor = o.ride ? false : plan ? !plan.outdoor : set.place === "room", L: PlaceLight | null = plan ? placeLight(o.weather ? { mods: { ...plan.mods, weather: o.weather as typeof plan.mods.weather } } : plan, o.hour ?? plan.mods.hour, o.weatherK) : null;
  const evening = set.light === "evening" ? 1 : 0, h = o.hour ?? plan?.mods.hour ?? 12, low = L ? Math.max(0, 1 - Math.abs(h - 17.9) / 2.2, 1 - Math.abs(h - 6.3) / 1.4) : evening, dark = indoor ? Math.max(o.dark, set.light === "lit" || (L?.lit ?? false) ? 0.7 : 0) : L ? Math.max(L.dark, o.dark * 0.8) : o.dark;
  const hour: Hour3 = { dark: Math.min(1, dark), low: Math.min(1, low), indoor, top: L?.top ?? (o.dark > 0.5 ? "#18235c" : evening ? "#e58a63" : "#5db2ee"), hor: L?.low ?? (o.dark > 0.5 ? "#34458f" : evening ? "#ffd29a" : "#d3eefa"), dull: L ? Math.min(1, L.wx.grey + L.wx.fog * 0.5) : 0, out: o.out, ...(o.lamp ? { lamp: true } : {}) };
  const near = new THREE.Group();
  return indoor ? { near: room(o, L, near, hour), far: null, sky: null, hour, seed: o.seed } : { near, far: outdoors(o, L, near, hour), sky: sky(hour), hour, seed: o.seed };
}

const ctxOf = (plan: PlacePlan, L: PlaceLight, layer: LayerName): BCtx => ({ plan, L, layer, night: L.lit, frame: 0 });
function room(o: Opts, L: PlaceLight | null, near: THREE.Group, hour: Hour3): THREE.Group {
  const { plan, set, look } = o, seed = placeSeed(o), items = (n: LayerName) => plan?.layers.find((l) => l.name === n)?.items ?? [], wUse = items("far").find((u) => WALLS[u.part]);
  const wall = plan && L && wUse ? mix(WALLS[wUse.part](ctxOf(plan, L, "far"), wUse), set.wall || plan.pal.wall, 0.25) : set.wall, fUse = items("ground")[0]?.part ?? "", kind = FLOORS.find(([re]) => re.test(fUse))?.[1] ?? "tiles", floor = plan ? mix(plan.pal.floor, set.floor, 0.5) : set.floor;
  const b = new Bench(look), px = (x: number) => ((x - W / 2) * WALL) / 3000, py = (y: number) => at(0, y, WALL)[1];
  const holes = o.placed.filter((p) => HOLES[p.kind]).map((p) => { const [x, y, w, h] = HOLES[p.kind], x0 = p.x + (p.flip ? p.w - x - w : x); return { x0: px(x0), x1: px(x0 + w), y0: py(FLOOR + y + h) < 0.1 ? -0.3 : py(FLOOR + y + h), y1: py(FLOOR + y) }; });
  const warm = rich(wall, seed); wallWith(b, warm, holes, -14, 14, -0.3, 22, WALL);
  // the skirting board, a picture rail, and the ceiling's edge
  const cut = (y: number, h: number, t: number, col: string) => { let x = -14; for (const q of [...holes.filter((g) => g.y0 < y && g.y1 > y).sort((a, c) => a.x0 - c.x0), { x0: 14, x1: 14 }]) { if (q.x0 - x > 0.05) b.on().box(q.x0 - x, h, t, col, (q.x0 + x) / 2, y, -WALL + t / 2 - 0.05); x = q.x1; } };
  cut(0, 0.46, 0.24, shade(floor, -0.3)); cut(py(330), 0.16, 0.18, shade(warm, -0.16));
  layFloor(b, kind, rich(floor, seed + 2), seed, 13, -WALL - 0.2, -14);
  near.add(b.build({ seed }));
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
  for (const u of extra) { const q = new Bench(look); OWN[u.part](q.on(), u, plan && L ? ctxOf(plan, L, "mid") : (null as never)); const g = q.build({ size: 0.36, seed: 5 }); stand(g, u.x, u.y, WALL - 0.7, 1); near.add(g); }
  if (plan && L) for (const u0 of [...items("mid"), ...items("near")]) {
    const u = free(u0), open = OPENINGS[u.part], hung = hasOwn(OPENINGS, u.part) || ON_WALL.has(u.part) || fin(u.y, FLOOR) < FLOOR - 40, half = hung ? 110 : 150; if ((hung ? wallBusy : busy).some(([a, c]) => u.x + half > a && u.x - half < c)) continue;
    // nothing hangs over what already hangs there: a lamp is not nailed across a notice board
    if (hung) { const c = [u.x, u.y] as const; if (up.some(([x, y]) => Math.abs(x - c[0]) < 190 && Math.abs(y - c[1]) < 230)) continue; up.push(c); }
    const q = new Bench(look), pane = new Bench(look, (h) => h), build = hasOwn(OPENINGS, u.part) ? null : OWN[u.part] ?? THINGS[u.part] ?? BUILT[u.part] ?? TREES[u.part]; if (!hasOwn(OPENINGS, u.part) && !build) continue;
    if (hasOwn(OPENINGS, u.part)) open(q.on(), u, ctxOf(plan, L, "mid"), pane.on("glow")); else build!(q.on(), u, ctxOf(plan, L, "mid"));
    const g = q.build({ size: 0.36, seed: Math.round(u.x) }); if (hung && !build) { const sky = pane.on("glow").geometry(); if (sky) { paneSky(sky, hour); g.add(new THREE.Mesh(sky, look.material("glow"))); } }
    // a lamp that is out does not shine
    if (hour.out && /tube_light|bulb|lamp|pendant|chandelier/.test(u.part)) { const lit = look.material("glow"), off = look.material("matte"); g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.material === lit) m.material = off; }); }
    const s = fin(u.s, 1) * 2.7 * (hung ? 0.86 : 1); if (hung) stand(g, u.x, u.y, WALL - 0.12, s); else stand(g, u.x, Math.max(FLOOR + 30, Math.min(u.y, FLOOR + 110)), depthAt(Math.max(FLOOR + 30, Math.min(u.y, FLOOR + 110))), s * 0.9);
    // a wide shelf ends where the door or the window beside it begins
    if (u.part === "shelf_wall") { const wide = 1.08 * s * (3000 / WALL), l = Math.max(30, ...wallBusy.filter(([, c]) => c <= u.x + 60).map(([, c]) => c)), r = Math.min(W - 30, ...wallBusy.filter(([a]) => a >= u.x - 60).map(([a]) => a)), k = Math.min(1, (r - l) / (2 * wide)); g.scale.x *= k; g.position.x = at(Math.max(l + wide * k, Math.min(r - wide * k, u.x)), u.y, WALL - 0.12)[0]; }
    if (u.flip) g.scale.x *= -1; near.add(g);
  }
  return near;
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

const GROUND: [RegExp, string | null, "tiles" | "planks" | "bricks" | "plain", string][] = [[/road|asphalt/, "#6d6a78", "plain", "none"], [/roof/, "#b3aa9e", "tiles", "none"], [/brick|paver|cobble/, null, "bricks", "none"], [/tile|marble|plaza|cement|concrete|platform/, "#c9b79a", "tiles", "none"], [/sand|beach|desert/, "#e6c27e", "plain", "stones"], [/mud|uthan|path|earth|dirt/, "#c08a52", "plain", "tufts"], [/snow/, "#eef2fa", "plain", "stones"], [/paddy|grass|field|tea/, null, "plain", "grass"]];
function outdoors(o: Opts, L: PlaceLight | null, near: THREE.Group, hour: Hour3): THREE.Scene {
  const { plan, set, look } = o, seed = placeSeed(o), items = (n: LayerName) => plan?.layers.find((l) => l.name === n)?.items ?? [], gid = items("ground")[0]?.part ?? (/city|market/.test(set.backdrop) ? "ground_brick" : "ground_grass"), rule = o.ride ? GROUND[GROUND.length - 1] : GROUND.find(([re]) => re.test(gid)) ?? GROUND[GROUND.length - 1];
  const leaf = plan?.pal.leaf ?? "#6fae4e", base = rule[1] ?? (rule[2] === "bricks" ? plan?.pal.brick ?? "#b8674a" : mix(leaf, "#b6c94f", 0.35)), wetGround = o.ride ? o.ride.water : /water|flood/.test(gid), col = o.ride ? REGION_GROUND[o.ride.region] : wetGround ? mix(plan?.pal.ground ?? "#b98a54", "#c08a52", 0.5) : mix(base, set.floor, 0.18);
  const dress = (b: Bench, far: boolean) => {
    layFloor(b, rule[2], col, seed, far ? 40 : 14, far ? -62 : -46, -14); const m = b.on(), R = (s: string) => rand(seed, s);
    if (rule[3] !== "none" && !(o.ride && !far)) for (let i = 0; i < (far ? 60 : 34); i++) {
      const d = far ? 34 + R(`d${i}`) * 24 : 22 + R(`d${i}`) * 18, x = (R(`x${i}`) - 0.5) * (far ? 34 : 20) * (d / 30); if (!far && Math.abs(x) < 4.6 * (d / 30) && R(`m${i}`) < 0.6) continue;
      if (rule[3] === "stones" || R(`k${i}`) < 0.2) m.ball(0.12 + R(`r${i}`) * 0.14, mix("#a89a86", col, 0.3), x, 0.03, -d, { sy: 0.6 });
      else for (let j = 0; j < 4; j++) m.cone(0.07, 0.34 + R(`h${i}${j}`) * 0.3, j % 2 ? shade(leaf, 0.12) : leaf, x + (j - 1.5) * 0.1, -0.02, -d + (j % 2) * 0.1, { rz: (1.5 - j) * 0.24 });
    }
  };
  const nb = new Bench(look); dress(nb, false); const ng = nb.build({ seed }); fade(ng); near.add(ng);
  // ── the far picture ──
  const far = new THREE.Scene(), fb = new Bench(look); dress(fb, true); far.add(fb.build({ seed, shadow: false }));
  const add = (g: THREE.Object3D) => far.add(g), sk = new Bench(look, (h) => h), R = (s: string) => rand(seed, s), night = hour.dark > 0.5;
  const sun = items("sky").find((u) => u.part === (night ? "moon" : "sun")), sx = fin(sun?.x, 830), sy = fin(sun?.y, 270);
  if (hour.dull < 0.4) { const g = new Bench(look, (h) => h); g.on("glow").ball(1, night ? "#fff0c0" : hour.low > 0.4 ? "#ffd070" : "#ffe98f"); const q = g.build({ size: 0.4 }); stand(q, sx, hour.low > 0.5 && !night ? Math.max(sy, 560) : sy, 180, night ? 0.82 : 0.92); q.scale.z *= 0.3; add(q); }
  if (night && hour.dull < 0.5) { const g = new Bench(look, (h) => h); for (let i = 0; i < 40; i++) { const p = at(R(`sx${i}`) * 1500 - 210, R(`sy${i}`) * 800 - 40, 170); g.on("glow").ball(0.16 + (i % 3) * 0.1, "#fff4cf", p[0], p[1], p[2]); } add(g.build({ size: 1, shadow: false })); }
  const clouds = items("sky").filter((u) => u.part.startsWith("cloud")), cs = clouds.length ? clouds : set.backdrop && !night ? [{ x: 180, y: 330, s: 0.9 }, { x: 640, y: 250, s: 0.8 }, { x: 960, y: 480, s: 0.7 }] : [];
  // no cloud lies over the sun: one that would is moved past its nearer side
  const off = (u: { x?: number; y?: number; s?: number }) => { const x = fin(u.x), y = fin(u.y, 300), wide = 190 * fin(u.s, 1) + 110; return hour.dull < 0.4 && Math.abs(y - (hour.low > 0.5 && !night ? Math.max(sy, 560) : sy)) < 150 && Math.abs(x - sx) < wide ? sx + (x >= sx && sx < W - 260 ? wide : -wide) - x : 0; };
  cs.forEach((u, i) => { const ox = off(u), c = night ? mix("#5a6ab0", hour.top, 0.4) : hour.dull > 0.4 ? "#a9aebb" : mix("#ffffff", hour.hor, 0.25 + hour.low * 0.3); for (let j = 0; j < 5; j++) { const p = at(fin(u.x) + ox + (j - 2) * 62 * fin(u.s, 1), fin(u.y, 300) - (j % 2 ? 26 : 0) + R(`c${i}${j}`) * 14, 120), r = (0.62 + (j === 2 ? 0.5 : R(`q${i}${j}`) * 0.3)) * 3.4 * fin(u.s, 1); sk.on().ball(r * 0.62, c, p[0], p[1], p[2], { sy: 0.72, sz: 0.5 }); } });
  if (cs.length) add(sk.build({ size: 3.4, kind: "far", seed, shadow: false }));
  const paint = (k: number) => (h: string) => look.tint(mix(h, hour.hor, k * (1 - hour.dark * 0.6)), "far");
  // the horizon: rolling hills behind everything, then the plan's own strips, nearer than any far-off world would have them
  if (o.ride?.region === "sky") return far;
  const hb = new Bench(look, paint(0.3)), green = plan ? mix(plan.pal.farA, plan.pal.leaf, 0.35) : "#7fb573"; for (let i = 0; i < 7; i++) { const x = -42 + i * 14 + R(`hx${i}`) * 5, r = 9 + R(`hr${i}`) * 5; hb.on().ball(r, shade(green, (R(`hs${i}`) - 0.5) * 0.2), x, -2.6, -84 - (i % 2) * 6, { sy: 0.62, sz: 0.5 }); } add(hb.build({ size: 5, kind: "far", seed, shadow: false }));
  const strips = items("far").filter((u) => FAR[u.part]), use: PartUse[] = strips.length ? strips : [{ part: /city|market/.test(set.backdrop) ? "skyline_dhaka" : "treeline_village", x: 540, y: 1240, s: 1, v: 0.4 }];
  if (plan && L) for (const u of use) { const f = u.part === "jungle_canopy" ? grove : TOWN_FAR[u.part] ?? FAR[u.part] ?? FAR.treeline_village; const b = new Bench(look, paint(0.12)); f(b.on(), u, ctxOf(plan, L, "far"), 150); const g = b.build({ size: 1.6, kind: "far", seed: Math.round(u.v * 90), shadow: false }); g.position.set(0, -0.4, -64); g.scale.setScalar(0.86); add(g); }
  else { const b = new Bench(look, paint(0.12)); for (let i = 0; i < 18; i++) b.on().ball(2.2 + R(`tr${i}`) * 2, i % 3 ? "#5fa652" : "#4a8f4c", -36 + i * 4.2 + R(`tx${i}`) * 2, 1.4, -62 - R(`tz${i}`) * 4, { sy: 0.9 }); add(b.build({ size: 1.8, kind: "far", seed, shadow: false })); }
  if (plan && L && !o.ride) {
    const put = (u: PartUse, layer: LayerName) => {
      const build = OWN[u.part] ?? TREES[u.part] ?? BUILT[u.part] ?? THINGS[u.part]; if (!build) return;
      const b = new Bench(look, layer === "mid" ? paint(0.1) : undefined), info = build(b.on(), u, ctxOf(plan, L, layer)), y = Math.max(FLOOR - 40, Math.min(FLOOR + 90, fin(u.y, 1290))), k = Math.min(1.1, fin(u.s, 1)) * (/palm|bamboo|shimul/.test(u.part) ? 0.8 : TREES[u.part] && !/tufts|bush|reeds|kash|lotus|hyacinth/.test(u.part) ? (/banyan/.test(u.part) ? 0.3 : 0.42) : 1);
      if (layer === "mid") { const g = b.build({ size: 0.5, seed: Math.round(u.x) }); stand(g, u.x, y - 70, depthAt(y - 70), METRE * k); if (u.flip) g.scale.x *= -1; void info; add(g); return; }
      // what stands among the people keeps to the sides
      const side = u.x < W / 2 ? Math.min(u.x, 90) : Math.max(u.x, W - 90), row = Math.max(FLOOR + 190, Math.min(fin(u.y, FLOOR + 240), FLOOR + 330)), g = b.build({ size: 0.4, seed: Math.round(u.x) }); stand(g, side, row, depthAt(row), 2.5 * k); if (u.flip) g.scale.x *= -1; near.add(g);
    };
    for (const u of items("mid")) if (!FLOATING.has(u.part) || wetGround) put(u, "mid");
    for (const u of items("near")) if (!FLOATING.has(u.part) && !(u.part in OWN) && !o.placed.some((p) => u.x > p.x - 60 && u.x < p.x + p.w + 60)) put(u, "near");
  }
  if (wetGround || fin(items("ground")[0]?.o?.surf, 0)) {
    const kind = optS(items("ground")[0], "kind", "river"), c = mix(plan?.pal.water ?? "#3f9cc4", kind === "sea" ? "#1f7ac0" : "#3f9cc4", 0.45), b = new Bench(look), sh = o.ride ? 1980 : 1240 + 150; const d0 = depthAt(sh);
    for (const [bench, z0] of [[b, o.ride ? -44 : -62]] as const) { bench.on("water").add(new THREE.BoxGeometry(80, 0.3, -d0 - z0, 40, 1, 30), look.tint(mix(c, hour.hor, 0.12)), 0, -0.02, (z0 - d0) / 2); for (let i = 0; i < 40; i++) { const d = d0 + 0.6 + R(`wd${i}`) * 20; bench.on().ball(0.5 + R(`wl${i}`) * 0.6, mix(c, "#ffffff", 0.45), (R(`wx${i}`) - 0.5) * 30, 0.14, -d, { sy: 0.05, sz: 0.1 }); } }
    const w = b.build({ size: 1.4, seed, shadow: false }); near.add(w); far.add(w.clone());
  }
  return far;
}
/** the near ground grows out of the far one: its far edge is see-through */
function fade(g: THREE.Group) {
  g.traverse((o) => { const m = o as THREE.Mesh; const c = m.geometry?.getAttribute("color") as THREE.BufferAttribute | undefined, p = m.geometry?.getAttribute("position") as THREE.BufferAttribute | undefined; if (!c || !p || c.itemSize !== 3) return;
    const a = new Float32Array(c.count * 4); for (let i = 0; i < c.count; i++) { a[i * 4] = c.getX(i); a[i * 4 + 1] = c.getY(i); a[i * 4 + 2] = c.getZ(i); a[i * 4 + 3] = Math.max(0, Math.min(1, (p.getZ(i) + 44) / 4)); }
    m.geometry.setAttribute("color", new THREE.BufferAttribute(a, 4)); const mat = m.material as THREE.MeshStandardMaterial; m.material = faded(mat); m.castShadow = false; });
}
const fades = new WeakMap<THREE.Material, THREE.Material>();
const faded = (m: THREE.MeshStandardMaterial) => { let f = fades.get(m); if (!f) { f = m.clone(); f.transparent = true; f.onBeforeCompile = m.onBeforeCompile; const k = m.customProgramCacheKey(); f.customProgramCacheKey = () => `${k}|fade`; fades.set(m, f); } return f; };
/** the painted sky */
function sky(h: Hour3): THREE.Mesh {
  const g = new THREE.PlaneGeometry(400, 260, 1, 24), p = g.getAttribute("position"), c = new Float32Array(p.count * 3), top = new THREE.Color(h.top), hor = new THREE.Color(h.hor), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 100, t = Math.max(0, Math.min(1, (y - at(0, 1000, 230)[1]) / (at(0, 0, 230)[1] - at(0, 1000, 230)[1]))); k.copy(hor).lerp(top, Math.pow(t, 0.8)); c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); m.position.set(0, 100, -230); return m;
}
