import * as THREE from "three";
import type { Body, Frame, P3, Part, Ring } from "../recipe";
import type { Look3 } from "./look3";

/**
 * THE LAP. A skirt, a sari, a lungi or a long shirt hangs from bones while its wearer stands; folded over two bent legs
 * the same tube would crease into itself and let the hands through. So whoever sits gets their skirt modelled anew for the
 * pose, the way a modeller lays a sheet of clay over the knees. It is one closed form: it leaves the trunk under the waist,
 * lies smooth over both thighs, rounds over the knees and falls to its hem, close to the legs and never lower than the
 * ground. A long shirt over trousers or a lungi lies on the lap only: the knees and the shins of what is under it are seen.
 * Somebody in a long shirt over a lungi gets both, the shirt lying on the lungi.
 */
type Way = "seat" | "ground" | "kneel";
type V = [number, number, number];
const mixv = (a: P3, b: P3, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), soft = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); };
/** how the patterns of a cloth are numbered and how big they are (body3.ts) */
export const PAT: Record<string, number> = { stripes: 1, checks: 2, dots: 3, patches: 4, flowers: 5, border: 6, scales: 7 };
export const CELL: Record<string, number> = { stripes: 0.052, checks: 0.06, dots: 0.055, patches: 0.02, flowers: 0.075, border: 1, scales: 0.034 };

type Skirt = { part: Part; /** how far down the legs it goes, 0 hip .. 1 foot */ long: number; pad: number; /** worn over trousers or a lungi: it lies on the lap and goes no further */ top?: boolean; /** how far down the legs the cloth under it goes */ on?: number; /** something is worn over it */ under?: boolean };
/** the skirts of a body a lap is made from, the longest first; one that is hidden under a longer one of its own length is left out */
function skirtsOf(body: Body, parts: Part[]): Skirt[] {
  if (body.form !== "upright" || !body.skirt.len || !body.limbs.some((l) => l.id === "leg1" && l.seg.length === 2)) return [];
  const all: Skirt[] = [];
  for (const p of parts) {
    if (p.what !== "garment" || p.shape.kind !== "loft" || /^(arm|leg|head)/.test(p.group)) continue; const rs = p.shape.rings as Ring[]; if (rs.some((r) => r.arc)) continue;
    const e = rs.reduce((m, r) => { const k = /^k(\d)/.exec(r.bone); return k ? Math.max(m, (Number(k[1]) + r.y / (body.skirt.len / 4)) / 4) : m; }, 0);
    if (e > 0.2) all.push({ part: p, long: Math.min(1, e), pad: 0.01 * body.H, top: parts.some((q) => q.what === "leg-cloth") });
  }
  all.sort((p, q) => q.long - p.long); const out = all.slice(0, 1); for (const q of all.slice(1)) if (out.length < 2 && q.long < out[0].long - 0.12) out.push({ ...q, pad: 0.028 * body.H, top: true, on: out[0].long }); if (out.length > 1) out[0].under = true; return out;
}
/** the trunk as it is dressed, at a height above the hip: half widths and how far forward its middle lies */
function trunkOf(body: Body, parts: Part[]): (y: number) => { rx: number; rz: number; cz: number } {
  const S = body.spine.seg, lofts = parts.filter((p) => p.what === "garment" && p.shape.kind === "loft" && /^(torso|skirt)$/.test(p.group) && !(p.shape.rings as Ring[]).some((r) => r.arc)).map((p) => (p.shape as { rings: Ring[] }).rings.filter((r) => /^s\d/.test(r.bone)).map((r) => ({ y: Number(r.bone.slice(1)) * S + r.y, rx: r.rx, rz: r.rz, cz: r.cz ?? 0 })).sort((p, q) => p.y - q.y)).filter((l) => l.length > 1);
  return (y) => { let m = { rx: 0, rz: 0, cz: 0 }; for (const l of lofts) { if (y < l[0].y - 0.03 || y > l[l.length - 1].y) continue; let i = 0; while (i < l.length - 2 && l[i + 1].y < y) i++; const a = l[i], b = l[i + 1], t = clamp((y - a.y) / (b.y - a.y || 1)), q = { rx: a.rx + (b.rx - a.rx) * t, rz: a.rz + (b.rz - a.rz) * t, cz: a.cz + (b.cz - a.cz) * t }; if (q.rx > m.rx) m = q; } return m.rx ? m : { rx: body.skirt.r0, rz: body.skirt.z0, cz: 0 }; };
}
const legs = (f: Frame): { hip: P3; knee: P3; foot: P3; toe: P3; r: number; end: number }[] => f.body.limbs.filter((l) => l.use === "leg" && l.seg.length === 2 && f.bones[`${l.id}.1`]).map((l) => { const k = f.bones[`${l.id}.1`], e = f.bones[`${l.id}.e`]; return { hip: f.bones[`${l.id}.0`].p, knee: k.p, foot: e ? e.p : mixv(k.p, [k.p[0] + k.y[0], k.p[1] + k.y[1], k.p[2] + k.y[2]], l.seg[1]), toe: e ? [e.p[0] + e.z[0] * l.end * 0.6, e.p[1] + e.z[1] * l.end * 0.6, e.p[2] + e.z[2] * l.end * 0.6] as V : k.p, r: l.r0, end: l.end }; });
/** sitting: both thighs lie nearer to level than to upright */
export function sits(f: Frame): Way | null {
  // (lying down is no seat: the cloth lies along the legs)
  if (f.body.form === "upright" && (f.bones.s0?.y[1] ?? 1) < 0.35) return null;
  const L = legs(f); if (L.length < 2) return null;
  // on one knee: one thigh level, the other upright, the hip only a thigh above the ground
  const down = L.map((q) => { const d = Math.hypot(q.knee[0] - q.hip[0], q.knee[1] - q.hip[1], q.knee[2] - q.hip[2]) || 1; return { v: (q.hip[1] - q.knee[1]) / d, h: (q.hip[1] - q.foot[1]) / d }; });
  if (Math.min(...down.map((q) => q.v)) < 0.55 && Math.max(...down.map((q) => q.v)) > 0.62 && Math.max(...down.map((q) => q.h)) < 1.5) return "kneel";
  let low = 0; for (const q of L) { const d = Math.hypot(q.knee[0] - q.hip[0], q.knee[1] - q.hip[1], q.knee[2] - q.hip[2]) || 1; if ((q.hip[1] - q.knee[1]) / d > 0.62 || (q.knee[1] - q.hip[1]) / d > 0.62) return null; low += (q.hip[1] - q.foot[1]) / d / L.length; }
  return low < 0.42 ? "ground" : "seat";
}

