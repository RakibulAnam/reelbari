import * as THREE from "three";
import { at, faceMarks, type Frame, type Mark, type P3 } from "../../recipe";
import type { Face3 } from "../face3";
import type { Look3 } from "../look3";
import { glows } from "./cast";
import { paintable, paintedFace } from "./paintedface";

/**
 * A person's face is one painted picture on the skin of the head (paintedface.ts). Beaks, muzzles, kettles and whatever
 * burns in a spirit's head are here: a face painted in big dots. recipe/face.ts says where eyes, brows and mouth lie on the head; here each of them is
 * filled in on a grid of square dots that belongs to the head, so the dots turn and lean with it as a painted texture
 * does, whatever kind of head it is. Painted again for every held pose; a few hundred triangles.
 */
type V = [number, number, number];
const sub = (a: P3, b: P3): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: P3, b: P3): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: P3): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
type Flat = { u: number; v: number; d: number }[];
const inside = (p: Flat, x: number, y: number) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i].v > y !== p[j].v > y && x < ((p[j].u - p[i].u) * (y - p[i].v)) / (p[j].v - p[i].v) + p[i].u) c = !c; return c; };
const near = (p: Flat, x: number, y: number) => { let m = Infinity; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], dx = b.u - a.u, dy = b.v - a.v, t = Math.max(0, Math.min(1, ((x - a.u) * dx + (y - a.v) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(a.u + dx * t - x, a.v + dy * t - y)); } return m; };

