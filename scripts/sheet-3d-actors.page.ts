/**
 * The browser half of scripts/sheet-3d-actors.ts: bundled by esbuild and run in Remotion's own headless Chrome, it
 * builds small Toon World scenes with three.js (the same ActorCard, prop3, Creature3 and change helpers the 3D stage
 * mounts) and leaves one PNG per panel in `window.__shots`. Not part of the app.
 */
import * as THREE from "three";
import type { Character } from "../src/remotion/schema";
import type { ActorNow } from "../src/remotion/stage/play";
import { POSES, type Pose } from "../src/remotion/stage/rig";
import { ActorCard } from "../src/remotion/stage3d/toon/card";
import { Grow3, Puff3, ageScale, applyForm, morphAt } from "../src/remotion/stage3d/toon/change";
import { prop3, holdProp3 } from "../src/remotion/stage3d/props3";
import { Creature3 } from "../src/remotion/stage3d/creature3";
import { propFor } from "../src/remotion/prop";
import { castLooks, toLook2, withColour } from "../src/remotion/character/look";
import { figureFromLook } from "../src/remotion/character/wire";
import { growPlan } from "../src/remotion/stage/events";

type Shot = { name: string; url: string };
declare global { interface Window { __shots?: Shot[]; __done?: boolean; __err?: string } }

