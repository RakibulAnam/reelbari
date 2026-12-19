import * as THREE from "three";
import type { Prim, PropFamily, PropPlan } from "../prop/types";
import { KITS, surface } from "./kit";

/**
 * LIBRARY PROPS IN TOON WORLD (MASTER items 27 and 38): the prop system plans every prop as flat marks, each with a
 * HINT of its shape (an ellipse, a cylinder, a dome, a capsule, a ring, a rect ...), its role (body, lid, handle,
 * flame, wheel, screen ...) and its colour, already in the state it was asked for (the lid open, the fill level, the
 * flame only when lit). Until now the 3D stage drew such a prop as a flat card. This turns the same plan into a cheap,
 * solid low-poly model in the toon world's own materials, so a kettle is round, a chair has depth, a lantern glows
 * and lights what is near it, and the thing a hand holds sits at its grip socket.
 *
 * The rule that makes it general (no per-prop modelling): every mark becomes one primitive by its hint, and its depth
 * comes from its FAMILY. Round things (vessels, containers, lights, food, toys, nature, religious objects) are turned
 * on their vertical axis, so an ellipse becomes an egg and a cylinder a drum; flat-faced things (furniture, vehicles,
 * devices, paper, tools) are slabs as deep as the family says, with their legs and wheels repeated at the back. A mark
 * drawn on top of earlier marks (a label, a screen, a stripe of detail) sits ON their front surface, as the 2D drawing
 * implies. Patterns ride along as the kit's stripe or check texture. A plan can be rebuilt per state; the build is
 * cached by the plan's signature and state, so a prop asked for every frame is built once.
 *
 * Units: the plan is in rig units (a grown-up stands about 540); the 3D stage builds people at 1.2 per 100 stage
 * pixels, so one rig unit is 0.012 world units here too. The prop's origin is the middle of its base on the floor.
 * Nothing here throws: a bad plan gives an empty group.
 */
export const RIG_TO_WORLD = 0.012;

const REVOLVE_FAMILIES = new Set<PropFamily>(["vessel", "container", "light", "food", "toy", "nature", "religious"]);
/** how deep a flat-faced family is, against the prop's width */
const DEPTH: Partial<Record<PropFamily, number>> = {
  furniture: 0.75, vehicle: 0.5, electronics: 0.16, paper: 0.12, tool: 0.18, instrument: 0.32, cloth: 0.1, wearable: 0.3,
  weapon_comic: 0.16, medical: 0.3, container: 0.7, vessel: 0.8, light: 0.6, food: 0.7, toy: 0.5, nature: 0.6, religious: 0.4,
};
/** roles that make up a prop's mass (others are drawn on its surface) */
const MASS = new Set(["body", "cloth", "wood", "metal", "glass", "lid", "content", "liquid", "leaf", "blade", "paper"]);
const LEGS = new Set(["wood", "metal", "wheel"]);

type Box = { cx: number; cy: number; w: number; h: number; d: number; round: boolean };

/** a prim's hint moved by its own SVG transform (a lid rotated open about its hinge, a part nudged up) */
function placedHint(p: Prim): NonNullable<Prim["hint"]> | null {
  const h = p.hint;
  if (!h) return null;
  if (![h.cx, h.cy, h.w, h.h].every(Number.isFinite)) return null;
  let cx = h.cx, cy = h.cy, rot = h.rot ?? 0, sx = 1, sy = 1;
  if (p.tf) {
    // applied right to left, as SVG does
    const ops = [...p.tf.matchAll(/(translate|rotate|scale)\(([^)]*)\)/g)].map((m) => [m[1], m[2].split(/[\s,]+/).filter(Boolean).map(Number)] as const).reverse();
    for (const [op, a] of ops) {
      if (a.some((v) => !Number.isFinite(v))) continue;
      if (op === "translate") { cx += a[0] ?? 0; cy += a[1] ?? 0; }
      else if (op === "scale") { const kx = a[0] ?? 1, ky = a[1] ?? kx; cx *= kx; cy *= ky; sx *= kx; sy *= ky; }
      else { const ang = ((a[0] ?? 0) * Math.PI) / 180, ox = a[1] ?? 0, oy = a[2] ?? 0, c = Math.cos(ang), s = Math.sin(ang); const x = cx - ox, y = cy - oy; cx = ox + x * c - y * s; cy = oy + x * s + y * c; rot += a[0] ?? 0; }
    }
  }
  return { ...h, cx, cy, w: h.w * Math.abs(sx), h: h.h * Math.abs(sy), rot };
}

