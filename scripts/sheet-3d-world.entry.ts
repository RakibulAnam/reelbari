/**
 * The browser half of scripts/sheet-3d-world.ts: bundled by esbuild and opened in Remotion's own headless Chrome.
 * It builds each case's 3D world from the very modules the 3D stage mounts (stage3d/place3, water3, crowd3, motion3,
 * events3), lights it the way World3D lights Toon World, frames it the way Stage3D frames a wide or a medium shot,
 * and hands back a PNG. Stand-in people are plain capsules (the real cast are canvas cards drawn by Stage3D).
 */
import * as THREE from "three";
import { placeFor } from "../src/remotion/place/plan";
import { RECIPE_IDS } from "../src/remotion/place/recipes";
import { placeLight } from "../src/remotion/place/light";
import { layoutSet, type SetPlan } from "../src/remotion/stage/catalog";
import { setMatrix3 } from "../src/remotion/stage3d/phase1";
import { placeWorld3, type Live3, type PlaceWorld3 } from "../src/remotion/stage3d/place3";
import { water3, enableWaterClipping } from "../src/remotion/stage3d/water3";
import { crowd3 } from "../src/remotion/stage3d/crowd3";
import { setMotion3 } from "../src/remotion/stage3d/motion3";
import { events3 } from "../src/remotion/stage3d/events3";
import type { Crowd, SetMotion, ShotEvent } from "../src/remotion/stage/types";

const W = 540, H = 960, FOV = 30, TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
enableWaterClipping(renderer);
document.body.appendChild(renderer.domElement);

type Cam = { look: [number, number, number]; height: number; az?: number; el?: number };
type Case = {
  name: string; label: string;
  recipe?: string; mods?: Record<string, unknown>; hour?: number;
  cam?: Cam; frame?: number; shotT?: number; sec?: number;
  people?: { x: number; z: number; y?: number }[];
  water?: unknown; crowds?: Crowd[]; motion?: SetMotion; events?: ShotEvent[]; layoutPlan?: Partial<SetPlan>;
};
const WIDE: Cam = { look: [0, 6.2, 2.6], height: 26, el: 0.1 };
const ROOMW: Cam = { look: [0, 6.2, 2.6], height: 23, el: 0.1 };
const MED: Cam = { look: [0, 4.2, 4.4], height: 12.6, el: 0.12 };
const trio = [{ x: -5, z: 4.4 }, { x: 0, z: 5.7 }, { x: 5, z: 4.9 }];

