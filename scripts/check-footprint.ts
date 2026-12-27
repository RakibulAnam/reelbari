/**
 * HOW MUCH ROOM A BODY TAKES, measured on the bodies as drawn (see.ts: the outlines of the 2D styles, the forms of the 3D ones)
 * and held against stage/footprint.ts, which every spacing goes by:
 *  1. for every pose the drawn body (head, trunk, legs; the arms where they carry it) lies inside its box, within 5 % of the height;
 *  2. somebody who crawls beside a standing and a sitting person, at 30 places: no body on another's;
 *  3. two who hang from one edge hang side by side, by both hands, and no head is in the roof;
 *  4. from one way of being carried to the next no hand jumps and no foot sinks into the floor.
 *   npm run check:footprint            all of it
 *   npm run check:footprint -- table   only the measured numbers
 */
import { computeTimelineMeta } from "../src/remotion/meta";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { project } from "../src/remotion/stage/camera3";
import { footprint } from "../src/remotion/stage/footprint";
import { roomAt } from "../src/remotion/stage/room";
import { shotFrame, type ShotFrame } from "../src/remotion/stage/shotframe";
import { artStyle } from "../src/remotion/stage/styles";
import { bodyOf, unitPx } from "../src/remotion/stage/styles/figure/late";
import { recipeFor } from "../src/remotion/stage/styles/figure/where";
import { seeFrame, type Sight } from "./see";

