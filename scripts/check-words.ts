/**
 * What a viewer sees at once and nobody forgives: words over a face, a hand or the thing it is about; a body cut at the neck, the knee
 * or through the face right after a cut; a feeling that is the news with nobody there to read it on; a crowd as large as the leads, with heads growing out of theirs. Five stories staged beforehand
 * (fixtures/direction) are filmed in all seven styles and looked at frame by frame through the camera that draws them (words-kit.ts).
 * No AI, no browser.
 *   npm run check:words [-- style,style [story]]
 */
import nodeFs from "node:fs";
import nodeOs from "node:os";
import nodePath from "node:path";
process.env.FRESHNESS_FILE ??= nodePath.join(nodeOs.tmpdir(), `check-words-${process.pid}.json`);
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import type { SceneMust } from "../src/lib/story/types";
import type { Staging } from "../src/remotion/stage/types";
import { measure } from "../src/lib/story/check";
import { newsOf } from "../src/lib/studio/shots/feels";
import { engineOf, feltIn, lookAt, type Engine, type Look } from "./words-kit";

const STYLES = ["clay", "retro3d", "lightShadow", "halftoneComic", "nakshiKantha", "rubberHose", "notebookDoodle"], STORIES = ["en", "bn", "comedy", "final", "flood"];
let failed = 0, passed = 0; const ok = (y: unknown, what: string) => { if (y) passed++; else { failed++; console.log(`FAIL ${what}`); } };
const share = (n: number, of: number) => n / Math.max(1, of), pct = (v: number) => `${(100 * v).toFixed(1)}%`;

export type Sum = { words: number; head: string[]; hand: string[]; thing: string[]; unsafe: string[]; hops: number; phrases: number; cuts: number; bad: string[]; crowds: number; big: number; grows: string[] };
export const sumOf = (l: readonly { name: string; look: Look }[]): Sum => { const o: Sum = { words: 0, head: [], hand: [], thing: [], unsafe: [], hops: 0, phrases: 0, cuts: 0, bad: [], crowds: 0, big: 0, grows: [] };
  for (const { name, look } of l) { o.words += look.words.length; o.hops += look.hops; o.phrases += look.phrases; o.cuts += look.cuts.length; o.crowds += look.crowds.length;
    for (const w of look.words) { const at = `${name} ${w.sec}s ${w.kind}`; if (w.head.length) o.head.push(`${at} on ${w.head}`); if (w.hand.length) o.hand.push(`${at} on the hand of ${w.hand}`); if (w.thing.length) o.thing.push(`${at} on ${w.thing}`); if (w.unsafe) o.unsafe.push(at); }
    for (const c of look.cuts) if (c.bad.length) o.bad.push(`${name} ${c.sec}s ${c.bad.join(", ")}`); for (const c of look.crowds) { if (c.big > 0.85) o.big++; if (c.grows.length) o.grows.push(`${name} ${c.sec}s ${c.grows}`); } }
  return o; };
/** what is wrong with it, in words; nothing when all is well */
export function faults(s: Sum): string[] {
  const few = (l: readonly string[]) => l.slice(0, 5).join("; "), out: string[] = [];
  if (share(s.head.length, s.words) > 0.005) out.push(`words lie on ${s.head.length} heads: ${few(s.head)}`);
  if (s.hand.length) out.push(`words lie on ${s.hand.length} hands that do something: ${few(s.hand)}`);
  if (share(s.thing.length, s.words) > 0.02) out.push(`words lie on what it is about in ${pct(share(s.thing.length, s.words))}: ${few(s.thing)}`);
  if (s.unsafe.length) out.push(`words lie under the buttons of the apps: ${few(s.unsafe)}`);
  if (share(s.hops, s.phrases) > 0.03) out.push(`the caption changes its place within a picture ${s.hops} times in ${s.phrases}`);
  if (share(s.bad.length, s.cuts) > 0.03 && s.bad.length > 1) out.push(`${pct(share(s.bad.length, s.cuts))} of the first pictures cut somebody badly: ${few(s.bad)}`);
  if (share(s.grows.length, s.crowds) > 0.1) out.push(`heads of the crowd grow out of a lead's in ${pct(share(s.grows.length, s.crowds))}: ${few(s.grows)}`);
  if (share(s.big, s.crowds) > 0.15) out.push(`the crowd is as large as the leads in ${pct(share(s.big, s.crowds))}`);
  return out;
}