type Sheet = { rows: V[][]; /** the row the hem is, and the first row past it that is cloth turned under */ hem: number };
const sub = (a: P3, b: P3): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: P3): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: P3, b: P3): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** `d` without the part of it along `n` */
const flatTo = (d: P3, n: P3): V => { const k = dot(d, n); return unit([d[0] - n[0] * k, d[1] - n[1] * k, d[2] - n[2] * k]); };
/** round a ring; `n` how square it is */
const ringAt = (c: P3, x: P3, z: P3, rx: number, rz: number, na: number, n = 2): V[] => Array.from({ length: na + 1 }, (_, i) => { const a = (i / na) * Math.PI * 2, s = Math.sin(a), q = Math.cos(a), k = n === 2 ? 1 : (Math.abs(s) ** n + Math.abs(q) ** n) ** (-1 / n), u = s * rx * k, w = q * rz * k; return [c[0] + x[0] * u + z[0] * w, c[1] + x[1] * u + z[1] * w, c[2] + x[2] * u + z[2] * w]; });
/** the hem turned in and closed, so no side of it shows a hole */
const closed = (rows: V[][]): Sheet => { const last = rows[rows.length - 1], k = last.length - 1, c = [0, 1, 2].map((i) => last.slice(0, k).reduce((m, p) => m + p[i], 0) / k) as V, up = rows[rows.length - 2], u = [0, 1, 2].map((i) => up.slice(0, k).reduce((m, p) => m + p[i], 0) / k - c[i]) as V, hem = rows.length - 1; return { rows: [...rows, last.map((p) => { const q = mixv(p, c, 0.14); return [q[0] + u[0] * 0.06, q[1] + u[1] * 0.06, q[2] + u[2] * 0.06] as V; }), last.map((p) => { const q = mixv(p, c, 0.96); return [q[0] + u[0] * 0.16, q[1] + u[1] * 0.16, q[2] + u[2] * 0.16] as V; })], hem }; };
/**
 * CLOTH ON TWO LEGS. Whoever sits, on a chair, on the ground or on one knee, has a thigh, a knee and a shin on each side, and that is
 * what one has to see of them through a lungi or a sari. So the cloth is pulled over each leg like a sleeve, wider than the leg and
 * not going in again under the knee; between the two it lies lower, stretched from one to the other, and round the hips it is the
 * seat. The feet come out under the hem. A long shirt lies over the thighs in the same way and ends on them.
 */
