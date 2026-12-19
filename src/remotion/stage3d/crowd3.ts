import * as THREE from "three";
import { EDGE_POSES, FRAMES, POSES, VEHICLE_LEN, VEHICLES, skeleton, type Pose, type Vehicle } from "../crowd/cards";
import { crowdAt, planCrowd, readCrowds, type ContactLike, type CrowdCtx, type CrowdPlan, type Member, type MemberNow } from "../crowd/plan";
import { BODY, type Outfit } from "../crowd/pools";
import { FLOOR } from "../stage/catalog";
import type { Crowd } from "../stage/types";
import { Mold, clamp, disposeTree, fin, noInk, rowZ, solidMat, wx, type Frame3, type Live3 } from "./place3";

/**
 * 3D CROWDS (MASTER item 38, A1 in 3D): the crowd planner's people (crowd/plan.ts: the same seeded places, bodies,
 * outfits, states, ripples and flinches the 2D stage draws) as INSTANCED BILLBOARD CARDS in the world.
 *
 * Toon World is flat people in a solid world, so a crowd is cards too: each member is one instance of a single quad,
 * turned to the camera, its picture a cell of one ATLAS texture drawn once per crowd from the 2D cards' own skeleton
 * (crowd/cards.tsx `skeleton`: the very poses and frames the 2D crowd uses, faceless as the rule says). Animation is
 * "VAT-lite": every frame the CPU picks each member's pose and frame cell (crowdAt, closed form) and writes one
 * small per-instance offset, so 200 people cost one draw call and a few microseconds (T8: ≤ 2 crowds, ≤ 500 sprites).
 * A soft round shadow under each member is a second instanced mesh; vehicles (a jam, a rickshaw stream) are a third.
 *
 * Depth: 2D rows behind the back row of spots are spread out behind the actors outdoors (there is no back wall
 * there), so a crowd of 200 has room to stand in 3D; indoors they keep the 2D rows. Cards sit on the no-ink layer
 * like the actors' own cards. Lenient: junk crowds give null, a frame that fails draws nobody.
 */

export type Crowd3 = Live3 & { plans: CrowdPlan[]; members: number; cost: { tris: number; calls: number } };
export type Crowd3Opts = Pick<CrowdCtx, "avoid" | "pointOf" | "surfaces" | "backdrop"> & {
  /** the shot's frames per second and length in frames (crowdAt's clock) */
  fps?: number; dur?: number;
  /** outdoors the rows behind the actors are spread out in depth (there is no back wall) */
  outdoor?: boolean;
  /** the contact bus's contacts in this shot (frames in the shot's count, stage px) */
  contacts?: readonly ContactLike[];
};

// one card cell: 100 card units across (x -50..50), 150 down (y -118..32: a cheer's hands to a sitter's hanging feet)
const CW = 48, CH = 72, COLS = 21, ROWS = 14, ATLAS = 1024;
const UX0 = -50, UY0 = -118, UW = 100, UH = 150;
/** world units per card unit: a grown-up card (100 units) is a 6.5-unit person, like the actors */
const K = 0.065;
const INK = "#1d1b2e";

/** the colours a member wears, from its CSS variables (crowd/plan.ts) */
const colOf = (m: Member, k: string, d: string) => { const v = m.vars?.[`--${k}`] ?? m.vars?.[k]; return typeof v === "string" && v ? v : d; };

