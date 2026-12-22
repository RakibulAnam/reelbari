import * as THREE from "three";
import { FONT_STACK } from "../fonts";
import type { Character, Thing } from "../schema";
import { FLOOR, type Layout, type Placed, type SetPlan, type Spot } from "../stage/catalog";
import type { ActorNow } from "../stage/play";
import { easeInOut } from "../stage/play";
import { solve } from "../stage/rig";
import { scatterCard, thingCard } from "./flat";
import { ActorCard, type CardTier } from "./toon/card";
import { Creature3, creatureLikeFromPlan } from "./creature3";
import { creaturePlanOfThing } from "../creature/stagewire";
import { cloudSprite, facadeMat, labelPlane, skyTexture, type Kit } from "./kit";
import { BIG, builtGroup, builtSpot, place3 } from "./built3";
import { frameOf } from "../stage/catalog";

/**
 * The 3D stage's world: the same sets, spots and poses as the 2D stage, built as solid things. One unit is
 * 100 stage pixels; x runs across the stage (0 in the middle), y is up, z comes from the back wall (0)
 * towards the camera. Pieces stand against the back wall; people act on the floor in front of them.
 */
const U = 100;
/** how big a person is built (the rig's joints are in stage pixels) */
export const S = 1.2;
export const SEAT = 1.45;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ───────────── where spots are in depth ─────────────
export const ROAD = 3.2;
/** The 3D stage is wider than the flat one: pieces keep their own size, and the room between them grows. */
export const SPREAD = 1.45;
/** A stage x as a world x. Something that belongs to a piece (a spot on it, its mark) keeps its place on the piece. */
export function x3(px: number, layout?: Layout, owner?: string): number {
  const p = owner && layout ? layout.placed.find((q) => q.id === owner) : undefined;
  if (!p) return ((px - 540) * SPREAD) / U;
  const c = p.x + p.w / 2;
  // a designed piece is kept whole inside a wide shot, however far out the wider stage would push it
  const lim = p.build ? Math.max(0, 630 - (p.w * BIG) / 2) : Infinity;
  return (Math.max(-lim, Math.min(lim, (c - 540) * SPREAD)) + (px - c) * (p.build ? BIG : 1)) / U;
}
export function spot3(name: string, sp: Spot, layout?: Layout): THREE.Vector3 {
  const x = x3(sp.x, layout, name.includes(".") ? name.split(".")[0] : undefined);
  // a piece designed for this script says itself how high its seat is and how deep it stands
  const made = name.includes(".") && layout ? layout.placed.find((q) => q.id === name.split(".")[0])?.build : undefined;
  const own = made && !name.endsWith(".front") ? builtSpot(made, name, sp.kind) : null;
  // up on a table, a branch or a roof (the stage's own raised spots): as high as the flat stage puts them
  if (/\.(?:top|branch2?|roof)$/.test(name)) return V(x, Math.max(0.6, (1610 - sp.y) / U), /branch/.test(name) ? 3.4 : 1.7); // (a branch: in front of the leaves)
  if (own) return V(x, own.y, own.z);
  // a free place on the floor ("@x,y"): further down the picture is nearer
  if (name.startsWith("@") && !sp.ground) return V(x, 0, Math.max(2.4, Math.min(5.7, 4.4 + (sp.y - 1610) / 75)));
  if (sp.kind === "lie") return V(x, SEAT, 1.45);
  // on a mat or a rug on the floor, cross-legged
  if (sp.ground) return V(x, 0, 4.3);
  // a rickshaw stands out on the road, in front of whatever lines the back
  if (name.endsWith(".driver")) return V(x, 2.5, 1.5 + ROAD);
  if (name.endsWith(".seat")) return V(x, SEAT, 1.5 + ROAD);
  if (sp.kind === "sit") return V(x, SEAT, 1.5);
  if (name.endsWith(".outside")) return V(x > 0 ? x - 2.6 : x + 2.6, 0, -2.4);
  if (name.endsWith(".in")) return V(x, 0, 0.5);
  if (name.endsWith(".behind")) return V(x, 0, 0.55);
  // people on the floor stand at different depths, so heads never line up shoulder to shoulder
  if (name.endsWith(".front")) return V(x, 0, 3.9);
  if (name === "left") return V(x, 0, 4.4);
  if (name === "right") return V(x, 0, 4.9);
  if (name === "center") return V(x, 0, 5.7);
  if (name.startsWith("back")) return V(x, 0, 2.7);
  return V(x, 0, 4.4);
}
/** An actor's place, and which way they are turned (radians about the vertical). */
export function actor3(a: ActorNow, layout: Layout): { pos: THREE.Vector3; yaw: number } {
  const to = spot3(a.spot, layout.spots[a.spot], layout);
  const from = a.from && layout.spots[a.from] ? spot3(a.from, layout.spots[a.from], layout) : to;
  const t = a.walking ? a.moveT : easeInOut(a.moveT);
  const pos = from.clone().lerp(to, a.moveT >= 1 ? 1 : t);
  // a walk up onto a seat (a rickshaw's saddle) goes along the ground and climbs at the end, not through the air
  if (a.walking && a.moveT < 1 && to.y > from.y + 0.5) { const u = a.moveT < 0.75 ? 0 : (a.moveT - 0.75) / 0.25; pos.y = from.y + (to.y - from.y) * u; }
  // on a ride the stage has already seated them on the carrier (ride3.ts): the camera and the effects see them there
  if (a.pos3) return { pos: new THREE.Vector3(a.pos3.x, a.pos3.y, a.pos3.z), yaw: a.face > 0 ? -0.95 : Math.PI + 0.95 };
  const lying = a.pose.lean < -45;
  // people turn well towards the camera, so a face is a face and not a profile
  let yaw = lying ? (a.face > 0 ? -0.25 : Math.PI + 0.25) : a.face > 0 ? -0.95 : Math.PI + 0.95;
  if (a.walking) { const d = to.clone().sub(from); if (d.lengthSq() > 0.01) yaw = Math.atan2(-d.z, d.x); }
  // going up with a piece that takes off, or flying by themselves
  if (a.lift) pos.add(lift3(a.lift));
  return { pos, yaw };
}
/** Where a set piece's middle is in the world, before anything happens to it (for effects drawn at it). */
export function piece3(id: string, layout: Layout, targets?: Set<string>): THREE.Vector3 | null {
  const p = layout.placed.find((q) => q.id === id), m = layout.marks[id];
  if (!p || !m) return null;
  const x = x3(p.x + p.w / 2, layout, p.build ? p.id : undefined);
  const z = p.kind === "thing" ? (targets?.has(id) ? 3.2 : 1.4) + 0.3 : p.kind === "rickshaw" ? ROAD + 1.5 : p.def.row === "wall" ? 0.2 : 1.2;
  return V(x, Math.max(1.2, (FLOOR - m.y) / 100), z);
}
/** A lift (stage px across and up) as a move in the world. */
export const lift3 = (l: { dx: number; dy: number }) => V((l.dx * SPREAD) / U, (l.dy / U) * 1.15, 0);
/** A rig joint (stage pixels, facing right, y down) as a point in the actor's own space. */
const J = (p: { x: number; y: number }, z = 0) => V((p.x / U) * S, (-p.y / U) * S, z);
export function head3(a: ActorNow, layout: Layout, things: Map<string, Thing>, flatPeople = false): THREE.Vector3 {
  const { pos, yaw } = actor3(a, layout);
  const th = things.get(a.who);
  if (th) return pos.clone().add(V(0, (th.height ?? 1) * 6.9 * 0.78, 0));
  const h = J(solve(a.pose).head);
  return (flatPeople ? V(h.x * a.face, h.y, 0) : h.applyAxisAngle(V(0, 1, 0), yaw)).add(pos);
}
/** Any joint of the rig (a hand, the chest) in the world, the way head3 finds the head. */
export function joint3(a: ActorNow, layout: Layout, things: Map<string, Thing>, key: "haN" | "chest" | "hip" | "head", flatPeople = false): THREE.Vector3 {
  const { pos, yaw } = actor3(a, layout);
  const th = things.get(a.who);
  if (th) return pos.clone().add(V(0, (th.height ?? 1) * 6.9 * (key === "head" ? 0.78 : 0.45), 0));
  const h = J(solve(a.pose)[key], key === "haN" ? 0.25 : 0);
  return (flatPeople ? V(h.x * a.face, h.y, h.z) : h.applyAxisAngle(V(0, 1, 0), yaw)).add(pos);
}

