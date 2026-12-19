import * as THREE from "three";
import { ageBody } from "../../character/states/ageing";
import { growAt, spanOf, type GrowPlan } from "../../stage/events";
import { cloudSprite } from "../kit";

/**
 * CHANGE INSIDE A SHOT in Toon World (MASTER A7, item 38): MORPH (one shape into another) and GROWTH (a body's age
 * and size over time, a plant from a seed), as pure numbers per shot time plus small helpers that apply them to any
 * three.js object (a toon card's root, a Creature3, a Prop3, a designed thing's card).
 *
 * Morph, three cheap tiers (A7 "Morph and transformation"):
 *  - `poof`: a puff of smoke rises over the first shape, the swap happens under its peak, the puff clears;
 *  - `silhouette`: the first shape goes dark, squashes down and out, the second springs up out of the same spot as a
 *    dark shape and its colour comes back (the 3D form of a shape interpolation, a "scale squash cross-over");
 *  - `blend`: both stand in the same spot and cross-fade while the size moves from one to the other (two forms of
 *    the same recipe: a man and an older him, a frog and a bigger frog).
 * Growth: `ageScale` is the size an age gives against the age the character was cast at (ageing.ts's own curve),
 * `growthScale` a size change from a seed with a little overshoot, and `Grow3` a plant growing from a 2D GrowPlan
 * (trunk first, branches, leaves), so the same planned banyan grows in both kinds of reel.
 *
 * Shot time t and an event's t and d are in 0..1 of the shot, as everywhere in the staging contract. Nothing throws.
 */
export type MorphStyle = "poof" | "silhouette" | "blend";
export type FormNow = { visible: boolean; sx: number; sy: number; alpha: number; dark: number };
export type MorphNow = { p: number; style: MorphStyle; from: FormNow; to: FormNow; puff: number; swapped: boolean };

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a || 1)); return t * t * (3 - 2 * t); };
const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);

export const morphStyle = (v: unknown): MorphStyle => (v === "silhouette" || v === "blend" ? v : "poof");

/**
 * Where a morph is at shot time t. `sizeTo` is the second form's size against the first (a genie three times the
 * bottle), used by the blend tier to move the size across. Before the event the first form stands as it is; after
 * it the second does.
 */
export function morphAt(ev: { t: number; d?: number; style?: unknown }, t: number, sizeTo = 1): MorphNow {
  const style = morphStyle(ev?.style);
  const p = spanOf({ t: fin(ev?.t, 0), d: fin(ev?.d, 0.15) }, fin(t, 0));
  const k = clamp(fin(sizeTo, 1), 0.05, 20);
  const id: FormNow = { visible: true, sx: 1, sy: 1, alpha: 1, dark: 0 };
  const gone: FormNow = { visible: false, sx: 1, sy: 1, alpha: 0, dark: 0 };
  if (style === "poof") {
    // the puff covers by 0.45, the swap is at 0.5, the puff thins out by the end
    const puff = p <= 0 || p >= 1 ? 0 : p < 0.45 ? smooth(0, 0.45, p) : 1 - smooth(0.55, 1, p);
    const swapped = p >= 0.5;
    const pop = swapped ? 1 + 0.12 * Math.sin(clamp((p - 0.5) / 0.3) * Math.PI) : 1 - 0.08 * smooth(0.2, 0.5, p);
    return { p, style, puff, swapped, from: swapped ? gone : { ...id, sx: pop, sy: pop }, to: swapped ? { ...id, sx: pop, sy: pop } : gone };
  }
  if (style === "silhouette") {
    const swapped = p >= 0.5;
    if (!swapped) {
      const dark = smooth(0, 0.25, p), squash = smooth(0.25, 0.5, p);
      return { p, style, puff: 0, swapped, from: { visible: true, sx: 1 + squash * 0.35, sy: 1 - squash * 0.85, alpha: 1, dark }, to: gone };
    }
    const grow = smooth(0.5, 0.72, p), light = 1 - smooth(0.72, 1, p);
    // a little spring past full height as it comes up
    const sy = 0.15 + 0.85 * grow + 0.08 * Math.sin(grow * Math.PI) * (1 - smooth(0.7, 0.85, p));
    return { p, style, puff: 0, swapped, from: gone, to: { visible: true, sx: 1.3 - 0.3 * grow, sy, alpha: 1, dark: p >= 1 ? 0 : light } };
  }
  // blend: cross-fade in place while the size travels from the first to the second
  const e = smooth(0, 1, p), size = 1 + (k - 1) * e;
  return { p, style, puff: 0, swapped: p >= 0.5, from: { visible: p < 1, sx: size, sy: size, alpha: 1 - e, dark: 0 }, to: { visible: p > 0, sx: size / k, sy: size / k, alpha: e, dark: 0 } };
}