export const CASES: Case[] = [
  { name: "river", label: "river_ghat, morning: river, far bank, boat, jetty", recipe: "river", hour: 8.5, people: trio },
  { name: "river_high", label: "river_ghat from a high camera (the layout of the place)", recipe: "river", hour: 8.5, people: trio, cam: { look: [0, 2, -6], height: 46, el: 0.55 } },
  { name: "village", label: "village_yard: tin and mud houses, mango, betel palm", recipe: "village_yard", hour: 10, people: trio },
  { name: "street", label: "dhaka_street: road, kerb, shops, apartments, poles", recipe: "dhaka_street", hour: 16, people: trio },
  { name: "street_night", label: "dhaka_street at 21:30: windows and lamps glow", recipe: "dhaka_street", hour: 21.5, people: trio },
  { name: "bedroom", label: "bedroom_city: room box, grille window, almirah, fan", recipe: "bedroom_city", people: trio, cam: ROOMW },
  { name: "beach", label: "beach at golden hour: sand, surf, sea", recipe: "beach", hour: 17.4, people: trio },
  { name: "paddy", label: "field in hemonto (golden paddy), fog", recipe: "field", mods: { season: "hemonto", weather: "fog" }, hour: 7.5, people: trio },
  { name: "mosque", label: "mosque_yard, noon (drawn plainly, no writing)", recipe: "mosque_yard", hour: 12.5, people: trio },
  { name: "tea_stall", label: "tea_stall, evening rain", recipe: "tea_stall", mods: { weather: "rain" }, hour: 19, people: trio },
  { name: "flood", label: "room flood 0.3 + floats (pot, slipper, paper boat)", recipe: "bedroom_village", cam: ROOMW, frame: 40, people: trio, water: { level: 0.3, kind: "flood", floats: [{ kind: "pot" }, { kind: "slipper", x: 0.7 }, { kind: "paper boat", x: 0.4 }] } },
  { name: "wade", label: "river in front, level 0.3: people sink and are cut, rain rings", recipe: "village_path", hour: 9, mods: { weather: "rain" }, frame: 30, people: [{ x: -4, z: 4.2 }, { x: 0, z: 6.2 }, { x: 4.5, z: 7.2 }], water: { level: 0.3, kind: "river", place: "front", bank: 0.15 }, cam: { look: [0, 3.6, 5], height: 16, el: 0.14 } },
  { name: "under", label: "flood 0.5, camera under the surface: tinted", recipe: "bedroom_village", frame: 20, people: trio, water: { level: 0.5, kind: "flood" }, cam: { look: [0, 2.2, 5], height: 9, el: 0 } },
  { name: "split", label: "flood 0.5, camera at the waterline: split picture", recipe: "bedroom_village", frame: 20, people: trio, water: { level: 0.5, kind: "flood" }, cam: { look: [0, 5.9, 5], height: 11, el: 0 } },
  { name: "crowd_cheer", label: "60 villagers cheering (instanced cards, 1 draw call)", recipe: "school_yard", hour: 15, frame: 50, crowds: [{ id: "c1", kind: "people", pool: "village", count: 60, formation: "cluster", keys: [{ t: 0, state: "cheer" }] } as Crowd] },
  { name: "crowd_seated", label: "seated rows (waz-style), seen from behind", recipe: "village_yard", hour: 20, frame: 20, crowds: [{ id: "c2", kind: "people", pool: "worship", count: 48, posture: "sit_ground", formation: "rows", keys: [{ t: 0, state: "seated" }] } as Crowd] },
  { name: "crowd_walk", label: "market crowd walking + rickshaw stream", recipe: "bazaar", hour: 11, frame: 70, crowds: [{ id: "c3", kind: "people", pool: "market", count: 40, formation: "scatter", keys: [{ t: 0, state: "walk" }] } as Crowd, { id: "v1", kind: "vehicles", pool: "rickshaw", count: 6, formation: "lanes", keys: [{ t: 0, state: "walk" }] } as Crowd] },
  { name: "boat_roll", label: "nouka: setMotion roll 12 (world frame)", recipe: "nouka", hour: 16.5, frame: 30, people: trio, motion: { frame: "world", pivot: "keel", keys: [{ t: 0, roll: 12, pitch: 3 }] } },
  { name: "cabin_set", label: "launch_cabin, camera bolted (set frame): world tilts", recipe: "launch_cabin", frame: 30, people: trio, cam: ROOMW, motion: { frame: "set", pivot: "keel", keys: [{ t: 0, roll: 14 }] } },
  { name: "quake", label: "quake in a village (shake + dust)", recipe: "village_yard", hour: 13, frame: 40, sec: 4, people: trio, motion: { frame: "world", pivot: "keel", keys: [{ t: 0, shake: 0 }], events: [{ t: 0.05, kind: "quake" }] } },
  { name: "collapse", label: "collapse of a hut (instanced shards + dust)", recipe: "village_yard", hour: 11, shotT: 0.62, sec: 4, people: trio, layoutPlan: { pieces: [{ id: "hut1", kind: "hut", x: 300 }] }, events: [{ t: 0.3, kind: "collapse", on: "hut1", d: 0.5 }] },
  { name: "grow", label: "a banyan growing (trunk, branches, clumps)", recipe: "field", hour: 9, shotT: 0.75, sec: 4, people: [{ x: -5, z: 4.6 }], layoutPlan: { pieces: [{ id: "tree1", kind: "tree", x: 420 }] }, events: [{ t: 0.1, kind: "grow", on: "tree1", to: "banyan", d: 0.8 }] },
  { name: "transform", label: "transform_set village → city street (dissolve, half-way)", recipe: "village_yard", hour: 12, shotT: 0.5, people: trio, events: [{ t: 0.2, kind: "transform_set", to: "dhaka_street", style: "dissolve", d: 0.6 }] },
  { name: "transform_spread", label: "transform_set field → fairy_land (spread, 60%)", recipe: "field", hour: 18, shotT: 0.56, people: trio, events: [{ t: 0.2, kind: "transform_set", to: "fairy_land", style: "spread", d: 0.6 }] },
];
// every recipe, for a look at the whole library
export const RECIPE_CASES: Case[] = RECIPE_IDS.map((id) => ({ name: `r_${id}`, label: id, recipe: id, people: trio }));

function camOf(c: Cam): { pos: THREE.Vector3; look: THREE.Vector3 } {
  const look = new THREE.Vector3(...c.look), dist = c.height / 2 / TAN, az = c.az ?? 0, el = c.el ?? 0.1;
  return { pos: look.clone().addScaledVector(new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), dist), look };
}
function person(col: string): THREE.Group {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.8 }), skin = new THREE.MeshStandardMaterial({ color: "#c68b62", roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.75, 3.4, 4, 10), m); body.position.y = 2.45; body.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.72, 16, 12), skin); head.position.y = 5.6; head.castShadow = true;
  g.add(body, head);
  return g;
}

