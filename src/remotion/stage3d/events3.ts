import * as THREE from "three";
import { placeFor } from "../place/plan";
import { FLOOR, W, type Layout } from "../stage/catalog";
import { collapseAt, collapsePlan, eventSeed, growAt, growKind, growPlan, pieceBox, revealOf, transformAt, type PieceBox } from "../stage/events";
import { rand } from "../stage/seed";
import type { ShotEvent } from "../stage/types";
import { cloudSprite, type Kit } from "./kit";
import { clamp, disposeTree, fin, hy, noInk, placeWorld3, sx, wx, type Frame3, type Live3, type Part3, type PlaceWorld3 } from "./place3";
import { piece3 } from "./world";

/**
 * CHANGE INSIDE A SHOT in Toon World (MASTER item 38, A7 in 3D): the 2D events' plans (stage/events.ts: pre-cut
 * shards, planned growth, the transform's mask timing), built as 3D objects with the same closed-form state.
 *
 *  - COLLAPSE: the piece's box is cut ONCE into the 2D plan's 8–16 shards; each shard is an instance of one box mesh
 *    (one draw call) that lets go, falls, spins, bounces once and lies there; a dust cloud rises as they land. The
 *    stage hides the whole piece once the collapse has started (`hidden`);
 *  - GROW: a sapling to a tree (or a banyan with its aerial roots, bamboo, paddy, a flower): trunk first, then the
 *    branches, then the leaves, each segment an instance of one cylinder and each leaf clump an instance of one ball
 *    (two draw calls), revealed by the 2D plan's thresholds;
 *  - TRANSFORM (transform_set): the place becomes another place. The new place is composed from `to` (a recipe or
 *    words, place/plan.ts placeFor, seeded) and the change runs part by part in the 2D mask's order: spreading out
 *    from the origin, dissolving at seeded moments, folding from one side, stretching away in depth, or sliding in.
 *    Old parts shrink away, new ones pop up; the sky turns over half-way; the grounds cross-fade.
 * Every event is keyed to the shot's time (0..1) and seed: the same frame always shows the same thing (T1). A shot
 * without events gets null. Nothing here throws.
 */
export type Events3 = Live3 & {
  /** set pieces the stage should hide at shot time t (a collapsed piece is its shards now) */
  hidden: (t: number) => Set<string>;
  /** the new place a transform composes (mount its onSet with the set if the wiring moves place parts there) */
  places: PlaceWorld3[];
  /** the shake a collapse gives the picture at shot time t (0..1), for the camera */
  shake: (t: number) => number;
};
export type Events3Ctx = {
  layout?: Pick<Layout, "placed" | "marks"> | null;
  seed?: number;
  /** the shot's length in seconds */
  sec?: number;
  /** the composed place of the shot (a transform changes its parts; a collapse or a growth can act on its parts too) */
  place?: PlaceWorld3 | null;
  hour?: number;
  kit?: Kit;
};

