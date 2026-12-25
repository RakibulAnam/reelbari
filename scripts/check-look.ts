/**
 * Checks for the character look kit (src/remotion/character/look; MASTER §6 item 22 part 2): it never throws,
 * it is deterministic, every look it makes survives the engine's own reader, it varies, it keeps a cast distinct,
 * it keeps to the respect rules (religious dress only when the script says, never on a villain; children safe; no
 * real people), and its voice agrees with its look.
 *   npm run check:look
 */
import { ARCHETYPES, COSTUMES, castLook, castLooks, distinctness, lookClashes, oldFields, readText, toLook2, withColour, type LookRecord } from "../src/remotion/character/look";
import { CharacterSchema } from "../src/remotion/schema";
import { LookSchema } from "../src/remotion/stage/design";
import { cleanLook } from "../src/remotion/stage/lookclean";
import { finishCharacter } from "../src/lib/studio/casting";
import { castVoices } from "../src/lib/voice/cast";
import { VOICE_PRESETS } from "../src/lib/voice/presets";

let pass = 0, fail = 0;
const check = (name: string, ok: boolean, detail = "") => { if (ok) pass++; else { fail++; console.log(`FAIL ${name}${detail ? `: ${detail}` : ""}`); } };
const noThrow = (name: string, f: () => void) => { try { f(); pass++; } catch (e) { fail++; console.log(`FAIL ${name} threw: ${(e as Error).message}`); } };
const RELIGIOUS = (l: LookRecord) => ["tupi", "hijab", "burqa_hood"].includes(l.headwear.id) || l.face.facialHair === "beard_long" || ["sindoor", "tilak", "prayer_mark"].includes(l.face.forehead) || ["burqa", "hijab_kameez", "panjabi_long_white", "fakir_patched"].includes(l.costume.id);
const valid = (l: LookRecord) => {
  const g = toLook2(l);
  const parsed = LookSchema.safeParse(g), again = cleanLook(g);
  return parsed.success && !!again && again.face.length === g.face.length && again.hair.length === g.hair.length && again.extras.length === g.extras.length;
};

// ───────────── what a page reads by itself is what the schema would have let through ─────────────
{
  const sorted = (o: unknown): string => JSON.stringify(o, (_, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => (p < q ? -1 : 1))) : v));
  let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, one = (l: unknown[]) => l[Math.floor(R() * l.length)];
  const junk = () => one([undefined, null, NaN, Infinity, "", "x", "12", 0, -5, 1e9, 0.5, 1.2, "#fff", "#AABBCC", "red", [], {}, [1, 2], ["3", null], { x: 1, y: 2 }, true, false, "stripes", "Head", "back", "ankle", "long", "tri", "a".repeat(300)]);
  const list = (f: () => unknown) => (R() < 0.1 ? junk() : Array.from({ length: Math.floor(R() * 12) }, f)), mark = () => (R() < 0.1 ? junk() : { shape: one(["blob", "tri", junk()]), at: one([[R() * 6 - 3, R() * 9 - 3], junk()]), size: one([[R() * 5, R() * 5], junk()]), color: one(["#112233", junk()]), turn: junk(), behind: junk() }), garment = () => (R() < 0.2 ? junk() : { color: junk(), color2: junk(), pattern: junk(), length: junk(), sleeves: junk(), cut: junk() });
  let read = 0, off = ""; for (let i = 0; i < 4000; i++) { const l = cleanLook({ says: junk(), height: junk(), weight: junk(), skin: junk(), hair: list(mark), face: list(mark), top: garment(), bottom: garment(), shoes: junk(), extras: list(() => ({ on: one(["head", "back", junk()]), what: junk(), marks: list(mark) })) }); if (!l) continue; read++; const z = LookSchema.safeParse(l); if (!z.success || sorted(z.data) !== sorted(l)) off ||= `${sorted(l).slice(0, 200)} -> ${z.success ? sorted(z.data).slice(0, 200) : z.error.message.slice(0, 200)}`; }
  check("cleanLook leaves nothing for LookSchema to change", read > 1000 && !off, off || `${read} read`);
}

// ───────────── never throws, deterministic ─────────────
noThrow("junk input", () => {
  for (const x of [null, undefined, 0, 42, {}, [], "", "   ", "x".repeat(5000), { a: 1 }, NaN, "🙂🙂", "<script>"]) castLook(x as never);
  castLook("a man", { seed: {} as never, era: 12 as never, year: Infinity, culture: [] as never, used: [null, 1, {}] as never, gender: "robot", age: "ancient", tries: -5 });
  castLooks(null); castLooks([1, null, { id: 3 }, { id: "a" }] as never);
  toLook2({} as never);
});
const a1 = castLook("a rickshaw puller with a moustache", { seed: 9, id: "r" }), a2 = castLook("a rickshaw puller with a moustache", { seed: 9, id: "r" });
check("deterministic", JSON.stringify(a1) === JSON.stringify(a2));
check("seed matters", JSON.stringify(castLook("a rickshaw puller", { seed: 1, id: "r" })) !== JSON.stringify(castLook("a rickshaw puller", { seed: 2, id: "r" })));

