import * as THREE from "three";
import { faceMarks, type Body, type Frame, type Mark, type P3 } from "../../recipe";
import { lookIn } from "../../recipe/build/faces";
import type { Look3 } from "../look3";

/**
 * A FACE PAINTED AS ONE. A person's whole face is one small hand-painted picture that lies on the skin of the head itself,
 * from one ear to the other: sockets, lids, lashes, the shade beside the nose, lips, blush. Nothing on it can come loose,
 * because nothing on it is a thing of its own; seen from the side the far eye goes round the head and is gone. It is
 * painted again for every held pose. recipe/face.ts says where eyes, brows and mouth are.
 */
const W = 112, HH = 88, SPAN = 1.36, LOW = -0.97, TOP = 0.78, NX = 10, NY = 9;
type Q = { x: number; y: number };
type RGB = [number, number, number];
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a: number, b: number, k: number) => a + (b - a) * k, rgb = (c: string): RGB => { const v = parseInt(c.slice(1, 7), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
const times = (c: RGB, k: number, warm = 0): RGB => [clamp(c[0] * k + warm, 0, 255), clamp(c[1] * k, 0, 255), clamp(c[2] * k + warm * 0.25, 0, 255)], blend = (a: RGB, b: RGB, k: number): RGB => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const inside = (p: readonly Q[], x: number, y: number) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i].y > y !== p[j].y > y && x < ((p[j].x - p[i].x) * (y - p[i].y)) / (p[j].y - p[i].y) + p[i].x) c = !c; return c; };
/** how far a dot is from a line, and how far along the line that is (0..1) */
const near = (p: readonly Q[], x: number, y: number): [number, number] => { let m = Infinity, at = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], dx = b.x - a.x, dy = b.y - a.y, t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)), d = Math.hypot(a.x + dx * t - x, a.y + dy * t - y); if (d < m) { m = d; at = (i - 1 + t) / (p.length - 1); } } return [m, at]; };

/** a human head with a face on its own front: everybody else (beaks, muzzles, a teapot) keeps the dots laid on */
export const paintable = (b: Body): boolean => b.form === "upright" && !b.head.onBody && !!lookIn(b.recipe.build) && b.face.eyes.length === 2 && b.face.eyes.every((e) => !e.stalk) && /^(?:round|oval|almond|dot|button)$/.test(b.recipe.face.eyes.kind) && !/^(?:beak|snout|trunk|muzzle)$/.test(b.recipe.face.nose.kind) && !/^(?:beak|grille)$/.test(b.recipe.face.mouth.kind);