async function main(): Promise<void> {
  const [style, story] = process.argv.slice(2), ids = STYLES.filter((s) => !style || style.split(",").includes(s)), names = STORIES.filter((s) => !story || s === story), { film } = await import("../src/lib/studio/finish");
  const e: Engine = await engineOf((f) => import(`../src/${f}`)); let filmed: SceneTimeline | null = null;
  console.log("style            words  heads  hands  things  hops  first pictures  cut badly  crowd as large  heads growing");
  for (const id of ids) { const l: { name: string; look: Look }[] = [];
    for (const name of names) { const fx = JSON.parse(nodeFs.readFileSync(nodePath.join(process.cwd(), "scripts/fixtures/direction", `${name}.json`), "utf8")) as { timeline: object; musts: SceneMust[] }, raw = SceneTimelineSchema.parse({ ...fx.timeline, template: id }), quiet = console.warn;
      console.warn = () => undefined; let r; try { r = film(raw, { seed: 7, musts: raw.scenes.map((_, i) => fx.musts.filter((m) => m.scene === i)) }); } finally { console.warn = quiet; } ok(r.planned, `${id}/${name}: not planned`);
      const t = SceneTimelineSchema.parse(JSON.parse(JSON.stringify(r.timeline))); filmed ??= t; l.push({ name, look: lookAt(e, t) }); }
    // eight sentences whose news is a feeling: whoever feels it is there at that word, turned to us, whole in the face, a quarter of the picture high
    if (!story || story === "feelings") { const fx = JSON.parse(nodeFs.readFileSync(nodePath.join(process.cwd(), "scripts/fixtures/direction/feelings.json"), "utf8")) as Record<string, { timeline: object; musts: SceneMust[] }>, felt = Object.entries(fx).flatMap(([name, x]) => { const raw = SceneTimelineSchema.parse({ ...x.timeline, template: id }), quiet = console.warn; console.warn = () => undefined; let r; try { r = film(raw, { seed: 7, musts: raw.scenes.map((_, i) => x.musts.filter((m) => m.scene === i)) }); } finally { console.warn = quiet; }
        const t = SceneTimelineSchema.parse(JSON.parse(JSON.stringify(r.timeline))), m = e.computeTimelineMeta(t, null); return feltIn(e, t, newsOf(t, t.staging as Staging, (m.sceneFrames as number[]).map((q) => q / m.fps))).map((q) => ({ ...q, name })); }), bad = felt.filter((q) => !q.ok);
      console.log(`${id.padEnd(16)} feelings read: ${felt.length - bad.length} of ${felt.length}`); ok(felt.length > 7 && share(bad.length, felt.length) <= 0.15, `${id}: feelings nobody can read: ${bad.map((q) => `${q.name} ${q.sec}s ${q.who} ${q.feel}`).join("; ")}`); }
    // four sentences that each name something (a lorry that drives up, a goat, a clock): it is seen whole once
    if (!story || story === "named") { const fx = JSON.parse(nodeFs.readFileSync(nodePath.join(process.cwd(), "scripts/fixtures/direction/named.json"), "utf8")) as { timeline: object; musts: SceneMust[]; names: string[] }, raw = SceneTimelineSchema.parse({ ...fx.timeline, template: id }), quiet = console.warn; console.warn = () => undefined; let r; try { r = film(raw, { seed: 7, musts: raw.scenes.map((_, i) => fx.musts.filter((m) => m.scene === i)) }); } finally { console.warn = quiet; }
      const looks = measure(r.timeline as SceneTimeline).looks, cut = fx.names.filter((w) => { const l = looks.map((q) => { const b = q.pics?.find((x) => x.id === w)?.box ?? q.bodies.find((x) => x.who === w)?.box; return !!b && b[0] > -0.04 && b[1] > -0.04 && b[2] < 1.04 && b[3] < 1.04 && Math.max((b[2] - b[0]) * 0.5625, b[3] - b[1]) > 0.05; }); return !l.some((_, i) => l[i] && l[i + 1] && l[i + 2]); });
      ok(cut.length <= 1 && !(cut.includes("truck") && /^(?:clay|retro3d|lightShadow)$/.test(id)), `${id}: never seen whole: ${cut.join(", ")}`); }
    if (!l.length) continue;
    const s = sumOf(l), n = (v: number, of: number, w: number) => pct(share(v, of)).padStart(w); console.log(`${id.padEnd(16)} ${String(s.words).padStart(5)} ${n(s.head.length, s.words, 6)} ${n(s.hand.length, s.words, 6)} ${n(s.thing.length, s.words, 7)} ${n(s.hops, s.phrases, 5)} ${String(s.cuts).padStart(15)} ${n(s.bad.length, s.cuts, 10)} ${n(s.big, s.crowds, 15)} ${n(s.grows.length, s.crowds, 14)}`);
    ok(s.words > 5 * names.length && s.cuts > 5 * names.length, `${id}: there is something to look at`); const f = faults(s); ok(!f.length, `${id}: ${f.join("\n     ")}`); }
  if (filmed) wrongOnes(e, filmed);
  console.log(failed ? `${failed} wrong, ${passed} right` : `all ${passed} right`); process.exitCode = failed ? 1 : 0;
}
/** the same film with the words, then the camera, put wrong on purpose: this check has to see it, or it says nothing about the others */
function wrongOnes(e: Engine, t: SceneTimeline): void {
  const onFace: Engine = { ...e, wordBoxes: (...a: unknown[]) => { const b = e.wordBoxes(...a), f = (b.page?.faces ?? b.sf0.faces).find((q: { x: number; y: number; r: number }) => q.r > 12 && q.x > 100 && q.x < 980 && q.y > 100 && q.y < 1800); return b.cap && f ? { ...b, cap: { ...b.cap, x0: 100, x1: 980, y0: f.y - 60, y1: f.y + 60 } } : b; } };
  ok(faults(sumOf([{ name: "wrong", look: lookAt(onFace, t) }])).some((x) => /heads/.test(x)), "a caption over a face is seen by this check");
  // (the camera itself would put a wrong wish right: the picture it draws is moved under it)
  const aside: Engine = { ...e, wordBoxes: (...a: unknown[]) => { const b = e.wordBoxes(...a), x = (b.page?.faces ?? b.sf0.faces).find((q: { r: number }) => q.r > 12)?.x ?? 0, by = <T extends { faces: { x: number }[] }>(f: T): T => ({ ...f, faces: f.faces.map((q) => ({ ...q, x: q.x - x })) }); return { ...b, sf0: by(b.sf0), ...(b.page ? { page: by(b.page) } : {}) }; } };
  ok(faults(sumOf([{ name: "wrong", look: lookAt(aside, t) }])).some((x) => /cut somebody/.test(x)), "bodies cut by the edge are seen by this check");
}
void main();
