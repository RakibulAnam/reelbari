import * as THREE from "three";
import type { Thing, ThingPart } from "../schema";
import { drawThing, expandThing, partOutline, scatterPieces, type Medium } from "../stage2d/draw";

/**
 * Designed creatures and objects in a 3D world (Toon World) as flat painted cut-outs: a card that stands in real
 * space, painted from the thing's 2D design (stage2d/draw), that can fly apart in pieces when it is struck.
 */

const BROWN = "#3a2418";
const T = 0.1; // ink thickness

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
