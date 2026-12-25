/**
 * Checks what is on things and which part of them moves (docs/ENGINE_CAPABILITIES.md 6, 7, 8, 11), with no AI:
 *  - moving parts: a fan's odd blade goes on when the others stop, a handle is on one side of a door, drawers and lids open;
 *  - pictures: a photo has the cast in it, a map what the words name, a painting comes out of its paper, a TV shows its room;
 *  - designed beings look like what they are called; any object by its words is a shape of its own kind and never a box;
 *  - a designer that fails leaves a well-made thing, not a parcel.
 *   npm run check:things
 */
import { movedThing, readMove, stateAt, turnedBy } from "../src/remotion/prop/moving";
import { doorParts, fanParts, madeFor, plainShape } from "../src/remotion/prop/made";
import { TV_SHOW, pictureThing } from "../src/remotion/prop/picture";
import { readPicture } from "../src/remotion/prop/readpicture";
import { addDetails, decalFrom, itemsFrom, pictureKindOf, readyMade } from "../src/lib/studio/details";
import { designThings } from "../src/lib/studio/things";
import { BuildSchema } from "../src/remotion/stage/design";
import { boxBuild } from "../src/lib/studio/builds";
import { castApart, compareRecipes, creatureRecipe, madeOf, objectRecipe, readRecipe } from "../src/remotion/recipe";
import { ThingSchema, type SceneTimeline, type Thing } from "../src/remotion/schema";
import type { Staging } from "../src/remotion/stage/types";
import { SAMPLE_TIMELINES } from "../src/remotion/samples";

let failed = 0; const ok = (c: unknown, what: string) => { console.log(`${c ? "ok  " : "FAIL"} ${what}`); if (!c) failed++; };
const thing = (id: string, what: string, more: object = {}) => ({ id, what, height: 1, motion: "still", seeThrough: 0, glow: null, voice: "", repeat: null, parts: [], ...more }) as unknown as Thing;

// ───────────── parts that move ─────────────
const FPS = 30, fan = thing("fan", "a ceiling fan", { parts: fanParts(3, true) }), key = [{ f: 60, on: 0 }], at = (f: number) => movedThing(fan, stateAt(key, f, FPS)).parts, blades = fan.parts.map((p, i) => (p.move?.k === "orbit" ? i : -1)).filter((i) => i >= 0), odd = blades.filter((i) => fan.parts[i].move!.own);
const still = (i: number) => Math.abs(at(240)[i].x - at(260)[i].x) + Math.abs(at(240)[i].w - at(260)[i].w) < 0.01;
ok(odd.length === 1 && blades.length === 3, "the story's fan has one blade of its own mind"); ok(blades.every((i) => still(i) === (i !== odd[0])), "switched off, the others stop and the odd one goes on");
ok(!blades.some((i) => JSON.stringify(at(20)[i]) === JSON.stringify(at(24)[i])), "switched on, every blade turns");
const door = thing("door", "a door", { parts: doorParts("#3b74bd") }), knobs = (s: object) => movedThing(door, { on: 1, open: 0, side: 0, run: 0, sec: 0, ...s }).parts.length;
ok(knobs({ side: 1 }) === knobs({}) - 2, "a door has its handle on one side only"); ok(movedThing(door, { on: 1, open: 1, side: 0, run: 0, sec: 0 }).parts.some((p, i) => p.w < door.parts[i].w * 0.7), "and it opens on its hinge");
const chest = madeFor("a chest of drawers")!, box = madeFor("a wooden box with a lid")!; for (const [m, w] of [[chest, "drawer"], [box, "lid"]] as const) { const th = thing("x", w, { parts: m.parts }); ok(JSON.stringify(movedThing(th, { on: 1, open: 1, side: 0, run: 0, sec: 0 }).parts) !== JSON.stringify(movedThing(th, { on: 1, open: 0, side: 0, run: 0, sec: 0 }).parts), `a ${w} opens`); }
ok(madeFor("an old wall clock")!.parts.filter((p) => p.move?.k === "spin").length === 2, "a clock has two hands that go round");
ok(readMove("spin") && !readMove({ k: "explode" }) && !readMove(7) && turnedBy({ k: "swing", x: 0, y: 0, amount: -60 }, fan.parts[0], { on: 1, open: 1, side: 0, run: 0, sec: 0 }).rot === -60, "a model's move is read, and junk is not");

