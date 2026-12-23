/**
 * OLD REELS STAY AS THEY ARE. Eight finished reels (scripts/fixtures/oldreels/*.timeline.json, invented for this check,
 * staged by the studio of the commit named in manifest.json) are played again and measured at five frames of every
 * shot; every number is compared with the one written down that day (<id>.numbers.json).
 *
 * The rule: PAINT may change in an old reel; geometry and time may not. So this measures places, never colours:
 *   reel    the frames of every scene, the join into it, and that nothing of the stored reel is lost when it is opened
 *   sets    the place plan part by part, the pieces, and every spot and mark of the layout
 *   frames  the camera, every face, the crown, the bubble (box and tail), the caption, who is in front of whom, and of
 *           every actor the solved head, hands, feet and seat and what they hold; every vehicle, its seats and its road;
 *           in 3D every form that stands on the stage
 * It is measured on the real stage: Stage.tsx draws each frame here (no browser) with markers in place of the pens, and
 * the markers are found again in what it drew. So it does not matter where in the code a place is worked out.
 *
 *   npm run check:oldreels                    all eight
 *   npm run check:oldreels -- clay-kitchen    only reels with this in their name
 *   npm run check:oldreels -- --all           every difference, not the first of each kind
 * RED? An old reel moved. Give the new behaviour to new reels only (isNew(timeline)); do not write the numbers again.
 * The only way to do that is OLDREELS_FREEZE=<why the owner wants old reels to change> npm run check:oldreels.
 */
import { execSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Internals } from "remotion";
import * as THREE from "three";
import { computeTimelineMeta } from "../src/remotion/meta";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { ensureStaging } from "../src/remotion/stage/direct";
import { StageScene } from "../src/remotion/stage/Stage";
import { ART_STYLES, artStyle, type ArtStyle } from "../src/remotion/stage/styles";
import { addStyles } from "../src/remotion/stage/styles/registry";
import { figureAt, type FigNow } from "../src/remotion/stage/styles/figure";
import { shotFrame, type ShotFrame } from "../src/remotion/stage/shotframe";
import { carrierAnchor, fleetOf } from "../src/remotion/stage/travel";
import { rideTransform } from "../src/remotion/stage/travelview";
import { transitionInto } from "../src/remotion/transitions/plan";
import type { Frame } from "../src/remotion/recipe";

const HERE = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "oldreels"), W = 1080;
/** where in a shot it is looked at, 0..1 */
const AT = [0.04, 0.27, 0.5, 0.73, 0.96];

// ───────────── what is written down ─────────────
type V = number | string | boolean | null | V[] | { [k: string]: V };
type Rec = { [k: string]: V };
const r2 = (n: number): number => (Number.isFinite(n) ? Math.round(n * 100) / 100 + 0 : -99999), r4 = (n: number): number => (Number.isFinite(n) ? Math.round(n * 1e4) / 1e4 + 0 : -99999);
const xy = (p: { x: number; y: number }): V => [r2(p.x), r2(p.y)];

/**
 * How far a number may be off. Picture px (1080 x 1920) unless said: .5, which is .001 of a grown-up's height. Sizes,
 * turns and places in a 3D room have their own. The outline round a body and the size of a 3D form may move by the few
 * px that better paint needs (a dent, a softer edge).
 */
const FAR: [RegExp, number][] = [
  [/^reel\./, 0], [/\.view\.0$|\.big$|\.seats\.\d+\.2$|\.parts\.\d+\.4$/, 0.001], [/\.outline\.\d$/, 4],
  [/\.stands\.\d$/, 0.0054] /* (a grown-up is 5.4 of these) */, [/\.forms\.\d+\.at\.\d$|\.forms\.\d+\.turn\.\d$/, 0.01], [/\.forms\.\d+\.size\.\d$/, 0.06],
  [/\.tipped\.\d+$/, 0.02], [/\.moved\.2$/, 0.05] /* degrees */, [/./, 0.5],
];
const far = (path: string): number => FAR.find(([re]) => re.test(path))![1];

