/**
 * The picture shows what is said. For every sentence of the stories the judge is tried on: whoever does the deed, or the thing it is
 * about, is in the picture while it is said, not hidden, large enough, for the greater part of it (story/check/subjects.ts); and no
 * picture stands with nobody and nothing of the story in it. All seven styles. No AI, no browser.
 *   npm run check:seen [-- style,style [story]]
 */
import nodeFs from "node:fs";
import nodeOs from "node:os";
import nodePath from "node:path";
process.env.FRESHNESS_FILE ??= nodePath.join(nodeOs.tmpdir(), `check-seen-${process.pid}.json`);
import type { SceneTimeline } from "../src/remotion/schema";
import type { Staging } from "../src/remotion/stage/types";
import { filmStory, stageStory } from "../src/lib/story/check/loop";
import { measure } from "../src/lib/story/check/measure";
import { subjectsIn, unseen } from "../src/lib/story/check/subjects";
import { play } from "../src/lib/story/play";
import type { Order } from "../src/lib/story/stage";
import type { Rec } from "../src/lib/story/types";

const STYLES = ["clay", "retro3d", "lightShadow", "halftoneComic", "nakshiKantha", "rubberHose", "notebookDoodle"], [style, story] = process.argv.slice(2), here = nodePath.join(process.cwd(), "scripts/fixtures/judge"), say = console.log;
type Case = { rec: Rec; t: SceneTimeline; sets: Order["sets"]; layouts: Order["layouts"]; film?: { seed?: number } };
let failed = 0, passed = 0; const ok = (y: unknown, what: string) => { if (y) passed++; else { failed++; say(`FAIL ${what}`); } };
console.info = console.warn = () => undefined; let wrong: { told: ReturnType<typeof play>; rec: Rec; t: SceneTimeline } | null = null;
for (const id of STYLES.filter((s) => !style || style.split(",").includes(s))) {
  let all = 0, not = 0, empty = 0; const which: string[] = [];
  for (const f of nodeFs.readdirSync(here).filter((x) => x.endsWith(".json") && (!story || x.startsWith(story)))) {
    const c = JSON.parse(nodeFs.readFileSync(nodePath.join(here, f), "utf8")) as Case, told = play(c.rec), order: Order = { rec: c.rec, sets: c.sets, layouts: c.layouts }, t = filmStory(told, stageStory(told, { ...c.t, template: id } as SceneTimeline, order).timeline, order, { seed: c.film?.seed ?? 1 }).timeline, seen = measure(t, 4), left = unseen(told, c.rec, t, seen).filter((q) => !q.face);
    all += subjectsIn(told, c.rec, t, seen).length; not += left.filter((q) => !q.empty).length; empty += left.filter((q) => q.empty).length; which.push(...left.map((q) => `${f.slice(0, -5)} sentence ${q.s} ${q.empty ? "nobody in it" : q.ids[0]}`)); wrong ??= { told, rec: c.rec, t };
  }
  say(`${id.padEnd(16)} seen in ${all - not} of ${all} sentences, pictures with nobody ${empty}`); ok(all > 8 && not / Math.max(1, all) <= 0.1, `${id}: what is said is not seen: ${which.slice(0, 8).join("; ")}`); ok(!empty, `${id}: nobody and nothing of the story: ${which.filter((x) => /nobody/.test(x)).slice(0, 6).join("; ")}`);
}
// the same film with everybody taken out of its pictures: this check has to see it, or it says nothing about the others
if (wrong) { const { told, rec, t } = wrong, st = structuredClone(t.staging) as Staging; for (const sh of st.shots) for (const k of sh.cam) if (k.lens) k.lens = { ...k.lens, frame: [], stage: { who: {}, drop: Object.keys(sh.actors ?? {}) } }; const bad = { ...t, staging: st } as SceneTimeline, seen = measure(bad, 4); const n = unseen(told, rec, bad, seen).filter((q) => !q.face).length; ok(n >= 2, `a film without its people is seen by this check (${n} found)`); }
say(failed ? `${failed} wrong, ${passed} right` : `all ${passed} right`); process.exitCode = failed ? 1 : 0;