/** what a material looked like before a morph darkened or faded it */
type Saved = { color?: THREE.Color; opacity: number; transparent: boolean; emissive?: THREE.Color };
/**
 * A form's numbers on an object: scale about its feet (the object's origin), see-through, and darkened toward a
 * silhouette. `base` is the object's own scale (a card's style() scale, a creature's size); materials are restored
 * exactly when alpha is 1 and dark 0. Materials shared with other objects are cloned once for this object, so a
 * fading frog never fades the other frogs.
 */
export function applyForm(obj: THREE.Object3D | null | undefined, f: FormNow, base: THREE.Vector3 | number = 1): void {
  if (!obj) return;
  try {
    const b = typeof base === "number" ? new THREE.Vector3(base, base, base) : base;
    obj.visible = f.visible && f.alpha > 0.01;
    obj.scale.set(b.x * f.sx, b.y * f.sy, b.z * f.sx);
    const plain = f.alpha >= 0.999 && f.dark <= 0.001;
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.material) return;
      if (!m.userData.morphOwn) {
        if (plain) return;
        m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone();
        m.userData.morphOwn = true;
      }
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        const mm = mat as THREE.MeshStandardMaterial;
        const saved: Saved = (mm.userData.morphSaved ??= { color: mm.color?.clone(), opacity: mm.opacity, transparent: mm.transparent, emissive: mm.emissive?.clone() } as Saved);
        mm.opacity = saved.opacity * f.alpha;
        mm.transparent = saved.transparent || f.alpha < 0.999;
        mm.depthWrite = f.alpha > 0.5;
        if (mm.color && saved.color) mm.color.copy(saved.color).lerp(new THREE.Color("#1c1a26"), clamp(f.dark));
        if (mm.emissive && saved.emissive) mm.emissive.copy(saved.emissive).multiplyScalar(1 - clamp(f.dark));
      }
    });
  } catch { /* an object that cannot take the form is left as it was */ }
}

/** A puff of toon smoke for the `poof` tier: soft cloud sprites that swell and drift up around a spot. */
export class Puff3 {
  root = new THREE.Group();
  private sprites: THREE.Sprite[] = [];
  constructor(size = 3, seed = 1) {
    for (let i = 0; i < 9; i++) {
      const s = cloudSprite();
      (s.material as THREE.SpriteMaterial) = (s.material as THREE.SpriteMaterial).clone();
      const a = (i / 9) * Math.PI * 2 + seed;
      s.userData.base = new THREE.Vector3(Math.cos(a) * size * 0.32, size * (0.25 + 0.5 * ((i * 37 + seed * 11) % 10) / 10), Math.sin(a) * 0.3 + 0.4);
      s.userData.size = size * (0.55 + 0.25 * ((i * 53 + seed * 7) % 10) / 10);
      this.sprites.push(s); this.root.add(s);
    }
    this.root.visible = false;
  }
  /** `puff` 0..1 how much it covers; frame drifts it */
  update(puff: number, frame = 0) {
    const k = clamp(fin(puff, 0));
    this.root.visible = k > 0.01;
    this.sprites.forEach((s, i) => {
      const b = s.userData.base as THREE.Vector3, sz = (s.userData.size as number) * (0.4 + 0.8 * k);
      s.position.set(b.x * (0.6 + 0.6 * k), b.y + Math.sin(frame * 0.05 + i) * 0.08 + k * 0.3, b.z);
      s.scale.set(sz * 1.6, sz, 1);
      (s.material as THREE.SpriteMaterial).opacity = Math.min(1, k * 1.4);
    });
  }
}

/**
 * The size an age gives, against the age the character was cast at (1: as cast). Uses the same height curve as the
 * 2D ageing (a child of 7 is about 0.75 of a grown-up, a very old body settles a little), so a 3D card aged by a
 * curve shrinks and grows like its 2D self. Feed it to the card's style({ scale }).
 */
export function ageScale(years: unknown, castYears: unknown = 30): number {
  try {
    const now = ageBody(years), then = ageBody(castYears);
    return then.height > 0 ? clamp(now.height / then.height, 0.4, 2.2) : 1;
  } catch { return 1; }
}