/** One card drawn on a canvas from the 2D cards' skeleton: legs, torso, arms, a faceless head, in flat colour with ink. */
function drawCard(g: CanvasRenderingContext2D, ox: number, oy: number, m: Member, pose: Pose, f: number) {
  const s = skeleton(m.body, pose, f), B = BODY[m.body] ?? BODY.slim, H = B.h, o: Outfit = m.outfit;
  const sc = CW / UW;
  const P = (x: number, y: number): [number, number] => [ox + (x - UX0) * sc, oy + (y - UY0) * sc];
  const top = colOf(m, "top", "#3f6fb5"), bot = colOf(m, "bot", "#3b3f52"), skin = colOf(m, "skin", "#c68b62"), hair = colOf(m, "hair", "#1d1414"), acc = colOf(m, "acc", "#f2c14e");
  g.lineJoin = "round"; g.lineCap = "round";
  const limb = (pts: { x: number; y: number }[], w: number, col: string) => {
    g.strokeStyle = INK; g.lineWidth = (w + 2.2) * sc; g.beginPath(); pts.forEach((p, i) => { const [x, y] = P(p.x, p.y); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
    g.strokeStyle = col; g.lineWidth = w * sc; g.stroke();
  };
  const shape = (pts: { x: number; y: number }[], col: string) => { g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 1.1; g.beginPath(); pts.forEach((p, i) => { const [x, y] = P(p.x, p.y); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); g.fill(); g.stroke(); };
  const dot = (c: { x: number; y: number }, r: number, col: string) => { const [x, y] = P(c.x, c.y); g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r * sc, 0, Math.PI * 2); g.fill(); g.stroke(); };
  const limbW = 0.07 * H * B.w, armW = 0.05 * H * Math.min(1.15, B.w), cx = s.head.x, neckY = s.sy, hipY = s.hip;
  const tube = o.bottom === "lungi" || o.bottom === "skirt" || o.top === "sari" || o.top === "robe";
  if (o.head === "long" && !m.ghost) shape([{ x: cx - s.r * 1.05, y: s.head.y }, { x: cx + s.r * 1.05, y: s.head.y }, { x: cx + s.sw * 0.9, y: neckY + 0.12 * H }, { x: cx - s.sw * 0.9, y: neckY + 0.12 * H }], hair);
  if (m.ghost) shape([{ x: cx - s.sw, y: neckY }, { x: cx + s.sw, y: neckY }, { x: s.hw * 1.6, y: -0.1 * H }, { x: -s.hw * 1.6, y: -0.1 * H }], top);
  else if (s.lap) { shape([s.kL, { x: cx, y: hipY - 0.06 * H }, s.kR, { x: cx, y: -0.005 * H }], o.top === "sari" ? top : bot); dot(s.fL, 0.025 * H, skin); dot(s.fR, 0.025 * H, skin); }
  else if (tube) {
    const span = Math.max(Math.abs(s.fL.x), Math.abs(s.fR.x), Math.abs(s.kL.x), Math.abs(s.kR.x)) + 0.045 * H, hem = s.hemY;
    limb([{ x: s.fL.x, y: hem - 2 }, s.fL], armW * 0.8, skin); limb([{ x: s.fR.x, y: hem - 2 }, s.fR], armW * 0.8, skin);
    shape([{ x: cx - s.hw * 1.1, y: hipY - 0.02 * H }, { x: cx + s.hw * 1.1, y: hipY - 0.02 * H }, { x: span, y: hem }, { x: -span, y: hem }], o.top === "sari" || o.top === "robe" ? top : bot);
  } else {
    for (const [k, ft] of [[s.kL, s.fL], [s.kR, s.fR]] as const) {
      const hp = { x: (k.x > 0 ? 1 : -1) * s.hw * 0.6 + cx * 0.5, y: hipY };
      if (o.bottom === "shorts") { limb([k, ft], limbW * 0.7, skin); limb([hp, { x: (hp.x + k.x) / 2, y: (hp.y + k.y) / 2 + 0.03 * H }], limbW * 1.2, bot); }
      else limb([hp, k, ft], limbW, bot);
      dot({ x: ft.x, y: ft.y - 0.008 * H }, 0.024 * H, hair);
    }
  }
  if (!m.ghost) {
    const tunic = o.top === "panjabi" || o.top === "kameez" || o.top === "frock";
    const bottom = tunic && !s.lap && !EDGE_POSES.has(pose) ? Math.max(hipY + 0.02 * H, hipY + 0.22 * H) : hipY + 0.02 * H, flare = tunic ? 1.35 : 1;
    shape([{ x: cx - s.sw, y: neckY + 0.015 * H }, { x: cx + s.sw, y: neckY + 0.015 * H }, { x: cx + s.hw * flare, y: bottom }, { x: cx - s.hw * flare, y: bottom }], o.top === "sari" ? acc : top);
    if (o.top === "sari") shape([{ x: cx + s.sw, y: neckY + 0.01 * H }, { x: cx + s.sw * 0.1, y: neckY }, { x: cx - s.hw * 1.05, y: hipY - 0.04 * H }, { x: cx - s.hw * 0.3, y: hipY + 0.01 * H }], top);
    if (o.extra === "gamchha" || o.extra === "orna") limb([{ x: cx - s.sw * 0.9, y: neckY + 0.1 * H }, { x: cx, y: neckY + 0.02 * H }, { x: cx + s.sw * 0.9, y: neckY + 0.1 * H }], armW * 0.7, acc);
  }
  const sleeve = o.top === "vest" || o.top === "sari" ? null : top, longSleeve = o.top === "panjabi" || o.top === "kameez" || o.top === "robe";
  for (const [e, a, side] of [[s.eL, s.aL, -1], [s.eR, s.aR, 1]] as const) {
    const sh = { x: cx + side * s.sw * 0.92, y: neckY + 0.03 * H };
    limb([sh, e, a], armW, skin);
    if (sleeve) limb(longSleeve ? [sh, e, { x: e.x + (a.x - e.x) * 0.75, y: e.y + (a.y - e.y) * 0.75 }] : [sh, { x: (sh.x + e.x) / 2, y: (sh.y + e.y) / 2 }], armW * 1.12, sleeve);
  }
  // the head: faceless always (no clone faces below the hero ring); hair, a cover or a bun
  const hd = s.head, r = s.r;
  if (o.head === "cover") dot({ x: hd.x, y: hd.y - r * 0.08 }, r * 1.2, o.top === "sari" ? top : acc);
  dot(hd, r, m.back && o.head !== "bald" && o.head !== "cover" ? hair : skin);
  if (!m.back && (o.head === "short" || o.head === "long" || o.head === "bun" || o.head === "plait")) { const [x, y] = P(hd.x, hd.y); g.fillStyle = hair; g.beginPath(); g.arc(x, y, r * sc * 1.02, Math.PI, Math.PI * 2); g.fill(); }
  if (o.head === "bun") dot({ x: hd.x, y: hd.y - r * 1.05 }, r * 0.42, hair);
  if (o.extra === "basket") shape([{ x: hd.x - r * 1.6, y: hd.y - r * 0.9 }, { x: hd.x + r * 1.6, y: hd.y - r * 0.9 }, { x: hd.x + r * 1.15, y: hd.y - r * 0.15 }, { x: hd.x - r * 1.15, y: hd.y - r * 0.15 }], "#b98a4a");
  if (o.extra === "stick" && !s.lap) limb([s.aR, { x: s.aR.x + 0.03 * H, y: EDGE_POSES.has(pose) ? 0.27 * H : 0 }], armW * 0.45, "#b98a4a");
}

/** a vehicle card, side on: a body in the member's colour, windows, wheels (two frames: the wheels turn) */
function drawVehicle(g: CanvasRenderingContext2D, ox: number, oy: number, w: number, h: number, kind: Vehicle, col: string, f: number) {
  g.lineJoin = "round"; g.strokeStyle = INK; g.lineWidth = 2;
  const by = oy + h * 0.78, bx0 = ox + w * 0.06, bx1 = ox + w * 0.94;
  const box = (x0: number, y0: number, x1: number, y1: number, c: string) => { g.fillStyle = c; g.beginPath(); g.roundRect(x0, y0, x1 - x0, y1 - y0, 6); g.fill(); g.stroke(); };
  if (kind === "rickshaw") { box(ox + w * 0.15, oy + h * 0.35, ox + w * 0.55, by - h * 0.15, col); g.fillStyle = "#2a2a30"; g.beginPath(); g.arc(ox + w * 0.35, oy + h * 0.38, w * 0.2, Math.PI, 0); g.fill(); g.stroke(); g.beginPath(); g.moveTo(ox + w * 0.55, by - h * 0.2); g.lineTo(ox + w * 0.85, by - h * 0.35); g.stroke(); }
  else if (kind === "boat") { g.fillStyle = col; g.beginPath(); g.moveTo(bx0, by - h * 0.3); g.quadraticCurveTo(ox + w / 2, by + h * 0.05, bx1, by - h * 0.3); g.closePath(); g.fill(); g.stroke(); box(ox + w * 0.35, by - h * 0.55, ox + w * 0.62, by - h * 0.3, "#c8a86a"); return; }
  else {
    const tall = kind === "bus" || kind === "truck" ? 0.62 : kind === "cng" ? 0.55 : 0.4;
    box(bx0, by - h * tall, bx1, by - h * 0.08, col);
    const nw = kind === "bus" ? 6 : kind === "truck" ? 1 : 2;
    for (let i = 0; i < nw; i++) box(bx0 + (i + 0.15) * ((bx1 - bx0) / nw), by - h * tall + h * 0.07, bx0 + (i + 0.85) * ((bx1 - bx0) / nw), by - h * tall + h * (kind === "bus" ? 0.25 : 0.2), "#bfe0f0");
    if (kind === "truck") box(bx0 + (bx1 - bx0) * 0.3, by - h * 0.75, bx1, by - h * 0.12, "#8a6a40");
  }
  for (const wx0 of kind === "rickshaw" ? [0.25, 0.85] : [0.22, 0.78]) { const cx = ox + w * wx0, r = h * 0.13; g.fillStyle = "#1a1a20"; g.beginPath(); g.arc(cx, by - r * 0.6, r, 0, Math.PI * 2); g.fill(); g.strokeStyle = "#8a8a90"; g.beginPath(); const a = f * 0.8; g.moveTo(cx + Math.cos(a) * r * 0.7, by - r * 0.6 + Math.sin(a) * r * 0.7); g.lineTo(cx - Math.cos(a) * r * 0.7, by - r * 0.6 - Math.sin(a) * r * 0.7); g.stroke(); g.strokeStyle = INK; }
}

/** the atlas shader: one quad, each instance shows its own cell (aOff), lit like the actors' cards */
function cardMaterial(tex: THREE.Texture, cell: [number, number], ghost: boolean): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: "#ffffff", emissiveIntensity: ghost ? 0.8 : 0.45, alphaTest: 0.4, side: THREE.DoubleSide, transparent: ghost, opacity: ghost ? 0.6 : 1 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCell = { value: new THREE.Vector2(cell[0], cell[1]) };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aOff;\nuniform vec2 uCell;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = uv * uCell + aOff;\n#endif\n#ifdef USE_EMISSIVEMAP\nvEmissiveMapUv = uv * uCell + aOff;\n#endif");
  };
  mat.customProgramCacheKey = () => `crowd3atlas${ghost ? 1 : 0}`;
  return mat;
}