function onLegs(f: Frame, s: Skirt, trunk: ReturnType<typeof trunkOf>, way: Way): Sheet[] {
  const L = legs(f), b = f.body, r = Math.max(...L.map((q) => q.r)), up = f.bones.s0, ground = way === "ground", long = s.top ? clamp(s.long, 0.24, s.on ? 0.44 : 0.62) : Math.min(0.9, s.long), low = ground ? Math.min(...L.map((q) => Math.min(q.hip[1] - r * 1.32, q.foot[1] - r * 0.4))) : Math.min(...L.map((q) => Math.min(q.foot[1], q.toe[1]))) - r * 0.2, keep = (p: V): V => (p[1] < low ? [p[0], low, p[2]] : p), stout = 1.1 + (s.top ? 0.06 : 0);
  // a leg from the hip (0) over a rounded knee (0.5) to the foot (1)
  const at = (q: (typeof L)[number], u: number): V => { const e = 0.09, k = (u - 0.5 + e) / (2 * e); if (u <= 0.5 - e) return mixv(q.hip, q.knee, u * 2); if (u >= 0.5 + e) return mixv(q.knee, q.foot, (u - 0.5) * 2); const p0 = mixv(q.hip, q.knee, 1 - 2 * e), p1 = mixv(q.knee, q.foot, 2 * e); return mixv(mixv(p0, q.knee, k), mixv(q.knee, p1, k), k); };
  const wide = (u: number) => { const l = b.limbs.find((q) => q.use === "leg")!, w = b.limbR(l, Math.min(u, 0.52)); return Math.max(w.rx, w.rz, r * 0.8) * stout * (ground ? 1 - 0.36 * soft((u - 0.5) / 0.35) : 1) + s.pad + (u > 0.5 && !ground ? r * 0.3 * (u - 0.5) : 0); };
  const out: Sheet[] = [], N = Math.max(5, Math.round(long * 14)), us = Array.from({ length: N + 1 }, (_, i) => (i / N) * long);
  for (const q of L) {
    let x: V = up.x as V; const rows = us.map((u) => { const d = unit(sub(at(q, Math.min(1, u + 0.03)), at(q, Math.max(0, u - 0.03)))); x = flatTo(x, d); const w = wide(u) * (u === 0 ? 0.8 : 1); return ringAt(at(q, u), x, cross(d, x), w, w, 18).map(keep); }); out.push(closed(rows));
  }
  // between them: as deep as the legs are thick at the hip, flatter towards the hem. On the ground, where the shins cross, it ends at the knees
  const [A, C] = L, end = ground ? Math.min(long, 0.46) : long, M = Math.max(4, Math.round(end * 12)), vs = Array.from({ length: M + 1 }, (_, i) => (i / M) * end); let side = unit(sub(C.hip, A.hip));
  const web = vs.map((u) => { const p = at(A, u), q = at(C, u), c = mixv(p, q, 0.5), d = unit(sub(mixv(at(A, u + 0.03), at(C, u + 0.03), 0.5), mixv(at(A, Math.max(0, u - 0.03)), at(C, Math.max(0, u - 0.03)), 0.5))), across = sub(q, p); side = Math.hypot(...across) > r * 0.5 ? flatTo(dot(across, side) < 0 ? [-across[0], -across[1], -across[2]] : across, d) : flatTo(side, d); const z = cross(d, side), w = wide(u); return ringAt([c[0], c[1] - (u > 0 && u < 0.5 ? r * 0.12 : 0), c[2]], side, z, Math.hypot(...across) / 2 + w * 0.5, w * (0.78 - 0.3 * soft(u / 0.5)), 24, 2.6).map(keep); });
  // (the rings are turned so that they run round the same way as the sleeves do)
  out.push(closed(web));
  // the seat: tied at the waist, round the hips as they are dressed, closed under them
  const tie = s.under ? 0.88 : 1, wy = Math.max(0.1 * b.H, r * 1.6), seat = (y: number, k: number): V[] => { const q = trunk(Math.max(y, -0.01 * b.H)); return ringAt([up.p[0] + up.y[0] * y + up.z[0] * q.cz, up.p[1] + up.y[1] * y + up.z[1] * q.cz, up.p[2] + up.y[2] * y + up.z[2] * q.cz], up.x, up.z, q.rx * k, q.rz * k, 30, 2.3).map(keep); };
  out.push(closed([seat(wy, 0.97 * tie), seat(wy * 0.7, 1.05 * tie), seat(wy * 0.35, 1.07 * tie), seat(0, 1.06 * tie), seat(-r * 0.6, 1.0 * tie), seat(-r * 1.05, 0.84 * tie)]));
  return out;
}
export type Lap3 = { mesh: THREE.Mesh; /** how far down the legs the longest of its skirts goes */ long: number; set: (f: Frame, way: Way | null) => void };
/** `parts`: the body as its look has cut it, so the lap fits the trunk that is drawn */
export function lap3(body: Body, look: Look3, see: number, parts: Part[] = body.parts): Lap3 | null {
  const list = skirtsOf(body, parts); if (!list.length) return null; const trunk = trunkOf(body, parts);
  // the same surface as the body, so checks, flowers and borders go on where the standing cloth had them
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), look.material("matte", { skinned: true, ...(see < 1 ? { see } : {}) })); mesh.frustumCulled = false; mesh.castShadow = see >= 1; mesh.receiveShadow = true; mesh.visible = false;
  const dye = list.map((s) => [new THREE.Color(look.tint(s.part.color, "cloth")), new THREE.Color(look.tint(s.part.color2 ?? s.part.color, "cloth"))] as const);
  const set = (f: Frame, way: Way | null) => {
    mesh.visible = !!way; if (!way) return;
    const P: number[] = [], N: number[] = [], C: number[] = [], D: number[] = [], T: number[] = [], I: number[] = [], n3 = new THREE.Vector3();
    list.forEach((s, li) => { for (const sheet of onLegs(f, s, trunk, way)) {
      const NA = sheet.rows[0].length - 1, cols = NA + 1, at0 = P.length / 3, M = sheet.rows.length, kind = PAT[s.part.pattern ?? "none"] ?? 0, cell = CELL[s.part.pattern ?? ""] ?? 0.05, [c1, c2] = dye[li], p: number[] = [], idx: number[] = [];
      const wide = sheet.rows[sheet.hem].reduce((m, q, i, l) => (i ? m + Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1], q[2] - l[i - 1][2]) : 0), 0), about = Math.max(3, Math.round(wide / cell)); let run = 0, total = 0; const lens = sheet.rows.map((q, n) => { if (n && n <= sheet.hem) { const l = sheet.rows[n - 1], d = [0, 0.25, 0.5, 0.75].map((k) => Math.floor(k * NA)).reduce((m, i) => m + Math.hypot(q[i][0] - l[i][0], q[i][1] - l[i][1], q[i][2] - l[i][2]) / 4, 0); run += d; } total = run || 1; return run; });
      sheet.rows.forEach((row, n) => row.forEach((q, i) => { p.push(...q); const e = n > sheet.hem ? 0.55 : 1; C.push(c1.r * e, c1.g * e, c1.b * e); D.push(c2.r * e, c2.g * e, c2.b * e); T.push((i / NA) * about, kind === 6 ? lens[n] / total : lens[n] / cell, n > sheet.hem ? 0 : kind); }));
      for (let n = 0; n < M - 1; n++) for (let i = 0; i < NA; i++) { const a = n * cols + i, c = a + cols; idx.push(a, c, a + 1, a + 1, c, c + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); const nn = g.getAttribute("normal");
      for (let n = 0; n < M; n++) { const a = n * cols, z = a + NA; n3.set(nn.getX(a) + nn.getX(z), nn.getY(a) + nn.getY(z), nn.getZ(a) + nn.getZ(z)).normalize(); nn.setXYZ(a, n3.x, n3.y, n3.z); nn.setXYZ(z, n3.x, n3.y, n3.z); }
      P.push(...p); N.push(...(nn.array as Float32Array)); for (const i of idx) I.push(i + at0);
    } });
    const g = new THREE.BufferGeometry(), put = (k: string, v: number[]) => g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); put("position", P); put("normal", N); put("color", C); put("aCol2", D); put("aPat", T); g.setIndex(I); mesh.geometry.dispose(); mesh.geometry = look.finish(g, { size: 0.19, kind: "body", seed: 5 });
  };
  return { mesh, long: list[0].long, set };
}