// ───────────── every archetype, both genders, every age: valid, and keeps the given facts ─────────────
let n = 0, bad = 0, factBad = 0;
for (const a of ARCHETYPES) for (const g of ["male", "female"] as const) for (const age of ["child", "young", "adult", "old"] as const) {
  const l = castLook(a.label, { seed: n, id: `${a.id}${g}${age}`, gender: g, age });
  n++;
  if (!valid(l)) bad++;
  const ageOk = age === "child" ? l.age === "child" || l.age === "teen" : age === "young" ? l.age === "young" || l.age === "teen" : age === "adult" ? l.age === "adult" || l.age === "middle" : l.age === "old";
  if (l.gender !== g || !ageOk) factBad++;
}
check(`all ${n} archetype looks pass the engine's reader`, bad === 0, `${bad} failed`);
check("the reel's gender and age always win", factBad === 0, `${factBad} changed`);
check("about 40+ archetypes", ARCHETYPES.length >= 40, String(ARCHETYPES.length));
check("costume catalogue covers Bangla P0", ["lungi_vest", "saree_nivi", "panjabi_pajama", "fotua_pant", "salwar_kameez", "burqa", "hijab_kameez", "school_boy", "school_girl_kameez", "rickshaw_vest", "office_tie", "police", "army", "doctor_coat", "scrubs", "farmer", "fisher", "vendor"].every((id) => COSTUMES.some((c) => c.id === id)));

// ───────────── reading English and Bangla ─────────────
const rd = (t: string) => castLook(t, { seed: 1, id: "t" });
check("বৃদ্ধ দাদু → grandfather, old man", rd("গ্রামের বৃদ্ধ দাদু").archetype === "grandfather" && rd("গ্রামের বৃদ্ধ দাদু").age === "old" && rd("গ্রামের বৃদ্ধ দাদু").gender === "male");
check("মা → mother, a woman", rd("মা রান্না করছেন").archetype === "mother" && rd("মা রান্না করছেন").gender === "female");
check("মামা is an uncle, not a mother", rd("মামা বাজারে যান").archetype === "uncle" && rd("মামা বাজারে যান").gender === "male");
check("রিকশাওয়ালা → rickshaw puller", rd("রিকশাওয়ালা করিম").archetype === "rickshaw_puller");
check("72-year-old → old", readText("a 72-year-old farmer").age === "old" && readText("৮ বছরের মেয়ে").age === "child");
check("fat → stout", rd("a fat shopkeeper").body.build === "stout" && rd("a skinny teacher").body.build === "slim");
check("named colour is the main colour", rd("a woman in a red sari").colour === "#d64545");
check("named glasses and beard drawn", rd("a man with sunglasses and a beard").face.glasses === "sun" && rd("a man with sunglasses and a beard").face.facialHair === "beard_short");

// ───────────── variety: one description, many people ─────────────
for (const t of ["a rickshaw puller", "a young woman", "an old man", "a schoolboy", "a police officer"]) {
  const looks = Array.from({ length: 12 }, (_, s) => castLook(t, { seed: s, id: "v" }));
  const kinds = new Set(looks.map((l) => `${l.costume.id}|${l.hair.style}|${l.headwear.id}|${l.colour}|${l.face.facialHair}|${l.face.glasses}|${l.body.build}`));
  check(`variety: "${t}" gives ≥ 9 different people in 12 seeds`, kinds.size >= 9, String(kinds.size));
}

// ───────────── distinctness within a reel ─────────────
let clashes = 0, casts = 0;
for (let s = 0; s < 60; s++) {
  const cast = castLooks([{ id: "a", text: "a man" }, { id: "b", text: "a man" }, { id: "c", text: "a woman" }, { id: "d", text: "a man" }, { id: "e", text: "a woman" }, { id: "f", text: "a man" }], { seed: s });
  clashes += lookClashes(cast).length; casts++;
}
check("six ordinary people: no two read alike (60 reels)", clashes === 0, `${clashes} clashing pairs`);
for (let s = 0; s < 30; s++) {
  const [h, v] = castLooks([{ id: "hero", text: "the hero", role: "hero" }, { id: "vil", text: "the villain", role: "villain" }], { seed: s });
  const d = distinctness(h, v);
  if (!d.ok) { check(`hero vs villain differ on silhouette, colour and head (seed ${s})`, false, d.differ.join(",")); break; }
  if (s === 29) check("hero vs villain differ on silhouette, colour and head (30 seeds)", true);
}
const fam = castLooks([{ id: "dadu", text: "দাদু" }, { id: "dadi", text: "দাদি" }, { id: "baba", text: "বাবা" }, { id: "ma", text: "মা" }, { id: "kid", text: "ছেলে", age: "child" }], { seed: 5 });
check("a Bangla family is distinct", lookClashes(fam).length === 0, JSON.stringify(lookClashes(fam)));

