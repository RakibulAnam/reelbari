/**
 * WHAT THE VIEWER CAN SEE, measured without a browser: one frame of a reel painted as numbers instead of colours, so a
 * check can ask "is this face free", "is the cup in her hand seen at all", "does that body stand inside this one".
 * The 2D styles: the very outlines figure.tsx gives every pen, painted in Stage.tsx's order. The 3D styles: the very
 * forms world3.tsx stands on the stage, through its own camera, with a small depth buffer. Used by check-overlap.ts.
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import * as THREE from "three";
import type { SceneTimeline, Thing } from "../src/remotion/schema";
import { isThreeD } from "../src/remotion/looks";
import { FLOOR } from "../src/remotion/stage/catalog";
import type { ActorNow } from "../src/remotion/stage/play";
import type { ShotFrame } from "../src/remotion/stage/shotframe";
import { figureAt } from "../src/remotion/stage/styles/figure";
import { figNow, type FigDraw } from "../src/remotion/stage/styles/figure/stage";
import { hugsIn, recipeFor } from "../src/remotion/stage/styles/figure/where";
import { heldScale, planOfThing } from "../src/remotion/stage/propwire";
import { gripFor } from "../src/remotion/character/hands/grips";
import { PropDraw } from "../src/remotion/prop";
import { ThingView } from "../src/remotion/stage2d/thing";
import { faceMarks } from "../src/remotion/recipe/face";
import type { Frame } from "../src/remotion/recipe";
import type { Look3 } from "../src/remotion/stage3d/look3";

export type Part = "head" | "body" | "arm" | "leg" | "held" | "loose" | "carried" | "set";
export type Label = { who: string; part: Part; name: string };
type P = [number, number];
export type Sight = {
  w: number; h: number; /** picture px (of 1080) to one cell */ cell: number;
  /** what is on top in every cell (0: the set) */ ids: Uint16Array; labels: Label[]; rgb: Uint8Array;
  /** every cell a label would fill if nothing were in front of it */ masks: Map<number, number[]>;
  /** the eyes and the mouth of everybody that are turned to us, in cells, and the head: its middle and radius */ face: Map<string, { eyes: P[]; mouth: P | null; head: P; r: number }>;
  /** 3D: from how near to how far each trunk goes in every cell (two that share a depth stand inside each other) */ deep: Map<string, Map<number, [number, number]>>;
};
const K = 4, SW = 270, SH = 480;
const blank = (): Sight => ({ w: SW, h: SH, cell: K, ids: new Uint16Array(SW * SH), labels: [{ who: "", part: "body", name: "" }], rgb: new Uint8Array(SW * SH * 3), masks: new Map(), face: new Map(), deep: new Map() });
const label = (s: Sight, who: string, part: Part, name: string) => { let i = s.labels.findIndex((l, n) => n > 0 && l.who === who && l.part === part && l.name === name); if (i < 0) i = s.labels.push({ who, part, name }) - 1; return i; };
const hex = (c: string): [number, number, number] => { const m = /^#?([0-9a-f]{6})/i.exec(c), v = m ? parseInt(m[1], 16) : 0x888888; return [v >> 16, (v >> 8) & 255, v & 255]; };
/** fills closed lines (even-odd) */
function fill(lines: readonly (readonly P[])[], put: (i: number) => void): void {
  let y0 = Infinity, y1 = -Infinity; for (const l of lines) for (const p of l) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  for (let y = Math.max(0, Math.ceil(y0 - 0.5)); y < Math.min(SH, y1 - 0.5); y++) {
    const c = y + 0.5, xs: number[] = []; for (const l of lines) for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const a = l[i], b = l[j]; if (a[1] > c !== b[1] > c) xs.push(((b[0] - a[0]) * (c - a[1])) / (b[1] - a[1]) + a[0]); }
    xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x < Math.min(SW, xs[i + 1] - 0.5); x++) put(y * SW + x);
  }
}