// ───────────── markers on the real stage ─────────────
/** what the pens were given in this frame, by the number their marker carries */
let seen: { now?: FigNow; bubble?: { tailX: number; tailDown: boolean; width: number; tip?: { x: number; y: number }; text: string }; world?: { sf: ShotFrame } }[] = [];
const mark = (what: (typeof seen)[number]) => { seen.push(what); return React.createElement("i", { "data-m": seen.length - 1 }); };
function withMarkers(id: string): void {
  const s = artStyle(id) as ArtStyle;
  addStyles({ [id]: {
    ...s, Actor: ((p: { d: { now?: FigNow } }) => mark({ now: p.d.now })) as never, Bubble: ((p: never) => mark({ bubble: p })) as never, Shell: (() => null) as never, Marks: (() => null) as never,
    // the pens themselves are slow and change no place
    paint: undefined, film: undefined, frame: undefined, weather: () => null, splashes: undefined, Card: undefined, nightRoom: undefined,
    ...(s.World ? { World: ((p: { sf: ShotFrame }) => mark({ world: p })) as never } : {}),
  } });
}
type M = [number, number, number, number, number, number];
const times = (m: M, n: M): M => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const on = (m: M, p: readonly number[]) => ({ x: m[0] * p[0] + m[2] * p[1] + m[4], y: m[1] * p[0] + m[3] * p[1] + m[5] });
const ONE: M = [1, 0, 0, 1, 0, 0];
/** an svg or css transform as a matrix (a flat one: the tipped picture of a low or high camera is written down apart) */
function matrixOf(s: string): M {
  let m = ONE;
  for (const [, name, arg] of s.matchAll(/([a-zA-Z]+)\(([^)]*)\)/g)) {
    const v = arg.split(/[\s,]+/).filter(Boolean).map(parseFloat), a = ((v[0] ?? 0) * Math.PI) / 180;
    if (name === "translate") m = times(m, [1, 0, 0, 1, v[0], v[1] ?? 0]);
    else if (name === "scale") m = times(m, [v[0], 0, 0, v[1] ?? v[0], 0, 0]);
    else if (name === "rotate") { const [x, y] = [v[1] ?? 0, v[2] ?? 0]; m = times(times(times(m, [1, 0, 0, 1, x, y]), [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]), [1, 0, 0, 1, -x, -y]); }
    else if (name === "skewX") m = times(m, [1, 0, Math.tan(a), 1, 0, 0]);
    else if (name === "skewY") m = times(m, [1, Math.tan(a), 0, 1, 0, 0]);
    else if (name === "matrix") m = times(m, v as M);
  }
  return m;
}
/** every marker of a drawn frame, in the order it was painted, and where it stands in the picture */
function markersIn(html: string): { found: { i: number; m: M }[]; tipped: string; caption: number | null } {
  const found: { i: number; m: M }[] = [], stack: M[] = [ONE]; let tipped = "", caption: number | null = null;
  for (const [, close, tag, attrs, self] of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*(\/?)>/g)) {
    if (close) { stack.pop(); continue; }
    let m = stack[stack.length - 1]; const get = (k: string) => new RegExp(`\\s${k}="([^"]*)"`).exec(attrs)?.[1], css = get("style") ?? "", of = (k: string) => new RegExp(`(?:^|;)${k}:([^;]*)`).exec(css)?.[1] ?? "";
    const id = get("data-m"); if (id !== undefined) found.push({ i: +id, m });
    const t = get("transform"); if (t) m = times(m, matrixOf(t));
    if (css) {
      const move = of("transform"), top = of("top"), left = of("left"); if (tag === "svg" && /perspective/.test(move)) tipped = move;
      if (/^-?[\d.]+%$/.test(top) && /display:flex/.test(css) && caption === null) caption = parseFloat(top);
      if (/px$|^0$/.test(left) || /px$/.test(top)) m = times(m, [1, 0, 0, 1, parseFloat(left) || 0, /%$/.test(top) ? 0 : parseFloat(top) || 0]);
      if (move && tag !== "svg") { const w = parseFloat(of("width")) || 0, [ox, oy] = (of("transform-origin") || "50% 50%").split(/\s+/), X = /%$/.test(ox) ? (w * parseFloat(ox)) / 100 : parseFloat(ox); /* (upwards from a foot nobody measured: its own height is the browser's) */ void oy; m = times(times(times(m, [1, 0, 0, 1, X, 0]), matrixOf(move)), [1, 0, 0, 1, -X, 0]); }
    }
    if (!self && !/^(?:br|hr|img|input|meta|link)$/.test(tag)) stack.push(m);
  }
  return { found, tipped, caption };
}
/** a frame of the stage without a browser: a bare Remotion context round it */
const draw = (() => {
  const I = Internals as unknown as Record<string, React.Context<unknown>> & { VideoProvider: React.FC<{ children: React.ReactNode }> };
  const wrap = (ctx: React.Context<unknown>, value: unknown, el: React.ReactElement) => React.createElement(ctx.Provider, { value }, el), size = { width: 1080, height: 1920, fps: 30, durationInFrames: 100000 };
  const manager = { compositions: [{ id: "old", ...size, defaultProps: {}, component: () => null }], canvasContent: { type: "composition", compositionId: "old" }, currentCompositionMetadata: { ...size, props: {}, defaultCodec: null, defaultOutName: null, defaultVideoImageFormat: null, defaultPixelFormat: null, defaultProResProfile: null, defaultSampleRate: null }, currentAssetMetadata: null, folders: [] };
  return (frame: number, el: React.ReactElement): string => renderToStaticMarkup(wrap(I.CompositionManager, manager, React.createElement(I.VideoProvider, null, wrap(I.CanUseRemotionHooks, true, wrap(I.TimelineContext, { frame: { old: 0 }, playing: false, rootId: "", isInsideFreeze: false, imperativePlaying: { current: false }, audioAndVideoTags: { current: [] } }, wrap(I.AbsoluteTimeContext, { frame: {} }, wrap(I.PlaybackRateContext, 1,
    wrap(I.SequenceContext, { cumulatedFrom: 0, relativeFrom: -frame, parentFrom: 0, durationInFrames: 100000, id: "w", width: 1080, height: 1920, premounting: false, postmounting: false, premountDisplay: null, postmountDisplay: null, localFrameEnd: 100000 }, el))))))));
})();

