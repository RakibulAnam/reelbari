import * as THREE from "three";
import type { ClayOwn } from "../../../lib/looks/direction/own/clay";
import type { Worldly } from "../../stage/carry";
import type { ShotFrame } from "../../stage/shotframe";
import { strengthAt } from "../../world";
import type { Machined } from "../../world/kits/stage";
import { flameOf, puffsOf } from "../../world/kits/view";
import type { Look3 } from "../look3";
import { D0, METRE, at, before, type Eye } from "../space3";
import { egg, lathe } from "./shapes";
import { lampAt, POOL } from "./table";

/**
 * SMOKE, FIRE, RAIN AND WIND AS A PUPPET FILM MAKES THEM: smoke is cotton wool pulled apart, on wires from above; a flame is a piece of
 * kneaded clay, red at its tips and yellow at its foot, and four of them are swapped for each other; rain is beads on threads, and
 * small crowns of clay where they land; wind is a rolled curl that goes by with a few leaves. All pieces of one kind are one thing to
 * draw, however many there are. Everything from the frame alone.
 */
type V3 = [number, number, number];
const M = METRE, r = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), soft = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); }, wrap = (v: number, n: number) => ((v % n) + n) % n;
const paint = (g: THREE.BufferGeometry, col: (x: number, y: number, z: number) => string, gloss = 0) => { const p = g.getAttribute("position"), c = new Float32Array(p.count * 3), k = new THREE.Color(); for (let i = 0; i < p.count; i++) { k.set(col(p.getX(i), p.getY(i), p.getZ(i))); c.set([k.r, k.g, k.b], i * 3); } g.setAttribute("color", new THREE.BufferAttribute(c, 3)); if (gloss) g.setAttribute("aGloss", new THREE.BufferAttribute(new Float32Array(p.count).fill(gloss), 1)); return g; };
const mixed = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), clamp(t)).getHexString()}`;
/** several forms as one (all of them with an index, and the same attributes) */
function join(l: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), idx: number[] = []; let n = 0; for (const q of l) { const i = q.getIndex()!; for (let k = 0; k < i.count; k++) idx.push(i.getX(k) + n); n += q.getAttribute("position").count; }
  for (const name of ["position", "normal", "color", "aGloss"]) { if (!l[0].getAttribute(name)) continue; const s = l[0].getAttribute(name).itemSize, out = new Float32Array(n * s); let o = 0; for (const q of l) { const a = q.getAttribute(name); out.set(a.array as Float32Array, o); o += a.array.length; } g.setAttribute(name, new THREE.BufferAttribute(out, s)); }
  g.setIndex(idx); return g;
}
function tuft(seed: number, lite: boolean): THREE.BufferGeometry {
  const g = egg(1, 0.8, 0.86, lite ? 10 : 22), p = g.getAttribute("position"), v = new THREE.Vector3();
  // pulled out here, pushed in there: no ball is left in it
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + 0.26 * Math.sin(v.x * 3.1 + seed * 2.1) * Math.cos(v.y * 3.7 + seed) + 0.17 * Math.sin(v.z * 6.3 + v.x * 5.1 + seed * 5) + 0.09 * Math.sin(v.y * 13 + v.x * 11 + seed); p.setXYZ(i, v.x * k, v.y * k, v.z * k); }
  g.computeVertexNormals(); return paint(g, () => "#ffffff");
}
/** one flame of five licks, 1 wide and 1 high */
function flame(seed: number, lite: boolean): THREE.BufferGeometry {
  const lick = (x: number, z: number, w: number, h: number, ph: number, foot: string, tip: string) => { const g = lathe([[0.5, 0], [0.86, 0.09], [1, 0.24], [0.84, 0.44], [0.55, 0.65], [0.24, 0.85], [0.05, 1]], lite ? 6 : 10, w, w * 0.62), p = g.getAttribute("position"); for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + x * (1 - y * 0.25) + Math.sin(y * 3.6 + ph) * 0.13 * y); p.setY(i, y * h); p.setZ(i, p.getZ(i) + z); } g.computeVertexNormals(); return paint(g, (_x, y) => mixed(foot, tip, (y / h - 0.1) * 1.25)); };
  const R = (k: number) => r(seed + 1, k), out: THREE.BufferGeometry[] = []; for (const [i, x] of [0, -0.27, 0.28, -0.42, 0.43].entries()) out.push(lick(x, -0.06 * i, 0.2 - 0.02 * i, [1, 0.74, 0.8, 0.44, 0.5][i] * (0.86 + 0.28 * R(i)), R(i + 9) * 6, "#ff9d2e", i ? "#d63a22" : "#e8502a"));
  for (const [i, x] of [0.02, -0.2, 0.22].entries()) out.push(lick(x, 0.13, 0.14, [0.6, 0.4, 0.44][i] * (0.85 + 0.3 * R(i + 20)), R(i + 30) * 6, "#ffe79a", "#ff9a28")); return join(out);
}
const drop = (lite: boolean) => paint(lathe([[0.3, 0], [0.85, 0.14], [1, 0.3], [0.7, 0.55], [0.3, 0.8], [0.06, 1]], lite ? 5 : 8, 0.26, 0.26), () => "#a9d6f4", 1);
const thread = () => paint(lathe([[1, 0], [1, 1]], 4), () => "#c4d6e4", 0.6);
function crown(): THREE.BufferGeometry { const l: THREE.BufferGeometry[] = [paint(new THREE.TorusGeometry(1, 0.13, 5, 14).rotateX(Math.PI / 2), () => "#cfe6f6", 1)]; for (let i = 0; i < 6; i++) { const a = i * 1.047, g = egg(0.13, 0.3, 0.13, 5); g.translate(Math.cos(a) * 1.05, 0.34 + 0.16 * (i % 2), Math.sin(a) * 1.05); l.push(paint(g, () => "#dff0fb", 1)); } return join(l); }
/** a wind as one draws it with a roll of clay: a long wave that ends in a curl */
function curl(lite: boolean): THREE.BufferGeometry {
  const P: THREE.Vector3[] = []; for (let i = 0; i <= 10; i++) P.push(new THREE.Vector3(-3.4 + i * 0.36, Math.sin(i * 0.7) * 0.13, 0)); for (let i = 1; i <= 12; i++) { const a = -Math.PI / 2 + i * 0.52, q = 0.62 * (1 - i / 17); P.push(new THREE.Vector3(0.24 + Math.cos(a) * q, 0.62 + Math.sin(a) * q, i * 0.012)); }
  return paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), lite ? 26 : 60, 0.062, lite ? 4 : 7, false), () => "#e9eef2");
}
const leaf = () => paint(egg(0.2, 0.035, 0.1, 6), () => "#b98a35"), clod = () => paint(egg(0.62, 0.5, 0.56, 7), () => "#ffffff"), roll = (lite: boolean) => paint(lathe([[0.86, 0], [1, 0.04], [0.95, 0.35], [1.04, 0.7], [1, 0.96], [0.8, 1]], lite ? 6 : 9), () => "#ffffff");

// ───────────── all pieces of one kind in one go ─────────────
type Kind = "tuft0" | "tuft1" | "flame0" | "flame1" | "flame2" | "flame3" | "drop" | "thread" | "crown" | "curl" | "leaf" | "clod" | "roll";
const MOST: Record<string, number> = { drop: 170, thread: 50, crown: 24, clod: 60 };
const stock = new Map<string, THREE.InstancedMesh>(), cloth = new Map<string, THREE.Material>();
/** wool: threads that stand off its edge, light that comes through them; and a flame, lit from inside itself */
function stuff(look: Look3, what: "wool" | "fire"): THREE.Material {
  const had = cloth.get(what); if (had) return had; const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: what === "wool" ? 1 : 0.62 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, POOL); s.vertexShader = `varying vec3 vLp;\n${s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvLp=position;")}`;
    s.fragmentShader = `varying vec3 vLp;uniform vec4 uPoolK;\nfloat fh(vec3 p){return fract(sin(dot(floor(p),vec3(12.9898,78.233,37.719)))*43758.5453);}float fn(vec3 p){vec3 f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0.,1.);return mix(mix(mix(fh(p),fh(p+e.yxx),f.x),mix(fh(p+e.xyx),fh(p+e.yyx),f.x),f.y),mix(mix(fh(p+e.xxy),fh(p+e.yxy),f.x),mix(fh(p+e.xyy),fh(p+e.yyy),f.x),f.y),f.z);}\n` + (what === "wool"
      ? s.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        float fa=fn(vLp*vec3(5.,17.,7.)+3.),fb=fn(vLp*vec3(21.,8.,15.)),edge=abs(dot(normalize(vViewPosition),normal));if(edge<.5*fa*fb+.16*fb)discard;diffuseColor.rgb*=.72+.34*fa+.22*fb;normal=normalize(normal+(vec3(fa,fb,fa*fb)-.45)*.8);`)
        .replace("#include <opaque_fragment>", "outgoingLight+=diffuseColor.rgb*(1.-edge)*.3;outgoingLight*=mix(1.,.8,uPoolK.x);\n#include <opaque_fragment>")
      : s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*(.62+.2*fn(vLp*9.));"));
  };
  m.customProgramCacheKey = () => `clay-${what}`; cloth.set(what, m); return m;
}
class Pieces {
  private all = new Map<Kind, THREE.InstancedMesh>(); private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private c = new THREE.Color(); private p = new THREE.Vector3(); private s = new THREE.Vector3();
  readonly lite: boolean;
  constructor(private look: Look3, lite: boolean) { this.lite = lite; }
  /** room units; `rot` Euler angles or a turn */
  put(k: Kind, p: V3, s: number | V3, rot: V3 | THREE.Quaternion = [0, 0, 0], col = "#ffffff"): void {
    let o = this.all.get(k); if (!o) { const id = `${k}|${this.lite}`; o = stock.get(id); if (!o) { o = this.make(k); stock.set(id, o); } o.count = 0; this.all.set(k, o); }
    if (o.count >= (MOST[k] ?? 40)) return; const i = o.count++; this.s.set(...(typeof s === "number" ? [s, s, s] as V3 : s)); if (rot instanceof THREE.Quaternion) this.q.copy(rot); else this.q.setFromEuler(this.e.set(...rot)); o.setMatrixAt(i, this.m.compose(this.p.set(...p), this.q, this.s)); o.setColorAt(i, this.c.set(col));
  }
  private make(k: Kind): THREE.InstancedMesh {
    const n = Number(/\d$/.exec(k)?.[0] ?? 0), L = this.lite, g = k.startsWith("tuft") ? tuft(n + 1, L) : k.startsWith("flame") ? flame(n, L) : k === "drop" ? drop(L) : k === "thread" ? thread() : k === "crown" ? crown() : k === "curl" ? curl(L) : k === "leaf" ? leaf() : k === "clod" ? clod() : roll(L);
    if (/flame|clod|curl|roll/.test(k)) this.look.finish(g, { size: 0.4, kind: "small", seed: n + 5 }); const m = new THREE.InstancedMesh(g, k.startsWith("tuft") ? stuff(this.look, "wool") : k.startsWith("flame") ? stuff(this.look, "fire") : this.look.material("matte"), MOST[k] ?? 40); m.frustumCulled = false; m.castShadow = k === "clod" || k === "leaf"; m.receiveShadow = !k.startsWith("flame"); return m;
  }
  done(): THREE.Object3D[] { return [...this.all.values()].filter((o) => o.count).map((o) => { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; return o; }); }
}

const SMOKE = ["#6a6670", "#56535d", "#7c7882"], PUFF: Record<string, string> = { dust: "#cdb48c", steam: "#fbfaf6", smoke: "#a9a5a2" };
/** a fire with its foot at p (room units), `w` wide and `h` high; its smoke goes up a wire */
function fire(P: Pieces, p: V3, w: number, h: number, sec: number, seed: number, smokes: boolean): void {
  const step = Math.floor(sec * 8), n = w > 1.4 ? 3 : 1; for (let j = 0; j < n; j++) { const v = (step + j * 2 + seed) % 4, side = (step + j) % 2 ? 1 : -1, k = j ? 0.68 : 1; P.put(`flame${v}` as Kind, [p[0] + (j === 1 ? -0.4 : j ? 0.42 : 0) * w, p[1] - 0.04, p[2] + (j ? 0.12 : 0)], [w * k * side * 1.05, h * k * (0.9 + 0.18 * r(step, j + seed)), w * k * 0.9], [0, 0, (r(step, j + 5) - 0.5) * 0.16]); }
  if (smokes) { const m = P.lite ? 5 : 9; for (let j = 0; j < m; j++) { const u = wrap(sec * 0.22 + j / m, 1), q = w * (0.16 + 0.5 * u) * Math.min(1, (1 - u) / 0.22); if (q > 0.04) P.put(j % 2 ? "tuft1" : "tuft0", [p[0] + w * (0.22 * Math.sin(u * 7 + seed) + 0.55 * u * u), p[1] + h * 0.92 + u * Math.max(2.2, h * 1.7), p[2] - 0.2], [q * 1.1, q, q], [0, j, u * 2], mixed("#4a4650", "#8d8890", u)); } }
}

export type Around = { eye: Eye; ax: [THREE.Vector3, THREE.Vector3, THREE.Vector3]; /** the middle of the people, their feet */ mid: V3; /** the farthest of them from the lens */ far: number; outdoor: boolean };
export function matter(look: Look3, sf: ShotFrame, a: Around): THREE.Object3D[] {
  const { pl, p2 } = sf, now = (pl as Worldly).world, sec = pl.shotT * (p2.sec ?? 3), P = new Pieces(look, look.round.small <= 5), { eye } = a, own = (pl.shot as { own?: { clay?: ClayOwn } }).own?.clay, room = (q: readonly number[]): V3 => [q[0] * M, q[1] * M, q[2] * M - D0]; let blaze: { p: V3; k: number } | null = null;
  // ── what burns ──
  now?.forces.forEach(({ f }, i) => { if (f.kind !== "heat" || typeof f.from === "string" || !f.from) return; const on = strengthAt(f, now.sec); if (on < 0.03) return; const p = room(f.from), w = f.size * M * 1.25 * (0.5 + 0.5 * on), h = f.size * M * 1.7 * on; fire(P, p, w, h, now.sec, i, true); if (!blaze || w * on > blaze.k) blaze = { p: [p[0], p[1] + h * 0.5, p[2] + 1], k: w * on }; });
  for (const [i, v] of (pl.shot.vfx ?? []).entries()) {
    if (v.kind !== "fire" && v.kind !== "smoke" && v.kind !== "steam") continue; const t0 = v.t, len = Math.max(0.4 / (p2.sec ?? 3), v.d ?? 0.25), u = (pl.shotT - t0) / len; if (u < 0 || u > 1) continue; const on = soft(0, 0.15, u) * (1 - soft(0.82, 1, u)); if (on < 0.03) continue;
    const pc = pl.layout.placed.find((q) => q.id === v.from || q.thing === v.from), mk = pc && pl.layout.marks[pc.id], who = pl.actors.find((q) => q.who === v.from || q.held === v.from); let p: V3;
    if (who) { const d = sf.lens?.depthOf(who) ?? 30, q = at(who.x, who.y, d); p = [q[0] + who.face * 0.9, q[1] + 2.3 * who.scale, q[2] + 0.5]; } else if (pc && mk) p = at(mk.x, mk.y, pc.def.row === "wall" ? 37 : 30); else p = [a.mid[0], a.mid[1], a.mid[2] - 2];
    if (v.kind === "fire") { fire(P, p, 0.95 * on, 1.35 * on, sec, i, false); if (!blaze) blaze = { p: [p[0], p[1] + 0.8, p[2] + 0.8], k: 0.8 * on }; }
    else for (let j = 0; j < (P.lite ? 4 : 8); j++) { const w = wrap(sec * 0.4 + j / 8, 1), q = (0.16 + 0.42 * w) * Math.min(1, (1 - w) / 0.25) * on; if (q > 0.03) P.put(j % 2 ? "tuft1" : "tuft0", [p[0] + Math.sin(w * 6 + j) * 0.28 * (0.4 + w), p[1] + 0.2 + w * 2.3, p[2]], q, [0, j, w * 2], v.kind === "steam" ? PUFF.steam : SMOKE[j % 3]); }
  }
  for (const n of (pl as Machined).machines ?? []) for (const [j, g] of (n.m.gives ?? []).entries()) {
    if (g.kind === "fire") { const f = flameOf(n, g.at); if (!f || f.l < 0.05) continue; P.put(`flame${(Math.floor(sec * 8) + j) % 4}` as Kind, room(f.p), [f.r * M * 2.1, f.l * M, f.r * M * 2.1], new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...f.d).normalize())); continue; }
    const col = PUFF[g.kind]; if (col) puffsOf(n, g).forEach((q, i) => { const k = q.r * M * (1 - Math.max(0, q.age - 0.4) / 0.62); if (k > 0.03) P.put(i % 2 ? "tuft1" : "tuft0", room(q.at), [k * 1.15, k, k], [0, i * 1.3, i * 0.7], col); });
  }
  // ── smoke that hangs under the ceiling: over the heads, behind the people. (A lens that is up in it looks through what is near it) ──
  const l = now?.layers.find((q) => q.kind === "smoke" && q.y0 < 3.5); if (l && now) { const over = eye.eye[1] / M > l.y0, n = P.lite ? 16 : 34; for (let j = 0; j < n; j++) {
    const row = j % 3, x = wrap(j * 0.47 + now.sec * (0.13 + 0.05 * row), 7) - 3.5, y = l.y0 + 0.3 + row * 0.55 + 0.05 * Math.sin(now.sec * 1.3 + j), z = over ? -2.4 : -2.15 + 0.3 * r(j, 2) + (row === 2 ? 0.9 : 0), k = 0.44 + 0.22 * r(j, 3); if (y > 4.2) continue; const p = room([x, y, z]); if (over && before(eye, new THREE.Vector3(...p), a.ax)[2] < a.far + 1) continue;
    P.put(j % 2 ? "tuft1" : "tuft0", p, [k * M * 1.35, k * M * 0.86, k * M], [0, j, 0.3 * Math.sin(j)], SMOKE[row]); if (j % 6 === 0 && !P.lite) P.put("thread", [p[0], p[1], p[2]], [0.022, 8.8 - Math.min(8, p[1]), 0.022], [0, 0, 0], "#5a5450");
  } }
  // ── rain and snow on threads, crowns where the drops land ──
  const wx = pl.shot.weather, k = wx ? pl.weatherIntensity ?? 1 : 0, wind = now?.forces.find(({ f }) => f.kind === "wind" && strengthAt(f, now.sec) > 0.1)?.f, blow = wx === "wind" ? 2 : wind ? Math.max(1, wind.power ?? 1) : wx === "storm" ? 1 : 0, way = wind?.from === "right" ? -1 : 1;
  const dry = !(now && (now.medium.kind === "water" || now.border !== undefined && eye.eye[1] / M < now.border)); // (nothing falls under water)
  if (dry && a.outdoor && (wx === "rain" || wx === "storm" || wx === "snow") && k > 0.04) {
    const snow = wx === "snow", lean = way * (snow ? 0.02 : wx === "storm" ? 0.26 : 0.1), n = Math.round((P.lite ? 18 : 40) * k), tall = 17, foot = a.mid[1], q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI - lean)), up = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -lean));
    for (let i = 0; i < n; i++) {
      const X = a.mid[0] + (r(i, 1) - 0.5) * 19, Z = a.mid[2] + (r(i, 2) - 0.6) * 14, d = before(eye, new THREE.Vector3(X, foot + 3, Z), a.ax)[2]; if (d < Math.min(11, a.far * 0.7)) continue; P.put("thread", [X, foot, Z], [0.011, tall, 0.011], up);
      for (let j = 0; j < (snow ? 4 : 3); j++) { const y = tall - wrap(sec * (snow ? 2.2 : 15 + 5 * r(i, 3)) + j * (tall / 3) + r(i, 4) * tall, tall); P.put(snow ? (j % 2 ? "tuft1" : "tuft0") : "drop", [X + Math.sin(lean) * y, foot + Math.cos(lean) * y, Z], snow ? 0.13 : [0.34, 0.5, 0.34], snow ? [0, j, y] : q); }
    }
    if (!snow) for (let i = 0; i < (P.lite ? 6 : 14); i++) { const beat = sec * 2.6 + r(i, 7) * 9, u = wrap(beat, 1), c = Math.floor(beat), X = a.mid[0] + (r(i + c * 3, 8) - 0.5) * 12, Z = a.mid[2] + (r(i + c * 5, 9) - 0.45) * 8, s = 0.1 + 0.2 * u; P.put("crown", [X, foot + 0.03, Z], [s, s * (1.5 - 1.3 * u), s], [0, i, 0]); }
  }
  // ── wind: a rolled curl or two that go by, high and behind them, and leaves ──
  if (dry && blow && a.outdoor) { const n = Math.min(3, blow); for (let i = 0; i < n; i++) { const u = wrap(sec * 0.42 + i / n + 0.1, 1.35); if (u > 1) continue; const k2 = Math.min(1, u / 0.12, (1 - u) / 0.12); P.put("curl", [a.mid[0] + way * (-11 + 22 * u), a.mid[1] + 6.2 - i * 1.5 + 0.3 * Math.sin(sec * 3 + i), a.mid[2] - 3 - i], [way * 0.95 * k2, 0.95 * k2, 0.95 * k2], [0, 0, 0.05 * Math.sin(sec * 5 + i)]); }
    for (let i = 0; i < (P.lite ? 4 : 9); i++) { const u = wrap(sec * (0.5 + 0.2 * r(i, 1)) + r(i, 2), 1), X = a.mid[0] + way * (-9 + 18 * u); P.put("leaf", [X, a.mid[1] + 0.6 + 5.5 * r(i, 3) + 0.5 * Math.sin(u * 14 + i), a.mid[2] - 1.5 - 3 * r(i, 4)], 1, [sec * 7 + i, sec * 5, i], ["#d9a441", "#8aa04a", "#c4703a"][i % 3]); } }
  // ── the dam somebody speaks of: far behind them, it holds, it cracks, it goes ──
  const dam = own?.table?.find((q) => q.dam); if (dam && a.outdoor) breaks(P, a, sec - dam.t * (p2.sec ?? 3), now?.border ?? 0);
  if (lampAt.fire) { const b = blaze as { p: V3; k: number } | null; if (b) { lampAt.fire.position.set(...b.p); lampAt.fire.color.set("#ff9a3c"); lampAt.fire.intensity = 34 * Math.min(1.6, b.k) * (0.86 + 0.28 * r(Math.floor(sec * 12), 3)); } }
  return P.done();
}
/** a bank of earth across the back of the picture. u: seconds since it gave way (before that it holds, and trembles) */
function breaks(P: Pieces, a: Around, u: number, water: number): void {
  // (it stands in the place, not before the lens: from one picture to the next it stays where it was)
  const fwd = new THREE.Vector3(0, 0, -1), right = new THREE.Vector3(1, 0, 0), mid = new THREE.Vector3(a.mid[0], 0, a.mid[2] - 13), yaw = 0, H = 6.4, on = (x: number, y: number, d = 0): V3 => [mid.x + right.x * x - fwd.x * d, y, mid.z + right.z * x - fwd.z * d];
  const gap = 3.1, brown = ["#8b7f6c", "#7c705e", "#978a74"], grass = "#7f9447", turn = (rz: number, extra = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw + extra, rz, "YXZ")); const shake = u < 0 && u > -0.8 ? Math.sin(u * 90) * 0.05 : 0;
  // the bank left and right of the breach: rolls laid on each other, as one builds a wall of clay
  for (const s of [-1, 1]) for (let j = 0; j < 4; j++) { const y = 0.7 + j * 1.55, len = 17; P.put("roll", on(s * (gap + 0.5 * r(j, s + 2)), y), [0.98 - j * 0.06, len, 1.5 - j * 0.22], turn(-s * Math.PI / 2 + s * 0.02 * (j % 2 ? 1 : -1)), j === 3 ? grass : brown[(j + (s > 0 ? 1 : 0)) % 3]); }
  // what stood between them, whole until it goes, then in pieces on its way down
  const N = P.lite ? 12 : 24; for (let i = 0; i < N; i++) { const c = i % 6, row = Math.floor(i / 6), x = (c - 2.5) * 1.12, y0 = 0.7 + row * (P.lite ? 3 : 1.55), t = Math.max(0, u - 0.12 * r(i, 1) - row * 0.03), fly = [(r(i, 2) - 0.5) * 7, 3 + 5 * r(i, 3), 5 + 6 * r(i, 4)], y = y0 + fly[1] * t - 13 * t * t; if (t > 0 && y < water * M - 0.6) continue; P.put("clod", on(x + fly[0] * t + shake, y, fly[2] * t), t > 0 ? 1.15 : [1.25, P.lite ? 3.2 : 1.7, 1.5], turn(t * (r(i, 5) - 0.5) * 9, t * 4), brown[i % 3]); }
  if (u <= 0) return;
  // and the water behind it: tongues of wet clay that pour through, foam of wool at their foot
  const pour = soft(0, 0.55, u); for (let j = 0; j < 6; j++) { const x = (j - 2.5) * 1.02, top = H * (0.8 - 0.05 * Math.abs(j - 2.5)); P.put("roll", on(x, top, 0.3 + 0.2 * Math.sin(u * 5 + j * 2)), [0.86 + 0.08 * Math.sin(u * 9 + j * 2.1), Math.max(0.2, top * 1.15 * pour), 0.5], turn(Math.PI + 0.05 * Math.sin(u * 6 + j)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.34, 0, 0))), ["#9b7c58", "#a98c68", "#e6d8ba", "#94744f", "#b29672", "#a08058"][j]); }
  for (let j = 0; j < (P.lite ? 7 : 14); j++) { const s = pour * (0.55 + 0.5 * r(j, 6)); P.put(j % 2 ? "tuft1" : "tuft0", on((r(j, 7) - 0.5) * 9, water * M + 0.25 + 0.5 * Math.abs(Math.sin(u * 7 + j * 1.9)), 2.4 + 2 * r(j, 8)), [s * 1.3, s * 0.8, s], [0, j, 0], "#efe2c6"); }
}
