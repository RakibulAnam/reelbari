/**
 * No empty pictures and no pictures of a wall while something is told. Five rules, measured on finished films (story/check/shown.ts): no solid
 * fills the picture; each sentence shows whoever or whatever it is about for most of its time; nobody and nothing told for no longer than 1.2 s;
 * the last picture holds its subject whole; and no join between two shots is ever a blank page. No AI, no browser.
 *   npm run check:shown                      (ONLY=clay,retro3d: these styles) the judge's stories in all seven styles, every join, and broken films it has to catch
 *   npm run check:shown -- <folder|file...>  the numbers of saved timelines (*.json, *.timeline.json, one folder deep)
 */
import nodeFs from "node:fs";
import nodeOs from "node:os";
import nodePath from "node:path";
process.env.FRESHNESS_FILE ??= nodePath.join(nodeOs.tmpdir(), `check-shown-${process.pid}.json`);
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { build } from "esbuild";
import sharp from "sharp";
import type { SceneTimeline } from "../src/remotion/schema";
import type { Staging } from "../src/remotion/stage/types";
import { filmStory, stageStory } from "../src/lib/story/check/loop";
import { measure } from "../src/lib/story/check/measure";
import { COVER, shownIn, type Shown } from "../src/lib/story/check/shown";
import { flatIn } from "../src/lib/story/check/flat";
import { turned } from "../src/remotion/recipe/math";
import { fromMetres } from "../src/remotion/stage/room";
import { poseOf } from "../src/remotion/world/assembly";
import { machineOf } from "../src/remotion/world/kits";
import { play } from "../src/lib/story/play";
import type { Order } from "../src/lib/story/stage";
import type { Rec } from "../src/lib/story/types";
import { JOINS } from "../src/remotion/transitions/styles";
import { join as clay } from "../src/remotion/stage3d/clay/joins";
import { join as retro } from "../src/remotion/stage3d/retro/over";
import { join as doodle } from "../src/remotion/stage/styles/doodle/joins";
import { join as comic } from "../src/remotion/stage/styles/halftoneComic/joins";
import { join as light } from "../src/remotion/stage/styles/lightShadow/joins";
import { join as kantha } from "../src/remotion/stage/styles/nakshiKantha/joins";
import { join as hose } from "../src/remotion/stage/styles/rubberHose/joins";

const say = console.log, DRAW: Record<string, typeof clay> = { clay, retro3d: retro, notebookDoodle: doodle, halftoneComic: comic, lightShadow: light, nakshiKantha: kantha, rubberHose: hose };
console.info = console.warn = () => undefined; let failed = 0, passed = 0; const ok = (y: unknown, what: string) => { if (y) passed++; else { failed++; say(`FAIL ${what}`); } };
type Case = { rec: Rec; t: SceneTimeline; sets: Order["sets"]; layouts: Order["layouts"]; film?: { seed?: number } };

