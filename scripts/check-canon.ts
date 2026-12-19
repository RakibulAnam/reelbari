/**
 * Canon (MASTER §6 item 26: A15), checked without a server or a database:
 *  - composition: the same bounds and seed give the same look; other seeds give visibly different people; every
 *    composed look passes the design system's own reader (stage/lookclean.ts) for every folk type and costume;
 *  - folk types resolve by id and by alias in either language; every type's voice preset and effects exist;
 *  - the exemption lists: protected characters and real people are refused, a ghost is never a child;
 *  - readSeries is lenient (junk, strings, missing fields, duplicates) and round-trips through JSON unchanged;
 *  - applyCanon puts the locked look and voice on the cast, leaves non-canon characters as the same objects,
 *    picks a variable outfit by episode when the costume is not locked, and returns freshness exemptions;
 *  - checkCanonUse flags a second catchphrase, a phone in a folk figure's hand, a tone over the ceiling;
 *  - the migration file exists and keeps rows per user (row-level security).
 *   npm run check:canon
 */
import { existsSync, readFileSync } from "node:fs";
import {
  COSTUMES, FOLK_TYPES, applyCanon, blockedCharacter, checkCanonUse, composeLook, costumeOf, findFolkType, folkMember, lookDistance, newSeries, readSeries, refusalOf, resolveCanon, type Bounds,
} from "../src/lib/canon";
import { EFFECTS } from "../src/lib/voice/chains";
import { VOICE_PRESETS } from "../src/lib/voice/presets";
import { cleanLook } from "../src/remotion/stage/lookclean";
import type { Staging } from "../src/remotion/stage/types";

let failed = 0, passed = 0;
const ok = (cond: unknown, what: string) => { if (cond) passed++; else { failed++; console.log(`FAIL ${what}`); } };

// ───────────── composition ─────────────
{
  const b: Bounds = { gender: "male", height: [0.9, 1.05], weight: [-0.4, 0.6], skins: [], hair: ["short", "curly", "side_part"], faceHair: ["none", "moustache", "beard"], head: ["none", "tupi", "gamchha_head"], costumes: ["lungi_shirt", "panjabi_pajama", "shirt_pant"], palette: ["#3f6fb5", "#2f7d4f", "#8a2d2d", "#b8892f"], extras: ["gamchha_neck", "glasses"], says: "a village man" };
  ok(JSON.stringify(composeLook(b, 7)) === JSON.stringify(composeLook(b, 7)) && JSON.stringify(composeLook(b, "abc")) === JSON.stringify(composeLook(b, "abc")), "the same seed composes the same look");
  const many = [...Array(12)].map((_, i) => composeLook(b, i));
  const pairs: number[] = [];
  for (let i = 0; i < many.length; i++) for (let j = i + 1; j < many.length; j++) pairs.push(lookDistance(many[i], many[j]));
  ok(pairs.filter((d) => d < 0.1).length <= 2 && new Set(many.map((l) => JSON.stringify(l))).size === 12, "twelve seeds give twelve different people");
  for (const c of COSTUMES) for (const g of ["male", "female"] as const) {
    const l = composeLook({ ...b, gender: g, costumes: [c], head: ["hijab", "crown", "ghomta", "pagri", "cap", "flower"] }, c.length);
    ok(cleanLook(l) !== undefined, `costume ${c} (${g}) passes the design reader`);
  }
  ok(costumeOf("police_style", "#000000", 1).top.pattern === "plain" && costumeOf("army_style", "#000000", 1).top.pattern === "plain", "uniform styles carry no insignia pattern");
  ok(composeLook({ ...b, skins: [], hair: [], costumes: [], palette: [] }, 1).top !== undefined, "empty bounds still compose");
}

// ───────────── folk types ─────────────
{
  for (const t of Object.values(FOLK_TYPES)) {
    ok(!!VOICE_PRESETS[t.voice.preset] && (t.voice.effects ?? []).every((e) => !!EFFECTS[e]), `${t.id}: voice preset and effects exist`);
    const m = folkMember(t, t.id);
    ok(t.kind === "creature" ? !!m.creature : !!m.look && cleanLook(m.look) !== undefined, `${t.id}: a member is composed and readable`);
    ok(JSON.stringify(folkMember(t, "a", 5)) === JSON.stringify(folkMember(t, "a", 5)), `${t.id}: stable for a seed`);
    ok(!refusalOf([t.names.bn ?? "", t.names.en ?? "", t.about]), `${t.id}: not refused by its own canon rules`);
    if (t.kind === "ghost") ok(t.years[0] >= 18 && !!t.rules.toneMin, `${t.id}: a ghost type is an adult and needs spooky tone`);
  }
  ok(findFolkType("Gopal Bhar")?.id === "court_wit" && findFolkType("গোপাল ভাঁড়")?.id === "court_wit" && findFolkType("টুনটুনি")?.id === "tailorbird" && findFolkType("folk.petni")?.id === "petni" && findFolkType("mechho")?.id === "mechho_bhoot", "folk aliases in both languages");
  ok(findFolkType("batman") === undefined && findFolkType(3) === undefined, "unknown names find nothing");
  ok(JSON.stringify(folkMember(FOLK_TYPES.court_wit, "g", 1).look) !== JSON.stringify(folkMember(FOLK_TYPES.court_wit, "g", 2).look), "two series get two different court wits");
}

// ───────────── exemption lists ─────────────
{
  ok(!!blockedCharacter("Doraemon and friends") && !!blockedCharacter("মীনা") && !!blockedCharacter("a Free Fire skin") && !blockedCharacter("a meenakari box"), "protected characters, whole words only");
  ok(!!refusalOf(["Shakib Al Hasan"]) && !!refusalOf(["Motu"]) && refusalOf(["Rina", "the tea seller"]) === null, "real people and protected characters refused");
}

