/**
 * Checks the freshness engine (src/lib/freshness, MASTER §4): look signatures, the page memory, the re-roll order,
 * the exemptions (canon cast, linked shots, new versions, an hour the script set), the stores and their time
 * limits, junk that must never throw, and a simulation of a page's next 300 reels against the §4 target
 * (< 5% of reels share palette + light + place with one of the last 10).
 * No network, no AI, no writes outside the scratch folder: `npm run check:freshness`.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { SceneTimeline } from "../src/remotion/schema";
import { SceneTimelineSchema } from "../src/remotion/schema";
import { SAMPLE_TIMELINES } from "../src/remotion/samples";
import { cleanStaging } from "../src/remotion/stage/contract";
import { ensureStaging, plainStaging } from "../src/remotion/stage/direct";
import { playScene } from "../src/remotion/stage/play";
import type { Staging } from "../src/remotion/stage/types";
import { computeTimelineMeta } from "../src/remotion/utils";
import type { Brief } from "../src/lib/studio/brief";
import { applyPicks, fileStore, freshen, LIGHT_PRESETS, lookDistance, memoryStore, planVariation, reelLook, REROLL_ORDER, WINDOW, type LookStore, type ReelLook } from "../src/lib/freshness";
import { readLook } from "../src/lib/freshness/signature";
import { rng } from "../src/remotion/stage/seed";

// the engine logs each re-roll; the checks print their own lines
console.info = () => {};
let failed = 0, passed = 0;
const ok = (cond: unknown, what: string) => { console.log(`${cond ? "ok  " : "FAIL"} ${what}`); if (cond) passed++; else failed++; };
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

const base = Object.values(SAMPLE_TIMELINES)[0] as SceneTimeline;
/** a copy of a sample as a different reel (its own title, so its own key), with its plain staging */
function reel(title: string, from: SceneTimeline = base): { tl: SceneTimeline; st: Staging } {
  const tl = SceneTimelineSchema.parse({ ...clone(from), title, staging: undefined });
  return { tl, st: plainStaging(tl) };
}
const brief = (palette: string, kind = "living", extra: Partial<Brief> = {}) => ({ look: { palette }, places: [{ kind, indoor: true }], genre: [], tone: "", format: "story", ...extra }) as unknown as Brief;
/** the timeline still parses and every frame of its first scene plays */
function plays(tl: SceneTimeline, st: Staging): boolean {
  try {
    const t = ensureStaging(SceneTimelineSchema.parse({ ...tl, staging: st }));
    const meta = computeTimelineMeta(t, null);
    const n = meta.sceneFrames[0];
    for (let f = 0; f < n; f += 7) playScene(t, t.scenes[0], 0, f, n, 0);
    return true;
  } catch (e) { console.log(`   ${e instanceof Error ? e.message : e}`); return false; }
}

const fixtureForFilm = (): { tl: SceneTimeline; st: Staging } => { const tl = SceneTimelineSchema.parse(structuredClone(SAMPLE_TIMELINES.clay)); return { tl, st: plainStaging(tl) }; };

