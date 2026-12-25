import React from "react";
import type { P3 } from "../../recipe/math";
import type { Cam } from "../../stage/cam";
import { horizonOf, polyOf, project } from "../../stage/camera3";
import { H, W } from "../../stage/catalog";
import { fromMetres, METRE } from "../../stage/room";
import { restyle, type Paint } from "../../stage/restyle";
import { rand } from "../../stage/seed";
import { distanceAt, type Region, type Travel, type TravelItem, type TravelNow } from "../../stage/travel";
import { roadPalette, roadsideArt, type TravelLook } from "../../stage/travelview";
import { PX } from "./ride";
import { tone } from "./shapes";

/**
 * THE ROAD THROUGH A LENS: what `shot.travel` drives through, seen from wherever this set-up stands. The ground, the lane, the rails or
 * the water lie flat in the room and run back under the ride; houses, trees and poles stand on both sides at their own distance, so
 * the near ones whip past and the far ones creep, and from the front the whole street runs away behind the vehicle. Pure in time.
 */
type Lens = Extract<Cam, { kind: "lens" }>;
const RAD = Math.PI / 180, f1 = (v: number) => (Number.isFinite(v) ? Math.max(-9e3, Math.min(9e3, v)).toFixed(1) : "0");
const NEAR: Record<Region, string[]> = { city: ["pole", "stall", "lamp", "sign", "bush"], village: ["tree", "bush", "fence", "palm", "tree"], field: ["pole", "bush", "paddy", "tree"], river: ["reeds", "bush", "palm"], highway: ["pole", "kmpost", "tree", "bush", "tree", "pole", "sign"], forest: ["tree", "bush", "tree", "palm"], beach: ["palm", "bush"], sky: [], roofs: ["fence", "pole", "fence"] };
const MID: Record<Region, string[]> = { city: ["building", "shop", "building", "mosque", "billboard"], village: ["hut", "palm", "banana", "tree", "haystack"], field: ["paddy", "haystack", "tree", "hut"], river: ["tree", "palm", "hut"], highway: ["tree", "billboard", "tree", "factory"], forest: ["tree", "palm", "tree"], beach: ["palm", "hut"], sky: [], roofs: ["building"] };
const FAR: Record<Region, string> = { city: "skyline", village: "treeline", field: "treeline", river: "treeline", highway: "treeline", forest: "treeline", beach: "treeline", sky: "cloud", roofs: "skyline" };
/** a flat shape cut to the picture and a little round it: a road runs on for ever, its drawing does not */
const inFrame = (q: { x: number; y: number }[]): { x: number; y: number }[] => { let l = q.map(({ x, y }) => ({ x, y })); for (const [k, lim, s] of [["x", -40, 1], ["x", W + 40, -1], ["y", -40, 1], ["y", H + 40, -1]] as const) { const out: typeof l = [], d = (p: { x: number; y: number }) => (p[k] - lim) * s; for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length], da = d(a), db = d(b); if (da >= 0) out.push(a); if (da >= 0 !== db >= 0) { const u = da / (da - db); out.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }); } } l = out; } return l; };
/** one drawn px of a roadside thing in metres */
const M = 1 / 92;
export type RoadProps = { cam: Lens; tr: Travel; now: TravelNow; t: number; dur: number; sec: number; seed: number; look: TravelLook; dark: boolean; uid: string; /** the style's own hand for things at a distance and near by */ pen?: (depth: "far" | "mid" | "near") => Paint | undefined; /** its painted sky, a picture whose ground begins at `foot` */ sky?: { node: React.ReactNode; foot: number }; /** half the length and width of what drives there: nothing stands between it and the lens */ ride: { long: number; wide: number } };
export function roadThrough(p: RoadProps): { back: React.ReactNode; items: { key: string; z: number; node: React.ReactNode }[] } {
  const { cam, tr, now } = p, P = roadPalette(tr.light), water = now.bed === "water", air = now.bed === "air", gone = (now.dist / PX) * tr.dir, total = Math.max(1, distanceAt(tr, 1, p.dur) / PX), eye = cam.eye;
  const paint = (n: React.ReactNode, depth: "far" | "mid" | "near", key: string) => { const k = p.pen?.(depth); return k ? restyle(n, k, { dark: p.dark, uid: `${p.uid}rd` }, key) : n; };
  const regionAt = (x: number): Region => { const u = (x * tr.dir) / total; return tr.through[Math.max(0, Math.min(tr.through.length - 1, Math.floor(u * tr.through.length)))] ?? "village"; }, here = regionAt(gone);
  const line = horizonOf(cam) + (cam.f * eye[1]) / 420, gy = Math.max(-60, Math.min(H + 60, line)), turn = cam.yaw * RAD;
  const quad = (x0: number, z0: number, x1: number, z1: number, y = 0) => { const q = inFrame(polyOf(cam, ([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]] as P3[]).map(fromMetres))); return q.length < 3 ? "" : `M${q.map((a) => `${f1(a.x)} ${f1(a.y)}`).join("L")}Z`; };
  const flat = (d: string, fill: string, key: string) => (d ? <path key={key} d={d} fill={fill} /> : null), land = here === "beach" ? "#e3cb94" : here === "city" ? tone("#b8bcc8", tr.light === "night" ? -0.5 : 0) : here === "roofs" ? tone("#c3b8a6", tr.light === "night" ? -0.5 : 0) : P.verge;
  /** marks that lie on the road every `step` metres and run back as the ride goes on */
  const marks = (step: number, long: number, z0: number, z1: number, fill: string, key: string, far = 46) => { const out: React.ReactNode[] = [], first = Math.ceil((gone - far) / step); for (let i = first; i * step < gone + far; i++) { const x = i * step - gone; out.push(flat(quad(x, z0, x + long, z1), fill, `${key}${i}`)); } return out; };
  const Z0 = -4.6, Z1 = 2.1, ground: React.ReactNode[] = [];
  if (!air) {
    ground.push(<rect key="land" x={-20} y={f1(gy)} width={W + 40} height={f1(Math.max(0, H + 40 - gy))} fill={water ? P.water : land} />);
    if (water) { ground.push(flat(quad(-150, -60, 150, -34), land, "bank")); for (let i = 0; i < 44; i++) { const span = 60, x = (((rand(p.seed, `wx${i}`) * span - gone * (1 + 0.02 * i)) % span) + span) % span - span / 2, z = -30 + rand(p.seed, `wz${i}`) * 46, w = 0.7 + rand(p.seed, `ww${i}`) * 1.6; ground.push(flat(quad(x, z, x + w, z + 0.09 + 0.05 * Math.sin(p.sec * 2 + i)), i % 3 ? tone(P.water, 0.7) : P.water2, `w${i}`)); } }
    else if (now.bed === "rail") { ground.push(flat(quad(-150, -1.9, 150, 1.9), "#8f887c", "ballast"), ...marks(0.75, 0.26, -1.3, 1.3, P.trunk, "tie", 26)); for (const z of [-0.8, 0.8]) ground.push(flat(quad(-150, z - 0.05, 150, z + 0.05), P.metal, `rail${z}`)); }
    else if (here === "roofs") ground.push(...marks(3.2, 0.06, -5.4, 14, tone(land, -0.22), "j"), ...[-1.6, 2.2, 6].map((z) => flat(quad(-150, z, 150, z + 0.06), tone(land, -0.22), `s${z}`)));
    else { const road = now.bed === "road"; ground.push(flat(quad(-150, Z0 - 0.9, 150, Z1 + 0.9), P.soil, "side"), flat(quad(-150, Z0, 150, Z1), road ? P.road : tone(P.soil, -0.08), "road")); if (road) ground.push(flat(quad(-150, Z0 + 0.12, 150, Z0 + 0.24), P.dash, "e0"), flat(quad(-150, Z1 - 0.24, 150, Z1 - 0.12), P.dash, "e1"), ...marks(4.4, 2.1, -1.42, -1.28, P.dash, "d")); }
    if (!water && here !== "roofs") for (let i = 0; i < 40; i++) { const span = 56, x = (((rand(p.seed, `gx${i}`) * span - gone) % span) + span) % span - span / 2, side = i % 2 ? 1 : -1, z = side > 0 ? 3.4 + rand(p.seed, `gz${i}`) * 9 : -6 - rand(p.seed, `gz${i}`) * 16, w = 0.25 + rand(p.seed, `gw${i}`) * 0.7; ground.push(flat(quad(x, z, x + w, z + w * 0.35), here === "city" ? tone(land, i % 3 ? -0.3 : -0.18) : i % 3 ? P.leaf2 : tone(land, 0.45), `g${i}`)); }
  }
  // far away on every side: by the way one looks, not by where one is
  const far: React.ReactNode[] = [], step = 9; for (let i = Math.floor((turn / RAD - 60) / step); i <= (turn / RAD + 60) / step; i++) { const a = i * step * RAD, rel = Math.atan2(Math.sin(a - turn), Math.cos(a - turn)); if (Math.abs(rel) > 1.1) continue; const x = cam.cx + Math.tan(rel) * cam.f, k = cam.f / 5200, id = ((i % 40) + 40) % 40, v = rand(p.seed, `fv${id}`), it: TravelItem = { layer: "far", kind: FAR[here], x: 0, y: 0, s: 1, v, i: id, region: here }; far.push(<g key={`f${i}`} transform={`translate(${f1(x)} ${f1(air ? H * (0.15 + 0.7 * v) : gy + 4)}) scale(${(k * (air ? 2.4 : 2.6 + v)).toFixed(3)})`}>{roadsideArt(it, tr.light, p.look, p.sec)}</g>); }
  const back = <><rect x={-20} y={-20} width={W + 40} height={H + 40} fill={P.sky1} />{p.sky && gy > -40 ? <g transform={`translate(${W / 2} ${f1(gy - p.sky.foot * Math.max(0.6, gy / p.sky.foot))}) scale(${Math.max(0.6, gy / p.sky.foot).toFixed(3)}) translate(${-W / 2} 0)`}>{p.sky.node}</g> : <rect x={-20} y={-20} width={W + 40} height={H * 0.4} fill={P.sky0} opacity={0.6} />}{gy > -100 || air ? paint(<g>{far}</g>, "far", "far") : null}{paint(<g>{ground}</g>, "mid", "ground")}</>;
  // both sides of the road; what would stand between the lens and the ride is not there
  const items: { key: string; z: number; node: React.ReactNode }[] = []; if (!water || here !== "sky") for (const [row, z, cell, list, layer] of [["n", water ? -22 : -6.6, 5.2, NEAR, "near"], ["m", water ? -34 : -13.5, 6.4, MID, "mid"], ["o", 5, 6.1, NEAR, "near"], ["p", 12, 7.2, MID, "mid"]] as const) {
    if (air || (water && z > 0)) continue; const reach = 52, first = Math.ceil((gone - reach) / cell); for (let i = first; i * cell < gone + reach; i++) {
      const x0 = i * cell + (rand(p.seed, `${row}x${i}`) - 0.5) * cell * 0.5, x = x0 - gone, reg = regionAt(x0), kinds = list[reg]; if (!kinds.length || rand(p.seed, `${row}n${i}`) < 0.16) continue; const kind = kinds[Math.floor(rand(p.seed, `${row}k${i}`) * kinds.length)], s = project(cam, fromMetres([x, 0, z])); if (s.z < 5 || s.z > 330) continue;
      // before the ride as this lens sees it: the lens would look at a tree
      const mid = project(cam, fromMetres([0, 0, 0])).z, k = s.k * METRE * M; /* nothing stands between the lens and whoever rides: a tree is up to nine metres wide */ if (s.z < mid) { const w = 460 * k; if (s.x + w > W * 0.04 && s.x - w < W * 0.96) continue; } if (s.x < -420 * k - 60 || s.x > W + 420 * k + 60) continue;
      const v = rand(p.seed, `${row}v${i}`), it: TravelItem = { layer, kind, x: 0, y: 0, s: 1, v, i: Math.abs(i), region: reg }; items.push({ key: `rd${row}${i}`, z: s.z, node: paint(<g transform={`translate(${f1(s.x)} ${f1(s.y)}) scale(${(k * (0.9 + 0.25 * v)).toFixed(3)} ${(k * (0.9 + 0.25 * v) * Math.max(0.35, Math.cos(cam.pitch * RAD))).toFixed(3)})`}>{roadsideArt(it, tr.light, p.look, p.sec)}</g>, layer, `rd${row}${i}`) });
    }
  }
  if (air) for (let i = 0; i < 16; i++) { const span = 90, x = (((rand(p.seed, `cx${i}`) * span - gone * 0.8) % span) + span) % span - span / 2, z = -14 - rand(p.seed, `cz${i}`) * 40, y = -9 + rand(p.seed, `cy${i}`) * 20, s = project(cam, fromMetres([x, y, z])); if (s.z < 12) continue; const it: TravelItem = { layer: "mid", kind: "cloud", x: 0, y: 0, s: 1, v: rand(p.seed, `cv${i}`), i, region: "sky" }; items.push({ key: `cl${i}`, z: s.z, node: paint(<g transform={`translate(${f1(s.x)} ${f1(s.y)}) scale(${(s.k * METRE * M * 2.6).toFixed(3)})`}>{roadsideArt(it, tr.light, p.look, p.sec)}</g>, "far", `cl${i}`) }); }
  return { back, items };
}