/** Plans the shot's crowds the way the 2D layer does (≤ 2, read leniently) */
function plansOf(crowds: unknown, ctx: CrowdCtx): CrowdPlan[] {
  const list: Crowd[] = Array.isArray(crowds) && crowds.every((c) => c && typeof c === "object" && Array.isArray((c as Crowd).keys) && typeof (c as Crowd).count === "number") ? (crowds as Crowd[]) : readCrowds({ crowds });
  return list.slice(0, 2).map((c) => planCrowd(c, ctx));
}

/**
 * The 3D crowds of a shot. `layout` is the set's layout (play.ts pl.layout), `seed` the shot's seed. Mount `root`
 * inside the set transform (a crowd on a carrier rocks with it); call `update(frameInShot, { camera })`.
 */
export function crowd3(crowds: unknown, layout: CrowdCtx["layout"], seed: number, opts: Crowd3Opts = {}): Crowd3 | null {
  if (crowds === undefined || crowds === null || !layout) return null;
  try {
    const fps = fin(opts.fps, 30) || 30, dur = Math.max(1, fin(opts.dur, fps * 4));
    const plans = plansOf(crowds, { layout, seed: fin(seed, 0) >>> 0, fps, dur, avoid: opts.avoid, pointOf: opts.pointOf, surfaces: opts.surfaces, backdrop: opts.backdrop });
    if (!plans.length || !plans.some((p) => p.members.length)) return null;
    return buildCrowd(plans, opts, fps, dur);
  } catch { return null; }
}

