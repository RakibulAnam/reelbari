/**
 * WHAT A WORD MEANS HERE: a description and its company go in, the place that is built and the thing that is drawn come out.
 * The whole way is taken (repair, brief, recipe, drawing), nothing is asked of a model.
 *   npm run check:senses                 fixtures/senses/open.json, open2.json (worked on) and held.json, held2.json (written before the rules, only counted)
 *   … -- --show                          every case of the open half; the held half stays shut: only its count and how many of each sort
 */
import fs from "node:fs";
import * as mod from "node:module";
import { SceneTimelineSchema, type SceneTimeline, type Thing } from "../src/remotion/schema";
import { DEFAULT_CHAR } from "../src/remotion/stage/play";
import type { Rec } from "../src/lib/story/types";
const req = mod.createRequire(import.meta.url), mark = req.resolve("server-only"); req.cache[mark] = { id: mark, filename: mark, loaded: true, exports: {} } as unknown as NodeJS.Module;
type Case = { id: string; lang: string; what: string; text: string; want?: string; thing?: string; drawn?: string; no: string; has: string[]; things: string[]; cast: string; inside: boolean;
  /** who the hero is drawn as: "creature: …" or "person: …" */ who?: string; /** every one of these is in a picture */ seen?: string[]; /** the record says a crowd; `folk`: how many strangers' groups may be there */ crowd?: boolean; folk?: 0 | 1; /** the light goes out in some shot */ out?: boolean };
const slug = (s: string) => s.toLowerCase().normalize("NFC").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const load = (f: string) => JSON.parse(fs.readFileSync(new URL(`./fixtures/senses/${f}.json`, import.meta.url), "utf8")) as Case[];
/** the least a goal may be: how many of each half must be right */
const LEAST = { open: 36, held: 28, open2: 35, held2: 31 } as const;