// ───────────── bodies ─────────────
/** the solved places of a body: `to` takes a point of its own space to the picture */
function jointsOf(f: Frame, to: (p: readonly [number, number, number]) => { x: number; y: number }): Rec {
  const tip = (use: string): V => f.body.limbs.filter((l) => l.use === use && f.bones[`${l.id}.e`]).map((l) => xy(to(f.bones[`${l.id}.e`].p as never)));
  return { post: f.post, head: xy(to(f.bones.head.p as never)), hands: tip("arm"), feet: tip("leg"), seat: xy(to(f.joints.seat.at as never)) };
}

// ───────────── 3D ─────────────
let three: Record<string, { look: import("../src/remotion/stage3d/look3").Look3; modelled: typeof import("../src/remotion/stage3d/world3").modelled; held: typeof import("../src/remotion/stage3d/world3").heldFrame; crop: typeof import("../src/remotion/stage3d/space3").crop }> = {};
async function ready(id: string): Promise<void> {
  if (id === "clay" || id === "retro3d") {
    // (dents of a few hundredths of a unit are paint, and most of the work)
    const w = await import("../src/remotion/stage3d/world3"), { crop } = await import("../src/remotion/stage3d/space3"), look = id === "clay" ? { ...(await import("../src/remotion/stage3d/clay/look")).clay, finish: (g: unknown) => g } : (await import("../src/remotion/stage3d/retro/look")).retro;
    if (id === "clay") await import("../src/remotion/stage3d/clay"); else await import("../src/remotion/stage3d/retro");
    three = { ...three, [id]: { look: look as never, modelled: w.modelled, held: w.heldFrame, crop } };
  }
  if (!ART_STYLES[id]) artStyle(id);
  withMarkers(id);
}
/** words on a board are painted on a canvas, which only a page has: here it is an empty one */
const onPaper = <T,>(f: () => T): T => { const g = globalThis as { document?: unknown }, pen = new Proxy({}, { get: (_, k) => (k === "measureText" ? () => ({ width: 100 }) : () => undefined), set: () => true }); if (g.document) return f(); g.document = { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) }; try { return f(); } finally { delete g.document; } };
const box = new THREE.Box3(), size = new THREE.Vector3();
/** a form as wide as the whole picture; null: there is nothing of it */
const wide = (o: THREE.Object3D): boolean | null => { box.setFromObject(o); return box.isEmpty() ? null : box.getSize(size).x > 24; };
function solid(t: SceneTimeline, sf: ShotFrame, w: { index: number; frame: number; dur: number; from: number }): { people: Record<string, Rec>; forms: V } {
  const { look, modelled, held, crop } = three[t.template], q = held(w.frame, t.fps || 30, look.poses), at = q === w.frame ? sf : shotFrame(t, t.scenes[w.index], w.index, q, w.dur, w.from, 1);
  const { stage, cam } = onPaper(() => modelled(look, { timeline: t, scene: t.scenes[w.index], index: w.index, frame: q, durationInFrames: w.dur, from: w.from }, at)); crop(cam, sf.v);
  const VP = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), v = new THREE.Vector4(), people: Record<string, Rec> = {}, forms: V[] = [];
  for (const top of stage.children) {
    const who = top.userData.who as string | undefined, f = top.userData.frame as Frame | undefined;
    if (who && f) { const M = top.children[0].matrixWorld; people[who] = { ...jointsOf(f, (p) => { v.set(p[0], p[1], p[2], 1).applyMatrix4(M).applyMatrix4(VP); return { x: ((v.x / v.w + 1) / 2) * W, y: ((1 - v.y / v.w) / 2) * 1920 }; }), stands: [r4(top.position.x), r4(top.position.y), r4(top.position.z)] }; continue; }
    // the place comes as one group: each thing in it by itself; what is wider than the picture (floor, walls, sky) is paint
    const parts = wide(top) ? top.children.filter((q) => wide(q) === false) : wide(top) === false ? [top] : [];
    for (const o of parts) { box.setFromObject(o).getSize(size); forms.push({ what: (o.userData.loose as string | undefined) ?? "", at: [r4(o.position.x), r4(o.position.y), r4(o.position.z)], turn: [r4(o.rotation.x), r4(o.rotation.y), r4(o.rotation.z)], size: [r4(size.x), r4(size.y), r4(size.z)] }); }
  }
  return { people, forms };
}

