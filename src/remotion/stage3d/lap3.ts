import * as THREE from "three";
import type { Body, Frame, P3, Part, Ring } from "../recipe";
import type { Look3 } from "./look3";

/**
 * THE LAP. A skirt, a sari, a lungi or a long shirt hangs from bones while its wearer stands; folded over two bent legs
 * the same tube would crease into itself and let the hands through. So whoever sits gets their skirt modelled anew for the
 * pose, the way a modeller lays a sheet of clay over the knees. It is one closed form: it leaves the trunk under the waist,
 * lies smooth over both thighs, rounds over the knees and falls to its hem; on the ground its hem spreads on the floor.
 * Somebody in a long shirt over a lungi gets both, the shirt lying on the lungi.
 */
type Way = "seat" | "ground" | "kneel";
type V = [number, number, number];
const mixv = (a: P3, b: P3, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), soft = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); };
const NA = 44;
/** how the patterns of a cloth are numbered and how big they are (body3.ts) */
export const PAT: Record<string, number> = { stripes: 1, checks: 2, dots: 3, patches: 4, flowers: 5, border: 6, scales: 7 };
export const CELL: Record<string, number> = { stripes: 0.052, checks: 0.06, dots: 0.055, patches: 0.02, flowers: 0.075, border: 1, scales: 0.034 };