export function paintedFace(look: Look3, paper: (t: THREE.Texture) => THREE.Material) {
  const data = new Uint8Array(W * HH * 4), tex = new THREE.DataTexture(data, W, HH, THREE.RGBAFormat); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), paper(tex)); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; let cut = "", last = "";
  const wide = (b: Body, y: number) => { const p = b.parts.find((q) => q.what === "head"), l = p?.shape.kind === "loft" ? p.shape.rings : []; let lo = l[0], hi = l[0]; for (const r of l) { if (r.y <= y && (lo.y > y || r.y > lo.y)) lo = r; if (r.y >= y && (hi.y < y || r.y < hi.y)) hi = r; } return !lo ? b.head.rx : Math.max(0.02 * b.head.h, mix(lo.rx, hi.rx, clamp((y - lo.y) / (hi.y - lo.y || 1)))); };
  /** the front of the head as a sheet, a hair above the skin */
  const sheet = (b: Body) => {
    const h = b.head.h, P: number[] = [], T: number[] = [], I: number[] = [], C: number[] = [];
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const u = i / NX, v = j / NY, a = (u - 0.5) * 2 * SPAN, y = mix(LOW, TOP, v) * h, x = wide(b, y) * Math.sin(a), k = 0.016 * h; P.push(x + Math.sin(a) * k, y, b.front(x, y) + Math.cos(a) * k); T.push(u, v); C.push(1, 1, 1); }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, c = a + NX + 1; I.push(a, a + 1, c + 1, a, c + 1, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setAttribute("aFu", new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); mesh.geometry.dispose(); mesh.geometry = g;
  };
  const set = (f0: Frame) => {
    const b = f0.body, r = b.recipe, h = b.head.h, A = f0.bones.head, K = lookIn(r.build), small = K?.age === "child" || K?.age === "toddler", woman = K?.sex === "f", old = K?.age === "old";
    if (cut !== b.key) { cut = b.key; sheet(b); }
    mesh.matrix.set(A.x[0], A.y[0], A.z[0], A.p[0], A.x[1], A.y[1], A.z[1], A.p[1], A.x[2], A.y[2], A.z[2], A.p[2], 0, 0, 0, 1); mesh.matrixWorldNeedsUpdate = true;
    const face = JSON.stringify(f0.face, (_k, v) => (typeof v === "number" ? Math.round(v * 24) / 24 : v)), now = `${b.key}|${face}`; if (now === last) return; last = now;
    // (painted from the face as it is named here, on a head that looks straight on: the picture is kept, and must not hang on which frame of a smile was drawn first)
    const H: Frame["bones"][string] = { ...A, x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], p: [0, 0, 0] }, f: Frame = { ...f0, face: JSON.parse(face) as Frame["face"], bones: { ...f0.bones, head: H } };
    const skin = rgb(look.tint(r.colors.skin, "skin")), dark = (skin[0] + skin[1] + skin[2]) / 3 < 95, sx = 1 / (H.x[0] ** 2 + H.x[1] ** 2 + H.x[2] ** 2), sy = 1 / (H.y[0] ** 2 + H.y[1] ** 2 + H.y[2] ** 2);
    for (let i = 0; i < W * HH; i++) { data[i * 4] = skin[0]; data[i * 4 + 1] = skin[1]; data[i * 4 + 2] = skin[2]; data[i * 4 + 3] = 0; }
    const PX = W / (2 * SPAN * b.head.rx) /* dots to a unit, across the middle */, PY = HH / ((TOP - LOW) * h), flat = (x: number, y: number): Q => ({ x: (Math.asin(clamp(x / wide(b, y), -1, 1)) / (2 * SPAN) + 0.5) * W, y: ((y / h - LOW) / (TOP - LOW)) * HH });
    const on = (q: P3): Q => { const d = [q[0] - H.p[0], q[1] - H.p[1], q[2] - H.p[2]]; return flat((d[0] * H.x[0] + d[1] * H.x[1] + d[2] * H.x[2]) * sx, (d[0] * H.y[0] + d[1] * H.y[1] + d[2] * H.y[2]) * sy); };
    /** k: 0..1 how much of the colour, 255 stands for paint that hides what is under it */
    const dot = (x: number, y: number, c: RGB, k: number) => { if (k <= 0.02 || x < 0 || y < 0 || x >= W || y >= HH) return; const o = (y * W + x) * 4; for (let i = 0; i < 3; i++) data[o + i] = mix(data[o + i], c[i], k); data[o + 3] = 255; };
    const box = (p: readonly Q[], m: number, put: (x: number, y: number) => void) => { let x0 = W, x1 = 0, y0 = HH, y1 = 0; for (const q of p) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } for (let y = Math.max(0, Math.floor(y0 - m)); y <= Math.min(HH - 1, y1 + m); y++) for (let x = Math.max(0, Math.floor(x0 - m)); x <= Math.min(W - 1, x1 + m); x++) put(x, y); };
    const fill = (p: readonly Q[], c: RGB, o: { k?: number; within?: readonly Q[] } = {}) => box(p, 1, (x, y) => { if (inside(p, x + 0.5, y + 0.5) && (!o.within || inside(o.within, x + 0.5, y + 0.5))) dot(x, y, c, o.k ?? 1); });
    const stroke = (p: readonly Q[], half: number, c: RGB, o: { k?: number; thin?: number } = {}) => box(p, half + 1, (x, y) => { const [d, t] = near(p, x + 0.5, y + 0.5); if (d <= Math.max(0.56, half * (1 - (o.thin ?? 0) * (2 * t - 1) ** 2))) dot(x, y, c, o.k ?? 1); });
    /** a patch of shade in three steps, as a brush leaves it */
    const patch = (at: Q, rx: number, ry: number, c: RGB, k: number) => box([{ x: at.x - rx, y: at.y - ry }, { x: at.x + rx, y: at.y + ry }], 0, (x, y) => { const d = Math.hypot((x + 0.5 - at.x) / rx, (y + 0.5 - at.y) / ry); if (d < 1) dot(x, y, c, k * (Math.ceil((1 - d) * 3) / 3)); });
    const shade = times(skin, dark ? 0.62 : 0.72, dark ? 0 : 8), light = blend(skin, [255, 238, 214], 0.3), red = blend(skin, [186, 62, 54], 0.55), ink = times(skin, 0.24), marks = faceMarks(f), es = b.face.eyes, M = b.face.mouth.at, eyeY = es[0].at[1], nx = Math.abs(es[0].at[0]) || 0.3 * h, ny = b.face.nose[1];
    // ───── the planes of the face, before anything is drawn on it ─────
    for (const e of es) { const q = flat(e.at[0], e.at[1] + e.r * 0.25); patch(q, e.r * 2.1 * PX, e.r * 1.75 * PY, shade, old ? 0.62 : small ? 0.26 : 0.46); }
    for (const s of [-1, 1]) {
      patch(flat(s * nx * 1.5, mix(eyeY, M[1], 0.52)), 0.3 * h * PX, 0.2 * h * PY, red, small ? 0.4 : woman ? 0.32 : 0.16); patch(flat(s * nx * 1.55, eyeY - 0.3 * h), 0.2 * h * PX, 0.08 * h * PY, light, old ? 0 : 0.35);
      // the jaw and the temple turn away from the light
      patch(flat(s * b.head.rx * 0.93, mix(eyeY, M[1], 0.8)), 0.22 * h * PX, 0.55 * h * PY, shade, small ? 0.2 : 0.42);
    }
    // one side of the nose lies in shade, its ridge catches the light, and there is a shadow under its tip
    const nw = 0.13 * h; fill([flat(-0.05 * h, eyeY + 0.03 * h), flat(-0.055 * h, ny), flat(-nw * 1.35, ny - 0.07 * h), flat(-0.13 * h, mix(eyeY, ny, 0.55))], shade, { k: 0.5 });
    patch(flat(0, ny - 0.12 * h), nw * 1.45 * PX, 0.055 * h * PY, times(skin, 0.5), 0.85); patch(flat(0, M[1] - 0.17 * h), 0.17 * h * PX, 0.05 * h * PY, shade, 0.7); patch(flat(0, M[1] - 0.32 * h), 0.13 * h * PX, 0.07 * h * PY, light, 0.3);
    if (!woman && !small && r.face.beard.kind === "none") patch(flat(0, M[1] - 0.12 * h), 0.62 * h * PX, 0.36 * h * PY, times(skin, 0.62), 0.22);
    // ───── what moves on it ─────
    let white: Q[] = [];
    for (const m of marks as Mark[]) {
      const p = m.pts.map(on), half = Math.max(0.56, ((m.w ?? 0) / 2) * PY);
      if (m.what === "white") {
        white = p; const n = p.length, up = Array.from({ length: n / 2 + 1 }, (_, i) => p[i % n]), low = Array.from({ length: n / 2 + 1 }, (_, i) => p[(i + n / 2) % n]);
        fill(p, [236, 227, 210]); fill(p.map((q, i) => (i <= n / 2 ? q : { x: q.x, y: mix(q.y, up[n - i]?.y ?? q.y, 0.72) })), [188, 178, 168], { k: 0.7 }); // (the lid's own shadow on the eyeball)
        stroke(low, 0.6, times(skin, 0.52), { k: 0.8 }); stroke(up, woman ? 1.25 : 0.95, ink, { thin: 0.35 });
        // the fold above it
        const top = Math.max(...p.map((q) => q.y)), mid = p.reduce((a, q) => a + q.y, 0) / n; stroke(up.map((q) => ({ x: q.x, y: q.y + (top - mid) * 0.55 + 1.1 })), 0.56, times(skin, 0.55), { k: 0.6 });
        // a woman's lashes run out past the corner
        if (woman) { const s = m.id.includes("-") ? 0 : n / 2, q = s ? p[0] : p[n / 2], d = s ? 1 : -1; stroke([q, { x: q.x + d * 2.2, y: q.y + 1.6 }], 0.6, ink); }
      } else if (m.what === "pupil") {
        const c = rgb(look.tint(m.color, "set")), cx = p.reduce((a, q) => a + q.x, 0) / p.length, cy = p.reduce((a, q) => a + q.y, 0) / p.length, eye = white.length ? white : p;
        fill(p.map((q) => ({ x: cx + (q.x - cx) * 1.14, y: cy + (q.y - cy) * 1.14 })), times(blend(c, [96, 58, 34], 0.35), 0.72), { within: eye }); fill(p.map((q) => ({ x: cx + (q.x - cx) * 0.62, y: cy + (q.y - cy) * 0.62 })), [18, 12, 14], { within: eye });
      } else if (m.what === "glint") { const cx = p.reduce((a, q) => a + q.x, 0) / p.length, cy = p.reduce((a, q) => a + q.y, 0) / p.length; for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) dot(Math.floor(cx) + dx, Math.floor(cy) + dy, [255, 252, 244], 1); }
      else if (m.what === "lid" && m.closed) { fill(p, times(skin, 0.84)); stroke([p[0], p[p.length - 1]], woman ? 1.25 : 1, ink); }
      else if (m.what === "lid") stroke(p, half, /^eye/.test(m.id) ? ink : shade, { k: /^eye/.test(m.id) ? 1 : 0.75, thin: 0.3 });
      else if (m.what === "brow") { const c = rgb(look.tint(m.color, "cloth")); stroke(p, Math.max(woman || small ? 0.95 : 1.5, half * 1.05), c, { thin: 0.45 }); stroke(p.map((q) => ({ x: q.x, y: q.y - 0.8 })), 0.56, times(c, 0.6), { k: 0.6 }); }
      else if (m.what === "teeth") fill(p, [240, 231, 212]);
      else if (m.what === "tear") { fill(p, [150, 206, 244]); stroke([...p, p[0]], 0.56, times(skin, 0.6), { k: 0.6 }); }
      else if (m.what === "tongue") fill(p, [176, 70, 76], { within: white });
      else if (m.what === "mouth") {
        const lip = blend(skin, woman ? [158, 34, 40] : [138, 40, 36], woman ? 0.55 : small ? 0.42 : 0.34), full = (K?.lips ?? 1) * (woman ? 1.15 : 0.95);
        if (m.closed) {
          const top = p.slice(0, 9), low = p.slice(8); stroke(low, 1.9 * full, blend(lip, light, 0.18)); stroke(top.map((q) => ({ x: q.x, y: q.y + 0.6 })), 1.35 * full, times(lip, 0.82)); fill(p, [52, 16, 20]); white = p;
          const xs = top.map((q) => q.x), x0 = Math.min(...xs), x1 = Math.max(...xs), deep = Math.max(...top.map((q) => q.y)) - Math.min(...low.map((q) => q.y));
          if (deep > 3.4 && f.face.mood !== "shock") box(p, 0, (x, y) => { if (!inside(p, x + 0.5, y + 0.5) || x < x0 + 1.6 || x > x1 - 2.6) return; const i = clamp(((x + 0.5 - x0) / (x1 - x0)) * 8, 0, 7.99), a = top[0].x < top[8].x ? top : [...top].reverse(), t = mix(a[Math.floor(i)].y, a[Math.floor(i) + 1].y, i % 1); if (y + 0.5 > t - Math.min(2.2, deep * 0.32)) dot(x, y, [238, 230, 212], 1); });
        } else {
          const k = 0.09 * h * PY * full, bow = p.map((q, i) => { const u = i / 4 - 1; return { x: q.x, y: q.y + k * 0.62 * (1 - u * u) * (Math.abs(u) < 0.13 ? 0.72 : 1) }; }), low = p.map((q, i) => { const u = i / 4 - 1; return { x: q.x, y: q.y - k * 0.85 * (1 - u ** 4) }; });
          fill([...p, ...[...bow].reverse()], times(lip, 0.84)); fill([...p, ...[...low].reverse()], blend(lip, light, 0.25)); stroke(p, 0.62, blend(times(lip, 0.42), ink, 0.35), { thin: 0.2 });
          // the corners say what the mouth means
          for (const q of [p[0], p[p.length - 1]]) dot(Math.floor(q.x), Math.floor(q.y), ink, 0.8);
        }
      }
    }
    tex.needsUpdate = true;
  };
  return { mesh, set };
}