// ───────────── 2D ─────────────
/** a thing in a hand as a small picture: which of its dots are there, and their colour; its grip in the middle */
type Dots = { n: number; px: number; rgba: Buffer };
const dots = new Map<string, Promise<Dots>>();
const picture = (node: React.ReactNode, px: number, key: string): Promise<Dots> => {
  let d = dots.get(key); if (!d) dots.set(key, (d = (async () => { const n = 96, R = px * 1.3; const svg = renderToStaticMarkup(React.createElement("svg", { xmlns: "http://www.w3.org/2000/svg", width: n, height: n, viewBox: `${-R} ${-R} ${2 * R} ${2 * R}` }, node)); try { return { n, px: R, rgba: await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer() }; } catch { return { n, px: R, rgba: Buffer.alloc(n * n * 4, 128) }; } })())); return d;
};
const nearer = (sf: ShotFrame, t: SceneTimeline) => { const shows = (a: ActorNow) => { const c = recipeFor(t, a.who) ? sf.pl.touch?.[a.who] : undefined, [id, part] = (c?.target ?? "").split("."); return c && (c.k ?? 0) > 0.02 && id !== "self" && /mouth|face|eyes|ear|cheek|forehead|front/.test(part ?? "") ? 60 : 0; }; return (a: ActorNow, b: ActorNow) => a.y + shows(a) - b.y - shows(b); };
async function see2(t: SceneTimeline, sf: ShotFrame): Promise<Sight> {
  const s = blank(), { pl, p2, links, toScreen } = sf, things = pl.things, near = nearer(sf, t);
  const draw: FigDraw = {
    thing: (id, px) => { const th = things.get(id); if (!th) return null; const size = px(th), plan = planOfThing(th, t.template); if (plan) { const k = Math.min(heldScale(plan) * gripFor(plan.hold ?? "thing").scale, (size * 1.25) / Math.max(1, plan.w, plan.h)); return { node: React.createElement(PropDraw, { plan, frame: 0, scale: k, style: "plain", uid: "s", lw: 3, anchor: "grip", noUnder: true }), size: k * Math.max(plan.w, plan.h) }; } return { node: React.createElement("g", { transform: `translate(0 ${(size * 0.3).toFixed(1)})` }, React.createElement(ThingView, { thing: th as Thing, medium: "flat" as never, px: size, f: 0, shadow: false })), size }; },
    worn: () => null, repaint: (n) => n,
  };
  const order = p2.travel ? [...pl.actors].sort((a, b) => a.y - b.y) : [...pl.actors.filter((a) => a.layer !== "floor"), ...pl.actors.filter((a) => a.layer === "floor" && a.y < FLOOR + 300).sort(near), ...pl.actors.filter((a) => a.layer === "floor" && a.y >= FLOOR + 300).sort(near)];
  const behind = new Map<string, { fig: ReturnType<typeof figureAt>; at: (q: P) => P }>();
  for (const a of order) {
    if (a.variant === "none" || a.variant === "hidden" || a.spot.endsWith(".outside")) continue;
    let fn: ReturnType<typeof figNow>; try { fn = figNow(t, pl, a, { char: {} as never, pose: a.pose, mood: a.mood, talk: 0, look: a.look, blink: false, held: null, frame: 0 } as never, { blink: false, talk: 0, bound: links.bodies[a.who]?.w ?? 0, on: !!links.bodies[a.who]?.on, scale: a.scale, draw }); } catch { continue; }
    if (!fn) continue; const y0 = fn.y, grow = fn.k, fig = figureAt(fn.now), at = (q: P): P => { const c = toScreen({ x: a.x + q[0] * a.face * grow, y: y0 + q[1] * grow }); return [c.x / K, c.y / K]; };
    for (const g of fig.groups) {
      const hold = async () => { for (const h of g.held) {
          const id = String(a.held ?? "role"), size = fn.now.held?.size ?? 60, d = await picture(h.node, size, `${t.template}|${id}|${size.toFixed(0)}`), L = label(s, a.who, "held", id), m = s.masks.get(L) ?? []; s.masks.set(L, m);
          const c = Math.cos((h.rot * Math.PI) / 180), n = Math.sin((h.rot * Math.PI) / 180), R = d.px * 1.42, o = at([h.x, h.y]), sc = (sf.v.s * grow) / K, r = R * sc;
          for (let y = Math.max(0, Math.floor(o[1] - r)); y < Math.min(SH, o[1] + r); y++) for (let x = Math.max(0, Math.floor(o[0] - r)); x < Math.min(SW, o[0] + r); x++) { const u = ((x + 0.5 - o[0]) / sc) * a.face, v = (y + 0.5 - o[1]) / sc, X = u * c + v * n, Y = -u * n + v * c, i = Math.floor(((X + d.px) / (2 * d.px)) * d.n), j = Math.floor(((Y + d.px) / (2 * d.px)) * d.n); if (i < 0 || j < 0 || i >= d.n || j >= d.n) continue; const q = (j * d.n + i) * 4; if (d.rgba[q + 3] < 120) continue; const p = y * SW + x; m.push(p); s.ids[p] = L; for (let k = 0; k < 3; k++) s.rgb[p * 3 + k] = d.rgba[q + k]; }
        } };
      // (a rubber-hose arm is a thin hose under what it holds, only the glove lies over it; every other pen draws the whole arm over it)
      const hose = t.template === "rubberHose" && g.held.length > 0; if (!hose) await hold();
      const part: Part = g.kind === "head" ? "head" : g.kind === "arm" || g.kind === "wing" ? "arm" : g.kind === "leg" ? "leg" : g.kind === "held" ? "carried" : "body", L = label(s, a.who, part, g.name), m = s.masks.get(L) ?? []; s.masks.set(L, m);
      const base = hex(g.regions[0]?.color ?? "#888888"); fill(g.line.map((l) => l.map(at)), (p) => { m.push(p); s.ids[p] = L; s.rgb.set(base, p * 3); });
      for (const r of g.regions) { if (r.behind) continue; const c = hex(r.color); fill(r.line.map((l) => l.map(at)), (p) => { if (s.ids[p] === L) s.rgb.set(c, p * 3); }); }
      if (hose) { await hold(); const h = fig.frame.held[0], e = fig.frame.limbs.find((q) => q.limb.id === g.name)?.limb.end ?? 0, c = h && at(fig.at(h.at.p)), r = (e * fig.px * 1.15 * sf.v.s * grow) / K; if (c) for (const p of m) if (Math.hypot((p % SW) + 0.5 - c[0], Math.floor(p / SW) + 0.5 - c[1]) < r) { s.ids[p] = L; s.rgb.set(base, p * 3); } }
    }
    behind.set(a.who, { fig, at });
    const c = at([fig.head.x, fig.head.y]), shut = fig.eyes.length === 0; const inn = (q: P): P => [q[0] + (c[0] - q[0]) * 0.2, q[1] + (c[1] - q[1]) * 0.2]; /* (an eye in profile sits on the very edge of the outline) */ s.face.set(a.who, { eyes: fig.eyes.map((q) => inn(at(q))), mouth: shut ? null : inn(at(fig.mouth)), head: c, r: (fig.head.r * sf.v.s * grow) / K });
  }
  // the near arm of whoever is behind in a hug goes round the other one (Stage.tsx roundThem)
  for (const [w, h] of hugsIn(pl.touch, order)) { const q = behind.get(w); if (h.k < 0.2 || !q || order.findIndex((a) => a.who === w) > order.findIndex((a) => a.who === h.with)) continue; const g = q.fig.groups.find((x) => x.name === "arm0"); if (g) { const L = label(s, w, "arm", "arm0"); fill(g.line.map((l) => l.map(q.at)), (p) => { s.ids[p] = L; }); } const o = behind.get(h.with), hd = o?.fig.groups.find((x) => x.name === "head"); if (o && hd) { const L = label(s, h.with, "head", "head"); fill(hd.line.map((l) => l.map(o.at)), (p) => { s.ids[p] = L; }); } }
  return s;
}

