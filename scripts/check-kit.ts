/**
 * Checks the kit catalogue (src/remotion/kit) without drawing anything:
 *  - every part the engine can draw has exactly one record, and the record points back at the engine's own key;
 *  - the style claims are true (the 2D piece art and the Toon World builders cover every piece);
 *  - the catalogue passes its own CI rules (licence filled, credits for CC BY, P0 parts in all four styles);
 *  - the era filter keeps generic parts in every era and modern things out of old stories, per shot;
 *  - culture, tag, text, licence and review-status queries do what the director expects;
 *  - junk records and junk queries are repaired or ignored, never thrown.
 *   npm run check:kit   (or: npx tsx scripts/check-kit.ts)
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SCREEN_DEVICES, SCREEN_ITEMS } from "../src/remotion/schema";
import { BACKDROPS, LIGHTS, PIECES } from "../src/remotion/stage/catalog";
import { readEras } from "../src/remotion/stage/eras";
import { ART } from "../src/remotion/stage/pieces";
import { ACTS, HOLDS, MOODS, POSES } from "../src/remotion/stage/rig";
import { ACTION_KINDS, EMOTES, VFX_KINDS, WEATHERS, type Staging } from "../src/remotion/stage/types";
import {
  KitRegistry, STYLE_IDS, TIMELESS, eraFilter, eraFits, engineRecords, kit, queryForShot, readRecord, recordProblems, shotEra,
  type EraAsk, type KitKind, type KitRecord,
} from "../src/remotion/kit";

let failed = 0;
const ok = (cond: unknown, what: string) => { console.log(`${cond ? "ok  " : "FAIL"} ${what}`); if (!cond) failed++; };
const noThrow = (what: string, fn: () => unknown) => { try { fn(); ok(true, what); } catch (e) { ok(false, `${what} (threw ${(e as Error).message})`); } };
const ids = (rs: KitRecord[]) => new Set(rs.map((r) => r.id));

// ───────────── 1. every engine part has one record ─────────────
const notes: string[] = [];
const recs = engineRecords(notes);
ok(notes.length === 0, `engine records read with no repairs${notes.length ? `: ${notes.slice(0, 3).join(" | ")}` : ""}`);
ok(ids(recs).size === recs.length, `record ids are unique (${recs.length} records)`);
const K = kit();
ok(K.size === recs.length, "the shared registry holds every engine record");
const sources: [KitKind, readonly string[]][] = [
  ["piece", Object.keys(PIECES)], ["act", ACTS], ["pose", Object.keys(POSES)], ["hold", HOLDS], ["mood", MOODS], ["emote", EMOTES],
  ["action", ACTION_KINDS], ["vfx", VFX_KINDS], ["weather", WEATHERS], ["light", LIGHTS], ["backdrop", BACKDROPS],
  ["screen", SCREEN_DEVICES], ["screen_item", SCREEN_ITEMS],
];
for (const [kind, list] of sources) {
  const missing = list.filter((k) => !K.ref(kind, k));
  ok(missing.length === 0, `every ${kind} (${list.length}) has a record${missing.length ? `; missing ${missing.join(", ")}` : ""}`);
  ok(K.query({ kind }).length === list.length, `no stray ${kind} records`);
}
ok(sources.reduce((n, [, l]) => n + l.length, 0) === recs.length, "the record count equals the engine's own lists");
const door = K.ref("piece", "door");
ok(door?.id === "piece.door" && door.params.includes("open") && door.spots.in?.kind === "stand", "piece.door keeps its spots and what it can do");
ok(K.ref("piece", "rickshaw")?.spots.driver?.kind === "sit" && K.ref("piece", "rickshaw")!.sockets.includes("seat_driver"), "rickshaw has its driver seat spot and socket");
ok(K.ref("act", "handsHips")?.id === "act.hands_hips", "a camelCase engine key gets a snake_case id but keeps its ref");
ok(K.get("PIECE.DOOR")?.id === "piece.door", "get() is case-insensitive");

// ───────────── 2. the style claims are true ─────────────
const art2d = new Set(Object.keys(ART));
const world = readFileSync(join(process.cwd(), "src/remotion/stage3d/world.ts"), "utf8");
const block = world.slice(world.indexOf("const PIECE3"), world.indexOf("\n};", world.indexOf("const PIECE3")));
const art3d = new Set([...block.matchAll(/^ {2}([a-zA-Z]+): /gm)].map((m) => m[1]));
ok(art3d.size >= 10, `found the Toon World piece builders (${art3d.size})`);
for (const r of K.query({ kind: "piece" })) {
  // a designed "thing" is drawn from its own parts in every style, not from the fixed piece art
  const in2d = r.ref === "thing" ? true : art2d.has(r.ref);
  const in3d = r.ref === "thing" ? world.includes('"thing"') : art3d.has(r.ref);
  if (!(in2d && in3d) || r.styles.length !== STYLE_IDS.length) ok(false, `piece ${r.ref} is drawn in every style it claims (2D ${in2d}, 3D ${in3d})`);
}
ok(true, "every piece claiming four styles has 2D art and a Toon World builder");

// ───────────── 3. CI rules ─────────────
const probs = K.problems();
ok(probs.length === 0, `the engine catalogue passes its CI rules${probs.length ? `: ${probs.slice(0, 3).join(" | ")}` : ""}`);
ok(recs.every((r) => r.licence.licence === "own" && r.licence.commercial && r.licence.browser_ok), "engine parts are ours: commercial and browser-safe");
ok(recs.every((r) => r.says.length > 0 && r.name.en.length > 0), "every record has a name and a director line");

// ───────────── 4. the era filter ─────────────
const pieceIds = (era: EraAsk) => ids(K.query({ kind: "piece", era }));
const folk = pieceIds("folk_timeless");
ok(folk.has("piece.door") && folk.has("piece.hut") && folk.has("piece.tree"), "generic pieces pass the folk-tale filter");
ok(!folk.has("piece.tv") && !folk.has("piece.fridge") && !folk.has("piece.rickshaw"), "TV, fridge and rickshaw stay out of a folk tale");
const w71 = pieceIds("war71");
ok(w71.has("piece.rickshaw") && w71.has("piece.tv") && w71.has("piece.hut"), "1971 admits the rickshaw (1938) and the TV (1964)");
const mughal = pieceIds("sultanate_mughal");
ok(!mughal.has("piece.rickshaw") && mughal.has("piece.bench"), "a Mughal story has benches but no rickshaw");
ok(eraFits(K.ref("piece", "rickshaw")!, { year: 1938 }) && !eraFits(K.ref("piece", "rickshaw")!, { year: 1937 }), "a year asks exactly: 1938 yes, 1937 no");
ok(eraFits(K.get("screen.phone")!, "now") && !eraFits(K.get("screen.phone")!, "nostalgia") && !eraFits(K.get("screen.phone")!, "war71"), "a smartphone screen is now, not nostalgia or 1971");
ok(!eraFits(K.get("act.phone")!, "folk_timeless") && eraFits(K.get("act.wave")!, "folk_timeless"), "the phone act is dated; waving is timeless");
ok(eraFits(K.get("screen.tv")!, "nostalgia") && eraFits(K.get("screen.tv")!, "retro_80s"), "a TV screen fits nostalgia and the world retro_80s pack");
ok(K.query({ era: TIMELESS }).length === K.size && K.query({ era: undefined }).length === K.size, "a timeless shot (or no era) admits every part");
ok(K.query({ kind: "piece", era: "post_apocalypse" }).every((r) => !r.years), "an era with no years admits only timeless parts");
ok(K.query({ kind: "piece", era: "unknown_pack" }).length === K.query({ kind: "piece", era: "post_apocalypse" }).length, "an uncatalogued era key behaves like an era with no years");
const tagged = readRecord({ id: "prop.jali", kind: "prop", eras: ["mughal_court"], licence: { licence: "own", source: "test" } })!;
ok(eraFits(tagged, "sultanate_mughal") && eraFits(tagged, "mughal_court") && !eraFits(tagged, "now"), "an era family shares parts (mughal_court ↔ sultanate_mughal)");
ok(eraFits(tagged, { year: 1700 }) && !eraFits(tagged, { year: 1990 }), "a part tagged only by era key still answers a year by that era's span");
const boundary = readRecord({ id: "prop.partition_flag", kind: "prop", years: { from: 1940, to: 1947 }, licence: { licence: "own", source: "test" } })!;
ok(eraFits(boundary, "colonial") && eraFits(boundary, "pak"), "a 1947 boundary admits both colonial and pak (ranges include both ends)");
ok(eraFilter(K.query({ kind: "screen" }), ["war71", "now"], "all").length === 1 && eraFilter(K.query({ kind: "screen" }), ["war71", "now"], "any").length === SCREEN_DEVICES.length, "eraFilter all/any across a reel's eras");
ok(ids(K.query({ kind: "screen", eras: ["war71", "now"] })).has("screen.tv"), "the query's eras list keeps parts that fit every era");

// per shot, from a staging's era track
const eraNotes: string[] = [];
const staging = { eras: readEras({ list: ["war71", "now"], default: "now", track: [{ shots: [0, 0], era: "war71" }, { shots: [1, 2], era: "now" }] }, 3, eraNotes) } as Pick<Staging, "eras">;
ok(!!staging.eras && eraNotes.length === 0, "the era track test fixture reads cleanly");
ok(shotEra(staging, 0) === "war71" && shotEra(staging, 2) === "now" && shotEra({}, 0) === TIMELESS && shotEra(null, 5) === TIMELESS, "shotEra reads the era per shot; no track is timeless");
ok(!ids(queryForShot(staging, 0, { kind: "screen" })).has("screen.phone") && ids(queryForShot(staging, 1, { kind: "screen" })).has("screen.phone"), "the 1971 shot gets no smartphone; the now shot does");
const yearStaging = { eras: readEras({ track: [{ shots: [0, 0], era: "nostalgia", year: 1978 }] }, 1, []) } as Pick<Staging, "eras">;
ok(JSON.stringify(shotEra(yearStaging, 0)) === JSON.stringify({ era: "nostalgia", year: 1978 }), "a span's year sharpens the shot's era question");
ok(!ids(queryForShot(yearStaging, 0, { kind: "screen" })).has("screen.monitor") && ids(queryForShot(yearStaging, 0, { kind: "screen" })).has("screen.tv"), "1978: a TV screen, no computer monitor");

// ───────────── 5. culture, tags, text, style ─────────────
ok(ids(K.query({ kind: "piece", culture: "bd" })).has("piece.rickshaw"), "a Bangladesh reel gets the rickshaw");
const us = ids(K.query({ kind: "piece", culture: "us" }));
ok(!us.has("piece.rickshaw") && us.has("piece.door"), "a US reel gets doors but not the rickshaw");
ok(ids(K.query({ kind: "piece", culture: "in" })).has("piece.stall") && ids(K.query({ kind: "piece", culture: "in-wb-kolkata" })).has("piece.stall"), "regions match their parents and children (in ↔ in-wb)");
const room = ids(K.query({ kind: "piece", tags: ["room"] }));
ok(room.has("piece.bed") && room.has("piece.chair") && !room.has("piece.stall"), "tag query: room pieces include bed and chair, not the stall");
ok(ids(K.query({ anyTags: ["magic"] })).has("vfx.runes") && K.query({ tags: ["magic", "nature"] }).length === 0, "anyTags is OR, tags is AND");
ok(K.query({ text: "riksha" })[0]?.id === "piece.rickshaw", "lexical: the alias 'riksha' finds the rickshaw first");
ok(K.query({ text: "রিকশা" })[0]?.id === "piece.rickshaw", "lexical: the Bangla name finds the rickshaw");
ok(K.query({ text: "tea" }).some((r) => r.id === "piece.stall"), "lexical: 'tea' finds the tea stall by tag");
ok(K.query({ text: "zzzqqq" }).length === 0, "lexical: nonsense finds nothing");
ok(K.query({ style: "stickman" }).length === K.size, "every engine part is available in Stickman");
const sl = K.shortlist({ kind: "piece", culture: "bd", era: "war71", tags: ["outdoor"] }, 5);
ok(sl.length === 5 && sl.every((l) => l.includes(" — ")), "shortlist gives at most n described lines");
ok(K.shortlist({ kind: "piece", text: "door" }, 3)[0].startsWith("door — ") && K.shortlist({ text: "door" })[0].includes("can: open, knock"), "shortlist lines carry spots and what a piece can do");
ok(K.query({ limit: 3 }).length === 3, "limit caps the result");

// ───────────── 6. junk in, never thrown ─────────────
const junk: unknown[] = [null, undefined, 42, "door", [], { id: "" }, { id: "Bad Id!", kind: "piece" }, { id: "x.y", kind: "spaceship" }, { id: "x.z", kind: "prop", eras: 7, years: "soon", tags: { a: 1 }, spots: { "bad spot!": "fly" }, styles: "all", licence: 5, sound: { tier: "loud" }, size: { m: [1, -1, 2] } }];
const jn: string[] = [];
noThrow("readRecord takes junk without throwing", () => junk.map((j) => readRecord(j, jn)));
ok(junk.slice(0, 8).every((j) => readRecord(j) === undefined), "a record with no usable id or kind is left out");
const half = readRecord(junk[8], jn)!;
ok(!!half && half.eras[0] === TIMELESS && half.tags.length === 0 && Object.keys(half.spots).length === 0 && !half.size && !half.sound, "junk fields fall back to safe defaults");
ok(half.licence.licence === "unknown" && !half.licence.commercial && !half.licence.browser_ok, "an unknown licence keeps a part off paid reels and off the browser");
ok(jn.length >= 5, `junk is explained in notes (${jn.length})`);
const rev = readRecord({ id: "p.r", kind: "prop", years: { from: 2000, to: 1990 }, licence: { licence: "cc0", source: "t" } }, jn)!;
ok(rev.years?.from === 2000 && rev.years.to === undefined, "a reversed year range keeps its start and drops its end");
ok(readRecord({ id: "p.n", kind: "prop", years: [1990, null], licence: { licence: "own", source: "t" } })!.years?.to === null, "years as [from, null]: still around");
noThrow("queries with junk never throw", () => {
  K.query({ kind: "nope" as KitKind, tags: "x" as unknown as string[], era: 5 as unknown as string, culture: 7 as unknown as string, text: {} as unknown as string, limit: -3 });
  K.query({ era: { year: NaN } }); K.query({ eras: [null as unknown as string] }); K.shortlist({}, 0); queryForShot({ eras: "junk" as never }, -1);
});
ok(K.query({ era: { year: NaN } }).length === K.size, "a junk era ask admits everything rather than nothing");

// ───────────── 7. register, review status, licences, credits ─────────────
const R = new KitRegistry(engineRecords());
const rn: string[] = [];
const added = R.register([
  { id: "prop.hookah", kind: "prop", eras: ["sultanate_mughal"], tags: ["smoke"], culture: { regions: ["bd"], pack: "mughal_bengal", status: "reviewed" }, licence: { licence: "cc_by", source: "Poly Pizza", attribution: "Hookah by A. Maker (CC BY)" }, styles: ["toonWorld"] },
  { id: "prop.draft_thing", kind: "prop", culture: { regions: ["bd"], pack: "new_pack", status: "draft" }, licence: { licence: "own", source: "t" } },
  { id: "prop.revoked_thing", kind: "prop", culture: { regions: ["bd"], pack: "old_pack", status: "revoked" }, licence: { licence: "own", source: "t" } },
  { id: "prop.nc_thing", kind: "prop", licence: { licence: "own", source: "t", commercial: false, browser_ok: false } },
  { id: "piece.door", kind: "piece", says: "an impostor door" },
  { id: "sfx.knock", kind: "sfx", sound: { tier: "recorded" }, licence: { licence: "cc0", source: "Freesound" } },
], rn);
ok(added === 5 && R.get("piece.door")?.says !== "an impostor door" && rn.some((n) => n.includes("already registered")), "a duplicate id is refused: the engine part stays");
ok(R.get("prop.hookah")?.culture.status === "reviewed" && ids(R.query({ era: "mughal_court" })).has("prop.hookah"), "a reviewed pack part is found through its era family");
ok(!ids(R.query({ kind: "prop" })).has("prop.draft_thing") && ids(R.query({ kind: "prop", allowDraft: true })).has("prop.draft_thing"), "a draft pack part shows only for a reviewer");
ok(!ids(R.query({ kind: "prop", allowDraft: true })).has("prop.revoked_thing"), "a revoked pack part never shows");
ok(!ids(R.query({ kind: "prop", paid: true })).has("prop.nc_thing") && ids(R.query({ kind: "prop" })).has("prop.nc_thing"), "a paid reel refuses a non-commercial part");
ok(!ids(R.query({ kind: "prop", browser: true })).has("prop.nc_thing"), "the browser preview refuses a server-only part");
ok(R.credits(["prop.hookah", "piece.door", "nope"]).join() === "Hookah by A. Maker (CC BY)", "credits list the CC BY line once, nothing for our own parts");
const hp = recordProblems(R.get("prop.hookah")!);
ok(hp.length === 0, "a P1 CC BY part with a credit passes CI");
ok(recordProblems(readRecord({ id: "p.c", kind: "prop", licence: { licence: "cc_by", source: "t" } })!).some((p) => p.includes("credit")), "CI fails CC BY without a credit string");
ok(recordProblems(readRecord({ id: "p.p0", kind: "prop", priority: "P0", styles: ["flatCartoon"], licence: { licence: "own", source: "t" } })!).some((p) => p.includes("missing styles")), "CI fails a P0 part missing styles");
ok(recordProblems(R.get("sfx.knock")!).some((p) => p.includes("mic")), "CI fails a recorded sound with no mic");
ok(recordProblems(R.get("prop.draft_thing")!).length === 0 && recordProblems(readRecord({ id: "p.k", kind: "prop", culture: { pack: "x" }, licence: { licence: "own", source: "t" } })!).some((p) => p.includes("review status")), "CI fails a pack part with no review status");
ok(R.get("prop.hookah")!.styles.join() === "toonWorld", "styles keep only real style ids");

if (failed) { console.log(`\n${failed} kit check(s) failed`); process.exit(1); }
console.log(`\nAll kit checks passed (${K.size} records)`);
process.exit(0);