const SP = 1.45 / 100, UPY = 0.0115;
const smooth = (u: number) => { const x = clamp(u); return x * x * (3 - 2 * x); };
const backOut = (u: number) => { const x = clamp(u), c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

/** a piece's material colour for its shards, by what it is */
function shardColour(kind: string | undefined): string {
  const k = String(kind ?? "");
  if (/tree|bamboo|banyan/.test(k)) return "#7a5a3a";
  if (/hut|house|shack/.test(k)) return "#c8a070";
  if (/wall|building|brick|school/.test(k)) return "#b86a4a";
  if (/bridge|stall|table|bench|door|shelf/.test(k)) return "#8e5d3c";
  return "#c8b8a0";
}

/** COLLAPSE of a box on the stage (stage px) standing at world depth z. */
export function collapse3(ev: { t: number; d?: number }, box: PieceBox, opts: { z?: number; seed?: number; sec?: number; color?: string } = {}): Live3 & { started: (t: number) => boolean; shake: (t: number) => number } {
  const seed = fin(opts.seed, 1), sec = Math.max(0.1, fin(opts.sec, 4)), z0 = fin(opts.z, 1.2);
  const plan = collapsePlan(box, seed);
  const root = new THREE.Group(); root.name = "collapse3";
  const n = plan.shards.length;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.95 }), Math.max(1, n));
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  const base = new THREE.Color(opts.color ?? "#c8b8a0");
  const dims = plan.shards.map((s, i) => {
    const xs = s.poly.map((p) => p.x), ys = s.poly.map((p) => p.y);
    mesh.setColorAt(i, base.clone().offsetHSL(0, 0, (rand(seed, `c3.c${i}`) - 0.5) * 0.12));
    return { w: Math.max(0.15, (Math.max(...xs) - Math.min(...xs)) * SP), h: Math.max(0.15, (Math.max(...ys) - Math.min(...ys)) * UPY), d: 0.5 + rand(seed, `c3.d${i}`) * 0.9, dz: (rand(seed, `c3.z${i}`) - 0.5) * 1.6, tumble: (rand(seed, `c3.t${i}`) - 0.5) * 4 };
  });
  root.add(mesh);
  // the dust: a few soft cloud cards that swell and thin out
  const puffs = [0, 1, 2].map((i) => { const s = cloudSprite(); s.material = (s.material as THREE.SpriteMaterial).clone(); (s.material as THREE.SpriteMaterial).color.set("#cbb89a"); s.userData.i = i; root.add(s); return s; });
  for (const p of puffs) noInk(p);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const at = (t: number) => collapseAt(ev, plan, t, sec);
  const update = (frame: number, f: Frame3 = {}) => {
    const t = clamp(fin(f.shotT, 0)), now = at(t);
    mesh.visible = now.started;
    for (const s of now.shards) {
      const sh = plan.shards[s.i], d = dims[s.i];
      const k = s.landed ? 1 : clamp((t - fin(ev.t, 0)) * sec / Math.max(0.05, sh.delay + sh.fall));
      E.set(d.tumble * k * (s.landed ? 0.25 : 1), 0, (-s.rot * Math.PI) / 180);
      Q.setFromEuler(E);
      M4.compose(new THREE.Vector3(wx(sh.cx + s.dx), Math.max(d.h * 0.3, hy(sh.cy + s.dy)), z0 + d.dz * k), Q, new THREE.Vector3(d.w, d.h, d.d));
      mesh.setMatrixAt(s.i, M4);
    }
    mesh.instanceMatrix.needsUpdate = true;
    for (const p of puffs) {
      const dn = now.dust, i = p.userData.i as number;
      p.visible = !!dn && dn.a > 0.01;
      if (!dn) continue;
      (p.material as THREE.SpriteMaterial).opacity = dn.a * (0.8 - i * 0.15);
      p.scale.set(dn.w * SP * (0.8 + i * 0.25), dn.h * UPY * (0.9 + i * 0.2), 1);
      p.position.set(wx(dn.x) + (i - 1) * dn.w * SP * 0.25, dn.h * UPY * (0.35 + i * 0.12), z0 + 0.6 + i * 0.3);
    }
  };
  update(0);
  return {
    root, update: (fr, f) => { try { update(fr, f); } catch { /* keep rendering */ } },
    started: (t) => { try { return at(t).started; } catch { return false; } },
    shake: (t) => { try { return at(t).shake; } catch { return 0; } },
    dispose: () => disposeTree(root),
  };
}

