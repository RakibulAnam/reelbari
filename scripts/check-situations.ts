/**
 * Checks that the picture's world is the one the script tells: scripts of our own (scripts/fixtures/situations: twenty
 * Bangla, twenty English, and more that were written blind), each staged with no AI and with an AI that answers against every fact. In each scene: the place,
 * what surrounds the people, the ground, what carries each of them, what comes at them and from where. Medium, ground and
 * support must be right in 95 of 100 told facts; the rest (no invented village, comparisons change nothing, a force on its
 * own source, one truth) must always hold.
 *   npx tsx scripts/check-situations.ts [name]      SHOW=1 prints every world block; SITUATIONS=<folder> reads other scripts
 */
import nodeOs from "node:os";
import nodePath from "node:path";
import fs from "node:fs";
process.env.FRESHNESS_FILE ??= nodePath.join(nodeOs.tmpdir(), `check-situations-${process.pid}.json`);
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { readLedger } from "../src/lib/studio/ledger";
import { applyWorld, type WorldAnswer } from "../src/lib/studio/worldwords";
import { VILLAGE_WORDS } from "../src/remotion/place/words";
import type { WorldBlock } from "../src/remotion/world/types";
import type { Caller } from "../src/lib/studio/ask";

type Want = { place?: string; village?: true; medium?: string; surface?: string; by?: Record<string, string>; force?: Record<string, string>; noforce?: true; /** no water, no smoke, no special ground, everybody on their feet */ plain?: true };
type Story = { name: string; people: [string, string, boolean?][]; things?: [string, string][]; scenes: { say: string; see: string; want: Want }[] };
const file = (name: string) => JSON.parse(fs.readFileSync(process.env.SITUATIONS ? nodePath.join(process.env.SITUATIONS, `${name}.json`) : new URL(`./fixtures/situations/${name}.json`, import.meta.url), "utf8")) as Story[];
/** (`more-*`: scripts written blind to test the reader, kept so that what they taught it stays) */
const read = (lang: "en" | "bn") => [...file(lang), ...(process.env.SITUATIONS ? [] : file(`more-${lang}`))].map((s) => ({ ...s, lang }));

const timelineOf = (s: Story & { lang: string }): SceneTimeline => ({ ...SceneTimelineSchema.parse({
  title: s.name, template: "clay", language: s.lang, theme: {},
  characters: s.people.map(([id, name, female]) => ({ id, name, gender: female ? "female" : "male", age: "adult" })), things: (s.things ?? []).map(([id, what]) => ({ id, what, height: 0.25, motion: "still", parts: [] })),
  scenes: s.scenes.map((c, i) => ({ id: `s${i + 1}`, headline: "", subtext: "", voiceover: c.say, speaker: s.people[i % s.people.length][0], narrated: false, durationSec: 4, ...(c.see ? { shot: c.see } : {}) })),
}), gen: 2 as const });

/** an AI that has not read the story: well-formed, and wrong in every fact it can be wrong in */
const against = (s: Story): Caller => async (role) => {
  const who = s.people.map((p) => p[0]), n = s.scenes.length, each = <T,>(f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));
  if (role === "brief") return JSON.stringify({ places: [{ id: "p1", name: "village yard", kind: "village", indoor: false, time: "day", pieces: [{ id: "hut", what: "hut", use: "decor", usedBy: [1] }] }], roster: [], carried: [], recipes: [{ place: "p1", recipe: "village_yard" }],
    scenes: each((i) => ({ n: i + 1, place: "p1", present: who, emotion: "calm", beat: "hook", focus: who[0], event: "none", weather: "storm" })),
    world: each((i) => ({ scene: i + 1, shell: "cave", ground: "ice", horizon: "city", medium: i % 2 ? "water" : "vacuum", surface: i % 2 ? "rope" : "waves", support: [{ who: who[0], by: "head", move: "spin" }], force: i % 2 ? "burst" : "shake", from: who[0], size: 900 })) });
  if (role === "director") return JSON.stringify({ shots: each((i) => ({ n: i + 1, weather: "storm", water: { level: 0.5 }, vfx: [{ t: 0.2, kind: "fire", at: who[0] }], actors: who.map((w, k) => ({ who: w, at: 0, spot: k ? "right" : "left", act: "idle" })) })) });
  return "{}";
};