const matCache = new Map<string, THREE.Material>();
/** the toon world's own material for a colour (cached), glowing for lights and flames, textured for a pattern */
function matFor(color: string, o: { glow?: boolean; pat?: string; op?: number } = {}): THREE.Material {
  const key = `${color}|${o.glow ? 1 : 0}|${o.pat ?? ""}|${(o.op ?? 1).toFixed(2)}`;
  let m = matCache.get(key);
  if (m) return m;
  if (o.glow) m = new THREE.MeshBasicMaterial({ color, transparent: (o.op ?? 1) < 1, opacity: o.op ?? 1, toneMapped: false });
  else {
    const std = KITS.toonWorld.mat(color) as THREE.MeshStandardMaterial;
    if (o.pat === "stripes" || o.pat === "bands" || o.pat === "band" || o.pat === "border") std.map = surface("stripe");
    else if (o.pat === "checks" || o.pat === "weave") std.map = surface("check");
    if ((o.op ?? 1) < 0.98) { std.transparent = true; std.opacity = o.op ?? 1; }
    m = std;
  }
  if (matCache.size > 400) matCache.clear();
  matCache.set(key, m);
  return m;
}

const GEO = {
  ball: new THREE.SphereGeometry(0.5, 14, 10),
  half: new THREE.SphereGeometry(0.5, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 14),
  box: new THREE.BoxGeometry(1, 1, 1),
  cone: new THREE.ConeGeometry(0.5, 1, 12),
  rod: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
  torus: new THREE.TorusGeometry(0.5, 0.08, 6, 18),
  disc: new THREE.CylinderGeometry(0.5, 0.5, 1, 18),
};
const meshOf = (g: THREE.BufferGeometry, m: THREE.Material, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; return o; };

/** the z of the front surface of what was built so far, at a point (so a detail sits on it) */
function frontAt(boxes: Box[], x: number, y: number): number {
  let z = 0;
  for (const b of boxes) {
    const dx = (x - b.cx) / (b.w / 2), dy = (y - b.cy) / (b.h / 2);
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) continue;
    const f = b.round ? (b.d / 2) * Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy)) : b.d / 2;
    z = Math.max(z, f);
  }
  return z;
}

export type Prop3 = {
  root: THREE.Group;
  plan: PropPlan;
  /** the grip socket in the prop's own space (world units), where a hand holds it; null when not hand-held */
  grip: THREE.Vector3 | null;
  /** the size it was built at (world units) */
  size: { w: number; h: number; d: number };
  /** flames flicker, fans spin, a light pulses a little: call every frame (cheap) */
  animate: (frame: number) => void;
};

/**
 * One library prop as a low-poly 3D model. `scale` multiplies its plan size (a hand prop held by a child is the
 * same prop); `light: false` leaves out the point light of a lit lamp (a crowded set may want fewer lights).
 */