// ───────────── set pieces ─────────────
type Built = { g: THREE.Group; update?: (st: Record<string, number>, frame: number, dark: boolean) => void };
type Ctx = { k: Kit; p: Placed; m: number; night: boolean; dark: boolean };
const put = (g: THREE.Group, o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
const WOOD = "#8e5d3c", WOOD_D = "#6e4630", WOOD_L = "#a9744c", GOLD = "#f2c94c";

function doorLeaf(k: Kit, g: THREE.Group, x: number, w: number, h: number, color: string, z = 0): Built["update"] {
  const pivot = new THREE.Group();
  pivot.position.set(x + w / 2, 0, z);
  put(pivot, k.box(w, h, 0.16, color, { r: 0.05 }), -w / 2, h / 2, 0);
  put(pivot, k.box(w * 0.66, h * 0.32, 0.05, WOOD_D, { r: 0.05 }), -w / 2, h * 0.72, 0.1);
  put(pivot, k.box(w * 0.66, h * 0.36, 0.05, WOOD_D, { r: 0.05 }), -w / 2, h * 0.28, 0.1);
  put(pivot, k.ball(0.13, GOLD), -w + 0.28, h * 0.48, 0.2);
  g.add(pivot);
  // the hallway beyond: a warm wall that glows when the door is open
  const hall = new THREE.Mesh(new THREE.PlaneGeometry(w + 3, h + 1), new THREE.MeshBasicMaterial({ color: "#2a2018" }));
  hall.position.set(x, h / 2, z - 3.2);
  g.add(hall);
  const light = new THREE.PointLight("#ffd28a", 0, 22, 1.4);
  light.position.set(x, h * 0.62, z - 1.4);
  // the light that comes through the doorway also falls on whoever faces it
  const spill = new THREE.PointLight("#ffe2b0", 0, 26, 1.3);
  spill.position.set(x - 1.5, h * 0.7, z + 6);
  g.add(light, spill);
  return (st, frame, dark) => {
    const open = st.open ?? 0;
    pivot.rotation.y = open * 1.75 + Math.sin(frame * 2.6) * 0.035 * (st.knock ?? 0);
    (hall.material as THREE.MeshBasicMaterial).color.set(open > 0.05 ? "#ffe2a0" : "#2a2018");
    light.intensity = open * (dark ? 90 : 14);
    spill.intensity = open * (dark ? 55 : 0);
  };
}

const PIECE3: Record<string, (c: Ctx) => Built> = {
  window: ({ k, night }) => {
    const g = new THREE.Group(), y = 7.2;
    put(g, k.box(4.0, 4.8, 0.2, "#7d4a3b"), 0, y, 0.05);
    put(g, k.box(3.6, 4.4, 0.08, night ? "#1c2a6b" : "#9fd8ff", { glow: night ? "#16205a" : "#8fd0ff", r: 0.02 }), 0, y, 0.16);
    put(g, k.ball(0.42, "#fff6c9", { glow: night ? "#fff2b0" : "#fff3a6" }), 0.9, y + 1.1, 0.2);
    for (const x of [-0.9, 0, 0.9]) put(g, k.box(0.07, 4.4, 0.07, "#2a2536"), x, y, 0.26);
    for (const dy of [-0.73, 0.73]) put(g, k.box(3.6, 0.07, 0.07, "#2a2536"), 0, y + dy, 0.26);
    put(g, k.box(4.9, 0.14, 0.14, "#2a2536"), 0, y + 2.75, 0.4);
    for (const s of [-1, 1]) put(g, k.box(0.95, 5.6, 0.16, "#e8825a", { r: 0.3 }), s * 2.05, y - 0.25, 0.42);
    return { g };
  },
  clock: ({ k }) => {
    const g = new THREE.Group(), y = 9.3;
    const face = put(g, k.cyl(0.74, 0.14, "#fff9ea"), 0, y, 0.1); face.rotation.x = Math.PI / 2;
    const rim = put(g, k.cyl(0.84, 0.1, "#2a2536"), 0, y, 0.06); rim.rotation.x = Math.PI / 2;
    const hand = (len: number, w: number, c: string) => { const pv = new THREE.Group(); pv.position.set(0, y, 0.2); put(pv, k.box(w, len, 0.04, c, { r: 0.02 }), 0, len / 2 - 0.05, 0); g.add(pv); return pv; };
    const hr = hand(0.4, 0.1, "#2a2536"), mn = hand(0.58, 0.07, "#2a2536"), sc = hand(0.62, 0.035, "#d2382d");
    return { g, update: (st, frame) => { const v = st.value ?? 600; hr.rotation.z = -((v / 60) * 30 * Math.PI) / 180; mn.rotation.z = -((v % 60) * 6 * Math.PI) / 180; sc.rotation.z = -((frame * 6) % 360) * (Math.PI / 180); } };
  },
  calendar: ({ k }) => { const g = new THREE.Group(); put(g, k.box(1.1, 1.5, 0.08, "#fffdf5", { r: 0.03 }), 0, 6.3, 0.08); put(g, k.box(1.1, 0.44, 0.1, "#d2382d", { r: 0.03 }), 0, 6.83, 0.1); return { g }; },
  picture: ({ k, p }) => { const g = new THREE.Group(); put(g, k.box(1.9, 2.4, 0.14, WOOD), 0, 7.4, 0.08); put(g, k.box(1.5, 2.0, 0.06, p.color ?? "#8fc7e8", { r: 0.02 }), 0, 7.4, 0.17); put(g, k.ball(0.22, "#ffd76a"), 0.3, 7.9, 0.2); return { g }; },
  blackboard: ({ k, p }) => {
    const g = new THREE.Group();
    put(g, k.box(5.6, 3.8, 0.18, WOOD), 0, 6.4, 0.1); put(g, k.box(5.2, 3.4, 0.08, "#2f5d50", { r: 0.02 }), 0, 6.4, 0.2);
    if (p.label) put(g, labelPlane(p.label, 4.8, 1.3, "#2f5d50", "#f4f1e4", k.id === "voxel", FONT_STACK), 0, 6.5, 0.26);
    return { g };
  },
  sign: ({ k, p }) => { const g = new THREE.Group(); const c = k.color(p.color ?? "#d2382d"); put(g, k.box(4.6, 1.3, 0.2, c), 0, 9.3, 0.12); put(g, labelPlane(p.label || "দোকান", 4.2, 1.0, c, "#fff8e0", k.id === "voxel", FONT_STACK), 0, 9.3, 0.24); return { g }; },
  tv: ({ k }) => {
    const g = new THREE.Group();
    put(g, k.box(3.6, 2.2, 0.2, "#20222e"), 0, 6.0, 0.12);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 1.9), new THREE.MeshBasicMaterial({ color: "#2e3142" }));
    put(g, scr, 0, 6.0, 0.24);
    const light = new THREE.PointLight("#a9dcff", 0, 16, 1.5); put(g, light, 0, 6, 1.4);
    return { g, update: (st, frame, dark) => { const on = (st.on ?? 0) > 0.5; (scr.material as THREE.MeshBasicMaterial).color.set(on ? ["#8fe3ff", "#ffb3c8", "#ffe08a"][Math.floor(frame / 20) % 3] : "#2e3142"); light.intensity = on ? (dark ? 60 : 10) : 0; } };
  },
  door: ({ k }) => {
    const g = new THREE.Group();
    for (const s of [-1, 1]) put(g, k.box(0.24, 7.9, 0.5, "#7d4a3b"), s * 1.43, 3.95, 0.05);
    put(g, k.box(3.1, 0.24, 0.5, "#7d4a3b"), 0, 7.92, 0.05);
    return { g, update: doorLeaf(k, g, 0, 2.62, 7.7, WOOD) };
  },
  bed: ({ k, p, m }) => {
    const g = new THREE.Group(), z = 1.5;
    put(g, k.box(6.3, 0.55, 2.9, WOOD), 0, 0.72, z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, k.box(0.3, 0.5, 0.3, WOOD_D), sx * 2.9, 0.25, z + sz * 1.25);
    put(g, k.box(6.1, 0.46, 2.7, "#fdf3dc", { r: 0.3 }), 0, SEAT - 0.23, z);
    put(g, k.box(0.3, 3.0, 3.0, "#7d5235"), -3.2 * m, 1.6, z);
    put(g, k.box(0.3, 1.5, 3.0, "#7d5235"), 3.2 * m, 0.85, z);
    put(g, k.box(1.3, 0.34, 1.9, "#ffffff", { r: 0.4 }), -2.35 * m, SEAT + 0.16, z);
    const c = p.color ?? "#3f7fbf";
    const blanket = put(g, k.box(3.7, 0.9, 2.86, c, { r: 0.35 }), 1.15 * m, SEAT + 0.3, z);
    const folded = put(g, k.box(1.2, 0.42, 2.6, c, { r: 0.35 }), 2.3 * m, SEAT + 0.2, z);
    return { g, update: (st) => { const b = st.blanket ?? 0; blanket.visible = b > 0.35; folded.visible = !blanket.visible; blanket.scale.y = 0.5 + b * 0.5; } };
  },
  sofa: ({ k, p }) => {
    const g = new THREE.Group(), c = p.color ?? "#c96b4a", z = 1.5;
    put(g, k.box(5.4, 0.9, 2.2, c), 0, 0.75, z);
    put(g, k.box(5.4, 2.2, 0.6, c), 0, 2.0, z - 0.95);
    for (const s of [-1, 1]) { put(g, k.box(0.6, 1.5, 2.3, c), s * 2.55, 1.35, z); put(g, k.box(2.05, 0.3, 1.7, "#e39a7c", { r: 0.4 }), s * 1.08, SEAT - 0.12, z + 0.1); }
    return { g };
  },
  chair: ({ k, m }) => { const g = new THREE.Group(); chair(k, g, 0, m); return { g }; },
  desk: ({ k, m, dark }) => {
    const g = new THREE.Group(), z = 1.5;
    chair(k, g, -1.15 * m, m);
    put(g, k.box(2.9, 0.22, 1.9, WOOD), 0.95 * m, 2.5, z);
    for (const sx of [-1, 1]) put(g, k.box(0.22, 2.4, 1.7, WOOD_L), (0.95 + sx * 1.25) * m, 1.2, z);
    put(g, k.box(1.0, 0.22, 0.7, "#d2382d"), 0.5 * m, 2.72, z - 0.3); put(g, k.box(0.9, 0.2, 0.64, "#3f7fbf"), 0.52 * m, 2.93, z - 0.3);
    put(g, k.cyl(0.07, 1.0, "#3a3d4a"), 1.9 * m, 3.1, z - 0.4);
    put(g, k.cyl(0.42, 0.4, "#e8825a", { r2: 0.2, glow: dark ? "#ffe9a8" : undefined }), 1.9 * m, 3.7, z - 0.4);
    if (dark) { const l = new THREE.PointLight("#ffe2a0", 40, 9, 1.6); put(g, l, 1.7 * m, 3.4, z); }
    return { g };
  },
  table: ({ k, p }) => {
    const g = new THREE.Group(), z = 1.5;
    chair(k, g, -1.84, 1); chair(k, g, 1.84, -1);
    put(g, k.box(2.9, 0.24, 2.0, p.color ?? WOOD), 0, 2.5, z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, k.box(0.22, 2.4, 0.22, WOOD_L), sx * 1.2, 1.2, z + sz * 0.8);
    put(g, k.cyl(0.5, 0.12, "#ffffff"), 0, 2.68, z); put(g, k.ball(0.3, "#f0b45a"), 0, 2.9, z);
    for (const s of [-1, 1]) put(g, k.cyl(0.13, 0.4, "#bfe3f5"), s * 0.85, 2.82, z + 0.4);
    return { g };
  },
  bench: ({ k }) => {
    const g = new THREE.Group(), z = 1.5;
    put(g, k.box(4.4, 0.22, 1.2, WOOD), 0, SEAT - 0.11, z);
    for (const s of [-1, 1]) put(g, k.box(0.26, SEAT - 0.2, 1.0, WOOD_L), s * 1.8, (SEAT - 0.2) / 2, z);
    return { g };
  },
  almirah: ({ k, p }) => {
    const g = new THREE.Group(), c = p.color ?? "#7f97a8";
    put(g, k.box(2.5, 5.7, 1.3, c, { r: 0.06 }), 0, 2.85, 0.7);
    put(g, k.box(0.05, 5.4, 0.05, "#2a2536"), 0, 2.85, 1.37);
    put(g, k.box(0.9, 2.3, 0.04, "#cfe6f2", { r: 0.02 }), 0.62, 4.0, 1.37);
    for (const s of [-1, 1]) put(g, k.box(0.08, 0.5, 0.1, "#2a2536"), s * 0.14, 2.7, 1.4);
    return { g };
  },
  shelf: ({ k }) => {
    const g = new THREE.Group(), cols = ["#d2382d", "#3f7fbf", GOLD, "#2e8b8b", "#e8825a", "#8a6fc9", "#f4efe0"];
    put(g, k.box(2.4, 5.5, 0.9, WOOD, { r: 0.05 }), 0, 2.75, 0.5);
    for (let r = 0; r < 4; r++) {
      put(g, k.box(2.1, 1.1, 0.1, WOOD_D, { r: 0.02 }), 0, 0.9 + r * 1.3, 0.92);
      for (let i = 0; i < 6; i++) put(g, k.box(0.26, 0.7 + ((i * 37 + r * 19) % 30) / 100, 0.5, cols[(i + r * 3) % 7], { r: 0.08 }), -0.85 + i * 0.34, 0.75 + r * 1.3, 0.86);
    }
    return { g };
  },
  fridge: ({ k, p }) => { const g = new THREE.Group(); put(g, k.box(2.0, 4.7, 1.6, p.color ?? "#e9eef2", { r: 0.08 }), 0, 2.35, 0.85); put(g, k.box(2.0, 0.05, 0.05, "#2a2536"), 0, 3.2, 1.67); for (const y of [3.9, 2.3]) put(g, k.box(0.1, 0.8, 0.12, "#2a2536"), -0.75, y, 1.7); return { g }; },
  counter: ({ k, p }) => {
    const g = new THREE.Group(), c = p.color ?? WOOD;
    put(g, k.box(5.0, 2.4, 1.2, c), 0, 1.2, 1.8); put(g, k.box(5.2, 0.22, 1.5, WOOD_L), 0, 2.5, 1.8);
    put(g, k.box(0.9, 0.5, 0.6, "#20222e"), 1.6, 2.86, 1.7);
    if (p.label) put(g, labelPlane(p.label, 3.8, 0.9, k.color(c), "#fff8e0", k.id === "voxel", FONT_STACK), 0, 1.3, 2.42);
    return { g };
  },
  stall: ({ k, p, dark }) => {
    const g = new THREE.Group(), c = p.color ?? "#d2382d";
    for (const sx of [-1, 1]) for (const z of [0.2, 2.5]) put(g, k.cyl(0.12, 8.4, WOOD_L), sx * 2.8, 4.2, z);
    put(g, k.box(5.6, 8.0, 0.2, "#5a4a3c", { r: 0.02 }), 0, 4.0, 0.1);
    put(g, k.box(5.2, 0.14, 0.6, WOOD_L), 0, 3.6, 0.4);
    ["#e8825a", GOLD, "#c96b4a", "#f4efe0", "#8fbf6a", "#d2382d"].forEach((col, i) => put(g, k.cyl(0.26, 0.7, col), -2.0 + i * 0.8, 4.03, 0.4));
    // awning in stripes
    for (let i = 0; i < 8; i++) { const s = put(g, k.box(0.8, 0.14, 3.2, i % 2 ? "#fff8e0" : c, { r: 0.05 }), -2.8 + i * 0.8, 8.7, 1.5); s.rotation.x = 0.22; }
    put(g, k.box(6.4, 0.9, 0.16, c), 0, 8.2, 3.05);
    put(g, labelPlane(p.label || "চা", 5.6, 0.7, k.color(c), "#fff8e0", k.id === "voxel", FONT_STACK), 0, 8.2, 3.15);
    put(g, k.box(5.6, 2.3, 1.2, WOOD), 0, 1.15, 1.8); put(g, k.box(5.8, 0.2, 1.4, WOOD_L), 0, 2.4, 1.8);
    put(g, k.box(1.0, 0.24, 0.8, "#4a4d5c"), 1.6, 2.62, 1.8); put(g, k.cyl(0.42, 0.7, "#c9ced6", { r2: 0.3 }), 1.6, 3.1, 1.8); put(g, k.ball(0.14, "#2a2536"), 1.6, 3.5, 1.8);
    for (let i = 0; i < 3; i++) put(g, k.cyl(0.16, 0.36, "#fff8e0", { r2: 0.2 }), -2.0 + i * 0.5, 2.68, 2.0);
    if (dark) { const l = new THREE.PointLight("#ffd28a", 70, 14, 1.5); put(g, l, 0, 6.6, 2.2); }
    return { g };
  },
  hut: ({ k, p }) => facade(k, 5.4, 6.0, p.color ?? "#e2c9a0", 2.0, 5.6, (g) => {
    const roof = put(g, k.box(6.6, 0.3, 3.2, "#8f9aa6", { r: 0.05 }), 0, 6.6, 1.0); roof.rotation.x = 0.35;
    put(g, k.box(0.9, 1.1, 0.12, "#3a2a22", { r: 0.03 }), 1.9, 3.6, 0.1);
  }),
  building: ({ k, p, night }) => facade(k, 5.0, 10.0, p.color ?? "#e8d9b8", 2.0, 6.2, (g) => {
    put(g, k.box(5.4, 0.4, 0.8, "#b9895a"), 0, 10.1, 0.2);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) put(g, k.box(1.1, 1.05, 0.1, night ? ((r + c) % 2 ? "#ffe9a8" : "#2a3560") : "#bfe3f5", { glow: night && (r + c) % 2 ? "#ffe9a8" : undefined, r: 0.03 }), -1.5 + c * 1.5, 8.9 - r * 1.5, 0.1);
    if (p.label) { put(g, k.box(4.0, 0.84, 0.14, "#2f5d50"), 0, 6.75, 0.12); put(g, labelPlane(p.label, 3.7, 0.64, "#2f5d50", "#fff8e0", k.id === "voxel", FONT_STACK), 0, 6.75, 0.21); }
  }),
  tree: ({ k }) => {
    const g = new THREE.Group();
    put(g, k.cyl(0.55, 4.4, "#7d5235", { r2: 0.42 }), 0, 2.2, 1.2);
    put(g, k.ball(1.9, "#4f9a56"), -1.0, 5.4, 1.2); put(g, k.ball(2.0, "#4f9a56"), 1.1, 5.6, 1.1); put(g, k.ball(2.2, "#5fae62"), 0, 7.0, 1.2); put(g, k.ball(1.5, "#5fae62"), 0.2, 5.2, 2.2);
    return { g, update: (_, frame) => { g.rotation.z = Math.sin(frame / 40) * 0.012; } };
  },
  lamp: ({ k, dark, night }) => {
    const g = new THREE.Group();
    put(g, k.cyl(0.11, 7.6, "#6d6f7c"), 0, 3.8, 1.0); put(g, k.box(1.0, 0.12, 0.12, "#6d6f7c"), 0.45, 7.6, 1.0);
    put(g, k.box(0.8, 0.3, 0.5, night ? "#ffe9a8" : "#d9d4c4", { glow: night ? "#ffe9a8" : undefined }), 0.8, 7.45, 1.0);
    if (dark) { const l = new THREE.PointLight("#ffe2a0", 120, 18, 1.4); put(g, l, 0.8, 6.9, 1.6); }
    return { g };
  },
  rickshaw: ({ k, p, m }) => {
    // A Bangladeshi cycle rickshaw: a painted carriage on two wheels behind, a folding hood over the seat,
    // and a bicycle front (saddle, top tube, fork, one wheel, handlebar) for the puller.
    const g = new THREE.Group(), z = 1.5, c = p.color ?? "#d2382d";
    const M = (geo: THREE.BufferGeometry, col: string, both = false) => { const o = new THREE.Mesh(geo, k.mat(col)); if (both) (o.material as THREE.Material).side = THREE.DoubleSide; o.castShadow = true; o.receiveShadow = true; return o; };
    const tube = (a: [number, number, number], b: [number, number, number], r = 0.055, col = "#2a2536") => { const A = V(a[0] * m, a[1], a[2]), B = V(b[0] * m, b[1], b[2]), d = B.clone().sub(A); const o = M(new THREE.CylinderGeometry(r, r, d.length(), 10), col); o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(o); return o; };
    const wheel = (x: number, r: number, zz: number) => {
      const tyre = M(new THREE.TorusGeometry(r, 0.07, 10, 36), "#22202a"); tyre.position.set(x * m, r, zz); g.add(tyre);
      const rim = M(new THREE.TorusGeometry(r - 0.1, 0.03, 8, 36), "#c9ced6"); rim.position.copy(tyre.position); g.add(rim);
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 8; tube([x - (Math.cos(a) * (r - 0.1)), r - Math.sin(a) * (r - 0.1), zz], [x + Math.cos(a) * (r - 0.1), r + Math.sin(a) * (r - 0.1), zz], 0.012, "#9aa0ab"); }
      const hub = M(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 12), "#6d6f7c"); hub.rotation.x = Math.PI / 2; hub.position.copy(tyre.position); g.add(hub);
    };
    wheel(-1.35, 0.95, z - 1.0); wheel(-1.35, 0.95, z + 1.0); wheel(1.85, 0.9, z);
    tube([-1.35, 0.95, z - 1.0], [-1.35, 0.95, z + 1.0], 0.05);
    // mudguards over the back wheels
    for (const s of [-1, 1]) { const mg = M(new THREE.TorusGeometry(1.06, 0.05, 6, 20, Math.PI), c); mg.position.set(-1.35 * m, 0.95, z + s * 1.0); mg.scale.z = 3.2; g.add(mg); }
    // the carriage: footboard, seat box, cushion, painted back and side panels
    put(g, k.box(1.5, 0.1, 1.7, "#3a2a22"), -0.35 * m, 0.95, z);
    put(g, k.box(1.5, 0.5, 1.8, c), -1.25 * m, SEAT - 0.4, z);
    put(g, k.box(1.35, 0.22, 1.6, "#2e7fbf", { r: 0.3 }), -1.2 * m, SEAT - 0.06, z);
    put(g, k.box(0.16, 1.5, 1.8, c), -1.98 * m, SEAT + 0.55, z);
    put(g, k.box(0.05, 1.1, 1.4, GOLD), -2.07 * m, SEAT + 0.6, z);
    for (const [y, col] of [[SEAT + 0.95, "#2e8b8b"], [SEAT + 0.6, "#fbf3dc"], [SEAT + 0.25, "#2e8b8b"]] as const) put(g, k.box(0.04, 0.2, 1.1, col), -2.1 * m, y, z);
    for (const s of [-1, 1]) put(g, k.box(1.5, 0.7, 0.08, GOLD), -1.25 * m, SEAT + 0.2, z + s * 0.9);
    // the folding hood: a half barrel over the seat, in two colours, on a hoop frame
    for (let i = 0; i < 4; i++) {
      const seg = M(new THREE.CylinderGeometry(1.3, 1.3, 0.47, 18, 1, true, Math.PI * 0.5 + (m > 0 ? 0 : -Math.PI * 0.62), Math.PI * 0.62), i % 2 ? "#fbf3dc" : c, true);
      seg.rotation.x = Math.PI / 2; seg.position.set(-1.25 * m, SEAT + 0.35, z - 0.71 + i * 0.47); g.add(seg);
    }
    for (const s of [-1, 1]) { const hoop = M(new THREE.TorusGeometry(1.3, 0.035, 6, 20, Math.PI * 0.62), "#2a2536"); hoop.position.set(-1.25 * m, SEAT + 0.35, z + s * 0.95); hoop.rotation.z = m > 0 ? Math.PI * 0.5 : -Math.PI * 0.12; g.add(hoop); }
    // the bicycle front
    tube([-0.5, 1.0, z], [0.55, 1.15, z]); tube([0.55, 1.15, z], [0.55, 2.3, z]); tube([0.55, 2.2, z], [1.55, 2.5, z]); tube([0.55, 1.15, z], [1.55, 2.5, z]);
    tube([1.55, 2.5, z], [1.85, 0.9, z], 0.06); tube([1.5, 2.5, z], [1.42, 3.0, z]);
    tube([1.42, 3.0, z - 0.6], [1.42, 3.0, z + 0.6]);
    for (const s of [-1, 1]) put(g, k.cyl(0.07, 0.3, "#3a2a22"), 1.42 * m, 3.0, z + s * 0.6).rotation.x = Math.PI / 2;
    put(g, k.ball(0.11, "#e9c46a"), 1.3 * m, 3.1, z + 0.3);
    put(g, k.box(0.62, 0.14, 0.4, "#3a2a22", { r: 0.4 }), 0.5 * m, 2.42, z);
    const crank = M(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 16), "#6d6f7c"); crank.rotation.x = Math.PI / 2; crank.position.set(0.55 * m, 1.15, z + 0.12); g.add(crank);
    tube([0.55, 1.15, z + 0.14], [0.8, 0.9, z + 0.3], 0.03); put(g, k.box(0.3, 0.06, 0.16, "#3a2a22"), 0.85 * m, 0.88, z + 0.36);
    return { g };
  },
  plant: ({ k }) => {
    const g = new THREE.Group();
    put(g, k.cyl(0.5, 0.8, "#c96b4a", { r2: 0.62 }), 0, 0.4, 1.2);
    for (let i = 0; i < 4; i++) { const l = put(g, k.box(0.3, 2.0, 0.12, i % 2 ? "#5fae62" : "#4f9a56", { r: 0.45 }), (i - 1.5) * 0.22, 1.7, 1.2); l.rotation.z = -(i - 1.5) * 0.3; }
    return { g };
  },
  mat: ({ k, p }) => { const g = new THREE.Group(); put(g, k.box(6.2, 0.05, 1.6, p.color ?? "#e6c27a"), 0, 0.025, 4.3); for (const [dz, c] of [[-0.5, "#c0392b"], [0, "#2e8b57"], [0.5, "#c0392b"]] as const) put(g, k.box(6.2, 0.055, 0.12, c), 0, 0.03, 4.3 + dz); return { g }; },
  rug: ({ k, p }) => { const g = new THREE.Group(); const r = put(g, k.cyl(3.3, 0.06, p.color ?? "#2e8b8b"), 0, 0.03, 4.3); r.scale.z = 0.5; const i = put(g, k.cyl(2.6, 0.07, GOLD), 0, 0.035, 4.3); i.scale.z = 0.5; const j = put(g, k.cyl(2.4, 0.08, p.color ?? "#2e8b8b"), 0, 0.04, 4.3); j.scale.z = 0.5; return { g }; },
};
function chair(k: Kit, g: THREE.Group, x: number, m: number) {
  const z = 1.5;
  put(g, k.box(1.25, 0.2, 1.25, WOOD), x, SEAT - 0.1, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, k.box(0.16, SEAT - 0.2, 0.16, WOOD_L), x + sx * 0.5, (SEAT - 0.2) / 2, z + sz * 0.5);
  put(g, k.box(0.18, 1.8, 1.25, WOOD), x - 0.55 * m, SEAT + 0.9, z);
}
/** A house or building front with a real door in it. */
function facade(k: Kit, w: number, h: number, color: string, dw: number, dh: number, extra: (g: THREE.Group) => void): Built {
  const g = new THREE.Group(), side = (w - dw) / 2;
  for (const s of [-1, 1]) put(g, k.box(side, h, 0.5, color, { r: 0.03 }), s * (dw / 2 + side / 2), h / 2, -0.2);
  put(g, k.box(dw, h - dh, 0.5, color, { r: 0.03 }), 0, dh + (h - dh) / 2, -0.2);
  put(g, k.box(w + 1, 0.3, 1.6, "#9b9488", { r: 0.03 }), 0, 0.02, 0.5);
  extra(g);
  return { g, update: doorLeaf(k, g, 0, dw, dh, WOOD, 0) };
}

