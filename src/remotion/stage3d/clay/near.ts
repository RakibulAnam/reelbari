import * as THREE from "three";
import type { ClayOwn } from "../../../lib/looks/direction/own/clay";
import type { ActorNow } from "../../stage/play";
import type { ShotFrame } from "../../stage/shotframe";
import { Bench } from "../cast3";
import type { Look3 } from "../look3";
import { at, axes, before, depthAt, eyeOf, type Eye } from "../space3";
import { matter } from "./matter";
import { lampAt, POOL } from "./table";

/**
 * WHAT THE DIRECTOR OF THE CLAY FILMS DOES FOR ONE PICTURE: where his lamp stands and how far it reaches, what the lens is focused on, the
 * soft thing at the edge of the picture, and the devices of `shot.own.clay` (direction/own/clay.ts): the table that turns under
 * its lamp, the small thing far behind that goes wrong all by itself, the last lamp. All of it from the frame alone.
 */
const ease = (u: number) => { const t = Math.max(0, Math.min(1, u)); return t * t * (3 - 2 * t); };
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
type P = [number, number, number];
/** a body in the picture: feet, height, where the head is */
const standing = (sf: ShotFrame, a: ActorNow): { p: P; h: number } => { const d = sf.lens?.depthOf(a) ?? depthAt(a.y); return { p: at(a.x, a.y, d), h: 3.6 * (a.scale || 1) }; };
const seen = (e: Eye, p: P, ax: ReturnType<typeof axes>) => { const [x, y, z] = before(e, new THREE.Vector3(...p), ax); return { x: e.cx + (x / z) * e.f, y: e.cy - (y / z) * e.f, z }; };

// ───────────── the soft thing at the edge ─────────────
const softs = new Map<string, THREE.Mesh>();
/** a thing far out of focus is a stain with soft edges: painted once, small */
function soft(kind: "leaves"): THREE.Mesh | null {
  if (typeof document === "undefined") return null; let m = softs.get(kind); if (m) return m;
  const n = 192, c = document.createElement("canvas"), g = c.getContext("2d")!; c.width = c.height = n; const px = (v: number) => v * n;
  // (the shape is laid down many times a little apart: the same as a blur, and every browser has it)
  const stamp = (draw: () => void, col: string, r: number) => { g.fillStyle = col; g.globalAlpha = 0.075; for (let i = 0; i < 40; i++) { const a = i * 2.4, q = r * Math.sqrt(i / 40); g.save(); g.translate(Math.cos(a) * q * n, Math.sin(a) * q * n); draw(); g.restore(); } g.globalAlpha = 1; };
  const blob = (x: number, y: number, rx: number, ry: number, rot = 0) => { g.beginPath(); g.ellipse(px(x), px(y), px(rx), px(ry), rot, 0, 7); g.fill(); };
  { const L: [number, number, number, number][] = [[0.1, 0.72, 0.42, -0.9], [0.28, 0.8, 0.4, -0.45], [0.42, 0.92, 0.36, -0.1], [0.05, 0.5, 0.3, -1.3]]; for (const [i, [x, y, l, r]] of L.entries()) { stamp(() => blob(x, y, l * 0.62, 0.085, r), i % 2 ? "#4e7a35" : "#365e2c", 0.05); stamp(() => blob(x - 0.02, y - 0.03, l * 0.4, 0.03, r), "#86a94e", 0.05); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, toneMapped: false })); m.renderOrder = 40; m.frustumCulled = false; softs.set(kind, m); return m;
}

