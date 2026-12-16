import * as THREE from "three";
import type { Character, Thing, ThingPart } from "../schema";
import { drawThing, expandThing, partOutline, scatterPieces, type Medium } from "../stage2d/draw";
import type { ActorNow } from "../stage/play";
import { solve, type Mood } from "../stage/rig";
import { BROW, LID } from "../stage/styles/common";

/**
 * A 2D person in a 3D world (Toon World). The look: a big cream paper-white head with a thick, warm, dark
 * outline; a few small features gathered in the middle of the face; thin dark line limbs with nothing filled
 * in; a small bean of a body in the colour of the clothes. The cut-out stands in real space, turns to face the
 * camera, is shaded by the room's own light and throws a flat shadow. Who is who comes from hair, clothes,
 * glasses and a bindi, not from skin: everybody's head is the same warm paper.
 */
const S = 1.2, U = 100;
const BROWN = "#3a2418";
const INK = new THREE.MeshBasicMaterial({ color: BROWN, side: THREE.DoubleSide });
const QUAD = new THREE.PlaneGeometry(1, 1);
const DISC = new THREE.CircleGeometry(0.5, 40);
const T = 0.1; // ink thickness
// lit by the scene, but never lost in the dark
const paint = (c: string, map?: THREE.Texture) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.5, map: map ?? null, emissiveMap: map ?? null, side: THREE.DoubleSide });
const flat = (c: string) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
const m = (g: THREE.BufferGeometry, mat: THREE.Material, shadow = true) => { const o = new THREE.Mesh(g, mat); o.castShadow = shadow; return o; };
const P = (p: { x: number; y: number }) => new THREE.Vector2((p.x / U) * S, (-p.y / U) * S);
/** soft shading painted into a shape: lighter top-left, a shade deeper at the bottom edge */
let shadeTex: THREE.Texture | null = null;
const shading = () => {
  if (!shadeTex) {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const gr = g.createRadialGradient(100, 92, 20, 128, 128, 150);
    gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.62, "#f2efe9"); gr.addColorStop(1, "#cfc8bc");
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    shadeTex = new THREE.CanvasTexture(c); shadeTex.colorSpace = THREE.SRGBColorSpace;
  }
  return shadeTex;
};

/** A flat bar between two points with round ends; `t` is the ink line round it (0 = the bar is the line). */
class Bar {
  g = new THREE.Group();
  private parts: THREE.Mesh[];
  constructor(private w: number, mat: THREE.Material, z: number, private t = T) {
    this.parts = [m(QUAD, INK), m(DISC, INK), m(DISC, INK), m(QUAD, mat, false), m(DISC, mat, false), m(DISC, mat, false)];
    this.parts.forEach((p, i) => { p.position.z = i < 3 ? -0.004 : 0; this.g.add(p); });
    this.g.position.z = z;
  }
  set(a: THREE.Vector2, b: THREE.Vector2) {
    const d = b.clone().sub(a), len = Math.max(0.001, d.length()), ang = Math.atan2(d.y, d.x), mid = a.clone().add(b).multiplyScalar(0.5);
    [0, 3].forEach((i) => { const p = this.parts[i], w = this.w + (i ? 0 : this.t * 2); p.position.x = mid.x; p.position.y = mid.y; p.rotation.z = ang; p.scale.set(len, w, 1); });
    [[1, a], [2, b], [4, a], [5, b]].forEach(([i, q]) => { const p = this.parts[i as number], w = this.w + ((i as number) < 3 ? this.t * 2 : 0); p.position.x = (q as THREE.Vector2).x; p.position.y = (q as THREE.Vector2).y; p.scale.set(w, w, 1); });
  }
}
const disc = (r: number, mat: THREE.Material, t = T) => { const g = new THREE.Group(); if (t > 0) { const i = m(DISC, INK); i.scale.set(r * 2 + t * 2, r * 2 + t * 2, 1); i.position.z = -0.004; g.add(i); } const f = m(DISC, mat, false); f.scale.set(r * 2, r * 2, 1); g.add(f); return g; };
/** a short ink stroke (a brow, a closed eye, a mouth) */
const stroke = (w: number, h: number) => { const g = new THREE.Group(); const q = m(QUAD, INK, false); q.scale.set(w, h, 1); const a = m(DISC, INK, false); a.scale.set(h, h, 1); a.position.x = -w / 2; const b = m(DISC, INK, false); b.scale.set(h, h, 1); b.position.x = w / 2; g.add(q, a, b); return g; };

