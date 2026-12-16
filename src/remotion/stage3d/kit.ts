import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { fromHsl, hsl, parse } from "../stage/restyle";

/**
 * The three 3D art styles, as building kits. The 3D stage asks a kit for a box, a cylinder, a ball or a limb
 * and gets it in that style's material and shape language:
 *  - toon: soft rounded forms, cel shading in three steps, a dark ink outline round everything.
 *  - voxel: nothing but cubes on a grid, every face a 16 x 16 pixel texture, hard light.
 *  - avatar: glossy moulded plastic, bright toy colours, clean studio light.
 */
export type KitId = "toon" | "voxel" | "avatar";
export type Kit = {
  id: KitId;
  color: (c: string) => string;
  mat: (c: string, o?: { glow?: string; flat?: boolean }) => THREE.Material;
  box: (w: number, h: number, d: number, c: string, o?: { glow?: string; r?: number }) => THREE.Object3D;
  cyl: (r: number, h: number, c: string, o?: { r2?: number; glow?: string }) => THREE.Object3D;
  ball: (r: number, c: string, o?: { glow?: string }) => THREE.Object3D;
  /** head shape, and where the face sits on it */
  head: "ball" | "box" | "cyl";
  floor: (c: string, outdoor: boolean) => THREE.Material;
  wall: (c: string) => THREE.Material;
  sky: (light: string) => { top: string; bottom: string };
  lights: { hemi: number; sun: number; shadow: boolean };
};

const CACHE = new Map<string, THREE.Texture>();
function tex(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, pixel: boolean, rep = 1): THREE.Texture {
  const hit = CACHE.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep, rep);
  if (pixel) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; } else t.anisotropy = 8;
  CACHE.set(key, t);
  return t;
}
const rnd = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const shift = (c: string, s: number, l: number, dl = 0): string => {
  const rgb = parse(c);
  if (!rgb) return c;
  const [h, sat, lig] = hsl(rgb);
  return fromHsl(h, Math.max(0, Math.min(1, sat * s)), Math.max(0.06, Math.min(0.94, lig * l + dl)));
};
const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return o; };

// ── toon world: a soft, solid, believable 3D world for flat 2D people to stand in ──
const grain = (g: CanvasRenderingContext2D, w: number, h: number, base: string, amt: number, seed: number) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const r = rnd(seed);
  for (let i = 0; i < (w * h) / 5; i++) { g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * amt})` : `rgba(0,0,0,${r() * amt})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
};
const toon: Kit = {
  id: "toon",
  color: (c) => shift(c, 0.86, 1.0, 0.02),
  mat: (c, o) => {
    const rgb = parse(c), [h, sat, l] = rgb ? hsl(rgb) : [0, 0, 0.5];
    const wood = h > 12 && h < 45 && sat > 0.22 && l < 0.62 && l > 0.15;
    return new THREE.MeshStandardMaterial({ color: toon.color(c), roughness: wood ? 0.62 : 0.9, metalness: 0.02, map: o?.glow ? null : surface(wood ? "wood" : "cloth"), emissive: o?.glow ?? "#000000", emissiveIntensity: o?.glow ? 1 : 0 });
  },
  // crisp, slim edges: made things, not toys
  box: (w, h, d, c, o) => mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(0.05, Math.min(w, h, d) * 0.12)), toon.mat(c, o)),
  cyl: (r, h, c, o) => mesh(new THREE.CylinderGeometry(o?.r2 ?? r, r, h, 32), toon.mat(c, o)),
  ball: (r, c, o) => mesh(new THREE.SphereGeometry(r, 32, 24), toon.mat(c, o)),
  head: "ball",
  floor: (c, outdoor) => new THREE.MeshStandardMaterial({ roughness: outdoor ? 0.95 : 0.55, map: tex(`twfloor${c}${outdoor}`, 512, 512, (g) => {
    if (outdoor) { grain(g, 512, 512, toon.color(c), 0.09, 5); return; }
    // floorboards with a grain and a darker seam
    for (let i = 0; i < 8; i++) { const col = shift(toon.color(c), 1, 1, ((i * 37) % 7 - 3) * 0.012); g.save(); g.beginPath(); g.rect(0, i * 64, 512, 64); g.clip(); grain(g, 512, 512, col, 0.07, 11 + i); g.restore(); g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(0, i * 64, 512, 3); g.fillRect((i * 173) % 512, i * 64, 3, 64); }
  }, false, 12) }),
  wall: (c) => new THREE.MeshStandardMaterial({ roughness: 0.92, map: tex(`twwall${c}`, 256, 256, (g) => grain(g, 256, 256, toon.color(c), 0.05, 3), false, 4) }),
  sky: (l) => (l === "night" || l === "lit" ? { top: "#0d1440", bottom: "#3b4a8c" } : l === "evening" ? { top: "#5f7fd0", bottom: "#ffc48a" } : { top: "#3f7fe0", bottom: "#cfe6ff" }),
  lights: { hemi: 1.15, sun: 3.0, shadow: true },
};
/** A white surface texture that a colour multiplies: wood grain, or a fine weave. */
export function surface(kind: "wood" | "cloth" | "check" | "stripe"): THREE.Texture {
  return tex(`surf${kind}`, 256, 256, (g) => {
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, 256, 256);
    const r = rnd(kind.length * 31);
    if (kind === "wood") for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(60,30,10,${0.05 + r() * 0.16})`; g.lineWidth = 1 + r() * 2.5; const y = r() * 256; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + (r() - 0.5) * 14, 170, y + (r() - 0.5) * 14, 256, y + (r() - 0.5) * 8); g.stroke(); }
    else if (kind === "cloth") { for (let i = 0; i < 256; i += 3) { g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.05})`; g.fillRect(i, 0, 1, 256); g.fillRect(0, i, 256, 1); } }
    else if (kind === "check") { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? "rgba(0,0,0,.2)" : "rgba(255,255,255,0)"; g.fillRect(x * 32, y * 32, 32, 32); } for (let i = 0; i < 8; i++) { g.fillStyle = "rgba(0,0,0,.1)"; g.fillRect(i * 32 + 14, 0, 4, 256); g.fillRect(0, i * 32 + 14, 256, 4); } }
    else for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "rgba(0,0,0,.2)" : "rgba(0,0,0,0)"; g.fillRect(i * 32, 0, 32, 256); }
  }, false, kind === "wood" ? 1 : 2);
}
/** wallpaper: a quiet repeating motif over plaster */
export function wallpaper(c: string): THREE.Material {
  return new THREE.MeshStandardMaterial({ roughness: 0.95, map: tex(`paper${c}`, 256, 256, (g) => {
    grain(g, 256, 256, c, 0.04, 3);
    g.strokeStyle = "rgba(255,255,255,.16)"; g.lineWidth = 3;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const cx = x * 64 + (y % 2) * 32 + 16, cy = y * 64 + 32; g.beginPath(); g.moveTo(cx, cy - 16); g.quadraticCurveTo(cx + 14, cy, cx, cy + 16); g.quadraticCurveTo(cx - 14, cy, cx, cy - 16); g.stroke(); }
  }, false, 5) });
}

