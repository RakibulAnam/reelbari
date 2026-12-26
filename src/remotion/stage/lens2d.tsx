import React from "react";
import { partOf, type Ctx } from "../place/parts";
import { setThing } from "../place/things";
import { placeLight, type PlaceLight } from "../place/light";
import type { PartUse, PlacePlan, PlanLayer } from "../place/types";
import type { Loose } from "./action";
import type { Cam, P3 } from "./cam";
import { horizonOf, intoLens, polyOf, project } from "./camera3";
import { FLOOR, H, W, type Placed, type SetPlan } from "./catalog";
import { WALL_D, footOf, pieceDepth, type LensFrame } from "./lensframe";
import type { ActorNow } from "./play";
import { restyle, type Paint } from "./restyle";
import { fromMetres, roomAt } from "./room";
import { handDown, type ArtStyle } from "./styles/common";

/**
 * THE SET THROUGH A REAL LENS, for the styles that are drawn flat. The place plan and the pieces are the same as ever; here each of
 * them stands in the room and is put where the camera sees it:
 *   sky and far picture   a ring round the place: it slides as the camera turns and its foot stays on the horizon's ground
 *   walls, ceiling, floor the four walls, the ground, its boards, tiles or road, as flat shapes in the style's own paint
 *   furniture, people     each on its own plane at its own distance, painted from the farthest to the nearest FROM THIS CAMERA
 *   near layer            one dark flat shape at one edge
 * A style of cards (projection "cards") keeps its drawn world whole: its planes slide and grow, nothing is seen from the side.
 */
