import * as THREE from "three";
import type { Hour3, Look3, Rig3, Surface } from "../look3";
import { at } from "../space3";
import { eye, near } from "./devices";
import { hair } from "./hair";
import { face } from "./face";
import { TILE, tileOf, tiles } from "./paint";
import { retroSet } from "./set";
import { retroShapes } from "./shapes";
import { stance, tailor } from "./tailor";

/**
 * RETRO 3D: an early 3D adventure game. The world is drawn small (WIDE dots across), light is worked out at the corners of
 * the shapes only, corners fall on whole dots, textures are tiny and unfiltered, distance is hidden by fog, and the
 * finished picture has 32 steps a colour with a dot pattern between them. It is then shown three times as large with
 * hard dots. Speech and captions are laid over it by the stage, at full size: they stay crisp.
 */
export const WIDE = 360;
/** how far leaves stay thin before the lens until a picture says so */
const CLEAR = 0;
/** dots of texture to one stage unit (100 px), as share of a 64-dot tile */
const DENSE = 15 / 64;

/** the skins given out for the body that is being made, by the ratio of their colours: finish() gets one merged body and has to tell skin from cloth */
const skins: [number, number][] = [];
/** and the colours of its hair (tailor.ts tells them): hair is painted in strands, not woven */
const hairs: [number, number, number][] = [];
function hairIs(hex: string) { const k = T.set(retro.tint(hex, "cloth")); if (!hairs.some((q) => Math.abs(q[0] - k.r) + Math.abs(q[1] - k.g) + Math.abs(q[2] - k.b) < 0.004)) { if (hairs.length > 60) hairs.shift(); hairs.push([k.r, k.g, k.b]); } }
const isHair = (r: number, g: number, b: number) => hairs.some((q) => Math.abs(q[0] - r) + Math.abs(q[1] - g) + Math.abs(q[2] - b) < 0.006);
/** water that stands or runs over land: mud colour is what the engine gives it, and nobody takes brown for water */
const FLOOD = "#66786f", floods = new THREE.Color(FLOOD);
const isFlood = (r: number, g: number, b: number) => Math.abs(floods.r - r) + Math.abs(floods.g - g) + Math.abs(floods.b - b) < 0.02;
const isSkin = (r: number, g: number, b: number) => r > 0 && skins.some(([x, y]) => Math.abs(g / r - x) < 0.004 && Math.abs(b / r - y) < 0.004);

// ───────────── the last hand on a form ─────────────
function finish(g: THREE.BufferGeometry, o: { size: number; kind: string; seed: number }): THREE.BufferGeometry {
  const p = g.getAttribute("position") as THREE.BufferAttribute, c = g.getAttribute("color") as THREE.BufferAttribute, n = p.count, P = p.array as Float32Array, t = new Float32Array(n * 3), k = DENSE / o.size, S = (o.seed % 13) / 13;
  for (let i = 0; i < n * 3; i += 3) { t[i] = P[i] * k + S; t[i + 1] = P[i + 1] * k; t[i + 2] = P[i + 2] * k + S * 0.7; }
  g.setAttribute("aTex", new THREE.BufferAttribute(t, 3));
  const tile = new Float32Array(n);
  if (o.kind === "body") for (let i = 0; i < n; i++) tile[i] = isSkin(c.getX(i), c.getY(i), c.getZ(i)) ? TILE.skin : isHair(c.getX(i), c.getY(i), c.getZ(i)) ? TILE.hair : TILE.cloth;
  else {
    for (let i = 0; i < n; i++) tile[i] = isFlood(c.getX(i), c.getY(i), c.getZ(i)) ? TILE.water : tileOf(c.getX(i), c.getY(i), c.getZ(i));
    // things stand in their own shade: darker towards the foot
    let y0 = Infinity, y1 = -Infinity; for (let i = 1; i < n * 3; i += 3) { y0 = Math.min(y0, P[i]); y1 = Math.max(y1, P[i]); }
    // (a sheet of rain: tall, thin and blue. What of it falls right at the lens is let through, a drop is no pipe)
    if (o.kind === "small" && y1 - y0 > 6) for (let i = 0; i < n; i++) if (c.getZ(i) > 0.6 && c.getZ(i) - c.getX(i) > 0.18) tile[i] = TILE.water;
    if (o.kind === "part" && y1 - y0 > 0.5 * o.size) { const h = Math.min(y1 - y0, 6 * o.size) * 0.45; for (let i = 0; i < n; i++) { const s = 0.74 + 0.26 * Math.min(1, (P[i * 3 + 1] - y0) / h); c.setXYZ(i, c.getX(i) * s, c.getY(i) * s, c.getZ(i) * s); } }
  }
  g.setAttribute("aTile", new THREE.BufferAttribute(tile, 1)); return g;
}