/** a building front with rows of windows, for the far side of the street */
export function facadeMat(c: string, night: boolean): THREE.Material {
  return new THREE.MeshStandardMaterial({ roughness: 0.9, map: tex(`facade${c}${night}`, 256, 512, (g) => {
    grain(g, 256, 512, c, 0.06, 17);
    for (let r = 0; r < 7; r++) for (let k = 0; k < 4; k++) {
      const lit = night && (r * 3 + k * 5) % 4 === 0;
      g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(22 + k * 58, 28 + r * 68, 38, 48);
      g.fillStyle = lit ? "#ffe9a8" : night ? "#1b2444" : "#a9c9e6"; g.fillRect(25 + k * 58, 31 + r * 68, 32, 42);
      g.fillStyle = "rgba(255,255,255,.35)"; if (!night) g.fillRect(25 + k * 58, 31 + r * 68, 32, 8);
      g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(40 + k * 58, 31 + r * 68, 2, 42);
    }
  }, false, 1) });
}
/** a soft painted cloud, as a sprite */
export function cloudSprite(): THREE.Sprite {
  const t = tex("cloud", 256, 128, (g) => { for (const [x, y, r] of [[70, 78, 44], [118, 60, 56], [170, 76, 46], [128, 88, 50]]) { const gr = g.createRadialGradient(x, y, 4, x, y, r); gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 128); } }, false);
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false }));
}

export const KITS: Record<string, Kit> = { toonWorld: toon };

/** a flat sign with words on it */
export function labelPlane(text: string, w: number, h: number, bg: string, fg: string, pixel: boolean, font: string): THREE.Mesh {
  const W = 512, Hh = Math.max(64, Math.round((512 * h) / w));
  const t = tex(`lbl${text}${bg}${fg}${W}${Hh}${pixel}`, W, Hh, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, Hh);
    g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
    let size = Hh * 0.6; g.font = `700 ${size}px ${font}`;
    while (g.measureText(text).width > W * 0.9 && size > 20) { size -= 6; g.font = `700 ${size}px ${font}`; }
    g.fillText(text, W / 2, Hh / 2 + size * 0.06);
  }, false);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
}
/** a vertical gradient for the sky */
export function skyTexture(top: string, bottom: string): THREE.Texture {
  return tex(`sky${top}${bottom}`, 4, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); }, false);
}
