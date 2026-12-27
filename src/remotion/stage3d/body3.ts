import * as THREE from "three";
import { at, bodyOf, matrixOf, meshOf, ringPoints, rounded, solve, type Body, type Frame, type P3, type Part, type Recipe, type Ring, type Xf } from "../recipe";
import { hemCut, hemWide, rank } from "./fit";
import { CELL, lap3, PAT, sits } from "./lap3";
import type { Look3 } from "./look3";

/**
 * A PERSON OR A CREATURE IN 3D, from its recipe. The figure is modelled ONCE, in its rest pose: every part of the body
 * (recipe/body.ts) as a form of the look, cut finely enough to bend, all in one skinned mesh. After that a frame only
 * moves bones (`pose`). Sleeves, trouser legs and tentacles run over several bones and bend softly between them.
 *
 * What a hand carries, and hats and other extras, are meshes of their own on the same bones, so they can be put away.
 */
export type Figure3 = {
  root: THREE.Group; body: Body;
  pose: (f: Frame) => void;
  /** the skinned meshes, for shadows and see-through people */
  meshes: THREE.SkinnedMesh[];
};
/** body units (1 is a grown-up) to one hand-sized unit of the stage: how big a thumb is on it */
export const HAND = 0.19;
type Lump = { p: number[]; n: Float32Array; i: number[]; bone: number[]; w: number[]; pat: number[]; part: Part };
type Sculpt = { parts: Part[]; geos: { key: string; of: Part["of"]; gloss: boolean; g: THREE.BufferGeometry; /** the triangles of what hangs from the hip, and the rest of the figure without them */ hang?: THREE.BufferGeometry; rest?: THREE.BufferGeometry }[]; names: string[]; inverse: THREE.Matrix4[] };

const normals = (p: number[], i: number[]): Float32Array => {
  const n = new Float32Array(p.length);
  for (let t = 0; t < i.length; t += 3) {
    const a = i[t] * 3, b = i[t + 1] * 3, c = i[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const k of [a, b, c]) { n[k] += x; n[k + 1] += y; n[k + 2] += z; }
  }
  return n;
};
const spline = (a: P3, b: P3, c: P3, d: P3, t: number): P3 => [0, 1, 2].map((i) => { const m0 = (c[i] - a[i]) / 2, m1 = (d[i] - b[i]) / 2, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[i] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[i] + (t3 - t2) * m1; }) as P3;