// ───────────── pictures ─────────────
ok(pictureKindOf("a framed old photo of two boys") === "photo" && pictureKindOf("a big faded world map on the wall") === "worldmap" && pictureKindOf("a child's crayon map") === "map" && pictureKindOf("short chalk marks on a wall") === "chalk", "photos, maps and chalk marks are known by their words");
ok([..."an old camera|a photo album|a painted wooden door|a smartphone|a paint brush".split("|")].every((w) => !pictureKindOf(w)), "a camera, an album and a painted door are not pictures");
const L = { skin: "#b97a50", hair: "#d8d4cc", hairStyle: "bald", top: "#7b55a0", bottom: "#33343f", beard: "#d8d4cc" }, cast = [{ id: "karim", name: "করিম", gender: "male", age: "old", look: L }, { id: "jamal", name: "জামাল", gender: "male", age: "adult", look: { ...L, top: "#1fa3a3" } }];
const boys = itemsFrom("two little boys holding a red school bag", cast); ok(boys.length === 2 && boys.every((q) => q.young && q.look && !q.look.beard) && boys.some((q) => q.holds === "bag" && q.holdsColor === "#c8382c") && new Set(boys.map((q) => q.who)).size === 2, "two boys in an old photo are the two brothers of the story, young, with the bag in a hand");
const sheet = itemsFrom("a palm tree, a pond and a red door", []); ok(sheet.length === 3 && sheet.find((q) => q.what === "door")?.color === "#c8382c", "a map has the palm tree, the pond and the red door on it");
const bag = decalFrom("a blue school bag with a yellow fish patch sewn on", []); ok(bag?.items[0]?.what === "fish" && bag.items[0].color === "#e9b92f", "a fish patch is a patch, and yellow"); ok(!!readyMade(thing("p", "a framed photo of a woman")) && !readyMade(thing("b", "a school bag with a fish patch")), "a bag with a fish on it is still a bag");
const junk = [null, 3, "x", {}, { kind: "photo" }, { kind: "hologram", items: [] }, { kind: "photo", items: [null, 4, {}] }]; ok(junk.every((j) => !readPicture(j)), "junk is no picture"); const mended = readPicture({ type: "Oil painting", items: ["house", { who: "Karim", x: "30", size: 9, color: "red" }] }); ok(mended?.kind === "painting" && mended.items.length === 2 && mended.items[1].x === 0.3 && !mended.items[1].color, "a model's picture is mended");
for (const kind of ["photo", "painting", "drawing", "map", "worldmap", "chalk", "writing", "stain", "screen", "patch", "prints"] as const) { const th = pictureThing(thing("p", kind), { kind, items: [{ what: "person", look: L }, { what: "tree" }, { what: "boat" }], back: "", wrapped: "#d9cfb4" }), r = ThingSchema.safeParse(JSON.parse(JSON.stringify(th))); ok(r.success && r.data.parts.length === th.parts.length && r.data.picture?.kind === kind, `a ${kind} (${th.parts.length} parts) is kept as it was made`); }