export function face(look: Look3, paintOn: THREE.Material, paper: (t: THREE.Texture) => THREE.Material): Face3 {
  const root = new THREE.Group(), mesh = new THREE.Mesh(new THREE.BufferGeometry(), paintOn); mesh.frustumCulled = false; root.add(mesh);
  const col = new THREE.Color(); let one: ReturnType<typeof paintedFace> | null = null;
  const set = (f: Frame) => {
    const whole = paintable(f.body) && !glows(f.body.recipe) && !f.body.recipe.state?.some((q) => q.startsWith("possessed:")); if (one) one.mesh.visible = whole;
    if (whole) { if (!one) { one = paintedFace(look, paper); root.add(one.mesh); } mesh.visible = false; one.set(f); return; }
    // a black line for a mouth is a moustache at this size: lips are the skin gone red, redder on women and children
    const r0 = f.body.recipe, lip = `#${new THREE.Color(look.tint(r0.colors.skin, "skin")).lerp(new THREE.Color("#8a1420"), /\b(?:woman|girl|mother|wife|granny|grandmother|aunt|child|boy|kid|sister|daughter)\b/i.test(JSON.stringify(r0).slice(0, 400)) || f.body.H < 0.86 ? 0.72 : 0.55).multiplyScalar(0.8).getHexString()}`;
    const P: number[] = [], N: number[] = [], C: number[] = [], h = f.body.head.h, s = 0.088 * h, up = f.bones.head.y, skin = look.tint(f.body.recipe.colors.skin, "skin");
    const base = new Map<string, { c: P3; n: V }>(); let layer = 0;
    const paint = (m: Mark, color: string, o: { fat?: number; /** shines by itself */ bright?: number; test?: (x: number, y: number, p: Flat) => boolean } = {}) => {
      // everything of one eye is painted on that eye's own grid
      const id = /^eye-?\d/.exec(m.id)?.[0] ?? m.id, b = base.get(id) ?? { c: m.c, n: unit(m.n) }; base.set(id, b);
      const n = b.n, U = unit(cross(up, n)), W = cross(n, U), p: Flat = m.pts.map((q) => { const d = sub(q, b.c); return { u: dot(d, U), v: dot(d, W), d: dot(d, n) }; }), us = p.map((q) => q.u), vs = p.map((q) => q.v), half = Math.max(o.fat ?? (m.w ?? 0) / 2, 0.52 * s);
      const x0 = Math.floor(Math.min(...us) / s) - 1, x1 = Math.ceil(Math.max(...us) / s) + 1, y0 = Math.floor(Math.min(...vs) / s) - 1, y1 = Math.ceil(Math.max(...vs) / s) + 1, lift = (0.016 + 0.007 * layer++) * h;
      // eyes and mouths are laid round the head, or their outer half would stand off the cheek
      const bend = /^(eye|mouth)/.test(id) ? 0.4 / f.body.head.rx : 0, deep = (x: number, y: number) => { let a = 0, w = 0; for (const q of p) { const k = 1 / ((q.u - x) ** 2 + (q.v - y) ** 2 + 1e-7); a += q.d * k; w += k; } return a / w + lift - bend * (x * x + y * y); };
      const on = (x: number, y: number) => (o.test ? o.test(x, y, p) : m.closed ? inside(p, x, y) : near(p, x, y) <= half), put = (x: number, y: number): V => { const d = deep(x, y); return [0, 1, 2].map((i) => b.c[i] + U[i] * x + W[i] * y + n[i] * d) as V; };
      col.set(color).multiplyScalar(o.bright ?? 1); let any = false;
      const quad = (a: number, e: number, y: number) => { any = true; const q = [put(a * s, y * s), put(e * s, y * s), put(e * s, (y + 1) * s), put(a * s, (y + 1) * s)], X = (a + e) * s * bend, Y = (2 * y + 1) * s * bend, N0 = [0, 1, 2].map((i) => n[i] + U[i] * X * 1.6 + W[i] * Y * 1.6); for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...q[i]); N.push(...N0); C.push(col.r, col.g, col.b); } };
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (!on((x + 0.5) * s, (y + 0.5) * s)) continue; let e = x + 1; while (e <= x1 && e - x < 3 && on((e + 0.5) * s, (y + 0.5) * s)) e++; quad(x, e, y); x = e - 1; }
      // too small for the grid: one dot all the same
      if (!any) { const cu = us.reduce((a, q) => a + q, 0) / us.length, cv = vs.reduce((a, q) => a + q, 0) / vs.length; quad(Math.floor(cu / s), Math.floor(cu / s) + 1, Math.floor(cv / s)); }
    };
    const dark = `#${new THREE.Color(skin).multiplyScalar(0.42).getHexString()}`, marks = faceMarks(f), glasses = f.body.parts.some((p) => p.what === "glasses"), glow = glows(f.body.recipe);
    // a nose has the colour of the face round it: the shade under it makes it stand out
    const nose = f.body.recipe.face.nose, hd = f.body.head;
    if (/^(button|small|wide|long)$/.test(nose.kind) && !hd.onBody) { const y = (nose.y - nose.size * 0.62) * h, w = nose.size * h * 0.55, z = hd.rz * Math.sqrt(Math.max(0.2, 1 - (y / h) ** 2)), P0 = (x: number) => at(f.bones.head, [x, y, z]); paint({ id: "nose", what: "brow", pts: [P0(w), P0(-w)], closed: false, w: 0.01, color: dark, n: f.bones.head.z, c: P0(0) }, `#${new THREE.Color(skin).multiplyScalar(0.55).getHexString()}`); }
    for (const m of marks) {
      if (m.what === "white") {
        // the socket first: a darker rim above and below, or a pale eye is lost on a pale face
        if (!glasses) paint(m, dark, { test: (x, y, p) => inside(p, x, y - s) || inside(p, x, y + s * 0.6) }); paint(m, glow ? "#ffd23c" : "#f4eee0", { bright: glow ? 2.6 : 1, test: (x, y, p) => inside(p, x * 1.14, y * 1.06) });
      } else if (m.what === "pupil") {
        // square, as the dots are: a round one of four dots turns into a cross
        paint(m, look.tint(m.color, "set"), { test: (x, y, p) => { const a = p.map((q) => q.u), b = p.map((q) => q.v); return x > Math.min(...a) - s * 0.1 && x < Math.max(...a) + s * 0.1 && y > Math.min(...b) - s * 0.1 && y < Math.max(...b) + s * 0.1; } });
      } else if (m.what === "lid") paint(m, m.closed ? `#${new THREE.Color(skin).multiplyScalar(0.72).getHexString()}` : look.tint(m.color, "set"));
      else if (m.what === "glint") paint(m, "#ffffff");
      else if (m.what === "brow") paint(m, look.tint(m.color, "cloth"), { fat: Math.max(0.7 * s, (m.w ?? 0) * 0.6) });
      else if (m.what === "teeth") paint(m, "#f6efdf");
      else if (m.what === "mouth" && m.closed && m.id !== "beak") {
        paint(m, "#3a1216");
        // a row of teeth under the upper lip of a wide mouth
        const top = m.pts.slice(0, 9), wide = Math.hypot(...sub(top[8], top[0])); if (f.face.open > 0.3 && f.face.mood !== "shock" && wide > 4 * s) paint({ ...m, id: "mouth", pts: top, closed: false }, "#f6efdf", { test: (x, y, p) => { const e = p.reduce((a, q) => (Math.abs(q.u - x) < Math.abs(a.u - x) ? q : a)); return Math.abs(x) < wide / 2 - s && y < e.v && y > e.v - s * 1.1; } });
      } else if (m.what === "mouth" && m.id !== "beak") {
        // and it sits a dot and a half lower, clear of the nose and of a moustache
        const dy = -0.13 * h, mv = (q: P3): P3 => [q[0] + up[0] * dy, q[1] + up[1] * dy, q[2] + up[2] * dy]; paint({ ...m, pts: m.pts.map(mv), c: mv(m.c) }, lip);
      } else paint(m, m.what === "tongue" ? "#c8505a" : look.tint(m.color, "set"));
    }
    mesh.visible = P.length > 0; mesh.geometry.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); mesh.geometry = g;
  };
  return { root, set };
}
