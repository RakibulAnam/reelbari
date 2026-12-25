import * as THREE from "three";
import type { Thing, ThingPart } from "../schema";
import { planToThing, type PropPlan } from "../prop";
import { expandThing } from "../stage2d/draw";
import { Bench, label } from "./cast3";
import type { Look3 } from "./look3";
import { fin } from "./parts3";
import { hasMoves } from "../prop/moving";

/**
 * A DESIGNED THING IN THE ROUND. A thing is flat shapes on a 100 x 100 canvas, painted one on the other (schema.ts):
 * here each becomes a form with a body of its own, and lies on whatever was painted before it at that place, the way a
 * modeller presses a label on a jar. Library props arrive as the same shapes (planToThing), so all things are one hand.
 */
type P2 = [number, number];
const GLOW = new Set(["flame", "glow"]);
/** the outline of a part round its middle, x right, y up, canvas units */
function outline(p: ThingPart): P2[] {
  const hw = p.w / 2, hh = p.h / 2, arc = (n: number, f: (a: number) => P2) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2));
  switch (p.shape) {
    case "triangle": return fat([[0, hh], [-hw, -hh], [hw, -hh]]);
    case "trapezoid": { const t = p.taper ?? 0.6, a = t <= 1 ? hw * t : hw, b = t <= 1 ? hw : hw / t; return fat([[a, hh], [-a, hh], [-b, -hh], [b, -hh]]); }
    case "poly": return fat(arc(Math.max(3, p.sides ?? 6), (a) => [Math.sin(a) * hw, Math.cos(a) * hh]));
    case "star": return arc(20, (a) => { const k = Math.round((a / (Math.PI * 2)) * 20) % 4 === 0 ? 1 : Math.round((a / (Math.PI * 2)) * 20) % 4 === 2 ? 0.46 : 0.7; return [Math.sin(a) * hw * k, Math.cos(a) * hh * k]; });
    case "heart": return arc(24, (a) => { const x = 16 * Math.sin(a) ** 3, y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); return [(x / 17) * hw, ((y + 2.5) / 14.5) * hh]; });
    case "drop": return arc(18, (a) => { const y = Math.cos(a); return [Math.sin(a) * hw * (y > 0 ? 1 - y * 0.55 : 1), y * hh]; });
    case "lens": return arc(18, (a) => { const x = Math.sin(a); return [x * hw, Math.cos(a) * hh * (0.55 + 0.45 * (1 - Math.abs(x)))]; });
    case "blob": return arc(18, (a) => { const k = 1 + 0.07 * Math.sin(a * 3 + p.x) + 0.05 * Math.sin(a * 5 + p.y); return [Math.sin(a) * hw * k, Math.cos(a) * hh * k]; });
    case "sheet": return arc(20, (a) => { const s = Math.sin(a), c = Math.cos(a), k = (Math.abs(s) ** 7 + Math.abs(c) ** 7) ** (-1 / 7); return [s * k * hw, c * k * hh * (1 + (c < 0 ? 0.05 * Math.sin(s * 9) : 0))]; });
    default: return arc(18, (a) => [Math.sin(a) * hw, Math.cos(a) * hh]);
  }
}
/** a sharp outline with its corners pressed round and points along its sides */
const fat = (c: P2[]): P2[] => c.flatMap((q, i) => { const a = c[(i + c.length - 1) % c.length], b = c[(i + 1) % c.length], m = (t: P2, k: number): P2 => [q[0] + (t[0] - q[0]) * k, q[1] + (t[1] - q[1]) * k], s = m(a, 0.14), e = m(b, 0.14); return [s, [(s[0] + e[0] + q[0] * 2) / 4, (s[1] + e[1] + q[1] * 2) / 4] as P2, e, m(b, 0.5)]; });
/** a pillow over an outline, t thick */
export function pillow(line: P2[], t: number): THREE.BufferGeometry {
  let area = 0; for (let i = 0; i < line.length; i++) { const a = line[i], b = line[(i + 1) % line.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const l = area < 0 ? [...line].reverse() : line, n = l.length, cx = l.reduce((s, q) => s + q[0], 0) / n, cy = l.reduce((s, q) => s + q[1], 0) / n;
  const rows: [number, number][] = [[0.5, 0.5], [0.84, 0.44], [0.97, 0.26], [1, 0], [0.97, -0.26], [0.84, -0.44], [0.5, -0.5]], p: number[] = [cx, cy, t * 0.52], idx: number[] = [];
  for (const [k, z] of rows) for (const q of l) p.push(cx + (q[0] - cx) * k, cy + (q[1] - cy) * k, z * t); p.push(cx, cy, -t * 0.52);
  const v = (r: number, i: number) => 1 + r * n + (i % n), end = p.length / 3 - 1;
  for (let i = 0; i < n; i++) { idx.push(0, v(0, i), v(0, i + 1), end, v(rows.length - 1, i + 1), v(rows.length - 1, i)); for (let r = 0; r < rows.length - 1; r++) idx.push(v(r, i), v(r + 1, i), v(r + 1, i + 1), v(r, i), v(r + 1, i + 1), v(r, i + 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

type Laid = { p: ThingPart; z: number; t: number; round: boolean; /** a dish lying there: further down on the page is nearer */ flat?: boolean };
/** how far forward the surface is at a canvas point, over what has been laid so far */
const level = (laid: Laid[], x: number, y: number): number => laid.reduce((m, l) => {
  const a = ((l.p.rot ?? 0) * Math.PI) / 180, dx = x - l.p.x, dy = y - l.p.y, u = (dx * Math.cos(a) + dy * Math.sin(a)) / (l.p.w / 2), v = (-dx * Math.sin(a) + dy * Math.cos(a)) / (l.p.h / 2);
  if (l.flat) return u * u + v * v >= 1.1 ? m : Math.max(m, v * l.t * 0.5);
  if (l.round ? u * u + v * v >= 1 : Math.abs(u) >= 1 || Math.abs(v) >= 1) return m;
  return Math.max(m, l.z + (l.round ? l.t * 0.5 * Math.sqrt(1 - u * u - v * v) : l.t * 0.5 * (Math.abs(u) > 0.9 || Math.abs(v) > 0.9 ? 0.8 : 1)));
}, -1e9);

/** the thing with its foot at y 0, middle at x 0, facing +z, in canvas units / 100: scale it by its height in stage units */
export function thingForm(th0: Thing, look: Look3, seed = 1, only?: (p: ThingPart, i: number) => boolean): THREE.Group {
  const th = th0.repeat && (th0.repeat.count ?? 1) > 1 ? expandThing(th0) : th0, b = new Bench(look), laid: Laid[] = [], C = 0.01, unseen = only ? new Bench(look) : b;
  /* (what is drawn as a wide low oval is a round dish, or what is in one, seen from a little above; not the wheels, not light) */ const dish = (p: ThingPart) => p.shape === "ellipse" && !p.pts && !p.rot && !GLOW.has(p.role) && p.w > 25 && p.h < p.w * 0.32;
  /* (the same shape again a little smaller on top is a layer of it: rind, white and red of a slice, rings of a coil) */ const inside = (p: ThingPart, q: ThingPart) => p !== q && !p.pts && !q.pts && p.shape === q.shape && (p.shape === "dome" || p.shape === "ellipse") && !dish(p) && p.role !== "wheel" && q.w <= p.w && q.w > p.w * 0.6 && q.h <= p.h && q.h > p.h * 0.6 && Math.abs(p.x - q.x) < p.w * 0.12 && Math.abs(p.y - q.y) < p.h * 0.2;
  const coins = th.parts.filter((p) => p.shape === "round" && (p.round ?? 0) > 0.9 && p.w > 40 && p.w > p.h * 5).length >= 3; let served = 0;
  // (a part that is left out is still laid down, so what lies on it stays where it was: the moving parts are built on their own)
  for (const [i, p] of th.parts.entries()) {
    const bench = only && !only(p, i) ? unseen : b;
    const x = (fin(p.x, 50) - 50) * C, y = (100 - fin(p.y, 50)) * C, w = Math.max(0.6, p.w), h = Math.max(0.6, p.h), short = Math.min(w, h), rz = (-(p.rot ?? 0) * Math.PI) / 180, col = p.color ?? "#9a9a9a", s = GLOW.has(p.role) ? "glow" : (p.opacity ?? 1) < 0.62 ? "glass" : "matte";
    const under = level(laid, p.x, p.y), first = under < -1e8, bodily = p.role === "body" || p.role === "head";
    const layer = th.parts.some((q, k) => k < i && inside(q, p)), cored = th.parts.some((q, k) => k > i && inside(p, q)), onDish = served > 0 && p.shape === "dome" && !p.pts && w > 25;
    const m = bench.on(s), roll = p.thick ?? Math.max(2, h * 0.8);
    const lay = (t: number, round: boolean): number => { const z = first ? 0 : under + t * (p.clip ? 0.1 : 0.2); laid.push({ p: { ...p, w, h }, z, t, round }); return z * C; };
    if (p.shape === "text") { if (p.text) { const l = label(p.text, w * C, h * C, col); l.position.set(x, y, ((first ? 0 : under) + 1) * C); l.rotation.z = rz; bench.put(l); } continue; }
    // an outline or a way of its own (a library drawing): the way bent from sticks, a turned body turned, all else cut out with soft edges
    if (dish({ ...p, w, h })) { /* (what lies in a bowl or on a plate is thin, and a little over what it lies on) */ const z = served * 1.5, thin = laid.length ? 1.7 : h * 0.24; served++; laid.push({ p: { ...p, w, h }, z: 0, t: w, round: false, flat: true }); m.add(look.shapes.ball((w / 2) * C, thin * C, (w / 2) * C), col, x, y + z * C + (laid.length > 1 && served > 1 ? h * 0.06 * C : 0), 0, { rx: 0.2 }); continue; }
    if (coins && p.shape === "round" && (p.round ?? 0) > 0.9 && w > 40) { laid.push({ p: { ...p, w, h }, z: 0, t: w * 0.9, round: true }); m.add(look.shapes.cyl((w / 2) * C, (w / 2) * C, h * C, 1, 1), col, x, y - (h / 2) * C, 0); continue; }
    let cut = false; if (p.pts) {
      cut = true;
      const q = Array.from({ length: p.pts.length / 2 }, (_, i): P2 => [p.pts![i * 2] * w * C, -p.pts![i * 2 + 1] * h * C]), at = ([a, b]: P2, z: number): [number, number, number] => [x + a * Math.cos(rz) - b * Math.sin(rz), y + a * Math.sin(rz) + b * Math.cos(rz), z];
      if (p.shape === "line") { const r = Math.max(p.thick ? 0.4 : 0.9, roll / 2), z = lay(Math.min(r * 2, 12), false); for (let i = 1; i < q.length; i++) m.stick(at(q[i - 1], z), at(q[i], z), r * C, col); continue; }
      if (p.round === 1) { const t = first || bodily ? w * 0.9 : Math.min(w * 0.9, 12), z = lay(t, true), /* (its half width at each height) */ lo = Math.min(...q.map((v) => v[1])), hi = Math.max(...q.map((v) => v[1])), side = Array.from({ length: 15 }, (_, i): P2 => { const v = lo + (hi - lo) * Math.min(0.995, Math.max(0.005, i / 14)); let k = 0; q.forEach((a, j) => { const b = q[(j + 1) % q.length]; if ((a[1] - v) * (b[1] - v) <= 0 && a[1] !== b[1]) k = Math.max(k, Math.abs(a[0] + ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]))); }); return [k, v]; }), prof = [[0, side[0][1]], ...side, [0, side[14][1]]].map(([a, b]) => new THREE.Vector2(a, b)); const g = new THREE.LatheGeometry(prof, 20); g.deleteAttribute("uv"); m.add(g, col, x, y, z, { rz, sz: t / w }); }
      else { const t = p.thick ?? (bodily || first ? Math.min(short * 0.5, 26) : Math.min(short * 0.45, 7)), z = lay(t, false), e = Math.min(t * 0.22, short * 0.08) * C, g = new THREE.ExtrudeGeometry(new THREE.Shape(q.map(([a, b]) => new THREE.Vector2(a, b))), { depth: Math.max(0.1 * C, t * C - 2 * e), bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 2, steps: 1, curveSegments: 1 }); g.translate(0, 0, -(t * C) / 2 + e); g.deleteAttribute("uv");
      m.add(g, col, x, y, z, { rz }); }
    }
    if (p.shape === "line" || p.shape === "arc") {
      const r = Math.max(p.thick ? 0.4 : 0.9, roll / 2) * C, z = lay(roll, false) , c = Math.cos(rz), k = Math.sin(rz), at = (u: number, v: number): [number, number, number] => [x + (u * c - v * k) * C, y + (u * k + v * c) * C, z];
      if (p.shape === "line") { /* (higher than wide: it stands, as in the flat drawing) */ if (p.h > p.w) m.stick(at(0, -h / 2), at(0, h / 2), Math.max(p.thick ? 0.4 : 0.9, (p.thick ?? w) / 2) * C, col); else m.stick(at(-w / 2, 0), at(w / 2, 0), r, col); } else { const pts = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 - i / 8); return at((Math.cos(a) * w) / 2, Math.sin(a) * h - h / 2); }); for (let i = 1; i < 9; i++) m.stick(pts[i - 1], pts[i], r, col); }
      continue;
    }
    const put = (g: THREE.BufferGeometry, z: number) => m.add(g, col, x, y, z, { rz });
    /* (a wheel is a flat disc with a rim: as balls the tyre, the rim and the hub are an eye) */ if (cut) { /* (done above) */ } else if (p.shape === "ellipse" && p.role === "wheel" && Math.abs(w - h) < w * 0.1) { const t = p.thick ?? (first || w > 9 ? Math.min(9, w * 0.34) : 2), z = lay(t, false); m.add(look.shapes.cyl((w / 2) * C, (w / 2) * C, t * C, 1, 1), col, x, y, z - (t / 2) * C, { rx: Math.PI / 2 }); }
    else if (p.shape === "ellipse") { const t = cored || layer ? short * (layer ? 0.12 : 0.3) : p.thick ?? short * (bodily || first ? 0.86 : 0.5); put(look.shapes.ball((w / 2) * C, (h / 2) * C, (t / 2) * C), lay(t, true)); }
    else if (p.shape === "ring") { const t = Math.min(short * 0.42, p.thick ?? short * 0.18), z = lay(t, true); m.add(look.shapes.ring(((w - t) / 2) * C, (t / 2) * C), col, x, y, z, { rz, sy: (h - t) / Math.max(1, w - t) }); }
    else if (p.shape === "moon") { const z = lay(short * 0.3, true); for (let i = 1; i <= 8; i++) { const q = (j: number): [number, number, number] => { const a = Math.PI * (0.62 + (j / 8) * 0.76 + 0.0); return [x + Math.cos(a) * w * 0.42 * C + w * 0.12 * C, y + Math.sin(a) * h * 0.44 * C, z]; }; m.stick(q(i - 1), q(i), Math.max(1, short * 0.17 * Math.sin((Math.PI * (i - 0.1)) / 8.6)) * C, col); } }
    else if (p.shape === "cylinder") { const z = lay(w * 0.9, true); m.add(look.shapes.cyl((w / 2) * C, (w / 2) * C, h * C, 1, 0.9), col, x - Math.sin(-rz) * 0, y - (h / 2) * C, z, { rz }); if (p.color2) m.add(look.shapes.ball((w / 2.3) * C, 0.8 * C, (w / 2.5) * C), p.color2, x, y + (h / 2) * C, z); }
    else if (p.shape === "dome") { const t = cored || layer ? short * (layer ? 0.16 : 0.34) : p.thick ? p.thick * 1.6 : Math.min(w * 0.8, h * 1.5), z = onDish ? (laid.push({ p: { ...p, w, h }, z: 0, t, round: true }), 0) : lay(t, true); m.add(look.shapes.dome((w / 2) * C, h * C, (t / 2) * C), col, x + Math.sin(rz) * (h / 2) * C, y - Math.cos(rz) * (h / 2) * C, z, { rz }); }
    else if (p.shape === "capsule" || p.shape === "round" || p.shape === "rect") { const t = p.thick ?? (bodily || first ? Math.min(short * 0.7, 34) : Math.min(short * 0.5, 9)), z = lay(t, false); m.add(look.shapes.box(w * C, h * C, t * C), col, x + Math.sin(rz) * (h / 2) * C, y - Math.cos(rz) * (h / 2) * C, z, { rz }); }
    else { const t = p.thick ?? (bodily || first ? short * 0.5 : Math.min(short * 0.45, 8)); put(pillow(outline({ ...p, w, h } as ThingPart).map(([u, v]) => [u * C, v * C]), t * C), lay(t, false)); }
    // its second colour, pressed on as strips or dots
    if (p.pattern && p.color2 && p.pattern !== "none" && s === "matte") {
      const L = laid[laid.length - 1], z = (L.z + L.t * 0.5) * C, n = Math.max(2, Math.min(6, Math.round(p.count ?? 4))), oval = p.shape !== "rect" && p.shape !== "round" && p.shape !== "capsule", c = Math.cos(rz), k = Math.sin(rz);
      const spot = (u: number, v: number, sw: number, sh: number) => { const q = oval ? Math.sqrt(Math.max(0, 1 - u * u - v * v)) : 1; if (q < 0.25) return; const X = (u * w) / 2, Y = (v * h) / 2; m.add(look.shapes.ball((sw / 2) * C, (sh / 2) * C, 0.7 * C), p.color2!, x + (X * c - Y * k) * C, y + (X * k + Y * c) * C, oval ? (L.z + L.t * 0.5 * q) * C : z, { rz }); };
      if (p.pattern === "stripes") for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n) * 2 - 1; spot(u, 0, w / (2.3 * n), h * (oval ? Math.sqrt(1 - u * u) : 1) * 0.94); }
      else if (p.pattern === "bands" || p.pattern === "band") for (let i = 0; i < (p.pattern === "band" ? 1 : n); i++) { const v = p.pattern === "band" ? 0 : ((i + 0.5) / n) * 2 - 1; spot(0, v, w * (oval ? Math.sqrt(1 - v * v) : 1) * 0.96, p.pattern === "band" ? h * 0.3 : h / (2.3 * n)); }
      /* (woven: strips across strips, not spots) */ else if (p.pattern === "checks") { for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n) * 2 - 1; spot(u, 0, w / (4 * n), h * (oval ? Math.sqrt(1 - u * u) : 1) * 0.94); } const J = Math.max(2, Math.min(6, Math.round((n * h) / w))); for (let j = 0; j < J; j++) { const v = ((j + 0.5) / J) * 2 - 1; spot(0, v, w * (oval ? Math.sqrt(1 - v * v) : 1) * 0.94, h / (4 * J)); } }
      else if (p.pattern === "ribbon") { spot(0, 0, short * 0.16, h * 0.98); spot(0, 0, w * 0.98, short * 0.16); }
      else for (let i = 0; i < n; i++) for (let j = 0; j < Math.max(2, Math.round((n * h) / w)); j++) { const J = Math.max(2, Math.round((n * h) / w)); const u = ((i + 0.5 + (p.pattern === "dots" && j % 2 ? 0.25 : 0)) / n) * 2 - 1, v = ((j + 0.5) / J) * 2 - 1; if (Math.abs(u) > 0.92) continue; const d = (w / n) * 0.5; spot(u * 0.92, v * 0.9, d, d); }
    }
  }
  const g = b.build({ size: 0.5, kind: "small", seed }); g.name = th.id; return g;
}
/** where a flat thing's shapes really are on its canvas */
export function extentOf(parts: readonly ThingPart[]): { x0: number; x1: number; y0: number; y1: number } {
  const o = { x0: 100, x1: 0, y0: 100, y1: 0 };
  for (const p of parts) { const a = ((p.rot ?? 0) * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), h = p.shape === "line" ? p.thick ?? 3 : p.h, w = (p.w * c + h * s) / 2, v = (p.w * s + h * c) / 2; o.x0 = Math.min(o.x0, p.x - w); o.x1 = Math.max(o.x1, p.x + w); o.y0 = Math.min(o.y0, p.y - v); o.y1 = Math.max(o.y1, p.y + v); }
  return o.x1 > o.x0 ? o : { x0: 0, x1: 100, y0: 0, y1: 100 };
}
/**
 * A few things stand in every second story and are held up to the lens. Their flat drawing (a cup seen from the side with
 * its saucer, a phone with rows of keys) makes a poor solid, so they are modelled here: one form, the same in a hand, in
 * the air and on the ground.
 */