function buildCrowd(plans: CrowdPlan[], opts: Crowd3Opts, fps: number, dur: number): Crowd3 | null {
  if (typeof document === "undefined") return null;
  const root = new THREE.Group(); root.name = "crowd3";
  const outdoor = opts.outdoor !== false;
  /** a member's floor row as a world z: outdoors the rows behind the actors' back row open out in depth */
  const zOf = (row: number) => (outdoor && row < FLOOR + 222 ? 2.7 - (FLOOR + 222 - row) * 0.055 : rowZ(row));
  const people = plans.flatMap((p) => p.members.filter((m) => !m.vehicle).map((m) => ({ p, m })));
  const cars = plans.flatMap((p) => p.members.filter((m) => !!m.vehicle).map((m) => ({ p, m })));

  // which poses and frames this shot will show: sampled from the closed form (a few dozen frames, microseconds)
  const used = new Set<string>(["idle.0", "idle.1"]);
  for (let f = 0; f <= dur; f += Math.max(1, Math.floor(dur / 36))) for (const p of plans) for (const n of crowdAt(p, f, { fps, dur, contacts: opts.contacts })) if (!n.m.vehicle) used.add(`${n.pose}.${n.frame}`);
  // the flinch poses contacts can call up (panic, the seated cheers) are always ready
  for (const ps of ["panic", "site_cheer", "sitg_cheer", "half"] as Pose[]) for (let i = 0; i < (FRAMES[ps] ?? 1); i++) used.add(`${ps}.${i}`);
  const frames = [...used].filter((k) => POSES.includes(k.split(".")[0] as Pose));
  const frameIx = new Map(frames.map((k, i) => [k, i]));
  const nLooks = Math.max(1, Math.min(people.length || 1, Math.floor((COLS * ROWS) / Math.max(1, frames.length))));
  // looks: the first members of distinct dress become the drawn looks; everyone else wears the nearest of them
  const looks: Member[] = [], lookKey = (m: Member) => `${m.body}.${m.outfit.top}.${m.outfit.bottom}.${m.outfit.head}.${m.outfit.extra}.${m.back ? 1 : 0}.${m.ghost ? 1 : 0}`;
  const seenKey = new Set<string>();
  for (const { m } of people) { if (looks.length >= nLooks) break; const k = `${lookKey(m)}.${colOf(m, "top", "")}`; if (!seenKey.has(k)) { seenKey.add(k); looks.push(m); } }
  for (const { m } of people) { if (looks.length >= nLooks) break; if (!looks.includes(m)) looks.push(m); }
  const lookOf = new Map<Member, number>();
  for (const { m } of people) {
    let i = looks.indexOf(m);
    if (i < 0) { const k = lookKey(m); i = looks.findIndex((l) => lookKey(l) === k); }
    if (i < 0) i = looks.findIndex((l) => l.body === m.body && l.back === m.back);
    lookOf.set(m, i < 0 ? m.i % looks.length : i);
  }
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = ATLAS;
  const g = canvas.getContext("2d");
  if (!g) return null;
  looks.forEach((m, li) => frames.forEach((k, fi) => {
    const cell = li * frames.length + fi, cx = (cell % COLS) * CW, cy = Math.floor(cell / COLS) * CH;
    const [pose, f] = k.split(".");
    try { drawCard(g, cx, cy, m, pose as Pose, Number(f)); } catch { /* a cell that cannot be drawn stays empty */ }
  }));
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.userData.own = true;
  const cellUV: [number, number] = [CW / ATLAS, CH / ATLAS];
  const ghost = plans.some((p) => p.pool.ghost);
  const quad = new THREE.PlaneGeometry(UW * K, UH * K).translate(0, (-(UY0 + UH / 2)) * K, 0);
  const N = Math.max(1, people.length);
  const cards = new THREE.InstancedMesh(quad, cardMaterial(tex, cellUV, ghost), N);
  const aOff = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2);
  quad.setAttribute("aOff", aOff);
  cards.frustumCulled = false; cards.name = "crowd3.cards";
  cards.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3);
  people.forEach(({ m }, i) => { const k = 0.86 + ((m.i * 7919 + Math.floor(m.phase * 1000)) % 100) / 400; cards.setColorAt(i, new THREE.Color(k, k, k)); });
  root.add(cards);
  // soft round shadows on the ground
  const shadowGeo = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
  const shadows = new THREE.InstancedMesh(shadowGeo, new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.22, depthWrite: false }), N + cars.length);
  shadows.frustumCulled = false; shadows.renderOrder = 1; root.add(shadows);

  // vehicles: their own small atlas, 6 kinds × 2 frames, coloured by member
  let vehicles: THREE.InstancedMesh | null = null, vAOff: THREE.InstancedBufferAttribute | null = null;
  const vCols = [...new Set(cars.map(({ m }) => colOf(m, "top", "#d23a3a")))].slice(0, 4);
  if (cars.length) {
    const vc = document.createElement("canvas"); vc.width = 1024; vc.height = 512;
    const vg = vc.getContext("2d");
    if (vg) {
      // cells 128 × 64: column = kind × 2 + frame (12), row = colour (≤ 4)
      VEHICLES.forEach((kind, ki) => [0, 1].forEach((f) => vCols.forEach((col, ci) => drawVehicle(vg, (ki * 2 + f) * 80, ci * 64, 80, 64, kind, col, f))));
      const vt = new THREE.CanvasTexture(vc); vt.colorSpace = THREE.SRGBColorSpace; vt.userData.own = true;
      const vq = new THREE.PlaneGeometry(1, 0.8).translate(0, 0.4, 0);
      vAOff = new THREE.InstancedBufferAttribute(new Float32Array(cars.length * 2), 2);
      vq.setAttribute("aOff", vAOff);
      vehicles = new THREE.InstancedMesh(vq, cardMaterial(vt, [80 / 1024, 64 / 512], false), cars.length);
      vehicles.frustumCulled = false; vehicles.name = "crowd3.vehicles"; root.add(vehicles);
    }
  }
  noInk(root);

  // supports a crowd rests on (mats, chairs, benches, steps): simple low-poly pieces under the people
  const sup = new Mold();
  for (const p of plans) for (const s of p.supports.slice(0, 80)) {
    const a = s.surface?.a, b = s.surface?.b;
    if (!a || !b) continue;
    const x0 = wx(a.x), x1 = wx(b.x), z = zOf(fin(s.z, FLOOR + 200)), len = Math.abs(x1 - x0), cx = (x0 + x1) / 2;
    if (s.part === "front" && s.support !== "steps") continue;
    if (s.support === "mat") sup.box(len, 0.04, 1, "#c8a050", cx, 0, z);
    else if (s.support === "benches") { sup.box(len, 0.15, 0.8, "#8e5d3c", cx, 1.6, z); for (const x of [x0, x1]) sup.box(0.15, 1.6, 0.6, "#6e4630", x, 0, z); }
    else if (s.support === "chairs") for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x += 1.5) { sup.box(1.1, 0.12, 1, "#d23a3a", x, 1.6, z); sup.box(1.1, 1.6, 0.12, "#d23a3a", x, 1.6, z - 0.5); }
    else if (s.support === "steps") sup.box(len, Math.max(0.3, fin(s.surface.height, 30) * 0.0115), 1.2, "#b8b0a0", cx, 0, z);
  }
  const supObj = sup.build(solidMat());
  if (supObj) root.add(supObj);

  const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), S4 = new THREE.Vector3(), P4 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), CAM = new THREE.Vector3();
  const pIndex = new Map(people.map(({ m }, i) => [m, i]));
  const cIndex = new Map(cars.map(({ m }, i) => [m, i]));
  const hide = (mesh: THREE.InstancedMesh, i: number) => { M4.makeScale(0, 0, 0); mesh.setMatrixAt(i, M4); };
  const update = (frame: number, f: Frame3 = {}) => {
    const cam = f.camera ? f.camera.getWorldPosition(CAM) : CAM.set(0, 6, 50);
    for (let i = 0; i < N; i++) hide(cards, i);
    for (let i = 0; i < shadows.count; i++) hide(shadows, i);
    if (vehicles) for (let i = 0; i < cars.length; i++) hide(vehicles, i);
    for (const p of plans) {
      let now: MemberNow[] = [];
      try { now = crowdAt(p, fin(frame, 0), { fps, dur, contacts: opts.contacts }); } catch { now = []; }
      for (const n of now) {
        const m = n.m, x = wx(n.x), z = zOf(n.z), lift = Math.max(0, ((n.z - n.y) / Math.max(0.05, n.unit)) * K);
        if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
        // turned to the camera (a card), mirrored for the way the member faces
        const yaw = Math.atan2(cam.x - x, cam.z - z);
        Q4.setFromAxisAngle(UP, yaw);
        if (m.vehicle && vehicles && vAOff) {
          const i = cIndex.get(m); if (i === undefined) continue;
          const len = VEHICLE_LEN[m.vehicle] * K, ki = VEHICLES.indexOf(m.vehicle), ci = Math.max(0, vCols.indexOf(colOf(m, "top", "#d23a3a")));
          vAOff.setXY(i, ((ki * 2 + (n.frame % 2)) * 80) / 1024, 1 - ((ci + 1) * 64) / 512);
          M4.compose(P4.set(x, lift, z), Q4, S4.set(len * n.face, len, 1)); vehicles.setMatrixAt(i, M4);
          M4.compose(P4.set(x, 0.02, z), new THREE.Quaternion(), S4.set(len * 0.5, 1, len * 0.18)); shadows.setMatrixAt(N + i, M4);
          continue;
        }
        const i = pIndex.get(m); if (i === undefined) continue;
        const li = lookOf.get(m) ?? 0, fi = frameIx.get(`${n.pose}.${n.frame}`) ?? frameIx.get(`${n.pose}.0`) ?? 0, cell = li * frames.length + fi;
        aOff.setXY(i, ((cell % COLS) * CW) / ATLAS, 1 - ((Math.floor(cell / COLS) + 1) * CH) / ATLAS);
        // an edge-sitter's card is anchored at the hips (y 0 of the card at the seat line); others at the feet
        const s = (BODY[m.body]?.h ?? 100) / 100 * (n.alpha < 0.05 ? 0 : 1);
        P4.set(x, lift, z);
        const roll = (n.rot * Math.PI) / 180;
        M4.compose(P4, Q4.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -roll)), S4.set(s * n.face, s, s));
        cards.setMatrixAt(i, M4);
        const r = 0.9 * s * (m.rest === "stand" ? 1 : 1.3);
        M4.compose(P4.set(x, 0.015 + (lift > 0.3 ? lift : 0), z), new THREE.Quaternion(), S4.set(r, 1, r * 0.55)); shadows.setMatrixAt(i, M4);
      }
    }
    cards.instanceMatrix.needsUpdate = true; aOff.needsUpdate = true; shadows.instanceMatrix.needsUpdate = true;
    if (vehicles && vAOff) { vehicles.instanceMatrix.needsUpdate = true; vAOff.needsUpdate = true; }
  };
  update(0);
  return {
    root, plans, members: people.length + cars.length, cost: { tris: 2 * (N + cars.length) + (supObj ? 100 : 0), calls: 2 + (vehicles ? 1 : 0) + (supObj ? 1 : 0) },
    update: (frame, f) => { try { update(frame, f); } catch { /* a crowd that cannot play draws nobody */ } },
    dispose: () => { disposeTree(root); tex.dispose(); },
  };
}

/** the poses the atlas can hold for a shot, for the sheet and checks */
export const crowd3Capacity = (framesUsed: number) => Math.floor((COLS * ROWS) / Math.max(1, clamp(framesUsed, 1, COLS * ROWS)));