// ───────────── 3D ─────────────
let three: { modelled: typeof import("../src/remotion/stage3d/world3").modelled; looks: Record<string, Look3> } | undefined;
async function see3(t: SceneTimeline, sf: ShotFrame, at: { index: number; frame: number; dur: number; from: number }, /** every piece and machine by its name, and the whole picture of the place */ all = false): Promise<Sight> {
  if (!three) { const warn = console.warn; console.warn = (...a: unknown[]) => { if (!/toNonIndexed/.test(String(a[0]))) warn(...a); }; /* (thumb dents of a few hundredths of a unit are far under one cell here, and three quarters of the work) */ three = { modelled: (await import("../src/remotion/stage3d/world3")).modelled, looks: { clay: { ...(await import("../src/remotion/stage3d/clay/look")).clay, finish: (g) => g }, retro3d: (await import("../src/remotion/stage3d/retro/look")).retro } }; }
  const s = blank(), { stage, cam } = three.modelled(three.looks[t.template], { timeline: t, scene: t.scenes[at.index], index: at.index, frame: at.frame, durationInFrames: at.dur, from: at.from }, sf), Z = new Float32Array(SW * SH).fill(Infinity), VP = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), v = new THREE.Vector3(), q4 = new THREE.Vector4();
  // (the set is only asked what it hides of the people: cells outside their box are left alone)
  let X0 = SW, X1 = -1, Y0 = SH, Y1 = -1; const bx = { x0: 0, x1: SW - 1, y0: 0, y1: SH - 1 };
  const mesh = (m: THREE.Mesh, name: (dom: number) => number) => {
    const g = m.geometry, pos = g.getAttribute("position"), col = g.getAttribute("color"), n = pos.count, X = new Float32Array(n), Y = new Float32Array(n), W = new Float32Array(n), C = new Float32Array(n * 2), sk = (m as THREE.SkinnedMesh).isSkinnedMesh ? (m as THREE.SkinnedMesh) : null, si = sk ? g.getAttribute("skinIndex") : null, sw = sk ? g.getAttribute("skinWeight") : null;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i); if (sk) sk.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); q4.set(v.x, v.y, v.z, 1).applyMatrix4(VP); X[i] = ((q4.x / q4.w + 1) / 2) * SW; Y[i] = ((1 - q4.y / q4.w) / 2) * SH; W[i] = q4.w; C[i * 2] = q4.x; C[i * 2 + 1] = q4.y; }
    const idx = g.index, N = idx ? idx.count : n;
    // (the card leaves out what is turned away from the lens: a lens outside the room looks in through the back of a wall)
    const only = ([] as THREE.Material[]).concat(m.material)[0]?.side === THREE.FrontSide ? (m.matrixWorld.determinant() < 0 ? 1 : -1) : 0;
    const tri = (xA: number, yA: number, wA: number, xB: number, yB: number, wB: number, xC: number, yC: number, wC: number, first: number) => {
      const D = (xB - xA) * (yC - yA) - (xC - xA) * (yB - yA); if (Math.abs(D) < 1e-9) return;
      const x0 = Math.max(bx.x0, Math.ceil(Math.min(xA, xB, xC) - 0.5)), x1 = Math.min(bx.x1, Math.floor(Math.max(xA, xB, xC) - 0.5)), y0 = Math.max(bx.y0, Math.ceil(Math.min(yA, yB, yC) - 0.5)), y1 = Math.min(bx.y1, Math.floor(Math.max(yA, yB, yC) - 0.5)); if (x0 > x1 || y0 > y1) return;
      const L = name(si && sw ? (sw.getX(first) >= 0.5 ? si.getX(first) : si.getY(first)) : -1); if ((!L || s.labels[L].part === "set") && D * only < 0) return; const M = L ? s.masks.get(L) ?? s.masks.set(L, []).get(L)! : null, D3 = L && s.labels[L].name === "torso" ? s.deep.get(s.labels[L].who) ?? s.deep.set(s.labels[L].who, new Map()).get(s.labels[L].who)! : null;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5, py = y + 0.5, u = ((xB - px) * (yC - py) - (xC - px) * (yB - py)) / D, w = ((xC - px) * (yA - py) - (xA - px) * (yC - py)) / D, r = 1 - u - w; if (u < 0 || w < 0 || r < 0) continue; const p = y * SW + x; if (M) { M.push(p); if (x < X0) X0 = x; if (x > X1) X1 = x; if (y < Y0) Y0 = y; if (y > Y1) Y1 = y; } const z = 1 / (u / wA + w / wB + r / wC); if (D3) { const o = D3.get(p); if (!o) D3.set(p, [z, z]); else { if (z < o[0]) o[0] = z; if (z > o[1]) o[1] = z; } } if (z >= Z[p]) continue; Z[p] = z; s.ids[p] = L; if (col) { s.rgb[p * 3] = 255 * Math.pow(Math.min(1, col.getX(first)), 1 / 2.2); s.rgb[p * 3 + 1] = 255 * Math.pow(Math.min(1, col.getY(first)), 1 / 2.2); s.rgb[p * 3 + 2] = 255 * Math.pow(Math.min(1, col.getZ(first)), 1 / 2.2); } }
    };
    /** the part of a triangle before the lens: what crosses the lens itself (a floor that goes on behind it) is cut there, or it would land anywhere */
    const NEAR = 0.05, CP = (i: number) => [C[i * 2], C[i * 2 + 1], W[i]] as const, on = (q: readonly number[]) => [((q[0] / q[2] + 1) / 2) * SW, ((1 - q[1] / q[2]) / 2) * SH, q[2]] as const;
    for (let k = 0; k < N; k += 3) {
      const a = idx ? idx.getX(k) : k, b = idx ? idx.getX(k + 1) : k + 1, c = idx ? idx.getX(k + 2) : k + 2;
      if (W[a] < NEAR && W[b] < NEAR && W[c] < NEAR) continue;
      if (W[a] >= NEAR && W[b] >= NEAR && W[c] >= NEAR) { tri(X[a], Y[a], W[a], X[b], Y[b], W[b], X[c], Y[c], W[c], a); continue; }
      const poly: (readonly number[])[] = [], three = [CP(a), CP(b), CP(c)]; three.forEach((p, i) => { const q = three[(i + 1) % 3], pin = p[2] >= NEAR, qin = q[2] >= NEAR; if (pin) poly.push(p); if (pin !== qin) { const u = (NEAR - p[2]) / (q[2] - p[2]); poly.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, NEAR]); } });
      const o = poly.map(on); for (let i = 1; i + 1 < o.length; i++) tri(...o[0] as [number, number, number], ...o[i] as [number, number, number], ...o[i + 1] as [number, number, number], a);
    }
  };
  const shown = (o: THREE.Object3D, f: (m: THREE.Mesh) => void) => o.traverseVisible((q) => { if ((q as THREE.Mesh).isMesh) f(q as THREE.Mesh); });
  const sets: THREE.Object3D[] = [];
  for (const top of stage.children) {
    const who = top.userData.who as string | undefined;
    if (!who && !top.userData.loose) { sets.push(top); continue; }
    if (!who) { const l = top.userData.loose as string | undefined, L = l ? label(s, l, "loose", l) : 0; if (L || (top as THREE.Group).position.z > -40) shown(top, (m) => { if (L || !(m.material as THREE.Material).transparent) mesh(m, () => L); }); continue; }
    // the figure's skin by the bone each corner hangs on, the face with the head, what is held apart
    const [fig, face, hand] = top.children[0].children, head = label(s, who, "head", "head"), other = label(s, who, "body", "torso");
    shown(fig, (m) => { const bones = (m as THREE.SkinnedMesh).skeleton?.bones, by = bones?.map((b) => (/^(?:head|n\d)/.test(b.name) ? head : /^arm|^wing|^w\d/.test(b.name) ? label(s, who, "arm", b.name.split(".")[0]) : /^leg/.test(b.name) ? label(s, who, "leg", b.name.split(".")[0]) : other)); mesh(m, (d) => (by && d >= 0 ? by[d] : other)); });
    if (face) shown(face, (m) => mesh(m, () => head));
    if (hand) for (const c of hand.children) { const L = hand.userData.held && c === hand.children[0] ? label(s, who, "held", hand.userData.held as string) : label(s, who, "carried", "worn"); shown(c, (m) => mesh(m, () => L)); }
  }
  if (!all) Object.assign(bx, { x0: Math.max(0, X0 - 2), x1: Math.min(SW - 1, X1 + 2), y0: Math.max(0, Y0 - 2), y1: Math.min(SH - 1, Y1 + 2) });
  if (all || X1 >= X0) for (const top of sets) if ((top as THREE.Group).position.z > -40) { const L = all ? label(s, String(top.userData.piece ?? top.userData.machine ?? "place"), "set", "set") : 0; shown(top, (m) => { if ((m.material as THREE.Material).transparent) return; mesh(m, () => L); }); }
  // a mask has every cell once
  for (const [k, m] of s.masks) s.masks.set(k, [...new Set(m)]);
  const onto = (p: readonly number[], m: THREE.Matrix4): [P, number] => { v.set(p[0], p[1], p[2]).applyMatrix4(m); q4.set(v.x, v.y, v.z, 1).applyMatrix4(VP); return [[((q4.x / q4.w + 1) / 2) * SW, ((1 - q4.y / q4.w) / 2) * SH], q4.w]; };
  for (const top of stage.children) {
    const who = top.userData.who as string | undefined, f = top.userData.frame as Frame | undefined; if (!who || !f) continue; const M = top.children[0].matrixWorld, H = f.bones.head.p, eyes: P[] = []; let mouth: P | null = null;
    for (const m of faceMarks(f)) { if (!/^(?:pupil|visor|mouth)$/.test(m.what)) continue; const c = onto(m.c, M), n = onto([m.c[0] + m.n[0] * 0.1, m.c[1] + m.n[1] * 0.1, m.c[2] + m.n[2] * 0.1], M); if (n[1] > c[1] - 0.03) continue; if (m.what === "mouth") mouth ??= c[0]; else eyes.push(c[0]); }
    const h = onto(H, M)[0], t = onto([H[0], H[1] + f.body.head.h, H[2]], M)[0]; s.face.set(who, { eyes, mouth, head: h, r: Math.hypot(t[0] - h[0], t[1] - h[1]) });
  }
  return s;
}
export const seeFrame = (t: SceneTimeline, sf: ShotFrame, at: { index: number; frame: number; dur: number; from: number }, all = false): Promise<Sight> => (isThreeD(t.template) ? see3(t, sf, at, all) : see2(t, sf));