/** For a crowd and a weak phone: a ring that lies where a straight line between its neighbours has it anyway is left out (`off`: body units it may be wrong by). Where a bone ends and at both ends rings stay */
function fewer(l: Ring[], off = 0.0035): Ring[] {
  if (l.length < 5 || l.some((r) => r.arc)) return l; const out = [l[0], l[1]], line = (a: Ring, b: Ring, r: Ring) => { const t = (r.y - a.y) / (b.y - a.y || 1), d = (k: "rx" | "rz" | "cx" | "cz") => Math.abs((a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t - (r[k] ?? 0)); return Math.max(d("rx"), d("rz"), d("cx"), d("cz")) < off; };
  for (let i = 2, k = 1; i < l.length - 2; i++) { const a = l[k], b = l[i + 1]; if (a.bone === l[i].bone && b.bone === l[i].bone && Math.abs(b.y - a.y) < 0.12 && l.slice(k + 1, i + 1).every((r) => line(a, b, r))) continue; out.push(l[i]); k = i; }
  return [...out, ...l.slice(-2)];
}

/** one part in the rest pose, body space, every vertex on one bone or between two */
function lump(part: Part, rest: Frame, boneAt: (n: string) => number, look: Look3): Lump | null {
  const p: number[] = [], idx: number[] = [], bone: number[] = [], w: number[] = [], pat: number[] = [], kind = PAT[part.pattern ?? "none"] ?? 0, cell = CELL[part.pattern ?? ""] ?? 0.05;
  const push = (v: P3, a: number, b: number, t: number, u: number, q: number) => { p.push(v[0], v[1], v[2]); bone.push(a, b); w.push(1 - t, t); pat.push(u, q, kind); return p.length / 3 - 1; };
  if (part.shape.kind === "solid") {
    const f = rest.bones[part.shape.bone]; if (!f) return null;
    const size = Math.max(...part.shape.size), m = meshOf(part, size < 0.02 ? look.round.small - 1 : look.round.limb - 2), b = boneAt(part.shape.bone);
    for (let i = 0; i < m.skin.length; i++) { const l: P3 = [m.local[i * 3], m.local[i * 3 + 1], m.local[i * 3 + 2]]; push(at(f, l), b, b, 0, l[0] / cell, l[1] / cell); }
    return { p, n: normals(p, [...m.index]), i: [...m.index], bone, w, pat, part };
  }
  const all0 = rounded(part.shape.rings).filter((r) => rest.bones[r.bone]), rings = look.lite || (look.round.along < 2 && look.round.limb > 6 && look.eyes === "bead") ? fewer(all0) : all0; if (rings.length < 2) return null;
  const open = rings.some((r) => r.arc), wide = Math.max(...rings.map((r) => Math.max(r.rx, r.rz))), K = wide < 0.022 ? look.round.small : look.round.limb, cols = K + 1;
  // a sash or a sari's end is a flat strip in a recipe: here it lies round the chest it crosses, instead of standing off it like a board
  const torso = rest.body, sash = part.what === "worn" && part.layer === 2 && (part.group === "torso" || part.group === "back") && rings.every((r) => !r.arc && r.rz < 0.02 * torso.H && r.rx > r.rz * 2.5 && /^s\d/.test(r.bone));
  const laid = (v: P3, r: Ring): P3 => { if (!sash) return v; const n = torso.spine.n, g = torso.girth((Number(r.bone.slice(1)) + r.y / Math.max(1e-6, torso.spine.seg)) / n), c = r.cx ?? 0, s = part.group === "back" ? -1 : 1, on = (x: number) => g.rz * Math.sqrt(Math.max(0.02, 1 - Math.min(1, Math.abs(x) / (g.rx * 1.12)) ** 2)); return [v[0], v[1], v[2] + s * (on(v[0]) - on(c))]; };
  const X0 = rest.bones[rings[rings.length - 1].bone].x;
  // a skirt's bones point down, a spine's up: seen along the garment their left and right are swapped
  const rows = rings.map((r) => { const q = ringPoints(open ? { ...r, arc: r.arc ?? [0, 360] } : r, K), x = rest.bones[r.bone].x, over = !open && x[0] * X0[0] + x[1] * X0[1] + x[2] * X0[2] < 0, ring = open ? q : [...q, q[0]], all = (over ? ring.reverse() : ring).map((v) => laid(v, r)); return all.map((v) => at(rest.bones[r.bone], v)); });
  // a beard grows along the jaw: its upper edge falls away from the ears to under the lip, so the mouth and the cheeks stay clear
  if (part.what === "beard" && open && rings.length > 3 && Math.abs(rings[0].arc?.[0] ?? 0) > 80) {
    const h = rest.body.head.h, my = rest.body.face.mouth?.at[1] ?? -0.45 * h, H = rest.bones.head, yOf = (q: P3) => (q[0] - H.p[0]) * H.y[0] + (q[1] - H.p[1]) * H.y[1] + (q[2] - H.p[2]) * H.y[2], ys = rows.map((r) => yOf(r[0])), low = Math.min(...ys);
    const surf = (c: number, y: number): P3 => { let i = 0; while (i < ys.length - 2 && (ys[0] > ys[ys.length - 1] ? ys[i + 1] > y : ys[i + 1] < y)) i++; const t = Math.max(0, Math.min(1, (y - ys[i]) / (ys[i + 1] - ys[i] || 1))); return [0, 1, 2].map((k) => rows0[i][c][k] + (rows0[i + 1][c][k] - rows0[i][c][k]) * t) as P3; }, rows0 = rows.map((r) => r.map((q) => [...q] as P3));
    rows.forEach((r, n) => r.forEach((_, c) => { const a = Math.abs(((rings[n].arc![0] + ((rings[n].arc![1] - rings[n].arc![0]) * c) / K))), near = 1 - Math.min(1, Math.max(0, (a - 24) / 44)), e = near * near * (3 - 2 * near), edge = Math.min(ys[0], ys[ys.length - 1]) === ys[0] ? ys[ys.length - 1] : ys[0], top = edge + (Math.min(edge, my - 0.2 * h) - edge) * e, y = low + (ys[n] - low) * ((top - low) / (edge - low || 1)); r[c] = surf(c, y); }));
  }
  const about = Math.max(3, Math.round((Math.PI * 2 * wide) / cell)), mid = rows.map((r) => r.reduce((s, v) => [s[0] + v[0] / cols, s[1] + v[1] / cols, s[2] + v[2] / cols] as P3, [0, 0, 0] as P3));
  let run = 0; const lens = mid.map((m, i) => (i ? (run += Math.hypot(m[0] - mid[i - 1][0], m[1] - mid[i - 1][1], m[2] - mid[i - 1][2])) : 0)), total = run || 1;
  const v = (l: number) => (kind === 6 ? l / total : l / cell);
  let n = 0; const N = rings.length;
  const row = (pts: P3[], a: number, b: number, t: number, l: number) => { pts.forEach((q, i) => push(q, a, b, t, (i / K) * about, v(l))); n++; };
  for (let r = 0; r < N; r++) {
    const a = boneAt(rings[r].bone); row(rows[r], a, a, 0, lens[r]); if (r === N - 1) break;
    const b = boneAt(rings[r + 1].bone), gap = lens[r + 1] - lens[r], cuts = gap < 0.012 ? 0 : Math.min(6, Math.max(a !== b ? look.round.along : 0, Math.round((gap / 0.06) * (look.round.along / 3))));
    for (let c = 1; c <= cuts; c++) { const t = c / (cuts + 1); row(rows[r].map((_, i) => spline(rows[Math.max(0, r - 1)][i], rows[r][i], rows[r + 1][i], rows[Math.min(N - 1, r + 2)][i], t)), a, b, a === b ? 0 : t * t * (3 - 2 * t), lens[r] + gap * t); }
  }
  for (let r = 0; r < n - 1; r++) for (let a = 0; a < K; a++) { const o = r * cols, u = o + cols; idx.push(o + a, o + a + 1, u + a + 1, o + a, u + a + 1, u + a); }
  // the ends are closed with a low dome, so a cut limb or a hem never shows a hole
  if (!open) for (const [r, s] of [[0, -1], [n - 1, 1]] as const) {
    const ring = rings[r ? N - 1 : 0]; if (ring.rx < 0.002) continue;
    const m = mid[r ? N - 1 : 0], ax = mid[r ? N - 1 : 0], bx = mid[r ? N - 2 : 1], d = [ax[0] - bx[0], ax[1] - bx[1], ax[2] - bx[2]], l = Math.hypot(...d) || 1, /* (a belt is a band, not a plate: its ends stay flat) */ up = total < Math.min(ring.rx, ring.rz) * 0.5 ? 0 : Math.min(ring.rx, ring.rz) * (/* (a leg's cloth is open below: bulging out it would lie over a bent knee) */ s > 0 && /^(?:leg-cloth|sleeve)$/.test(part.what) ? -0.1 : 0.28), b = boneAt(ring.bone);
    const c = push([m[0] + (d[0] / l) * up, m[1] + (d[1] / l) * up, m[2] + (d[2] / l) * up], b, b, 0, 0, v(lens[r ? N - 1 : 0]));
    for (let a = 0; a < K; a++) idx.push(...(s < 0 ? [c, r * cols + a + 1, r * cols + a] : [c, r * cols + a, r * cols + a + 1]));
  }
  const nor = normals(p, idx);
  // the seam: first and last column are one line
  if (!open) for (let r = 0; r < n; r++) for (let k = 0; k < 3; k++) { const a = r * cols * 3 + k, b = (r * cols + K) * 3 + k, s = nor[a] + nor[b]; nor[a] = nor[b] = s; }
  return { p, n: nor, i: idx, bone, w, pat, part };
}

/**
 * What clothes cover is not modelled: a knee that bends inside a trouser leg, or a waist under a shirt, would
 * come through it. A point of skin is covered when straight out of it there is cloth; a ring more than what is left bare
 * stays, a little drawn in, so that nobody looks into an empty sleeve. An arm is covered by its own sleeve only: it is
 * modelled hanging beside the shirt, and is somewhere else a moment later.
 */
function undressed(ls: Lump[]): Lump[] {
  const S = 0.04, rows = new Map<number, number[]>(), T: number[] = [], whose = new Map<number, string>();
  for (const l of ls) if (l.part.mat !== "skin" && /^(?:garment|leg-cloth|sleeve)$/.test(l.part.what)) for (let i = 0; i < l.i.length; i += 3) {
    const n = T.length, v = [0, 1, 2].flatMap((k) => { const a = l.i[i + k] * 3; return [l.p[a], l.p[a + 1], l.p[a + 2]]; }); T.push(...v); whose.set(n, l.part.group); const y = [v[1], v[4], v[7]]; for (let c = Math.floor(Math.min(...y) / S); c <= Math.floor(Math.max(...y) / S); c++) (rows.get(c) ?? rows.set(c, []).get(c)!).push(n);
  }
  if (!T.length) return ls;
  // does the way out of p along d meet cloth, from just inside the skin to `far` outside it?
  const hit = (px: number, py: number, pz: number, dx: number, dy: number, dz: number, far: number, arm: string | null): boolean => {
    for (let c = Math.floor((Math.min(py, py + dy * far) - 0.02) / S); c <= Math.floor((Math.max(py, py + dy * far) + 0.02) / S); c++) for (const n of rows.get(c) ?? []) {
      if (arm ? whose.get(n) !== arm : /^arm/.test(whose.get(n)!)) continue; const ax = T[n], ay = T[n + 1], az = T[n + 2], ex = T[n + 3] - ax, ey = T[n + 4] - ay, ez = T[n + 5] - az, fx = T[n + 6] - ax, fy = T[n + 7] - ay, fz = T[n + 8] - az, hx = dy * fz - dz * fy, hy = dz * fx - dx * fz, hz = dx * fy - dy * fx, det = ex * hx + ey * hy + ez * hz; if (Math.abs(det) < 1e-12) continue;
      const sx = px - ax, sy = py - ay, sz = pz - az, u = (sx * hx + sy * hy + sz * hz) / det; if (u < 0 || u > 1) continue; const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex, v = (dx * qx + dy * qy + dz * qz) / det; if (v < 0 || u + v > 1) continue;
      const t = (fx * qx + fy * qy + fz * qz) / det; if (t > -0.02 && t < far) return true;
    }
    return false;
  };
  return ls.map((l) => {
    if (l.part.mat !== "skin" || l.part.shape.kind !== "loft" || !/^(?:limb|body)$/.test(l.part.what)) return l;
    const m = l.p.length / 3, cov = new Uint8Array(m), deep = new Uint8Array(m).fill(1), p = [...l.p];
    for (let a = 0; a < m; a++) { const o = a * 3, L = Math.hypot(l.n[o], l.n[o + 1], l.n[o + 2]) || 1, x = l.n[o] / L, y = l.n[o + 1] / L, z = l.n[o + 2] / L; if (hit(l.p[o], l.p[o + 1], l.p[o + 2], x, y, z, 0.12, /^arm/.test(l.part.group) ? l.part.group : null)) { cov[a] = 1; p[o] -= x * 0.012; p[o + 1] -= y * 0.012; p[o + 2] -= z * 0.012; } }
    for (let i = 0; i < l.i.length; i += 3) if (!(cov[l.i[i]] && cov[l.i[i + 1]] && cov[l.i[i + 2]])) for (let k = 0; k < 3; k++) deep[l.i[i + k]] = 0;
    const idx: number[] = []; for (let i = 0; i < l.i.length; i += 3) if (!(deep[l.i[i]] && deep[l.i[i + 1]] && deep[l.i[i + 2]])) idx.push(l.i[i], l.i[i + 1], l.i[i + 2]);
    return { ...l, p, i: idx };
  });
}

/**
 * Cloth over cloth. A long shirt is cut round the trunk and the trousers under it round the hips, which are
 * wider: the shirt is let out over them, tapering into the waist, or the waistband shows through it in rags. And a tie
 * follows the chest it hangs on instead of going straight through it.
 */
export function layered(b: Body, parts: Part[]): Part[] {
  const loft = (p: Part): Ring[] => (p.shape.kind === "loft" ? p.shape.rings : []), whole = (p: Part) => loft(p).length > 1 && !loft(p).some((r) => r.arc), low = (p: Part) => Math.min(...loft(p).map((r) => rank(b, r)));
  const hips = parts.filter((p) => p.what === "leg-cloth" && whole(p) && loft(p).every((r) => /^s\d/.test(r.bone))), m0 = Math.max(0.016, 0.012 * b.H);
  const table = (list: Part[], f: (r: Ring) => number) => { const rows = list.map((p) => loft(p).map((r) => [rank(b, r), f(r)] as const).sort((x, y) => x[0] - y[0])); return (y: number): number => Math.max(0, ...rows.map((q) => { if (y < q[0][0] || y > q[q.length - 1][0]) return 0; let i = 0; while (i < q.length - 2 && q[i + 1][0] < y) i++; const t = (y - q[i][0]) / (q[i + 1][0] - q[i][0] || 1); return q[i][1] + (q[i + 1][1] - q[i][1]) * t; })); };
  let out = parts;
  if (hips.length) {
    const top = Math.max(...hips.flatMap((p) => loft(p).map((r) => rank(b, r)))), foot = Math.min(...hips.map(low)), X = table(hips, (r) => Math.abs(r.cx ?? 0) + r.rx), F = table(hips, (r) => r.rz + (r.cz ?? 0)), B = table(hips, (r) => r.rz - (r.cz ?? 0));
    // (and what is under it is drawn in a little, so that the flat sides of a coarse cut do not reach through)
    const over = (p: Part) => p.what === "garment" && p.group === "torso" && whole(p) && low(p) <= foot - 0.02, hid = parts.some((p) => over(p) && !hips.some((h) => h.of?.i === p.of?.i));
    // a shirt that ends at the hip lies over the waistband too: let out over it, and the band drawn in as far as the shirt hides it
    const short = (p: Part) => p.what === "garment" && p.group === "torso" && loft(p).length > 1 && loft(p).every((r) => /^s\d/.test(r.bone)) && low(p) < top - 0.15 && !hips.some((h) => h.of?.i === p.of?.i), tops = hid ? [] : parts.filter(short), edgeOf = tops.length ? Math.min(...tops.map(low)) + 0.05 : Infinity;
    out = parts.map((p) => {
      if (hips.includes(p) && edgeOf < Infinity) return { ...p, shape: { kind: "loft", rings: loft(p).map((r) => { const k = 1 - 0.1 * Math.max(0, Math.min(1, (rank(b, r) - edgeOf) / 0.05)); return { ...r, rx: r.rx * k, rz: r.rz * k, ...(r.cx ? { cx: r.cx * k } : {}), ...(r.cz ? { cz: r.cz * k } : {}) }; }) } } as Part;
      if (hid && hips.includes(p)) return { ...p, shape: { kind: "loft", rings: loft(p).map((r) => ({ ...r, rx: r.rx * 0.88, rz: r.rz * 0.88, ...(r.cx ? { cx: r.cx * 0.88 } : {}), ...(r.cz ? { cz: r.cz * 0.88 } : {}) })) } } as Part;
      // (so is the top of each trouser leg, which a step pushes forward against the shirt)
      if (hid && p.what === "leg-cloth" && loft(p).length > 3 && loft(p).every((r) => /^leg\d+\./.test(r.bone))) { const top3 = loft(p).filter((r) => /\.0$/.test(r.bone)).length * 0.45; return { ...p, shape: { kind: "loft", rings: loft(p).map((r, i) => { const k = i < top3 ? 0.84 : Math.min(1, 0.84 + (i - top3) * 0.08); return { ...r, rx: r.rx * k, rz: r.rz * k }; }) } } as Part; }
      if (!(over(p) || short(p)) || hips.some((h) => h.of?.i === p.of?.i)) return p;
      /* (the hips under a short one are drawn in, so it need not stand off them) */ const m = short(p) ? (p.layer === 2 ? 0.011 : 0.003) * b.H : m0, need = (r: Ring, y: number) => ({ x: Math.max(0, X(y) + m - r.rx), f: Math.max(0, F(y) + m - r.rz - (r.cz ?? 0)), b: Math.max(0, B(y) + m - r.rz + (r.cz ?? 0)) }), near = [...loft(p)].filter((r) => rank(b, r) <= top).sort((q, r) => rank(b, r) - rank(b, q))[0], edge = near ? need(near, rank(b, near)) : { x: 0, f: 0, b: 0 };
      // (its skirt hangs on bones that swing: down to the seat of the trousers it sits on the hips, or a step pulls it in and they come through)
      const all = loft(p), i = all.findIndex((r) => /^k/.test(r.bone)), up = all[i - 1], dn = all[i], at = Math.max(foot, -0.06), own = i > 0 && /^s0/.test(up.bone) && rank(b, dn) < at - 0.03 && rank(b, up) > at + 0.03 ? [...all.slice(0, i), (() => { const t = (rank(b, up) - at) / (rank(b, up) - rank(b, dn)), mix = (k: "rx" | "rz" | "cx" | "cz") => (up[k] ?? 0) + ((dn[k] ?? 0) - (up[k] ?? 0)) * t; return { ...up, y: at * b.spine.n * b.spine.seg, rx: mix("rx"), rz: mix("rz"), cx: mix("cx"), cz: mix("cz") }; })(), ...all.slice(i)] : all;
      return { ...p, shape: { kind: "loft", rings: own.map((r) => { const y = rank(b, r), u = Math.max(0, 1 - (y - top) / 0.26), k = y <= top ? 1 : u * u * (3 - 2 * u), e = y <= top ? need(r, y) : edge; return { ...r, rx: r.rx + e.x * k, rz: r.rz + ((e.f + e.b) / 2) * k, cz: (r.cz ?? 0) + ((e.f - e.b) / 2) * k }; }) } } as Part;
    });
  }
  const chest = out.filter((p) => p.what === "garment" && p.group === "torso" && whole(p)); if (!chest.length) return out;
  return out.map((p) => {
    const R = loft(p); if (p.what !== "worn" || p.group !== "torso" || (p.layer ?? 0) < 3 || !whole(p) || !R.every((r) => /^s\d/.test(r.bone) && r.rz < 0.02 * b.H && r.rx < 0.06 * b.H && (r.cz ?? 0) > 0)) return p;
    const on = table(chest, (r) => r.rz + (r.cz ?? 0)), rows = R.map((r) => ({ y: rank(b, r), r })).sort((q, r) => r.y - q.y), n = b.spine.n, rings: Ring[] = [];
    for (let i = 0; i < rows.length - 1; i++) { const c = rows[i], d = rows[i + 1], cuts = Math.max(1, Math.round((c.y - d.y) / 0.07)); for (let j = 0; j < cuts + (i === rows.length - 2 ? 1 : 0); j++) { const t = j / cuts, y = c.y + (d.y - c.y) * t, s = Math.max(0, Math.min(n - 1, Math.floor(y * n))), mix = (k: "rx" | "rz" | "cx" | "cz") => (c.r[k] ?? 0) + ((d.r[k] ?? 0) - (c.r[k] ?? 0)) * t, rz = mix("rz"); rings.push({ ...c.r, bone: `s${s}`, y: (y * n - s) * b.spine.seg, rx: mix("rx"), rz, cx: mix("cx"), cz: Math.max(mix("cz"), on(y) + rz * 0.7) }); } }
    return { ...p, shape: { kind: "loft", rings } } as Part;
  });
}

/** how deep in a corner each vertex sits against the other parts: 1 in the open .. darker where clay meets clay */
function corners(ls: Lump[]): Float32Array[] {
  const R = 0.034, cells = new Map<number, number[]>(), key = (x: number, y: number, z: number) => Math.round(x / R) * 73856093 ^ Math.round(y / R) * 19349663 ^ Math.round(z / R) * 83492791, all: number[] = [];
  ls.forEach((l, k) => { for (let i = 0; i < l.p.length; i += 3) { const c = key(l.p[i], l.p[i + 1], l.p[i + 2]); (cells.get(c) ?? cells.set(c, []).get(c)!).push(all.length); all.push(l.p[i], l.p[i + 1], l.p[i + 2], k); } });
  return ls.map((l, k) => {
    const out = new Float32Array(l.p.length / 3).fill(1);
    for (let i = 0; i < out.length; i++) {
      const a = i * 3, L = Math.hypot(l.n[a], l.n[a + 1], l.n[a + 2]) || 1, x = l.p[a] + (l.n[a] / L) * R * 0.55, y = l.p[a + 1] + (l.n[a + 1] / L) * R * 0.55, z = l.p[a + 2] + (l.n[a + 2] / L) * R * 0.55; let d = R;
      for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (let w = -1; w <= 1; w++) for (const q of cells.get(key(x + u * R, y + v * R, z + w * R)) ?? []) if (all[q + 3] !== k) d = Math.min(d, Math.hypot(all[q] - x, all[q + 1] - y, all[q + 2] - z));
      out[i] = 1 - 0.42 * (1 - d / R);
    }
    return out;
  });
}

/**
 * A long garment is two parts in a recipe, a top to the hip and a skirt from it, each closed at its end. In clay that
 * shows as a waist cut through with a wire, so the two are rolled out as one piece here: the top down to where it is
 * widest, then the skirt, never narrower than the top where they meet.
 */
export function inOnePiece(parts: Part[]): Part[] {
  const out = [...parts];
  for (const s of parts) {
    if (s.group !== "skirt" || s.shape.kind !== "loft" || s.shape.rings.some((r) => r.arc)) continue;
    const t = out.find((p) => p !== s && p.group === "torso" && p.what === "garment" && p.shape.kind === "loft" && p.of?.i === s.of?.i && p.of?.list === s.of?.list && !(p.shape as { rings: Ring[] }).rings.some((r) => r.arc)); if (!t || t.shape.kind !== "loft") continue;
    const up = t.shape.rings, low = Math.min(up.length - 2, Math.max(1, Math.round(up.length * 0.3))), keep = up.slice(low), k0 = keep[0], down = s.shape.rings.slice(1), n = down.length;
    const hem = down.map((r, i) => { const w = Math.max(0, 1 - (i + 1) / Math.max(2, n * 0.8)); return { ...r, rx: Math.max(r.rx, k0.rx * (0.8 + 0.18 * w)), rz: Math.max(r.rz, k0.rz * (0.72 + 0.24 * w)), cz: (r.cz ?? 0) + (k0.cz ?? 0) * w * 0.7 }; });
    out[out.indexOf(t)] = { ...t, shape: { kind: "loft", rings: [...hem.reverse(), ...keep] } }; out.splice(out.indexOf(s), 1);
  }
  return out;
}

/** the same points as two meshes, the skirt apart, so that a seated one can be put away and pressed anew (lap3.ts) */
function parted(g: THREE.BufferGeometry, names: string[], split: boolean, seat = -Infinity): { g: THREE.BufferGeometry; hang?: THREE.BufferGeometry; rest?: THREE.BufferGeometry } {
  if (!split || !names.includes("k0")) return { g };
  const si = g.getAttribute("skinIndex"), sw = g.getAttribute("skinWeight"), n = g.index ? g.index.count : si.count, py = g.getAttribute("position"), /* (the ring of the seat under the hip belongs to the hanging part too) */ own = (v: number) => (names[si.getX(v)] === "s0" && py.getY(v) < seat) || (sw.getX(v) > 0.02 && names[si.getX(v)][0] === "k") || (sw.getY(v) > 0.02 && names[si.getY(v)][0] === "k"), a: number[] = [], b: number[] = [];
  for (let i = 0; i < n; i += 3) { const t = [0, 1, 2].map((k) => (g.index ? g.index.getX(i + k) : i + k)); /* (what joins the seat to the first hanging ring goes with it: left behind it would be a rag round the waist) */ (t.some(own) ? a : b).push(...t); }
  if (!a.length) return { g };
  const part = (idx: number[]) => { const q = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(g.attributes)) q.setAttribute(k, v); q.setIndex(idx); return q; };
  return { g, hang: part(a), rest: part(b) };
}

