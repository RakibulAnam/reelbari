import * as THREE from "three";
import type { Thing } from "../schema";
import { movedFrom, movesOf, turnedBy } from "../prop/moving";
import type { Look3 } from "./look3";
import { thingForm } from "./things3";
import { Bench as CastBench } from "./cast3";
import { D0, METRE } from "./space3";
import { grounded } from "./surface3";
import { at, into, type P3 } from "../recipe/math";
import type { MachineNow } from "../world/assembly";
import { bent, type Machine, type Shape } from "../world/kits/shapes";
import { flameOf, puffsOf } from "../world/kits/view";

/**
 * A thing with moving parts in the round: what stands still is one form, and everything that turns together is another,
 * turned about its own point (a blade round its pole, a lid on its hinge). Built once; a frame only turns them.
 */
export function movingForm(form: (key: string, make: () => THREE.Object3D) => THREE.Object3D, th: Thing, look: Look3): THREE.Group | null {
  const q = movedFrom(th); if (!q) return null;
  const { still, s } = q, moves = movesOf(still.parts), keys = moves.map((m) => (m ? JSON.stringify(m) : "")), out = new THREE.Group(), seed = th.id.length * 7, base = `mv|${th.id}|${still.parts.length}`;
  const a = form(`${base}|still`, () => thingForm(still, look, seed, (_p, i) => !keys[i])); a.position.set(0, 0, 0); a.rotation.set(0, 0, 0); a.scale.setScalar(1); out.add(a);
  for (const key of new Set(keys.filter(Boolean))) {
    const i = keys.indexOf(key), t = turnedBy(moves[i]!, still.parts[i], s); if (t.gone) continue;
    const o = form(`${base}|${key}`, () => thingForm(still, look, seed, (_p, j) => keys[j] === key)), px = (t.x - 50) / 100, py = (100 - t.y) / 100, turn = new THREE.Group();
    o.position.set(-px, -py, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1);
    // round a pole: the blade is laid flat first, a little raised at its front edge, then sent round
    if (t.round !== undefined) { const lie = new THREE.Group(); lie.add(o); lie.rotation.x = -1.15; turn.add(lie); turn.rotation.y = (-t.round * Math.PI) / 180; } else if (t.door !== undefined) { turn.add(o); turn.rotation.y = ((t.x > 50 ? 1 : -1) * t.door * Math.PI) / 180; } else { turn.add(o); turn.rotation.z = (-t.rot * Math.PI) / 180; }
    turn.position.set(px + t.dx / 100, py - t.dy / 100, 0); out.add(turn);
  }
  return out;
}

