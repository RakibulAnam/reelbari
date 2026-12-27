import * as THREE from "three";
import type { Hour3, Look3, Rig3, Surface } from "../look3";
import { clayShapes } from "./shapes";
import { clayFace } from "./face";
import { dented } from "../surface3";
import { film, setWet } from "./film";
import { near } from "./near";
import { clayRoom } from "./set";
import { stance, tailor } from "./tailor";
import { lampAt, POOL } from "./table";

/**
 * CLAY: what it is made of. One small texture of thumb prints, dents and scratches, made once, is pressed into every
 * surface from three sides; the geometry itself is lumpy; the light is a warm lamp from the upper left with a soft
 * shadow, a cool sky and a cool edge from behind, as over a table in a studio.
 */

// ───────────── noise, the same for ever ─────────────
const hash = (x: number, y: number, z: number): number => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
/** smooth value noise 0..1; `t` repeats it every t cells */
export function noise(x: number, y: number, z: number, t = 0): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (v: number) => v * v * (3 - 2 * v), u = f(x - X), v = f(y - Y), w = f(z - Z), m = (a: number) => (t ? ((a % t) + t) % t : a);
  const h = (a: number, b: number, c: number) => hash(m(X + a), m(Y + b), Z + c), l = (a: number, b: number, k: number) => a + (b - a) * k;
  return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
/** dice, thrown once */
const DICE = Float32Array.from({ length: 4096 }, (_, i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); });
const dice = (x: number, y: number, z: number): number => DICE[(Math.imul(x, 1619) ^ Math.imul(y, 31337) ^ Math.imul(z, 6971)) & 4095];
/** the same kind of noise from the dice, for the print picture: a quarter of a million points at the first picture */
function fast(x: number, y: number, z: number, t = 0): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = x - X, v = y - Y, w = z - Z, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), c = w * w * (3 - 2 * w);
  const x0 = t ? ((X % t) + t) % t : X, x1 = t ? (x0 + 1) % t : X + 1, y0 = t ? ((Y % t) + t) % t : Y, y1 = t ? (y0 + 1) % t : Y + 1, i0 = Math.imul(x0, 1619), i1 = Math.imul(x1, 1619), j0 = Math.imul(y0, 31337), j1 = Math.imul(y1, 31337), k0 = Math.imul(Z, 6971), k1 = Math.imul(Z + 1, 6971);
  const p = DICE[(i0 ^ j0 ^ k0) & 4095], q = DICE[(i0 ^ j1 ^ k0) & 4095], r = DICE[(i0 ^ j0 ^ k1) & 4095], s = DICE[(i0 ^ j1 ^ k1) & 4095];
  const e = p + (DICE[(i1 ^ j0 ^ k0) & 4095] - p) * a, f = q + (DICE[(i1 ^ j1 ^ k0) & 4095] - q) * a, g = r + (DICE[(i1 ^ j0 ^ k1) & 4095] - r) * a, h = s + (DICE[(i1 ^ j1 ^ k1) & 4095] - s) * a, l = e + (f - e) * b, m = g + (h - g) * b;
  return l + (m - l) * c;
}
let prints: THREE.DataTexture | null = null;
/** height of the clay's skin, tileable: smoothed by a wet thumb, so there are broad soft dents (red), and in green the same with a few shallow presses and the fine scratches of a tool */
function printTexture(): THREE.DataTexture {
  if (prints) return prints;
  const n = 512, F = new Float32Array(n * n), G = new Float32Array(n * n), R = (i: number, k = 3) => dice(i, 7, k);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) F[y * n + x] = 0.5 + (fast((x / n) * 5, (y / n) * 5, 1, 5) - 0.5) * 0.5 + (fast((x / n) * 13, (y / n) * 13, 2, 13) - 0.5) * 0.16 + (fast((x / n) * 90, (y / n) * 90, 3, 90) - 0.5) * 0.022;
  // a thumb laid on it and taken away again: a shallow round bowl, no ridges
  for (let i = 0; i < 9; i++) { const cx = R(i) * n, cy = R(i + 20) * n, r = 26 + R(i + 40) * 34; for (let y = -Math.ceil(r); y <= r; y++) for (let x = -Math.ceil(r); x <= r; x++) { const l = Math.hypot(x, y * 1.3) / r; if (l < 1) G[(((Math.round(cy) + y) % n + n) % n) * n + (((Math.round(cx) + x) % n + n) % n)] -= 0.09 * (1 - l * l) ** 2; } }
  // scratches of the wooden tool: short, thin, a little curved
  for (let i = 0; i < 16; i++) { let x = R(i, 11) * n, y = R(i, 12) * n, a = R(i, 13) * 6.283; const long = 14 + R(i, 14) * 46, bend = (R(i, 15) - 0.5) * 0.03, deep = 0.018 + 0.025 * R(i, 16); for (let k = 0; k < long; k++) { x += Math.cos(a); y += Math.sin(a); a += bend; const e = Math.sin((Math.PI * k) / long) * deep; for (const [dx, dy, w] of [[0, 0, 1], [1, 0, 0.5], [0, 1, 0.5], [-1, 0, 0.5], [0, -1, 0.5]] as const) { const q = (((Math.round(y) + dy) % n + n) % n) * n + (((Math.round(x) + dx) % n + n) % n); G[q] = Math.min(G[q], -e * w); } } }
  const d = new Uint8Array(n * n * 4), byte = (v: number) => Math.max(0, Math.min(255, v * 255)); for (let i = 0; i < n * n; i++) { d[i * 4] = d[i * 4 + 2] = byte(F[i]); d[i * 4 + 1] = byte(F[i] + G[i]); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return (prints = t);
}