(async () => {
  const { runStudio } = await import("../src/lib/studio"), { memoryStore } = await import("../src/lib/freshness/memory"), { repair } = await import("../src/lib/story/repair"), { matchProp } = await import("../src/remotion/prop"), { kindNamed } = await import("../src/remotion/prop/kinds");
  const { attrsOf, nounIn } = await import("../src/remotion/world/kits/words"), formOf = (w: string) => { const a = attrsOf(w); return a.form === "coach" ? (a.gear.includes("box") ? "box van" : "windows like a bus") : a.form; };
  const show = process.argv.includes("--show"), say = console.log; console.warn = console.info = () => {};
  const drawnAs = (x: Pick<Thing, "id" | "what" | "prop" | "creature" | "recipe">) => `${x.id}: ${x.what} | ${x.prop ? matchProp(x.prop.words).id : x.creature || x.recipe ? "creature" : kindNamed(x.what || x.id)?.kind ?? ""} ${nounIn(` ${x.what || x.id} `) ? formOf(x.what || x.id) : ""}`;
  async function run(c: Case): Promise<{ place: string; things: string; who: string; folk: number; out: boolean }> {
    const hero = slug(c.cast.split(" ").pop() || "man"), id = slug(c.what.split(/,|\b(?:of|with|in|on|at|and|behind|beside|under|among|inside|near|high|orbiting)\b/)[0]) || "place";
    const rec = { v: 1, sentences: [{ n: 1, text: c.text, scene: 0, from: 0, to: c.text.trim().split(/\s+/).length - 1 }], places: [{ id, what: c.what, in: c.inside, time: "day", has: c.has }], cast: [{ id: hero, what: c.cast || "man" }], things: Object.fromEntries(c.things.map((t) => [t, "in place"])), start: { [hero]: { pose: "stand" } }, beats: [{ s: 1, place: id, ...(c.crowd ? { world: [{ what: "crowd" }] } : {}), about: c.thing ?? hero, deeds: [{ who: hero, do: c.thing ? (nounIn(` ${c.thing.replace(/-/g, " ")} `) ? "drive" : "take") : "stand", word: c.text.split(" ")[0], ...(c.thing ? { with: c.thing } : {}), end: { pose: "stand" } }] }] } as unknown as Rec;
    const base = SceneTimelineSchema.parse({ title: c.id, language: c.lang, template: "clay", characters: [DEFAULT_CHAR(hero)], things: [], scenes: [{ id: "a", voiceover: c.text, durationSec: 4 }] }) as SceneTimeline;
    const r0 = repair(rec, [], {} as never) as unknown as { rec?: Rec }, r = await runStudio({ ...base, story: r0.rec ?? rec } as never, (async () => { throw new Error("no model here"); }) as never, { page: "senses", reuse: true, freshness: memoryStore() } as never);
    const t = r.timeline as SceneTimeline, sets = t.staging?.sets ?? [];
    return { place: sets.map((s: { recipe?: unknown; pieces?: { id: string }[] }) => `${(s as { recipe?: { id?: string } }).recipe?.id} ${(s.pieces ?? []).map((p: { id: string }) => p.id).join(" ")}`).join(" / "), things: (t.things ?? []).filter((x) => x.id !== hero).map(drawnAs).concat([...new Set<string>((t.staging?.shots ?? []).flatMap((q: unknown): string[] => ((q as { world?: { assemblies?: { id: string; what: string }[] } }).world?.assemblies ?? []).map((a) => `${a.id}: ${a.what} | ${formOf(`${a.id.replace(/-/g, " ")} ${a.what}`)}`)))]).join("; "),
      who: (t.things ?? []).filter((x) => x.id === hero).map((x) => `${x.recipe || x.creature ? "creature" : "thing"}: ${x.what} ${(x.recipe as { signature?: { what?: string } } | undefined)?.signature?.what ?? ""}`)[0] ?? ((t.characters ?? []).some((x) => x.id === hero) ? `person: ${c.cast}` : ""),
      folk: Math.max(0, ...(t.staging?.shots ?? []).map((s: unknown) => (s as { world?: { formations?: { of: string }[] } }).world?.formations?.length ?? 0)), out: (t.staging?.shots ?? []).some((s: unknown) => (s as { lights?: { on: boolean }[] }).lights?.some((l) => !l.on)) };
  }
  const sorts = (c: Case) => (c.who ? "body" : c.folk !== undefined ? "crowd" : c.out ? "light" : c.thing ? "thing" : "place");
  let bad = 0; for (const half of ["open", "held", "open2", "held2"] as const) {
    const l = load(half), n: Record<string, [number, number]> = {}, up = (k: string, ok: boolean) => { const v = (n[k] ??= [0, 0]); v[1]++; if (ok) v[0]++; }; let right = 0; for (const c of l) {
      let got: Awaited<ReturnType<typeof run>> = { place: "", things: "", who: "", folk: -1, out: false }, err = ""; try { got = await run(c); } catch (e) { err = String(e).slice(0, 160); }
      const has = (w: string, s: string) => new RegExp(w, "i").test(s), k = sorts(c), want = c.who ?? (c.folk !== undefined ? `folk ${c.folk}` : c.out ? "light out" : c.thing ? c.drawn : c.seen?.join(" + ") ?? c.want), s = k === "body" ? got.who : k === "crowd" ? `folk ${got.folk}` : k === "light" ? (got.out ? "light out" : "light stays") : k === "thing" ? got.things : got.place;
      const ok = !err && (c.seen ? c.seen.every((w) => has(w, s)) : has(want!, s)) && !(c.no && has(c.no, c.thing ? s : got.place.split("~")[0])); up(k, ok); up(c.lang, ok); if (ok) right++;
      if (half.startsWith("open") && (show || !ok)) say(`${ok ? "ok  " : "BAD "} ${c.id.padEnd(16)} ${c.what} | want ${want}${c.no ? ` not ${c.no}` : ""} | got ${s}${err}`);
    }
    say(`${half}: ${right} of ${l.length} right (${Object.entries(n).map(([k, v]) => `${k} ${v.join("/")}`).join(", ")})`); if (right < LEAST[half]) bad++;
  }
  process.exit(bad ? 1 : 0);
})();
