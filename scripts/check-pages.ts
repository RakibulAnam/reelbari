/**
 * What each style proposes of its own (src/lib/looks/direction/own): pages, lamp moves, gags, spots, table turns.
 *   npm run check:pages                  every script in every style
 *   npm run check:pages -- chase clay    one script, one style, printed in full
 * On twelve scripts of our own: every place a style may cut is a whole frame; everything in it is plain data under 4 KB a
 * shot, inside the picture, and the same for the same seed; it survives the recorded voices; the two great events (a chase, a
 * flood) are told in seven different ways; and the band and the pictures count the same beats after 70 seconds.
 */
import { DIRECTORS } from "../src/lib/looks/direction";
import { ruleY } from "../src/lib/looks/direction/own/notebookDoodle";
import { bytesOf } from "../src/lib/looks/direction/own/kit";
import type { StyleContext } from "../src/lib/looks/direction/types";
import { candidatesOf } from "../src/lib/studio/shots/setups";
import { retimeShots } from "../src/lib/studio/shots";
import { momentsOf } from "../src/lib/studio/shots/moments";
import { MOODS, songForm } from "../src/lib/sound/music";
import { beatAt, beatIn, beatMap, beatsIn, bpmOf, type BeatMap } from "../src/remotion/stage/beatmap";
import { DARK, lightAt, readLightPlan, SLIT, type LightPlan } from "../src/remotion/stage/lightplan";
import { computeTimelineMeta } from "../src/remotion/meta";
import type { SceneTimeline, TemplateId } from "../src/remotion/schema";
import type { Shot, Staging } from "../src/remotion/stage/types";
import { planOf, savedOf, SCRIPTS, shownOf, staged, STYLES } from "./check-direction";

let bad = 0, n = 0; const ok = (y: boolean, what: string) => { n++; if (!y) { bad++; if (bad <= 60) console.log("  WRONG", what); } };
/** the drawing styles and the comic live by their own pages */
const LEAST: Partial<Record<TemplateId, number>> = { nakshiKantha: 0.35, notebookDoodle: 0.35, rubberHose: 0.35, halftoneComic: 0.35 }, FLAT: TemplateId[] = ["nakshiKantha", "rubberHose", "notebookDoodle"];
type Put = { who: string; x: number; y: number; h: number; as?: string }; type FlatOwn = { pics: { t: number; d: number; id: string; eye: string; lay: string; put: Put[]; off?: 1 }[] };
const own = (t: SceneTimeline, i: number) => ((t.staging as Staging).shots[i] as Shot).own?.[t.template];
const plain = (v: unknown): boolean => v === null || typeof v === "string" || typeof v === "boolean" || typeof v === "number" && Number.isFinite(v) || Array.isArray(v) && v.every(plain) || typeof v === "object" && !!v && Object.values(v).every((x) => x === undefined || plain(x));

/** whatever the style wrote for one shot */
function readOwn(id: TemplateId, t: SceneTimeline, i: number, name: string): void {
  const o = own(t, i), shot = (t.staging as Staging).shots[i] as Shot, w = `${name} ${id} scene ${i + 1}`, live = shot.cam.filter((k) => k.lens && !k.lens.skip), near = (a: number, b: number) => Math.abs(a - b) < 0.002; if (!live.length) return;
  ok(o !== undefined && plain(o), `${w}: no plain data`); ok(bytesOf(o) <= 4096, `${w}: ${bytesOf(o)} bytes`); if (!o) return;
  const times = id === "halftoneComic" ? (o as { pages: { panels: { t: number }[] }[] }).pages.flatMap((p) => p.panels.map((q) => q.t)) : id === "retro3d" ? (o as { spots: { t: number }[] }).spots.map((q) => q.t) : FLAT.includes(id) ? (o as FlatOwn).pics.filter((q) => !q.off).map((q) => q.t) : null;
  if (times) ok(times.length === live.length && times.every((x, k) => near(x, live[k].t)), `${w}: its pictures are not the camera's (${times.join(" ")} / ${live.map((k) => k.t.toFixed(3)).join(" ")})`);
  if (FLAT.includes(id)) for (const p of (o as FlatOwn).pics) {
    ok(p.put.every((q) => q.x >= 40 && q.x <= 1040 && q.y >= 300 && q.y <= 1720 && q.h >= 40 && q.y - q.h >= 120), `${w} ${p.id}: somebody is out of the picture ${JSON.stringify(p.put.find((q) => !(q.x >= 40 && q.x <= 1040 && q.y >= 300 && q.y <= 1720 && q.h >= 40 && q.y - q.h >= 120)))}`);
    const now = p.put.filter((q) => q.as !== "past" && q.as !== "ghost").map((q) => q.who); ok(new Set(now).size === now.length, `${w} ${p.id}: somebody is there twice`);
    if (id === "notebookDoodle" && p.lay === "rule") ok(p.put.every((q) => Math.abs((q.y - ruleY(0)) % 62) < 1 || q.y === 1000), `${w} ${p.id}: feet between the lines`);
  }
  if (id === "halftoneComic") for (const p of (o as { pages: { lay: string; panels: { r: number[] }[] }[] }).pages) ok(p.panels.every((q) => q.r[0] >= 0 && q.r[1] >= 0 && q.r[0] + q.r[2] <= 1080 && q.r[1] + q.r[3] <= 1920 && q.r[3] >= 415), `${w}: a panel is too low or over the edge ${JSON.stringify(p.panels.map((q) => q.r))}`);
  if (id === "lightShadow") { const sec = computeTimelineMeta(t, null).sceneFrames[i] / 30; const p = readLightPlan(o); ok(!!p && p.moves.length === (o as LightPlan).moves.length, `${w}: no light plan`); if (p) { let dark = 0, longest = 0; for (let f = 0; f < sec * 30; f++) { const l = lightAt(p, f / (sec * 30), 7, sec); ok([l.x, l.y, l.r, l.k].every(Number.isFinite) && l.r > 0 && l.k >= SLIT - 1e-9 && l.k <= 1, `${w}: the lamp is ${JSON.stringify(l)}`); dark = l.k < 0.2 ? dark + 1 / 30 : 0; longest = Math.max(longest, dark); } ok(longest <= DARK, `${w}: ${longest.toFixed(1)} s dark`); } }
}
/** the first picture of every page that was really chosen */
const pagesOf = (t: SceneTimeline) => (t.staging as Staging).shots.flatMap((s) => (s as Shot).cam.filter((k) => k.lens?.cue?.beat === 0).map((k) => k.lens!.setup));