// ───────────── the whole set ─────────────
export class World3D {
  root = new THREE.Group();
  private built: { p: Placed; b: Built }[] = [];
  actors = new Map<string, ActorCard>();
  /** things in the background that move on their own every frame */
  private life: ((frame: number) => void)[] = [];
  thingActors = new Map<string, THREE.Group>();
  private carried = new Map<string, THREE.Group>();
  private things: Map<string, Thing>;

  /** The card of a designed thing somebody carries (made once, small). */
  carry(id: string): THREE.Group | null {
    const th = this.things.get(id);
    if (!th) return null;
    let g = this.carried.get(id);
    if (!g) { g = thingCard({ ...th, height: Math.max(0.26, Math.min(0.42, (th.height ?? 0.3) * 0.7)) }, "flat"); this.carried.set(id, g); this.root.add(g); }
    return g;
  }
  hideCarried() { for (const g of this.carried.values()) g.visible = false; }
  /** a thing in the air or lying on the ground, as a card of a size that reads */
  private looseCards = new Map<string, THREE.Group>();
  loose(id: string): THREE.Group | null {
    const th = this.things.get(id);
    if (!th) return null;
    let g = this.looseCards.get(id);
    if (!g) { g = thingCard({ ...th, height: Math.max(0.28, Math.min(0.5, (th.height ?? 0.3) * 0.8)) }, "flat"); this.looseCards.set(id, g); this.root.add(g); }
    return g;
  }
  hideLoose() { for (const g of this.looseCards.values()) g.visible = false; }
  /** pieces that have been knocked over lie where they fell */
  private stood = new Map<string, number>();
  topple(map: Record<string, { angle: number; slide: number }>, targets?: Set<string>) {
    for (const { p, b } of this.built) {
      // what is being aimed at stands out in front of the people watching
      if (targets?.has(p.id) && !this.stood.has(p.id)) b.g.position.z = 3.2;
      if (!this.stood.has(p.id)) this.stood.set(p.id, b.g.position.x);
      const t = map[p.id];
      // a designed thing comes apart (each can of a stack flies off whole); anything else tips over
      if (p.kind === "thing" && scatterCard(b.g, t ? t.angle : null)) continue;
      b.g.rotation.z = t ? (-t.angle * Math.PI) / 180 : 0;
      b.g.position.x = this.stood.get(p.id)! + (t ? (t.slide / U) * SPREAD : 0);
    }
  }

