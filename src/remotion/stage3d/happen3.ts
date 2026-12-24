import * as THREE from "three";
import { shade } from "../place/light";
import { FLOOR } from "../stage/catalog";
import { collapseAt, collapsePlan, erodeAt, erodePlan, eventSeed, growAt, growKind, growPlan, pieceBox, replacedPieces, revealOf, riseAt, timelapseAt, timelapseSubject, type GrowPlan, type PieceBox } from "../stage/events";
import type { ShotFrame } from "../stage/shotframe";
import { soaked, type Worldly } from "../stage/carry";
import { Px } from "./cast3";
import type { Look3 } from "./look3";
import { depthAt, rowOf, stand } from "./space3";

/**
 * What happens to the set itself, in 3D: a piece breaks into lumps, a plant or a house grows, a bank falls into the
 * river. The plans and the timing are stage/events.ts's; here every lump is a form made once and moved, and what grows
 * is made again in a few steps (a stop-motion growth is one new model per step).
 */
const STEPS = 14;
const COLOUR: Record<string, string> = { building: "#d8b48a", hut: "#c98a52", stall: "#d8402f", shop: "#e0a050", tree: "#5fa652", table: "#a5623a", bed: "#a5623a", sofa: "#c0483a", sign: "#2f7fc4", door: "#a5623a" };
export type Happen = { sf: ShotFrame; look: Look3; form: (key: string, make: () => THREE.Object3D) => THREE.Object3D; add: (o: THREE.Object3D) => void };
const kindIn = (sf: ShotFrame, id: string) => sf.pl.layout.placed.find((p) => p.id === id)?.kind;
/** the pieces an event draws in its own way now, so the set leaves them out */
export const replaced3 = (sf: ShotFrame): Set<string> => replacedPieces(sf.pl.shot, sf.pl.shotT, (id) => kindIn(sf, id));