// ───────────── series documents ─────────────
{
  const notes: string[] = [];
  const doc = readSeries({
    id: "Dadur Golpo!", title: { bn: "দাদুর গল্প", en: "Grandpa's Tales" }, lang: "bn", tone: "comic",
    characters: [
      { id: "Gopal", type: "gopal bhar" },
      { id: "rina", name: "রিনা", years: 24, voice: { preset: "young_woman" }, catchphrase: "উফ, আবার!", outfits: [{ top: { color: "#2f7d4f", length: "knee" } }, { top: { color: "#8a2d2d", length: "knee" } }], locked: ["face", "voice"] },
      { id: "dora", name: "Doraemon" },
      { id: "kidghost", kind: "ghost", years: 8 },
      { id: "rina", name: "duplicate" },
      { id: "bad", look: "not a look" },
      "junk", 42,
    ],
    places: [{ id: "uthon", name: "উঠোন", recipe: "village_courtyard" }, { id: "uthon" }, { name: "no id" }],
    jokes: [{ kind: "catchphrase", text: "উফ, আবার!", who: "rina" }, { text: "" }],
    episodes: [{ n: 1, title: "শুরু" }, { title: "next" }],
  }, notes);
  ok(!!doc && doc.id === "dadur_golpo" && doc.characters.map((c) => c.id).join() === "gopal,rina,bad", "lenient read: refused, duplicates and junk dropped");
  ok(notes.some((n) => n.includes("dora")) && notes.some((n) => n.includes("child")), "notes say why");
  ok(doc!.characters[0].type === "court_wit" && !!doc!.characters[0].look && doc!.characters[0].rules.noModernTech === true, "a folk member is composed with its rules");
  ok(doc!.places.length === 1 && doc!.jokes.length === 1 && doc!.episodes.length === 2 && doc!.episodes[1].n === 2, "places, jokes, episodes cleaned");
  const again = readSeries(JSON.parse(JSON.stringify(doc)));
  ok(JSON.stringify(again) === JSON.stringify(doc), "round-trips through JSON unchanged");
  ok(readSeries(JSON.stringify(doc))?.id === doc!.id && readSeries("{oops") === null && readSeries(null) === null && readSeries([1]) === null, "strings parse; junk is null");
  ok(newSeries("নতুন").lang === "bn" && newSeries({ en: "New" }, "en").characters.length === 0, "a new empty series");

  // applying canon to a reel
  const chars = [{ id: "gopal", name: "x", gender: "male", age: "adult" }, { id: "rina", name: "Rina" }, { id: "extra", name: "Extra" }];
  const extra = chars[2];
  const r1 = applyCanon(chars, [{ id: "gopal", canon: "gopal" }], doc, 1);
  ok(!!(r1.characters[0].look2) && r1.cast.find((c) => c.id === "gopal")!.canon === "series.dadur_golpo.gopal" && r1.cast.find((c) => c.id === "gopal")!.voice === "father", "a series folk member: locked look and voice on the cast");
  ok(r1.characters[2] === extra && !r1.cast.some((c) => c.id === "extra"), "non-canon characters pass through as the same objects");
  ok(r1.cast.some((c) => c.id === "rina" && c.canon === "series.dadur_golpo.rina") && r1.exempt.rina?.includes("face"), "series characters by id, with freshness exemptions");
  const outfitColors = new Set([...Array(8)].map((_, e) => (applyCanon(chars, [], doc, e).characters[1].look2 as { top: { color: string } } | undefined)?.top.color));
  ok(outfitColors.size === 2, "a variable outfit is chosen per episode");
  const r2 = applyCanon([{ id: "tuni" }], [{ id: "tuni", canon: "folk.tailorbird" }], null);
  ok(r2.cast[0].canon === "folk.tailorbird" && !r2.characters[0].look2, "a folk creature with no series");
  ok(resolveCanon("series.other.gopal", doc) === null && resolveCanon("", doc) === null && resolveCanon("rina", doc)?.id === "rina", "resolve: other series refused, own ids found");

  // rules on use
  const st = { sets: [], tone: { preset: "spooky_comic" }, cast: [{ id: "gopal", canon: "gopal" }, { id: "rina", canon: "rina" }, { id: "p", canon: "folk.petni" }], shots: [{ cam: [], actors: { gopal: [{ t: 0, hold: "phone" }] } }] } as unknown as Staging;
  const use = checkCanonUse(st, doc, ["উফ, আবার! বলল রিনা", "আবার উফ, আবার!"]);
  ok(use.some((n) => n.includes("catchphrase")) && use.some((n) => n.includes("modern technology")) && use.some((n) => n.includes("comic or gentler")), "catchphrase, modern tech and tone ceiling flagged");
  ok(!checkCanonUse(st, doc, []).some((n) => n.includes("ghost type")), "a ghost at spooky comedy is fine");
  ok(checkCanonUse({ ...st, tone: { preset: "comic" } } as unknown as Staging, doc).some((n) => n.includes("ghost type")), "a ghost below spooky comedy is flagged");
  ok(checkCanonUse({ sets: [], shots: [] } as unknown as Staging, doc).length === 0 && checkCanonUse(null, null).length === 0, "no canon, no notes");
}

// ───────────── the migration ─────────────
{
  const f = "supabase/migrations/20261219010000_series_docs.sql";
  const sql = existsSync(f) ? readFileSync(f, "utf8") : "";
  ok(sql.includes("create table if not exists public.series_docs") && sql.includes("enable row level security") && (sql.match(/auth\.uid\(\) = user_id/g) ?? []).length >= 4, "series_docs migration with per-user row-level security");
}

console.log(`check:canon  ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