  /** pieces taking off rise out of the picture (a lift); the rest stand on the ground */
  private ground = new Map<string, number>();
  lift(map: Record<string, { dx: number; dy: number; rot: number }>) {
    for (const { p, b } of this.built) {
      if (!this.ground.has(p.id)) this.ground.set(p.id, b.g.position.y);
      const l = map[p.id];
      b.g.position.y = this.ground.get(p.id)! + (l ? lift3(l).y : 0);
      if (!l) continue;
      b.g.position.x = (this.stood.get(p.id) ?? b.g.position.x) + lift3(l).x;
      b.g.rotation.z = (-l.rot * Math.PI) / 180;
    }
  }
  /** where a piece stands in the world now (its base), for effects drawn at it */
  pieceAt(id: string): THREE.Vector3 | null { const b = this.built.find((x) => x.p.id === id); return b ? b.b.g.position.clone() : null; }

  /**
   * Phase 6/7: kit creatures built solid in Toon World (stage3d/creature3.ts), by actor id and by `piece:<id>` for one
   * standing in the set. Their groups are also the thing actors / pieces, so everything that moves those moves them.
   */
  creatures = new Map<string, Creature3>();
  /** a thing that is a kit creature with a 3D body plan (four-legged, bird, fish): its solid body, else null */
  private creatureFor(th: Thing | undefined): Creature3 | null {
    try {
      if (this.k.id !== "toon" || !th?.creature) return null;
      const plan = creaturePlanOfThing(th, "toonWorld");
      // snakes, crocodiles and worms are FS in 2D but not fish: they keep their flat card, as do insects, robots and ghosts
      if (!plan || /snake|cobra|croc|worm|eel/.test(plan.id)) return null;
      const like = creatureLikeFromPlan(plan);
      if (!like) return null;
      return new Creature3({ ...like, size: Math.max(0.05, Math.min(2, th.height ?? like.size ?? 0.5)) }, th.creature.seed);
    } catch { return null; }
  }
  private rideRickshaw: THREE.Group | null = null;
  /**
   * The rickshaw a ride (shot.travel) is taken on, standing in the middle of the road; hidden in every other shot.
   * Built once per world, the same model as the rickshaw piece (riders are put on it by ride3.ts).
   */
  carrier(kind: string | null, dir: 1 | -1 = 1): THREE.Group | null {
    if (kind !== "rickshaw") { if (this.rideRickshaw) this.rideRickshaw.visible = false; return null; }
    if (!this.rideRickshaw) {
      try {
        const b = PIECE3.rickshaw({ k: this.k, p: { id: "ride", kind: "rickshaw", x: 0, w: 470, flip: false, def: { w: 470, row: "back", where: "outdoor", mark: { dx: 0, dy: 0, h: 0 }, says: "" } } as Placed, m: 1, night: false, dark: false });
        b.g.position.set(0, 0, ROAD);
        this.rideRickshaw = b.g;
        this.root.add(b.g);
      } catch { return null; }
    }
    this.rideRickshaw.visible = true;
    this.rideRickshaw.scale.x = dir;
    return this.rideRickshaw;
  }
  /** set pieces hidden this frame (a collapse turned them to shards): everything else is shown */
  hidePieces(ids: ReadonlySet<string> | null) { for (const { p, b } of this.built) b.g.visible = !ids?.has(p.id); }