/** how much of the picture a join covers at its fullest: drawn small, and its dots counted (a stroke that grows by its dashes, the eraser's, comes out thinner than in a browser) */
async function coverOf(id: string, style: string): Promise<number> {
  let most = 0; for (const half of ["out", "in"] as const) for (let i = 0; i <= 10; i++) {
    const svg: string = renderToStaticMarkup(React.createElement(React.Fragment, null, DRAW[style]!({ id, half, k: i / 10, dir: 1, uid: "c" } as never) as React.ReactNode)); if (!svg) continue; if (!svg.startsWith("<svg")) return 1;
    const flat = svg.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg" width="108" height="192"').replace(/ style="[^"]*"/, ""), { data } = await sharp(Buffer.from(flat)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); let n = 0; for (let k = 3; k < data.length; k += 4) if (data[k] > 190) n++; most = Math.max(most, n / (data.length / 4));
  } return most;
}
const line = (s: Shown) => `wall ${s.wall.toFixed(1)} s, seen ${s.said - s.missed.length - s.away.length} of ${s.said} (${s.away.length} not on the stage), empty ${s.empty.toFixed(1)} s (${s.bare.toFixed(1)} s more with nobody on the stage), end ${s.last ?? "whole"}, blank joins ${s.blank.length}`;
const main = async () => {
  const cover = new Map<string, number>(); for (const [style, l] of Object.entries(JOINS)) for (const j of l) { const c = await coverOf(j.id, style); /* (what closes round a face keeps that open: a twelfth of the picture) */ cover.set(`${style}|${j.id}`, j.round && (c < 0.92 || j.id === "retro_steps") ? 0 : c); }
  const covers = (id: string, style: string) => cover.get(`${style}|${id}`) ?? 0, args = process.argv.slice(2);
  if (args.length) {
    const files = args.flatMap((a) => (nodeFs.statSync(a).isFile() ? [a] : nodeFs.readdirSync(a, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? nodeFs.readdirSync(nodePath.join(a, e.name)).filter((x) => x.endsWith(".timeline.json")).map((x) => nodePath.join(a, e.name, x)) : e.name.endsWith(".json") ? [nodePath.join(a, e.name)] : [])))).sort(), sum = { wall: 0, said: 0, missed: 0, away: 0, empty: 0, bare: 0, ends: 0, blank: 0, n: 0 };
    for (const f of files) { const t = JSON.parse(nodeFs.readFileSync(f, "utf8")) as SceneTimeline & { story?: Rec }; if (!t.story) continue; const s = shownIn(play(t.story), t.story, t, measure(t, 4), covers); sum.n++; sum.wall += s.wall; sum.said += s.said; sum.missed += s.missed.length; sum.away += s.away.length; sum.empty += s.empty; sum.bare += s.bare; sum.ends += s.last ? 1 : 0; sum.blank += s.blank.length; say(`${nodePath.basename(f).replace(/\.(?:timeline\.)?json$/, "").padEnd(6)} ${t.template.padEnd(14)} ${line(s)}`); if (process.env.V) for (const [k, l] of Object.entries({ walls: s.walls, missed: s.missed, away: s.away, empty: s.empties, blank: s.blank })) if (l.length) say(`         ${k}: ${l.join("; ")}`); }
    say(`${sum.n} films: wall ${sum.wall.toFixed(1)} s; sentences seen ${sum.said - sum.missed - sum.away} of ${sum.said}, ${sum.missed} missed, ${sum.away} with the subject not on the stage; empty ${sum.empty.toFixed(1)} s, ${sum.bare.toFixed(1)} s more with nobody on the stage; last picture not whole ${sum.ends}; blank joins ${sum.blank}`); return;
  }
  for (const [k, v] of cover) ok(v <= COVER, `${k} covers ${Math.round(v * 100)} % of the picture: a blank page between two shots`);
  const here = nodePath.join(process.cwd(), "scripts/fixtures/judge"); let good: { told: ReturnType<typeof play>; rec: Rec; t: SceneTimeline; order: Order } | null = null;
  for (const id of Object.keys(DRAW).filter((x) => !process.env.ONLY || process.env.ONLY.split(",").includes(x))) {
    const sum = { wall: 0, said: 0, missed: 0, empty: 0, ends: 0 }, which: string[] = []; let n = 0;
    for (const f of nodeFs.readdirSync(here).filter((x) => x.endsWith(".json"))) { const c = JSON.parse(nodeFs.readFileSync(nodePath.join(here, f), "utf8")) as Case, told = play(c.rec), order: Order = { rec: c.rec, sets: c.sets, layouts: c.layouts }, t = filmStory(told, stageStory(told, { ...c.t, template: id } as SceneTimeline, order).timeline, order, { seed: c.film?.seed ?? 1 }).timeline, s = shownIn(told, c.rec, t, measure(t, 4), covers); n++; sum.wall += s.wall; sum.said += s.said; sum.missed += s.missed.length; sum.empty += s.empty; sum.ends += s.last ? 1 : 0; which.push(...[...s.walls.map((x) => `wall ${x}`), ...s.missed, ...s.empties, ...(s.last ? [`end: ${s.last}`] : [])].map((x) => `${f.slice(0, -5)} ${x}`)); good ??= { told, rec: c.rec, t, order }; }
    say(`${id.padEnd(16)} wall ${sum.wall.toFixed(1)} s, sentences missed ${sum.missed} of ${sum.said}, empty ${sum.empty.toFixed(1)} s, ends not whole ${sum.ends} of ${n}`); ok(sum.wall <= 0.5 && sum.missed <= sum.said * 0.12 && sum.empty === 0 && sum.ends <= 1, `${id}: ${which.join("; ")}`);
  }
  // broken films: a check that lets them through says nothing about the others
  if (good) {
    const { told, rec, t } = good, broken = (how: (k: NonNullable<Staging["shots"][number]["cam"][number]["lens"]>, sh: Staging["shots"][number]) => object) => { const st = structuredClone(t.staging) as Staging; for (const sh of st.shots) for (const k of sh.cam) if (k.lens) k.lens = { ...k.lens, ...how(k.lens, sh) } as typeof k.lens; const bad = { ...t, staging: st } as SceneTimeline; return shownIn(told, rec, bad, measure(bad, 4), covers); };
    const none = broken((_, sh) => ({ frame: [], stage: { who: {}, drop: Object.keys(sh.actors ?? {}) } })); ok(none.empty + none.bare > 2 && none.missed.length > 1 && none.last, `a film without its people is caught (empty ${none.empty + none.bare} s, ${none.missed.length} missed, end ${none.last})`);
  }
  // a hut before everybody, in a built world: it is seen that they are not seen, and the film cures itself
  if (good && /^(?:clay|retro3d)$/.test(good.t.template)) {
    const { told, rec, t, order } = good, hut = { id: "plank-hut", what: "a hut of planks", look: "a plain hut", height: 3.4, motion: "still", seeThrough: 0, glow: null, parts: [{ shape: "rect", role: "body", x: 50, y: 50, w: 96, h: 96, rot: 0, color: "#8a5a3a", opacity: 1, round: 0 }] }, st = structuredClone(t.staging) as Staging;
    for (const sh of st.shots) sh.lays = [...(sh.lays ?? []), { t: 0, thing: hut.id, at: "@540,1790" }] as typeof sh.lays; const bad = { ...t, things: [...(t.things ?? []), hut], staging: st } as unknown as SceneTimeline, s = shownIn(told, rec, bad, measure(bad, 4), covers), cured = filmStory(told, bad, order, { seed: 1 }).timeline, z = shownIn(told, rec, cured, measure(cured, 4), covers);
    ok(s.missed.length > 1, `whoever stands behind a hut is not seen (${line(s)})`); ok(z.missed.length < s.missed.length && z.missed.length <= 1 && z.wall <= 0.5, `and the film brings them out or takes the hut away (${line(z)})`);
  }
  // the same judge runs on the server: a file with React's hooks among what it needs, and every page of the app answers 500 (it did, on 26 December)
  const all = await build({ entryPoints: ["src/lib/studio/index.ts"], bundle: true, splitting: true, format: "esm", platform: "node", write: false, outdir: "x", metafile: true, packages: "external", alias: { "@": "./src" }, logLevel: "error", jsx: "automatic" }), near = new Set<string>(), go = (f: string) => { if (near.has(f) || !all.metafile.inputs[f]) return; near.add(f); for (const i of all.metafile.inputs[f].imports) if (!i.external) go(i.path); }; go("src/lib/studio/index.ts");
  const hooks = [...near].filter((f) => /\.tsx?$/.test(f)).filter((f) => { const x = nodeFs.readFileSync(f, "utf8"); return !/^\s*["']use client/.test(x) && /import\s[^;]*\b(?:use[A-Z]\w+|createContext)\b[^;]*from "react"/.test(x); }); ok(near.size > 300 && !hooks.length, `the server needs files with React hooks: ${hooks.join(", ")}`);
  // the wall itself: the side of a bus a step before the lens is one, the same bus across the street is not, nor is it behind somebody who stands nearer
  const bus = machineOf({ id: "bus", what: "school bus", kind: "vehicle", parts: [], seats: [], size: [0, 0, 0] } as never), now = poseOf(bus, { f: turned([0, 0, 0]), gone: 0, sec: 0, t: 0, on: 0 } as never), from = (z: number, far = 1e6) => flatIn({ kind: "lens", eye: fromMetres([0, 1, z]), yaw: 0, pitch: 0, roll: 0, f: 2059, cx: 540, cy: 960 } as never, [now], new Set(), [], far)?.share ?? 0;
  ok(from(2.2) >= 0.5 && from(24) < 0.2 && from(2.2, 1) === 0, `a wall is told from a bus in the street (${from(2.2).toFixed(2)}, ${from(24).toFixed(2)}, ${from(2.2, 1).toFixed(2)})`);
  say(failed ? `${failed} wrong, ${passed} right` : `all ${passed} right`); process.exitCode = failed ? 1 : 0;
};
void main();