/** black hair on a jaw reads as a mask: rolled from dark brown clay it is a beard */
const beardHue = (c: string) => { const k = new THREE.Color(c), h = { h: 0, s: 0, l: 0 }; k.getHSL(h, THREE.SRGBColorSpace); return h.l < 0.2 ? `#${k.lerp(new THREE.Color("#8a4f2c"), 0.62).getHexString()}` : c; };
const sculpted = new Map<string, Sculpt>();
const mat4 = (x: Xf) => new THREE.Matrix4().fromArray(matrixOf(x));
function sculpt(body: Body, look: Look3): Sculpt {
  const k = `${look.id}|${look.round.limb}|${body.key}`, had = sculpted.get(k); if (had) return had;
  const rest = solve(body, {}, 0), names = Object.keys(rest.bones), no = new Map(names.map((n, i) => [n, i])), boneAt = (n: string) => no.get(n) ?? 0;
  const cut = look.tailor ? look.tailor(body) : inOnePiece(body.parts), parts = body.recipe.build ? layered(body, cut) : cut, rolled = parts.map((p) => { try { return lump(p, rest, boneAt, look); } catch { return null; } }).filter((l): l is Lump => !!l && l.i.length > 0), lumps = body.recipe.build ? undressed(rolled).filter((l) => l.i.length > 0) : rolled, ao = corners(lumps);
  const groups = new Map<string, number[]>();
  lumps.forEach((l, i) => { const o = l.part.of, own = o && (o.list === "carried" || o.list === "extras" || l.part.what === "hat"), g = `${own ? `${o!.list}${o!.i}` : "body"}|${l.part.mat === "metal" || l.part.mat === "glass" || l.part.mat === "ceramic" ? 1 : 0}`; groups.set(g, [...(groups.get(g) ?? []), i]); });
  const col = new THREE.Color(), c2 = new THREE.Color(), cloth = new THREE.Color();
  // whoever wears a skirt, a lungi or a long shirt is that colour underneath to the waist: a fold that opens as they sit shows cloth
  const wrap = body.parts.find((p) => p.group === "skirt" && p.what === "garment"); if (wrap) cloth.set(look.tint(wrap.color, "cloth"));
  const geos = [...groups].map(([key, list]) => {
    let nv = 0, ni = 0; for (const i of list) { nv += lumps[i].p.length / 3; ni += lumps[i].i.length; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), D = new Float32Array(nv * 3), T = new Float32Array(nv * 3), SI = new Uint16Array(nv * 4), SW = new Float32Array(nv * 4), I = new Uint32Array(ni);
    let v = 0, q = 0;
    for (const i of list) {
      const l = lumps[i], m = l.p.length / 3, what = l.part.what, skin = l.part.mat === "skin" || what === "hand"; col.set(look.tint(what === "beard" && look.id !== "clay" ? beardHue(l.part.color) : l.part.color, skin ? "skin" : "cloth")); c2.set(look.tint(l.part.color2 ?? l.part.color, "cloth"));
      P.set(l.p, v * 3); T.set(l.pat, v * 3); /* (what is skin has a glow of its own: told by a pattern below nought, for a colour is shaded and mixed) */ if (skin && look.id === "clay") for (let a = 0; a < m; a++) if (!T[(v + a) * 3 + 2]) T[(v + a) * 3 + 2] = -1;
      const under = wrap && skin && l.part.group === "torso" && l.part.id === "body"; let y0 = Infinity, y1 = -Infinity; if (under) for (let a = 0; a < m; a++) { y0 = Math.min(y0, l.p[a * 3 + 1]); y1 = Math.max(y1, l.p[a * 3 + 1]); }
      for (let a = 0; a < m; a++) {
        const o = v + a, L = Math.hypot(l.n[a * 3], l.n[a * 3 + 1], l.n[a * 3 + 2]) || 1, s = ao[i][a]; for (let b = 0; b < 3; b++) N[o * 3 + b] = l.n[a * 3 + b] / L;
        const c = under && l.p[a * 3 + 1] < y0 + (y1 - y0) * 0.42 ? cloth : col; C[o * 3] = c.r * s; C[o * 3 + 1] = c.g * s; C[o * 3 + 2] = c.b * s; D[o * 3] = c2.r * s; D[o * 3 + 1] = c2.g * s; D[o * 3 + 2] = c2.b * s;
        SI[o * 4] = l.bone[a * 2]; SI[o * 4 + 1] = l.bone[a * 2 + 1]; SW[o * 4] = l.w[a * 2]; SW[o * 4 + 1] = l.w[a * 2 + 1];
      }
      for (let a = 0; a < l.i.length; a++) I[q + a] = l.i[a] + v;
      v += m; q += l.i.length;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setAttribute("color", new THREE.BufferAttribute(C, 3));
    g.setAttribute("aCol2", new THREE.BufferAttribute(D, 3)); g.setAttribute("aPat", new THREE.BufferAttribute(T, 3)); g.setAttribute("skinIndex", new THREE.BufferAttribute(SI, 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(SW, 4)); g.setIndex(new THREE.BufferAttribute(I, 1));
    let seed = 0; for (const ch of body.key) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    return { key, of: lumps[list[0]].part.of && key[0] !== "b" ? lumps[list[0]].part.of : undefined, gloss: key.endsWith("1"), ...parted(look.finish(g, { size: HAND, kind: "body", seed }), names, key.startsWith("body|0"), (rest.bones.s0?.p[1] ?? 0) - 0.01 * body.H) };
  });
  const out = { parts, geos, names, inverse: names.map((n) => mat4(rest.bones[n]).invert()) };
  // enough for a cast and its crowd; a reel in the editor that changes its people for hours must not fill the card
  if (sculpted.size > 60) { const [k0, s0] = sculpted.entries().next().value!; for (const g of s0.geos) g.g.dispose(); sculpted.delete(k0); }
  sculpted.set(k, out); return out;
}

/** A figure to put in a scene, in body units, facing +z. `see` below 1: a ghost, a double. */
export function figure3(recipe: Recipe, look: Look3, see = 1): Figure3 {
  const body = bodyOf(recipe), s = sculpt(body, look), root = new THREE.Group();
  const bones = s.names.map((n) => { const b = new THREE.Bone(); b.name = n; b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; }), skeleton = new THREE.Skeleton(bones, s.inverse), id = new THREE.Matrix4();
  const meshes = s.geos.map((q) => {
    const m = new THREE.SkinnedMesh(q.g, look.material(q.gloss ? "metal" : "matte", { skinned: true, ...(see < 1 ? { see } : {}) }));
    // bones are given in the figure's own space, not in the scene's
    m.bindMode = THREE.DetachedBindMode; m.bind(skeleton, id); m.frustumCulled = false; m.castShadow = see >= 1; m.receiveShadow = true; m.userData.of = q.of; root.add(m); return m;
  });
  const own = hemCut(s.parts);
  const lap = s.geos.some((q) => q.hang) ? lap3(body, look, see, s.parts) : null; if (lap) root.add(lap.mesh);
  const pose = (f: Frame) => {
    const way = lap ? sits(f) : null;
    // (a thigh under the cloth of a lap is not seen and may be thin: so no knee comes through it)
    const slim = (n: string, x: Xf): Xf => { const m = /^leg\d+\.([01])$/.exec(n); if (!lap || !way || !m || lap.long < (m[1] === "0" ? 0.45 : 0.8) || (m[1] === "1" && way === "seat")) return x; const k = 0.6; return { ...x, x: [x.x[0] * k, x.x[1] * k, x.x[2] * k], z: [x.z[0] * k, x.z[1] * k, x.z[2] * k] }; };
    s.names.forEach((n, i) => { const x = f.bones[n]; if (x) bones[i].matrixWorld.fromArray(matrixOf(/^k\d$/.test(n) ? hemWide(f, Number(n[1]), x, own) : slim(n, x))); });
    if (lap) { lap.set(f, way); s.geos.forEach((q, i) => { if (q.rest) meshes[i].geometry = way ? q.rest : q.g; }); }
    for (const m of meshes) { const o = m.userData.of as Part["of"]; m.visible = !(o && o.list === "carried" && f.hidden.has(`carried${o.i}`)); }
  };
  return { root, body, pose, meshes };
}