// ───────────── the small thing far behind ─────────────
const kept = new Map<string, THREE.Object3D>();
const made = (k: string, f: () => THREE.Object3D) => { let o = kept.get(k); if (!o) kept.set(k, (o = f())); return o; };
function smallThing(look: Look3, what: NonNullable<ClayOwn["small"]>["what"], u: number, side: 1 | -1): THREE.Object3D {
  const B = (f: (b: Bench) => void) => () => { const b = new Bench(look); f(b); return b.build({ kind: "small", seed: 3, size: 0.6 }); }, g = new THREE.Group(), put = (k: string, f: (b: Bench) => void, x = 0, y = 0, r = 0) => { const o = made(`${look.id}|${k}`, B(f)); o.position.set(x, y, 0); o.rotation.set(0, 0, r); g.add(o); return o; };
  // it is about to happen, it happens (held on twos like everything), it is over and nobody has seen it
  const fall = u <= 0.25 ? 0 : Math.min(1, ((u - 0.25) / 0.4) ** 2), after = u > 0.65 ? Math.exp(-(u - 0.65) * 14) * Math.sin((u - 0.65) * 60) : 0;
  if (what === "chair-tips") put("stool", (b) => { const m = b.on(); m.box(1.1, 0.16, 1, "#c8742e", 0, 1.05, 0); for (const x of [-0.42, 0.42]) for (const z of [-0.36, 0.36]) m.stick([x, 0, z], [x * 0.9, 1.08, z * 0.9], 0.08, "#8a4a22"); }, side * -0.45, 0, side * (fall * 1.5 + (u > 0.1 && u <= 0.25 ? Math.sin(u * 60) * 0.05 : 0) + after * 0.12)).translateX(side * 0.45);
  else if (what === "cat-sits") { const sit = ease((u - 0.2) / 0.4); put("cat", (b) => { const m = b.on(); m.ball(0.42, "#d98a3c", 0, 0.42, 0, { sy: 1.15 }); m.ball(0.3, "#f3dfb8", 0, 0.4, 0.18, { sy: 1.1 }); m.stick([-0.35, 0.12, -0.2], [-0.75, 0.16, 0.1], 0.08, "#c47428"); }, 0, 0.16 - sit * 0.16); const h = put("cathead", (b) => { const m = b.on(); m.ball(0.34, "#d98a3c", 0, 0, 0); for (const x of [-0.2, 0.2]) { m.ball(0.12, "#c47428", x, 0.3, 0, { sy: 1.4 }); m.ball(0.075, "#fbf3dc", x * 0.65, 0.06, 0.28); m.ball(0.036, "#1c1418", x * 0.65, 0.06, 0.345); } m.ball(0.05, "#d06a64", 0, -0.06, 0.33); }, 0, 1.12 - sit * 0.1); h.rotation.y = side * (1.2 - 1.2 * ease((u - 0.55) / 0.2)); }
  else if (what === "bulb-drops") { const d = fall * 1.3 + after * 0.15; put("wire", (b) => b.on().stick([0, 0, 0], [0, 7, 0], 0.035, "#2c2226"), 0, 6.4 - d); put("bulb", (b) => { b.on().cyl(0.13, 0.15, 0.24, "#5a4a44", 0, 0.1, 0); b.on("glow").ball(0.26, "#ffe2a0", 0, -0.08, 0); }, 0, 6.3 - d); g.rotation.z = after * 0.04; }
  else if (what === "bird-lands") { const f = ease(u / 0.5), y = (1 - f) * 4.5; put("bird", (b) => { const m = b.on(); m.ball(0.3, "#4a4350", 0, 0.42, 0, { sz: 0.8 }); m.ball(0.19, "#3b3542", side * -0.24, 0.74, 0); m.cone(0.07, 0.24, "#e0a03a", side * -0.46, 0.7, 0, { rz: side * 1.57 }); m.ball(0.04, "#fff4dc", side * -0.3, 0.8, 0.14); for (const x of [-0.08, 0.08]) m.stick([x, 0, 0], [x, 0.2, 0], 0.025, "#d98a3c"); }, side * (1 - f) * 3, y + (u > 0.5 && u < 0.75 ? Math.abs(Math.sin((u - 0.5) * 25)) * 0.14 : 0)); for (const x of [-1, 1]) put(`wing${x}`, (b) => b.on().ball(0.32, "#5c5364", x * 0.3, 0, 0, { sy: 0.25, sz: 0.55 }), side * (1 - f) * 3, y + 0.52, u < 0.52 ? x * Math.sin(u * 70) * 0.8 : x * -1.2); }
  else if (what === "lid-rattles") { const r = u > 0.2 && u < 0.8 ? Math.sin(u * 95) * 0.12 : 0; put("potb", (b) => { const m = b.on(); m.ball(0.55, "#8d99a2", 0, 0.48, 0, { sy: 0.85 }); m.cyl(0.42, 0.44, 0.12, "#a5b0b8", 0, 0.82, 0); }); put("lid", (b) => { const m = b.on(); m.ball(0.44, "#c04a38", 0, 0.05, 0, { sy: 0.24 }); m.ball(0.09, "#f0d9a8", 0, 0.2, 0); }, r * 0.4, 0.95 + Math.abs(r) * 0.9, r); }
  else if (what === "sign-tilts") { put("post", (b) => b.on().stick([0, 0, 0], [0, 2.3, 0], 0.09, "#7a4c2c")); const s = put("board", (b) => { const m = b.on(); m.box(1.5, 0.75, 0.12, "#e2b04a", 0, -0.85, 0.1); m.ball(0.06, "#4a3a34", -0.6, -0.12, 0.18); for (const y of [-0.38, -0.58]) m.box(0.95, 0.09, 0.05, "#7a4324", 0, y, 0.17); }, -0.6, 2.35, -(fall * 0.75 + after * 0.2) * 1); s.translateX(0.6); }
  else if (what === "ball-rolls") { const f = ease(u), x = side * (2.6 - f * 4.4); put("ball", (b) => { const m = b.on(); m.ball(0.4, "#d2452f", 0, 0, 0); for (const a of [0.4, 2.5, 4.6]) m.ball(0.2, "#f3e2bb", Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0.16); }, x, 0.4, -x * 2.5); }
  else { const f = Math.min(1, u * 1.15), y = 5.5 * (1 - f); put("leaf", (b) => { const m = b.on(); m.ball(0.24, "#a8b03c", 0, 0.06, 0, { sy: 0.22, sz: 0.55 }); m.stick([0.2, 0.06, 0], [0.38, 0.12, 0], 0.025, "#7a6a2c"); }, Math.sin(f * 9) * 0.9 * (1 - f * 0.5), y, Math.cos(f * 9) * 0.6 * (1 - f)); }
  return g;
}