async function main() {
  // ── signatures ──
  const a = reel("Reel A");
  const lookA = reelLook(a.tl, a.st, brief("tv-classic"));
  ok(lookA.key && lookA.hook === "third|wide|drift" && lookA.lights[0] && lookA.camera.length === a.st.shots.length, `a reel's signature: key, hook (${lookA.hook}), light (${lookA.lights[0]}), one camera entry per shot`);
  ok(JSON.stringify(reelLook(a.tl, a.st, brief("tv-classic"), new Date(0))) === JSON.stringify(reelLook(a.tl, a.st, brief("tv-classic"), new Date(0))), "signatures are deterministic");
  ok(JSON.stringify(readLook(JSON.parse(JSON.stringify(lookA)))) === JSON.stringify(lookA), "a stored signature reads back the same");
  ok([null, 3, "x", {}, { key: 5 }, []].every((j) => readLook(j) === null), "junk in the memory is skipped, never thrown on");
  ok(lookDistance(lookA, lookA) === 0 && lookDistance(lookA, { ...lookA, palette: "x", lights: ["y"], props: [], camera: [], layout: [], cast: ["z"] }) > 0.7, "distance: 0 to itself, large to a different look");
  ok(REROLL_ORDER.join(">") === "light>palette>framer>dressing>crowd>module>place", "the re-roll order is the fixed one from MASTER §4");
  ok(LIGHT_PRESETS.filter((l) => l.isDefault).length === 4 && LIGHT_PRESETS.filter((l) => l.isDefault).every((l) => ({ day: 12, evening: 18, night: 23, lit: 21 } as Record<string, number>)[l.family] === l.hour), "each light family's default preset is the hour play.ts already assumes");

  // ── canon and cast looks ──
  {
    const withLooks = { ...a.tl, characters: (a.tl.characters ?? []).map((c, i) => ({ ...c, look2: { hair: i } })) } as unknown as SceneTimeline;
    const all = reelLook(withLooks, a.st).cast.length;
    const canonSt = { ...a.st, cast: (withLooks.characters ?? []).slice(0, 1).map((c) => ({ id: c.id, canon: "hero" })) } as Staging;
    ok(all >= 1 && reelLook(withLooks, canonSt).cast.length === all - 1, `canon characters are left out of cast looks (${all} -> ${all - 1})`);
  }

  // ── the first reel of a page: nothing to repeat, nothing changes ──
  const store = memoryStore();
  const r1 = await freshen({ timeline: a.tl, staging: a.st, brief: brief("tv-classic"), page: "p1", store, notes: ["n0"] });
  ok(r1.staging === a.st && !r1.changed && r1.notes.length === 1 && r1.notes[0] === "n0", "an empty memory: the very same staging comes back, the notes untouched");
  ok((await store.load("p1", 30)).length === 1, "the reel is recorded in its page memory");

  // ── the same look again on another reel: light and hook are re-rolled ──
  const b = reel("Reel B");
  const r2 = await freshen({ timeline: b.tl, staging: b.st, brief: brief("tv-classic"), page: "p1", store });
  const cam0 = r2.staging.shots[0].cam[0];
  ok(r2.changed && r2.staging !== b.st && b.st.shots[0].cam[0].push === undefined, "a repeat changes a NEW staging; the input is not touched");
  ok(r2.look.hook !== lookA.hook && cam0.push !== undefined, `the opening framing is re-rolled (${lookA.hook} -> ${r2.look.hook})`);
  ok(r2.look.lights[0] !== lookA.lights[0] && r2.staging.shots.every((s) => typeof s.timeOfDay === "number"), `the light is re-rolled within its family (${lookA.lights[0]} -> ${r2.look.lights[0]}), as timeOfDay on the set's shots`);
  ok(LIGHT_PRESETS.find((l) => l.id === r2.look.lights[0])?.family === LIGHT_PRESETS.find((l) => l.id === lookA.lights[0])?.family, "a re-rolled light never leaves the script's day, evening or night");
  ok(r2.notes.some((n) => n.startsWith("freshness: ")) && r2.verdict?.levers[0] === "light", `notes say what was re-rolled, light first (${r2.verdict?.levers.join(", ")})`);
  ok(plays(b.tl, r2.staging), "the re-rolled staging parses and plays");
  ok(cleanStaging(r2.staging, b.tl.characters).notes.length === 0, "the re-rolled staging passes the contract re-check with no notes");

  // ── the same reel again (a new version, or a re-run) is not compared with itself ──
  const r2b = await freshen({ timeline: b.tl, staging: b.st, brief: brief("tv-classic"), page: "p1", store });
  ok((await store.load("p1", 30)).filter((l) => l.key === r2.look.key).length === 1, "a reel recorded twice keeps one entry");
  ok(JSON.stringify(r2b.staging) === JSON.stringify(r2.staging), "a re-run of the same reel picks the same way (deterministic)");

  // ── exemptions ──
  {
    const c = reel("Reel C");
    const keep = await freshen({ timeline: c.tl, staging: c.st, brief: brief("tv-classic"), page: "p1", store, reuse: true });
    ok(keep.staging === c.st && keep.notes.some((n) => /kept: a new version/.test(n)), "a new version (reuse) is never re-rolled, only reported");
    const linked = { ...c.st, shots: c.st.shots.map((s, i) => (i === 0 ? { ...s, link: { kind: "repeat", of: "x", vary: [] } } : s)) } as Staging;
    const pv = planVariation(c.tl, linked, [lookA]);
    ok(pv.look.hook === null && pv.verdict.picks.hook === null, "a linked first shot is exempt from the hook rule");
    const hour = { ...c.st, shots: c.st.shots.map((s, i) => (i === 0 ? { ...s, timeOfDay: 12 } : s)) } as Staging;
    const ph = planVariation(c.tl, hour, [lookA], { brief: brief("tv-classic") });
    ok(ph.verdict.picks.lights[0] === null, "a set whose hour the script set keeps its light");
    ok(applyPicks(c.st, { lights: ["noon"], palettes: [], hook: null }).staging === c.st, "picking a family's default light writes nothing");
  }

  // ── pages are separate ──
  {
    const d = reel("Reel D");
    const other = await freshen({ timeline: d.tl, staging: d.st, brief: brief("tv-classic"), page: "p2", store });
    ok(!other.changed, "another page's memory does not steer this page");
  }

  // ── memory cap ──
  {
    const s = memoryStore();
    for (let i = 0; i < 45; i++) await s.save("cap", { ...lookA, key: `k${i}` }, WINDOW.memory);
    const got = await s.load("cap", 100);
    ok(got.length === 30 && got[0].key === "k44", "the memory keeps the newest 30 reels, newest first");
  }

  // ── the file store (demo mode) ──
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fresh-"));
    const file = path.join(dir, "freshness.json");
    const fsStore = fileStore(file);
    await fsStore.save("u1", lookA, 30);
    await fsStore.save("u1", { ...lookA, key: "other" }, 30);
    const back = await fileStore(file).load("u1", 30);
    ok(back.length === 2 && back[0].key === "other" && back[1].key === lookA.key, "the file store writes and reads back, newest first");
    fs.writeFileSync(file, "{not json");
    ok((await fileStore(file).load("u1", 30)).length === 0, "a broken memory file reads as no memory");
    fs.unlinkSync(file);
  }

  // ── failures never hold the studio up or throw ──
  {
    const hang: LookStore = { name: "hang", load: () => new Promise(() => {}), save: () => new Promise(() => {}) };
    const t0 = Date.now();
    const h = await freshen({ timeline: a.tl, staging: a.st, page: "p", store: hang, timeoutMs: 120 });
    ok(h.staging === a.st && Date.now() - t0 < 1000 && h.notes.some((n) => /could not be written/.test(n)), `a store that never answers: the reel goes out unchanged in ${Date.now() - t0} ms`);
    const bad: LookStore = { name: "bad", load: async () => { throw new Error("down"); }, save: async () => { throw new Error("down"); } };
    ok((await freshen({ timeline: a.tl, staging: a.st, page: "p", store: bad })).staging === a.st, "a store that throws: the reel goes out unchanged");
    const junk = [null, undefined, 7, "x", { shots: "no" }, { sets: [null], shots: [null, { cam: "x" }, { cam: [null] }] }, { shots: [{ set: 9, cam: [{ size: "insert" }], setMotion: { roll: 5 } }] }];
    let threw = false;
    for (const st of junk) {
      try {
        const out = await freshen({ timeline: { ...a.tl, characters: null as never }, staging: st as unknown as Staging, page: "j", store: memoryStore() });
        await freshen({ timeline: a.tl, staging: st as unknown as Staging, page: "j", store: memoryStore() });
        if (!out) threw = true;
      } catch { threw = true; }
    }
    ok(!threw, "junk stagings and timelines never throw");
  }

  // ── the hook rule over 10 reels: the opening framing never repeats ──
  {
    const s = memoryStore();
    const hooks: string[] = [];
    for (let i = 0; i < 10; i++) {
      const r = reel(`Hook ${i}`);
      const out = await freshen({ timeline: r.tl, staging: r.st, brief: brief("tv-classic"), page: "h", store: s });
      if (out.look.hook) hooks.push(out.look.hook);
    }
    const dup = hooks.length - new Set(hooks).size;
    ok(dup <= 4, `10 identical drafts in a row: ${new Set(hooks).size} different openings (${dup} repeats once the framings this shot can take run out)`);
  }

  // ── simulation: a page's next 300 reels (MASTER §4 target) ──
  {
    const samples = Object.values(SAMPLE_TIMELINES) as SceneTimeline[];
    const kinds = ["living", "bedroom", "kitchen", "classroom", "street", "market", "village", "field"];
    const families = ["day", "day", "day", "evening", "night", "lit"];
    const palettes = ["tv-classic", "earthy-village", "candy-pop"];
    const sim = async (advise: boolean) => {
      const s = memoryStore(), r = rng(42), recent: ReelLook[] = [];
      let hits = 0, nearHits = 0;
      for (let i = 0; i < 300; i++) {
        const from = samples[i % samples.length];
        const x = reel(`Sim ${i}`, SceneTimelineSchema.parse({ ...clone(from), template: "rubberHose" }));
        const fam = families[Math.floor(r() * families.length)];
        const st = { ...x.st, sets: x.st.sets.map((p) => ({ ...p, light: fam as Staging["sets"][number]["light"] })) } as Staging;
        const kind = kinds[Math.floor(r() * kinds.length)];
        // without advice the Art Director picks freely; with it, it takes the picker's freshest palette
        let palette = palettes[Math.floor(r() * palettes.length)];
        if (advise) palette = planVariation(x.tl, st, await s.load("sim", 30), { brief: brief(palette, kind) }).verdict.picks.palettes[0] ?? palette;
        const out = await freshen({ timeline: x.tl, staging: st, brief: brief(palette, kind), page: "sim", store: s });
        const last10 = recent.slice(0, 10);
        if (out.look.triples.some((t) => last10.some((m) => m.triples.includes(t)))) hits++;
        if (last10.some((m) => lookDistance(out.look, m) < 0.25)) nearHits++;
        recent.unshift(out.look);
      }
      return { triple: hits / 300, near: nearHits / 300 };
    };
    const free = await sim(false), advised = await sim(true);
    console.log(`     simulation: place+palette+light repeats within 10 reels: ${(free.triple * 100).toFixed(1)}% with the light re-roll alone, ${(advised.triple * 100).toFixed(1)}% with palette advice; near repeats ${(advised.near * 100).toFixed(1)}%`);
    ok(free.triple < 0.15, "simulation: the light re-roll alone keeps place+palette+light repeats under 15%");
    ok(advised.triple < 0.05, "simulation: with the palette advice the MASTER §4 target (< 5%) is met");
  }

  // a new reel is filmed after this: only the light is steered here, and the next one is told what the last three used
  {
    const store = memoryStore(), base = fixtureForFilm(), used = (n: number, style = base.tl.template) => ({ style, opening: `open${n}`, ending: `end${n}`, signatures: [`sig${n}`], joke: "deadpan" as never });
    for (let n = 1; n <= 5; n++) {
      const tl = { ...base.tl, title: `film ${n}`, scenes: base.tl.scenes.map((x) => ({ ...x, voiceover: `${x.voiceover} ${n}` })) } as SceneTimeline, r = await freshen({ timeline: tl, staging: base.st, page: "film", store, toFilm: true });
      ok(JSON.stringify(r.staging.shots.map((x) => x.cam)) === JSON.stringify(base.st.shots.map((x) => x.cam)), `film ${n}: no camera key is touched before the reel is filmed`);
      ok(r.recent?.map((p) => p.opening).join() === [n - 3, n - 2, n - 1].filter((k) => k > 0).map((k) => `open${k}`).join(), `film ${n}: hears of the last three, oldest first (${r.recent?.map((p) => p.opening)})`);
      ok((await r.keep!(r.staging, used(n))) && readLook(JSON.parse(JSON.stringify((await store.load("film", 1))[0])))?.print?.ending === `end${n}`, `film ${n}: is remembered with what it used, through the store and back`);
      const again = await freshen({ timeline: tl, staging: base.st, page: "film", store, toFilm: true, reuse: true }); ok(!again.recent?.some((p) => p.opening === `open${n}`), `film ${n}: a new version of it is not kept away from itself`);
    }
    ok(!(await freshen({ timeline: { ...base.tl, title: "elsewhere" }, staging: base.st, page: "somebody else", store, toFilm: true })).recent?.length, "another customer's reels do not count");
    const other = base.tl.template === "clay" ? "flat" : "clay"; ok(!(await freshen({ timeline: { ...base.tl, title: "in another style", template: other } as SceneTimeline, staging: base.st, page: "film", store, toFilm: true })).recent?.length, "reels in another style do not count");
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
