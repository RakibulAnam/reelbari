import * as THREE from "three";
import type { ActorNow, Play } from "../stage/play";
import type { CamKey } from "../stage/types";
import { builtMidY } from "./built3";
import { actor3, head3, x3 } from "./world";
import { FLOOR } from "../stage/catalog";

/**
 * The 3D stage's camera (Toon World, voxel, toy): where it stands for a framing, what it looks at and how much
 * height it shows. The same grammar as the 2D stage (frame2d.ts): the wide holds the whole cast with room at the
 * sides; two is everybody near the one the shot is on, head to toe; medium is one person head to toe with room
 * around them; close is a face (people only); a creature is framed by its width as well as its height. A push or a
 * camera move never tightens a framing past its size's ceiling.
 */
const W = 1080, H = 1920;
export const FOV = 30;
export const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
export type Cam = { pos: THREE.Vector3; look: THREE.Vector3 };
/** half a head, in world units: how far the top of a head is above its centre */
const HEAD_R = 0.85;
/** a person in the world, about 6.9 units tall */
const PERSON = 6.9;
/** the side room every framing keeps beyond the outermost body (world units, each side, past half a body) */
const SIDE = 2.5;
/** the tightest the push and the moves may take each size, relative to its own framing */
const PUSH_CAP: Record<CamKey["size"], number> = { wide: 1.06, two: 1.12, medium: 1.18, close: 1.3, insert: 1.3 };
/** how much height each size shows (world units) */
const SHOW = { two: 14, medium: 15, close: 10.5 };

/** how wide and tall a designed thing or creature stands (world units) */
const thingSize = (th: { height?: number | null; creature?: unknown }) => { const tall = (th.height ?? 1) * PERSON; return { tall, wide: tall * (th.creature ? 1.7 : 0.9) }; };

export function frame3(k: CamKey, pl: Play, pl2d: boolean): Cam {
  const { actors, layout, things } = pl;
  const seen = actors.filter((a) => !a.spot.endsWith(".outside") && !a.spot.startsWith("off"));
  // the angle the director asked for: low looks up at people (drama), high looks down, side is a profile
  const tilt = k.angle === "low" ? -0.14 : k.angle === "high" ? 0.28 : 0, swing = k.angle === "side" ? (seen.length >= 2 ? 0.28 : 0.45) : 0;
  const at = (look: THREE.Vector3, height: number, az0: number, el0: number): Cam => {
    const az = az0 + (az0 < 0 ? -swing : swing), el = el0 + tilt;
    const dist = height / 2 / TAN;
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const pos = look.clone().addScaledVector(dir, dist);
    // a room has a ceiling: looking down from above it would show only its far side
    if (pl.plan.place === "room" && k.angle === "high") pos.y = Math.min(pos.y, 15.5);
    return { pos, look };
  };
  const mark = k.on ? layout.marks[k.on] : undefined;
  // an insert looks at a piece from in front of the people, so nobody's head fills the frame
  if (k.size === "insert" && mark) return at(new THREE.Vector3(x3(mark.x, layout, k.on), Math.max(1.2, builtMidY(layout.placed.find((p) => p.id === k.on)?.build) ?? (FLOOR - mark.y) / 100), 0.4), Math.min(9, Math.max(6, mark.h / 100) * 0.9), 0.12, 0.04);
  const heads = seen.map((x) => { const th = things.get(x.who); const sz = th ? thingSize(th) : null; return { a: x, h: head3(x, layout, things, pl2d), half: sz ? sz.wide / 2 : 0.8 }; });
  const one = heads.find((x) => x.a.who === k.on) ?? (k.size === "wide" ? undefined : heads[0]);
  /** frames a group whole: everybody fits across with room at the sides, heads `top` of the way down, floor below */
  const group = (hs0: typeof heads, minH: number, top = 0.3, side = SIDE) => {
    // anybody the frame would cut at its edge is taken in whole too
    let hs = hs0, l = 0, r = 0, height = minH;
    for (let pass = 0; pass < 4; pass++) {
      l = Math.min(...hs.map((x) => x.h.x - x.half)); r = Math.max(...hs.map((x) => x.h.x + x.half));
      height = Math.max(minH, (r - l + 2 * side) * (H / W));
      const cx = (l + r) / 2, hw = (height * (W / H)) / 2;
      const cut = heads.filter((o) => !hs.includes(o) && o.h.x + o.half > cx - hw && o.h.x - o.half < cx + hw);
      if (!cut.length) break;
      hs = [...hs, ...cut];
    }
    const headTop = Math.max(...hs.map((x) => x.h.y)) + HEAD_R;
    const z = hs.reduce((q, x) => q + x.h.z, 0) / hs.length;
    return at(new THREE.Vector3((l + r) / 2, headTop - (0.5 - top) * height, z), height, 0, 0.13);
  };
  // the establishing shot: the whole place with everybody in it whole, the people small
  if (!one || k.size === "wide") {
    // the whole place, but never so far that the cast is a speck: a cast of small creatures is seen from nearer
    const tallest = Math.max(0, ...seen.map((x) => { const th = things.get(x.who); return th ? thingSize(th).tall : PERSON; }));
    const minH = Math.max(14, Math.min(pl.plan.place === "room" ? 23 : 26, tallest * 3.3));
    if (!heads.length) return at(new THREE.Vector3(0, 6.2, 2.6), minH, 0, 0.1);
    return group(heads, minH, 0.42, SIDE + 0.5);
  }
  if (k.size === "two" && heads.length >= 2) {
    // the two (at most three) nearest the one the shot is on
    const near = [...heads].sort((p, q) => Math.abs(p.h.x - one.h.x) - Math.abs(q.h.x - one.h.x)).slice(0, 3);
    return group(near, SHOW.two);
  }
  const a = one.a, hd = one.h;
  // a designed thing or a creature is framed whole, by its width as much as its height, at its own middle
  const th = things.get(a.who);
  if (th) {
    const { tall, wide } = thingSize(th), base = actor3(a, layout).pos;
    const height = Math.max(8, tall * (k.size === "close" ? 1.6 : 2.2), (wide + 2) * (H / W));
    return at(new THREE.Vector3(hd.x, base.y + tall * 0.5 + height * 0.06, hd.z), height, a.face * 0.12, 0.05);
  }
  // a little to the side the actor faces, so there is depth in the shot
  const side = a.face * (a.pose.lean < -45 ? 0.05 : 0.16);
  // a close-up: head and shoulders, the face in the upper part of the frame (clear of the caption)
  if (k.size === "close") return at(hd.clone().add(new THREE.Vector3(0, -0.12 * SHOW.close, 0)), SHOW.close, side, 0.03);
  // a medium shot is one person head to toe. A neighbour is either wholly in it or wholly out of it, never cut by the edge
  const height = SHOW.medium, halfW = (height * (W / H)) / 2;
  const others = heads.filter((x) => x !== one && Math.abs(x.h.x - hd.x) < halfW + x.half + 0.8);
  const close2 = others.filter((x) => Math.abs(x.h.x - hd.x) <= halfW - x.half);
  if (close2.length) return group([one, ...close2.slice(0, 2)], height);
  let lx = hd.x + a.face * 0.3;
  for (const o of others) lx += (hd.x > o.h.x ? 1 : -1) * Math.max(0, Math.min(1.6, halfW + o.half + 0.4 - Math.abs(o.h.x - lx)));
  // whoever the shift could not clear is taken in whole instead
  const cut = heads.filter((o) => o !== one && o.h.x + o.half > lx - halfW && o.h.x - o.half < lx + halfW && (o.h.x - o.half < lx - halfW || o.h.x + o.half > lx + halfW));
  if (cut.length) return group([one, ...cut], height);
  return at(new THREE.Vector3(lx, hd.y + HEAD_R - 0.2 * height, hd.z), height, side, 0.12);
}