const MODELS: [RegExp, (words: string) => ThingPart[]][] = [
  [/(?:tea|coffee|clay|small|hot)\s+(?:\w+\s+)?(?:cup|mug)\b|\b(?:tea ?cup|mug|kulhar|bhar)\b|^(?:a |the )?cup\b|চায়ের কাপ|চায়ের কাপ|ভাঁড়|ভাঁড়/i, (w) => { const clay = /clay|earthen|kulhar|\bbhar\b|মাটির|ভাঁড়|ভাঁড়/i.test(w), c = clay ? "#d98a58" : /red|লাল/i.test(w) ? "#c8382c" : "#f4ead6", at = { role: "detail", rot: 0, opacity: 1 } as const; return [{ ...at, role: "body", shape: "cylinder", x: 46, y: 62, w: 62, h: 76, color: c, color2: "#7a3f1c" }, { ...at, shape: "ring", x: 46, y: 27, w: 66, h: 9, color: clay ? "#e8a474" : "#fff8ea", thick: 6 }, ...(clay ? [] : [{ ...at, shape: "ring", x: 82, y: 62, w: 34, h: 40, color: c, thick: 9 }])] as unknown as ThingPart[]; }],
  [/\b(?:mobile|smart|cell)?\s?-?phone\b|\bmobile\b|মোবাইল|(?:^|\s)ফোন/i, () => { const at = { rot: 0, opacity: 1 } as const; return [{ ...at, role: "body", shape: "round", x: 50, y: 50, w: 54, h: 100, color: "#2b2f3d", round: 0.3 }, { ...at, role: "glow", shape: "rect", x: 50, y: 46, w: 43, h: 74, color: "#bfe9ff" }, { ...at, role: "detail", shape: "ellipse", x: 50, y: 92, w: 9, h: 9, color: "#8b93a0" }] as unknown as ThingPart[]; }],
  [/\bbaskets?\b|ঝুড়ি|ঝুড়ি|টুকরি/i, (w) => { const at = { role: "detail", rot: 0, opacity: 1 } as const, food = /bread|loaf|রুটি/i.test(w) ? ["#d99a4a", "#e8b060", "#cf8c3e"] : /fish|মাছ/i.test(w) ? ["#8fa8b8", "#a8bcc8", "#7f98a8"] : /flower|ফুল/i.test(w) ? ["#d8402f", "#f0c040", "#d9748c"] : ["#d83a2a", "#7ab040", "#e8a52c"]; return [{ ...at, role: "body", shape: "trapezoid", x: 50, y: 70, w: 92, h: 58, color: "#b8803e", color2: "#8a5a28", pattern: "checks", count: 7, taper: 1.45 }, ...[22, 50, 78].map((x, i) => ({ ...at, shape: "ellipse", x, y: 40, w: 38, h: 30, color: food[i], rot: i * 24 - 24 })), { ...at, shape: "line", x: 50, y: 45, w: 94, h: 8, color: "#d9a860", thick: 9 }] as unknown as ThingPart[]; }],
];
const LINE_PHONE = /telephone|landline|rotary|payphone|box|case|cover|charger|booth/i, modelled = new WeakMap<Thing, Thing | null>();
export function modelOf(th: Thing): Thing | null {
  if (th.picture || hasMoves(th)) return null; let m = modelled.get(th); if (m !== undefined) return m; const w = `${th.what ?? ""}`, hit = LINE_PHONE.test(w) ? undefined : MODELS.find(([re]) => re.test(w));
  m = hit ? ({ ...th, repeat: null, prop: undefined, parts: hit[1](w) } as unknown as Thing) : null; modelled.set(th, m); return m;
}
export const isCup = (th: Thing | undefined): boolean => !!th && MODELS[0][0].test(`${th.what ?? ""}`);

const props = new WeakMap<PropPlan, Thing>();
export const thingOfPlan = (plan: PropPlan): Thing => { let t = props.get(plan); if (!t) { t = planToThing(plan); props.set(plan, t); } return t; };