const say: string[] = []; let bad = 0, good = 0; const facts: Record<string, [number, number]> = {};
const ok = (yes: boolean, what: string) => { if (yes) good++; else { bad++; say.push(`FAIL ${what}`); } };
const fact = (kind: string, yes: boolean, what: string) => { const f = (facts[kind] ??= [0, 0]); f[1]++; if (yes) f[0]++; else say.push(`miss ${what}`); };
const mediumIn = (w?: WorldBlock) => (w?.medium ? (w.medium.base.kind !== "air" ? w.medium.base.kind : w.medium.parts?.[0]?.kind ?? "air") : "air");
type Any = Record<string, unknown> & { actors: Record<string, Record<string, unknown>[]>; set?: number; world?: WorldBlock };

(async () => {
  const quiet = [console.warn, console.info, console.error]; console.warn = console.info = console.error = () => undefined;
  const { runStudio, } = await import("../src/lib/studio"); const { worldAnswer } = await import("../src/lib/studio/supervisor");
  const only = process.argv[2], all = [...read("en"), ...read("bn")].filter((s) => !only || s.name === only);
  if (!only && !process.env.SITUATIONS) ok(all.length >= 40, "forty scripts at least");
  for (const s of all) {
    const t = timelineOf(s), led = readLedger(t); ok(JSON.stringify(led) === JSON.stringify(readLedger(t)), `${s.name}: read the same twice`);
    for (const [ai, call] of [["no AI", null], ["an AI against it", against(s)]] as const) {
      const r = await runStudio(t, call, { budgetMs: 20000 }), done = { ...r.timeline, gen: 2 as const }, before = JSON.stringify(done.staging);
      const raw = call ? (JSON.parse(await call("brief", {} as never)) as { world: Parameters<typeof worldAnswer>[0] }).world : undefined, answer: WorldAnswer | undefined = raw && worldAnswer(raw, t);
      const a = applyWorld(done.staging!, readLedger(done), done, answer), st = a.staging as unknown as { sets: { recipe?: { id?: string }; place?: string; pieces: { id: string }[] }[]; shots: Any[] };
      ok(r.ok && !(r.notes ?? []).some((n) => /studio failed/.test(String(n))) && st.shots.length === s.scenes.length, `${s.name} (${ai}): staged`); ok(JSON.stringify(done.staging) === before, `${s.name} (${ai}): the staging given is not changed`);
      ok(a.gaps.every((g) => (s.lang === "bn" ? /^দৃশ্য \d+: / : /^Scene \d+: /).test(g)), `${s.name} (${ai}): gaps in the reel's language`); if (a.gaps.length) say.push(`gap  ${s.name} (${ai}): ${a.gaps.join(" | ")}`);
      s.scenes.forEach(({ want: w }, i) => {
        const h = st.shots[i], tag = `${s.name} (${ai}) scene ${i + 1}`; if (!h) return; const W = h.world, set = st.sets[h.set ?? 0], recipe = set?.recipe?.id ?? "none", mine = (W?.supports ?? []), last = (p: string) => mine.filter((x) => x.who === p).at(-1)?.by ?? "feet";
        if (process.env.SHOW) say.push(`     ${tag}: ${recipe} ${JSON.stringify(W ?? {})}`);
        const said = VILLAGE_WORDS.test(s.scenes.map((c) => `${c.see} ${c.say}`).join(" ").normalize("NFC"));
        ok(w.village ? /village/.test(recipe) : said || !/village/.test(recipe), `${tag}: ${w.village ? "the village it tells" : "no village"} (${recipe})`);
        if (w.place) ok(new RegExp(w.place).test(recipe), `${tag}: place ${w.place} (${recipe})`);
        if (w.medium) fact("medium", mediumIn(W) === w.medium, `${tag}: medium ${w.medium} (${mediumIn(W)})`);
        if (w.surface) { const f = W?.surfaces?.[0]; fact("surface", !!f && w.surface.split("|").some((x) => { const [k, mat] = x.split(":"); return f.kind === k && (!mat || f.mat === mat); }), `${tag}: ground ${w.surface} (${f ? `${f.kind}:${f.mat}` : "none"})`); }
        for (const [p, by] of Object.entries(w.by ?? {})) if (h.actors[p]) fact("support", new RegExp(`^(?:${by.replace(/\+/g, "\\+")})$`).test(last(p)), `${tag}: ${p} by ${by} (${last(p)})`); else say.push(`     ${tag}: ${p} is not in the picture`);
        for (const [k, from] of Object.entries(w.force ?? {})) { const f = W?.forces?.find((x) => x.kind === k), src = f && typeof f.from !== "string" ? W?.place?.marks.find((m) => m.at[0] === (f.from as number[])[0])?.what ?? "a spot" : f?.from ?? "none"; ok(new RegExp(from).test(String(src)), `${tag}: ${k} from ${from} (${src})`); }
        if (w.noforce) ok(!W?.forces?.length, `${tag}: nothing comes at them (${W?.forces?.map((f) => f.kind)})`);
        if (w.plain) ok(mediumIn(W) === "air" && !W?.surfaces?.length && mine.every((x) => /feet|seat/.test(x.by)), `${tag}: comparisons and plain talk change nothing (${mediumIn(W)}, ${W?.surfaces?.map((x) => x.kind)}, ${mine.map((x) => x.by)})`);
        // every source is there, and is never a person
        for (const f of W?.forces ?? []) ok(typeof f.from !== "string" || /^(?:sky|left|right|below)$/.test(f.from) || !s.people.some(([id]) => id === f.from) && (set.pieces.some((p) => p.id === f.from) || !!h.actors[f.from] || !!s.things?.some(([id]) => id === f.from)), `${tag}: ${f.kind} has its own source (${f.from})`);
        // one truth
        const v = ((h.vfx ?? []) as { kind: string }[]).map((x) => x.kind), kinds = new Set((W?.forces ?? []).map((f) => f.kind)), old = (h.surfaces ?? []) as { id: string }[];
        ok(h.water === undefined && h.gravity === undefined, `${tag}: no old water or gravity`);
        ok(!(W?.formations?.length && ((h.crowds ?? []) as { id: string }[]).some((c) => W.formations!.some((f) => f.id === c.id))), `${tag}: a crowd in one form`);
        ok(!(kinds.has("heat") && v.includes("fire")) && !(kinds.has("burst") && v.includes("burst")), `${tag}: a fire in one form`);
        ok(!(h.setMotion && !h.routine && (kinds.has("shake") || W?.surfaces?.some((x) => x.kind === "deck"))), `${tag}: a shake in one form`);
        ok(!old.some((x) => W?.surfaces?.some((y) => y.id === x.id)), `${tag}: ids of its own`);
        ok(!/^(?:vacuum|thin)$/.test(mediumIn(W)) || !h.weather, `${tag}: no weather without air`);
        ok(!W?.medium || !Object.values(h.actors).flat().some((k) => "depth" in k || "swim" in k || "float" in k), `${tag}: no old swimming`);
      });
    }
  }
  [console.warn, console.info, console.error] = quiet; fs.rmSync(process.env.FRESHNESS_FILE!, { force: true });
  for (const [k, [n, of]] of Object.entries(facts)) { if (!only) ok(n / of >= 0.95, `${k}: ${n} of ${of} as told`); say.push(`${k}: ${n} of ${of} (${((n / of) * 100).toFixed(1)} %)`); }
  console.log(say.join("\n")); console.log(`${bad ? "FAIL" : "ok"} situations: ${good} good, ${bad} bad, ${all.length} scripts`); process.exit(bad ? 1 : 0);
})();