type Pt = { x: number; y: number };
type Lens = Extract<Cam, { kind: "lens" }>;
const RAD = Math.PI / 180, F = 3000, f1 = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : "0"), f3 = (v: number) => (Number.isFinite(v) ? v.toFixed(4) : "0"), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** the inside of a drawn room, room units: its walls, how far it comes towards us, its ceiling */
const ROOM = { x: 11.4, back: -WALL_D, front: -13, top: 14.6 };
/** cut to a little more than the picture, by true cuts: a far corner that is only pulled in would turn every edge that leads to it */
const cutTo = (l: readonly Pt[]): Pt[] => { let q = [...l]; for (const [ax, lim, s] of [["x", -400, 1], ["x", W + 400, -1], ["y", -400, 1], ["y", H + 400, -1]] as const) { const inn = (p: Pt) => (p[ax] - lim) * s >= 0; q = q.flatMap((a, i) => { const b = q[(i + 1) % q.length], u = (lim - a[ax]) / (b[ax] - a[ax] || 1), m = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; return [...(inn(a) ? [a] : []), ...(inn(a) !== inn(b) ? [m] : [])]; }); } return q; };
const path = (l0: readonly Pt[], close = true, l = cutTo(l0)) => (l.length < 2 ? "" : `M${l.map((p) => `${f1(p.x)} ${f1(p.y)}`).join("L")}${close ? "Z" : ""}`);
const tone = (hex: string, k: number, to = 0): string => { const m = /^#([0-9a-f]{6})$/i.exec(hex); if (!m) return hex; const n = parseInt(m[1], 16); return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (to - v) * k).toString(16).padStart(2, "0")).join("")}`; };
/** a colour on its way to another, k 0..1 */
const mixTo = (hex: string, to: string, k: number): string => { const n = (h: string) => { const m = /^#([0-9a-f]{6})$/i.exec(h); return m ? parseInt(m[1], 16) : 0x3a3148; }, a = n(hex), b = n(to); return `#${[16, 8, 0].map((q) => Math.round(((a >> q) & 255) * (1 - k) + ((b >> q) & 255) * k).toString(16).padStart(2, "0")).join("")}`; };
/** a number 0..1 that belongs to piece i for ever */
const seeded = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

/** the transform that carries a drawing in stage px, standing `d` before the stage's eye with its foot at (x, y), to the picture */
export function planeOf(cam: Cam, x: number, y: number, d: number, o: { /** flat against the back wall: truly turned with it */ wall?: boolean; cards?: boolean } = {}): string {
  const p = roomAt(x, y, d), s = project(cam, p); if (cam.kind === "crop" || o.cards) { const k = (s.k * d) / F; return `matrix(${f3(k)} 0 0 ${f3(k)} ${f1(s.x - k * x)} ${f1(s.y - k * y)})`; }
  const k = (s.k * d) / F;
  if (!o.wall) { const w = k * Math.max(0.7, Math.abs(Math.cos(cam.yaw * RAD))) * (Math.cos(cam.yaw * RAD) < 0 ? -1 : 1), h = k * Math.max(0.3, Math.cos(cam.pitch * RAD)); return `matrix(${f3(w)} 0 0 ${f3(h)} ${f1(s.x - w * x)} ${f1(s.y - h * y)})`; }
  const e = 60, r = project(cam, roomAt(x + e, y, d)), l = project(cam, roomAt(x - e, y, d)), u = project(cam, roomAt(x, y - e, d)), b = project(cam, roomAt(x, y + e, d)), ax = (r.x - l.x) / (2 * e), ay = (r.y - l.y) / (2 * e), bx = (b.x - u.x) / (2 * e), by = (b.y - u.y) / (2 * e);
  return `matrix(${f3(ax)} ${f3(ay)} ${f3(bx)} ${f3(by)} ${f1(s.x - ax * x - bx * y)} ${f1(s.y - ay * x - by * y)})`;
}

export type LensSet = {
  /** whoever's shoulder is before the lens, seen from behind: their outlines, head at (0, 0), its radius 1 (Stage.tsx) */
  shoulder?: { d: { d: string; c?: string }[] } | null;
  lf: LensFrame; style: ArtStyle; template: string; /** which scene of the reel: a style has a lamp or inks of its own for it */ scene?: number; uid: string; frame: number; dark: boolean; cards: boolean;
  place: PlacePlan | null; plan: SetPlan; hour?: number; weather?: string; weatherK?: number;
  /** the world's water, fire, dust (styles/matter.tsx or the style's own hand), picture px; `sky`: the dark or the deep in place of a sky; `ground`: what there is to stand on in it (a sea bed) */
  matter?: { sky?: React.ReactNode; ground?: string; wet?: boolean; back?: React.ReactNode; mid?: React.ReactNode; front?: React.ReactNode; /** games and crowds (sports/scene.tsx): each with its own distance before the lens */ items?: { key: string; z: number; node: React.ReactNode }[]; /** how far back a game goes, metres */ reach?: number } | null;
  /** the style's own painted world, for a place without a plan */
  shell: React.ReactNode;
  pieces: { p: Placed; back: React.ReactNode; over: React.ReactNode; how?: string }[];
  people: { a: ActorNow; node: React.ReactNode }[];
  loose: { l: Loose; node: React.ReactNode }[];
  /** anything else drawn in stage px: at the row `y`, before (`over`) or behind who stands there */
  rest: { key: string; y: number; node: React.ReactNode; over?: boolean }[];
  /** machines, each part at its own distance, and how far whoever is in one is (world/kits/view.tsx) */
  things?: { items: { key: string; z: number; node: React.ReactNode }[]; riderZ: Record<string, number>; low?: number };
  /** a ride: the road and what stands along it, in place of the set (world/kits/road.tsx) */
  road?: SetParts;
};

// ───────────── the drawings of the place, kept while nothing in them moves ─────────────
const kept = new WeakMap<object, { key: string; node: React.ReactNode }>(), fills = new WeakMap<object, { key: string; color: string }>();
/** what the drawings of a place hang on besides their own frame. All of the light, and the scene, whose lamp or inks the style chose: a floor once kept the colour of the shot that happened to be drawn first */
const lightOf = (k: Kit) => `${k.s.template}|${k.s.scene}|${k.s.dark}|${k.L.dark.toFixed(3)}|${k.L.top}|${k.L.low}|${k.plan.mods.weather}`;
type Kit = { s: LensSet; L: PlaceLight; plan: PlacePlan };
function ctxOf(k: Kit, layer: PlanLayer["name"]): Ctx { return { layer, c: (x) => x, glow: (x) => x, L: k.L, pal: k.plan.pal, mods: k.plan.mods, frame: layer === "sky" ? k.s.frame : Math.floor(k.s.frame / 5) * 5, ink: "#1d1b2e", lw: 3, uid: `${k.s.uid}lp` }; }
/** one part of the place in the style's own hand, its foot at (0, 0) of the stage point it has */
function useNode(k: Kit, u: PartUse, layer: PlanLayer["name"], n: number, seen?: [number, number]): React.ReactNode {
  const def = partOf(u.part); if (!def) return null; const c = ctxOf(k, layer), key = `${lightOf(k)}|${c.frame}|${n}|${seen?.join() ?? ""}`, had = kept.get(u); if (had?.key === key) return had.node;
  const h = k.s.style.place, own = h?.part?.(u.part, u, c); let node: React.ReactNode = null; try { node = own !== undefined ? own : def.draw(seen ? { ...u, seen } : u, c); } catch { node = null; }
  if (own === undefined && h?.paint && node) node = restyle(handDown(node), h.paint(layer === "sky" || layer === "far" ? "far" : layer === "mid" ? "mid" : "near"), { dark: k.s.dark, uid: c.uid }, `lu${layer}${n}`);
  const out = node ? <g key={`${layer}${n}`} transform={def.strip ? `translate(${f1(u.x)} ${f1(u.y)})${u.flip ? " scale(-1 1)" : ""}` : `translate(${f1(u.x)} ${f1(u.y)}) scale(${f3((u.flip ? -1 : 1) * u.s)} ${f3(u.s)})`}>{node}</g> : null; kept.set(u, { key, node: out }); return out;
}
/** from where to where a strip is seen through this plane (planeOf), its own px: in steps, with 300 px to spare, so that no shade in the picture knows of the cut */
function stretchOf(plane: string, u: PartUse): [number, number] | undefined {
  const [a, b, c, d, e, f] = plane.slice(7, -1).split(" ").map(Number), q = a * d - b * c; if (!(Math.abs(q) > 1e-4)) return undefined;
  const xs = [[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => (((x - e) * d - (y - f) * c) / q - u.x) * (u.flip ? -1 : 1)); return [Math.floor((Math.min(...xs) - 300) / 200) * 200, Math.ceil((Math.max(...xs) + 300) / 200) * 200];
}
/** the colour a style gives a floor or a wall: the first it paints there */
function colorOf(k: Kit, u: PartUse | undefined, layer: PlanLayer["name"], other: string): string {
  if (!u) return other; const key = `${lightOf(k)}|${ctxOf(k, layer).frame}`, had = fills.get(u); if (had?.key === key) return had.color; let out = "";
  const walk = (n: React.ReactNode): void => { if (out) return; if (Array.isArray(n)) { n.forEach(walk); return; } if (!React.isValidElement(n)) return; const el = n as React.ReactElement<{ fill?: string; stopColor?: string; children?: React.ReactNode }>; if (typeof el.type === "function") { try { walk((el.type as (p: unknown) => React.ReactNode)(el.props)); } catch { /* a part with a will of its own keeps its colour to itself */ } return; } const c = el.props.stopColor ?? el.props.fill; if (typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)) { out = c; return; } walk(el.props.children); };
  walk(useNode(k, u, layer, -1)); fills.set(u, { key, color: out || other }); return out || other;
}

/** The whole picture of a planned set-up, picture px. */
export function LensPicture(s: LensSet): React.ReactNode {
  const cam = s.lf.cam, solid = cam.kind === "lens" && !s.cards;
  const place = s.place && s.weather && /^(?:rain|storm|fog|snow|overcast)$/.test(s.weather) ? { ...s.place, mods: { ...s.place.mods, weather: s.weather as PlacePlan["mods"]["weather"] } } : s.place;
  const L = place ? placeLight(place, s.hour, s.weatherK) : null, kit: Kit | null = place && L ? { s, L, plan: place } : null, outdoor = place ? place.outdoor : s.plan.place === "outdoor";
  // under water and in space only what one stands on is left of a place; a room or a cabin keeps its walls
  const indoors = !outdoor, bare = !!s.matter?.sky && !indoors;
  // (what a described place names is there under water and in space too: a reef, a wreck, the earth)
  const told = bare && place ? namedIn(place) : null, named = told && L ? groundOrCards({ s, L, plan: told }, cam, solid) : null;
  const set = s.road ? s.road : named ? { ...named, items: named.items } : !kit ? shellSet(s, cam) : solid ? (outdoor ? groundSet(kit, cam as Lens) : roomSet(kit, cam as Lens)) : cardSet(kit, cam);
  // ── everything that stands somewhere, the farthest first ──
  type Item = { z: number; node: React.ReactNode; key: string }; const items: Item[] = bare && !named ? [] : [...set.items];
  const far = (p: P3) => (cam.kind === "lens" ? intoLens({ ...(cam as Lens), pitch: Math.min(45, Math.max(0, cam.pitch)) }, p)[2] : -p[2]), at = (x: number, y: number, d: number) => far([...roomAt(x, y, d)] as P3), back = solid && Math.cos((cam as Lens).yaw * RAD) < -0.1;
  /** the piece somebody is on: the stage draws a sitter over the whole sofa ("floor") or between its back and its arms (its own id); either way they belong to it from every side */
  const seatOf = (who: string): { id: string; over: boolean } | null => { const q = s.lf.pl.actors.find((a) => a.who === who), id = q?.spot.split(".")[0], p = id ? s.pieces.find((x) => x.p.id === id)?.p : undefined; return !q || !p || p.def.row === "wall" ? null : q.layer === p.id ? { id: p.id, over: false } : q.layer === "floor" && q.moveT >= 1 && Math.abs(s.lf.depthOf(q) - pieceDepth(p)) < 0.8 ? { id: p.id, over: true } : null; };
  const pieceZ = new Map<string, number>(), main = s.lf.view.frame.flatMap((w) => s.lf.pic.pl.actors.find((a) => a.who === w && a.at) ?? []).map((a) => ({ x: s.lf.pl.actors.find((q) => q.who === a.who)!.x, z: (() => { const q = s.lf.pl.actors.find((x) => x.who === a.who)!; return at(q.x, FLOOR + 222, s.lf.depthOf(q)); })(), l: a.x + (a.at!.box.l + a.at!.half * -1) / 2, r: a.x + (a.at!.box.r + a.at!.half) / 2, t: a.y + a.at!.box.t, b: a.y, on: seatOf(a.who)?.id ?? a.layer, half: a.at!.half }));
  // (a crowd the picture is about is somebody, too)
  for (const f of (s.lf.pl.shot as { world?: { formations?: { id: string; area: readonly number[] }[] } }).world?.formations ?? []) if (solid && s.lf.view.frame.includes(f.id)) { const z = Math.max(f.area[1], f.area[3]) - 0.4, [a, b] = [f.area[0], f.area[2]].map((x) => project(cam, fromMetres([x * 0.7, 0, z]))), c = project(cam, fromMetres([0, 1.7, z])); main.push({ x: 540, z: far(fromMetres([0, 0, z])), l: Math.min(a.x, b.x), r: Math.max(a.x, b.x), t: c.y, b: a.y, on: "", half: 100 }); }
  /** a house front seen aslant is as far off as it is where they stand, not as its middle is */
  const alongside = (p: Placed, z: number, y: number, d: number, x: number): number => (p.w < 300 ? z : at(Math.min(p.x + p.w, Math.max(p.x, x)), y, d));
  /** furniture that would stand between the lens and those the set-up is about is carried out, as on any film set */
  const before = (z: number, x: number, y: number, d: number, p: Placed): boolean => { /* (a puddle, a rug hides nobody) */ if (p.build && Math.max(...p.build.parts.map((q) => q.at[1] + q.size[1])) <= 12) return false; const nearest = (m: { x: number }) => alongside(p, z, y, d, m.x); const c = project(cam, roomAt(x, y, d)), w = ((p.w * c.k * d) / F) * 0.5; return main.some((m) => m.on !== p.id && nearest(m) < m.z - 0.3 && c.x + w > m.l && c.x - w < m.r) || (main.length > 0 && !main.some((m) => m.on === p.id) && z < Math.min(...main.map((m) => m.z)) * 0.62); };
  // a pot or a tuft of grass of the place that would stand before their legs is left out in the same way
  if (!bare || named) for (let i = 0; i < items.length; i++) { const q = items[i] as Item & { at?: { x: number; y: number; w: number } }; if (q.at && main.some((m) => q.z < m.z + 0.2 && q.at!.x + q.at!.w > m.l && q.at!.x - q.at!.w < m.r && q.at!.y > m.t)) items[i] = { ...q, node: null }; }
  for (const { p, back: b, over, how } of s.pieces) {
    const d = pieceDepth(p), wall = p.def.row === "wall" || p.kind === "door", foot = p.def.row === "wall" ? FLOOR - 500 : p.def.row === "floor" ? FLOOR + 400 : footOf(p), mid = p.x + p.w / 2, z = at(mid, foot, d) + (p.def.row === "floor" ? 6 : 0); pieceZ.set(p.id, z);
    // (what hangs on a wall behind the lens is not there; seen from behind, the wall it hangs on is behind the lens)
    if (z < 1 || (wall && back)) continue;
    const t = planeOf(cam, mid, foot, d, { wall: wall && solid, cards: !solid }), put = (n: React.ReactNode) => <g transform={t}>{how ? <g transform={how}>{n}</g> : n}</g>;
    if (solid && p.def.row === "floor") { const lay = rugOf(cam as Lens, p, s); if (lay) { items.push({ z: z + 40, key: `p${p.id}`, node: lay }); continue; } }
    // (a lamp post drawn from its side and pressed flat is no lamp post from above)
    if (solid && cam.pitch > 55 && /^(?:lamp|tree|door|hut|building)$/.test(p.kind)) continue;
    // a sofa or a chair from behind shows its own back, and that is before whoever sits on it
    const rear = back ? rearOf(p, s) : null, taken = main.some((m) => m.on === p.id);
    if (rear && taken) { items.push({ z: z - 0.5, key: `p${p.id}`, node: put(rear) }); continue; }
    if (solid && p.def.row !== "wall" && before(z, mid, foot, d, p)) continue;
    // (so it is painted before whoever stands in front of that part of it)
    const under = p.w >= 300 && p.def.row !== "wall" ? Math.max(z, ...s.people.flatMap(({ a }) => { const st = s.lf.pl.actors.find((q) => q.who === a.who); if (!st || st.x < p.x - 60 || st.x > p.x + p.w + 60) return []; const zq = at(st.x, FLOOR + 222, s.lf.depthOf(st)); return alongside(p, z, foot, d, st.x) > zq - 1.6 ? [zq + 0.05] : []; })) : z;
    items.push({ z: under, key: `p${p.id}`, node: put(rear ?? b) }); if (over && !rear) items.push({ z: under > z ? under - 0.02 : z - 0.24, key: `o${p.id}`, node: put(over) });
  }
  for (const { a, node } of s.people) { const st = s.lf.pl.actors.find((q) => q.who === a.who), seat = seatOf(a.who), on0 = pieceZ.get(seat?.id ?? a.layer), on = on0 !== undefined && seat?.over ? on0 - 0.16 : on0; if (!st) continue; const d = s.lf.depthOf(st); items.push({ z: s.things?.riderZ[a.who] ?? (on !== undefined ? on - 0.12 : at(st.x, FLOOR + 222, d)), key: `a${a.who}`, node }); }
  for (const { l, node } of s.loose) { const d = l.d ?? (l.back ? 30 : Math.min(31.5, roomDepth(l.y))); const y = l.y, on = l.over?.who ?? (l.on?.part === "arm" ? l.on.who : undefined), host = on ? items.find((q) => q.key === `a${on}`) : undefined; items.push({ z: /* (on them, so before them) */ host ? Math.min(host.z - 0.2, at(l.x, y, d)) : at(l.x, y, d) - (l.rest ? 0 : 0.3), key: `l${l.id}${l.n ?? ""}`, node: <g transform={planeOf(cam, l.x, y, d, { cards: !solid })}>{node}</g> }); }
  if (!bare) for (const [i, q] of set.items.entries()) if (q.key.startsWith("s") && main.length && q.z < Math.min(...main.map((m) => m.z)) - 0.5 && back) items[i] = { ...q, node: null };
  for (const r of s.rest) if (r.node) { const d = roomDepth(r.y); items.push({ z: at(W / 2, r.y, d) + (r.over ? -0.4 : 0.4), key: r.key, node: <g transform={planeOf(cam, W / 2, r.y, d, { cards: !solid })}>{r.node}</g> }); }
  if (s.things) items.push(...s.things.items);
  for (const q of s.matter?.items ?? []) items.push({ z: q.z, key: `m${q.key}`, node: q.node });
  items.sort((a, b) => b.z - a.z);
  const m = s.matter; if (m?.mid) { const zs = main.map((q) => q.z).sort((a, b) => a - b), z = zs.length ? zs[0] - 0.2 : at(W / 2, FLOOR + 222, 30); items.push({ z, key: "mat", node: m.mid }); items.sort((a, b) => b.z - a.z); }
  return <>{m?.sky && !indoors ? <>{m.sky}{m.ground ? bedOf(s, m.ground, cam.kind === "lens" ? groundLine(cam) : FLOOR, !!m.wet, cam.kind === "lens" ? cam : undefined) : null}{named ? <g opacity={m.wet ? 0.86 : 1}>{named.back}</g> : null}</> : set.back}{m?.back}{items.map((q) => <React.Fragment key={q.key}>{q.node}</React.Fragment>)}{m?.front}{nearOf(s)}</>;
}
const roomDepth = (y: number): number => -roomAt(0, Math.max(FLOOR + 4, y))[2];
type SetParts = { back: React.ReactNode; items: { z: number; node: React.ReactNode; key: string }[] };

/** a place nobody planned: the style's own painted shell, its floor line kept on the ground */
function shellSet(s: LensSet, cam: Cam): SetParts { return { back: <g transform={planeOf(cam, W / 2, FLOOR, WALL_D, { cards: true })}><g transform={`translate(${W / 2} ${FLOOR}) scale(1.5) translate(${-W / 2} ${-FLOOR})`}>{s.shell}</g></g>, items: [] }; }

/** the same place with only the things its id names: no sky, no ground, no far line. null: it names none */
export function namedIn(plan: PlacePlan): PlacePlan | null { const layers = plan.layers.map((l) => ({ ...l, items: l.items.filter((u) => setThing(u.part)) })).filter((l) => l.items.length); return layers.length ? { ...plan, layers } : null; }
/** things that hang in nothing are seen at the height of the lens, however deep it has gone */
const groundOrCards = (k: Kit, cam: Cam, solid: boolean): SetParts => (solid ? groundSet(k, cam.kind === "lens" && !k.s.matter?.ground ? { ...cam, pitch: 0, eye: [cam.eye[0], 2, cam.eye[2]] } : (cam as Lens), true) : cardSet(k, cam, true));

/** cards: the drawn layers as they are, each at its own distance */
function cardSet(k: Kit, cam: Cam, only = false): SetParts {
  const { s, plan, L } = k, page = only ? null : s.style.place?.page(plan, L, { uid: `${s.uid}lp`, frame: s.frame, outdoor: plan.outdoor }), node = (l: PlanLayer) => l.items.map((u, i) => useNode(k, u, l.name, i));
  if (cam.kind === "crop") { const pan = { x: (W / 2 - cam.tx) / cam.s - W / 2, y: (H / 2 - cam.ty) / cam.s - H / 2 }; return { back: <g transform={`translate(${f1(cam.tx)} ${f1(cam.ty)}) scale(${f3(cam.s)})`}>{page}{plan.layers.filter((l) => l.name !== "framers").map((l) => <g key={l.name} transform={`translate(${f1(pan.x * (1 - l.depth))} ${f1(pan.y * (1 - l.depth))})`}>{node(l)}</g>)}</g>, items: [] }; }
  const slide = Math.tan(cam.yaw * RAD) * cam.f, foot = groundLine(cam), wall3 = project(cam, roomAt(W / 2, FLOOR, WALL_D)), /* (the ground goes on until a game on it ends) */ near = s.matter?.reach ? { ...wall3, y: Math.min(wall3.y, project(cam, [0, 0, -30 - (s.matter.reach + 2) * 3.14]).y) } : wall3, k0 = (near.k * WALL_D) / F, base = Math.min(foot, near.y);
  /** a plane so far off: it slides by its share of the turn and never shows its end */
  const plane = (l: PlanLayer, far: number) => { const kk = 1 + (k0 - 1) * far, x = clamp((near.x - W / 2) * far + slide * 0.12 * (1 - far), -(kk * 900 - W / 2), kk * 900 - W / 2), y = base + (near.y - base) * far; return <g key={l.name} transform={`translate(${f1(W / 2 + x)} ${f1(y)}) scale(${f3(kk)}) translate(${-W / 2} ${-FLOOR})`}>{node(l)}</g>; };
  const pick = (n: string) => plan.layers.filter((l) => l.name === n), top = Math.max(1, base / FLOOR);
  const ground = pick("ground"), gy = plan.outdoor ? base : near.y, gk = Math.max(k0, (H + 60 - gy) / (H + 60 - FLOOR));
  const bed = ground.map((l) => <g key="ground" transform={`translate(${f1(W / 2 + clamp(near.x - W / 2, -(Math.max(1, k0) * 900 - W / 2), Math.max(1, k0) * 900 - W / 2))} ${f1(gy)}) scale(${f3(Math.max(1, k0))} ${f3(gk)}) translate(${-W / 2} ${-FLOOR})`}>{node(l)}</g>);
  return { back: <><g transform={`translate(${W / 2} ${f1(base - FLOOR * top)}) scale(${f3(top)}) translate(${-W / 2} 0)`}>{page}</g>{pick("sky").map((l) => plane(l, 0))}{pick("far").map((l) => plane(l, plan.outdoor ? 0.3 : 1))}{bed}{pick("mid").map((l) => plane(l, plan.outdoor ? 0.75 : 1))}{pick("near").map((l) => plane(l, 1))}</>, items: [] };
}
/** the ground under water or in the dark, picture px: a sea bed that is lost in the distance, the rock of a moon. `line` is where it ends */
const BARE: Record<string, string> = { sand: "#c9b27c", rust: "#b4643c", rock: "#8a8680", snow: "#dfe8ee", ice: "#bcd6e2", earth: "#8b6a4a", grass: "#6d8f56", metal: "#77808c", planks: "#8d6b4a", tiles: "#a9a7a0", road: "#6f7078" };
export function bedOf(s: Pick<LensSet, "style" | "uid" | "dark">, word: string, line: number, wet: boolean, cam?: Lens): React.ReactNode {
  const base = BARE[word] ?? BARE.sand, pen = s.style.place?.paint?.("mid"), y = clamp(line, -20, H + 20), h = H + 40 - y, id = `${s.uid}bed`;
  // hollows and stones lie on it, the farther the flatter
  const spot = (i: number) => { const u = seeded(i, 11) ** 1.7, py = y + 14 + u * h, r = 16 + u * 90 * (0.5 + seeded(i, 12)); return <ellipse key={i} cx={f1(seeded(i, 13) * W)} cy={f1(py)} rx={f1(r)} ry={f1(r * 0.2)} fill={tone(base, i % 3 ? 0.18 : 0.3)} />; };
  const n = <g><rect x={-20} y={y} width={W + 40} height={h} fill={base} />{cam ? marksOnGround(cam, "", base) : Array.from({ length: 16 }, (_, i) => spot(i))}</g>;
  return <g>{pen ? restyle(n, pen, { dark: s.dark, uid: `${s.uid}lp` }, "bed") : n}{wet ? <><defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b7a92" /><stop offset="0.35" stopColor="#2b7a92" stopOpacity={0.55} /><stop offset="1" stopColor="#174a5e" stopOpacity={0.4} /></linearGradient></defs><rect x={-20} y={y - 2} width={W + 40} height={h + 2} fill={`url(#${id})`} /></> : null}</g>;
}
/** where the ground ends on the picture */
const groundLine = (cam: Lens): number => { const hz = horizonOf(cam), far = Math.max(95, cam.eye[1] * 14); return hz + (cam.f * cam.eye[1]) / far; };

/** the drawings of a layer on a ring round the place: `far` from the lens, `foot` px down the picture, turned with the camera and never ending */
function ring(k: Kit, l: PlanLayer, cam: Lens, far: number, foot: number, grow: number): React.ReactNode {
  const id = `${k.s.uid}rg${l.name}`, kk = ((cam.f / F) * 30 * grow) / far, P = 1800, slide = -cam.yaw * RAD * cam.f - (cam.eye[0] * cam.f) / far, x0 = W / 2 + slide, a = Math.floor((-x0 / kk - P / 2) / P) + 0, b = Math.ceil(((W - x0) / kk + P / 2) / P), tiles: number[] = []; for (let i = a; i <= b; i++) { const c = x0 + i * P * kk; if (c + (P / 2) * kk > -40 && c - (P / 2) * kk < W + 40) tiles.push(i); }
  return <g key={l.name}><defs><g id={id}>{l.items.map((u, i) => useNode(k, u, l.name, i))}</g></defs>{tiles.map((i) => <g key={i} transform={`translate(${f1(x0 + i * P * kk)} ${f1(foot)}) scale(${f3(i % 2 ? -kk : kk)} ${f3(kk)}) translate(${-W / 2} ${-FLOOR})`}><use href={`#${id}`} /></g>)}</g>;
}
/** flat shapes in the style's own paint */
const inPaint = (k: Kit, n: React.ReactNode, key: string, near: "far" | "mid" | "near" = "mid"): React.ReactNode => { const p: Paint | undefined = k.s.style.place?.paint?.(near); return p ? restyle(n, p, { dark: k.s.dark, uid: `${k.s.uid}lp` }, key) : n; };

function groundSet(k: Kit, cam0: Lens, only = false): SetParts {
  // (from the roof of a train the land is as much further down as the train is high)
  const cam: Lens = k.s.things?.low ? { ...cam0, eye: [cam0.eye[0], cam0.eye[1] + k.s.things.low, cam0.eye[2]] } : cam0;
  const { s, plan, L } = k, line = clamp(groundLine(cam), -400, H + 200), page = only ? null : s.style.place?.page(plan, L, { uid: `${s.uid}lp`, frame: s.frame, outdoor: true }), pick = (n: string) => plan.layers.filter((l) => l.name === n), g = pick("ground").flatMap((l) => l.items), under = g[0], wide = colorOf(k, under, "ground", "#c9a877"), /* (water with a near bank: people stand on the bank, the water lies behind them) */ shore = under?.part === "ground_water" && Number((under.o as { shore?: unknown } | undefined)?.shore ?? 1) < 1, bank = (under?.o as { bank?: string } | undefined)?.bank, base = shore ? bank ?? colorOf(k, { ...under!, part: "ground_grass", o: undefined }, "ground", "#8fae5f") : wide, sky = clamp(line / FLOOR, 0.5, 2.4);
  const subject = project(cam, [0, 0, -30]).z, kind = shore ? (bank ? "ground_sand" : "ground_grass") : under?.part ?? "";
  const ground = only ? null : <>{inPaint(k, <g><rect x={-20} y={line} width={W + 40} height={Math.max(0, H + 40 - line)} fill={base} /></g>, "gd")}{inPaint(k, marksOnGround(cam, kind, base), "gm", "near")}{shore ? inPaint(k, waterBehind(cam, wide, base), "gw") : null}</>;
  const back = <>
    {only ? null : <rect x={-20} y={-20} width={W + 40} height={H + 40} fill={L.low ?? "#cfe3ee"} />}
    {line > -200 ? <g transform={`translate(${W / 2} ${f1(line - FLOOR * sky)}) scale(${f3(sky)}) translate(${-W / 2} 0)`}>{page}</g> : null}
    {line > -200 ? pick("sky").map((l) => <g key="sky" transform={`translate(${W / 2} ${f1(line - FLOOR * sky)}) scale(${f3(sky)}) translate(${-W / 2} 0)`}>{l.items.map((u, i) => useNode(k, u, "sky", i))}</g>) : null}
    {ground}
    {cam.pitch > 50 ? inPaint(k, fromAbove(cam, pick("mid").flatMap((l) => l.items), base), "ab", "near") : null}
    {pick("far").map((l) => { const z = cam.pitch > 12 && /* (mountains are where the land ends, from however high) */ !l.items.some((u) => /mountain|hill|skyline|range|peak/.test(u.part)) ? Math.min(95, subject + 34) : 0, y = z ? horizonOf(cam) + (cam.f * cam.eye[1]) / (z * Math.cos(cam.pitch * RAD)) : line; return cam.pitch < 50 && y > -300 ? ring(k, l, cam, z ? Math.max(40, z * 0.7) : 40, y + 3, 0.9) : null; })}
    {pick("mid").map((l) => { if (cam.pitch > 50) return null; const z = Math.max(14, subject + 12, s.matter?.reach ? subject + (s.matter.reach + 3) * 3.14 : 0), y = horizonOf(cam) + (cam.f * cam.eye[1]) / z; return y > -300 ? ring(k, l, cam, z, y, 1) : null; })}
  </>;
  return { back, items: standing(k, cam, pick("near"), shore) };
}
/** parts of the place that stand among the people */
function standing(k: Kit, cam: Lens, layers: PlanLayer[], shore = false): SetParts["items"] {
  // (from straight above a pot or a tuft is a dot: its drawing from the side, pressed flat, is no pot)
  if (cam.pitch > 55) return []; return layers.flatMap((l) => l.items.flatMap((u0, i) => { if (partOf(u0.part)?.strip) return []; /* (what grows on the water lies on the water, not on the bank) */ let u = u0; if (shore && /hyacinth|lotus|lily/.test(u0.part)) { let y = u0.y; while (y > FLOOR + 6 && roomDepth(y) < 48) y -= 4; u = { ...u0, y }; } const d = roomDepth(u.y), p = roomAt(u.x, u.y, d), z = intoLens(cam, p)[2]; if (z < 2.5) return []; const n = useNode(k, u, l.name, i); const c = project(cam, p); return n ? [{ z, key: `n${l.name}${i}`, at: { x: c.x, y: c.y, w: (70 * u.s * c.k * d) / F }, node: <g transform={planeOf(cam, u.x, u.y, d)}>{n}</g> }] : []; }));
}
/** the houses and trees of a place seen from straight above: roofs with their ridge, crowns, and the shade each throws. They stand round the play line, never on it */
function fromAbove(cam: Lens, uses: readonly PartUse[], base: string): React.ReactNode {
  const what = uses.flatMap((u) => /house|hut|shop|building|school|mosque|temple|stall|tower|flat|market/.test(u.part) ? ["roof"] : /tree|palm|jack|mango|bamboo|banyan|banana|bush/.test(u.part) ? ["crown"] : []); if (!what.length) return null;
  const spots: [number, number][] = [[-7.5, -42], [6.5, -44], [-12, -33], [12, -31.5], [-9.5, -22], [8.5, -20.5], [-3, -47.5], [1.5, -17], [16, -40], [-16, -25]], shade = tone(base, 0.3), out: React.ReactNode[] = [];
  spots.forEach(([x0, z0], i) => {
    const kind = what[i % what.length], x = x0 + seeded(i, 1) * 1.4, z = z0 + seeded(i, 2) * 1.4;
    if (kind === "crown") { const c = i % 3 ? "#5f9e57" : "#7fae4f", ring = (g: number, dx: number, dz: number, y: number) => polyOf(cam, Array.from({ length: 22 }, (_, j): P3 => { const a = (j / 22) * Math.PI * 2, q = (1.75 + 0.8 * seeded(i, 3)) * g * (j % 2 ? 1 : 0.86); return [x + dx + Math.cos(a) * q, y, z + dz + Math.sin(a) * q]; })); out.push(<g key={i}><path d={path(ring(1, 0.8, 0.7, 0))} fill={shade} /><path d={path(ring(1, 0, 0, 3))} fill={c} stroke={tone(c, 0.6)} strokeWidth={4} strokeLinejoin="round" /><path d={path(ring(0.55, -0.35, -0.3, 3.6))} fill={tone(c, 0.24, 255)} /></g>); return; }
    const a = seeded(i, 4) * 0.7 - 0.35, w = 3.1, l = 2.1, at = (u: number, v: number, y: number, o = 0): P3 => [x + o + u * w * Math.cos(a) - v * l * Math.sin(a), y, z + o * 0.8 + u * w * Math.sin(a) + v * l * Math.cos(a)], q = (p: P3[], fill: string, key: string) => <path key={key} d={path(polyOf(cam, p))} fill={fill} stroke={key === "s" ? undefined : tone(fill, 0.6)} strokeWidth={key === "s" ? undefined : 4} strokeLinejoin="round" />, c = ["#e8bd4e", "#8fa3b8", "#efe0b0"][i % 3];
    out.push(<g key={i}>{q([at(-1, -1, 0, 0.9), at(1, -1, 0, 0.9), at(1, 1, 0, 0.9), at(-1, 1, 0, 0.9)], shade, "s")}{q([at(-1, -1, 2.6), at(1, -1, 2.6), at(1, 0, 4), at(-1, 0, 4)], tone(c, 0.2, 255), "a")}{q([at(-1, 0, 4), at(1, 0, 4), at(1, 1, 2.6), at(-1, 1, 2.6)], tone(c, 0.12), "b")}</g>);
  });
  return <g>{out}</g>;
}
/** a river, a pond, the sea behind a bank: it ends a few steps behind the people, at a line that is never straight */
function waterBehind(cam: Lens, water: string, land: string): React.ReactNode {
  const edge = (o: number): P3[] => Array.from({ length: 41 }, (_, i) => { const x = -100 + i * 5; return [x, 0, -40 + o + 1.5 * Math.sin(x * 0.21) + 0.8 * Math.sin(x * 0.53 + 1)]; }), far = -400, body = (o: number) => path(polyOf(cam, [[-100 * 4, 0, far], ...[[-400, 0, -40 + o] as P3], ...edge(o), [400, 0, -40 + o], [400, 0, far]])), out: React.ReactNode[] = [];
  for (let i = 0; i < 26; i++) { const x = (seeded(i, 21) - 0.5) * 80, z = -46 - 90 * seeded(i, 22) ** 2, q = project(cam, [x, 0, z]), r = q.k * (0.5 + seeded(i, 23)); if (q.z > 2 && q.x > -90 && q.x < W + 90) out.push(<path key={i} d={`M${f1(q.x - r)} ${f1(q.y)}q${f1(r)} ${f1(-r * 0.12)} ${f1(r * 2)} 0`} fill="none" stroke={tone(water, 0.45, 255)} strokeWidth={Math.max(2, Math.min(5, q.k * 0.06))} strokeLinecap="round" />); }
  return <g><path d={body(1.5)} fill={tone(land, 0.28)} /><path d={body(0.7)} fill={tone(water, 0.6, 255)} /><path d={body(0)} fill={water} />{out}</g>;
}
/** what tells the eye how the ground runs: a road's edges and dashes, paving, furrows, tufts and stones, all lying on it */
function marksOnGround(cam: Lens, kind: string, base: string): React.ReactNode {
  const out: React.ReactNode[] = [], dark = tone(base, 0.34), pale = tone(base, 0.42, 255), quad = (x0: number, z0: number, x1: number, z1: number, fill: string, key: string) => { const p = polyOf(cam, [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]]); if (p.length > 2 && Math.max(...p.map((q) => q.x)) > 0 && Math.min(...p.map((q) => q.x)) < W && Math.max(...p.map((q) => q.y)) > 0 && Math.min(...p.map((q) => q.y)) < H) out.push(<path key={key} d={path(p)} fill={fill} />); };
  const line = (a: P3, b: P3, key: string, w: number) => { const p = polyOf(cam, [a, b, b]); if (p.length > 1) out.push(<path key={key} d={path(p.slice(0, 2), false)} fill="none" stroke={dark} strokeWidth={w} strokeLinecap="round" />); };
  if (/road/.test(kind)) { quad(-60, -44, 60, -36.6, tone(base, 0.3, 255), "walk"); quad(-60, -36.6, 60, -36.1, dark, "kerb"); for (let i = -9; i < 10; i++) quad(i * 7, -24.4, i * 7 + 3.6, -23.9, "#fff8e4", `d${i}`); quad(-60, -12, 60, -11.4, pale, "edge"); }
  else if (/_tea$/.test(kind)) {
    // clipped bushes in combed rows behind the people, the earth between them
    for (let r = 9; r >= 0; r--) { const z = -39 - r * 5.2, c = r % 2 ? "#3f7d3c" : "#2f6a34", top: P3[] = Array.from({ length: 61 }, (_, i): P3 => [-60 + i * 2, 1.75 + (i % 2 ? 0.5 : 0) + 0.25 * seeded(r * 70 + i, 1), z - (i % 2 ? 0.4 : 0)]), p = polyOf(cam, [...top, [60, 0, z + 1.4], [-60, 0, z + 1.4]]); if (p.length > 2) out.push(<path key={`t${r}`} d={path(p)} fill={c} stroke={tone(c, 0.45)} strokeWidth={3.4} strokeLinejoin="round" />); }
  }
  else if (/brick|footpath|roof/.test(kind)) { for (let i = -12; i <= 12; i++) line([i * 2.6, 0, -58], [i * 2.6, 0, 6], `x${i}`, 2.4); for (let i = -24; i <= 3; i++) line([-40, 0, i * 2.6], [40, 0, i * 2.6], `z${i}`, 2.4); }
  else {
    const soft = /grass|paddy|mustard|path/.test(kind); for (let i = 0; i < 74; i++) {
      const x = (seeded(i, 1) - 0.5) * 60, z = -30 + (seeded(i, 2) - 0.5) * 56, q = project(cam, [x, 0, z]); if (q.z < 2 || q.x < -60 || q.x > W + 60 || q.y > H + 40) continue; const r = q.k * (0.16 + 0.2 * seeded(i, 3)), flat = 0.25 + 0.6 * Math.abs(Math.sin(cam.pitch * RAD));
      out.push(soft ? <path key={i} d={`M${f1(q.x - r)} ${f1(q.y)}L${f1(q.x - r * 0.7)} ${f1(q.y - r * 1.3)}L${f1(q.x - r * 0.2)} ${f1(q.y - r * 0.3)}L${f1(q.x + r * 0.15)} ${f1(q.y - r * 1.8)}L${f1(q.x + r * 0.4)} ${f1(q.y - r * 0.3)}L${f1(q.x + r)} ${f1(q.y - r * 1.1)}L${f1(q.x + r * 0.9)} ${f1(q.y)}Z`} fill={dark} /> : <ellipse key={i} cx={q.x} cy={q.y} rx={r} ry={r * flat} fill={i % 3 ? dark : pale} />);
    }
  }
  return <g>{out}</g>;
}

function roomSet(k: Kit, cam: Lens): SetParts {
  const { plan, s } = k, all = plan.layers.flatMap((l) => l.items.map((u, i) => ({ u, i, l: l.name }))), wallU = all.find((q) => /^wall_/.test(q.u.part) && partOf(q.u.part)?.strip), ceilU = all.find((q) => /^ceiling/.test(q.u.part)), floorU = all.find((q) => q.l === "ground");
  const wall = colorOf(k, wallU?.u, "far", s.plan.wall), floor = colorOf(k, floorU?.u, "ground", s.plan.floor), ceil = colorOf(k, ceilU?.u, "far", tone(wall, 0.45)), ink = tone(wall, 0.62), { x: X, back: B, front: A, top: T } = ROOM, eye = cam.eye;
  // a wall is seen from inside only: one that stands between the lens and the room is not there
  const sides: { key: string; from: P3; to: P3; on: boolean; shade: number }[] = [{ key: "l", from: [-X, 0, A], to: [-X, 0, B], on: eye[0] > -X, shade: 0.16 }, { key: "r", from: [X, 0, B], to: [X, 0, A], on: eye[0] < X, shade: 0.24 }, { key: "f", from: [X, 0, A], to: [-X, 0, A], on: eye[2] < A, shade: 0.1 }, { key: "b", from: [-X, 0, B], to: [X, 0, B], on: eye[2] > B, shade: 0 }];
  const up = (p: P3, y: number): P3 => [p[0], y, p[2]], face = (q: (typeof sides)[number], y0: number, y1: number) => polyOf(cam, [up(q.from, y0), up(q.to, y0), up(q.to, y1), up(q.from, y1)]);
  const what = wallU?.u.part ?? "", shapes = sides.filter((q) => q.on).map((q) => { const c = tone(wall, q.shade), full = face(q, 0, T); if (full.length < 3) return null;
    return <React.Fragment key={q.key}><path d={path(full)} fill={c} />{linesOnWall(cam, q, what, tone(c, 0.2), T)}<path d={path(face(q, 0, 0.55))} fill={tone(c, 0.42)} />{/plaster|tile|concrete/.test(what) ? <path d={path(face(q, 3.6, 3.76))} fill={tone(c, 0.24)} /> : null}</React.Fragment>; });
  const corner = ([[-X, B], [X, B], [-X, A], [X, A]] as const).map(([x, z], i) => { const p = polyOf(cam, [[x, 0, z], [x, T, z], [x, T, z]]); return p.length > 1 && (i < 2 ? true : eye[2] < A) && Math.sign(eye[0] - x) !== Math.sign(x) ? <path key={`c${i}`} d={path(p.slice(0, 2), false)} fill="none" stroke={ink} strokeWidth={4} /> : null; });
  const top = polyOf(cam, [[-X, T, B], [X, T, B], [X, T, A], [-X, T, A]]), ground = polyOf(cam, [[-40, 0, B - 30], [40, 0, B - 30], [40, 0, 20], [-40, 0, 20]]);
  const mids = all.filter((q) => (q.l === "mid" || q.l === "near" || q.l === "far") && q !== wallU && q !== ceilU), hung = mids.filter((q) => q.u.y < FLOOR - 40), stood = mids.filter((q) => q.u.y >= FLOOR - 40);
  /** hung on a wall: a drawing put flat against it */
  const flat = (q: (typeof mids)[number], side: "b" | "l" | "r", key: string) => { const n = useNode(k, q.u, q.l, q.i); if (!n) return null; const p0 = roomAt(q.u.x, q.u.y, WALL_D - 0.1); if (side === "b") return eye[2] > B ? <g key={key} transform={planeOf(cam, q.u.x, q.u.y, WALL_D - 0.1, { wall: true })}>{n}</g> : null;
    const sg = side === "l" ? -1 : 1, on = side === "l" ? eye[0] > -X : eye[0] < X; if (!on) return null; const z = clamp(-30 + (q.u.x - W / 2) * 0.011, -36, -18), c = project(cam, [sg * (X - 0.05), p0[1], z]); if (c.z < 3) return null;
    const e = 0.4, a = project(cam, [sg * (X - 0.05), p0[1], z + sg * e]), b = project(cam, [sg * (X - 0.05), p0[1], z - sg * e]), t = project(cam, [sg * (X - 0.05), p0[1] + e, z]), d = project(cam, [sg * (X - 0.05), p0[1] - e, z]), u = WALL_D / F / (2 * e), ax = (a.x - b.x) * u, ay = (a.y - b.y) * u, bx = (d.x - t.x) * u, by = (d.y - t.y) * u;
    return <g key={key} transform={`matrix(${f3(ax)} ${f3(ay)} ${f3(bx)} ${f3(by)} ${f1(c.x - ax * q.u.x - bx * q.u.y)} ${f1(c.y - ay * q.u.x - by * q.u.y)})`}>{n}</g>; };
  const again = hung.filter((q) => !/light|fan|lamp|bulb|clock|calendar|ceiling/.test(q.u.part));
  const back = <>
    {inPaint(k, <g><rect x={-20} y={-20} width={W + 40} height={H + 40} fill={tone(wall, 0.3)} />{ground.length > 2 ? <path d={path(ground)} fill={floor} /> : null}{floorLines(cam, floorU?.u.part ?? "", tone(floor, 0.26))}</g>, "rf", "near")}
    {inPaint(k, <g>{shapes}{corner}{top.length > 2 && eye[1] < T ? <path d={path(top)} fill={ceil} /> : null}</g>, "rw", "far")}
    {hung.map((q) => flat(q, "b", `hb${q.l}${q.i}`))}{again.map((q, i) => flat(q, i % 2 ? "r" : "l", `hs${q.l}${q.i}`))}
  </>;
  return { back, items: stood.flatMap(({ u, l, i }) => { const strip = partOf(u.part)?.strip, d = Math.min(WALL_D - 0.3, roomDepth(u.y)), t = planeOf(cam, u.x, u.y, d, { wall: strip }), n = useNode(k, u, l, i, strip ? stretchOf(t, u) : undefined), z = intoLens(cam, roomAt(u.x, u.y, d))[2]; return n && z > 2.5 ? [{ z, key: `s${l}${i}`, node: <g transform={t}>{n}</g> }] : []; }) };
}
/** boards, tiles: lines that run on the floor to where they meet */
function floorLines(cam: Lens, kind: string, color: string): React.ReactNode {
  const out: React.ReactNode[] = [], { x: X, back: B, front: A } = ROOM, step = /tile|mosaic|brick/.test(kind) ? 2.1 : /wood|deck/.test(kind) ? 1.4 : /cement|concrete/.test(kind) ? 5.7 : 0, put = (a: P3, b: P3, key: string) => { const p = polyOf(cam, [a, b, b]); if (p.length > 1) out.push(<path key={key} d={path(p.slice(0, 2), false)} fill="none" stroke={color} strokeWidth={3} />); };
  if (!step) return null; for (let x = -X; x <= X + 0.01; x += step) put([x, 0, B], [x, 0, A + 14], `x${x.toFixed(1)}`); if (!/wood|deck/.test(kind)) for (let z = B; z < A + 14; z += step) put([-X, 0, z], [X, 0, z], `z${z.toFixed(1)}`); return <g>{out}</g>;
}
function linesOnWall(cam: Lens, q: { key: string; from: P3; to: P3 }, kind: string, color: string, top: number): React.ReactNode {
  const at = (u: number, y: number): P3 => [q.from[0] + (q.to[0] - q.from[0]) * u, y, q.from[2] + (q.to[2] - q.from[2]) * u], put = (a: P3, b: P3, key: string) => { const p = polyOf(cam, [a, b, b]); return p.length > 1 ? <path key={key} d={path(p.slice(0, 2), false)} fill="none" stroke={color} strokeWidth={2.4} /> : null; }, long = Math.hypot(q.to[0] - q.from[0], q.to[2] - q.from[2]);
  const up = /wood|bamboo|tin/.test(kind) ? 1.1 : /tile/.test(kind) ? 1.6 : 0, across = /brick/.test(kind) ? 0.7 : /tile/.test(kind) ? 1.6 : 0;
  return <>{up ? Array.from({ length: Math.floor(long / up) }, (_, i) => put(at(((i + 1) * up) / long, 0), at(((i + 1) * up) / long, top), `v${q.key}${i}`)) : null}{across ? Array.from({ length: Math.floor(top / across) }, (_, i) => put(at(0, (i + 1) * across), at(1, (i + 1) * across), `h${q.key}${i}`)) : null}</>;
}
/** the back of a seat that has one, in stage px as the piece's own drawing is; null: it looks the same from behind */
function rearOf(p: Placed, s: LensSet): React.ReactNode {
  const ink = { stroke: "#1d1b2e", strokeWidth: 6, strokeLinejoin: "round" as const }; let n: React.ReactNode = null;
  if (p.kind === "sofa") { const c = p.color && /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : "#c96b4a"; n = <g>{[70, 470].map((x) => <rect key={x} x={x} y={196} width={22} height={32} rx={6} fill="#4a3426" {...ink} />)}<rect x={0} y={24} width={560} height={178} rx={28} fill={tone(c, 0.16)} {...ink} /><rect x={26} y={-90} width={508} height={294} rx={36} fill={c} {...ink} /><path d="M60 -30H500M60 150H500" fill="none" stroke={tone(c, 0.3)} strokeWidth={5} /></g>; }
  else if (p.kind === "chair") n = <g>{[26, 142].map((x) => <rect key={x} x={x} y={-96} width={18} height={322} rx={7} fill="#8a5a36" {...ink} />)}<rect x={36} y={104} width={114} height={26} fill="#a06b42" {...ink} />{[-84, -22, 40].map((y) => <rect key={y} x={34} y={y} width={118} height={38} rx={8} fill="#b07a4c" {...ink} />)}</g>;
  if (!n) return null; const at = `translate(${p.x} ${FLOOR})`; return <g transform={at}>{s.style.paint ? restyle(n, s.style.paint, { dark: s.dark, uid: s.uid }, `rear${p.id}`) : n}</g>;
}
/** a rug or a mat lies on the floor: its corners go where the floor has them */
function rugOf(cam: Lens, p: Placed, s: LensSet): React.ReactNode {
  if (!/^(?:rug|mat)$/.test(p.kind)) return null; const x0 = ((p.x - W / 2) * 28) / F, x1 = ((p.x + p.w - W / 2) * 28) / F, c = p.color && /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : "#c4553f", q = (m: number) => polyOf(cam, [[x0 + m, 0.02, -31 + m], [x1 - m, 0.02, -31 + m], [x1 - m, 0.02, -24.6 - m], [x0 + m, 0.02, -24.6 - m]]);
  const n = <g><path d={path(q(0))} fill={tone(c, 0.3)} /><path d={path(q(0.35))} fill={c} /><path d={path(q(0.9))} fill="none" stroke={tone(c, 0.45, 255)} strokeWidth={5} /></g>; return s.style.paint ? restyle(n, s.style.paint, { dark: s.dark, uid: s.uid }, `rug${p.id}`) : n;
}

// ───────────── the near layer ─────────────
/** One dark flat shape at an edge, near the lens: somebody's shoulder, a door, a crowd's heads, leaves. What is not there is left out. */
function nearOf(s: LensSet): React.ReactNode {
  const n = s.lf.near; if (!n) return null; const own = s.style.near?.(s.dark), ink = own?.ink ?? (s.dark ? "#07060f" : "#17121f"), rim = own?.rim ?? (s.dark ? "#2a2740" : "#3a3148"), flip = n.edge === "r" ? `translate(${W} 0) scale(-1 1)` : undefined, face = s.lf.faces[0], sway = Math.sin(s.frame / 38) * 5;
  if (n.kind === "shoulder") {
    // the body itself, from behind and dark: a back of the head and a shoulder, a quarter of the width
    if (!s.shoulder) return null; const y = clamp((face?.y ?? 800) + 90, 620, 1040), r = 128, lit = (c: string) => mixTo(c, ink, s.dark ? 0.86 : 0.76);
    return <g transform={flip}><g transform={`translate(${f1(66 + sway)} ${f1(y)}) scale(${r})`}>{s.shoulder.d.map((q, i) => <path key={i} d={q.d} fill={q.c ? lit(q.c) : ink} stroke={q.c ? undefined : ink} strokeWidth={9 / r} strokeLinejoin="round" />)}</g></g>;
  }
  if (n.kind === "door") return <g transform={flip}><rect x={-20} y={-20} width={166} height={H + 40} fill={ink} /><rect x={134} y={-20} width={16} height={H + 40} fill={rim} /></g>;
  if (n.kind === "leaves") return <g transform={flip}>{Array.from({ length: 9 }, (_, i) => { const y = -60 + i * 118, l = 170 + 90 * seeded(i, 4), a = 24 + 34 * seeded(i, 5) + sway * 0.5; return <path key={i} transform={`translate(-30 ${y}) rotate(${f1(a)})`} d={`M0 0C${f1(l * 0.3)} -58 ${f1(l * 0.8)} -44 ${f1(l)} 0C${f1(l * 0.8)} 40 ${f1(l * 0.3)} 46 0 0Z`} fill={i % 3 ? ink : rim} />; })}</g>;
  if (n.kind === "crowd") return <g>{Array.from({ length: 5 }, (_, i) => { const x = 60 + i * 240 + 50 * seeded(i, 6), r = 74 + 22 * seeded(i, 7), y = H - 190 + 40 * seeded(i, 8) + Math.sin(s.frame / 19 + i * 2) * 5; return <path key={i} d={`M${f1(x - r * 2)} ${H + 40}C${f1(x - r * 1.9)} ${f1(y + r * 1.4)} ${f1(x - r * 0.6)} ${f1(y + r * 1.4)} ${f1(x - r * 0.5)} ${f1(y + r * 0.9)}C${f1(x - r * 1.3)} ${f1(y + r * 0.2)} ${f1(x - r)} ${f1(y - r)} ${f1(x)} ${f1(y - r)}C${f1(x + r)} ${f1(y - r)} ${f1(x + r * 1.3)} ${f1(y + r * 0.2)} ${f1(x + r * 0.5)} ${f1(y + r * 0.9)}C${f1(x + r * 0.6)} ${f1(y + r * 1.4)} ${f1(x + r * 1.9)} ${f1(y + r * 1.4)} ${f1(x + r * 2)} ${H + 40}Z`} fill={i % 2 ? ink : rim} />; })}</g>;
  return n.edge === "b" ? <path d={`M-20 ${H + 20}L-20 ${H - 150}Q${W * 0.5} ${H - 230} ${W + 20} ${H - 150}L${W + 20} ${H + 20}Z`} fill={ink} stroke={rim} strokeWidth={6} /> : <g transform={flip}><path d={`M-20 ${H + 20}L-20 1040Q150 1000 210 1150L236 ${H + 20}Z`} fill={ink} stroke={rim} strokeWidth={6} /></g>;
}