// ───────────── a designed creature or object as a flat cut-out ─────────────
const cards = new Map<string, THREE.Texture>();
/** Toon World's hand for a designed thing: flat paint, the soft shade and the warm dark line of its people. */
const CARD_INK: Record<"flat" | "pixel" | "sticker", Medium> = {
  flat: { ink: BROWN, line: 5, fill: "solid", outline: true, shade: false, paper: "#fbf6ea" },
  pixel: { ink: "#1a1a22", line: 5, fill: "solid", outline: true, shade: false, paper: "#ffffff" },
  sticker: { ink: "#1d1b2e", line: 5, fill: "solid", outline: true, shade: false, paper: "#ffffff" },
};
/** Paints a thing onto a square canvas the way its card shows it (the 100 x 100 design with a 10-unit margin). `size`: the card's height in world units. */
export function paintCard(c: HTMLCanvasElement, thing: Thing, mode: "flat" | "pixel" | "sticker", size: number, only?: Set<ThingPart>) {
  const k = c.width / 120;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = mode !== "pixel";
  g.setTransform(k, 0, 0, k, 10 * k, 10 * k);
  g.clearRect(-10, -10, 120, 120);
  g.lineJoin = "round"; g.lineCap = "round";
  // the line is as heavy as the one round the people (T world units), within what a small card can carry
  const L = mode === "pixel" ? 1.7 : mode === "sticker" ? 1.4 : Math.max(1.1, Math.min(3.4, (T * 0.85 * 120) / size));
  const pick = only ? (p: ThingPart) => only.has(p) : undefined;
  if (mode === "sticker") for (const p of expandThing(thing).parts) {
    if (p.role === "glow" || (pick && !pick(p))) continue;
    const d = partOutline(p); if (!d) continue;
    g.save(); g.translate(p.x, p.y); g.rotate(((p.rot ?? 0) * Math.PI) / 180); const path = new Path2D(d); g.strokeStyle = "#ffffff"; g.lineWidth = 7; g.stroke(path); g.fillStyle = "#ffffff"; g.fill(path); g.restore();
  }
  drawThing(g, thing, CARD_INK[mode], L, pick);
}
function cardTexture(thing: Thing, mode: "flat" | "pixel" | "sticker", size: number, key: string, only?: Set<ThingPart>): THREE.Texture {
  const id = `${thing.id}|${thing.parts.length}|${mode}|${Math.round(size * 10)}|${key}`;
  let t = cards.get(id);
  if (t) return t;
  const c = document.createElement("canvas"); c.width = c.height = mode === "pixel" ? 72 : only ? 512 : 768;
  paintCard(c, thing, mode, size, only);
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (mode === "pixel") { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; } else t.anisotropy = 8;
  cards.set(id, t);
  return t;
}
/**
 * Paints a designed thing (its parts, back to front) onto a card that stands in the 3D world.
 *  - "flat": clean colour, a soft shade and a thick warm line (Toon World's cut-outs);
 *  - "pixel": the same drawing at a few dozen pixels across, shown as hard squares (Voxel Craft's sprites);
 *  - "sticker": a fat white border round the whole thing, like a printed toy decal (Block Avatars).
 * `split`: a set piece that may be hit also gets a card for each piece that flies off (a can of a stack) and one
 * for what stays, hidden until `scatterCard` is told it has been hit.
 */
export function thingCard(thing: Thing, mode: "flat" | "pixel" | "sticker" = "flat", split = false): THREE.Group {
  const g3 = new THREE.Group();
  const size = (thing.height ?? 1) * 6.9 * 1.2;
  const plane = new THREE.PlaneGeometry(size, size);
  const mat = (t: THREE.Texture) => new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: mode === "pixel" ? 0.5 : 0.05, opacity: 1 - (thing.seeThrough ?? 0) * 0.6, side: THREE.DoubleSide });
  // the canvas has a 10-unit margin under the ground line
  const lift = size / 2 - size * (10 / 120);
  const card = new THREE.Mesh(plane, mat(cardTexture(thing, mode, size, "all")));
  card.position.y = lift;
  card.name = "card";
  g3.add(card);
  if (split && thing.parts.length >= 3) {
    const { staying, flying } = scatterPieces(thing);
    if (flying.length >= 1 && flying.length <= 8) {
      const u = size / 120;
      const stay = staying.length ? new THREE.Mesh(plane, mat(cardTexture(thing, mode, size, "stay", new Set(staying)))) : null;
      if (stay) { stay.position.y = lift; stay.visible = false; g3.add(stay); }
      const pieces = flying.map((q, n) => {
        // a pivot at the middle of the piece, so it turns about itself as it flies
        const pivot = new THREE.Group(), home = new THREE.Vector3((q.x - 50) * u, (100 - q.y) * u, 0.02 + n * 0.012);
        const m2 = new THREE.Mesh(plane, mat(cardTexture(thing, mode, size, `p${n}`, new Set(q.parts))));
        m2.position.set(-home.x, lift - home.y, 0);
        pivot.position.copy(home); pivot.add(m2); pivot.visible = false; g3.add(pivot);
        return { pivot, home, low: (100 - Math.max(...q.parts.map((x) => x.y + x.h / 2))) * u, whole: q.parts.length > 1 };
      });
      g3.userData.scatter = { card, stay, pieces, u };
    }
  }
  return g3;
}
/**
 * A split card that has been hit: `angle` is how far the blow has played out (degrees, signed away from it, 86
 * when everything has landed). Returns false when the card cannot come apart (it then tips over whole).
 */
export function scatterCard(g3: THREE.Group, angle: number | null): boolean {
  const sc = g3.userData.scatter as { card: THREE.Mesh; stay: THREE.Mesh | null; pieces: { pivot: THREE.Group; home: THREE.Vector3; low: number; whole: boolean }[]; u: number } | undefined;
  if (!sc) return false;
  const hit = angle !== null;
  sc.card.visible = !hit;
  if (sc.stay) sc.stay.visible = hit;
  const t = Math.min(1, Math.abs(angle ?? 0) / 86), dir = (angle ?? 0) >= 0 ? 1 : -1;
  sc.pieces.forEach((q, n) => {
    q.pivot.visible = hit;
    const far = (15 + ((n * 13) % 38)) * sc.u, hop = Math.sin(Math.PI * Math.min(1, t * 1.15)) * (12 + ((n * 8) % 18)) * sc.u;
    q.pivot.position.set(q.home.x + dir * far * t, q.home.y - Math.max(0, q.low - 1 * sc.u) * t * t + hop, q.home.z);
    q.pivot.rotation.z = (-dir * t * (q.whole ? 90 + ((n * 67) % 3) * 90 : 140 + ((n * 67) % 200)) * Math.PI) / 180;
  });
  return true;
}