/** a size change from `from` to `to` over a growth 0..1, with a small overshoot as it settles (a genie, a giant) */
export function growthScale(g: number, from = 0.05, to = 1, overshoot = 0.08): number {
  const p = clamp(fin(g, 1)), e = 1 - Math.pow(1 - p, 3);
  return Math.max(0.001, fin(from, 0.05) + (fin(to, 1) - fin(from, 0.05)) * (e + overshoot * Math.sin(p * Math.PI) * (p > 0.6 ? 1 : 0)));
}

/**
 * A plant growing in 3D from the 2D stage's GrowPlan (events.ts growPlan: stem segments and leaves, each with the
 * window of the growth in which it appears). Stems are tapered low-poly cylinders that extend along their length;
 * leaves, clumps and blooms swell in. Built once; `update(growth)` only scales parts. The plan is in stage px; the
 * plant is placed with its base at the group's origin, 0.012 world units to the px like the people.
 */
export class Grow3 {
  root = new THREE.Group();
  private segs: { m: THREE.Object3D; th0: number; th1: number }[] = [];
  private leaves: { m: THREE.Object3D; th0: number; th1: number; s: number }[] = [];
  constructor(plan: GrowPlan | null | undefined, o: { trunk?: string; leaf?: string; bloom?: string; k?: number } = {}) {
    if (!plan || !Array.isArray(plan.segs)) return;
    try {
      const k = fin(o.k, 0.012), bx = plan.base?.x ?? 0, by = plan.base?.y ?? 0;
      const trunk = new THREE.MeshStandardMaterial({ color: o.trunk ?? "#7a5230", roughness: 0.9, flatShading: true });
      const leaf = new THREE.MeshStandardMaterial({ color: o.leaf ?? "#3f9a4a", roughness: 0.85, flatShading: true });
      const bloom = new THREE.MeshStandardMaterial({ color: o.bloom ?? "#f2c230", roughness: 0.8, flatShading: true });
      const geo = new THREE.CylinderGeometry(0.4, 0.5, 1, 7); geo.translate(0, 0.5, 0);
      const ball = new THREE.IcosahedronGeometry(0.5, 0);
      plan.segs.forEach((s, i) => {
        const x0 = (s.x0 - bx) * k, y0 = -(s.y0 - by) * k, x1 = (s.x1 - bx) * k, y1 = -(s.y1 - by) * k;
        const len = Math.hypot(x1 - x0, y1 - y0) || 0.001, w = Math.max(0.01, s.w * k);
        const g = new THREE.Group(); g.position.set(x0, y0, ((i * 37) % 7 - 3) * 0.03);
        g.rotation.z = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2;
        const m = new THREE.Mesh(geo, trunk); m.scale.set(w, len, w); m.castShadow = true; g.add(m);
        this.root.add(g); this.segs.push({ m: g, th0: s.th0, th1: s.th1 });
      });
      plan.leaves.forEach((l, i) => {
        const r = Math.max(0.01, l.r * k);
        const m = new THREE.Mesh(ball, l.kind === "bloom" ? bloom : leaf);
        m.position.set((l.x - bx) * k, -(l.y - by) * k, ((i * 53) % 9 - 4) * 0.05);
        m.rotation.set(i * 0.7, i * 1.3, (-(l.rot ?? 0) * Math.PI) / 180);
        m.castShadow = true;
        const s = l.kind === "clump" ? r * 2.4 : l.kind === "grain" ? r * 1.2 : r * 2;
        this.root.add(m); this.leaves.push({ m, th0: l.th0, th1: l.th1, s });
      });
    } catch { /* a plan that cannot be built grows nothing */ }
    this.update(1);
  }
  /** growth 0..1 (events.ts growAt gives it for a `grow` event at shot time t) */
  update(growth: number) {
    const g = clamp(fin(growth, 1));
    for (const s of this.segs) { const p = smooth(s.th0, s.th1, g); s.m.visible = p > 0.001; s.m.scale.set(Math.max(0.2, p), Math.max(0.001, p), Math.max(0.2, p)); }
    for (const l of this.leaves) { const p = smooth(l.th0, l.th1, g); l.m.visible = p > 0.001; const s = l.s * (p + 0.12 * Math.sin(p * Math.PI)); l.m.scale.set(s, s * 0.8, s * 0.7); }
  }
  /** the growth for a `grow` event at shot time t (re-exported so the wiring needs one import) */
  static at(ev: { t: number; d?: number }, t: number) { return growAt(ev, t); }
}