export function prop3(plan: PropPlan | null | undefined, o: { scale?: number; light?: boolean } = {}): Prop3 {
  const root = new THREE.Group();
  root.name = `prop3:${plan?.id ?? "none"}`;
  const empty: Prop3 = { root, plan: plan as PropPlan, grip: null, size: { w: 0, h: 0, d: 0 }, animate: () => undefined };
  if (!plan || !Array.isArray(plan.prims)) return empty;
  try {
    const k = RIG_TO_WORLD * (Number.isFinite(o.scale) && (o.scale as number) > 0 ? (o.scale as number) : 1);
    const fam = plan.family, round = REVOLVE_FAMILIES.has(fam);
    // a two-wheeler is as thin as its frame, and its wheels are one behind the other, not a pair side by side
    const inline = fam === "vehicle" && /bicycle|cycle|bike|scooter|motor/i.test(`${plan.id} ${plan.kind}`);
    const W = Math.max(1, plan.w), slabD = Math.max(4, W * (inline ? 0.08 : DEPTH[fam] ?? 0.3));
    // the model is built in rig units inside `body`, then scaled once
    const body = new THREE.Group();
    body.scale.set(k, k, k);
    body.rotation.z = (-(plan.tilt || 0) * Math.PI) / 180;
    root.add(body);
    const boxes: Box[] = [];
    const flames: { m: THREE.Object3D; s: THREE.Vector3; ph: number }[] = [];
    const spins: { m: THREE.Object3D; speed: number }[] = [];
    const patOf = new Map<string, string>();
    for (const p of plan.prims) if (p.pat && p.clip) patOf.set(p.clip, p.pat);
    let order = 0, glowAt: THREE.Vector3 | null = null, glowCol = "#ffd27a";
    for (const p of plan.prims) {
      const h = placedHint(p);
      const color = (p.fill ?? p.stroke ?? "").slice(0, 7);
      if (!h || !/^#[0-9a-f]{6}$/i.test(color)) continue;
      const role = p.role ?? "body";
      if (role === "shadow" || role === "steam" || role === "smoke" || role === "text" || role === "fx" || (p.op ?? 1) < 0.15) continue;
      const w = Math.max(1, h.w), hh = Math.max(1, h.h), rot = ((h.rot ?? 0) * Math.PI) / 180;
      const glow = !!p.glow || role === "flame" || role === "glow";
      const mat = matFor(color, { glow, pat: patOf.get(p.d), op: p.op });
      const mass = MASS.has(role) && order < 3 ? true : MASS.has(role) && w * hh > (plan.w * plan.h) * 0.06;
      const surfZ = frontAt(boxes, h.cx, h.cy);
      let obj: THREE.Object3D | null = null, d = 0;
      const put = (geo: THREE.BufferGeometry, sx: number, sy: number, sz: number, z: number) => { const m = meshOf(geo, mat, !glow); m.scale.set(sx, sy, sz); m.position.set(h.cx, -h.cy, z); m.rotation.z = -rot; return m; };
      switch (h.shape) {
        case "line": case "capsule": {
          // a stick, a leg, a handle bar, a spout: a rod along its length
          const len = w, th = Math.max(1.5, h.shape === "line" ? (h.thick ?? hh) : hh);
          const z = mass || LEGS.has(role) ? 0 : surfZ + th / 2;
          const g = new THREE.Group(); g.position.set(h.cx, -h.cy, 0); g.rotation.z = -rot;
          const rod = meshOf(GEO.rod, mat, !glow); rod.scale.set(th, len, th); rod.rotation.z = Math.PI / 2;
          // furniture and vehicle legs and bars stand at the front and the back
          const pair = !round && !inline && (role === "wood" || role === "metal" || role === "body") && (fam === "furniture" || fam === "vehicle");
          if (pair) for (const s of [-1, 1]) { const r2 = rod.clone(); r2.position.z = s * slabD * 0.42; g.add(r2); }
          else { rod.position.z = z; g.add(rod); }
          obj = g; d = th;
          break;
        }
        case "ring": {
          const t = meshOf(GEO.torus, mat, !glow);
          t.scale.set(w, hh, Math.max(4, (h.thick ?? 3) * 1.5));
          t.position.set(h.cx, -h.cy, 0); t.rotation.z = -rot;
          obj = t; d = 4;
          break;
        }
        case "dome": {
          const dd = round || role === "lid" || role === "cloth" ? w : slabD;
          obj = put(GEO.half, w, hh * 2, dd, mass ? 0 : surfZ);
          obj.position.y = -(h.cy + hh / 2);
          d = dd;
          break;
        }
        case "cylinder": {
          const dd = round ? w : slabD;
          obj = put(GEO.cyl, w, hh, dd, mass ? 0 : surfZ);
          d = dd;
          break;
        }
        case "ellipse": case "lens": case "blob": case "drop": case "moon": {
          if (role === "wheel") {
            // a wheel is a disc facing sideways, repeated on the far side
            const g = new THREE.Group(); g.position.set(h.cx, -h.cy, 0);
            for (const s of inline ? [0] : [-1, 1]) { const m = meshOf(GEO.disc, mat); m.scale.set(w, Math.max(3, w * 0.12), hh); m.rotation.x = Math.PI / 2; m.position.z = s * (slabD * 0.5 + 2) + (order % 4) * 0.4 * (s || 1); g.add(m); }
            obj = g; d = slabD;
          } else if (mass || round) {
            const dd = round ? w : Math.min(w, slabD);
            obj = put(GEO.ball, w, hh, mass ? dd : Math.min(dd, 6), mass ? 0 : surfZ);
            d = dd;
          } else {
            obj = put(GEO.ball, w, hh, Math.max(2, Math.min(w, hh) * 0.3), surfZ + 0.6);
            d = 2;
          }
          if (h.shape === "drop" && glow) obj.scale.y *= 1;
          break;
        }
        case "triangle": {
          obj = put(GEO.cone, w, hh, mass ? (round ? w : slabD) : 3, mass ? 0 : surfZ + 1);
          d = mass ? slabD : 3;
          break;
        }
        default: {
          // rect, round, trapezoid, poly, sheet: a slab (as deep as the family) or a thin plate on the surface
          if (mass) {
            const dd = round ? Math.min(w, slabD) : slabD;
            obj = put(GEO.box, w, hh, dd, 0); d = dd;
          } else {
            obj = put(GEO.box, w, hh, 1.2, surfZ + 0.6 + (order % 5) * 0.08); d = 1.2;
          }
        }
      }
      if (!obj) continue;
      body.add(obj);
      if (mass) boxes.push({ cx: h.cx, cy: h.cy, w, h: hh, d, round: round || h.shape === "ellipse" || h.shape === "cylinder" || h.shape === "dome" });
      if (p.fx && (p.fx.k === "flicker" || role === "flame")) flames.push({ m: obj, s: obj.scale.clone(), ph: order });
      else if (p.fx?.k === "spin") spins.push({ m: obj, speed: p.fx.speed ?? 20 });
      if ((role === "flame" || (glow && role === "glass")) && !glowAt) { glowAt = new THREE.Vector3(h.cx, -h.cy, 0); glowCol = color; }
      order++;
    }
    // a lit lamp lights what is near it (the 2D halo has no hint; this is its 3D self)
    let light: THREE.PointLight | null = null;
    if (glowAt && o.light !== false && (plan.state?.lit || plan.state?.on || plan.state?.burning || plan.family === "light")) {
      light = new THREE.PointLight(glowCol, 6, 4.5, 1.6);
      light.position.copy(glowAt).multiplyScalar(k);
      light.position.z += 0.25;
      root.add(light);
    }
    const g = plan.sockets?.grip;
    const grip = g && Number.isFinite(g.x) && Number.isFinite(g.y) ? new THREE.Vector3(g.x * k, -g.y * k, 0) : null;
    const animate = (frame: number) => {
      const f = Number.isFinite(frame) ? frame : 0;
      for (const fl of flames) { const t = f + fl.ph * 7; fl.m.scale.set(fl.s.x * (1 + 0.05 * Math.sin(t * 1.3)), fl.s.y * (0.88 + 0.12 * Math.sin(t * 0.9) * Math.sin(t * 0.37 + 1)), fl.s.z); }
      for (const sp of spins) sp.m.rotation.z = -((f * sp.speed) % 360) * (Math.PI / 180);
      if (light) light.intensity = 6 * (0.92 + 0.08 * Math.sin(f * 0.7) * Math.sin(f * 0.23 + 2));
    };
    animate(0);
    return { root, plan, grip, size: { w: plan.w * k, h: plan.h * k, d: slabD * k }, animate };
  } catch { return empty; }
}

const built = new Map<string, Prop3>();
/**
 * A prop for a plan, built once per look and state (the plan's signature and state): the 3D stage may ask for the
 * same thing every frame. The SAME group comes back each time, so it belongs to one place in the scene: give
 * `owner` (the piece or actor id) when one plan is shown in two places at once.
 */
export function prop3Cached(plan: PropPlan | null | undefined, owner = "", o: { scale?: number; light?: boolean } = {}): Prop3 | null {
  if (!plan) return null;
  const key = `${owner}|${plan.signature}|${plan.id}|${JSON.stringify(plan.state ?? {})}|${o.scale ?? 1}|${o.light ?? true}`;
  let p = built.get(key);
  if (!p) { if (built.size > 300) built.clear(); p = prop3(plan, o); built.set(key, p); }
  return p;
}

/**
 * Hold a prop at a toon card's near hand (ActorCard.hand, in the card's own space): the prop's grip socket goes to
 * the hand, it turns with the card, and it hangs upright (props in hands are drawn upright in the 2D styles too).
 * `parent` is what the prop is added to (the world's root); the prop is moved into it if it is elsewhere.
 * A prop with no grip socket is held by the middle of its body.
 */
export function holdProp3(p: Prop3 | null | undefined, card: { root: THREE.Object3D; hand: THREE.Vector3 }, parent: THREE.Object3D, o: { face?: 1 | -1; tilt?: number } = {}): void {
  if (!p || !card?.root || !parent) return;
  try {
    if (p.root.parent !== parent) parent.add(p.root);
    card.root.updateMatrixWorld(true);
    const hand = card.root.localToWorld(card.hand.clone());
    parent.updateMatrixWorld(true);
    const at = parent.worldToLocal(hand);
    const grip = p.grip ?? new THREE.Vector3(0, p.size.h * 0.5, 0);
    p.root.rotation.set(0, card.root.rotation.y, ((o.tilt ?? 0) * Math.PI) / 180);
    p.root.scale.x = o.face === -1 ? -1 : 1;
    // the grip socket, turned as the prop is turned, lands on the hand
    const off = grip.clone().multiply(p.root.scale).applyEuler(p.root.rotation);
    p.root.position.copy(at).sub(off);
    p.root.position.z += 0.05;
    p.root.visible = true;
  } catch { /* a prop that cannot be placed stays where it was */ }
}