// ───────────── machines with parts, in the round ─────────────
type Forms = { look: Look3; form: (key: string, make: () => THREE.Object3D) => THREE.Object3D; add: (o: THREE.Object3D) => unknown };
const U = METRE, V = (p: P3) => new THREE.Vector3(p[0] * U, p[1] * U, p[2] * U), two = new WeakMap<THREE.Material, THREE.Material>();
/** a hull that is cut open is seen from inside, too */
const bothSides = (m: THREE.Material): THREE.Material => { let q = two.get(m); if (!q) { q = m.clone(); q.side = THREE.DoubleSide; q.onBeforeCompile = m.onBeforeCompile; q.customProgramCacheKey = m.customProgramCacheKey; two.set(m, q); } return q; };
/** a flat outline with a thickness */
function slab(pts: readonly P3[], thick: P3): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), pos: number[] = [], put = (...l: P3[]) => l.forEach((p) => pos.push(p[0] * U, p[1] * U, p[2] * U)), B = pts.map((p) => plus(p, thick)), mid = (l: readonly P3[]) => l.reduce((o, p) => plus(o, [p[0] / l.length, p[1] / l.length, p[2] / l.length]), [0, 0, 0] as P3), a0 = mid(pts), b0 = mid(B);
  const n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(); for (let i = 0; i < pts.length; i++) n.add(e1.set(...minus(pts[i], a0)).cross(e2.set(...minus(pts[(i + 1) % pts.length], a0)))); const flip = n.dot(e1.set(...thick)) > 0;
  for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length, [p, q, P, Q] = [pts[i], pts[j], B[i], B[j]]; if (flip) put(a0, q, p, b0, P, Q, p, q, Q, p, Q, P); else put(a0, p, q, b0, Q, P, q, p, P, q, P, Q); }
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
/** a turned body between two points; `open`: only the half of it that is turned away from +side */
function turnedBody(a: P3, b: P3, prof: readonly (readonly [number, number])[], open: 0 | 1 | -1): THREE.BufferGeometry {
  const L = Math.hypot(...minus(b, a)), pts = prof.map(([u, r]) => new THREE.Vector2(Math.max(0.0015, r) * U, u * L * U)); if (!open) { pts.unshift(new THREE.Vector2(0.0005, prof[0][0] * L * U)); pts.push(new THREE.Vector2(0.0005, prof[prof.length - 1][0] * L * U)); }
  const g = new THREE.LatheGeometry(pts, Math.max(...prof.map((p) => p[1])) > 0.3 ? 32 : 14, 0, Math.PI * (open ? 1.04 : 2)), dir = V(minus(b, a)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  if (open) { // the middle of the arc that is left looks away from the lens, a little up
    const away = new THREE.Vector3(0, 0.35, -open).normalize().applyQuaternion(q.clone().invert()), have = Math.PI * 0.52; g.rotateY(Math.atan2(away.x, away.z) - have); }
  g.applyQuaternion(q); g.translate(a[0] * U, a[1] * U, a[2] * U); return g;
}
function hullBody(s: Extract<Shape, { k: "hull" }>): { out: THREE.BufferGeometry; rows: number } {
  const lv = (r: (typeof s.ribs)[number]): P3[] => { const h = r.y1 - r.y0; return [[r.x, r.y1, -r.w], [r.x, r.y0 + h * 0.34, -r.w * 0.8], [r.x, r.y0, -r.w * 0.22], [r.x, r.y0, r.w * 0.22], [r.x, r.y0 + h * 0.34, r.w * 0.8], [r.x, r.y1, r.w]]; }, R = s.ribs.map(lv), pos: number[] = [], put = (...l: P3[]) => l.forEach((p) => pos.push(p[0] * U, p[1] * U, p[2] * U));
  for (let i = 1; i < R.length; i++) for (let j = 1; j < 6; j++) { const [a, b, c, d] = [R[i - 1][j - 1], R[i][j - 1], R[i][j], R[i - 1][j]]; put(a, b, c, a, c, d); } const t = R[0]; put(t[0], t[1], t[4], t[0], t[4], t[5], t[1], t[2], t[3], t[1], t[3], t[4]);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return { out: g, rows: R.length };
}
/** one part of a machine: a mould or two, and what is seen from both sides */
function partForm(look: Look3, m: Machine, id: string, cut: 0 | 1 | -1): THREE.Object3D {
  const part = m.parts.find((p) => p.id === id)!, shell = part.layer === "shell", b = new CastBench(look), open = shell && cut ? cut : 0, seed = id.length * 7 + part.solids.length;
  const wide = (g: THREE.BufferGeometry, col: string, glass = false) => { const o = grounded(look, g, col, bothSides(look.material(glass ? "glass" : "ground")), seed, 0.4); o.castShadow = !glass; b.put(o); };
  for (const i of part.solids) {
    const s = m.shapes[i], on = b.on(s.fin === "glow" ? "glow" : s.fin === "glass" ? "glass" : s.c === "#8d97a3" ? "metal" : "matte"), c = s.c;
    if (s.k === "box") { const [w, h, d] = s.size, g = look.shapes.box(w * U, h * U, d * U).clone(), p = g.getAttribute("position"); g.computeBoundingBox(); const y0 = g.boundingBox!.min.y, H = Math.max(1e-6, g.boundingBox!.max.y - y0); if (s.top || s.lean) { const [tx, tz] = s.top ?? [1, 1]; for (let j = 0; j < p.count; j++) { const u = (p.getY(j) - y0) / H; p.setX(j, p.getX(j) * (1 + (tx - 1) * u) + (s.lean ?? 0) * U * u); p.setZ(j, p.getZ(j) * (1 + (tz - 1) * u)); } g.computeVertexNormals(); } g.translate(s.at[0] * U, (s.at[1] - h / 2) * U - y0, s.at[2] * U); on.add(g, c, 0, 0, 0); }
    else if (s.k === "tube" || s.k === "lathe") { const prof = s.k === "tube" ? [[0, s.r], [1, s.r2 ?? s.r]] as [number, number][] : bent(s.r), big = Math.max(...prof.map((q) => q[1])) > 0.5, g = turnedBody(s.a, s.b, prof, open && big ? open : 0); if (open && big) wide(g, c, s.fin === "glass"); else on.add(g, c, 0, 0, 0); }
    else if (s.k === "ball") { const g = look.shapes.ball((s.size[0] / 2) * U, (s.size[1] / 2) * U, (s.size[2] / 2) * U); on.add(g, c, s.at[0] * U, s.at[1] * U, s.at[2] * U); }
    else if (s.k === "plate") on.add(slab(s.pts, s.thick), c, 0, 0, 0);
    else if (s.k === "hull") wide(hullBody(s).out, c);
    else if (s.k === "line") { const l = s.pts.filter((p, j) => !j || Math.hypot(...minus(p, s.pts[j - 1])) > 1e-3); if (l.length > 8) on.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l.map(V), false, "centripetal"), Math.min(48, l.length * 2), (s.w / 2) * U, 7, false), c, 0, 0, 0); else for (let j = 1; j < l.length; j++) { const [p, q] = [V(l[j - 1]), V(l[j])]; on.stick([p.x, p.y, p.z], [q.x, q.y, q.z], (s.w / 2) * U, c); if (j > 1) on.add(look.shapes.ball((s.w / 2) * U, (s.w / 2) * U, (s.w / 2) * U), c, p.x, p.y, p.z); } }
    else if (s.k === "mark") { const n = newell3(s.pts); if (open && s.on && Math.sign(n[2]) === open && Math.abs(n[2]) > 0.5) continue; on.add(slab(s.pts.map((p) => plus(p, [n[0] * (s.fin ? 0.012 : 0.004), n[1] * (s.fin ? 0.012 : 0.004), n[2] * (s.fin ? 0.012 : 0.004)])), [-n[0] * 0.03, -n[1] * 0.03, -n[2] * 0.03]), c, 0, 0, 0); }
  }
  return b.build({ size: 1, kind: "small", seed });
}
const plus = (a: P3, b: P3): P3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], minus = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const newell3 = (p: readonly P3[]): P3 => { let n: P3 = [0, 0, 0]; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; n = plus(n, [(a[1] - b[1]) * (a[2] + b[2]), (a[2] - b[2]) * (a[0] + b[0]), (a[0] - b[0]) * (a[1] + b[1])]); } const l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };
const PUFF: Record<string, string> = { wake: "#f3fafa", dust: "#cdb48c", steam: "#f4f4f2", smoke: "#d9d6d0" };
/** All machines of the shot: a group for every part, moved by the same numbers the flat styles draw and the riders sit by (world/assembly.ts). `eye`: the lens, room units */
export function machines3(e: Forms, ms: readonly MachineNow[], aboard: readonly { machine: string }[], eye?: readonly number[]): void {
  const M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), room = (p: P3) => new THREE.Vector3(p[0] * U, p[1] * U, p[2] * U - D0);
  for (const n of ms) {
    const near = into(n.f, eye ? [eye[0] / U, eye[1] / U, (eye[2] + D0) / U] : [n.f.p[0], n.f.p[1], n.f.p[2] + 9])[2] < 0 ? -1 : 1, cut = n.m.closed && aboard.some((a) => a.machine === n.m.id) ? near : 0;
    for (const p of n.m.parts) {
      if (p.layer === "inside" && n.m.closed && !cut) continue; const f = n.parts.get(p.id)!, w = new THREE.Group(), key = `mach|${n.m.id}|${n.m.what}|${n.m.size.join()}|${p.id}|${p.layer === "shell" ? cut : 0}`; w.add(e.form(key, () => partForm(e.look, n.m, p.id, p.layer === "shell" ? (cut as 0 | 1 | -1) : 0)));
      w.matrixAutoUpdate = false; w.matrix.copy(M.makeBasis(X.set(...f.x), Y.set(...f.y), Z.set(...f.z))).setPosition(room(f.p)); w.userData.machine = n.m.id; e.add(w);
      for (const i of p.solids) { const s = n.m.shapes[i]; if (s.k !== "rope") continue; const a = n.parts.get(s.from[0]), b = n.parts.get(s.to[0]); if (!a || !b) continue; const A = room(at(a, s.from[1])), B = room(at(b, s.to[1])), o = e.form(`rope|${n.m.id}|${i}`, () => { const g = new CastBench(e.look); g.on().stick([0, 0, 0], [0, 1, 0], (s.w / 2) * U, s.c); return g.build({ kind: "small", size: 1 }); }), r = new THREE.Group(); r.add(o); r.position.copy(A); r.scale.set(1, Math.max(0.01, A.distanceTo(B)), 1); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); e.add(r); }
    }
    for (const [j, g] of (n.m.gives ?? []).entries()) {
      if (g.kind !== "wake" && e.look.own?.has("puffs")) continue;
      if (g.kind === "fire") { const f = flameOf(n, g.at); if (!f || f.l < 0.05) continue; const o = e.form(`fire|${n.m.id}|${j}`, () => { const b = new CastBench(e.look); for (const [c, l, r] of [["#e8542a", 1, 1], ["#f7a531", 0.74, 0.74], ["#fff0b8", 0.46, 0.5]] as const) b.on().add(new THREE.ConeGeometry(r, l, 16, 3).translate(0, l / 2, 0), c, 0, 0, 0.25 * (1 - r), { glow: true }); return b.build({ kind: "small", size: 1, shadow: false }); }), w = new THREE.Group(); w.add(o); w.position.copy(room(f.p)); w.scale.set(f.r * U, f.l * U, f.r * U); w.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...f.d).normalize()); e.add(w); continue; }
      const col = PUFF[g.kind]; if (!col) continue;
      // a lump of the look's own stuff for each puff: it shrinks away instead of fading
      puffsOf(n, g).forEach((q, i) => { const o = e.form(`puff|${g.kind}|${i % 4}`, () => { const b = new CastBench(e.look); for (let k = 0; k < 3; k++) { const a = (i + k) * 2.4; b.on().add(e.look.shapes.ball(0.72, 0.66, 0.72), col, Math.cos(a) * 0.36, Math.sin(a * 1.7) * 0.2, Math.sin(a) * 0.36); } return b.build({ kind: "small", size: 1, seed: i, shadow: g.kind !== "wake" }); }), w = new THREE.Group(), r = q.r * U * (1 - Math.max(0, q.age - 0.4) / 0.62); if (r < 0.02) return; w.add(o); w.position.copy(room(q.at)); w.rotation.y = i * 1.3; w.scale.set(r, r * (g.kind === "wake" ? 0.16 : 0.92), r); e.add(w); });
    }
  }
}