// ───────────── on a stage: this check's own small story ─────────────
const scene = (shot: string, voiceover = "", more: object = {}) => ({ shot, voiceover, speaker: "", narrated: true, ...more }), empty = (n: number): Staging => ({ seed: 1, sets: [{ place: "room", light: "lit", wall: "#8f6f8a", floor: "#8a5a3c", backdrop: "none", pieces: [{ id: "table", kind: "table", x: 50 }, { id: "tv", kind: "tv", x: 80 }] }], shots: Array.from({ length: n }, () => ({ set: 0, cam: [], actors: { karim: [{ t: 0, at: "@300,1620" }] } })) }) as unknown as Staging;
const reel = (scenes: object[], things: Thing[]) => ({ title: "t", characters: [{ id: "karim", name: "করিম", gender: "male", age: "adult", skin: "#b97a50", hair: "short", hairColor: "#1f1612", topColor: "#c8382c", extras: [] }], things, scenes }) as unknown as SceneTimeline;
const go = (scenes: object[], things: Thing[]) => { const st = empty(scenes.length), r = addDetails(st, reel(scenes, things)); return { ...r, shots: r.staging.shots }; };
const f = go([scene("করিম ফ্যানের দিকে তাকায়।"), scene("করিম সুইচ টিপে ফ্যান বন্ধ করে। তিনটা ডানা থামে।", "", { acts: [{ who: "karim", do: "other", text: "করিম সুইচ টিপে।" }] }), scene("একটা ডানা এখনও ঘুরছে।")], []);
ok(f.shots[0].lays?.some((l) => l.hung) && f.shots[1].setKeys?.some((k) => k.on === 0) && f.things.find((x) => x.id === "storyfan")?.parts.some((p) => p.move?.own), "a fan the words speak of hangs there, and one blade goes on after the switch");
const e = go([scene("The corner of an envelope sticks out from under the jar.")], [thing("jar", "a pickle jar", { height: 0.26 }), thing("letter", "a brown envelope", { height: 0.18 })]); ok(!e.shots[0].lays?.length, "nothing lies under a jar that is not there");
const est = empty(1); est.shots[0].lays = [{ t: 0, thing: "jar", at: "table" }] as never; const e2 = addDetails(est, reel([scene("The corner of an envelope sticks out from under the jar.")], [thing("jar", "a pickle jar", { height: 0.26 }), thing("letter", "a brown envelope", { height: 0.18 })])); ok(e2.staging.shots[0].lays?.some((l) => l.thing === "letter" && l.below && l.at === "table"), "an envelope's corner sticks out from under the jar");
const w = go([scene("করিম মোড়ানো ছবি হাতে দাঁড়িয়ে।"), scene("আঁকা ছবিতে বেঞ্চে আম্মা আর করিম। দূরে দরজায় একটা মেয়ে।", "", { acts: [{ who: "karim", do: "other", thing: "art", text: "করিম কাগজ ছিঁড়ে ছবিটা দেখে।" }] })], [thing("art", "a framed painting wrapped in old newspaper")]), art = w.things.find((x) => x.id === "art")!;
ok(art.picture?.items.some((q) => q.who === "karim") && art.picture.items.some((q) => q.what === "bench") && art.picture.items.some((q) => q.female), "a painting shows who the words put in it"); ok(art.parts.some((p) => p.move?.k === "peel") && w.shots[1].setKeys?.some((k) => k.piece === "art" && k.open === 1), "and it comes out of its paper when somebody tears it");
const m = go([scene("করিম ম্যাপ দেখে।"), scene("করিম কাগজটা উল্টে দেখে।", "", { acts: [{ who: "karim", do: "other", thing: "map", text: "করিম কাগজটা উল্টে দেখে।" }] })], [thing("map", "a child's crayon map with a pond and a red door")]); ok(m.shots[1].setKeys?.some((k) => k.piece === "map" && k.side === 1) && m.things.find((x) => x.id === "map")!.parts.some((p) => p.move?.k === "show"), "a sheet is turned over, and there is writing on its back");
const tv = go([scene("টিভির ভেতরে এই ঘরটাই দেখা যাচ্ছে!")], []), shown = tv.things.find((x) => x.id === "onscreen"); ok(shown?.picture?.indoors?.wall === "#8f6f8a" && shown.picture.items.some((q) => q.who === "karim") && tv.staging.sets[0].pieces.find((p) => p.kind === "tv")?.thing === "onscreen", "a TV that shows this very room shows its walls and whoever is in it");
const d = go([scene("দরজার এপাশে কোনো হাতল নেই।")], [thing("door", "a blue wooden door", { parts: doorParts("#3b74bd") })]); ok(d.shots[0].setKeys?.some((k) => k.piece === "door" && k.side === 1), "a door seen from the side without a handle has none");
const p = go([scene("ধুলায় জুতার ছাপ দেখে করিম।")], []); ok(p.shots[0].lays?.some((l) => p.things.find((x) => x.id === l.thing)?.picture?.kind === "prints"), "shoe prints lie in the dust");
const plain = go([scene("করিম চা খায়।")], [thing("cup", "a tea cup")]); ok(!plain.shots[0].lays?.length && !plain.shots[0].setKeys?.length && plain.things.length === 1, "a story with none of this is left as it was");
ok(SAMPLE_TIMELINES.retro3d.staging!.sets[0].pieces.some((q: { id?: string }) => q.id === "tv") && TV_SHOW.parts.length > 4, "the retro sample has its TV in the room; a TV with nothing to show is not blank");