function render(c: Case): string {
  const scene = new THREE.Scene();
  const plan = placeFor(c.recipe ?? "village_yard", { seed: 7, timeOfDay: c.hour, ...(c.mods ?? {}) });
  const hour = c.hour ?? plan.mods.hour;
  const L = placeLight(plan, hour);
  const fps = 30, sec = c.sec ?? 4, frame = c.frame ?? Math.round((c.shotT ?? 0.3) * sec * fps), shotT = c.shotT ?? frame / (sec * fps);
  const lives: Live3[] = [];
  // the light: World3D's Toon World values, turned towards night by the place's darkness
  const room = !plan.outdoor, d = L.dark;
  const hemi = new THREE.HemisphereLight(new THREE.Color("#ffffff").lerp(new THREE.Color("#5b6bc0"), d), new THREE.Color(room ? "#b9a898" : "#9fb88a").lerp(new THREE.Color("#1a1c30"), d), 1.15 - (room ? -0.2 : 0.65) * d);
  const sun = new THREE.DirectionalLight(new THREE.Color(L.day.k > 0.15 ? "#ffb070" : "#fff4e0").lerp(new THREE.Color("#8f9dff"), d), 3.0 - 2.3 * d);
  sun.position.set(-7, 16, 14); sun.target.position.set(0, 2, 2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -8, near: 1, far: 70 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04;
  const set = new THREE.Group(); set.matrixAutoUpdate = false;
  scene.add(hemi, sun, sun.target, set);
  if (room) { const fill = new THREE.PointLight("#ffe6c0", 30, 26, 1.4); fill.position.set(0, 9, 5); set.add(fill); }
  scene.background = new THREE.Color(L.low);
  if (plan.outdoor) scene.fog = new THREE.Fog(L.low, 40 - 26 * L.wx.fog, 130 - 80 * L.wx.fog);
  const place = placeWorld3(plan, { hour });
  let world: THREE.Group = scene as unknown as THREE.Group;
  const motion = c.motion ? setMotion3(c.motion, { seed: 7, sec, place, outdoor: plan.outdoor }) : null;
  if (motion) { scene.add(motion.worldRoot); world = motion.worldRoot; set.add(motion.root); lives.push(motion); }
  if (place) { world.add(place.root); set.add(place.onSet); lives.push(place); }
  const people = (c.people ?? []).map((p, i) => { const g = person(["#3f6fb5", "#c0392b", "#27ae60"][i % 3]); g.position.set(p.x, p.y ?? 0, p.z); set.add(g); return g; });
  const water = c.water ? water3(c.water, { level: (c.water as { level?: number }).level, hint: { place: plan.outdoor ? "outdoor" : "room", backdrop: "river" }, seed: 7, rain: plan.mods.weather === "rain" ? 0.8 : 0, skyLow: L.low }) : null;
  if (water) { world.add(water.root); lives.push(water); }
  const layout = layoutSet({ place: plan.outdoor ? "outdoor" : "room", light: "day", wall: "#e9dcc0", floor: "#b98d5a", backdrop: "village", pieces: [], ...(c.layoutPlan ?? {}) } as SetPlan);
  const crowd = c.crowds ? crowd3(c.crowds, layout, 7, { fps, dur: sec * fps, outdoor: plan.outdoor }) : null;
  if (crowd) { set.add(crowd.root); lives.push(crowd); }
  const ev = c.events ? events3(c.events, { layout, seed: 7, sec, place, hour }) : null;
  if (ev) { set.add(ev.root); lives.push(ev); }
  const cm = camOf(c.cam ?? (room ? ROOMW : WIDE));
  const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.3, 1500);
  // Stage3D's camera also sees the no-ink layer (sky, cards, dust, the underwater tint)
  camera.layers.enable(3);
  camera.position.copy(cm.pos); camera.lookAt(cm.look); camera.updateMatrixWorld(true);
  for (const l of lives) l.update(frame, { camera, hour, shotT, sec, fps });
  if (motion) set.matrix.copy(setMatrix3(motion.now));
  set.matrixWorldNeedsUpdate = true; scene.updateMatrixWorld(true);
  // people in water: sink and cut at the waterline (the wiring agent does the same for the cast)
  // (a camera under the surface sees the bodies whole, so they are cut only from above)
  const under = water?.underwater(camera, frame)?.under;
  if (water) for (const g of people) { const cut = water.cutAt(g.position.x, g.position.z, frame); if (cut) { g.position.y -= cut.sink; if (!under) water.clip(g, cut.y); } }
  if (water) water.update(frame, { camera, shotT });
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL("image/png");
  const info = { place: place?.cost, notes: place?.notes?.slice(0, 4), water: water?.cost, crowd: crowd?.cost, members: crowd?.members };
  for (const l of lives) l.dispose();
  (window as unknown as { __info: unknown }).__info = info;
  return url;
}

const w = window as unknown as Record<string, unknown>;
w.__cases = CASES.map((c) => c.name);
w.__recipes = RECIPE_CASES.map((c) => c.name);
w.__labels = Object.fromEntries([...CASES, ...RECIPE_CASES].map((c) => [c.name, c.label]));
w.__render = (name: string) => { const c = [...CASES, ...RECIPE_CASES].find((x) => x.name === name); if (!c) return ""; try { return render(c); } catch (e) { return `error: ${(e as Error).stack ?? e}`; } };
w.__info = null;
w.__ready = true;