async function main(): Promise<void> {
  const [only, one] = process.argv.slice(2), scripts = SCRIPTS.filter((s) => !only || s.name === only), styles = STYLES.filter((s) => !one || s === one), events: Record<string, Map<TemplateId, string>> = { chase: new Map(), flood: new Map() };
  console.log("style            own share   pages/reel  biggest shot   events");
  for (const id of styles) {
    const p = DIRECTORS[id], marks = new Set((p.signatures ?? []).map((s) => s.id)), basic = new Set(candidatesOf(p).map((c) => c.id)); let sec = 0, mine = 0, runs = 0, most = 0; const seen: string[] = [], told = { chase: new Set<string>(), flood: new Set<string>() };
    for (const s of scripts) {
      const { t, staging, plan } = await planOf(s, id), saved = savedOf(t, staging, plan), { ledger } = await staged(s), frames = computeTimelineMeta(t, null).sceneFrames, moments = momentsOf(t, staging, ledger);
      frames.forEach((f, i) => {
        const ms = moments.filter((m) => m.scene === i); if (!ms.length) return; const c = { t, staging, moments: ms, scene: i, seed: 7, seconds: f / 30 } as StyleContext, a = p.own!.propose(c), b = p.own!.propose(structuredClone(c));
        ok(JSON.stringify(a) === JSON.stringify(b), `${s.name} ${id} scene ${i + 1}: another answer for the same seed`); ok(a.ticks.length > 0 && a.ticks.every((x) => Math.abs(x.t * f - Math.round(x.t * f)) < 1e-6 && x.t > 0 && x.t < 1), `${s.name} ${id} scene ${i + 1}: a tick between two frames`);
        ok(a.proposals.every((q) => q.keys.length > 0 && q.covers.length > 0 && q.keys.every((k) => k.lens && !p.never.includes(k.lens.setup as never) && !p.never.includes((k.lens.move?.kind ?? "") as never) && Math.abs(k.t * f - Math.round(k.t * f)) < 1e-6)), `${s.name} ${id} scene ${i + 1}: a page with a forbidden or empty picture`);
        for (const w of ["chase", "flood"] as const) if ((w === "chase" ? s.name === "chase" : s.name === "wave")) for (const q of a.proposals) { if (q.love >= 3) events[w].set(id, q.id); if (q.love >= 2.8) told[w].add(q.id); }
      });
      const shown = shownOf(saved); for (const q of shown) { const base = q.v.setup.replace(/\.\d$/, ""), d = q.b - q.a; sec += d; if (marks.has(base) || !basic.has(base)) mine += d; } saved.scenes.forEach((_, i) => { readOwn(id, saved, i, s.name); most = Math.max(most, bytesOf(own(saved, i))); }); const l = pagesOf(saved); runs += l.length; for (const w of ["chase", "flood"] as const) if (s.name === (w === "chase" ? "chase" : "wave")) ok(l.some((x) => told[w].has(x)), `${s.name} ${id}: its way to tell a ${w} was not taken`); seen.push(...l);
      if (only) { saved.scenes.forEach((sc, i) => { console.log(`\n${s.name} ${id} ${i + 1} (${(frames[i] / 30).toFixed(1)} s) ${sc.shot ?? ""}`); for (const k of ((saved.staging as Staging).shots[i] as Shot).cam) console.log(`   ${(k.t * frames[i] / 30).toFixed(2)} ${k.lens?.setup} ${k.lens?.why} yaw ${k.lens?.yaw} pitch ${k.lens?.pitch} share ${k.lens?.share} [${k.lens?.frame.join(" ")}] ${k.lens?.by}`); if (one) console.log("  ", JSON.stringify(own(saved, i))); }); }
      // the recorded voices are longer or shorter: the same data, only at new times, and nothing is lost on the way back
      for (const k of [0.8, 1.2]) { const longer = { ...saved, scenes: saved.scenes.map((sc) => ({ ...sc, durationSec: sc.durationSec * k })) }, r = retimeShots(longer), again = retimeShots(r); r.scenes.forEach((_, i) => { readOwn(id, r, i, `${s.name} x${k}`); ok(JSON.stringify(own(r, i)) === JSON.stringify(own(again, i)), `${s.name} x${k} ${id} scene ${i + 1}: fitted twice, it changed`); }); }
    }
    const part = mine / Math.max(0.01, sec); if (!only) ok(runs >= scripts.length * 1.5, `${id}: only ${runs} pages in ${scripts.length} reels`); if (!only) ok(part >= (LEAST[id] ?? 0), `${id}: only ${Math.round(part * 100)} % of the time is its own`); console.log(`${id.padEnd(16)} ${`${Math.round(part * 100)}%`.padStart(6)}     ${(runs / scripts.length).toFixed(1).padStart(6)}   ${String(most).padStart(8)} B    chase: ${events.chase.get(id) ?? "-"}, flood: ${events.flood.get(id) ?? "-"}; ${new Set(seen).size} different pages`);
  }
  if (!only) for (const w of ["chase", "flood"]) { const l = [...events[w].values()]; ok(l.length === STYLES.length && new Set(l).size === STYLES.length, `${w}: ${new Set(l).size} different proposals in ${l.length} styles`); }

  // one tempo: 70 seconds later the band and the picture still count together
  for (const T of [10, 15, 18, 24] as BeatMap["T"][]) {
    const m: BeatMap = { T, perBar: 4 }, def = { ...Object.values(MOODS)[0], bpm: bpmOf(m) }, form = songForm("beat", 70, false, { id: "beat", def }); let off = 0; for (const k of form.markers) { const f = k * 30, near = Math.round(f / T) * T; off = Math.max(off, Math.abs(f - near)); }
    const last = Math.round(2100 / T), drum = (last * 60 * 30) / bpmOf(m); off = Math.max(off, Math.abs(drum - last * T)); ok(off < 1, `T ${T}: ${off.toFixed(2)} frames apart after 70 s`); ok(beatAt(m, 2099).beat === Math.floor(2099 / T), `T ${T}: beatAt`);
    let first = 0; const all: number[] = []; for (const len of [97, 141, 66, 203]) { const b = beatIn(m, first); ok((first + b.lead) / T === b.from && b.lead < T, `T ${T}: beatIn`); all.push(...beatsIn(m, first, len).map((q) => first + q.at)); first += len; } ok(all.every((x, i) => x === i * T), `T ${T}: a beat is lost between two scenes`); console.log(`beat ${T} frames (${bpmOf(m)} a minute): ${off.toFixed(3)} frames apart after 70 s`);
  }
  for (const s of scripts.slice(0, 3)) { const { t } = await staged(s), slow = { ...t, scenes: t.scenes.map((x) => ({ ...x, durationSec: x.durationSec * 1.3 })) }; ok(beatMap(t).T === beatMap(slow).T, `${s.name}: longer voices changed the tempo`); }
  // rubbish in, nothing out
  for (const id of STYLES) for (const c of [{}, { moments: [] }, { t: {}, staging: { shots: [] }, moments: [{}], scene: 0 }]) { let y = false; try { y = DIRECTORS[id].own!.propose(c as never).proposals.length === 0; } catch { /* it threw */ } ok(y, `${id}: rubbish made it fall over`); }
  for (const raw of [null, 3, {}, { lamp: "x" }, { lamp: "oil", x: 1, y: NaN, r: 1, k: 1 }]) ok(readLightPlan(raw) === null, "a damaged light plan was believed");
  console.log(bad ? `\n${bad} of ${n} checks wrong` : `\nall ${n} checks right`); process.exit(bad ? 1 : 0);
}
void main();