export function cameraFor3(pl: Play, pl2d: boolean): Cam {
  // something is happening: the camera holds whoever does it and what it is done to, whatever the shot was
  if (pl.act.focus) {
    const f = pl.act.focus, xa = x3(f.x0 + 60), xb = x3(f.x1 - 60), height = Math.max(15, (Math.abs(xb - xa) + 2 * SIDE + 1.6) * (H / W)), dist = height / 2 / TAN, el = 0.13;
    const look = new THREE.Vector3((xa + xb) / 2, 3.3 + height * 0.08, 3.4);
    return { pos: look.clone().add(new THREE.Vector3(0, Math.sin(el) * dist, Math.cos(el) * dist)), look };
  }
  let c = frame3(pl.cam, pl, pl2d);
  if (pl.camFrom && pl.glide < 1) { const f = frame3(pl.camFrom, pl, pl2d); c = { pos: f.pos.lerp(c.pos, pl.glide), look: f.look.lerp(c.look, pl.glide) }; }
  // the slow push in, and any move's zoom, held to the size's ceiling
  const cap = PUSH_CAP[pl.cam.size] ?? 1.18;
  const push = Math.max(0.5, Math.min(cap, pl.push));
  const d = c.pos.clone().sub(c.look);
  const out = { pos: c.look.clone().addScaledVector(d, 1 / push), look: c.look };
  // with flat people the camera stands lower, nearer eye level, and drifts a little like a hand-held shot
  if (pl2d) { out.pos.y = Math.max(2.2, out.pos.y - d.length() * 0.015); const loose = pl.cam.size === "wide" || pl.cam.size === "two" ? 0.3 : 0.6; out.pos.x += Math.sin(pl.g / 70) * 0.4 * loose; out.pos.y += Math.sin(pl.g / 53) * 0.15 * loose; }
  return out;
}

/** where an actor's body falls in the picture of a camera (0..1 across and down), for the framing check */
export function project3(cam: Cam, a: ActorNow, pl: Play, pl2d = true): { l: number; r: number; t: number; b: number } | null {
  const p = new THREE.PerspectiveCamera(FOV, W / H, 0.1, 500);
  p.position.copy(cam.pos); p.up.set(0, 1, 0); p.lookAt(cam.look); p.updateMatrixWorld(); p.updateProjectionMatrix();
  const th = pl.things.get(a.who), sz = th ? thingSize(th) : { tall: PERSON, wide: 1.6 };
  const base = actor3(a, pl.layout).pos, hd = head3(a, pl.layout, pl.things, pl2d);
  const top = th ? base.y + sz.tall : hd.y + HEAD_R;
  const pts = [[-1, base.y], [1, base.y], [-1, top], [1, top]].map(([sx, y]) => new THREE.Vector3((th ? base.x : hd.x) + (sx * sz.wide) / 2, y, base.z).project(p));
  if (pts.some((q) => q.z > 1 || !Number.isFinite(q.x))) return null;
  const xs = pts.map((q) => (q.x + 1) / 2), ys = pts.map((q) => (1 - q.y) / 2);
  return { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) };
}