// ───────────── respect ─────────────
let rel = 0;
const plain = ["a man", "a woman", "an old man", "a grandmother", "a mother", "a father", "a shopkeeper", "a teacher", "a villain", "a boss", "a farmer", "a girl", "a heroine", "a rich woman", "a mother-in-law"];
for (let s = 0; s < 40; s++) for (const t of plain) if (RELIGIOUS(castLook(t, { seed: s, id: `${t}${s}` }))) rel++;
check("religious dress and marks never appear unless the script says (600 people)", rel === 0, `${rel} did`);
check("a hijab the script names is drawn", castLook("a student in a hijab", { seed: 1 }).headwear.id === "hijab");
check("the imam the script names wears a tupi", castLook("the village imam", { seed: 1 }).headwear.id === "tupi");
const vt = castLook("a villain in a tupi with a long beard", { seed: 1, role: "villain" });
check("religious marks never on a villain (rule 8)", !RELIGIOUS(vt) && vt.notes.some((x) => /rule 8/.test(x)), JSON.stringify([vt.headwear.id, vt.face.facialHair]));
const kidV = castLook("an evil child villain with lipstick and a beard", { seed: 1, age: "child" });
check("a child is never a villain, no make-up, no beard (rule 22)", kidV.side !== "bad" && kidV.face.makeup === "none" && kidV.face.facialHair === "clean" && kidV.minor);
let skinDiff = 0;
for (let s = 0; s < 30; s++) if (castLook("the hero", { seed: s, id: "p" }).skin !== castLook("the evil villain", { seed: s, id: "p" }).skin) skinDiff++;
check("skin never depends on the role (rule 9)", skinDiff === 0);
const real = castLook("Shakib Khan, the cricketer", { seed: 1 });
check("a living person is drawn generic, with a note (rule 26)", real.notes.some((x) => /rule 26/.test(x)));
check("a canon character gets an original look (rule 36)", castLook("Feluda the detective", { seed: 1 }).notes.some((x) => /rule 36/.test(x)));
check("a community without a reviewed pack is flagged (rule 49)", castLook("a Chakma weaver", { seed: 1 }).notes.some((x) => /rule 49/.test(x)));
check("an unreviewed world garment only when that culture is asked", castLook("a woman", { seed: 1, era: "feudal_japan", culture: "bd" }).costume.id !== "kimono" && COSTUMES.find((c) => c.id === "kimono")!.status === "draft");

// ───────────── eras ─────────────
for (const [era, y] of [["war71", 1971], ["nostalgia", 1985], ["colonial", 1900], ["medieval_europe", 1200], ["now", 2025]] as const) {
  const l = castLook("a village man", { seed: 4, era });
  const row = COSTUMES.find((c) => c.id === l.costume.id)!;
  check(`era ${era}: the costume belongs to its years`, row.years[0] <= y + 80 && row.years[1] >= y - 80, `${l.costume.id} ${row.years}`);
}

// ───────────── voice agrees with the look ─────────────
let vbad = 0;
for (let s = 0; s < 200; s++) {
  const t = plain[s % plain.length];
  const l = castLook(t, { seed: s, id: `v${s}`, age: ["child", "young", "adult", "old"][s % 4] });
  const p = VOICE_PRESETS[l.voice.preset];
  if (!p || p.gender !== l.gender || (l.age === "child") !== (p.age === "child")) vbad++;
}
check("the voice preset agrees with the look's gender and childhood (200)", vbad === 0, `${vbad} disagree`);
const lg = castLook("a little girl", { seed: 1, age: "child", gender: "female" });
const vc = castVoices([{ id: "g", voice: "grandfather", look: lg }]);
check("castVoices: a preset that contradicts the look is replaced", vc.voices.g.preset === "girl" && vc.notes.some((x) => /does not match the look/.test(x)), vc.voices.g.preset);
check("castVoices: no look, nothing changes", castVoices([{ id: "g", voice: "grandfather" }]).voices.g.preset === "grandfather");

// ───────────── the studio's fallback uses the kit ─────────────
const base = CharacterSchema.parse({ id: "rina", name: "Rina", gender: "female", age: "young" });
const slot = "#2f7fbf";
const kitL = castLook("a college student", { seed: 3, id: "rina", gender: "female", age: "young" });
const fin = finishCharacter(base, 1, 0, { clothes: ["#d64545", slot, "#f2c81e"], bottoms: ["#3b3f52"], accent: "#ef7d22" } as never, kitL);
const reread = CharacterSchema.safeParse(fin.character);
check("studio: a kit look survives the reel schema", reread.success && !!reread.data.look2);
check("studio: painted in the palette slot", fin.character.topColor === slot && (fin.character.look2?.top.color === slot || fin.character.look2?.bottom?.color === slot));
const wc = withColour(kitL, "#8455c7");
check("withColour repaints the main garment", wc.colour === "#8455c7" && valid(wc));
check("old fields are in the reel's vocabularies", CharacterSchema.safeParse({ ...base, ...oldFields(kitL) }).success);

console.log(`check:look  ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