// ───────────── the surface ─────────────
/** the light of the shot, one set of numbers for every material */
const U = {
  uKeyDir: { value: new THREE.Vector3(0, 1, 0) }, uKey: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uGnd: { value: new THREE.Color() }, uRim: { value: new THREE.Color() },
  uLampAt: { value: new THREE.Vector3() }, uLamp: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uFogD: { value: new THREE.Vector3(40, 110, 0.5) }, uDots: { value: new THREE.Vector2(WIDE, 640) }, uSec: { value: 0 }, /** leaves nearer than this are let through: a crown between the lens and the people would be the whole picture */ uClear: { value: CLEAR }, uHigh: { value: new THREE.Color() },
};
const VERT = /* glsl */`
attribute vec3 aTex;attribute float aTile;varying vec3 vTx;varying vec3 vNr;varying float vTile;varying vec3 vLow;varying vec3 vKeyL;varying float vFar;varying vec3 vVw;
uniform vec3 uKeyDir,uKey,uSky,uGnd,uRim,uLampAt,uLamp;uniform vec2 uDots;
`;
const LIT = /* glsl */`
#include <project_vertex>
{ vec3 N=normalize(transformedNormal),W=(viewMatrix*vec4(uLampAt,1.)).xyz-mvPosition.xyz;float d=length(W);
  vLow=mix(uGnd,uSky,N.y*.5+.5)+uRim*max(0.,N.x*.75-N.z*.35+N.y*.2)+uLamp*(max(0.,dot(N,W/d))*.85+.15)*(1.-.85*step(3.,uLamp.r)*smoothstep(.8,3.,-W.y))*min(1.5,900./((d*d+12.)*(d*d+12.)));
  vKeyL=uKey*max(0.,dot(N,uKeyDir));vTx=aTex;vNr=normal;vTile=aTile;vFar=-mvPosition.z;vVw=mvPosition.xyz;
#ifdef USE_INSTANCING_COLOR
  vColor.rgb=mix(vColor.rgb,vec3(dot(vColor.rgb,vec3(.33))),.4)*.5;
#endif
}
`;
const SNAP = "gl_Position.xy=floor(gl_Position.xy/gl_Position.w*uDots*.5+.5)/(uDots*.5)*gl_Position.w;";
/** with so few corners a body pokes out of its shirt between two of them: skin gives way to cloth that lies on it */
const UNDER = `if(abs(aTile-${TILE.skin}.)<.5){vec4 q=projectionMatrix*(mvPosition-vec4(0.,0.,.09,0.));gl_Position.z=q.z/q.w*gl_Position.w;}`;
/** a dot of a face that has turned to the edge of the head is gone, not a line in the air */
const TURNED = "if(normalize(transformedNormal).z<.3)gl_Position=vec4(2.,2.,2.,1.);";
const BAYER = "float bayer(vec2 p){int x=int(mod(p.x,4.)),y=int(mod(p.y,4.)),i=y*4+x;int b[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(b[i])+.5)/16.;}";
/** water: the sky lies on it the flatter one looks along it, two sheets of ripples slide over each other in steps, and where both are high it glints */
const WATER = `if(wet){vec2 wp=vTx.xz;float ts=floor(uSec*12.)/12.;float a=textureLod(uTiles,vec3(wp*.55+vec2(ts*.021,ts*.013),${TILE.water}.),min(1.,floor(lod*.5))).r,b=textureLod(uTiles,vec3(wp*.31+vec2(-ts*.016,ts*.019)+.37,${TILE.water}.),min(1.,floor(lod*.5))).r,q=textureLod(uTiles,vec3(wp*vec2(.09,.2)+vec2(ts*.012,-ts*.017),${TILE.water}.),0.).r;a=mix(a,q,.45);b=mix(b,q,.35);
  vec3 wn=normalize((viewMatrix*vec4(normalize(vNr+vec3(a-.5,0.,b-.5)*.9),0.)).xyz);float fr=pow(1.-clamp(dot(wn,-normalize(vVw)),0.,1.),2.4);
  diffuseColor.rgb=mix(diffuseColor.rgb*(.5+a*.7),mix(uFog,uHigh,.35)*1.05,clamp(fr*.8+.06,0.,.62));diffuseColor.rgb*=.6+.8*floor(clamp(a*.35+b*.3+q*.35,0.,1.)*9.)/9.;diffuseColor.rgb+=(uFog*.8+.2)*step(1.12,a+b)*.5;diffuseColor.rgb*=1.-.3*step(a+b,.86);}`;