export function happen3(x: Happen): void {
  const { pl, p2 } = x.sf, t = pl.shotT, evs = Array.isArray(pl.shot.events) ? pl.shot.events : [];
  for (const e of evs) {
    if (!e || typeof e !== "object") continue;
    const id = "on" in e ? e.on : "", kind = kindIn(x.sf, id ?? ""), box = id ? pieceBox(pl.layout, id) : null, seed = eventSeed(pl.seed, id ?? "");
    if (e.kind === "collapse" && box) {
      const plan = collapsePlan(box, seed), now = collapseAt(e, plan, t, p2.sec); if (!now.started) continue; const col = COLOUR[kind ?? ""] ?? "#b8794a", d = depthAt(Math.max(FLOOR + 20, box.y + box.h));
      plan.shards.forEach((s, i) => {
        const o = x.form(`shard|${id}|${seed}|${i}`, () => { const p = new Px(x.look, 0), w = Math.max(...s.poly.map((q) => q.x)) - Math.min(...s.poly.map((q) => q.x)), h = Math.max(...s.poly.map((q) => q.y)) - Math.min(...s.poly.map((q) => q.y)); p.box(-w * 0.46, -h * 0.46, w * 0.92, h * 0.92, shade(col, ((i * 37) % 10) / 40 - 0.12), { t: 70 }); return p.build(i); });
        const n = now.shards[i]; stand(o, s.cx + n.dx, s.cy + n.dy, d - (i % 5) * 0.12); o.rotation.z = (-n.rot * Math.PI) / 180; x.add(o);
      });
      if (now.dust && now.dust.a > 0.08 && !soaked((pl as Worldly).world)) for (let i = 0; i < 9; i++) { const u = (i / 8 - 0.5) * 2, o = x.form(`puff|${i % 3}`, () => { const p = new Px(x.look, 0); p.ball(0, 0, 70, 58, "#e6d3b2"); p.ball(48, 16, 46, 40, "#d8c09a"); return p.build(i); }); stand(o, now.dust.x + u * now.dust.w * 0.5, now.dust.y - (1 - Math.abs(u)) * now.dust.h * 0.4 - 20, d - 0.8, Math.max(0.05, now.dust.a) * (0.8 + (i % 3) * 0.25)); x.add(o); }
    } else if (e.kind === "grow" && box) {
      const gk = growKind(e.to, kind), tall = gk === "tree" || gk === "banyan" ? 900 : gk === "bamboo" ? 760 : Math.max(box.h, 420), w = Math.max(box.w, tall * 0.7);
      grown(x, `${id}|${seed}`, growPlan(gk, { x: box.x + box.w / 2 - w / 2, y: box.y + box.h - tall, w, h: tall }, seed), growAt(e, t));
    } else if (e.kind === "timelapse" && box) {
      const sub = timelapseSubject(kind), now = timelapseAt(e, t, sub);
      if (sub === "plant") grown(x, `${id}|${seed}`, growPlan(growKind(e.to, kind), box, seed), now.grow); else if (sub === "building") risen(x, `${id}|${seed}`, box, now.rise, seed);
    } else if (e.kind === "erode") {
      const plan = erodePlan(e.region, seed, pieceBox(pl.layout, e.region)), now = erodeAt(e, plan, t);
      plan.chunks.forEach((c, i) => { const n = now.chunks[i]; if (n.gone) return; const o = x.form(`bank|${seed}|${i}`, () => { const p = new Px(x.look, 0); p.box(-c.w / 2, -c.h, c.w, c.h, "#a87848", { t: 120 }); p.box(-c.w / 2 - 4, -c.h - 14, c.w + 8, 30, "#7fae4e", { t: 128 }); return p.build(i); }); stand(o, c.pivot.x - plan.side * c.w * 0.5 + n.dx, c.pivot.y + n.dy, depthAt(plan.land.y + 60)); o.rotation.z = (-n.rot * Math.PI) / 180; x.add(o); });
      now.splashes.forEach((s, i) => { const o = x.form(`plop|${i}`, () => { const p = new Px(x.look, 0); for (let k = 0; k < 7; k++) p.ball(Math.cos(k * 0.9) * 60, -30 - Math.abs(Math.sin(k * 1.7)) * 70, 13, 18, k % 2 ? "#bfe4f2" : "#6fb7e0"); return p.build(3); }); stand(o, s.x, s.y, depthAt(plan.land.y + 200), 0.3 + s.r / 70); x.add(o); });
    }
  }
}
function grown(x: Happen, id: string, plan: GrowPlan, p: number) {
  const n = Math.round(Math.max(0, Math.min(1, p)) * STEPS), k = n / STEPS, o = x.form(`grow|${id}|${plan.kind}|${n}`, () => {
    const q = new Px(x.look, 0), X = (v: number) => v - plan.base.x, Y = (v: number) => v - plan.base.y, green = plan.kind === "paddy" || plan.kind === "bamboo" || plan.kind === "plant" || plan.kind === "flower";
    q.ball(0, 4, 46, 16, "#8a5a34"); for (const s of plan.segs) { const r = revealOf(s.th0, s.th1, k); if (r > 0.02) q.roll([[X(s.x0), Y(s.y0)], [X(s.x0 + (s.x1 - s.x0) * r), Y(s.y0 + (s.y1 - s.y0) * r)]], Math.max(5, (s.w / 2) * (0.4 + k * 0.6)), green ? "#5f9f45" : "#8a5430"); }
    plan.leaves.forEach((l, i) => { const r = revealOf(l.th0, l.th1, k); if (r < 0.05) return; const R = l.r * r, c = l.kind === "bloom" ? "#e8486a" : l.kind === "grain" ? "#e6c24a" : ["#4c9a4a", "#5fb052", "#74bd55"][i % 3]; if (l.kind === "clump") q.ball(X(l.x), Y(l.y), R, R * 0.86, c, { z: (i % 3) * 24 - 24 }); else q.ball(X(l.x) + Math.sin((l.rot * Math.PI) / 180) * R, Y(l.y), R, R * 0.45, c, { rot: l.rot - 90, z: 8, rz: R * 0.3 }); }); return q.build(n);
  }); stand(o, plan.base.x, plan.base.y, depthAt(Math.max(FLOOR + 20, plan.base.y))); x.add(o);
}
function risen(x: Happen, id: string, box: PieceBox, k: number, seed: number) {
  const n = Math.round(k * STEPS), o = x.form(`rise|${id}|${n}`, () => {
    const q = new Px(x.look, 0), r = riseAt(box, n / STEPS, seed), Y = (y: number) => y - box.y - box.h; r.floors.forEach((f, i) => { if (f.walls < 0.05) return; const h = f.h * f.walls; q.box(-box.w / 2, Y(f.y + f.h) - h, box.w, h, i % 2 ? "#d8b48a" : "#e0c298", { t: 160 }); if (f.walls > 0.9) for (let j = 0; j < 3; j++) q.box(-box.w * 0.36 + j * box.w * 0.27, Y(f.y) + f.h * 0.26, box.w * 0.17, f.h * 0.46, f.lit > 0.5 ? "#ffe39a" : "#5a7a90", { t: 12, z: 82 }); });
    if (r.scaffold > 0.1) for (let i = 0; i < 4; i++) q.roll([[-box.w * 0.55 + i * box.w * 0.366, 0, 96], [-box.w * 0.55 + i * box.w * 0.366, -box.h * r.scaffold, 96]], 6, "#c89a4a"); return q.build(n);
  }); stand(o, box.x + box.w / 2, box.y + box.h, depthAt(Math.max(FLOOR + 20, box.y + box.h))); x.add(o);
}
/** how far off the wall of a cabin stands */
export const CABIN = 31.4;
/** the inside of a bus, a train or a plane: a wall with windows in it behind the people, a row of seats, a rail to hold */
export function cabinForm(look: Look3, plane: boolean): THREE.Group {
  const p = new Px(look, 0), wall = plane ? "#e9e3d6" : "#5fa79a", trim = plane ? "#c9d4dc" : "#f0e2bf", holes = plane ? [[60, 330], [405, 675], [750, 1020]] : [[60, 500], [580, 1020]], y0 = plane ? -860 : -930, y1 = plane ? -480 : -420; let x = -420;
  const board = (a: number, b: number, c: number, d: number) => p.box(a, b, c - a, d - b, wall, { t: 60 }); board(-420, -1900, 1500, y0); board(-420, y1, 1500, 420); for (const [a, b] of holes) { board(x, y0 - 4, a, y1 + 4); x = b; } board(x, y0 - 4, 1500, y1 + 4);
  for (const [a, b] of holes) { p.box(a - 16, y0 - 18, b - a + 32, 32, trim, { t: 90 }); p.box(a - 16, y1 - 14, b - a + 32, 36, trim, { t: 110 }); p.box(a - 16, y0, 30, y1 - y0, trim, { t: 90 }); p.box(b - 14, y0, 30, y1 - y0, trim, { t: 90 }); }
  if (!plane) { p.roll([[-420, -1010, 90], [1500, -1010, 90]], 9, "#b9c0cc", "metal"); for (let i = 0; i < 6; i++) { p.roll([[60 + i * 190, -1010, 90], [60 + i * 190, -950, 90]], 5, "#b9c0cc"); p.b.on().add(look.shapes.ring(0.26, 0.05), "#e8743b", (60 + i * 190) / 100, 9.2, 0.9); } }
  p.box(-420, -330, 1920, 26, shade(wall, -0.2), { t: 76 }); const y = (FLOOR - rowOf(CABIN)) / 100; for (let i = 0; i < 12; i++) p.b.on("ground").box(2.02, 0.3, 22, i % 2 ? "#8f7f8a" : "#9b8b94", -5 + i * 2, y - 0.05, 11); return p.build(5);
}
