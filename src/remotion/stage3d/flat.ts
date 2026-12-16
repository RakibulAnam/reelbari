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

export class Actor2D {
  root = new THREE.Group();
  private fig = new THREE.Group();
  private bars: Record<string, Bar> = {};
  private hands: THREE.Group[] = [];
  private feet: THREE.Mesh[] = [];
  private head = new THREE.Group();
  private eyes: THREE.Mesh[] = [];
  private rings: THREE.Mesh[] = [];
  private brows: THREE.Group[] = [];
  private mouth: THREE.Mesh;
  private smile: THREE.Group;
  private sweat: THREE.Mesh;
  private skirt: THREE.Mesh | null = null;
  private skirtInk: THREE.Mesh | null = null;
  private held: Record<string, THREE.Group> = {};
  private screen: THREE.MeshBasicMaterial;
  private phoneLight = new THREE.PointLight("#8fe3ff", 0, 7, 1.8);
  private R = 1.12;
  /** where the near hand is, in the figure's own space (for something carried) */
  hand = new THREE.Vector3();

  constructor(c: Character) {
    const top = c.topColor ?? "#3f6fb5", hair = c.hairColor ?? "#5a3a22";
    const dress = ["saree", "sari", "kameez", "burqa"].includes(String(c.top)) || String(c.bottom) === "skirt";
    const paper = paint("#fbf6ea", shading()), cloth = paint(top, shading()), line = INK;
    const bar = (name: string, w: number, mat: THREE.Material, layer: number, t = 0) => { const b = new Bar(w, mat, layer * 0.014, t); this.bars[name] = b; this.fig.add(b.g); };
    // limbs are plain dark lines; only the body has colour
    bar("upF", 0.13, line, -4); bar("foF", 0.13, line, -4);
    bar("thF", 0.14, line, -3); bar("shF", 0.14, line, -3);
    bar("thN", 0.14, line, -1); bar("shN", 0.14, line, -1);
    bar("torso", 0.98, cloth, 1, T);
    bar("upN", 0.13, line, 5); bar("foN", 0.13, line, 5);
    for (const layer of [5.5, -3.8]) { const h = disc(0.12, paper, 0.07); h.position.z = layer * 0.014; this.hands.push(h); this.fig.add(h); }
    for (const layer of [-0.8, -2.8]) { const f = m(DISC, INK); f.scale.set(0.5, 0.2, 1); f.position.z = layer * 0.014; this.feet.push(f); this.fig.add(f); }
    if (dress) {
      const shape = new THREE.Shape(); shape.moveTo(-0.42, 0); shape.lineTo(0.42, 0); shape.lineTo(1, -1); shape.quadraticCurveTo(0, -1.08, -1, -1); shape.closePath();
      const geo = new THREE.ShapeGeometry(shape, 12);
      this.skirtInk = m(geo, INK); this.skirtInk.position.z = 0.014 * 0.4 - 0.004; this.skirt = m(geo, paint(top), false); this.skirt.position.z = 0.014 * 0.4;
      this.fig.add(this.skirtInk, this.skirt);
      for (const n of ["thN", "shN", "thF", "shF"]) this.bars[n].g.visible = false;
    }
    // the head
    const R = this.R, hairMat = paint(hair);
    this.head.position.z = 3 * 0.014;
    const hs = String(c.hair ?? "short");
    if (hs === "bun") { const b = disc(R * 0.36, hairMat); b.position.set(-R * 0.55, R * 0.9, -0.006); this.head.add(b); }
    if (["long", "ponytail", "braid"].includes(hs)) { const t = disc(R * 0.5, hairMat); t.scale.set(0.7, 2.2, 1); t.position.set(-R * 0.82, -R * 0.45, -0.006); this.head.add(t); }
    this.head.add(disc(R, paper, T * 1.25));
    if (hs !== "bald") {
      // hair: a flat cap with a swept fringe and a couple of loose strokes
      const female = c.gender === "female";
      // a band of hair round the top and back of the head, and a small swept fringe: the face stays clear
      const cap = m(new THREE.RingGeometry(R * 0.62, R * 1.0, 40, 1, THREE.MathUtils.degToRad(female ? 35 : 55), THREE.MathUtils.degToRad(female ? 160 : 120)), hairMat, false); cap.position.z = 0.003; this.head.add(cap);
      const fringe = m(DISC, hairMat, false); fringe.scale.set(R * (female ? 1.25 : 1.0), R * 0.36, 1); fringe.position.set(female ? -R * 0.1 : 0, R * 0.74, 0.0035); fringe.rotation.z = female ? 0.18 : -0.1; this.head.add(fringe);
      for (const [x, y, rz] of [[-0.3, 0.62, 0.9], [0.05, 0.7, 1.2], [0.4, 0.62, 1.7]]) { const st = stroke(R * 0.2, 0.035); st.position.set(R * x, R * y, 0.005); st.rotation.z = rz; this.head.add(st); }
    }
    if (c.age === "old") for (const y of [-0.05, -0.2]) { const w = stroke(R * 0.2, 0.03); w.position.set(-R * 0.5, R * y, 0.005); this.head.add(w); }
    for (const s of [0, 1]) {
      const x = R * (0.06 + s * 0.4);
      const ring = m(DISC, flat("#ffffff"), false); ring.position.set(x, R * 0.02, 0.0055); this.head.add(ring); this.rings.push(ring);
      const eye = m(DISC, INK, false); eye.position.set(x, R * 0.02, 0.006); this.head.add(eye); this.eyes.push(eye);
      const br = stroke(R * 0.2, 0.045); br.position.set(x, R * 0.26, 0.008); this.head.add(br); this.brows.push(br);
      if ((c.extras ?? []).includes("glasses" as never)) { const ring2 = m(new THREE.RingGeometry(R * 0.17, R * 0.21, 28), INK, false); ring2.position.set(x, R * 0.02, 0.009); this.head.add(ring2); }
    }
    this.mouth = m(DISC, flat("#6b2a2a"), false); this.mouth.position.set(R * 0.27, -R * 0.3, 0.006); this.head.add(this.mouth);
    this.smile = stroke(R * 0.2, 0.045); this.smile.position.set(R * 0.27, -R * 0.3, 0.0065); this.head.add(this.smile);
    this.sweat = m(DISC, flat("#8fd3ff"), false); this.sweat.scale.set(0.16, 0.24, 1); this.sweat.position.set(R * 0.72, R * 0.42, 0.01); this.head.add(this.sweat);
    if (c.gender === "female") { const dot = m(DISC, flat("#c81e4a"), false); dot.scale.set(0.1, 0.1, 1); dot.position.set(R * 0.27, R * 0.42, 0.01); this.head.add(dot); }
    this.fig.add(this.head);
    // what a hand holds, as flat cut-outs
    const card = (w: number, h: number, col: string) => { const g = new THREE.Group(); const i = m(QUAD, INK); i.scale.set(w + T * 2, h + T * 2, 1); i.position.z = -0.004; const f = m(QUAD, paint(col), false); f.scale.set(w, h, 1); g.add(i, f); g.position.z = 4 * 0.014; g.visible = false; this.fig.add(g); return g; };
    this.screen = flat("#8fe3ff");
    const phone = card(0.5, 0.95, "#20222e"); const scr = m(QUAD, this.screen, false); scr.scale.set(0.38, 0.8, 1); scr.position.z = 0.003; phone.add(scr);
    const book = card(1.0, 1.3, "#c8402f"); const lab = m(QUAD, flat("#fff4d6"), false); lab.scale.set(0.6, 0.3, 1); lab.position.set(0, 0.3, 0.003); book.add(lab);
    this.held = { phone, book, cup: card(0.4, 0.45, "#fff8e0"), money: card(0.7, 0.4, "#8fcf8a"), bag: card(0.8, 0.9, "#e8825a") };
    this.fig.add(this.phoneLight);
    this.root.add(this.fig);
  }