// ───────────── one reel ─────────────
export type Numbers = { reel: Rec; sets: Record<string, Rec>; frames: Rec[] };
export async function measure(stored: SceneTimeline): Promise<Numbers> {
  const t = ensureStaging(stored); await ready(t.template);
  const fps = t.fps || 30, meta = computeTimelineMeta(t, null), style = artStyle(t.template), sets: Numbers["sets"] = {}, frames: Rec[] = []; let from = 0;
  const reel: Rec = { total: meta.durationInFrames, scenes: meta.sceneFrames.map((n, i) => { const j = transitionInto(t.staging, i, fps, meta.sceneFrames); return { n, join: j ? { kind: j.kind, out: j.outFrames, in: j.inFrames, overlap: !!j.overlap, dir: j.dir ?? 0 } : null }; }) };
  for (let i = 0; i < t.scenes.length; i++) {
    const dur = meta.sceneFrames[i], scene = t.scenes[i];
    for (const u of AT) {
      const frame = Math.min(dur - 1, Math.round(u * dur)); seen = [];
      const html = draw(frame, React.createElement(StageScene, { scene, index: i, timeline: t, durationInFrames: dur, from, totalFrames: meta.durationInFrames } as never)), { found, tipped, caption } = markersIn(html);
      const sf = shotFrame(t, scene, i, frame, dur, from, style.head as number), { pl, p2 } = sf, people: Record<string, Rec> = {}, O = sf.toScreen({ x: 0, y: 0 }), X = sf.toScreen({ x: 1000, y: 0 }), page = style.page?.at(sf, dur, fps) /* a comic panel has its own faces */;
      // the place and what stands in it, once a set
      const key = `set ${pl.shot.set ?? 0}`;
      sets[key] ??= {
        place: p2.place ? { recipe: p2.place.recipe, seed: p2.place.seed, parts: p2.place.layers.flatMap((l) => l.items.map((q) => [l.name, q.part, r2(q.x), r2(q.y), r4(q.s), q.flip ? 1 : 0, r2(q.w ?? 0)])) } : null,
        pieces: pl.layout.placed.map((q) => [q.id, q.kind, r2(q.x), r2(q.w), q.flip ? 1 : 0]),
        spots: Object.fromEntries(Object.entries(pl.layout.spots).map(([k, s]) => [k, xy(s)])), marks: Object.fromEntries(Object.entries(pl.layout.marks).map(([k, m]) => [k, [r2(m.x), r2(m.y), r2(m.h)]])),
      };
      const rec: Rec = {
        shot: i + 1, frame, view: [r4(Math.hypot(X.x - O.x, X.y - O.y) / 1000), r2(O.x), r2(O.y)], tipped: [...tipped.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => r2(+m[0])), size: `${pl.cam.size} ${pl.cam.on ?? ""}`,
        faces: Object.fromEntries((page?.faces ?? sf.faces).map((f) => [f.who, [r2(f.x), r2(f.y), r2(f.r)]])), crown: (page ? page.crown : sf.crown) === undefined ? null : r2((page ? page.crown : sf.crown)!), page: !!page, caption,
      };
      // the pens' markers
      const order: string[] = [], spare: Record<string, { d: number; q: FigNow; m: M }> = {};
      for (const { i: n, m } of found) {
        const s = seen[n];
        if (s.bubble) { const b = s.bubble; rec.bubble = { at: xy(on(m, [0, 0])), to: xy(on(m, [b.width, 0])), tail: b.tip ? [r2(b.tailX), b.tailDown ? 1 : 0, r2(b.tip.x), r2(b.tip.y)] : [r2(b.tailX), b.tailDown ? 1 : 0], says: b.text.length }; }
        if (s.world) { const S = solid(t, s.world.sf, { index: i, frame, dur, from }); Object.assign(people, S.people); rec.forms = S.forms; }
        // (a shadow and a mirror picture of somebody are the same pen again: the body itself stands where the camera has it)
        if (s.now && !s.now.only) { const a = s.now.a, o = sf.toScreen(a), c = on(m, [0, 0]), d = Math.hypot(c.x - o.x, c.y - o.y) + (m[3] > 0 && Math.abs(m[1]) + Math.abs(m[2]) < 0.2 * Math.abs(m[0]) ? 0 : 1e4), had = spare[a.who]; if (!had || d < had.d) { spare[a.who] = { d, q: s.now, m }; const k = order.indexOf(a.who); if (k >= 0) order.splice(k, 1); order.push(a.who); } }
      }
      for (const [who, { q, m }] of Object.entries(spare)) {
        const f = figureAt(q), to = (p: readonly number[]) => on(m, f.at(p as never)), hold = f.groups.flatMap((g) => g.held)[0], c = [[f.box.x0, f.box.y0], [f.box.x1, f.box.y1]].map((p) => on(m, p));
        people[who] = { ...jointsOf(f.frame, to), ...(hold ? { holds: xy(on(m, [hold.x, hold.y])) } : {}), outline: [r2(Math.min(c[0].x, c[1].x)), r2(Math.min(c[0].y, c[1].y)), r2(Math.max(c[0].x, c[1].x)), r2(Math.max(c[0].y, c[1].y))] };
      }
      rec.people = people; if (order.length) rec.order = order.join(" < ");
      if (pl.act.loose.length) rec.loose = pl.act.loose.map((l) => [l.id, r2(l.x), r2(l.y - l.lift), r2(l.rot)]);
      if (p2.travel && p2.travelNow) rec.ride = { road: r2(p2.travelNow.dist), bob: r2(p2.travelNow.bob), vehicles: fleetOf(p2.travel).map((v) => { const c = carrierAnchor(v); return { what: v.id ?? v.carrier, dir: v.dir, big: r4(v.big ?? 1), at: xy(c), moved: [...rideTransform(v, p2.travelNow!).matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => +m[0]), seats: c.seats.map((s) => [r2(s.x), r2(s.y), r4(s.scale), s.kind]) }; }) };
      frames.push(rec);
    }
    from += dur;
  }
  return { reel, sets, frames };
}