  constructor(public k: Kit, public plan: SetPlan, layout: Layout, chars: Character[], ids: string[], things: Map<string, Thing>, opts: { tiers?: ReadonlyMap<string, CardTier> } = {}) {
    this.things = things;
    const dark = plan.light === "night", night = dark || plan.light === "lit", room = plan.place === "room";
    // light
    const L = k.lights;
    const hemi = new THREE.HemisphereLight(dark ? (k.id === "voxel" ? "#aab6ff" : "#5b6bc0") : "#ffffff", dark ? "#1a1c30" : room ? "#b9a898" : "#9fb88a", dark ? (room ? (k.id === "toon" ? 0.95 : k.id === "voxel" ? 1.9 : 1.25) : k.id === "toon" ? 0.5 : k.id === "voxel" ? 1.6 : 1.15) : plan.light === "evening" ? L.hemi * 0.85 : L.hemi);
    const sun = new THREE.DirectionalLight(dark ? "#8f9dff" : plan.light === "evening" ? "#ffb070" : "#fff4e0", dark ? (room ? (k.id === "toon" ? 0.9 : 1.2) : k.id === "toon" ? 0.7 : 1.1) : plan.light === "lit" ? L.sun * 0.6 : L.sun);
    sun.position.set(-7, 16, 14);
    sun.target.position.set(0, 2, 2);
    if (L.shadow) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 14, bottom: -6, near: 1, far: 60 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04; }
    this.root.add(hemi, sun, sun.target);
    let fill: THREE.PointLight | null = null;
    if (room && !dark) { fill = new THREE.PointLight("#ffe6c0", 30, 26, 1.4); fill.position.set(0, 9, 5); this.root.add(fill); }
    // the light as built, and what a full day and a full night would be, for an hour of the day (relight)
    this.lit = {
      hemi, sun, fill, fillI: fill?.intensity ?? 0,
      built: { hemiI: hemi.intensity, sunI: sun.intensity, sky: hemi.color.clone(), ground: hemi.groundColor.clone(), sunCol: sun.color.clone() },
      day: { hemiI: L.hemi, sunI: L.sun, sky: new THREE.Color("#ffffff"), ground: new THREE.Color(room ? "#b9a898" : "#9fb88a") },
      night: { hemiI: room ? (k.id === "toon" ? 0.95 : k.id === "voxel" ? 1.9 : 1.25) : k.id === "toon" ? 0.5 : k.id === "voxel" ? 1.6 : 1.15, sunI: room ? (k.id === "toon" ? 0.9 : 1.2) : k.id === "toon" ? 0.7 : 1.1, sky: new THREE.Color(k.id === "voxel" ? "#aab6ff" : "#5b6bc0"), ground: new THREE.Color("#1a1c30") },
    };
    // shell
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 90), k.floor(plan.floor, !room));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 35); floor.receiveShadow = true;
    this.root.add(floor);
    this.floorMesh = floor;
    if (room) {
      // the back wall, with a gap wherever a door stands
      const gaps = layout.placed.filter((p) => p.kind === "door" || p.build?.use === "doorway").map((p) => (p.build ? { x: x3(p.x + p.w / 2, layout, p.id), w: frameOf(p.build).w * place3(p.build).u, h: frameOf(p.build).h * place3(p.build).u } : { x: x3(p.x + p.w / 2), w: 2.62, h: 7.7 })).sort((a, b) => a.x - b.x);
      const wm = k.id === "toon" ? wallpaper(k.color(plan.wall)) : k.wall(plan.wall), H3 = 17;
      let x0 = -13;
      const wallSeg = (a: number, b: number, y0: number, y1: number) => { if (b - a < 0.02) return; const mw = new THREE.Mesh(new THREE.BoxGeometry(b - a, y1 - y0, 0.3), wm); mw.position.set((a + b) / 2, (y0 + y1) / 2, -0.15); mw.receiveShadow = true; this.root.add(mw); this.wallMeshes.push(mw); };
      for (const g of gaps) { wallSeg(x0, g.x - g.w / 2, 0, H3); wallSeg(g.x - g.w / 2, g.x + g.w / 2, g.h, H3); x0 = g.x + g.w / 2; }
      wallSeg(x0, 13, 0, H3);
      // side walls are seen only from inside: a camera that swings out past one looks straight through it
      for (const s of [-1, 1]) { const side = new THREE.Mesh(new THREE.PlaneGeometry(80, H3), wm); side.rotation.y = -s * Math.PI / 2; side.position.set(s * 9.2, H3 / 2, 40); side.receiveShadow = true; this.root.add(side); }
      const skirting = k.box(12.6, 0.36, 0.12, "#7d4a3b", { r: 0.05 }); skirting.position.set(0, 0.18, 0.06);
      if (!gaps.length && k.id !== "toon") this.root.add(skirting);
      if (k.id === "toon") toonRoomTrim(k, this.root, plan, gaps);
      // a ceiling fan (toon), a hanging block lamp (voxel), a studio light bar (avatar)
      if (k.id === "toon") { const cord = k.cyl(0.05, H3 - 11.2, "#2a1f3d"); cord.position.set(0, (H3 + 11.2) / 2, 1.4); this.root.add(cord); const shade = k.cyl(0.8, 0.6, "#e8825a", { r2: 0.3 }); shade.position.set(0, 10.9, 1.4); this.root.add(shade); const bulb = k.ball(0.26, "#fff6c9", { glow: night && !dark ? "#fff6c9" : undefined }); bulb.position.set(0, 10.55, 1.4); this.root.add(bulb); }
      else if (k.id === "voxel") { const lamp = k.box(1, 1, 1, "#ffe9a8", { glow: night ? "#ffe08a" : "#fff2c0" }); lamp.position.set(0, 11.5, 3.5); this.root.add(lamp); const chain = k.box(0.25, 1.5, 0.25, "#4a4d5c"); chain.position.set(0, 12.6, 3.5); this.root.add(chain); }
      else { const bar = k.box(7, 0.3, 0.6, "#ffffff", { glow: dark ? "#333" : "#ffffff" }); bar.position.set(0, 12.2, 4); this.root.add(bar); const stripe = k.box(12.8, 0.9, 0.06, plan.floor, { r: 0.02 }); stripe.position.set(0, 3.4, 0.04); if (!gaps.length) this.root.add(stripe); }
    } else {
      // the outdoors behind the stage goes in its own group, so a composed place (place3.ts) can stand in for it
      const before = new Set(this.root.children);
      this.backdrop(night);
      for (const o of [...this.root.children]) if (!before.has(o)) this.backdropRoot.add(o);
      this.root.add(this.backdropRoot);
    }
    // pieces
    for (const p of layout.placed) {
      const cx = x3(p.x + p.w / 2, layout, p.build ? p.id : undefined);
      let b: Built;
      // (a kit creature that also performs in this place is built once, as the performer)
      if (p.kind === "thing" && p.thing && things.get(p.thing)?.creature && ids.includes(p.thing)) continue;
      const cr = p.kind === "thing" ? this.creatureFor(p.thing ? things.get(p.thing) : undefined) : null;
      if (cr) { const g = new THREE.Group(); g.add(cr.root); cr.root.rotation.y = (p.flip ? Math.PI : 0) + (p.flip ? 0.4 : -0.4); this.creatures.set(`piece:${p.id}`, cr); b = { g, update: (_st, frame) => cr.update(frame, {}) }; b.g.position.z = 1.4; }
      else if (p.kind === "thing") { b = { g: thingGroup(k, p.thing ? things.get(p.thing) : undefined, true) }; b.g.position.z = 1.4; }
      else if (p.build) b = { g: builtGroup(k, p.build, { night, dark, room }) };
      else if (k.id === "toon" && TOON3[p.kind]) b = TOON3[p.kind]({ k, p, m: p.flip ? -1 : 1, night, dark });
      else if (PIECE3[p.kind]) b = PIECE3[p.kind]({ k, p, m: p.flip ? -1 : 1, night, dark });
      else continue;
      b.g.position.x = cx;
      if (p.kind === "rickshaw") b.g.position.z += ROAD;
      this.root.add(b.g);
      this.built.push({ p, b });
    }
    for (const id of ids) {
      const th = things.get(id);
      const cr = th ? this.creatureFor(th) : null;
      if (th && cr) { const g = new THREE.Group(); g.add(cr.root); this.creatures.set(id, cr); this.thingActors.set(id, g); this.root.add(g); continue; }
      if (th) { const g = thingGroup(k, th); this.thingActors.set(id, g); this.root.add(g); continue; }
      const who = chars.find((c) => c.id === id) ?? ({ id, name: id, gender: "male", age: "adult", skin: "#d9a77e", hair: "short", hairColor: "#1f1612", top: "shirt", topColor: "#3f6fb5", bottom: "pants", bottomColor: "#3b3f52", extras: [] } as unknown as Character);
      // Toon World is 2D people in a 3D world; the block styles build solid bodies
      const tier = opts.tiers?.get(id);
      const a = tier ? new ActorCard(who, { tier }) : new ActorCard(who);
      this.actors.set(id, a);
      this.root.add(a.root);
    }
  }

  /** The outdoors behind the stage, in the kit's own shapes. */
  private backdrop(night: boolean) {
    const k = this.k, bd = this.plan.backdrop;
    const far = night ? "#2a3a7a" : "#74b584";
    if (k.id === "toon") { this.street(night); return; }
    if (bd === "city" || bd === "market") {
      const cols = ["#e8a87c", "#c96b4a", "#d9b38c", "#b9644c", "#e2c9a0", "#a8875a", "#d48a6a"];
      for (let i = 0; i < 7; i++) { const h = 9 + ((i * 131) % 9), w = 3 + ((i * 53) % 2); const b = k.box(w, h, 3, cols[i]); b.position.set(-12 + i * 4, h / 2, -6 - (i % 2) * 2); this.root.add(b); for (let r = 0; r < Math.floor(h / 2.2); r++) for (const s of [-0.7, 0.7]) { const win = k.box(0.7, 0.8, 0.1, night ? "#ffe9a8" : "#e9f6fc", { glow: night && (r + i) % 2 ? "#ffe9a8" : undefined, r: 0.02 }); win.position.set(-12 + i * 4 + s, 1.6 + r * 2.2, -4.45 - (i % 2) * 2); this.root.add(win); } }
    } else {
      for (let i = 0; i < 5; i++) { const hill = k.ball(6 + (i % 2) * 2, far); hill.position.set(-14 + i * 7, -2.5, -9 - (i % 2) * 3); hill.scale.y = 0.7; this.root.add(hill); }
      for (let i = 0; i < 4; i++) { const x = -10 + i * 6.5 + (i % 2); const tr = k.cyl(0.3, 4, "#7d5235"); tr.position.set(x, 2, -5); this.root.add(tr); const top = k.ball(1.7, night ? "#2f5a48" : "#4f9a56"); top.position.set(x, 4.8, -5); this.root.add(top); }
      if (bd === "river") { const river = new THREE.Mesh(new THREE.PlaneGeometry(40, 3), new THREE.MeshBasicMaterial({ color: night ? "#22407a" : "#6fb7e6" })); river.rotation.x = -Math.PI / 2; river.position.set(0, 0.02, -2.5); this.root.add(river); }
      if (bd === "village") for (const x of [-7, 6]) { const hut = k.box(3.4, 2.6, 3, "#e2c9a0"); hut.position.set(x, 1.3, -3.6); this.root.add(hut); const roof = k.box(4, 0.4, 3.6, "#8f9aa6"); roof.position.set(x, 2.8, -3.6); this.root.add(roof); }
    }
    for (let i = 0; i < 4; i++) { const c = k.id === "voxel" ? k.box(4, 1, 2, "#ffffff") : k.ball(1.4, "#ffffff"); c.position.set(-12 + i * 8, 15 + (i % 2) * 2, -12); if (k.id !== "voxel") c.scale.set(2.2, 0.8, 1); c.name = "cloud"; c.visible = !night; this.root.add(c); }
    const orb = this.k.id === "voxel" ? k.box(2.4, 2.4, 0.4, night ? "#f4f0d8" : "#fff2a0", { glow: night ? "#f4f0d8" : "#fff2a0" }) : k.ball(1.5, night ? "#fff6c9" : "#fff3a6", { glow: night ? "#fff2b0" : "#fff3a6" });
    orb.position.set(5.5, 16, -14); this.root.add(orb);
  }

  /** Toon World's outdoors: a real street or a real countryside behind the stage, with depth and haze. */
  private street(night: boolean) {
    const k = this.k, bd = this.plan.backdrop, city = bd === "city" || bd === "market";
    const add = (o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); this.root.add(o); return o; };
    // the street is alive: traffic passes on the far lane, birds cross the sky, clouds drift
    const loop = (v: number, span: number) => ((v % span) + span) % span - span / 2;
    if (city) [["#e0563f", 1, 0.11, 0], ["#3f8fc4", -1, 0.08, 30], ["#f2c94c", 1, 0.15, 55]].forEach(([col, dir, sp, off], i) => {
      const car = new THREE.Group(), d = dir as number;
      const body = k.box(3.6, 1.0, 1.7, col as string); body.position.y = 0.95; const cab = k.box(2.0, 0.8, 1.55, col as string); cab.position.set(-0.15, 1.8, 0);
      const glass = k.box(1.7, 0.5, 1.6, night ? "#ffe9a8" : "#cfe9f5", { glow: night ? "#ffe9a8" : undefined }); glass.position.set(-0.15, 1.82, 0);
      car.add(body, cab, glass);
      for (const wx of [-1.15, 1.15]) for (const wz of [-0.86, 0.86]) { const w = k.cyl(0.42, 0.24, "#2b2a3a"); w.rotation.x = Math.PI / 2; w.position.set(wx, 0.42, wz); car.add(w); }
      car.rotation.y = d < 0 ? Math.PI : 0; add(car, 0, 0, -4.4 + i * 1.1);
      this.life.push((f) => { car.position.x = d * loop(f * (sp as number) + (off as number) * 0.6, 54); car.position.y = Math.abs(Math.sin(f / 2.5 + i)) * 0.03; });
    });
    if (!night) for (let i = 0; i < 4; i++) {
      const bird = new THREE.Group(), wings = [-1, 1].map((sd) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.16), new THREE.MeshBasicMaterial({ color: "#2b2a3a", side: THREE.DoubleSide })); w.position.x = sd * 0.42; bird.add(w); return w; });
      add(bird, 0, 17 + i * 1.6, -14 - i * 2);
      this.life.push((f) => { bird.position.x = loop(f * (0.07 + i * 0.012) + i * 17, 70); bird.position.y = 17 + i * 1.6 + Math.sin(f / 20 + i) * 0.5; const flap = Math.sin(f / 2.8 + i * 2) * 0.6; wings[0].rotation.z = -flap; wings[1].rotation.z = flap; wings[0].position.y = wings[1].position.y = Math.abs(flap) * 0.2; });
    }
    if (city) {
      const cols = ["#b5563f", "#d9a066", "#8e9aa8", "#c96b4a", "#e2c9a0", "#7f97a8", "#a8573f", "#d4b483"];
      for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) {
        const w = 5 + ((i * 53 + row * 7) % 3), h = 12 + ((i * 131 + row * 40) % 16) + row * 8, x = -26 + i * 6.6 + row * 2.4, z = -10 - row * 9;
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 6), facadeMat(cols[(i + row * 3) % cols.length], night)); b.castShadow = true; b.receiveShadow = true; add(b, x, h / 2, z);
        add(k.box(w + 0.4, 0.5, 6.4, "#6d6f7c"), x, h + 0.2, z);
        if (row === 0) { for (let a = 0; a < 3; a++) add(k.box(w * 0.3, 0.14, 1.4, ["#d2382d", "#2e8b8b", "#f2c94c"][(i + a) % 3]), x - w * 0.33 + a * w * 0.33, 3.4, z + 3.5).rotation.x = 0.4; }
      }
      // the road in front of them, with a kerb and lane marks
      const road = new THREE.Mesh(new THREE.PlaneGeometry(80, 7), new THREE.MeshStandardMaterial({ color: night ? "#2a2d38" : "#4a4d58", roughness: 0.95 })); road.rotation.x = -Math.PI / 2; road.receiveShadow = true; add(road, 0, 0.02, -3.2);
      for (let i = 0; i < 14; i++) { const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.22), new THREE.MeshBasicMaterial({ color: "#e8e4d0" })); dash.rotation.x = -Math.PI / 2; add(dash, -26 + i * 4, 0.03, -3.2); }
      add(k.box(80, 0.3, 0.5, "#b9b4a8"), 0, 0.15, 0.1);
      for (const x of [-9, 9]) { add(k.cyl(0.12, 9, "#5a5d68"), x, 4.5, -0.4); add(k.box(1.4, 0.25, 0.5, night ? "#ffe9a8" : "#d9d4c4", { glow: night ? "#ffe9a8" : undefined }), x + 0.6, 9, -0.4); if (night) { const l = new THREE.PointLight("#ffe2a0", 90, 22, 1.4); add(l, x + 0.6, 8.4, 1.5); } }
    } else {
      for (let i = 0; i < 6; i++) { const hill = new THREE.Mesh(new THREE.SphereGeometry(9 + (i % 3) * 3, 32, 16), new THREE.MeshStandardMaterial({ color: night ? "#233a5e" : i % 2 ? "#6fae6a" : "#83bf78", roughness: 1 })); hill.scale.y = 0.42; add(hill, -30 + i * 12, -1.5, -16 - (i % 2) * 8); }
      for (let i = 0; i < 9; i++) { const x = -22 + i * 5.6 + ((i * 37) % 3), z = -5 - ((i * 53) % 9); add(k.cyl(0.32, 4.4, "#6b4a30", { r2: 0.22 }), x, 2.2, z); for (const [dx, dy, r] of [[0, 5.4, 1.9], [-1.1, 4.6, 1.4], [1.1, 4.7, 1.5]]) add(k.ball(r, night ? "#2f5a48" : i % 2 ? "#4f9a56" : "#5fae62"), x + dx, dy, z); }
      // village homes stand well back and are house-sized: a person in front of one is never taller than it
      if (bd === "village") for (const [x, z] of [[-15, -13], [14, -16]]) { add(k.box(12, 7.6, 8, "#e2c9a0"), x, 3.8, z); const roof = add(k.box(14, 0.7, 10, "#8f6a4a"), x, 8.1, z); roof.rotation.z = 0.05; add(k.box(2.4, 4.6, 0.2, "#5a3f2a"), x, 2.3, z + 4.05); }
      if (bd === "river") { const river = new THREE.Mesh(new THREE.PlaneGeometry(90, 5), new THREE.MeshStandardMaterial({ color: night ? "#22407a" : "#5fa9dd", roughness: 0.2, metalness: 0.1 })); river.rotation.x = -Math.PI / 2; add(river, 0, 0.03, -4); }
      if (bd === "field") for (let i = 0; i < 40; i++) add(k.box(0.12, 1.2, 0.12, night ? "#40603f" : "#c9b24a"), -20 + ((i * 131) % 400) / 10, 0.6, -2 - ((i * 71) % 60) / 10);
    }
    if (!night) for (let i = 0; i < 6; i++) { const c = cloudSprite(); c.scale.set(22 + (i % 3) * 8, 9 + (i % 2) * 3, 1); add(c, -36 + i * 15, 26 + (i % 3) * 5, -40 - (i % 2) * 10); const x0 = -36 + i * 15; this.life.push((f) => { c.position.x = ((x0 + f * 0.012 + 60) % 120) - 60; }); }
    const orb = k.ball(night ? 2 : 2.6, night ? "#fff6c9" : "#fff3a6", { glow: night ? "#fff2b0" : "#fff3a6" }); add(orb, 12, 34, -48);
  }

  /** the shell's floor, the back wall's pieces and the outdoor backdrop, kept for usePlace */
  private floorMesh: THREE.Mesh | null = null;
  private wallMeshes: THREE.Mesh[] = [];
  /** the style's own outdoors (street, countryside, hills); empty indoors */
  backdropRoot = new THREE.Group();
  private placeWall: { mat: THREE.Material[]; own: THREE.Material } | null = null;
  /**
   * MASTER item 38: a set composed from a place recipe brings its own world in 3D (place3.ts placeWorld3): its sky,
   * ground and parts stand in for the style's own backdrop and floor. `hideBackdrop` hides the outdoors this class
   * built, `hideFloor` its floor, `wall` recolours a room's back wall (its door gaps stay). null puts everything back
   * exactly as built, so an old reel (no recipe) never sees a change.
   */
  usePlace(o: { hideBackdrop?: boolean; hideFloor?: boolean; wall?: string | null } | null) {
    this.backdropRoot.visible = !o?.hideBackdrop;
    if (this.floorMesh) this.floorMesh.visible = !o?.hideFloor;
    if (o?.wall && this.wallMeshes.length) {
      if (!this.placeWall) this.placeWall = { mat: this.wallMeshes.map((m) => m.material as THREE.Material), own: new THREE.MeshStandardMaterial({ roughness: 0.92 }) };
      (this.placeWall.own as THREE.MeshStandardMaterial).color.set(this.k.color(o.wall));
      for (const m of this.wallMeshes) m.material = this.placeWall.own;
    } else if (this.placeWall) {
      this.wallMeshes.forEach((m, i) => { m.material = this.placeWall!.mat[i]; });
      this.placeWall.own.dispose();
      this.placeWall = null;
    }
  }

  update(pieces: { p: Placed; st: Record<string, number> }[], frame: number) {
    const dark = this.plan.light === "night";
    for (const { p, b } of this.built) { const st = pieces.find((x) => x.p.id === p.id)?.st ?? {}; b.update?.(st, frame, dark); }
    const fan = this.root.getObjectByName("fan");
    if (fan) fan.rotation.y = frame * 0.12;
    for (const live of this.life) live(frame);
  }
  background(): THREE.Texture { const s = this.k.sky(this.plan.light); return skyTexture(s.top, s.bottom); }

  /** the set's lights: as built, and their full-day and full-night values */
  private lit!: {
    hemi: THREE.HemisphereLight; sun: THREE.DirectionalLight; fill: THREE.PointLight | null; fillI: number;
    built: { hemiI: number; sunI: number; sky: THREE.Color; ground: THREE.Color; sunCol: THREE.Color };
    day: { hemiI: number; sunI: number; sky: THREE.Color; ground: THREE.Color };
    night: { hemiI: number; sunI: number; sky: THREE.Color; ground: THREE.Color };
  };
  private relit = false;
  /**
   * Contract v2: the light of an hour, a weather and a lights-out event, over the set as built. `day` is 0 (deep
   * night) .. 1 (full day), `sun` the sun's colour, `dim` 0..1 how much weather takes away, `off` the lights have
   * failed. null puts the light back exactly as built (a reel without these fields never calls it with values).
   */
  relight(o: { day?: number; sun?: string; dim?: number; off?: boolean } | null) {
    const L = this.lit;
    if (!L) return;
    if (!o) {
      if (!this.relit) return;
      L.hemi.intensity = L.built.hemiI; L.sun.intensity = L.built.sunI; L.hemi.color.copy(L.built.sky); L.hemi.groundColor.copy(L.built.ground); L.sun.color.copy(L.built.sunCol);
      if (L.fill) L.fill.intensity = L.fillI;
      this.relit = false;
      return;
    }
    this.relit = true;
    const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
    const d = Math.max(0, Math.min(1, fin(o.day, -1)));
    const hasDay = typeof o.day === "number" && Number.isFinite(o.day);
    const keep = Math.max(0, 1 - Math.max(0, Math.min(1, fin(o.dim, 0)))) * (o.off ? 0.22 : 1);
    if (hasDay) {
      L.hemi.intensity = (L.night.hemiI + (L.day.hemiI - L.night.hemiI) * d) * keep;
      L.sun.intensity = (L.night.sunI + (L.day.sunI - L.night.sunI) * d) * keep * (o.off ? 0.5 : 1);
      L.hemi.color.copy(L.night.sky).lerp(L.day.sky, d);
      L.hemi.groundColor.copy(L.night.ground).lerp(L.day.ground, d);
      L.sun.color.set(o.sun ?? "#fff4e0");
    } else {
      L.hemi.intensity = L.built.hemiI * keep; L.sun.intensity = L.built.sunI * keep * (o.off ? 0.5 : 1);
      L.hemi.color.copy(L.built.sky); L.hemi.groundColor.copy(L.built.ground); L.sun.color.copy(L.built.sunCol);
    }
    // a room's warm fill is a lamp: it is on in the evening and at night unless the lights have failed
    if (L.fill) L.fill.intensity = o.off ? 0 : L.fillI * keep;
  }
}

