/**
 * WHAT A WORD MEANS HERE: a description and its company go in, the place that is built and the thing that is drawn come out.
 * The whole way is taken (repair, brief, recipe, drawing), nothing is asked of a model.
 *   npm run check:senses                 both halves: fixtures/senses/open.json (worked on) and held.json (written before the rules, only counted)
 *   … -- --show                          every case of the open half; the held half stays shut: only its count and how many of each sort
 */
import fs from "node:fs";
import * as mod from "node:module";
import { SceneTimelineSchema, type SceneTimeline, type Thing } from "../src/remotion/schema";
import { DEFAULT_CHAR } from "../src/remotion/stage/play";
import type { Rec } from "../src/lib/story/types";
const req = mod.createRequire(import.meta.url), mark = req.resolve("server-only"); req.cache[mark] = { id: mark, filename: mark, loaded: true, exports: {} } as unknown as NodeJS.Module;
type Case = { id: string; lang: string; what: string; text: string; want?: string; thing?: string; drawn?: string; no: string; has: string[]; things: string[]; cast: string; inside: boolean };
const slug = (s: string) => s.toLowerCase().normalize("NFC").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const load = (f: string) => JSON.parse(fs.readFileSync(new URL(`./fixtures/senses/${f}.json`, import.meta.url), "utf8")) as Case[];
/** the least a goal may be: how many of each half must be right */
const LEAST = { open: 36, held: 28 };

(async () => {
  const { runStudio } = await import("../src/lib/studio"), { memoryStore } = await import("../src/lib/freshness/memory"), { repair } = await import("../src/lib/story/repair"), { matchProp } = await import("../src/remotion/prop"), { kindNamed } = await import("../src/remotion/prop/kinds");
  const show = process.argv.includes("--show"), say = console.log; console.warn = console.info = () => {};
  const drawnAs = (x: Pick<Thing, "id" | "what" | "prop" | "creature" | "recipe">) => `${x.id}: ${x.what} | ${x.prop ? matchProp(x.prop.words).id : x.creature || x.recipe ? "creature" : kindNamed(x.what || x.id)?.kind ?? ""}`;
  async function run(c: Case): Promise<{ place: string; things: string }> {
    const hero = slug(c.cast.split(" ").pop() || "man"), id = slug(c.what.split(/,|\b(?:of|with|in|on|at|and|behind|beside|under|among|inside|near|high|orbiting)\b/)[0]) || "place";
    const rec = { v: 1, sentences: [{ n: 1, text: c.text, scene: 0, from: 0, to: c.text.trim().split(/\s+/).length - 1 }], places: [{ id, what: c.what, in: c.inside, time: "day", has: c.has }], cast: [{ id: hero, what: c.cast || "man" }], things: Object.fromEntries(c.things.map((t) => [t, "in place"])), start: { [hero]: { pose: "stand" } }, beats: [{ s: 1, place: id, about: c.thing ?? hero, deeds: [{ who: hero, do: c.thing ? "take" : "stand", word: c.text.split(" ")[0], ...(c.thing ? { with: c.thing } : {}), end: { pose: "stand" } }] }] } as unknown as Rec;
    const base = SceneTimelineSchema.parse({ title: c.id, language: c.lang, template: "clay", characters: [DEFAULT_CHAR(hero)], things: [], scenes: [{ id: "a", voiceover: c.text, durationSec: 4 }] }) as SceneTimeline;
    const r0 = repair(rec, [], {} as never) as unknown as { rec?: Rec }, r = await runStudio({ ...base, story: r0.rec ?? rec } as never, (async () => { throw new Error("no model here"); }) as never, { page: "senses", reuse: true, freshness: memoryStore() } as never);
    const t = r.timeline as SceneTimeline, sets = t.staging?.sets ?? [];
    return { place: sets.map((s: { recipe?: unknown; pieces?: { id: string }[] }) => `${(s as { recipe?: { id?: string } }).recipe?.id} ${(s.pieces ?? []).map((p: { id: string }) => p.id).join(" ")}`).join(" / "), things: (t.things ?? []).filter((x) => x.id !== hero).map(drawnAs).join("; ") };
  }
  let bad = 0; for (const half of ["open", "held"] as const) {
    const l = load(half), n = { place: [0, 0], thing: [0, 0], bn: [0, 0] }; for (const c of l) {
      let got = { place: "", things: "" }, err = ""; try { got = await run(c); } catch (e) { err = String(e).slice(0, 160); }
      const s = c.thing ? got.things : got.place, ok = !err && new RegExp(c.thing ? c.drawn! : c.want!, "i").test(s) && !(c.no && new RegExp(c.no, "i").test(c.thing ? s : got.place.split("~")[0])), k = c.thing ? "thing" : "place"; n[k][1]++; if (ok) n[k][0]++; if (c.lang === "bn") { n.bn[1]++; if (ok) n.bn[0]++; }
      if (half === "open" && (show || !ok)) say(`${ok ? "ok  " : "BAD "} ${c.id.padEnd(16)} ${c.what} | want ${c.thing ? c.drawn : c.want}${c.no ? ` not ${c.no}` : ""} | got ${s}${err}`);
    }
    const right = n.place[0] + n.thing[0]; say(`${half}: ${right} of ${l.length} right (places ${n.place.join("/")}, things ${n.thing.join("/")}, Bangla ${n.bn.join("/")})`); if (right < LEAST[half]) bad++;
  }
  process.exit(bad ? 1 : 0);
})();