  update(a: ActorNow, pos: THREE.Vector3, _yaw: number, o: { talk: number; blink: boolean; frame: number; screen: string; dark: boolean; cam: THREE.Vector3 }) {
    this.root.position.copy(pos);
    // the cut-out turns on the spot to face the camera, and is mirrored for which way the person faces
    this.root.rotation.y = Math.atan2(o.cam.x - pos.x, o.cam.z - pos.z) * 0.85;
    this.fig.scale.x = a.face;
    const s = solve(a.pose);
    const b = this.bars;
    // a short bean of a body, so the legs and arms read as long lines
    const hip = P(s.hip), chest = P(s.chest), up = chest.clone().sub(hip).normalize();
    b.torso.set(hip.clone().addScaledVector(up, 0.52), chest.clone().addScaledVector(up, -0.2));
    const sh = chest.clone().addScaledVector(up, -0.3), hp = hip.clone().addScaledVector(up, 0.2);
    b.upN.set(sh, P(s.elN)); b.foN.set(P(s.elN), P(s.haN)); b.upF.set(sh, P(s.elF)); b.foF.set(P(s.elF), P(s.haF));
    b.thN.set(hp, P(s.knN)); b.shN.set(P(s.knN), P(s.ftN)); b.thF.set(hp, P(s.knF)); b.shF.set(P(s.knF), P(s.ftF));
    [s.haN, s.haF].forEach((h, i) => { const q = P(h); this.hands[i].position.x = q.x; this.hands[i].position.y = q.y; });
    [[s.ftN, a.pose.legN[1]], [s.ftF, a.pose.legF[1]]].forEach(([f, ang], i) => { const q = P(f as { x: number; y: number }), r = ((ang as number) * Math.PI) / 180; this.feet[i].position.x = q.x + Math.cos(r) * 0.18; this.feet[i].position.y = q.y + Math.sin(r) * 0.18; this.feet[i].rotation.z = r; });
    if (this.skirt && this.skirtInk) {
      const low = Math.min(P(s.ftN).y, P(s.ftF).y) + 0.12, mid = (P(s.ftN).x + P(s.ftF).x) / 2;
      for (const k of [this.skirt, this.skirtInk]) { k.position.x = hip.x; k.position.y = hip.y + 0.45; k.scale.set(k === this.skirtInk ? 0.94 : 0.84, (hip.y + 0.45 - low) * (k === this.skirtInk ? 1.05 : 1), 1); k.rotation.z = Math.atan2(mid - hip.x, hip.y - low) * 0.6; }
    }
    const hd = P(s.head);
    this.head.position.x = hd.x; this.head.position.y = hd.y + 0.22;
    this.head.rotation.z = (-(a.pose.lean + a.pose.head) * Math.PI) / 180;
    // the face: a few small marks in the middle of a big head
    const R = this.R, mood: Mood = a.mood, lid = o.blink ? 1 : LID[mood];
    const shock = mood === "shock", smiling = mood === "happy" && o.talk < 0.08;
    this.eyes.forEach((e, i) => {
      // open eyes are small dark ovals; happy or closed eyes are a flat stroke; shock is a dot in a white ring
      const w = R * (shock ? 0.07 : smiling || lid > 0.4 ? 0.17 : 0.1), h = R * (shock ? 0.07 : smiling || lid >= 1 ? 0.035 : 0.16 * (1 - lid * 0.7));
      e.scale.set(w, h, 1);
      e.position.x = R * (0.06 + i * 0.4) + (lid < 0.4 && !smiling ? a.look[0] * 0.04 : 0); e.position.y = R * 0.02 - (lid < 0.4 && !smiling ? a.look[1] * 0.04 : 0);
      this.rings[i].visible = shock; this.rings[i].scale.set(R * 0.26, R * 0.3, 1);
    });
    const br = BROW[mood];
    this.brows.forEach((q, i) => { q.position.y = R * (0.26 + (shock ? 0.1 : 0)) + ((br[0] + br[1]) / 2) * 0.011; q.rotation.z = (i ? -1 : 1) * ((br[0] - br[1]) / 30); q.visible = mood !== "neutral" || o.talk > 0; });
    const talking = o.talk > 0.08, open = talking || shock || mood === "sleepy";
    this.mouth.visible = open; this.smile.visible = !open;
    this.mouth.scale.set(R * (talking ? 0.2 : 0.14), R * (talking ? 0.08 + o.talk * 0.2 : shock ? 0.22 : 0.1), 1);
    this.smile.scale.set(mood === "deadpan" ? 0.8 : 1, 1, 1);
    this.smile.rotation.z = mood === "nervous" ? 0.2 : 0;
    this.smile.position.y = -R * 0.3;
    this.sweat.visible = mood === "nervous";
    this.sweat.position.y = R * (0.5 - ((o.frame * 0.012) % 0.3));
    // held things
    for (const [name, obj] of Object.entries(this.held)) obj.visible = a.held === name || (name === "book" && a.held === "bookUpside");
    const lying = a.pose.lean < -45;
    { const q = P(s.haN); this.hand.set(q.x * a.face, q.y, 0.09); }
    if (a.held && this.held[a.held === "bookUpside" ? "book" : a.held]) {
      const h = this.held[a.held === "bookUpside" ? "book" : a.held], q = P(s.haN);
      h.position.x = q.x + 0.1; h.position.y = q.y + (a.held === "bag" ? -0.6 : 0.3);
      h.rotation.z = (lying ? Math.PI / 2 : 0.15) + (a.held === "bookUpside" ? Math.PI : 0);
      if (a.held === "phone") { this.screen.color.set(o.screen); this.phoneLight.color.set(o.screen); this.phoneLight.position.set(q.x - 0.6, q.y - (lying ? 0.4 : 0), 1.0); }
    }
    this.phoneLight.intensity = a.held === "phone" ? (o.dark ? 9 : 1) : 0;
  }
}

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