/** A designed thing (a ghost, a goat) as solid parts in the kit's shapes. */
export function thingGroup(k: Kit, thing?: Thing, split = false): THREE.Group {
  const g = new THREE.Group();
  if (!thing) return g;
  // a designed creature or object is drawn from its own design, in the kit's manner: a flat cut-out in Toon
  // World, a pixel sprite in Voxel Craft, a printed sticker in Block Avatars. (Solids built from its parts
  // lost the drawing: a ghost became a blob.)
  return thingCard(thing, k.id === "toon" ? "flat" : k.id === "voxel" ? "pixel" : "sticker", split);
}

// ───────────── Toon World's own set: made, detailed things in a lived-in room ─────────────
/**
 * Toon World does not share its furniture with the block styles. Its pieces are built finer and closer to
 * life: turned legs, slatted headboards, folded curtains, a printed bedsheet, a tree of many leaf clumps,
 * a bamboo-and-cloth tea stall. Flat cartoon people stand in it.
 */
import { surface, wallpaper } from "./kit";
const patterned = (c: string, kind: "check" | "stripe" | "cloth") => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, map: surface(kind) });
const withMat = (o: THREE.Object3D, mat: THREE.Material) => { (o as THREE.Mesh).material = mat; return o; };
function fineChair(k: Kit, g: THREE.Group, x: number, m: number) {
  const z = 1.5;
  put(g, k.box(1.2, 0.1, 1.2, WOOD_L), x, SEAT - 0.05, z);
  withMat(put(g, k.box(1.05, 0.12, 1.05, "#c8553d"), x, SEAT + 0.04, z), patterned("#c8553d", "cloth"));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, k.cyl(0.06, SEAT - 0.1, WOOD, { r2: 0.085 }), x + sx * 0.5, (SEAT - 0.1) / 2, z + sz * 0.5);
  for (const sz of [-1, 1]) put(g, k.cyl(0.06, 2.1, WOOD, { r2: 0.05 }), x - 0.52 * m, SEAT + 1.0, z + sz * 0.5);
  for (let i = 0; i < 3; i++) put(g, k.box(0.07, 0.16, 1.0, WOOD_L), x - 0.52 * m, SEAT + 0.75 + i * 0.5, z);
  for (const sx of [-1, 1]) put(g, k.cyl(0.035, 1.0, WOOD), x + sx * 0.5, 0.45, z).rotation.x = Math.PI / 2;
}
export const TOON3: Record<string, (c: Ctx) => Built> = {
  bed: ({ k, p, m }) => {
    const g = new THREE.Group(), z = 1.5, c = p.color ?? "#3f7fbf";
    // a slatted wooden bed on turned legs
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, k.cyl(0.13, sx * m < 0 ? 3.6 : 2.0, WOOD_D, { r2: 0.1 }), sx * 3.05, (sx * m < 0 ? 3.6 : 2.0) / 2, z + sz * 1.35);
    put(g, k.box(6.1, 0.3, 0.14, WOOD), 0, 0.95, z + 1.35); put(g, k.box(6.1, 0.3, 0.14, WOOD), 0, 0.95, z - 1.35);
    put(g, k.box(0.12, 0.5, 2.7, WOOD), -3.05 * m, 3.3, z); put(g, k.box(0.12, 0.3, 2.7, WOOD), -3.05 * m, 1.9, z);
    for (let i = 0; i < 6; i++) put(g, k.box(0.08, 1.2, 0.2, WOOD_L), -3.05 * m, 2.6, z - 1.05 + i * 0.42);
    put(g, k.box(0.12, 0.4, 2.7, WOOD), 3.05 * m, 1.75, z);
    withMat(put(g, k.box(6.0, 0.42, 2.66, "#f3ead6"), 0, SEAT - 0.21, z), patterned("#f3ead6", "check"));
    put(g, k.box(6.04, 0.16, 2.7, "#e8dcc0"), 0, SEAT - 0.5, z);
    for (const sz of [-0.62, 0.62]) { const pl = put(g, k.box(1.15, 0.3, 1.1, "#fbfbf6"), -2.35 * m, SEAT + 0.14, z + sz); pl.rotation.z = 0.08 * m; }
    // the blanket lies in folds
    const blanket = new THREE.Group(); g.add(blanket);
    for (let i = 0; i < 5; i++) withMat(put(blanket, k.box(0.8, 0.5 + (i % 2) * 0.18, 2.76, c), (-0.45 + i * 0.74) * m, SEAT + 0.24 + (i % 2) * 0.07, z), patterned(c, "stripe"));
    const folded = withMat(put(g, k.box(1.3, 0.4, 2.5, c), 2.2 * m, SEAT + 0.2, z), patterned(c, "stripe"));
    return { g, update: (st) => { const b = st.blanket ?? 0; blanket.visible = b > 0.35; folded.visible = !blanket.visible; blanket.scale.y = 0.6 + b * 0.4; } };
  },
  window: ({ k, night }) => {
    const g = new THREE.Group(), y = 7.2;
    put(g, k.box(4.1, 4.9, 0.3, "#f1ead8"), 0, y, 0.02);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.4), new THREE.MeshBasicMaterial({ color: night ? "#16205a" : "#bfe3fb" })); put(g, glass, 0, y, 0.19);
    if (night) { put(g, k.ball(0.4, "#fff6c9", { glow: "#fff2b0" }), 0.9, y + 1.1, 0.16); for (let i = 0; i < 7; i++) { const st = new THREE.Mesh(new THREE.CircleGeometry(0.04, 8), new THREE.MeshBasicMaterial({ color: "#fff" })); put(g, st, -1.5 + ((i * 53) % 30) / 10, y - 1.8 + ((i * 37) % 38) / 10, 0.2); } }
    put(g, k.box(0.09, 4.4, 0.1, "#f1ead8"), 0, y, 0.24); for (const dy of [-0.73, 0.73]) put(g, k.box(3.6, 0.09, 0.1, "#f1ead8"), 0, y + dy, 0.24);
    for (const x of [-1.35, -0.9, -0.45, 0.45, 0.9, 1.35]) put(g, k.cyl(0.035, 4.4, "#3a3d4a"), x, y, 0.32);
    put(g, k.box(4.5, 0.14, 0.7, "#f1ead8"), 0, y - 2.5, 0.32);
    put(g, k.cyl(0.06, 5.2, "#8e5d3c"), 0, y + 2.8, 0.55).rotation.z = Math.PI / 2;
    // curtains hang in folds
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) withMat(put(g, k.cyl(0.14, 5.7, "#d9774f", { r2: 0.11 }), s * (1.75 + i * 0.2), y - 0.1, 0.55 + (i % 2) * 0.07), patterned("#d9774f", "cloth"));
    if (!night) { const beam = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4.6), new THREE.MeshBasicMaterial({ color: "#fff6d8", transparent: true, opacity: 0.22, depthWrite: false })); beam.rotation.x = -Math.PI / 2; put(g, beam, 0.6, 0.03, 3.6); }
    return { g };
  },
  sofa: ({ k, p }) => {
    const g = new THREE.Group(), c = p.color ?? "#b8674a", z = 1.5, cloth = patterned(c, "cloth");
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, k.cyl(0.09, 0.5, WOOD_D, { r2: 0.06 }), sx * 2.4, 0.25, z + sz * 0.85);
    withMat(put(g, k.box(5.3, 0.5, 2.1, c), 0, 0.75, z), cloth); withMat(put(g, k.box(5.3, 1.9, 0.5, c), 0, 1.95, z - 0.9), cloth);
    for (const s of [-1, 1]) { withMat(put(g, k.cyl(0.36, 2.1, c), s * 2.6, 1.6, z), cloth).rotation.x = Math.PI / 2; withMat(put(g, k.box(0.6, 0.9, 2.1, c), s * 2.6, 1.15, z), cloth); withMat(put(g, k.box(2.05, 0.34, 1.6, c), s * 1.08, SEAT - 0.14, z + 0.12), patterned("#d99a7c", "cloth")); withMat(put(g, k.box(2.0, 1.2, 0.36, c), s * 1.08, 2.2, z - 0.55), patterned("#d99a7c", "cloth")).rotation.x = -0.16; }
    withMat(put(g, k.box(0.9, 0.9, 0.3, "#e9c46a"), -1.9, 2.0, z - 0.3), patterned("#e9c46a", "check")).rotation.z = 0.3;
    return { g };
  },
  chair: ({ k, m }) => { const g = new THREE.Group(); fineChair(k, g, 0, m); return { g }; },
  desk: ({ k, m, dark }) => {
    const g = new THREE.Group(), z = 1.5;
    fineChair(k, g, -1.15 * m, m);
    put(g, k.box(3.0, 0.12, 1.9, WOOD), 0.95 * m, 2.55, z); put(g, k.box(2.8, 0.5, 1.7, WOOD_L), 0.95 * m, 2.24, z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, k.cyl(0.09, 2.0, WOOD_D, { r2: 0.07 }), (0.95 + sx * 1.3) * m, 1.0, z + sz * 0.8);
    put(g, k.ball(0.07, GOLD), 0.95 * m, 2.24, z + 0.88);
    ["#d2382d", "#3f7fbf", "#e9c46a"].forEach((col, i) => put(g, k.box(1.0 - i * 0.08, 0.16, 0.72, col), 0.45 * m, 2.7 + i * 0.17, z - 0.3).rotation.y = i * 0.12);
    put(g, k.cyl(0.3, 0.06, "#3a3d4a"), 1.9 * m, 2.64, z - 0.4); put(g, k.cyl(0.04, 1.1, "#3a3d4a"), 1.9 * m, 3.2, z - 0.4);
    put(g, k.cyl(0.45, 0.42, "#e8825a", { r2: 0.2, glow: dark ? "#ffe9a8" : undefined }), 1.9 * m, 3.9, z - 0.4);
    put(g, k.cyl(0.14, 0.36, "#fbfbf6"), 1.3 * m, 2.8, z + 0.4);
    if (dark) { const l = new THREE.PointLight("#ffe2a0", 40, 9, 1.6); put(g, l, 1.7 * m, 3.5, z); }
    return { g };
  },
  table: ({ k, p }) => {
    const g = new THREE.Group(), z = 1.5;
    fineChair(k, g, -1.84, 1); fineChair(k, g, 1.84, -1);
    put(g, k.box(3.0, 0.12, 2.0, WOOD), 0, 2.56, z);
    withMat(put(g, k.box(2.6, 0.03, 2.3, p.color ?? "#f4efe0"), 0, 2.64, z), patterned(p.color ?? "#f4efe0", "check"));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, k.cyl(0.1, 2.5, WOOD_D, { r2: 0.07 }), sx * 1.3, 1.25, z + sz * 0.85);
    put(g, k.cyl(0.5, 0.06, "#fbfbf6"), 0, 2.7, z); put(g, k.ball(0.28, "#f0b45a"), 0, 2.9, z); put(g, k.ball(0.22, "#d2382d"), 0.3, 2.88, z + 0.15);
    for (const s of [-1, 1]) { put(g, k.cyl(0.36, 0.04, "#fbfbf6"), s * 0.9, 2.68, z + 0.35); put(g, k.cyl(0.11, 0.36, "#bfe3f5"), s * 0.9, 2.86, z - 0.4); }
    return { g };
  },
  tree: ({ k }) => {
    const g = new THREE.Group();
    put(g, k.cyl(0.6, 4.6, "#6b4a30", { r2: 0.36 }), 0, 2.3, 1.2);
    for (const [x, y, zz, rz] of [[-0.9, 4.6, 1.2, 0.7], [0.9, 4.8, 1.3, -0.7], [0.1, 5.0, 0.7, 0.1]]) { const b = put(g, k.cyl(0.2, 2.2, "#6b4a30", { r2: 0.12 }), x, y, zz); b.rotation.z = rz; }
    const greens = ["#4f9a56", "#5fae62", "#3f8748", "#74bd6a"];
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 1.5 + ((i * 37) % 10) / 10; put(g, k.ball(0.95 + ((i * 53) % 7) / 10, greens[i % 4]), Math.cos(a) * r, 6.0 + ((i * 71) % 24) / 10, 1.2 + Math.sin(a) * r * 0.6); }
    return { g, update: (_, frame) => { g.rotation.z = Math.sin(frame / 44) * 0.01; } };
  },
  stall: ({ k, p, dark }) => {
    const g = new THREE.Group(), c = p.color ?? "#d2382d";
    // bamboo poles, a sagging cloth awning, shelves of jars, hanging packets
    for (const sx of [-1, 1]) for (const z of [0.2, 2.7]) { put(g, k.cyl(0.1, 8.6, "#c9a45a"), sx * 2.85, 4.3, z); for (let j = 1; j < 5; j++) put(g, k.cyl(0.12, 0.08, "#a8843f"), sx * 2.85, j * 1.7, z); }
    withMat(put(g, k.box(5.7, 8.0, 0.08, "#6a5a48"), 0, 4.0, 0.08), patterned("#6a5a48", "stripe"));
    for (const y of [3.6, 5.0]) { put(g, k.box(5.3, 0.08, 0.6, WOOD_L), 0, y, 0.4); ["#e8825a", GOLD, "#c96b4a", "#f4efe0", "#8fbf6a", "#d2382d", "#7fb8d6"].forEach((col, i) => { put(g, k.cyl(0.22, 0.6, col), -2.2 + i * 0.73, y + 0.36, 0.4); put(g, k.cyl(0.2, 0.08, "#d2382d"), -2.2 + i * 0.73, y + 0.7, 0.4); }); }
    for (let i = 0; i < 9; i++) withMat(put(g, k.box(0.74, 0.06, 3.3, i % 2 ? "#fbf3dc" : c), -2.95 + i * 0.74, 8.75 - Math.sin((i / 8) * Math.PI) * 0.22, 1.5), patterned(i % 2 ? "#fbf3dc" : c, "cloth")).rotation.x = 0.24;
    put(g, k.box(6.4, 0.9, 0.1, c), 0, 8.15, 3.12);
    put(g, labelPlane(p.label || "চা", 5.8, 0.72, k.color(c), "#fff8e0", false, FONT_STACK), 0, 8.15, 3.18);
    for (let i = 0; i < 6; i++) { put(g, k.cyl(0.012, 0.7, "#3a3d4a"), -2.2 + i * 0.9, 7.3, 2.6); put(g, k.box(0.34, 0.46, 0.06, [GOLD, "#d2382d", "#6dae6a", "#3f7fbf", "#e8825a", "#c9a6ff"][i]), -2.2 + i * 0.9, 6.75, 2.6); }
    for (let i = 0; i < 8; i++) put(g, k.box(0.66, 2.3, 0.08, i % 2 ? WOOD : WOOD_L), -2.45 + i * 0.7, 1.15, 2.4);
    put(g, k.box(5.9, 0.14, 1.5, WOOD_L), 0, 2.37, 1.8);
    put(g, k.box(1.0, 0.3, 0.8, "#4a4d5c"), 1.6, 2.6, 1.8); put(g, k.cyl(0.4, 0.62, "#c9ced6", { r2: 0.3 }), 1.6, 3.06, 1.8); put(g, k.cyl(0.05, 0.5, "#c9ced6"), 2.05, 3.1, 1.8).rotation.z = -0.9; put(g, k.ball(0.1, "#2a2536"), 1.6, 3.42, 1.8);
    for (let i = 0; i < 4; i++) put(g, k.cyl(0.13, 0.3, "#fbfbf6", { r2: 0.17 }), -2.1 + i * 0.42, 2.6, 2.0);
    put(g, k.cyl(0.3, 0.5, "#bfe3f5"), -0.2, 2.7, 1.6);
    if (dark) { const l = new THREE.PointLight("#ffd28a", 70, 14, 1.5); put(g, l, 0, 6.6, 2.2); put(g, k.ball(0.18, "#fff6c9", { glow: "#ffe9a8" }), 0, 7.6, 2.0); }
    return { g };
  },
};
/** The room Toon World's people live in: wallpaper over a panelled dado, a picture rail, a patterned rug. */
export function toonRoomTrim(k: Kit, root: THREE.Group, plan: SetPlan, gaps: { x: number; w: number }[]) {
  const clear = (x0: number, x1: number) => !gaps.some((gp) => x1 > gp.x - gp.w / 2 - 0.2 && x0 < gp.x + gp.w / 2 + 0.2);
  // panels along the foot of the wall, skipped where a door stands
  for (let i = 0; i < 24; i++) { const x0 = -9.2 + i * 0.767, x1 = x0 + 0.767; if (!clear(x0, x1)) continue; const pnl = k.box(0.72, 2.3, 0.07, "#efe6d2"); pnl.position.set(x0 + 0.395, 1.45, 0.05); root.add(pnl); }
  for (const [y, h, d] of [[0.16, 0.32, 0.12], [2.75, 0.14, 0.14], [10.4, 0.16, 0.12]] as const) for (let i = 0; i < 24; i++) { const x0 = -9.2 + i * 0.767, x1 = x0 + 0.767; if (y < 8 && !clear(x0, x1)) continue; const r = k.box(0.8, h, d, "#f6efdd"); r.position.set(x0 + 0.395, y, d / 2); root.add(r); }
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.6), new THREE.MeshStandardMaterial({ color: "#b5563f", roughness: 1, map: surface("check") })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.02, 5.2); rug.receiveShadow = true; root.add(rug);
  void plan;
}
export { wallpaper };