const made = new Map<string, THREE.Material>();
function material(kind: Surface | "face", o: { skinned?: boolean; see?: number } = {}): THREE.Material {
  const see = o.see !== undefined && o.see < 1 ? o.see : 1, key = `retro|${kind}|${o.skinned ? 1 : 0}|${see}`, had = made.get(key); if (had) return had;
  if (kind === "glow") { const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); m.color.setScalar(1.12); made.set(key, m); return m; }
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: o.skinned ? THREE.DoubleSide : THREE.FrontSide }); made.set(key, m);
  const shine = kind === "metal" || kind === "glass" || kind === "gloss", tile = kind === "water" ? `${TILE.water}.` : kind === "metal" && !o.skinned ? `${TILE.metal}.` : kind === "ground" ? `(wet?${TILE.water}.:abs(nr.y)>.5?${TILE.ground}.:${TILE.wall}.)` : "vTile", deep = kind === "face" ? 0 : o.skinned ? 0.75 : kind === "ground" ? 0.8 : 1;
  // what is see-through is drawn with every second dot left out, as games did then
  const holes = kind === "glass" ? 0.5 : see;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uTiles: { value: tiles() } });
    s.vertexShader = VERT + (o.skinned ? "attribute vec3 aCol2;attribute vec3 aPat;varying vec3 vCol2;varying vec3 vPat;\n" : "") + s.vertexShader.replace("#include <project_vertex>", LIT + (o.skinned ? "vCol2=aCol2;vPat=aPat;" : "") + (o.skinned ? UNDER : "") + (kind === "ground" || kind === "water" ? "" : SNAP) + (kind === "face" ? TURNED : "") + (kind === "water" ? "vTx=position*.075;" : ""));
    s.fragmentShader = `varying vec3 vTx;varying vec3 vNr;varying float vTile;varying vec3 vLow;varying vec3 vKeyL;varying float vFar;varying vec3 vVw;uniform vec3 uFog,uFogD,uHigh;uniform float uSec,uClear;uniform mediump sampler2DArray uTiles;${o.skinned ? "varying vec3 vCol2;varying vec3 vPat;" : ""}\n${BAYER}\n` + s.fragmentShader
      .replace("#include <shadowmap_pars_fragment>", "#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>")
      .replace("#include <color_fragment>", `#include <color_fragment>
        ${o.skinned || kind === "face" ? "" : `${kind === "water" || kind === "ground" ? "" : `if(abs(vTile-${TILE.water}.)<.5&&vFar<13.)discard;`}if(abs(vTile-${TILE.leaf}.)<.5&&vFar>4.6&&vFar<uClear&&bayer(gl_FragCoord.xy)<smoothstep(uClear,uClear*.8,vFar)*1.1)discard;`}
        ${holes < 1 ? `if(bayer(gl_FragCoord.xy)>${holes.toFixed(2)})discard;` : ""}
        ${o.skinned ? `if(vPat.z>.5){vec2 q=floor(vPat.xy*7.)/7.+.07,c=vec2(q.x+.5*mod(floor(q.y),2.),q.y),f=fract(c)-.5;float k=0.;
          if(vPat.z<1.5)k=step(.5,fract(q.y));
          else if(vPat.z<2.5)k=max(step(.68,fract(q.y)),step(.68,fract(q.x)))*.9;
          else if(vPat.z<3.5)k=step(length(f),.3);
          else if(vPat.z<4.5)k=step(.56,texture(uTiles,vec3(q*.02,${TILE.leaf}.)).r);
          else if(vPat.z<5.5)k=step(abs(f.x)+abs(f.y),.36)*step(.1,length(f));
          else if(vPat.z<6.5)k=step(.9,vPat.y);
          else k=step(.7,fract(q.y))*.7;
          diffuseColor.rgb=mix(diffuseColor.rgb,vCol2,k);}` : ""}
        ${deep ? `{vec3 nr=normalize(vNr),an=abs(nr);vec2 tq=an.y>an.x&&an.y>an.z?vTx.xz:an.x>an.z?vTx.zy:vTx.xy;vec3 fw=fwidth(vTx);float lod=log2(max(1.,max(fw.x,max(fw.y,fw.z))*64.*.6));
          bool wet=${kind === "water" ? "true" : kind === "ground" ? `vTile>${TILE.water}.-.5&&vTile<${TILE.water}.+.5` : "false"};
          float tv=textureLod(uTiles,vec3(tq,${tile}),floor(lod+.5)).r*2.;
          ${kind === "ground" ? `if(an.y<.5&&max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b))<.22&&textureLod(uTiles,vec3(tq*.19+.31,${TILE.ground}.),0.).r<.43)tv=textureLod(uTiles,vec3(tq,${TILE.brick}.),0.).r*2.;` : ""}diffuseColor.rgb*=mix(1.,tv*tv,${(deep * 0.72).toFixed(2)});
          ${kind === "water" || kind === "ground" ? WATER : ""}}` : ""}`)
      .replace(/vec3 outgoingLight = [^;]+;/, `float sm=getShadowMask();vec3 lit=vLow*(.7+.3*sm)+vKeyL*sm;${kind === "face" ? "lit=mix(lit,vec3(max(lit.r,max(lit.g,lit.b))),.35)*1.08+.05;" : ""}${shine ? "lit*=1.12;" : ""}
        vec3 outgoingLight=diffuseColor.rgb*lit;outgoingLight=mix(outgoingLight,uFog,smoothstep(uFogD.x,uFogD.y,vFar)*uFogD.z);`);
  };
  m.customProgramCacheKey = () => key;
  return m;
}
/** the paper of one painted face: the same light as the skin round it, its picture instead of a colour */
function paper(t: THREE.Texture): THREE.Material {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uFace: { value: t } });
    s.vertexShader = "attribute vec2 aFu;varying vec2 vFu;" + VERT + s.vertexShader.replace("#include <project_vertex>", LIT + SNAP + "vFu=aFu;");
    s.fragmentShader = "varying vec2 vFu;varying vec3 vLow;varying vec3 vKeyL;varying float vFar;uniform vec3 uFog,uFogD;uniform sampler2D uFace;\n" + s.fragmentShader
      .replace("#include <shadowmap_pars_fragment>", "#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>")
      .replace("#include <color_fragment>", "vec4 fc=texture2D(uFace,vFu);if(fc.a<.4)discard;diffuseColor.rgb=fc.rgb;")
      .replace(/vec3 outgoingLight = [^;]+;/, "float sm=getShadowMask();vec3 lit=vLow*(.7+.3*sm)+vKeyL*sm;vec3 outgoingLight=diffuseColor.rgb*lit;outgoingLight=mix(outgoingLight,uFog,smoothstep(uFogD.x,uFogD.y,vFar)*uFogD.z);");
  };
  m.customProgramCacheKey = () => "retro|paper"; return m;
}