// ───────────── comparing ─────────────
type Diff = { path: string; was: V | undefined; now: V | undefined; off: number };
function compare(was: V | undefined, now: V | undefined, path: string, out: Diff[]): void {
  if (typeof was === "number" && typeof now === "number") { const off = Math.abs(was - now); if (off > far(path) + 1e-9) out.push({ path, was, now, off }); return; }
  if (was && now && typeof was === "object" && typeof now === "object" && Array.isArray(was) === Array.isArray(now)) {
    if (Array.isArray(was) && was.length !== (now as V[]).length) { out.push({ path: `${path} (how many)`, was: was.length, now: (now as V[]).length, off: Infinity }); return; }
    for (const k of new Set([...Object.keys(was), ...Object.keys(now)])) compare((was as Rec)[k], (now as Rec)[k], `${path}.${k}`, out); return;
  }
  if (was !== now) out.push({ path, was, now, off: Infinity });
}
/** what is stored and not there any more, or another value, once the reel has been opened */
function lost(was: unknown, now: unknown, path: string, out: string[]): void {
  if (was && typeof was === "object") { if (!now || typeof now !== "object") { out.push(path); return; } for (const k of Object.keys(was)) lost((was as Rec)[k], (now as Rec)[k], `${path}.${k}`, out); if (Array.isArray(was) && was.length !== (now as unknown[]).length) out.push(`${path} (how many)`); return; }
  if (was !== now) out.push(`${path}: ${JSON.stringify(was)?.slice(0, 60)} -> ${JSON.stringify(now)?.slice(0, 60)}`);
}
/** one frame a line, so a change can be read in a diff */
const written = (n: Numbers): string => `{"reel":${JSON.stringify(n.reel)},\n"sets":{\n${Object.entries(n.sets).map(([k, s]) => `${JSON.stringify(k)}:${JSON.stringify(s)}`).join(",\n")}\n},\n"frames":[\n${n.frames.map((f) => JSON.stringify(f)).join(",\n")}\n]}\n`;