const PW = 1600, PH = 900;
const canvas = document.createElement("canvas");
canvas.width = PW; canvas.height = PH;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(PW, PH, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

function stage(bg = "#cfe6ff") {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bg);
  scene.add(new THREE.HemisphereLight("#ffffff", "#8a7a6a", 1.6));
  const sun = new THREE.DirectionalLight("#fff4e0", 2.4);
  sun.position.set(-8, 14, 12); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 20, bottom: -5, near: 1, far: 60 });
  scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 60), new THREE.MeshStandardMaterial({ color: "#d9ccb0", roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(floor);
  return scene;
}
function camera(x: number, y: number, z: number, lookY: number, fov = 30, lookZ = 0) {
  const c = new THREE.PerspectiveCamera(fov, PW / PH, 0.1, 400);
  c.position.set(x, y, z); c.lookAt(x, lookY, lookZ);
  return c;
}
const shots: Shot[] = [];
/** render, then write labels under the things (projected through the camera) */
function snap(name: string, scene: THREE.Scene, cam: THREE.PerspectiveCamera, labels: { at: THREE.Vector3; text: string }[], title: string) {
  renderer.render(scene, cam);
  const out = document.createElement("canvas"); out.width = PW; out.height = PH;
  const g = out.getContext("2d")!;
  g.drawImage(canvas, 0, 0);
  g.font = "600 17px Helvetica, Arial"; g.textAlign = "center";
  for (const l of labels) {
    const p = l.at.clone().project(cam), x = (p.x * 0.5 + 0.5) * PW, y = (-p.y * 0.5 + 0.5) * PH + 22;
    const w = g.measureText(l.text).width + 12;
    g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(x - w / 2, y - 16, w, 22);
    g.fillStyle = "#fff"; g.fillText(l.text, x, y);
  }
  g.textAlign = "left"; g.font = "700 22px Helvetica, Arial";
  g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(0, 0, PW, 34); g.fillStyle = "#fff"; g.fillText(title, 12, 25);
  shots.push({ name, url: out.toDataURL("image/png") });
}
const actor = (who: string, pose: Pose = POSES.stand, more: Partial<ActorNow> = {}): ActorNow => ({ who, x: 540, y: 1500, scale: 1, layer: "mid", face: 1, pose, mood: "neutral", held: null, emote: null, emoteAge: 0, look: [0, 0], spot: "a", from: null, moveT: 1, walking: false, ...more } as ActorNow);
const char = (id: string, more: Record<string, unknown> = {}): Character => ({ id, name: id, gender: "male", age: "adult", skin: "#c68a5e", hair: "short", hairColor: "#1f1612", top: "shirt", topColor: "#3f6fb5", bottom: "pants", bottomColor: "#3b3f52", outer: null, extras: [], build: "average", voice: "", ...more } as unknown as Character);
function card(c: Character, at: THREE.Vector3, cam: THREE.Camera, scene: THREE.Scene, o: { tier?: "hero" | "talk"; pose?: Pose; mood?: ActorNow["mood"]; talk?: number; held?: string | null; scale?: number } = {}): ActorCard {
  const k = new ActorCard(c, { tier: o.tier });
  k.update(actor(c.id, o.pose ?? POSES.stand, { mood: o.mood ?? "neutral", held: (o.held ?? null) as ActorNow["held"] }), at, 0, { talk: o.talk ?? 0, blink: false, frame: 10, screen: "#8fe3ff", dark: false, cam: cam.position });
  k.style({ scale: o.scale ?? 1 });
  scene.add(k.root);
  return k;
}

// ── figures: composed bodies straight from character/body ──
const FIGS: { label: string; fig: Record<string, unknown>; gender?: string; age?: string }[] = [
  { label: "lungi + vest, gamchha", fig: { upper: { kind: "vest", color: "#e9e4d6" }, lower: { kind: "lungi", color: "#2f6fb8", pattern: "checks", color2: "#e9e4d6" }, drape: "gamchha", drapeColor: "#c8323a", hair: "short", facial: "moustache", skin: "#a86a44", feet: "barefoot" } },
  { label: "saree + anchal, bangles", gender: "female", fig: { upper: { kind: "blouse", color: "#7a2a4a" }, lower: { kind: "saree", color: "#d8342e", color2: "#e2b544" }, drape: "anchal", drapeColor: "#d8342e", hair: "bun", acc: ["bangles"], skin: "#c68a5e" } },
  { label: "burqa", gender: "female", fig: { upper: { kind: "burqa", color: "#2a2a3a" }, lower: { kind: "none" }, head: "hijab", skin: "#d9a77e" } },
  { label: "panjabi + pajama, topi", fig: { upper: { kind: "panjabi", color: "#f4f1ea" }, lower: { kind: "pajama", color: "#f4f1ea" }, head: "topi", headColor: "#f4f1ea", facial: "beard", hair: "short", skin: "#8a5a3c" } },
  { label: "salwar kameez + orna", gender: "female", fig: { upper: { kind: "kameez", color: "#3aa064", pattern: "floral", color2: "#f2c230" }, lower: { kind: "salwar", color: "#f2c230" }, drape: "orna", drapeColor: "#f2c230", hair: "braid", skin: "#b9805a" } },
  { label: "schoolboy, bag", age: "child", fig: { age: "child", upper: { kind: "shirt", color: "#f4f1ea", sleeves: "short" }, lower: { kind: "pants", color: "#2f4a8a" }, acc: ["schoolbag", "belt"], hair: "bowl", skin: "#c68a5e", feet: "shoes", footColor: "#1f1d22" } },
  { label: "old man, cane, glasses", age: "old", fig: { age: "old", build: "thin", upper: { kind: "panjabi", color: "#c9b48f" }, lower: { kind: "lungi", color: "#5a6a7a", pattern: "checks", color2: "#d9dde0" }, acc: ["cane", "glasses"], hair: "thin", hairColor: "#d8d4cc", facial: "longBeard", skin: "#9a6a48" } },
  { label: "heavy, shirt, watch", fig: { build: "heavy", height: "tall", upper: { kind: "shirt", color: "#e07a2a", pattern: "stripes", color2: "#f4f1ea" }, lower: { kind: "jeans", color: "#3b5b9a" }, acc: ["watch", "crossbelt"], hair: "receding", facial: "stubble", skin: "#6a4430" } },
  { label: "girl, skirt, plaits", gender: "female", age: "child", fig: { age: "child", upper: { kind: "tshirt", color: "#e05a9a" }, lower: { kind: "skirt", color: "#7b5ac9" }, hair: "plaits", skin: "#d9a77e" } },
  { label: "hoodie, cap, scarf", fig: { upper: { kind: "hoodie", color: "#3b3f52" }, lower: { kind: "jeans", color: "#2f4a6a" }, head: "cap", headColor: "#d8342e", drape: "scarf", drapeColor: "#f2c230", skin: "#e8c4a0", hair: "spiky" } },
];

function panelPeople(tier: "hero" | "talk", name: string, title: string) {
  const scene = stage(), cam = camera(0, 4.2, 34, 3.4, 30), labels: { at: THREE.Vector3; text: string }[] = [];
  FIGS.forEach((f, i) => {
    const x = (i - (FIGS.length - 1) / 2) * 3.0;
    const c = char(`f${i}`, { gender: f.gender ?? "male", age: f.age === "child" ? "child" : f.age === "old" ? "old" : "adult", figure: { v: 1, ...f.fig } });
    card(c, new THREE.Vector3(x, 0, 0), cam, scene, { tier, mood: i % 3 === 0 ? "happy" : "neutral" });
    labels.push({ at: new THREE.Vector3(x, 0, 0), text: f.label });
  });
  snap(name, scene, cam, labels, title);
}

function panelKit() {
  const scene = stage(), cam = camera(0, 4.2, 34, 3.4, 30), labels: { at: THREE.Vector3; text: string }[] = [];
  const asks = [
    { id: "a", text: "rickshaw puller, middle aged", gender: "male", age: "adult" }, { id: "b", text: "grandmother in a white sari", gender: "female", age: "old" },
    { id: "c", text: "young woman student, salwar kameez", gender: "female", age: "young" }, { id: "d", text: "village imam", gender: "male", age: "old" },
    { id: "e", text: "fisherman with a net", gender: "male", age: "adult" }, { id: "f", text: "schoolgirl", gender: "female", age: "child" },
    { id: "g", text: "office worker with a tie", gender: "male", age: "young" }, { id: "h", text: "mother cooking, sari tucked at the waist", gender: "female", age: "adult" },
    { id: "i", text: "farmer", gender: "male", age: "old" }, { id: "j", text: "tea seller", gender: "male", age: "adult" },
  ];
  const recs = castLooks(asks, { seed: 77, era: "now" });
  recs.forEach((rec, i) => {
    const ask = asks[i], x = (i - (recs.length - 1) / 2) * 3.0;
    const r2 = withColour(rec, rec.colour);
    const fig = figureFromLook(r2, 77);
    const c = char(ask.id, { gender: ask.gender, age: ask.age === "young" ? "young" : ask.age, look2: toLook2(r2), ...(fig ? { figure: fig } : {}) });
    card(c, new THREE.Vector3(x, 0, 0), cam, scene, {});
    labels.push({ at: new THREE.Vector3(x, 0, 0), text: rec.costume.label.slice(0, 22) });
  });
  snap("kit", scene, cam, labels, "look kit cast (look2 + figure), as casting.ts makes them");
}

function panelProps() {
  const scene = stage("#e6eef5"), cam = camera(0, 9, 27, 0, 30), labels: { at: THREE.Vector3; text: string }[] = [];
  const list: [string, Record<string, unknown>][] = [
    ["kettle", {}], ["kettle", { steaming: true }], ["hurricane lantern", { lit: true }], ["hurricane lantern", {}], ["kolshi", {}], ["plastic chair", {}],
    ["umbrella", { open: 1 }], ["umbrella", { open: 0 }], ["smartphone", { on: true }], ["book", { open: 1 }], ["book", {}], ["rickshaw", {}],
    ["candle", { lit: true }], ["table fan", { on: true }], ["bucket", { fill: 1 }], ["bucket", { fill: 0 }], ["trunk", { open: 1 }], ["radio", {}],
    ["cup", { fill: 1 }], ["basket", {}], ["hookah", {}], ["bicycle", {}], ["harmonium", {}], ["laptop", { open: 1 }],
  ];
  const cols = 8;
  list.forEach(([w, st], i) => {
    const plan = propFor(w, { seed: 5 + i, style: "toonWorld", state: st });
    // every prop shown about the same size, so the sheet compares shapes, not sizes
    const p = prop3(plan, { scale: 1.9 / (Math.max(plan.w, plan.h) * 0.012) });
    const x = ((i % cols) - (cols - 1) / 2) * 2.9, z = -Math.floor(i / cols) * 4.4 + 3;
    p.root.position.set(x, 0, z); p.root.rotation.y = 0.35; p.animate(12);
    scene.add(p.root);
    labels.push({ at: new THREE.Vector3(x, 0, z), text: `${plan.id}${Object.keys(st).length ? ` ${Object.entries(st).map(([k, v]) => (v === true ? k : `${k} ${v}`)).join(",")}` : ""}`.slice(0, 26) });
  });
  snap("props", scene, cam, labels, "library props as low-poly 3D (prop3), by family, in their states");
}

function panelHeld() {
  const scene = stage(), cam = camera(0, 4.4, 24, 3.6, 30), labels: { at: THREE.Vector3; text: string }[] = [];
  const holds: [string, Record<string, unknown>, Pose, Record<string, unknown>][] = [
    ["umbrella", { open: 1 }, { ...POSES.stand, armN: [40, 150] }, { upper: { kind: "shirt", color: "#2f6fb8" }, lower: { kind: "lungi", color: "#3aa064", pattern: "checks" } }],
    ["hurricane lantern", { lit: true }, { ...POSES.stand, armN: [60, 100] }, { upper: { kind: "kameez", color: "#c8323a" }, lower: { kind: "salwar", color: "#f4f1ea" }, drape: "orna", drapeColor: "#f4f1ea", hair: "braid" }],
    ["kettle", {}, { ...POSES.stand, armN: [50, 90] }, { upper: { kind: "blouse", color: "#2a5a3a" }, lower: { kind: "saree", color: "#e2b544" }, drape: "anchal", drapeColor: "#e2b544", hair: "bun" }],
    ["smartphone", { on: true }, POSES.phone, { upper: { kind: "hoodie", color: "#7b5ac9" }, lower: { kind: "jeans", color: "#2f4a6a" }, hair: "spiky" }],
    ["book", {}, POSES.read, { age: "child", upper: { kind: "shirt", color: "#f4f1ea" }, lower: { kind: "shorts", color: "#2f4a8a" }, hair: "bowl" }],
    ["cup", { fill: 1 }, POSES.drink, { age: "old", upper: { kind: "panjabi", color: "#f4f1ea" }, lower: { kind: "pajama", color: "#f4f1ea" }, head: "topi", facial: "longBeard", hairColor: "#d8d4cc" }],
  ];
  holds.forEach(([w, st, pose, fig], i) => {
    const x = (i - (holds.length - 1) / 2) * 3.6;
    const female = /kameez|blouse/.test(JSON.stringify(fig));
    const c = char(`h${i}`, { gender: female ? "female" : "male", age: (fig as { age?: string }).age === "child" ? "child" : (fig as { age?: string }).age === "old" ? "old" : "adult", figure: { v: 1, skin: ["#c68a5e", "#a86a44", "#d9a77e"][i % 3], ...fig } });
    const k = card(c, new THREE.Vector3(x, 0, 0), cam, scene, { pose });
    const plan = propFor(w, { seed: 9 + i, style: "toonWorld", state: st });
    const p = prop3(plan, { scale: w === "umbrella" ? 0.9 : 1.3 });
    p.animate(12);
    holdProp3(p, k, scene);
    labels.push({ at: new THREE.Vector3(x, 0, 0), text: `${plan.id} at the grip` });
  });
  snap("held", scene, cam, labels, "props held at the hand socket (holdProp3)");
}

function panelCreatures() {
  const scene = stage("#d6ecd2"), cam = camera(0, 8, 15, 0.5, 42, -3), labels: { at: THREE.Vector3; text: string }[] = [];
  const kinds = ["cow", "ছাগল", "goat", "cat", "street dog", "tiger", "deer", "horse", "elephant", "rabbit", "jackal", "mouse", "hen", "duck", "crow", "parrot", "owl", "heron", "ilish", "koi", "catfish", "dolphin", "camel", "buffalo"];
  const cols = 6;
  kinds.forEach((w, i) => {
    const cr = new Creature3(w, 11 + i * 7);
    // shown at about one height (their own sizes differ 20 times); the label says the true size
    const big = 1.7 / (cr.c.size * 6.4);
    const x = ((i % cols) - (cols - 1) / 2) * 2.9, z = -Math.floor(i / cols) * 3.4 + 3;
    cr.root.scale.setScalar(big);
    cr.root.position.set(x, cr.c.plan === "FS" ? 0.6 : 0, z);
    cr.root.rotation.y = -0.35;
    cr.update(14, { walk: i % 3 === 1 ? 1 : 0, talk: i % 4 === 2 ? 0.8 : 0 });
    scene.add(cr.root);
    labels.push({ at: new THREE.Vector3(x, 0, z), text: `${w} (size ${cr.c.size.toFixed(2)})` });
  });
  snap("creatures", scene, cam, labels, "creatures from words and a seed (Creature3: Q4, BW, FS)");
}

function panelSeeds() {
  const scene = stage("#d6ecd2"), cam = camera(0, 9, 25, -1, 30), labels: { at: THREE.Vector3; text: string }[] = [];
  ["goat", "cat", "hen", "rui"].forEach((w, r) => {
    for (let s = 0; s < 6; s++) {
      const cr = new Creature3(w, 100 + s * 31);
      const k = 1.5 / (cr.c.size * 6.4);
      const x = (s - 2.5) * 3.2, z = 3 - r * 3.6;
      cr.root.scale.setScalar(k); cr.root.position.set(x, cr.c.plan === "FS" ? 0.5 : 0, z); cr.root.rotation.y = -0.3; cr.update(20, {});
      scene.add(cr.root);
      labels.push({ at: new THREE.Vector3(x, 0, z), text: `${w} seed ${100 + s * 31}` });
    }
  });
  snap("seeds", scene, cam, labels, "one word, six seeds: goat, cat, hen, rui");
}

function panelMorph() {
  const steps = [0, 0.25, 0.4, 0.55, 0.7, 1];
  (["poof", "silhouette", "blend"] as const).forEach((style) => {
    const scene = stage("#efe6f5"), cam = camera(0, 4.0, 30, 2.8, 30), labels: { at: THREE.Vector3; text: string }[] = [];
    steps.forEach((t, i) => {
      const x = (i - 2.5) * 4, z = 0;
      const m = morphAt({ t: 0, d: 1, style }, t, style === "blend" ? 1 : 1);
      const frog = new Creature3({ kind: "frog", plan: "Q4", color: "#4aa04a", size: 0.18, ears: "none", tail: "none", legs: 0.7, snout: "flat" }, 3);
      frog.root.position.set(x, 0, z); frog.update(0, {}); scene.add(frog.root);
      applyForm(frog.root, m.from, 2);
      const c = char(`m${style}${i}`, { figure: { v: 1, upper: { kind: "panjabi", color: "#2f6fb8", pattern: "border", color2: "#e2b544" }, lower: { kind: "pajama", color: "#f4f1ea" }, head: "none", skin: "#c68a5e" } });
      const k = card(c, new THREE.Vector3(x, 0, z), cam, scene, { mood: "happy" });
      k.style({ variant: m.to.dark > 0.5 ? "shadow" : undefined });
      applyForm(k.root, m.to, 1);
      const puff = new Puff3(2.4, i); puff.root.position.set(x, 0, z + 0.5); puff.update(m.puff, 12); scene.add(puff.root);
      labels.push({ at: new THREE.Vector3(x, 0, z), text: `${style} t ${t}` });
    });
    snap(`morph_${style}`, scene, cam, labels, `morph, ${style} tier: a frog into a prince (morphAt + applyForm${style === "poof" ? " + Puff3" : ""})`);
  });
}

function panelGrowth() {
  const scene = stage("#e8f2e0"), cam = camera(0, 5, 34, 4, 30), labels: { at: THREE.Vector3; text: string }[] = [];
  const plan = growPlan("banyan", { x: 400, y: 600, w: 400, h: 700 }, 9);
  [0.1, 0.3, 0.5, 0.75, 1].forEach((g, i) => {
    const x = (i - 2) * 5, z = -2;
    const gr = new Grow3(plan); gr.update(g); gr.root.position.set(x, 0, z); scene.add(gr.root);
    labels.push({ at: new THREE.Vector3(x, 0, z), text: `banyan growth ${g}` });
  });
  [7, 12, 18, 40, 85].forEach((y, i) => {
    const x = (i - 2) * 5 + 1.6, z = 2;
    const c = char(`g${i}`, { figure: { v: 1, upper: { kind: "shirt", color: "#d8342e" }, lower: { kind: "pants", color: "#3b3f52" }, hair: "short", ...(y >= 70 ? { hairColor: "#d8d4cc", age: "old" } : {}) } });
    card(c, new THREE.Vector3(x, 0, z), cam, scene, { scale: ageScale(y, 30) });
    labels.push({ at: new THREE.Vector3(x, 0, z), text: `age ${y} (scale ${ageScale(y, 30).toFixed(2)})` });
  });
  snap("growth", scene, cam, labels, "growth: a banyan from the 2D grow plan (Grow3) and a card aged by ageScale");
}

(async () => {
  try {
    if (document.fonts?.ready) await document.fonts.ready;
    const only = (new URLSearchParams(location.search).get("only") ?? "").split(",").filter(Boolean);
    const run: [string, () => void][] = [["people", () => panelPeople("hero", "people", "composed bodies (figure) on Toon World cards: hero tier")], ["talk", () => panelPeople("talk", "talk", "the same people at the talk tier (half texture, redrawn on change)")], ["kit", panelKit], ["props", panelProps], ["held", panelHeld], ["creatures", panelCreatures], ["seeds", panelSeeds], ["morph", panelMorph], ["growth", panelGrowth]];
    for (const [n, f] of run) if (!only.length || only.includes(n)) { try { f(); } catch (e) { window.__err = `${window.__err ?? ""}${n}: ${(e as Error).stack}\n`; } }
  } catch (e) { window.__err = String((e as Error).stack ?? e); }
  window.__shots = shots;
  window.__done = true;
})();
