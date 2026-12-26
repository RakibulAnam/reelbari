import * as THREE from "three";
import { FONT_STACK } from "../fonts";
import type { Look3, Surface } from "./look3";
import { Mold } from "./parts3";

/**
 * The bench everything but people is made on: a mould per surface (matte, metal, glass, what glows), filled with the
 * look's own forms and given its last hand, so a whole tea stall is two or three meshes. `Px` is the same bench measured
 * in stage pixels, for pieces the 2D stage already gives a place and a size.
 */
export class Bench {
  private molds = new Map<Surface, Mold>();
  private extra: THREE.Object3D[] = [];
  constructor(public look: Look3, private paint?: (hex: string) => string) {}
  on(s: Surface = "matte"): Mold { let m = this.molds.get(s); if (!m) { m = new Mold(this.paint ?? ((h) => this.look.tint(h, "set")), this.look.shapes); this.molds.set(s, m); } return m; }
  put(o: THREE.Object3D) { this.extra.push(o); }
  /** `size`: how many of the mould's units one stage unit (100 px) is */
  build(o: { size?: number; kind?: "part" | "far" | "small"; seed?: number; shadow?: boolean } = {}): THREE.Group {
    const g = new THREE.Group(), kind = o.kind ?? "part";
    const add = (geo: THREE.BufferGeometry | null, s: Surface) => {
      if (!geo) return; const m = new THREE.Mesh(this.look.finish(geo, { size: o.size ?? 1, kind, seed: o.seed ?? 1 }), this.look.material(s));
      m.castShadow = o.shadow !== false && s !== "glass" && s !== "glow"; m.receiveShadow = s !== "glow"; g.add(m);
    };
    for (const [s, m] of this.molds) { add(m.geometry(), s); if (s !== "glow") add(m.geometry(true), "glow"); }
    for (const e of this.extra) g.add(e);
    return g;
  }
}
export type Tz = { z?: number; t?: number; on?: Surface; rot?: number; ry?: number; rx?: number };
/** px: x from the piece's left edge, y DOWN from the floor line, as pieces.tsx draws them; `foot` the row it stands on */
export class Px {
  b: Bench;
  constructor(look: Look3, public foot: number) { this.b = new Bench(look); }
  X(x: number) { return x / 100; }
  Y(y: number) { return (this.foot - y) / 100; }
  /** a board: its front face is the rectangle, z the middle of its thickness t (px, towards the viewer) */
  box(x: number, y: number, w: number, h: number, col: string, o: Tz = {}) { const t = o.t ?? 40, r = -((o.rot ?? 0) * Math.PI) / 180; const m = this.b.on(o.on); if (r || o.ry || o.rx) m.add(this.b.look.shapes.box(w / 100, h / 100, t / 100).clone().translate(0, -h / 200, 0), col, this.X(x + w / 2), this.Y(y + h / 2), (o.z ?? 0) / 100, { rz: r, ry: o.ry ?? 0, rx: o.rx ?? 0 }); else m.box(w / 100, h / 100, t / 100, col, this.X(x + w / 2), this.Y(y + h), (o.z ?? 0) / 100); return this; }
  ball(cx: number, cy: number, rx: number, ry: number, col: string, o: Tz & { rz?: number } = {}) { this.b.on(o.on).add(this.b.look.shapes.ball(rx / 100, ry / 100, (o.rz ?? Math.min(rx, ry)) / 100), col, this.X(cx), this.Y(cy), (o.z ?? 0) / 100, { rz: -((o.rot ?? 0) * Math.PI) / 180 }); return this; }
  /** a round upright thing: top radius r0, bottom r1, its foot at y */
  cyl(cx: number, y: number, h: number, r0: number, r1: number, col: string, o: Tz = {}) { this.b.on(o.on).cyl(r0 / 100, r1 / 100, h / 100, col, this.X(cx), this.Y(y), (o.z ?? 0) / 100, { rz: -((o.rot ?? 0) * Math.PI) / 180 }); return this; }
  /** rolls along points [x, y, z?] */
  roll(pts: number[][], r: number, col: string, on?: Surface) { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]]; this.b.on(on).stick([this.X(a[0]), this.Y(a[1]), (a[2] ?? 0) / 100], [this.X(b[0]), this.Y(b[1]), (b[2] ?? 0) / 100], r / 100, col); } return this; }
  /** a wheel seen from the side, its hub at (cx, cy) */
  wheel(cx: number, cy: number, r: number, col: string, o: Tz & { spokes?: number; turn?: number; tyre?: number } = {}) {
    const m = this.b.on(o.on), z = (o.z ?? 0) / 100, T = o.tyre ?? r * 0.13; m.add(this.b.look.shapes.ring((r - T) / 100, T / 100), col, this.X(cx), this.Y(cy), z);
    const n = o.spokes ?? 6; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + (o.turn ?? 0); this.roll([[cx, cy, o.z ?? 0], [cx + Math.cos(a) * (r - T), cy + Math.sin(a) * (r - T), o.z ?? 0]], Math.max(2.4, r * 0.035), "#c9ccd2"); }
    this.ball(cx, cy, r * 0.14, r * 0.14, "#e0b24a", { z: o.z, rz: r * 0.2 }); return this;
  }
  text(words: string, cx: number, cy: number, w: number, h: number, col: string, z: number) { const l = label(words, w / 100, h / 100, col); l.position.set(this.X(cx), this.Y(cy), z / 100); this.b.put(l); return this; }
  build(seed = 1, kind: "part" | "small" = "part") { return this.b.build({ seed, kind }); }
}

const labels = new Map<string, { m: THREE.Material; k: number }>();
/** words painted on a board: as big as fits in w x h (units), facing +z */
export function label(words: string, w: number, h: number, col: string): THREE.Mesh {
  if (typeof document === "undefined") return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ transparent: true })); /* (the check on the server asks for the forms, not for what is written on them) */
  const wide = Number((w / h).toFixed(2)), key = `${words}|${wide}|${col}`; let l = labels.get(key);
  if (!l) {
    const c = document.createElement("canvas"), H = 160, W = Math.max(64, Math.min(1024, Math.round(H * wide))); c.width = W; c.height = H; const g = c.getContext("2d")!;
    let s = H * 0.72; g.font = `800 ${s}px ${FONT_STACK}`; const mw = g.measureText(words).width; if (mw > W * 0.94) { s *= (W * 0.94) / mw; g.font = `800 ${s}px ${FONT_STACK}`; }
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = col; g.fillText(words, W / 2, H / 2 + s * 0.04);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    l = { m: new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), k: 1 }; if (labels.size > 120) labels.clear(); labels.set(key, l);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), l.m); m.receiveShadow = true; return m;
}
export const dropGeos = (o: THREE.Object3D) => o.traverse((m) => { (m as THREE.Mesh).geometry?.dispose?.(); });