// ───────────── questions ─────────────
export const labelsOf = (s: Sight, who: string, part: Part) => s.labels.map((l, i) => ({ l, i })).filter((q) => q.i > 0 && q.l.who === who && q.l.part === part).map((q) => q.i);
/** how much of a label is seen, 0..1, how many cells it would fill, and what hides the rest, the most first */
export function shareSeen(s: Sight, ids: readonly number[]): { share: number; cells: number; by: { l: Label; share: number }[] } {
  const own = new Set(ids), cells = new Set(ids.flatMap((i) => s.masks.get(i) ?? [])), over = new Map<number, number>(); let n = 0;
  for (const p of cells) { const q = s.ids[p]; if (own.has(q)) n++; else over.set(q, (over.get(q) ?? 0) + 1); }
  return { share: cells.size ? n / cells.size : 1, cells: cells.size, by: [...over].sort((a, b) => b[1] - a[1]).map(([i, c]) => ({ l: s.labels[i], share: c / cells.size })) };
}
/** the middle of a label's cells, picture px */
export function middle(s: Sight, ids: readonly number[]): { x: number; y: number } | null { let x = 0, y = 0, n = 0; for (const i of ids) for (const p of s.masks.get(i) ?? []) { x += p % SW; y += Math.floor(p / SW); n++; } return n ? { x: (x / n + 0.5) * K, y: (y / n + 0.5) * K } : null; }
/** the sight as a picture, for whoever wants to look at what the check saw */
export const paintSight = (s: Sight): Promise<Buffer> => { const hue = (i: number) => [(i * 97) % 200 + 40, (i * 57) % 200 + 40, (i * 151) % 200 + 40]; const b = Buffer.alloc(SW * SH * 3); for (let p = 0; p < SW * SH; p++) { const c = s.ids[p] ? hue(s.ids[p]) : [235, 235, 235]; for (let k = 0; k < 3; k++) b[p * 3 + k] = c[k]; } return sharp(b, { raw: { width: SW, height: SH, channels: 3 } }).png().toBuffer(); };
/** how different a label looks from what is round it, 0..~440: the mean step in colour from its edge to the next cell outside */
export function standsOut(s: Sight, ids: readonly number[]): { step: number; against: Label | null } {
  const own = new Set(ids), out = new Map<number, [number, number]>(); let sum = 0, n = 0;
  for (const i of ids) for (const p of s.masks.get(i) ?? []) { if (!own.has(s.ids[p])) continue; for (const d of [-1, 1, -SW, SW]) { const q = p + d; if (q < 0 || q >= SW * SH || own.has(s.ids[q])) continue; if (!s.ids[q]) { sum += 120; n++; continue; } const e = Math.hypot(...[0, 1, 2].map((k) => s.rgb[p * 3 + k] - s.rgb[q * 3 + k])); sum += e; n++; const o = out.get(s.ids[q]) ?? [0, 0]; o[0] += e; o[1]++; out.set(s.ids[q], o); } }
  const w = [...out].sort((a, b) => b[1][1] - a[1][1])[0]; return { step: n ? sum / n : 999, against: w ? s.labels[w[0]] : null };
}