/** GROW: a plant from the 2D growth plan, in a box on the stage (stage px), standing at world depth z. */
export function grow3(ev: { t: number; d?: number; to?: string }, box: PieceBox, opts: { z?: number; seed?: number; kind?: unknown; pieceKind?: string } = {}): Live3 {
  const seed = fin(opts.seed, 1), z0 = fin(opts.z, 1.2);
  const plan = growPlan(growKind(opts.kind ?? ev.to, opts.pieceKind), box, seed);
  const root = new THREE.Group(); root.name = "grow3";
  const segs = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 7).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9 }), Math.max(1, plan.segs.length));
  const leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.85 }), Math.max(1, plan.leaves.length));
  for (const m of [segs, leaves]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; root.add(m); }
  const bark = new THREE.Color(plan.kind === "bamboo" ? "#8aa84a" : plan.kind === "paddy" ? "#6fae46" : plan.kind === "plant" || plan.kind === "flower" ? "#5f9a3a" : "#7a5a3a");
  plan.segs.forEach((s, i) => segs.setColorAt(i, s.root ? new THREE.Color("#8a7262") : bark.clone().offsetHSL(0, 0, (rand(seed, `g3.s${i}`) - 0.5) * 0.08)));
  plan.leaves.forEach((l, i) => leaves.setColorAt(i, new THREE.Color(l.kind === "bloom" ? "#e8452c" : l.kind === "grain" ? "#e2b23c" : rand(seed, `g3.l${i}`) > 0.5 ? "#4f9a3a" : "#5fae46")));
  // a little depth for every branch and clump, so the tree is round and not a cut-out
  const dz = (k: string) => (rand(seed, `g3.z${k}`) - 0.5) * 1.4;
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const update = (_frame: number, f: Frame3 = {}) => {
    const p = growAt(ev, clamp(fin(f.shotT, 0)));
    plan.segs.forEach((s, i) => {
      const r = revealOf(s.th0, s.th1, p), zA = i ? dz(`s${i}a`) * 0.5 : 0, zB = i ? dz(`s${i}`) : 0;
      const a = new THREE.Vector3(wx(s.x0), hy(s.y0), z0 + zA), b0 = new THREE.Vector3(wx(s.x1), hy(s.y1), z0 + zB);
      const dir = b0.sub(a), len = dir.length() * r;
      if (len < 1e-3) { M4.makeScale(0, 0, 0); segs.setMatrixAt(i, M4); return; }
      Q.setFromUnitVectors(UP, dir.normalize());
      const rad = Math.max(0.03, (s.w / 2) * SP) * (0.4 + 0.6 * r);
      M4.compose(a, Q, new THREE.Vector3(rad, len, rad)); segs.setMatrixAt(i, M4);
    });
    plan.leaves.forEach((l, i) => {
      const r = backOut(revealOf(l.th0, l.th1, p)), rad = l.r * SP * (l.kind === "clump" ? 1.1 : l.kind === "leaf" ? 0.55 : 0.6) * r;
      M4.compose(new THREE.Vector3(wx(l.x), hy(l.y), z0 + dz(`l${i}`)), Q.identity(), new THREE.Vector3(rad, rad * (l.kind === "leaf" ? 0.45 : 0.85), rad));
      leaves.setMatrixAt(i, M4);
    });
    segs.instanceMatrix.needsUpdate = true; leaves.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { root, update: (fr, f) => { try { update(fr, f); } catch { /* keep rendering */ } }, dispose: () => disposeTree(root) };
}

/**
 * TRANSFORM a place into another (transform_set): `from` is the place now (place3), `to` a recipe or words. The new
 * place is built here and mounted in `root`; the old one's parts are shrunk away in the mask's order.
 */
export function transform3(ev: Extract<ShotEvent, { kind: "transform_set" }>, opts: { from?: PlaceWorld3 | null; seed?: number; hour?: number; kit?: Kit; origin?: { x: number; y: number } | null } = {}): (Live3 & { to: PlaceWorld3 | null }) | null {
  const seed = eventSeed(fin(opts.seed, 1), String(ev.to ?? "to"));
  let to: PlaceWorld3 | null = null;
  try { to = placeWorld3(placeFor(String(ev.to ?? ""), { seed }), { hour: opts.hour, kit: opts.kit }); } catch { to = null; }
  const from = opts.from ?? null;
  if (!to && !from) return null;
  const root = new THREE.Group(); root.name = "transform3";
  if (to) root.add(to.root);
  const style = (["spread", "dissolve", "fold", "stretch", "slide"] as const).includes(ev.style) ? ev.style : "dissolve";
  const o = opts.origin && Number.isFinite(opts.origin.x) ? opts.origin : { x: W / 2, y: FLOOR + 200 };
  const ox = wx(o.x);
  /** each part's own moment in the change (0..1), by the style's order */
  const when = (p: Part3, i: number, salt: string) => {
    const x = p.base.x, z = p.base.z;
    switch (style) {
      case "spread": return clamp(Math.hypot(x - ox, (z - 2.5) * 0.8) / 70);
      case "fold": return clamp((sx(x) + 200) / (W + 400));
      case "stretch": return clamp((-z + 10) / 70);
      case "slide": return 0.5;
      default: return rand(seed, `tf3.${salt}.${i}`) * 0.85;
    }
  };
  const fromParts = (from?.parts ?? []).map((p, i) => ({ p, th: when(p, i, "a"), s0: p.obj.scale.clone(), x0: p.base.x }));
  const toParts = (to?.parts ?? []).map((p, i) => ({ p, th: when(p, i, "b"), s0: p.obj.scale.clone(), x0: p.base.x }));
  const fade = (m: THREE.Mesh | null, k: number) => {
    if (!m) return;
    const mt = m.material as THREE.MeshStandardMaterial;
    const want = k < 0.999;
    if (mt.transparent !== want) { mt.transparent = want; mt.needsUpdate = true; }
    mt.opacity = k; m.visible = k > 0.01;
  };
  if (to?.ground) to.ground.position.y = -0.012;
  const update = (frame: number, f: Frame3 = {}) => {
    const t = clamp(fin(f.shotT, 0));
    const now = transformAt({ t: ev.t, d: ev.d, style: ev.style }, t, seed, o);
    const p = now.started ? now.p : 0;
    to?.update(frame, f);
    for (const q of fromParts) {
      const k = 1 - smooth((p - q.th) / 0.15);
      q.p.obj.scale.copy(q.s0).multiplyScalar(Math.max(1e-4, k));
      q.p.obj.visible = k > 0.002;
      if (style === "slide") q.p.obj.position.x = q.x0 - p * 90;
    }
    for (const q of toParts) {
      const k = style === "slide" ? 1 : backOut((p - q.th - 0.04) / 0.18);
      q.p.obj.scale.copy(q.s0).multiplyScalar(Math.max(1e-4, k));
      q.p.obj.visible = p > 0 && k > 0.002;
      if (style === "slide") q.p.obj.position.x = q.x0 + (1 - p) * 90;
    }
    // the sky turns over half-way; the grounds and waters cross-fade
    if (from?.sky) from.sky.visible = p < 0.5;
    if (to?.sky) to.sky.visible = p >= 0.5;
    fade(from?.ground ?? null, 1 - p); fade(to?.ground ?? null, p);
    if (from?.water) from.water.mesh.visible = p < 0.5;
    if (to?.water) to.water.mesh.visible = p >= 0.5;
    if (to) to.root.visible = p > 0;
  };
  update(0);
  return {
    root, to,
    update: (fr, f) => { try { update(fr, f); } catch { /* keep rendering */ } },
    dispose: () => { to?.dispose(); disposeTree(root); },
  };
}