async function main(): Promise<void> {
  const warn = console.warn; console.warn = (...a: unknown[]) => { if (!/toNonIndexed/.test(String(a[0]))) warn(...a); };
  const args = process.argv.slice(2), all = args.includes("--all"), only = args.filter((a) => !a.startsWith("--")), freeze = process.env.OLDREELS_FREEZE?.trim();
  const ids = readdirSync(HERE).filter((f) => f.endsWith(".timeline.json")).map((f) => f.replace(".timeline.json", "")).sort().filter((id) => !only.length || only.some((o) => id.includes(o)));
  let bad = 0, shots = 0, count = 0; const size = (v: V | undefined): number => (v && typeof v === "object" ? Object.values(v).reduce<number>((s, q) => s + size(q as V), 0) : 1);
  if (!ids.length) { console.log("FAIL no old reel to look at"); process.exit(1); }
  // a reel that was frozen and is no longer there is a change too
  if (!freeze) { const f = join(HERE, "manifest.json"), m = existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as { frozen: { reels: string[] }[] }) : null; if (!m) { bad++; console.log("FAIL manifest.json is not there"); } for (const id of new Set(m?.frozen.flatMap((q) => q.reels) ?? [])) if ((!only.length || only.some((o) => id.includes(o))) && !ids.includes(id)) { bad++; console.log(`FAIL ${id}: the stored reel is gone`); } }
  for (const id of ids) {
    const raw = JSON.parse(readFileSync(join(HERE, `${id}.timeline.json`), "utf8")) as SceneTimeline & { gen?: number }, file = join(HERE, `${id}.numbers.json`), t0 = Date.now(), gone: string[] = [];
    const t = SceneTimelineSchema.parse(raw); lost(raw, JSON.parse(JSON.stringify(t)), id, gone); if (raw.gen === 2 || (t as { gen?: number }).gen === 2) gone.push(`${id}: an old reel is marked as a new one`);
    const now = await measure(t); shots += t.scenes.length;
    if (freeze) { writeFileSync(file, written(now)); console.log(`wrote ${file}`); continue; }
    if (!existsSync(file)) { bad++; console.log(`FAIL ${id}: no numbers written down`); continue; }
    const was = JSON.parse(readFileSync(file, "utf8")) as Numbers, diffs: Diff[] = []; count += size(was as unknown as V);
    compare(was.reel, now.reel, "reel", diffs); compare(was.sets as Rec, now.sets as Rec, "sets", diffs);
    if (was.frames.length !== now.frames.length) diffs.push({ path: "frames (how many)", was: was.frames.length, now: now.frames.length, off: Infinity });
    was.frames.forEach((f, k) => { if (now.frames[k]) compare(f, now.frames[k], `shot ${f.shot} frame ${f.frame}`, diffs); });
    for (const g of gone.slice(0, all ? 1e9 : 5)) console.log(`FAIL ${id}: opening it changes ${g}`);
    // the worst of each kind of thing, however many frames it is wrong in
    const kinds = new Map<string, Diff[]>(); for (const d of diffs) { const k = d.path.replace(/^shot \d+ frame \d+\./, "").replace(/\.\d+$/, ""); kinds.set(k, [...(kinds.get(k) ?? []), d]); }
    const list = [...kinds].map(([k, l]) => ({ k, l, top: l.reduce((a, b) => (b.off > a.off ? b : a)) })).sort((a, b) => b.l.length - a.l.length);
    for (const { l, top } of all ? diffs.map((d) => ({ l: [d], top: d })) : list.slice(0, 8)) console.log(`FAIL ${id}: ${top.path} was ${JSON.stringify(top.was)?.slice(0, 80)}, is ${JSON.stringify(top.now)?.slice(0, 80)}${Number.isFinite(top.off) ? ` (off by ${r4(top.off)}, ${far(top.path)} allowed)` : ""}${l.length > 1 ? `; ${l.length} numbers like it` : ""}`);
    if (!all && list.length > 8) console.log(`     ${id}: and ${list.length - 8} more kinds of difference (--all shows them)`);
    if (diffs.length || gone.length) bad++; else console.log(`ok   ${id} (${t.template}, ${t.scenes.length} shots, ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }
  if (freeze) { const commit = execSync("git rev-parse HEAD", { encoding: "utf8" }).trim(), f = join(HERE, "manifest.json"), old = existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as Rec) : {}; writeFileSync(f, JSON.stringify({ ...old, commit: old.commit ?? commit, frozen: [...((old.frozen as V[]) ?? []), { commit, why: freeze, reels: ids }] }, null, 1) + "\n"); return; }
  console.log(bad ? `${bad} of ${ids.length} old reels changed: give the new behaviour to new reels only (isNew), do not write these numbers again` : `${ids.length} old reels are as they were: ${shots} shots at ${AT.length} frames each, ${count} numbers`);
  process.exit(bad ? 1 : 0);
}
if (/check-oldreels/.test(process.argv[1] ?? "")) void main().catch((e) => { console.error(e); process.exit(1); });