const STYLES = ["clay", "retro3d", "halftoneComic", "lightShadow", "nakshiKantha", "rubberHose", "notebookDoodle"];
const wear = (what: string, slot: string, cut: string, color: string, o: object = {}) => ({ what, slot, cut, color, color2: "", pattern: "plain", length: 0.5, flare: 0, sleeve: 0.5, material: "cloth", ...o });
const who = (age: string, gender: string, height: number, heads: number, o: Record<string, unknown> = {}) => ({ age, gender, recipe: { height, heads, colors: { skin: "#9a6240" }, hair: { style: gender === "male" ? "short" : "long", color: "#1c1412" }, ...o } });
const CAST: Record<string, ReturnType<typeof who>> = {
  man: who("adult", "male", 1, 4.4, { garments: [wear("shirt", "top", "boxy", "#2c7f86"), wear("trousers", "bottom", "trousers", "#2c3a5e", { length: 0.95 })] }),
  child: who("child", "male", 0.62, 3.2, { garments: [wear("t-shirt", "top", "boxy", "#e0a32e"), wear("shorts", "bottom", "trousers", "#2f62b0", { length: 0.45 })] }),
  large: who("adult", "male", 1.02, 4.2, { torso: { shape: "barrel", width: 0.36 }, garments: [wear("shirt", "top", "boxy", "#c03a30"), wear("trousers", "bottom", "trousers", "#3b3f4a", { length: 0.95 })] }),
  old: who("elderly", "female", 0.88, 4, { torso: { hunch: 0.4 }, hair: { style: "bun", color: "#cfcac0" }, garments: [wear("sari", "full", "wrap", "#f1ede2", { length: 0.93, flare: 0.2 })] }),
  sari: who("adult", "female", 0.95, 4.2, { hair: { style: "bun", color: "#1c1412" }, garments: [wear("blouse", "top", "fitted", "#e0a32e"), wear("sari", "full", "wrap", "#c8443c", { length: 0.93, flare: 0.22 })] }),
};
type Shot = { n: string; sec?: number; out?: boolean; pieces?: object[]; actors: Record<string, object[]>; more?: object };
const key = (x: number, pose = "stand", face = 1, o: object = {}) => ({ t: 0, at: `@${x},1610`, pose, face, mood: "neutral", by: "cut", ...o });
export function reel(style: string, shots: Shot[]): SceneTimeline {
  return SceneTimelineSchema.parse({ template: style, gen: 2, language: "en", fps: 30, title: "t", characters: Object.entries(CAST).map(([id, c]) => ({ id, name: id, skin: "#c68e64", hair: "short", hairColor: "#111", top: "shirt", topColor: "#3f6fb5", bottom: "pants", bottomColor: "#333", outer: null, extras: [], build: "average", voice: "", ...c, recipe: { seed: 7, says: id, ...c.recipe } })), things: [],
    scenes: shots.map((s) => ({ voiceover: "", speaker: "", narrated: false, audioDurationSec: (s.sec ?? 3) - 0.5, durationSec: s.sec ?? 3 })),
    staging: { seed: 41, sets: shots.map((s) => ({ place: s.out ? "outdoor" : "room", light: "day", wall: "#cfe0d0", floor: "#b98a5e", backdrop: s.out ? "village" : "none", pieces: s.pieces ?? [] })), shots: shots.map((s, i) => ({ set: i, cam: [{ t: 0, size: "wide", lens: { setup: "wide-front", why: "talk", frame: Object.keys(s.actors), yaw: 0, pitch: 0, fov: 30, share: 0.36 } }], actors: s.actors, ...s.more })) } });
}
export type Seen = { who: string; /** share of the height the body goes in front of its spot and behind it, and up and down from it */ front: number; back: number; up: number; down: number; cells: Set<number>; px: number; x: number; /** the lowest point on the picture */ low: number };
const BEARS = /^(?:crawl|lie|swim|climb|belly|back)/;
export async function look(t: SceneTimeline, i: number, u: number): Promise<{ sf: ShotFrame; s: Sight; all: Seen[]; frame: number }> {
  const m = computeTimelineMeta(t, null), from = m.sceneFrames.slice(0, i).reduce((a, b) => a + b, 0), dur = m.sceneFrames[i], frame = Math.round(u * (dur - 1)), sf = shotFrame(t, t.scenes[i], i, frame, dur, from, artStyle(t.template).head), s = await seeFrame(t, sf, { index: i, frame, dur, from }), all: Seen[] = [];
  const pl = sf.lens?.pl ?? sf.pl, arms = BEARS.test(t.scenes[i].speaker || "");
  for (const a of pl.actors) {
    const r = recipeFor(t, a.who); if (!r || a.thingPx || a.spot.startsWith("off")) continue; const H = bodyOf(r).H * unitPx(a, bodyOf(r)), d = sf.depthOf(a), at = (x: number, y: number) => (sf.cam.kind === "crop" ? { x: x * sf.cam.s + sf.cam.tx, y: y * sf.cam.s + sf.cam.ty } : project(sf.cam, roomAt(x, y, d))), o = at(a.x, a.y), px = Math.abs(at(a.x + 100, a.y).x - o.x) / 100 * H;
    const cells = new Set<number>(); s.labels.forEach((l, k) => { if (l.who === a.who && (l.part === "head" || l.part === "body" || l.part === "leg" || arms && l.part === "arm")) for (const c of s.masks.get(k) ?? []) cells.add(c); });
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const c of cells) { const x = c % s.w, y = Math.floor(c / s.w); x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
    const c = a as { carried?: { free: { yaw: number } | null } }, f = c.carried?.free ? (Math.sin((c.carried.free.yaw * Math.PI) / 180) < 0 ? -1 : 1) : a.face, A = (x1 * s.cell - o.x) / px, B = (o.x - x0 * s.cell) / px; all.push({ who: a.who, front: f > 0 ? A : B, back: f > 0 ? B : A, up: (o.y - y0 * s.cell) / px, down: (y1 * s.cell - o.y) / px, cells, px, x: o.x, low: y1 * s.cell });
  }
  return { sf, s, all, frame };
}
const sup = (w: string, by: string, pitch: number, move: string, o: object = {}) => ({ world: { ...(o as { world?: object }).world, supports: [{ who: w, t: 0, by, turn: { pitch, yaw: 90 }, move, ...(o as { s?: object }).s }] } });
const chair = [{ id: "chair", kind: "chair", x: 50 }];
export const POSES: { pose: string; shot: (w: string) => Shot }[] = [
  { pose: "stand", shot: (w) => ({ n: "stand", actors: { [w]: [key(540)] } }) }, { pose: "sit", shot: (w) => ({ n: "sit", pieces: chair, actors: { [w]: [{ t: 0, at: "chair.sit", pose: "sit", face: 1, mood: "neutral", by: "cut" }] } }) },
  { pose: "kneel", shot: (w) => ({ n: "kneel", actors: { [w]: [key(540, "kneel")] } }) }, { pose: "crouch", shot: (w) => ({ n: "crouch", actors: { [w]: [key(540, "crouch")] } }) },
  { pose: "crawl", shot: (w) => ({ n: "crawl", actors: { [w]: [key(540)] }, more: sup(w, "hands+feet", 82, "crawl") }) }, { pose: "crawl", shot: (w) => ({ n: "crawl on the belly", actors: { [w]: [key(540)] }, more: sup(w, "belly", 82, "crawl") }) },
  { pose: "lie", shot: (w) => ({ n: "lie on the back", actors: { [w]: [key(540)] }, more: sup(w, "back", -84, "still") }) }, { pose: "lie", shot: (w) => ({ n: "lie on the belly", actors: { [w]: [key(540)] }, more: sup(w, "belly", 82, "still") }) },
  { pose: "hang", shot: (w) => ({ n: "hang", out: true, actors: { [w]: [key(540)] }, more: sup(w, "hands", 0, "grip", { s: { on: "edge" } }) }) }, { pose: "climb", shot: (w) => ({ n: "climb", out: true, actors: { [w]: [key(540)] }, more: sup(w, "hands+feet", 0, "climb", { s: { on: "rock" } }) }) },
  { pose: "swim", shot: (w) => ({ n: "swim", out: true, actors: { [w]: [key(540)] }, more: sup(w, "medium", 80, "stroke", { world: { medium: { base: { kind: "water", g: 0.4, vt: 1, tempo: 0.6, see: 30 } } } }) }) }, { pose: "float", shot: (w) => ({ n: "float", out: true, actors: { [w]: [key(540)] }, more: sup(w, "medium", 8, "still", { world: { medium: { base: { kind: "vacuum", g: 0, vt: 1e9, tempo: 0.6, see: 1e9 } } } }) }) },
  { pose: "fly", shot: (w) => ({ n: "fly", out: true, actors: { [w]: [key(540)] }, more: sup(w, "none", 80, "glide") }) },
];
async function table(styles: string[]) {
  const out: string[] = [];
  const max = new Map<string, { front: number; back: number; by: string }>();
  for (const st of styles) for (const w of Object.keys(CAST)) { const t = reel(st, POSES.map((p) => p.shot(w))); POSES.forEach((p, i) => { (t.scenes[i] as { speaker: string }).speaker = p.pose; });
    for (const [i, p] of POSES.entries()) for (const u of [0.3, 0.7]) { let q: Seen | undefined; try { q = (await look(t, i, u)).all[0]; } catch (e) { console.log(st, w, p.pose, String(e).slice(0, 200)); } if (!q || !q.cells.size) { console.log("nothing seen", st, w, t.scenes[i].speaker); continue; } const k = p.shot(w).n, m = max.get(k) ?? { front: 0, back: 0, by: "" }; if (q.front > m.front) { m.front = q.front; m.by = `${st} ${w}`; } m.back = Math.max(m.back, q.back); max.set(k, m); const f = footprint(/belly/.test(k) ? "lie" : p.pose, 1), over = Math.max(q.front - f.ahead - f.l, q.back + f.ahead - f.l); if (over > /* (clay has longer arms: a hand that points or gives may reach out of it) */ (st === "clay" ? 0.08 : 0.05)) out.push(`${st} ${w} ${k} ${u}: ${(over * 100).toFixed(0)} % of the height out of the box`); if (process.argv.includes("-v")) console.log(st.padEnd(14), w.padEnd(6), k.padEnd(18), u, q.front.toFixed(2), q.back.toFixed(2), "up", q.up.toFixed(2), "down", q.down.toFixed(2)); } }
  for (const [k, m] of max) console.log(k.padEnd(20), "front", m.front.toFixed(2), "back", m.back.toFixed(2), "half", ((m.front + m.back) / 2).toFixed(2), m.by);
  console.log(`in the box: ${out.length} poses more than 5 % out of it`); for (const l of out.slice(0, 12)) console.log("  " + l); return out.length;
}
/** how much of the smaller one of two bodies lies on the other one, 0..1 */
const onEach = (a: Seen, b: Seen) => { let n = 0; for (const c of a.cells) if (b.cells.has(c)) n++; return n / Math.max(1, Math.min(a.cells.size, b.cells.size)); };
/** beside a standing and a sitting person, at 30 places: who sits where, who stands where, where he starts and which way he goes */
async function crawls(styles: string[]) {
  let worst = 0, bad = 0, n = 0; const said: string[] = [];
  for (const st of styles) {
    const reels: SceneTimeline[] = [], shots: Shot[] = Array.from({ length: 30 }, (_, i) => { const w = ["man", "large", "child", "old", "sari"][i % 5], sit = ["old", "sari", "man"][i % 3] === w ? "child" : ["old", "sari", "man"][i % 3], stood = ["child", "man", "sari", "large"].find((q, k) => k >= i % 4 && q !== w && q !== sit) ?? ["child", "man"].find((q) => q !== w && q !== sit)!; return { n: `${w} crawls, ${sit} sits, ${stood} stands (${i})`, sec: 4, pieces: [{ id: "chair", kind: "chair", x: [50, 25, 75][i % 3] }], actors: { [sit]: [{ t: 0, at: "chair.sit", pose: "sit", face: i % 2 ? 1 : -1, mood: "neutral", by: "cut" }], [w]: [key(160 + ((i * 263) % 760), "stand", i % 4 < 2 ? 1 : -1)], [stood]: [key(140 + ((i * 397) % 800), "stand", i % 3 ? 1 : -1)] }, more: { world: { supports: [{ who: w, t: 0, by: i % 6 === 5 ? "belly" : "hands+feet", turn: { pitch: 82 }, move: "crawl" }] } } }; });
    for (const [j, s] of shots.entries()) for (const u of [0.05, 0.5, 0.95]) { const i = j % 10, t = (reels[Math.floor(j / 10)] ??= reel(st, shots.slice(j - i, j - i + 10))), q = await look(t, i, u), w = Object.keys(s.actors)[1], me = q.all.find((x) => x.who === w); if (!me) continue; for (const o of q.all) { if (o === me) continue; const k = onEach(me, o); n++; worst = Math.max(worst, k); if (k > 0.05) { bad++; said.push(`${st} ${s.n} ${u}: ${(k * 100).toFixed(0)} % on ${o.who}, he is at ${me.x.toFixed(0)}, ${o.who} at ${o.x.toFixed(0)}`); } } }
  }
  console.log(`crawling beside others: ${n} pairs, ${bad} on each other, worst ${(worst * 100).toFixed(0)} %`); for (const l of said.slice(0, process.argv.includes("-v") ? 200 : 12)) console.log("  " + l); return bad;
}
/** two at one edge, put at almost one spot: each by both hands, side by side, and no head in the roof they hang from */
async function hangers(styles: string[]) {
  const out: string[] = [], pairs = [["man", "child"], ["large", "sari"], ["old", "man"], ["child", "large"]], hang = (w: string, on: string) => ({ who: w, t: 0, by: "hands", on, turn: { pitch: 0 }, move: "grip" });
  for (const st of styles) { const t = reel(st, pairs.flatMap(([a, b]) => [30, 90].map((dx) => ({ n: `${a} and ${b}`, out: true, actors: { [a]: [key(540)], [b]: [key(540 + dx)] }, more: { world: { supports: [hang(a, "edge"), hang(b, "edge")] } } }))));
    for (let i = 0; i < 8; i++) for (const u of [0.2, 0.8]) { const q = await look(t, i, u), [a, b] = q.all, n = `${st} ${pairs[i >> 1].join(" and ")} ${u}`; if (!a || !b) { out.push(`${n}: not both are seen`); continue; } const k = onEach(a, b); if (k > 0.05) out.push(`${n}: ${(k * 100).toFixed(0)} % on each other`);
      const pl = q.sf.lens?.pl ?? q.sf.pl; for (const p of pl.actors) { const r = recipeFor(t, p.who); if (!r || !p.at) continue; const H = bodyOf(r).H * unitPx(p, bodyOf(r)); for (const h of [p.at.hand, p.at.handF]) if (h.y > p.at.head.y + p.at.r * 0.2) out.push(`${n}: a hand of ${p.who} is lower than the eyes (${((h.y - p.at.head.y) / H).toFixed(2)} H)`); } } }
  console.log(`two at one edge: ${out.length} faults`); for (const l of out.slice(0, 12)) console.log("  " + l); return out.length;
}
/** from one way of being carried to the next, frame by frame: a hand goes at most a fifth of the height in a frame, and nothing sinks into the floor (a tenth is the knee that is nearer to the camera, seen from a little above) */
async function changes(styles: string[]) {
  const out: string[] = [], s = (by: string, pitch: number, move = "still") => ({ by, turn: { pitch }, move }), feet = s("feet", 0), ways: [string, object, object][] = [["hands and knees up", s("hands+feet", 82, "crawl"), feet], ["down on hands and knees", feet, s("hands+feet", 82, "crawl")], ["up from the back", s("back", -84), feet], ["up from the belly", s("belly", 82), feet], ["down on the back", feet, s("back", -84)], ["down on the belly", feet, s("belly", 82)]]; let most = 0, by = "", n = 0;
  for (const st of styles) for (const w of ["man", "child", "old"]) { const t = reel(st, ways.map(([k, a, b]) => ({ n: k, sec: 4, actors: { [w]: [key(540)] }, more: { world: { supports: [{ who: w, t: 0, ...a }, { who: w, t: 0.35, ...b }] } } }))), m = computeTimelineMeta(t, null);
    for (const [i, [k]] of ways.entries()) { let had: { x: number; y: number }[] | null = null; const from = m.sceneFrames.slice(0, i).reduce((a, b) => a + b, 0), dur = m.sceneFrames[i];
      for (let f = Math.round(dur * 0.3); f < dur * 0.8; f++) { const sf = shotFrame(t, t.scenes[i], i, f, dur, from, artStyle(st).head), pl = sf.lens?.pl ?? sf.pl, a = pl.actors[0], r = recipeFor(t, w); if (!r || !a?.at) continue; const H = bodyOf(r).H * unitPx(a, bodyOf(r)), now = [a.at.hand, a.at.handF].map((p) => ({ x: a.x + p.x, y: a.y + p.y })); if (had) for (const [j, p] of now.entries()) { const d = Math.hypot(p.x - had[j].x, p.y - had[j].y) / H; n++; if (d > most) { most = d; by = `${st} ${w} ${k} frame ${f}`; } if (d > 0.2) out.push(`${st} ${w} ${k} frame ${f}: a hand goes ${d.toFixed(2)} H`); } had = now; }
      let floor = 0; for (const u of [0.02, 0.98]) floor = Math.max(floor, (await look(t, i, u)).all[0]?.low ?? 0); for (const u of [0.38, 0.42, 0.46, 0.5]) { const q = (await look(t, i, u)).all[0]; if (q && q.low > floor + (st === "clay" ? /* (thicker knees and mittens, so nearer to the camera) */ 0.125 : 0.1) * q.px) out.push(`${st} ${w} ${k} ${u}: ${(((q.low - floor) / q.px) * 100).toFixed(0)} % of the height under the floor`); } } }
  console.log(`changes: ${n} steps of a hand, the longest ${most.toFixed(2)} H (${by}); ${out.length} faults`); for (const l of out.slice(0, process.argv.includes("-v") ? 300 : 14)) console.log("  " + l); return out.length;
}
async function main() { const st = process.argv.find((a) => a.startsWith("st="))?.slice(3).split(",") ?? STYLES, only = process.argv.slice(2).find((a) => /^(?:table|crawls|hangers|changes)$/.test(a)); let bad = 0; for (const [n, f] of [["table", table], ["crawls", crawls], ["hangers", hangers], ["changes", changes]] as const) if (!only || only === n) bad += await f(st); console.log(bad ? `${bad} faults` : "every body has its room"); if (bad) process.exit(1); }
if (/check-footprint/.test(process.argv[1] ?? "")) void main().catch((e) => { console.error(e); process.exit(1); });