// ───────────── the lamps ─────────────
const C = (h: string) => new THREE.Color(h), mixc = (a: string, b: string, t: number) => C(a).lerp(C(b), t);
/** where the lamp of a dark room hangs: low enough to be in the picture, over the middle of the floor */
const LAMP_Y = 455;
/** a bulb under a tin shade on its wire: what lights a room at night */
function bulb(): THREE.Group {
  const g = new THREE.Group(), p = at(540, LAMP_Y, 29), glow = new THREE.MeshBasicMaterial({ toneMapped: false }); glow.color.setRGB(2.6, 1.9, 0.8);
  const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), glow), w = new THREE.Mesh(new THREE.BoxGeometry(0.06, 9, 0.06).translate(0, 4.7, 0), new THREE.MeshBasicMaterial({ color: "#141018" })), cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.26, 5).translate(0, 0.3, 0), w.material);
  const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.72, 0.42, 8, 1, true).translate(0, 0.4, 0), new THREE.MeshBasicMaterial({ color: "#7a4a24", side: THREE.DoubleSide })), rim = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.035, 4, 10).rotateX(Math.PI / 2).translate(0, 0.19, 0), new THREE.MeshBasicMaterial({ color: "#e0a050" }));
  g.add(b, w, cap, tin, rim); g.position.set(p[0], p[1], p[2]); return g;
}
function light(): Rig3 {
  const group = new THREE.Group(), hemi = new THREE.HemisphereLight("#ffffff", "#8a7a90", 1.6), key = new THREE.DirectionalLight("#ffffff", 1.4), lamp = bulb();
  key.target.position.set(0, 2, -32); key.castShadow = true; key.shadow.bias = -0.002; key.shadow.normalBias = 0.05;
  const c = key.shadow.camera; c.left = -13; c.right = 13; c.top = 13; c.bottom = -13; c.near = 1; c.far = 60; c.updateProjectionMatrix();
  group.add(hemi, key, key.target, lamp);
  const set = (h: Hour3) => {
    const room = h.indoor, /* (at dawn and at dusk the low sun is there: that is no night) */ d = h.dark * (room ? 1 : 1 - 0.85 * Math.min(1, h.low * 1.4)), lit = room && (h.lamp || (d > 0.45 && !h.out)), night = room ? (h.out && !lit ? 1 : 0) : d;
    // from the side and not high: everybody has a shadow as long as themselves
    key.position.set(room ? -12 : -17 - h.low * 5, room ? 17 : 16 - h.low * 8, room ? -21 : -17);
    U.uKeyDir.value.copy(key.position).sub(key.target.position).normalize();
    lamp.visible = !!lit;
    if (room && (lit || !h.out)) {
      // a lamp's warm pool on whoever stands under it, the blue of the night along their edges, and never a black corner
      U.uKey.value.copy(mixc("#fff0d8", "#8f9cf0", d)).multiplyScalar(lit ? 0.36 : 1.02); U.uSky.value.copy(mixc("#c9c4dc", "#6474c8", d)).multiplyScalar(lit ? 0.68 : 0.78); U.uGnd.value.copy(mixc("#a08a94", "#3c3c78", d)).multiplyScalar(lit ? 0.5 : 0.62);
      U.uRim.value.set("#7f9cff").multiplyScalar(lit ? 0.85 : 0.3); U.uLamp.value.copy(C("#ffc078")).multiplyScalar(lit ? 3.7 : 0); U.uLampAt.value.set(...at(540, LAMP_Y + 90, 27.5));
    } else {
      U.uKey.value.copy(mixc("#fff2d6", "#ffbb84", h.low)).lerp(C("#6f86e0"), night).lerp(C("#ffe2b8"), h.dull * 0.6 * (1 - night)).multiplyScalar((1.4 - h.dull * 0.42) * (1 - night) + 0.34 * night);
      U.uSky.value.copy(mixc("#bcc6e4", "#98a0dc", h.low)).lerp(C("#5a4f94"), night).multiplyScalar(0.6 - night * (room ? 0.02 : 0.1) + h.dull * 0.24); U.uGnd.value.copy(mixc("#8f8596", "#5c5490", h.low)).lerp(C("#352a58"), night).multiplyScalar(0.62 - night * 0.12);
      U.uRim.value.copy(mixc("#8fb0ff", "#ffa070", h.low)).lerp(C("#7f9cff"), night).multiplyScalar(0.24 + night * 0.3 + h.low * 0.12);
      // at night somebody's lamp burns just outside the picture
      U.uLamp.value.copy(C("#ffb878")).multiplyScalar(h.out ? 0 : Math.max(night * 2.4, h.low * 0.9)); U.uLampAt.value.set(...at(170, 640, 28));
    }
    U.uFog.value.copy(C(h.hor)).lerp(C("#4a3a66"), night * 0.75); U.uHigh.value.copy(C(h.top)).lerp(C("#232a66"), night * 0.6);
    // haze begins behind the people and takes the far things one after the other, as it did when no machine could draw them all
    if (room) fog.set(40, 90, 0); else fog.set(50 - h.dull * 16, 150 - h.dull * 62 - night * 24, Math.min(0.9, 0.66 + h.dull * 0.24 + night * 0.12)); U.uFogD.value.copy(fog);
    post.night = room ? (lit ? 1 : h.out ? 0.4 : 0) : d;
    // the real lamps serve the shadow map and the words painted on boards
    key.intensity = 1.2; hemi.intensity = 1.6 - night * 0.9 - (lit ? 0.5 : 0); hemi.color.copy(C("#ffffff")).lerp(C(lit ? "#ffd0a0" : "#8f8ad0"), Math.max(night, lit ? 0.8 : 0));
  };
  return { group, set, key, flame: (p, color, k) => { if (k > 0) { U.uLamp.value.copy(C(color)).multiplyScalar(2.9 * k); U.uLampAt.value.set(...p); } } };
}