// ───────────── the last hand on a form ─────────────
/** dents by hand: moves every vertex along its normal by a slow noise, turns the normal with it, and notes where the prints lie */
function finish(g: THREE.BufferGeometry, o: { size: number; kind: string; seed: number }): THREE.BufferGeometry {
  const p = g.getAttribute("position") as THREE.BufferAttribute, n = g.getAttribute("normal") as THREE.BufferAttribute, N = p.count, P = p.array as Float32Array, Q = n.array as Float32Array, pr = new Float32Array(N * 3), s = o.size, S = o.seed % 97;
  const A = (o.kind === "body" ? 0.012 : o.kind === "far" ? 0.06 : o.kind === "small" ? 0.012 : 0.026) * s, fr = (o.kind === "far" ? 1.1 : o.kind === "small" ? 3.4 : 1.9) / s;
  for (let a = 0; a < P.length; a += 3) { pr[a] = P[a] / s + S * 0.37; pr[a + 1] = P[a + 1] / s + S * 0.11; pr[a + 2] = P[a + 2] / s; }
  dented(P, Q, A, fr, S);
  g.setAttribute("aPrint", new THREE.BufferAttribute(pr, 3)); p.needsUpdate = true; n.needsUpdate = true; return g;
}

// ───────────── the surface ─────────────
const boil = { value: 0 };
/** the lamp over the table and the light of a window that is not in the picture: worked out for every point of the set and of the people */
const LAMP = `uniform vec4 uPool;uniform vec4 uPoolK;uniform vec4 uPane;uniform float uSea;varying vec3 vWo;
float lampAt(){vec2 q=(vWo.xz-uPool.xy)*vec2(1.,1.15);float d=length(vec3(q,max(0.,vWo.y-4.2)*1.1));float lo=mix(uPoolK.y,min(.95,uPoolK.y*2.),step(vWo.y,-.12)*step(-24.,vWo.z));return mix(1.,mix(lo,1.,1.-smoothstep(uPool.z,uPool.z+uPool.w,d)),uPoolK.x);}
float paneAt(){if(uPane.x<.01)return 0.;vec3 d=vec3(-.8,.42,.25);float t=(vWo.x+11.)/.8;vec2 q=vec2(vWo.z+.25*t-uPane.z,vWo.y+.42*t-uPane.w)/vec2(2.5,1.9);float s=.05+.012*t;
vec2 a=abs(q);float in1=(1.-smoothstep(1.-s,1.+s,a.x))*(1.-smoothstep(1.-s,1.+s,a.y));vec2 b=abs(fract(q*vec2(1.,.75)+.5)-.5);return in1*smoothstep(.02,.05+s,b.x)*smoothstep(.02,.05+s,b.y);}\n`;
const made = new Map<string, THREE.Material>();
function material(kind: Surface, o: { skinned?: boolean; see?: number } = {}): THREE.Material {
  const key = `${kind}|${o.skinned ? 1 : 0}|${o.see ?? 1}`, had = made.get(key); if (had) return had;
  if (kind === "glow") { const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); made.set(key, m); return m; }
  const rough = kind === "gloss" ? 0.16 : kind === "metal" ? 0.42 : kind === "glass" ? 0.2 : kind === "water" ? 0.42 : 0.8;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: kind === "metal" ? 0.25 : 0, side: o.skinned ? THREE.DoubleSide : THREE.FrontSide, ...(kind === "glass" ? { transparent: true, opacity: 0.45, depthWrite: false } : {}), ...(o.see !== undefined && o.see < 1 ? { transparent: true, opacity: o.see } : {}) });
  made.set(key, m);
  if (kind === "gloss") return m;
  // a floor and a wall are rolled out, not pressed: broad soft dents at two sizes, so the pattern never shows itself
  const flat = kind === "ground" || kind === "water", deep = kind === "water" ? 0.06 : flat ? 0.12 : kind === "glass" ? 0.06 : o.skinned ? 0.13 : 0.12, wide = flat ? 0.34 : 0.36;
  m.onBeforeCompile = (s) => {
    s.uniforms.uPrints = { value: printTexture() }; s.uniforms.uBoil = o.skinned ? boil : { value: 0 }; Object.assign(s.uniforms, POOL);
    s.vertexShader = `attribute vec3 aPrint;attribute float aGloss;varying float vGl;varying vec3 vPr;varying vec3 vPn;varying vec3 vWo;varying float vSk;\n${o.skinned ? "attribute vec3 aCol2;attribute vec3 aPat;varying vec3 vCol2;varying vec3 vPat;\n" : ""}` + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\nvGl=aGloss;vPr=aPrint;\n#ifdef USE_INSTANCING\nvPr*=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));\n#endif\nvPn=normal;${o.skinned ? "vCol2=aCol2;vPat=aPat;" : ""}
      vSk=0.;${o.skinned ? "vSk=step(aPat.z,-.5);" : ""}`).replace("#include <project_vertex>", "#include <project_vertex>\n{vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWo=(modelMatrix*wq).xyz;}");
    s.fragmentShader = `varying float vGl;varying vec3 vPr;varying vec3 vPn;varying float vSk;uniform sampler2D uPrints;uniform float uBoil;\n${LAMP}${o.skinned ? "varying vec3 vCol2;varying vec3 vPat;\n" : ""}` + s.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        ${o.skinned ? `if(vPat.z>.5){float k=0.;vec2 q=vPat.xy;
          if(vPat.z<1.5)k=smoothstep(-.12,.12,sin(q.y*6.2832)-.15);
          else if(vPat.z<2.5)k=max(smoothstep(.3,.42,sin(q.y*6.2832)),smoothstep(.3,.42,sin(q.x*6.2832)))*.85;
          else if(vPat.z<3.5){vec2 c=vec2(q.x+.5*mod(floor(q.y),2.),q.y);k=1.-smoothstep(.24,.3,length(fract(c)-.5));}
          else if(vPat.z<4.5){k=smoothstep(.52,.6,texture2D(uPrints,q*.11).r);}
          else if(vPat.z<5.5){vec2 c=vec2(q.x+.5*mod(floor(q.y),2.),q.y);vec2 f=fract(c)-.5;float a=atan(f.y,f.x);k=1.-smoothstep(.2,.26,length(f)*(1.1-.32*cos(a*5.)));}
          else if(vPat.z<6.5)k=smoothstep(.90,.93,q.y);
          else {vec2 c=vec2(q.x+.5*mod(floor(q.y),2.),q.y);vec2 f=fract(c)-vec2(.5,1.);k=smoothstep(.62,.5,length(f))*smoothstep(.36,.5,length(f));}
          diffuseColor.rgb=mix(diffuseColor.rgb,vCol2,k);}` : ""}
        vec3 pw=pow(abs(normalize(vPn)),vec3(4.));pw/=pw.x+pw.y+pw.z;vec3 pq=vPr*${wide.toFixed(3)}+uBoil;
        float pH=${flat ? "(texture2D(uPrints,pq.yz).r*pw.x+texture2D(uPrints,pq.xz).r*pw.y+texture2D(uPrints,pq.xy).r*pw.z)*.42+(texture2D(uPrints,pq.yz*.23+.3).r*pw.x+texture2D(uPrints,pq.zx*.23+.3).r*pw.y+texture2D(uPrints,pq.yx*.23+.3).r*pw.z)*1.1-.26" : "texture2D(uPrints,pq.yz).g*pw.x+texture2D(uPrints,pq.xz).g*pw.y+texture2D(uPrints,pq.xy).g*pw.z"};
        ${flat || kind === "glass" ? "" : "/* (and close by the marks of fingers and tools, smaller and finer) */ pH+=((texture2D(uPrints,pq.zy*2.9+.17).g*pw.x+texture2D(uPrints,pq.zx*2.9+.17).g*pw.y+texture2D(uPrints,pq.yx*2.9+.17).g*pw.z)-.5)*.42;"}
        ${o.skinned ? `float bump=mix(${deep.toFixed(3)},.12,vSk);` : `float bump=${deep.toFixed(4)};`}
        ${kind === "water" ? "{diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.42,.56)*(dot(diffuseColor.rgb,vec3(1.4))+.45),uSea);vec2 f=vWo.xz+vec2(uPoolK.w*.7,uPoolK.w*.3);f.y+=sin(f.x*.55)*.8+sin(f.x*1.7+f.y*.4)*.22;float w1=sin(f.x*.8+sin(f.y*.9)*1.6),w2=sin(f.y*2.3),w3=sin(f.y*5.1+sin(f.x*.9)*2.);pH+=(w1*.4+w2*.8+w3*.22)*.5;float th=.955-.05*w1,cr=smoothstep(th,th+.03,w2)*smoothstep(-.1,.7,w1)*(.75+.25*w3)*smoothstep(4.,13.,length(vViewPosition));diffuseColor.rgb=mix(diffuseColor.rgb*(.9+.12*w2),mix(diffuseColor.rgb,vec3(.9,.95,.93),.68),cr);}" : ""}
        diffuseColor.rgb*=mix(mix(.92+.16*pH,.95+.1*pH,vSk),1.,vGl);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.16,vGl);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition);float hx=dFdx(pH)*bump*(1.-vGl),hy=dFdy(pH)*bump*(1.-vGl);
         vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 gr=sign(dt)*(hx*r1+hy*r2);normal=normalize(abs(dt)*normal-gr);}`)
      .replace("#include <opaque_fragment>", `{${kind === "water" ? "{float wl=dot(outgoingLight,vec3(.3,.59,.11)),wm=dot(diffuseColor.rgb,vec3(.3,.59,.11))*1.5+.05;outgoingLight=mix(diffuseColor.rgb*wl/max(.02,dot(diffuseColor.rgb,vec3(.3,.59,.11))),outgoingLight,.35)*min(1.,wm/max(wl,.001));}" : ""}float lp=lampAt();vec3 shade=mix(vec3(.8,.84,1.12),vec3(1.),lp);outgoingLight*=lp*shade;${o.skinned ? "outgoingLight+=diffuseColor.rgb*vSk*uPoolK.z;" : "outgoingLight*=1.+uPane.x*(paneAt()-.12)*vec3(1.,.86,.62);"}}
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => key;
  return m;
}

// ───────────── the lamps ─────────────
const C = (h: string) => new THREE.Color(h);
function light(): Rig3 {
  const group = new THREE.Group(), hemi = new THREE.HemisphereLight("#c9d4ff", "#7a4a5c", 1.25), key = new THREE.DirectionalLight("#ffdcae", 2.8), rim = new THREE.DirectionalLight("#7fa8ff", 1.6), front = new THREE.DirectionalLight("#fff0e0", 0.5);
  key.target.position.set(0, 2, -32); key.castShadow = true; /* (a big head low on the shoulders shades the whole chest: never to grey) */ key.shadow.intensity = 0.72; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 9; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.05;
  const c = key.shadow.camera; c.left = -10; c.right = 10; c.top = 12; c.bottom = -10; c.near = 1; c.far = 60; c.updateProjectionMatrix();
  rim.position.set(9, 9, -52); rim.target = key.target; front.position.set(2, 8, 0); front.target = key.target;
  const fire = new THREE.PointLight("#ffb257", 0, 34, 1.7); group.add(hemi, key, rim, front, key.target, fire);
  const set = (h: Hour3) => {
    lampAt.key = key; lampAt.fire = fire; lampAt.front = front; fire.intensity = 0; lampAt.hour = h;
    const out = h.out && !h.lamp, d = out ? h.dark : Math.min(h.dark, h.indoor ? 0.75 : 1), sun = C("#ffe6c4").lerp(C("#ffab6a"), h.low * 0.8), from = h.indoor ? [-9, 17, -12] : /* (at night the moon stands high: a flat light picks out every dent of the clay as a dark spot) */ [-13 - h.low * 5 * (1 - d), 20 - h.low * 8 * (1 - d), -14 + 4 * d];
    key.position.set(from[0], from[1], from[2]); /* (against the moon the soft shadow would lie in spots on whoever throws it) */ key.shadow.normalBias = 0.05 + 0.23 * d; key.shadow.bias = -0.0006 - 0.0034 * d;
    if (h.indoor) {
      // a room at night has its lamp on; with the lights out a little blue comes in
      const lamp = out ? 0 : 1;
      key.color.copy(out ? C("#6f8dff") : C("#ffe0b4").lerp(C("#ffc98a"), d)); key.intensity = out ? 1.5 : 3 - d * 0.35;
      hemi.color.copy(out ? C("#3446d0") : C("#efe4d8").lerp(C("#c9a8a8"), d)); hemi.groundColor.copy(out ? C("#1c1840") : C("#8a5a58")); hemi.intensity = out ? 0.6 : 1.12 - d * 0.3;
      rim.color.copy(out ? C("#8fb0ff") : C("#ffe2c0")); rim.intensity = 1.1 * (lamp ? 1 : 1.2); front.intensity = out ? 0.25 : 0.55;
    } else {
      key.color.copy(sun).lerp(C("#a8bcff"), d); key.intensity = (2.1 - h.dull * 0.9) * (1 - d) + 1.9 * d;
      hemi.color.copy(C("#f1ebe2")).lerp(C(h.hor), 0.2 + h.low * 0.3).lerp(C("#5f74d8"), d * 0.85); hemi.groundColor.copy(C("#a5826a")).lerp(C("#2c2350"), d); hemi.intensity = 1.8 * (1 - d) + 0.95 * d + h.dull * 0.3;
      rim.color.copy(C("#ffeedd")).lerp(C("#ffb27a"), h.low * 0.6).lerp(C("#7f9cff"), d); rim.intensity = 0.85 + d * 1.1 - h.dull * 0.6; front.color.copy(C("#fff0e0")).lerp(C("#ffcf9a"), d); front.intensity = 0.45 + d * 0.45;
    }
  };
  return { group, set, key, flame: (p, color, k) => { fire.position.set(...p); fire.color.set(color); fire.intensity = 46 * k; } };
}

setWet(() => material("water"));
const hsl = { h: 0, s: 0, l: 0 }, T = new THREE.Color();
export const clay: Look3 = {
  id: "clay", round: { limb: 42, along: 8, small: 18 }, shapes: clayShapes, finish, material, light, tailor, stance,
  // plasticine is rich: a grey story colour gets some life, black and white stay just off black and white
  tint: (hex, what) => {
    T.set(hex).getHSL(hsl, THREE.SRGBColorSpace); let { s, l } = hsl; const { h } = hsl;
    if (what === "skin") { if (h > 0.02 && h < 0.13) { T.setHSL(h * 0.7 + 0.052 * 0.3, Math.min(0.58, s * 0.9 + 0.06), Math.max(0.2, Math.min(0.68, l * 0.97)), THREE.SRGBColorSpace); return `#${T.getHexString(THREE.SRGBColorSpace)}`; } s = Math.min(0.62, s * 0.96); l = Math.max(0.16, Math.min(0.76, l)); }
    else { s = s < 0.06 ? s + 0.03 : s < 0.45 ? s : 0.45 + (s - 0.45) * 0.45; l = Math.max(0.1, Math.min(0.9, l)); }
    return `#${T.setHSL(h, s, l, THREE.SRGBColorSpace).getHexString(THREE.SRGBColorSpace)}`;
  },
  tone: { mapping: THREE.ACESFilmicToneMapping, exposure: 1.12 }, eyes: "bead", face: clayFace, far: { blur: 7 }, shadow: { size: 2048, radius: 9 },
  setting: (_plan, o) => clayRoom(o), draw: film,
  // (asked of the look that draws: on a weak phone that is a coarser copy of this one)
  near(sf, lain) { return near(this as Look3, sf, lain); },
  // smoke, fire, rain and puffs are his own (matter.ts)
  ...({ own: new Set(["heat", "smoke", "rain", "puffs"]) } as object),
  onPose: (n) => { lampAt.still(n); boil.value = (((n * 7) % 5) + 5) % 5 * 0.013; },
};