// ───────────── beings ─────────────
const witch = creatureRecipe("a tiny old witch with a huge silver bun and glowing eyes", 2)!; ok(witch.hair.style === "bun" && witch.hair.volume > 1.5 && witch.face.nose.kind === "hook" && witch.torso.hunch > 0.5, "a witch has her bun, her hooked nose and her bent back");
const fox = creatureRecipe("a fox with small round spectacles", 2)!; ok(fox.face.eyes.glasses === "round" && fox.face.eyes.size > 0.25 && fox.plan === "biped", "a fox with spectacles wears them where they are seen, and has hands");
const post = creatureRecipe("an old turtle with a khaki postman cap and a letter bag", 2)!; ok(post.extras.some((x) => x.kind === "shell") && post.garments.some((g) => g.color === "#b59a5a") && post.carried.some((c) => /satchel/.test(c.what)), "a turtle postman has his shell, his khaki cap and his satchel");
const rain = madeOf(readRecipe({ plan: "biped", garments: [{ what: "shirt" }] })!, "a woman made of falling raindrops"); ok(rain.extras.some((x) => x.parts.length > 8) && !rain.garments.some((g) => g.what === "shirt"), "a woman made of raindrops is water, with drops about her");
const man = readRecipe({ plan: "biped", garments: [{ what: "shirt" }] })!; ok(madeOf(man, "a man who sells water") === man && madeOf(man, "a man made of money") === man, "and a man who sells water is a man");
const pot = objectRecipe("a talking tin kettle"); ok(["spout", "handle", "lid"].every((k) => pot.extras.some((x) => x.kind === k)) && pot.arms.count === 2 && pot.colors.skin === "#aab6c4", "a talking kettle has a spout, a handle, a lid, hands, and is tin");
const again = castApart([{ id: "a", recipe: man }], { known: [man] }).get("a")!; ok(again.changed.length > 0 && compareRecipes(man, again.recipe).ok, "nobody new looks like somebody of the customer's last reels");

// ───────────── any object ─────────────
const WORDS = "telescope|microscope|snow globe|compass|hourglass|trophy|passport|robot vacuum|gramophone|blue feather|whistle|birdcage|stamp album|toy windmill|music box|crystal ball|treasure chest|chest of drawers|wooden box with a lid|astronaut helmet|silver amulet|time machine|magic potion|old scroll|golden crown|war hammer|teddy bear|glowing stone|woollen blanket|bamboo flute|strange gadget".split("|");
const parcel = (q: { parts: { shape: string }[] }) => q.parts.length < 4; const bad = WORDS.filter((x) => { const s = plainShape(`a ${x}`); return parcel(s) || s.height < 0.1 || s.height > 1.2 || !ThingSchema.safeParse(thing("x", x, { parts: s.parts })).success || s.parts.some((q) => q.x - q.w / 2 < -25 || q.x + q.w / 2 > 125 || q.y > 112); });
ok(!bad.length, `${WORDS.length} objects the library lacks have a shape, a size and a grip of their own${bad.length ? `; not ${bad.join(", ")}` : ""}`);
ok(plainShape("a quizzlewump").kind === "none" && plainShape("a stone lion").kind === "none" && plainShape("a stone statue").kind === "statue" && plainShape("a box of old toys").kind === "box with a lid" && plainShape("a red hammer").parts.some((q) => q.color === "#c8382c"), "the kind is read from the thing itself and not from what it is made of, its colour from its words, and what nobody knows is left out");
for (const what of ["water barrel", "stone statue", "strange machine", "vegetable cart", "potted plant"]) { const b = boxBuild({ id: "x", what, use: "decor", size: "medium", usedBy: [] } as never, { accent: "#c8743c", clothes: [] } as never); ok(BuildSchema.safeParse(b).success && b.parts.length > 3 && !b.parts.some((q) => q.label), `a ${what} nobody could design is not a labelled box`); }
void (async () => {
  const quiet = console.info, warn = console.warn; console.info = () => {}; console.warn = () => {};
  const listed = ["a brass telescope", "a purple quizzlewump", "a framed photo of a woman", "an old tin kettle", "a jade amulet"].map((x, i) => thing(`t${i}`, x)), fail = (async () => { throw new Error("no model"); }) as never;
  const r = await (designThings as unknown as (...a: unknown[]) => Promise<{ things: Thing[] }>)(fail, { ...reel([scene("x")], listed), template: "clay" }, listed.map((x) => x.id), new Set()).catch((x: Error) => { console.log(x.message); return { things: [] as Thing[] }; }); console.info = quiet; console.warn = warn;
  ok(r.things.length === 5 && r.things.every((x) => x.prop || x.parts.length > 3 || /quizzlewump/.test(x.what) && x.parts.every((q) => q.w <= 1)), `a designer who fails leaves well-made things (${r.things.map((x) => x.parts.length || "library").join(", ")})`);
  console.log(failed ? `\n${failed} FAILED` : "\nall ok"); process.exit(failed ? 1 : 0);
})();