// ───────────── the picture ─────────────
const post = { night: 0 }, fog = new THREE.Vector3(56, 170, 0.4), from = new THREE.Vector3(), MIDDLE = new THREE.Vector3(0, 3, -30);
/** seconds of the reel, for what moves by itself on a surface (devices.ts sets it for every picture) */
export const clockTo = (sec: number) => { U.uSec.value = sec; };
type Targets = { h: number; a: THREE.WebGLRenderTarget; b: THREE.WebGLRenderTarget; c: THREE.WebGLRenderTarget; scene: THREE.Scene; quad: THREE.Mesh; cam: THREE.OrthographicCamera; soft: THREE.ShaderMaterial; last: THREE.ShaderMaterial };
const targets = new WeakMap<THREE.WebGLRenderer, Targets>();
function targetsOf(r: THREE.WebGLRenderer, h: number): Targets {
  let t = targets.get(r); if (t && t.h === h) return t;
  t?.a.dispose(); t?.b.dispose(); t?.c.dispose();
  const mk = (w: number, k: number, depth: boolean, f: THREE.MagnificationTextureFilter) => new THREE.WebGLRenderTarget(w, k, { type: THREE.HalfFloatType, depthBuffer: depth, magFilter: f, minFilter: THREE.LinearFilter, generateMipmaps: false });
  const vs = "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}", raw = { depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false };
  const soft = new THREE.ShaderMaterial({ ...raw, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 0 } }, vertexShader: vs, fragmentShader: "varying vec2 u;uniform sampler2D t;uniform vec2 d;uniform float cut;void main(){vec3 s=vec3(0.);for(int i=-4;i<=4;i++){vec3 c=texture2D(t,u+d*float(i)).rgb;if(cut>0.)c*=smoothstep(cut,cut+.5,max(c.r,max(c.g,c.b)));s+=c*(1.-abs(float(i))/5.)*.2;}gl_FragColor=vec4(min(s,vec3(3.)),1.);}" });
  const last = new THREE.ShaderMaterial({
    ...raw, uniforms: { t: { value: null }, g: { value: null }, n: { value: new THREE.Vector2(WIDE, h) }, k: { value: 0 } }, vertexShader: vs,
    fragmentShader: `varying vec2 u;uniform sampler2D t,g;uniform vec2 n;uniform float k;${BAYER}
      void main(){vec2 p=floor(u*n);vec3 c=texture2D(t,(p+.5)/n).rgb+texture2D(g,(p+.5)/n).rgb*k;
      c=c/(1.+max(0.,max(c.r,max(c.g,c.b))-.8)*.55);c=mix(c*12.92,1.055*pow(max(c,vec3(.0001)),vec3(1./2.4))-.055,step(.0031308,c));
      c=clamp((c-.5)*1.06+.5,0.,1.);gl_FragColor=vec4(floor(c*31.+bayer(p))/31.,1.);}`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), last), scene = new THREE.Scene(); quad.frustumCulled = false; scene.add(quad);
  t = { h, a: mk(WIDE, h, true, THREE.NearestFilter), b: mk(WIDE / 4, Math.round(h / 4), false, THREE.LinearFilter), c: mk(WIDE / 4, Math.round(h / 4), false, THREE.LinearFilter), scene, quad, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), soft, last };
  targets.set(r, t); return t;
}
function draw(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, w: number, h: number): void {
  const H = Math.round((WIDE * h) / w), t = targetsOf(r, H); U.uDots.value.set(WIDE, H);
  // however far off the lens stands, the haze begins behind the people
  const off = from.setFromMatrixPosition(cam.matrixWorld).distanceTo(MIDDLE); U.uClear.value = off * 0.6; U.uFogD.value.set(Math.max(fog.x, off + 12), Math.max(fog.y, off + 90), fog.z);
  r.setRenderTarget(t.a); r.clear(); r.render(scene, cam);
  const pass = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { t.quad.material = m; r.setRenderTarget(to); r.render(t.scene, t.cam); }, S = t.soft.uniforms;
  // what shines lights the air round it: a quarter of the size is enough
  S.t.value = t.a.texture; S.cut.value = 0.95; S.d.value.set(4 / WIDE, 0); pass(t.soft, t.b); S.t.value = t.b.texture; S.cut.value = 0; S.d.value.set(0, 4 / H); pass(t.soft, t.c);
  const L = t.last.uniforms; L.t.value = t.a.texture; L.g.value = t.c.texture; L.k.value = 0.12 + post.night * 0.75; pass(t.last, null);
}

