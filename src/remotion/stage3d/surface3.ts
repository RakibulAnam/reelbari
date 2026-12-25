import * as THREE from "three";
import { shade } from "../place/light";
import type { WorldSurface } from "../world/types";
import { breakerLine, heightAt } from "../world/surface";
import type { Look3, Surface } from "./look3";
import { D0, METRE } from "./space3";

/**
 * GROUND AS ONE PIECE. A brick street made of bricks was 1.4 million triangles; here it is one slab of the look's own
 * ground with the joints worked out where they are seen: every brick has its own tone, its round edges take the light, and
 * far away the joints melt into the mean colour instead of flickering. And ground that has a shape or moves (the sea, a
 * breaker, dunes, a slope: world/types.ts): one net whose heights come from world/surface.ts, so 2D and 3D have the same wave.
 */
export type Paving = "tiles" | "planks" | "bricks" | "plain";
/** how long and how deep one is, in room units */
const STONE: Record<Exclude<Paving, "plain">, [number, number]> = { planks: [5.2, 0.92], bricks: [1.5, 0.78], tiles: [1.7, 1.7] };

// ───────────── joints ─────────────
const PAVE = /* glsl */`varying vec3 vLay;varying float vUpw;
float layR(vec2 c){uvec2 p=uvec2(ivec2(c)+8192)*uvec2(1597334673u,3812015801u);uint n=(p.x^p.y)*1597334673u;n^=n>>15;return float(n&65535u)/65535.;}
`;
/** the look's ground with joints; x0, z1: where the first stone lies */
const paved = new Map<string, THREE.Material>();
function pavedGround(look: Look3, kind: Exclude<Paving, "plain">, x0: number, z1: number): THREE.Material {
  const base = look.material("ground") as THREE.MeshStandardMaterial, key = `${look.id}|pave|${kind}|${x0}|${z1}`, had = paved.get(key); if (had) return had;
  const m = base.clone(), was = base.onBeforeCompile, wasKey = base.customProgramCacheKey(), [w, d] = STONE[kind], f = (v: number) => v.toFixed(3), dots = look.dots ?? (look.eyes === "flat" ? 15 : 0);
  m.onBeforeCompile = (s, r) => {
    was.call(m, s, r);
    s.vertexShader = `varying vec3 vLay;varying float vUpw;\n${s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvLay=position;vUpw=normal.y;")}`;
    s.fragmentShader = PAVE + s.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 lyO=vec2(0.);
        if(vUpw>.4){vec2 lyP=vLay.xz;float lyW=max(max(fwidth(lyP.x),fwidth(lyP.y)),.0001);${dots ? `lyP=(floor(lyP*${f(dots)})+.5)/${f(dots)};` : ""}
          vec2 S=vec2(${f(w)},${f(d)}),q=vec2(lyP.x-(${f(x0)}),${f(z1)}-lyP.y)/S;float row=floor(q.y);${kind === "tiles" ? "" : "q.x+=.5*mod(row,2.);"}
          vec2 c=vec2(floor(q.x),row);float r1=layR(c),r2=layR(c+37.);vec2 p=(fract(q)-.5)*S;p+=vec2(sin(lyP.y*2.7+r1*6.),sin(lyP.x*2.1+r2*6.))*.022;
          vec2 h=S*.5-.04-vec2(r1,r2)*.02,e=max(abs(p)-h+.15,0.);float l=length(e),lod=smoothstep(.05,.42,lyW);
          float top=mix(1.-smoothstep(.13-lyW*.5,.16+lyW*.5,l),${kind === "planks" ? ".9" : ".83"},lod),tone=1.+(r1-.5)*.3;
          ${kind === "tiles" ? "tone*=mix(1.,.74,mod(c.x+c.y,2.));" : ""}
          diffuseColor.rgb*=mix(.36,mix(tone,${kind === "tiles" ? ".87" : "1."},smoothstep(.5,1.8,lyW)),top);
          lyO=(e/.15*smoothstep(.2,1.,l/.15)*sign(p)*.85+(vec2(r2,r1)-.5)*.07)*vec2(1.,-1.)*(1.-lod);
          ${dots ? "diffuseColor.rgb*=1.-dot(lyO,vec2(.2,.16));" : ""}}`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal=normalize(normal+mat3(viewMatrix)*vec3(lyO.x,0.,lyO.y));");
  };
  m.customProgramCacheKey = () => `${wasKey}|${key}`;
  paved.set(key, m); return m;
}
/** a floor from x0 to x1 and from z0 (far) to z1 (near), its top just over 0; `cell`: how far apart its points are */
export function laid(look: Look3, kind: Exclude<Paving, "plain">, col: string, seed: number, x0: number, x1: number, z0: number, z1: number, cell = 1.4): THREE.Mesh {
  const n = (l: number) => Math.max(1, Math.min(72, Math.round(l / cell))), g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, n(x1 - x0), n(z1 - z0)).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0.01, (z0 + z1) / 2);
  return grounded(look, g, col, pavedGround(look, kind, x0, z1), seed);
}
/** a form of one colour with the look's last hand on it */
export function grounded(look: Look3, g: THREE.BufferGeometry, col: string, mat: THREE.Material, seed: number, size = 1): THREE.Mesh {
  const c = new THREE.Color(look.tint(col, "set")), n = g.getAttribute("position").count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3)); g.deleteAttribute("uv"); const m = new THREE.Mesh(look.finish(g, { size, kind: "part", seed }), mat); m.receiveShadow = true; return m;
}

// ───────────── ground with a shape ─────────────
export const MAT: Record<string, [Surface, string]> = { water: ["water", "#3f9cc4"], sea: ["water", "#2f86b8"], sand: ["ground", "#e6c27e"], snow: ["ground", "#eef2fa"], ice: ["water", "#cfe6f2"], rock: ["ground", "#8f8a90"], grass: ["ground", "#7fae4e"], earth: ["ground", "#b98a54"], wood: ["ground", "#a5703a"], concrete: ["ground", "#b3aa9e"], metal: ["metal", "#9aa4b0"], mud: ["ground", "#8a6a48"], lava: ["glow", "#ff7a2a"] };
/** which surfaces are drawn as a net: the others (a wall, a rope, a deck) are things and belong to the set */
export const netted = (s: WorldSurface): boolean => !s.id.startsWith("piece.") && /^(?:waves|breaker|dunes|slope|steps|bounce)$/.test(s.kind);
export type Net = { mesh: THREE.Mesh; /** its shape at `sec` seconds into the shot */ at: (s: WorldSurface, sec: number) => void };
/**
 * The net of one surface, made once and moved for every pose. `half`: half its width, `far`/`near`: how far it reaches away
 * from the play line and towards us (metres). Styles give the material and what they lay on it; the shape is never theirs.
 */
export function surfaceNet(look: Look3, s: WorldSurface, o: { half?: number; far?: number; near?: number; nx?: number; nz?: number; col?: string; mat?: THREE.Material } = {}): Net {
  if (s.kind === "breaker") return breakerNet(look, s, o); const [kind, own] = MAT[s.mat] ?? MAT.earth, half = o.half ?? 20, far = o.far ?? 19, near = o.near ?? 11, flat = s.kind === "slope" || s.kind === "steps", nx = o.nx ?? 72, nz = o.nz ?? (flat ? 12 : 56), W = nx + 1, H = nz + 1;
  // (close together where people are, wide apart at the far edge)
  const X = Array.from({ length: W }, (_, i) => { const u = (i / nx) * 2 - 1; return half * u * (0.55 + 0.45 * u * u); }), Z = Array.from({ length: H }, (_, j) => -far + (far + near) * (1 - Math.pow(1 - j / nz, 1.35)));
  const g = new THREE.BufferGeometry(), P = new Float32Array(W * H * 3), N = new Float32Array(W * H * 3), idx: number[] = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = (j * W + i) * 3; P[k] = X[i] * METRE; P[k + 2] = Z[j] * METRE - D0; N[k + 1] = 1; if (i < nx && j < nz) { const a = j * W + i; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); } }
  g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setIndex(idx);
  const col = o.col ?? own, mesh = grounded(look, g, col, o.mat ?? look.material(kind), 7, 1.4), pos = mesh.geometry.getAttribute("position") as THREE.BufferAttribute, nor = mesh.geometry.getAttribute("normal") as THREE.BufferAttribute, C = mesh.geometry.getAttribute("color") as THREE.BufferAttribute, wet = kind === "water" && s.kind !== "slope";
  mesh.frustumCulled = false; mesh.castShadow = s.kind === "dunes"; const low = new THREE.Color(look.tint(shade(col, -0.22), "set")), mid = new THREE.Color(look.tint(col, "set")), foam = new THREE.Color(look.tint("#eef8fa", "set")), c = new THREE.Color(), Y = new Float32Array(W * H);
  const at = (w: WorldSurface, sec: number) => {
    const A = Math.max(0.05, w.A ?? 0.5); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const y = heightAt(w, X[i], Z[j], sec); Y[j * W + i] = Number.isFinite(y) ? y : 0; }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, i0 = Math.max(0, i - 1), i1 = Math.min(nx, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nz, j + 1), dx = (Y[j * W + i1] - Y[j * W + i0]) / (X[i1] - X[i0]), dz = (Y[j1 * W + i] - Y[j0 * W + i]) / (Z[j1] - Z[j0]), l = Math.hypot(dx, 1, dz);
      pos.setXYZ(k, X[i] * METRE, Y[k] * METRE + 0.03, Z[j] * METRE - D0); nor.setXYZ(k, -dx / l, 1 / l, -dz / l);
      if (wet) { const u = Math.max(0, Math.min(1, 0.5 + Y[k] / (2 * A))), steep = Math.max(0, Math.min(1, (Math.hypot(dx, dz) - 0.38) / 0.4)), crest = Math.max(0, (u - 0.86) / 0.14) * 0.55; c.copy(low).lerp(mid, u).lerp(foam, Math.min(0.9, steep * 0.7 * u + crest)); C.setXYZ(k, c.r, c.g, c.b); }
    }
    pos.needsUpdate = nor.needsUpdate = true; if (wet) C.needsUpdate = true;
  };
  at(s, 0); return { mesh, at };
}

/** a wave that breaks is no height field, its lip hangs over: its outline (world/surface.ts) drawn out along z, flat water to both sides */
function breakerNet(look: Look3, s: WorldSurface, o: { half?: number; far?: number; near?: number; nz?: number; col?: string; mat?: THREE.Material }): Net {
  const [, own] = MAT[s.mat] ?? MAT.water, half = o.half ?? 24, far = o.far ?? 19, near = o.near ?? 11, nz = o.nz ?? 44, n = breakerLine(s, 0, 0).length, W = n + 2, col = o.col ?? own, base = o.mat ?? look.material("water"), g = new THREE.BufferGeometry(), idx: number[] = [];
  const Z = Array.from({ length: nz + 1 }, (_, j) => -far + (far + near) * (1 - Math.pow(1 - j / nz, 1.35))), P = new Float32Array(W * (nz + 1) * 3), N = new Float32Array(P.length); for (let i = 1; i < N.length; i += 3) N[i] = 1;
  const flip = (s.dir ?? 1) < 0; for (let j = 0; j < nz; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; if (flip) idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); else idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
  g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setIndex(idx);
  const mat = twoSided(base as THREE.MeshStandardMaterial), mesh = grounded(look, g, col, mat, 7, 1.4), pos = mesh.geometry.getAttribute("position") as THREE.BufferAttribute, C = mesh.geometry.getAttribute("color") as THREE.BufferAttribute, low = new THREE.Color(look.tint(shade(col, -0.24), "set")), mid = new THREE.Color(look.tint(shade(col, 0.1), "set")), foam = new THREE.Color(look.tint("#f2fbfc", "set")), c = new THREE.Color(); mesh.frustumCulled = false; mesh.castShadow = true;
  const at = (w: WorldSurface, sec: number) => {
    const A = Math.max(0.05, w.A ?? 2), y0 = w.from?.[1] ?? 0;
    Z.forEach((z, j) => { const l = breakerLine(w, z, sec), end = l[0][0] < l[l.length - 1][0] ? 1 : -1; for (let i = 0; i < W; i++) { const q = i === 0 ? [Math.min(-half, l[0][0] * end - 1) * end, l[0][1]] : i === W - 1 ? [Math.max(half, l[l.length - 1][0] * end + 1) * end, l[l.length - 1][1]] : l[i - 1], k = j * W + i, u = Math.max(0, Math.min(1, (q[1] - y0) / A)), lip = Math.max(0, 1 - Math.abs(i - 1 - 28) / 7); pos.setXYZ(k, q[0] * METRE, q[1] * METRE + 0.03, z * METRE - D0); c.copy(low).lerp(mid, u).lerp(foam, Math.min(0.95, lip * lip * 1.3)); C.setXYZ(k, c.r, c.g, c.b); } });
    pos.needsUpdate = C.needsUpdate = true; mesh.geometry.computeVertexNormals();
  };
  at(s, 0); return { mesh, at };
}
const twos = new WeakMap<THREE.Material, THREE.Material>();
/** seen from both sides, and light comes through a standing wall of water: its hollow is never black */
const twoSided = (m: THREE.MeshStandardMaterial) => { let f = twos.get(m); if (!f) { f = m.clone(); f.side = THREE.DoubleSide; f.onBeforeCompile = (h, r) => { m.onBeforeCompile(h, r); h.fragmentShader = h.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n#ifdef USE_COLOR\n  totalEmissiveRadiance += vColor.rgb * 0.24;\n#endif"); }; const k = m.customProgramCacheKey(); f.customProgramCacheKey = () => `${k}|two`; twos.set(m, f); } return f; };

// ───────────── thumb dents, in one go ─────────────
const hash = (x: number, y: number, z: number): number => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
/** the slope of the last `slopeNoise` */
const G = new Float64Array(3);
/** clay/look.ts's own smooth noise, to the last digit, with its slope worked out in the same go */
export function slopeNoise(x: number, y: number, z: number): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = x - X, b = y - Y, c = z - Z, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), w = c * c * (3 - 2 * c);
  const p = hash(X, Y, Z), q = hash(X + 1, Y, Z), r = hash(X, Y + 1, Z), s = hash(X + 1, Y + 1, Z), P = hash(X, Y, Z + 1), Q = hash(X + 1, Y, Z + 1), R = hash(X, Y + 1, Z + 1), S = hash(X + 1, Y + 1, Z + 1);
  const pq = p + (q - p) * u, rs = r + (s - r) * u, PQ = P + (Q - P) * u, RS = R + (S - R) * u, m = pq + (rs - pq) * v, M = PQ + (RS - PQ) * v;
  G[0] = 6 * a * (1 - a) * (((q - p) * (1 - v) + (s - r) * v) * (1 - w) + ((Q - P) * (1 - v) + (S - R) * v) * w); G[1] = 6 * b * (1 - b) * ((rs - pq) * (1 - w) + (RS - PQ) * w); G[2] = 6 * c * (1 - c) * (M - m); return m + (M - m) * w;
}
/** Dents by hand, for a look's `finish`: every point moves along its normal by a slow noise and the normal turns with it. `A` how deep, `fr` how close together, `S` where in the noise it lies. */
export function dented(P: Float32Array, Q: Float32Array, A: number, fr: number, S: number): void {
  for (let a = 0; a < P.length; a += 3) {
    const x = P[a], y = P[a + 1], z = P[a + 2], n1 = slopeNoise(x * fr + S, y * fr, z * fr), g0 = G[0], g1 = G[1], g2 = G[2], n2 = slopeNoise(x * fr * 2.3, y * fr * 2.3 + S, z * fr * 2.3), h = n1 + 0.45 * n2 - 0.72, k = A * fr, gx = (g0 + 1.035 * G[0]) * k, gy = (g1 + 1.035 * G[1]) * k, gz = (g2 + 1.035 * G[2]) * k;
    let nx = Q[a], ny = Q[a + 1], nz = Q[a + 2]; const d = gx * nx + gy * ny + gz * nz; P[a] = x + nx * h * A; P[a + 1] = y + ny * h * A; P[a + 2] = z + nz * h * A;
    nx -= gx - d * nx; ny -= gy - d * ny; nz -= gz - d * nz; const l = Math.hypot(nx, ny, nz) || 1; Q[a] = nx / l; Q[a + 1] = ny / l; Q[a + 2] = nz / l;
  }
}