/**
 * Every 3D event of a shot (collapse, grow, transform_set; ≤ 2 per shot, one transform, as T8 allows). `events` is
 * shot.events, read leniently; set pieces are found in the layout (their stage box, their world depth).
 */
export function events3(events: unknown, ctx: Events3Ctx = {}): Events3 | null {
  const list = (Array.isArray(events) ? events : []).filter((e): e is ShotEvent => !!e && typeof e === "object" && typeof (e as ShotEvent).kind === "string" && Number.isFinite((e as { t?: unknown }).t));
  const mine = list.filter((e) => e.kind === "collapse" || e.kind === "grow" || e.kind === "transform_set").slice(0, 2);
  if (!mine.length) return null;
  const root = new THREE.Group(); root.name = "events3";
  const seed = fin(ctx.seed, 1), sec = Math.max(0.1, fin(ctx.sec, 4));
  const lives: Live3[] = [], hides: { on: string; started: (t: number) => boolean }[] = [], shakes: ((t: number) => number)[] = [], places: PlaceWorld3[] = [];
  let transforms = 0;
  const kindOf = (id: string) => ctx.layout?.placed?.find((p) => p.id === id)?.kind;
  const zOf = (id: string) => { try { const v = ctx.layout && "spots" in ctx.layout ? piece3(id, ctx.layout as Layout) : null; return v ? v.z : 1.2; } catch { return 1.2; } };
  for (const e of mine) {
    try {
      if (e.kind === "collapse") {
        const box = pieceBox(ctx.layout ?? null, e.on);
        if (!box) continue;
        const c = collapse3(e, box, { z: zOf(e.on), seed: eventSeed(seed, e.on), sec, color: shardColour(kindOf(e.on)) });
        lives.push(c); root.add(c.root); hides.push({ on: e.on, started: c.started }); shakes.push(c.shake);
      } else if (e.kind === "grow") {
        const box = pieceBox(ctx.layout ?? null, e.on) ?? { x: W / 2 - 200, y: FLOOR - 700, w: 400, h: 700 };
        const g = grow3(e, box, { z: zOf(e.on), seed: eventSeed(seed, e.on), kind: e.to, pieceKind: kindOf(e.on) });
        lives.push(g); root.add(g.root);
      } else if (e.kind === "transform_set" && transforms++ === 0) {
        const tf = transform3(e, { from: ctx.place ?? null, seed, hour: ctx.hour, kit: ctx.kit });
        if (tf) { lives.push(tf); root.add(tf.root); if (tf.to) places.push(tf.to); }
      }
    } catch { /* one event that cannot be built is left out; the shot plays */ }
  }
  if (!lives.length) return null;
  return {
    root, places,
    update: (frame, f) => { for (const l of lives) l.update(frame, f); },
    hidden: (t) => new Set(hides.filter((h) => h.started(t)).map((h) => h.on)),
    shake: (t) => shakes.reduce((m, s) => Math.max(m, s(t)), 0),
    dispose: () => { for (const l of lives) l.dispose(); },
  };
}