const hsl = { h: 0, s: 0, l: 0 }, T = new THREE.Color();
export const retro: Look3 = {
  id: "retro3d", round: { limb: 10, along: 1, small: 5 }, shapes: retroShapes, finish, material, light, draw, face: (look) => face(look, material("face"), paper), /* (what is skin and hair on one body is told by that body alone: black hair next to a dark face made before it would be painted as skin) */ tailor: (b) => { skins.length = hairs.length = 0; return tailor(b); }, stance, setting: (_p, o) => retroSet(o),
  // nothing of the picture before is left in the far picture, which is taken before `near` and `draw` say what is now
  onPose: () => { U.uSec.value = 0; U.uClear.value = CLEAR; U.uDots.value.set(WIDE, 640); },
  near: (sf) => { clockTo(sf.pl.g / 30); return near(retro, sf); }, eye: eye as Look3["eye"],
  // paint of those years: a little dusty, never neon, never pure black or white
  tint: (hex, what) => {
    if (what === "set" && /^#(?:8a6a48|85683f)$/i.test(hex)) return FLOOD;
    // (the panes of a whole street that nobody has lit: the sky is in them, they are no dark holes)
    T.set(hex).getHSL(hsl, THREE.SRGBColorSpace); let { s, l } = hsl; const { h } = hsl; /* (the panes of a whole street have the sky in them, they are no dark holes) */ if (what !== "skin" && what !== "cloth" && h > 0.54 && h < 0.68 && s > 0.25 && l < 0.6) { l = 0.42 + l * 0.34; s *= 0.62; }
    if (what === "skin") { s = Math.min(0.62, s); l = Math.max(0.2, Math.min(0.72, l)); } else { s = Math.min(what === "cloth" ? 0.72 : 0.6, s * 0.9); l = Math.max(0.1, Math.min(0.84, l)); }
    const out = `#${T.setHSL(h, s, l, THREE.SRGBColorSpace).getHexString(THREE.SRGBColorSpace)}`;
    if (what === "skin") { T.set(out); const g = T.g / T.r, b = T.b / T.r; if (!skins.some(([x, y]) => x === g && y === b)) { if (skins.length > 200) skins.shift(); skins.push([g, b]); } }
    return out;
  },
  tone: { mapping: THREE.NoToneMapping, exposure: 1 }, eyes: "flat", far: { blur: 0 }, shadow: { size: 1024, radius: 1.5 },
};
hair.is = hairIs;
