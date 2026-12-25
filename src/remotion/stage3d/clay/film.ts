import * as THREE from "three";
import { lampAt } from "./table";

/**
 * THE LENS OF A SMALL WORLD. Filmed from a hand's breadth away only a narrow slice is sharp: the wall behind the people is soft, and what
 * lies before them too. One full picture with its depths, three small ones to blur what is out of focus (a sharp person gives nothing to
 * the blur behind them, or they would glow), one to put it together. A weak phone gets the plain picture: its lamp is in the surfaces.
 */
type Kit = { w: number; h: number; a: THREE.WebGLRenderTarget; b: THREE.WebGLRenderTarget; c: THREE.WebGLRenderTarget; scene: THREE.Scene; quad: THREE.Mesh; cam: THREE.OrthographicCamera; take: THREE.ShaderMaterial; soft: THREE.ShaderMaterial; last: THREE.ShaderMaterial; ok: boolean };
const kits = new WeakMap<THREE.WebGLRenderer, Kit>();
const VS = "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}";
const COC = `uniform sampler2D dT;uniform vec2 nf;uniform vec4 fo;float coc(vec2 p){float z=texture2D(dT,p).r*2.-1.;float d=2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x));return max(smoothstep(0.,1.,(d-fo.y)/(fo.y*.5+2.)),smoothstep(0.,1.,(fo.x-d)/(fo.x*.55)));}\n`;
function kitOf(r: THREE.WebGLRenderer, w: number, h: number): Kit {
  const had = kits.get(r); if (had && had.w === w && had.h === h) return had; if (had) for (const t of [had.a, had.b, had.c]) t.dispose();
  const depth = new THREE.DepthTexture(w, h, THREE.UnsignedIntType), a = new THREE.WebGLRenderTarget(w, h, { samples: 4, depthTexture: depth, colorSpace: THREE.SRGBColorSpace }), q = { depthBuffer: false } as const, qw = Math.round(w / 4), qh = Math.round(h / 4);
  // the tone of the picture is given to it as on the page itself, so what is soft and what is sharp have one colour, and the light step has it too
  (a as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true; a.texture.internalFormat = "RGBA8";
  const b = new THREE.WebGLRenderTarget(qw, qh, q), c = new THREE.WebGLRenderTarget(qw, qh, q), raw = { depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, vertexShader: VS };
  const eye = { dT: { value: depth }, nf: { value: new THREE.Vector2() }, fo: { value: new THREE.Vector4() } };
  const take = new THREE.ShaderMaterial({ ...raw, uniforms: { ...eye, t: { value: a.texture }, d: { value: new THREE.Vector2(1 / w, 1 / h) } }, fragmentShader: `varying vec2 u;uniform sampler2D t;uniform vec2 d;${COC}void main(){vec4 s=vec4(0.);for(int i=0;i<4;i++){vec2 p=u+d*vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);float k=coc(p);s+=vec4(texture2D(t,p).rgb*k,k);}gl_FragColor=s*.25;}` });
  const soft = new THREE.ShaderMaterial({ ...raw, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, fragmentShader: "varying vec2 u;uniform sampler2D t;uniform vec2 d;void main(){vec4 s=texture2D(t,u)*.2;for(int i=1;i<=4;i++){float k=.2-float(i)*.04;s+=(texture2D(t,u+d*float(i))+texture2D(t,u-d*float(i)))*k*.99;}gl_FragColor=s;}" });
  const last = new THREE.ShaderMaterial({ ...raw, uniforms: { ...eye, t: { value: a.texture }, g: { value: b.texture } }, fragmentShader: `varying vec2 u;uniform sampler2D t,g;${COC}void main(){vec3 c=texture2D(t,u).rgb;vec4 s=texture2D(g,u);if(fo.z>0.&&s.a>.004)c=mix(c,s.rgb/s.a,smoothstep(.08,.75,coc(u)));vec2 v=(u-.5)*vec2(.9,1.);c*=1.-fo.w*smoothstep(.12,.62,dot(v,v)*1.9);gl_FragColor=vec4(c,1.);}` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), last), scene = new THREE.Scene(); quad.frustumCulled = false; scene.add(quad);
  const k: Kit = { w, h, a, b, c, scene, quad, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), take, soft, last, ok: true };
  // a card that cannot make such a picture says so: it gets the plain one
  r.setRenderTarget(a); const gl = r.getContext(); k.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; r.setRenderTarget(null);
  kits.set(r, k); return k;
}
let wet = (): THREE.Material | null => null;
/** look.ts hands over its water (it reads this file, not the other way round) */
export const setWet = (f: () => THREE.Material) => { wet = f; };
export function film(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, w: number, h: number): void {
  // (the brown water of a flood is wet clay too: rolled in folds, with pale thumbed crests)
  // (the sheet is kept from picture to picture: where the water is not brown it gets its own surface back)
  for (const g of scene.children) for (const q of g.children) { const o = q as THREE.Mesh; if (o.isMesh && !o.castShadow && (Array.isArray(o.userData.n) || o.geometry.getAttribute("position")?.count === 73 * 57)) { o.userData.dry ??= o.material; o.material = lampAt.brown ? wet() ?? o.material : o.userData.dry; } }
  // what is soft at the edge belongs to the lens: it goes with every picture of it, also while the puppets hold still
  for (const g of scene.children) for (const o of g.children) { const q = o.userData.at as { cx: number; cy: number; size: number; flip: boolean } | undefined; if (!q) continue; const P = cam.projectionMatrix.elements, D = 1.4, k = 2 / 1080 / P[0] * D; cam.updateMatrixWorld(); o.position.set((((q.cx / 540 - 1) + P[8]) / P[0]) * D, ((1 - q.cy / 960 + P[9]) / P[5]) * D, -D).applyMatrix4(cam.matrixWorld); o.quaternion.setFromRotationMatrix(cam.matrixWorld); o.scale.set((q.flip ? -1 : 1) * q.size * k, q.size * k, 1); o.updateMatrixWorld(); }
  const f = lampAt.focus, plain = () => { r.setRenderTarget(null); r.render(scene, cam); };
  if ((f.blur <= 0 && f.corner <= 0) || r.getContextAttributes?.()?.antialias === false || !(r.getContext?.() instanceof WebGL2RenderingContext)) return plain();
  const k = kitOf(r, w, h); if (!k.ok) return plain();
  const e = cam.projectionMatrix.elements, n = e[14] / (e[10] - 1), fa = e[14] / (e[10] + 1), U = k.last.uniforms; U.nf.value.set(n, fa); U.fo.value.set(f.a, f.b, f.blur, f.corner);
  r.setRenderTarget(k.a); r.clear(); r.render(scene, cam); const shadows = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false;
  const pass = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { k.quad.material = m; r.setRenderTarget(to); r.render(k.scene, k.cam); };
  if (f.blur > 0) { pass(k.take, k.b); const S = k.soft.uniforms, s = f.blur / 4 / 2.4; S.t.value = k.b.texture; S.d.value.set((s * 1080) / 1080 / k.b.width * (w / 1080), 0); pass(k.soft, k.c); S.t.value = k.c.texture; S.d.value.set(0, (s / k.b.height) * (w / 1080)); pass(k.soft, k.b); }
  pass(k.last, null); r.shadowMap.needsUpdate = shadows;
}