type Skirt = { part: Part; /** how far down the legs it goes, 0 hip .. 1 foot */ long: number; pad: number };
/** the skirts of a body a lap is made from, the longest first; one that is hidden under a longer one of its own length is left out */
function skirtsOf(body: Body, parts: Part[]): Skirt[] {
  if (body.form !== "upright" || !body.skirt.len || !body.limbs.some((l) => l.id === "leg1" && l.seg.length === 2)) return [];
  const all: Skirt[] = [];
  for (const p of parts) {
    if (p.what !== "garment" || p.shape.kind !== "loft" || /^(arm|leg|head)/.test(p.group)) continue; const rs = p.shape.rings as Ring[]; if (rs.some((r) => r.arc)) continue;
    const e = rs.reduce((m, r) => { const k = /^k(\d)/.exec(r.bone); return k ? Math.max(m, (Number(k[1]) + r.y / (body.skirt.len / 4)) / 4) : m; }, 0);
    if (e > 0.2) all.push({ part: p, long: Math.min(1, e), pad: 0.01 * body.H });
  }
  all.sort((p, q) => q.long - p.long); const out = all.slice(0, 1); for (const q of all.slice(1)) if (out.length < 2 && q.long < out[0].long - 0.12) out.push({ ...q, pad: 0.028 * body.H }); return out;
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
/**
 * Over two thighs. Seen from above the lap is the soft hull round hips, thighs and knees; its top follows the thighs, its
 * edge is rounded, and where the knees end the cloth falls along the shins. `floor`: it lies out on the ground instead.
 */
function over(f: Frame, s: Skirt, trunk: ReturnType<typeof trunkOf>, ground: boolean): Sheet {
  const L = legs(f), b = f.body, up = f.bones.s0, r = Math.max(...L.map((q) => q.r)), th = clamp(s.long * 2), W = trunk(0.03 * b.H), mean = (k: "hip" | "knee" | "foot"): V => [0, 1, 2].map((i) => L.reduce((m, q) => m + q[k][i], 0) / L.length) as V, hip = mean("hip"), knee = mean("knee"), foot = mean("foot");
  const flat = Math.hypot(knee[0] - hip[0], knee[2] - hip[2]), F: [number, number] = flat > 0.02 ? [(knee[0] - hip[0]) / flat, (knee[2] - hip[2]) / flat] : [0, 1], along = (x: number, z: number) => ((x - hip[0]) * F[0] + (z - hip[2]) * F[1]) / Math.max(0.02, flat);
  // what the cloth lies on: the seat of the trunk and both thighs; on the ground the shins under it too
  const pts: { p: V; r: number }[] = L.flatMap((q) => [0, 0.5, 1].map((t) => ({ p: mixv(q.hip, q.knee, t * (ground ? 1 : th)), r: q.r })));
  if (ground) for (const q of L) { const far = s.long > 0.42 ? 1 : clamp(s.long * 2 - 0.6); for (const t of [0.25, 0.5, 0.75, 0.95]) pts.push({ p: mixv(q.knee, q.foot, t * far), r: q.r }); /* (a long one hides the crossed feet too: a foot that comes up through the cloth is a hole in it) */ if (far > 0.8) pts.push({ p: q.foot, r: Math.max(q.r, q.end) }, { p: q.toe, r: Math.max(q.r, q.end * 1.35) }); }
  const back = Math.max(r * 0.5, W.rx * 0.72 - r), deep = Math.max(r * 0.5, W.rz * 0.72 - r); for (const [x, z] of [[1, -1], [-1, -1], [1, 0.4], [-1, 0.4]]) pts.push({ p: [up.p[0] + x * back, up.p[1], up.p[2] + z * deep], r });
  const rim = (a: number, more: number): [number, number, number, number] => { const x = Math.sin(a), z = Math.cos(a), S = r * 0.55; let top = -Infinity; for (const q of pts) top = Math.max(top, q.p[0] * x + q.p[2] * z + q.r - r); let w = 0, cx = 0, cz = 0; for (const q of pts) { const e = Math.exp((q.p[0] * x + q.p[2] * z + q.r - r - top) / S); w += e; cx += (q.p[0] + x * (q.r - r)) * e; cz += (q.p[2] + z * (q.r - r)) * e; } const m = r * 1.3 + s.pad * 1.6 + more; return [cx / w + x * m, cz / w + z * m, x, z]; };
  // how high the lap lies: on the thighs, level with the belly at the back, a little lower between the knees
  const lie = (x: number, z: number): number => { if (!ground) return -Infinity; let y = -Infinity; for (const q of pts) { const R = q.r * 1.5 + s.pad, d = Math.hypot(x - q.p[0], z - q.p[2]); if (d < R) y = Math.max(y, q.p[1] + Math.sqrt(R * R - d * d) * 0.96); } return y; };
  const topY = (x: number, z: number) => Math.max(lie(x, z), bed(x, z)), bed = (x: number, z: number) => { const t = clamp(along(x, z), -0.2, 1.05), side = Math.abs((x - hip[0]) * F[1] - (z - hip[2]) * F[0]); return hip[1] + (knee[1] - hip[1]) * clamp(t) + r * 1.26 + s.pad - r * 0.3 * soft((t - 0.45) / 0.5) * Math.exp(-((side / (r * 0.75)) ** 2)); };
  const low = ground ? Math.min(...L.map((q) => Math.min(q.foot[1] - r * 0.6, q.hip[1] - r))) - 0.004 * b.H : hip[1] - r * 1.18 - s.pad, down = ground ? 0 : clamp((s.long - 0.5) / 0.5) * 0.86;
  const A = Array.from({ length: NA + 1 }, (_, i) => (i / NA) * Math.PI * 2), rows: V[][] = [], ring = (y: number, k: number): V[] => { const q = trunk(y); return A.map((a) => { const x = Math.sin(a) * q.rx * k, z = Math.cos(a) * q.rz * k + q.cz; return [up.p[0] + up.x[0] * x + up.z[0] * z + up.y[0] * y, up.p[1] + up.x[1] * x + up.z[1] * z + up.y[1] * y, up.p[2] + up.x[2] * x + up.z[2] * z + up.y[2] * y] as V; }); };
  const wy = Math.max(0.1 * b.H, r * 1.9), w0 = ring(wy, 0.96), w1 = ring(wy * 0.72, 1.05); rows.push(w0, w1);
  for (const k of [0.4, 0.72, 0.92]) rows.push(A.map((a, i) => { const [ex, ez] = rim(a, -r * 0.42), x = w1[i][0] + (ex - w1[i][0]) * k, z = w1[i][2] + (ez - w1[i][2]) * k, y = topY(x, z), m = soft(k * 1.25); return [x, w1[i][1] + (y - w1[i][1]) * m, z] as V; }));
  // the rounded edge, then the fall: in front down the shins, round the seat only to the seat
  const drop = (a: number, u: number, out: number): V => {
    const [ex, ez, nx, nz] = rim(a, 0), y0 = topY(ex, ez) - r * 0.55, w = ground ? 1 : soft((along(ex, ez) - 0.62) / 0.42) * (down > 0 ? 1 : 0), end = ground ? low : low + (knee[1] + (foot[1] - knee[1]) * down - low) * w, v = u * w, fold = (ground ? 0.5 : 0.34) * r * v * (Math.cos(a * 9 + 0.5) * 0.6 + Math.cos(a * 5 + 1.3) * 0.4), go = ground ? r * (0.9 * u * u) : r * 0.18 * v, m = fold + go + out;
    return [ex + nx * m + (ground ? 0 : (foot[0] - knee[0]) * down * v), y0 + (end - y0) * u, ez + nz * m + (ground ? 0 : (foot[2] - knee[2]) * down * v)];
  };
  for (const u of [0, 0.22, 0.45, 0.68, 0.86, 1]) rows.push(A.map((a) => drop(a, u, 0)));
  const hem = rows.length - 1, last = rows[hem], c: V = [0, 1, 2].map((i) => last.slice(0, NA).reduce((m, p) => m + p[i], 0) / NA) as V;
  // turned under and closed below, so no side of it shows a hole
  rows.push(last.map((p) => { const q = mixv(p, c, 0.1); return [q[0], p[1] + r * 0.12, q[2]] as V; }), last.map((p) => { const q = mixv(p, c, 0.45); return [q[0], p[1] + (Math.max(c[1], low) - p[1]) * 0.5 + r * 0.2, q[2]] as V; })); return { rows, hem };
}

/** on one knee: the cloth goes over the raised thigh and falls round it, open below like a bell */
function onKnee(f: Frame, s: Skirt, trunk: ReturnType<typeof trunkOf>): Sheet {
  const L = legs(f), b = f.body, r = Math.max(...L.map((q) => q.r)), up = f.bones.s0, pts = L.flatMap((q) => [q.hip, mixv(q.hip, q.knee, 0.5), mixv(q.hip, q.knee, Math.min(1, s.long * 2) * 0.96), ...(s.long > 0.6 && q.knee[1] - q.foot[1] > 0.5 * Math.hypot(q.knee[0] - q.foot[0], q.knee[1] - q.foot[1], q.knee[2] - q.foot[2]) ? [mixv(q.knee, q.foot, 0.3), mixv(q.knee, q.foot, 0.6)] : [])]), floor = Math.min(...L.map((q) => q.foot[1])), cx = up.p[0], cz = up.p[2] + (Math.max(...pts.map((p) => p[2])) - up.p[2]) * 0.4, hipY = up.p[1], high = Math.max(...L.map((q) => q.knee[1])) + r * 1.5 + s.pad, W = trunk(0.03 * b.H);
  const R = (a: number) => { const x = Math.sin(a), z = Math.cos(a); let m = 0; for (const p of pts) m += Math.exp(((p[0] - cx) * x + (p[2] - cz) * z) / (r * 0.7)); return Math.max(W.rx * 0.95, Math.log(m / 1.8) * r * 0.7 + r * 1.55 + s.pad); };
  const at = (k: number, y: number, w: number, fold: number): V[] => Array.from({ length: NA + 1 }, (_, i) => { const a = (i / NA) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), ix = up.p[0] + x * (W.rx + s.pad), iz = up.p[2] + z * (W.rz + s.pad) + W.cz, o = R(a) * w * (1 + fold * (0.045 * Math.cos(a * 8) + 0.03 * Math.cos(a * 5 + 1.3))); return [ix + (cx + x * o - ix) * k, y, iz + (cz + z * o - iz) * k] as V; });
  /* (tied at the waist of the trunk as it is cut and leant, not on a hoop round the chest) */ const rimY = Math.max(high, hipY + r * 0.4), wy = Math.max(0.1 * b.H, rimY - hipY + r * 0.35), tied = (y: number, k: number): V[] => { const q = trunk(y); return Array.from({ length: NA + 1 }, (_, i) => { const a = (i / NA) * Math.PI * 2, x = Math.sin(a) * q.rx * k, z = Math.cos(a) * q.rz * k + q.cz; return [up.p[0] + up.x[0] * x + up.z[0] * z + up.y[0] * y, up.p[1] + up.x[1] * x + up.z[1] * z + up.y[1] * y, up.p[2] + up.x[2] * x + up.z[2] * z + up.y[2] * y] as V; }); };
  const hem = Math.max(floor + r * 0.5, hipY - b.skirt.len * Math.max(0.16, s.long - 0.42) - r), rim = rimY, rows = [tied(wy, 0.96), tied(wy * 0.8, 1.05), at(0.4, rim + r * 0.1, 1, 0), at(0.75, rim, 0.98, 0.2), at(0.95, rim - r * 0.7, 1, 0.5), at(1, rim - r * 1.7, 1.02, 0.8), at(1, (rim - r * 1.7 + hem) / 2, 1.05, 1.1), at(1, hem, 1.09, 1.4), at(1, hem + r * 0.1, 0.96, 1.4), at(1, hem + r * 0.9, 0.86, 1)];
  return { rows, hem: rows.length - 3 };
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
    const P: number[] = [], N: number[] = [], C: number[] = [], D: number[] = [], T: number[] = [], I: number[] = [], n3 = new THREE.Vector3(), cols = NA + 1;
    list.forEach((s, li) => {
      /* (on the floor a long shirt lies over all the lungi under it, or the knees would come through one and not the other) */ if (way !== "seat" && li) s = { ...s, long: list[0].long }; const sheet = way === "kneel" ? onKnee(f, s, trunk) : over(f, s, trunk, way === "ground"), at0 = P.length / 3, M = sheet.rows.length, kind = PAT[s.part.pattern ?? "none"] ?? 0, cell = CELL[s.part.pattern ?? ""] ?? 0.05, [c1, c2] = dye[li], p: number[] = [], idx: number[] = [];
      const wide = sheet.rows[sheet.hem].reduce((m, q, i, l) => (i ? m + Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1], q[2] - l[i - 1][2]) : 0), 0), about = Math.max(3, Math.round(wide / cell)); let run = 0, total = 0; const lens = sheet.rows.map((q, n) => { if (n && n <= sheet.hem) { const l = sheet.rows[n - 1], d = [0, 11, 22, 33].reduce((m, i) => m + Math.hypot(q[i][0] - l[i][0], q[i][1] - l[i][1], q[i][2] - l[i][2]) / 4, 0); run += d; } total = run || 1; return run; });
      sheet.rows.forEach((row, n) => row.forEach((q, i) => { p.push(...q); const e = n > sheet.hem ? 0.55 : 1; C.push(c1.r * e, c1.g * e, c1.b * e); D.push(c2.r * e, c2.g * e, c2.b * e); T.push((i / NA) * about, kind === 6 ? lens[n] / total : lens[n] / cell, n > sheet.hem ? 0 : kind); }));
      for (let n = 0; n < M - 1; n++) for (let i = 0; i < NA; i++) { const a = n * cols + i, c = a + cols; idx.push(a, c, a + 1, a + 1, c, c + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); const nn = g.getAttribute("normal");
      for (let n = 0; n < M; n++) { const a = n * cols, z = a + NA; n3.set(nn.getX(a) + nn.getX(z), nn.getY(a) + nn.getY(z), nn.getZ(a) + nn.getZ(z)).normalize(); nn.setXYZ(a, n3.x, n3.y, n3.z); nn.setXYZ(z, n3.x, n3.y, n3.z); }
      P.push(...p); N.push(...(nn.array as Float32Array)); for (const i of idx) I.push(i + at0);
    });
    const g = new THREE.BufferGeometry(), put = (k: string, v: number[]) => g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); put("position", P); put("normal", N); put("color", C); put("aCol2", D); put("aPat", T); g.setIndex(I); mesh.geometry.dispose(); mesh.geometry = look.finish(g, { size: 0.19, kind: "body", seed: 5 });
  };
  return { mesh, long: list[0].long, set };
}