export function near(look: Look3, sf: ShotFrame, lain?: ReadonlyMap<string, readonly [number, number, number]>): THREE.Object3D[] {
  const { pl } = sf, eye = eyeOf(sf.cam), ax = axes(eye), t = pl.shotT, own = (pl.shot as { own?: { clay?: ClayOwn } }).own?.clay, hour = lampAt.hour, room = !!hour?.indoor, unlit = !!hour?.out && !hour.lamp, out: THREE.Object3D[] = [];
  const view = sf.lens?.solved?.view ?? sf.solved.view, inPic = pl.actors.map((a) => ({ a, ...standing(sf, a) })), list = inPic.filter(({ p }) => { const q = seen(eye, [p[0], p[1] + 1.8, p[2]], ax); return q.z > 0.6 && q.x > -80 && q.x < 1160; }), who = list.length ? list : inPic;
  { const w = (pl as { world?: { surfaces: { kind: string; mat: string }[]; forces: { f: { kind?: string } }[] } }).world; lampAt.brown = !!w && (w.surfaces.some((q) => q.kind === "waves" && q.mat === "mud") || w.forces.some((q) => /flood/.test(JSON.stringify(q.f.kind ?? ""))));  POOL.uSea.value = (pl.staging?.shots ?? []).some((q) => (q.set ?? 0) === (pl.shot.set ?? 0) && ((w2) => w2?.place?.horizon?.kind === "sea" || !!w2?.surfaces?.some((x) => x.id === "beyond" && x.kind === "waves" && x.mat === "water"))((q as { world?: { place?: { horizon?: { kind?: string } }; surfaces?: { id: string; kind: string; mat: string }[] } }).world)) ? 1 : 0; }
  // ── the lamp: over the middle of those who are in the picture, wide enough for all of them ──
  const xs = who.map((q) => q.p[0]), zs = who.map((q) => q.p[2]), mx = who.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : 0, mz = who.length ? (Math.min(...zs) + Math.max(...zs)) / 2 : -30, wide = Math.max(0, ...who.map((q) => Math.hypot(q.p[0] - mx, q.p[2] - mz)));
  const d = hour?.dark ?? 0; let k = room ? (unlit ? 0.35 : 0.92) : 0.3 + d * 0.3, low = room ? 0.4 - d * 0.12 : 0.55 - d * 0.1, reach = wide + 2.8;
  const lamp = own?.table?.find((q) => q.lamp); if (lamp) { const u = ease((t - lamp.t) / lamp.d); k += (1 - k) * u; low += ((room ? 0.12 : 0.24) - low) * u; reach -= 0.8 * u; }
  POOL.uPool.value.set(mx, mz, reach, (room ? 8 : 16) - (lamp ? 3 * ease((t - lamp.t) / lamp.d) : 0)); POOL.uPoolK.value.set(k, low, 0.02 + d * 0.12 + (unlit ? 0.1 : 0), sf.p2.sec ?? 0);
  if (room && d < 0.45 && !unlit) POOL.uPane.value.set(0.42, 0, -26.2, 6.4);
  // ── the table turns under a lamp that stands still: the shadows go round it ──
  const from = (pl.shot.cam ?? []).reduce((m, q) => (q.cut && q.t <= t + 1e-6 && q.t > m ? q.t : m), 0), turned = (own?.table ?? []).reduce((m, q) => (q.deg && t >= q.t && q.t >= from - 1e-6 ? m + q.deg * ease((t - q.t) / q.d) : m), 0); /* (it stays where it was turned to until the next cut) */
  if (turned && lampAt.key) { const key = lampAt.key, c = key.target.position, a = (turned * Math.PI) / 180, x = key.position.x - c.x, z = key.position.z - c.z; key.position.set(c.x + x * Math.cos(a) + z * Math.sin(a), key.position.y, c.z - x * Math.sin(a) + z * Math.cos(a)); }
  if (lampAt.front) lampAt.front.visible = look.round.small > 5;
  // ── smoke, fire, rain, wind ──
  { const far = Math.max(8, ...who.map((q) => seen(eye, [q.p[0], q.p[1] + 1.8, q.p[2]], ax).z)); out.push(...matter(look, sf, { eye, ax, mid: [mx, who.length ? Math.min(...who.map((q) => q.p[1])) : 0, mz], far, outdoor: !room })); }
  // ── the lens: sharp from the nearest to the farthest of those the picture is about ──
  const names = view?.frame ?? [], about = who.filter((q) => names.includes(q.a.who)), /* (a picture of a thing is sharp where the thing is, not where the people are) */ ofThings = about.length ? [] : names.flatMap((id) => { const p = lain?.get(id), by = p ? undefined : inPic.find((q) => (q.a as { held?: string }).held === id); return p ? [seen(eye, [p[0], p[1], p[2]], ax).z] : by ? [seen(eye, [by.p[0], by.p[1] + 1.8, by.p[2]], ax).z] : []; }).filter((z) => z > 0.5),
    sharp = ofThings.length ? ofThings : (about.length ? about : who).map((q) => seen(eye, [q.p[0], q.p[1] + 1.8, q.p[2]], ax).z).filter((z) => z > 0.5);
  if (sharp.length) { const a = Math.min(...sharp), b = Math.max(...sharp); lampAt.focus = { a: Math.max(0.3, a * 0.62), b: b + 1.6 + a * 0.06, blur: Math.max(7, Math.min(17, 190 / a)), corner: 0.07 }; } else lampAt.focus = { a: 0, b: 999, blur: 0, corner: 0.07 };
  // ── something soft before the lens, at a free corner: never before a face, a hand or a foot ──
  const setup = view?.setup ?? "", h = hash(`${sf.pl.shot === undefined ? "" : setup}|${view?.yaw ?? 0}|${room}`), want = !!view?.near || /^(?:table-turns|eye-to-eye|two-|wide-|deadpan|little-world|over-|full-three)/.test(setup) && h % 3 < 1;
  if (want && !/insert|top|worm/.test(setup)) {
    const box = inPic.map((q) => { const f = seen(eye, q.p, ax), c = seen(eye, [q.p[0], q.p[1] + q.h * 1.1, q.p[2]], ax), w = Math.abs(f.y - c.y) * 0.34; return f.z > 0.4 && c.z > 0.4 ? { l: Math.min(f.x, c.x) - w, r: Math.max(f.x, c.x) + w, t: Math.min(c.y, f.y), b: Math.max(f.y, c.y) + 20 } : null; });
    const kind = "leaves" as const, size = room ? 460 : 520, first = view?.near?.edge === "r" ? 1 : view?.near?.edge === "l" ? 0 : (h >> 4) % 2;
    for (const s of [first, 1 - first]) {
      const l = s ? 1080 - size * 0.72 : 0, r = s ? 1080 : size * 0.72, top = 1920 - size * 0.78; if (box.some((b) => b && b.r > l && b.l < r && b.b > top)) continue; const m = soft(kind); if (!m) break;
      m.userData.at = { cx: s ? 1080 - size / 2 + 40 : size / 2 - 40, cy: 1920 - size / 2 + 60, size, flip: !!s }; const g = room ? 0.62 - d * 0.25 : 0.8 - d * 0.55; (m.material as THREE.MeshBasicMaterial).color.setRGB(g, g * (1 - d * 0.1), g * (1 + d * 0.15)); (m.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide; out.push(m); break;
    }
  }
  // ── the small thing: there from the cut on, on the floor behind the people ──
  const sm = own?.small; if (sm && t >= sm.t - 0.12 && view && Math.abs(view.pitch) < 32 && sharp.length) {
    const side = sm.side === "left" ? -1 : 1, first = (about.length ? about : who)[0], up = first.p[1] > 0.6 ? first.p[1] : 0, z0 = Math.max(...sharp); let best: P | null = null;
    // (on a roof only a leaf goes by: nobody knows what floor there is behind)
    const air = sm.what === "leaf-falls" || sm.what === "bulb-drops"; if (!up || air) for (const X of side > 0 ? [880, 200, 960, 120, 760, 320] : [200, 880, 120, 960, 320, 760]) { if (best) break; for (const back of [3.5, 5, 7]) {
      // the floor where the lens looks through that point of the picture, on a net of whole steps: a lens that creeps does not take it along
      const z = z0 + back, q = new THREE.Vector3(...eye.eye).addScaledVector(ax[0], ((X - eye.cx) / eye.f) * z).addScaledVector(ax[2], -z), p: P = [Math.round(q.x), up, Math.round(q.z)];
      if (room && (Math.abs(p[0]) > 9.6 || p[2] < -36.8 || p[2] > -23)) continue; const f = seen(eye, p, ax), c = seen(eye, [p[0], up + 1.8, p[2]], ax), px = eye.f / f.z; if (f.z < 2 || f.x < 70 || f.x > 1010 || (air ? c.y < 300 || c.y > 1700 : f.y > 1840 || f.y < 700)) continue;
      if (inPic.some((o) => { const g = seen(eye, [o.p[0], o.p[1] + 1.2, o.p[2]], ax); return g.z > 0.5 && g.z < f.z + 1.5 && Math.abs(g.x - f.x) < (eye.f / g.z) * 1.35 + px * (air ? 1.2 : 0.5); })) continue;
      if (room && !air && pl.layout.placed.some((o) => o.def.row === "floor" && Math.abs(at(o.x + o.w / 2, 1462, 30)[0] - p[0]) < o.w / 200 + 0.7 && p[2] < -28.5 && p[2] > -34)) continue; best = p; break;
    } }
    if (best) { const o = smallThing(look, sm.what, (t - sm.t) / Math.max(0.04, sm.d), side); o.position.set(...best); o.rotation.y = (view.yaw * Math.PI) / 180; o.scale.setScalar(/cat|ball/.test(sm.what) ? 0.85 : 1.2); out.push(o); }
  }
  return out;
}
