/**
 * Checks the creature system (src/remotion/creature, MASTER item 34) without a browser:
 *  - the catalogue: the Bangla-first species are there, ids unique, Bangla names, every plan and the ghost pack;
 *  - every species poses in every gait it has, in every 2D style, for several seeds and frames: finite marks,
 *    deterministic, and drawable to SVG in the three pens;
 *  - seeds vary a species (signatures differ); words in English and Bangla find the right creature, with the traps
 *    (কাকু is an uncle, a cricket bat is not a bat, জিনিস is not a jinn); junk never throws;
 *  - tone and safety: a comic ghost is friendly, a tense one eerie, a minor keeps it friendly; sacred beings are not
 *    drawn from the kit; teeth are never red;
 *  - mouths lip-sync from a line; sockets (ride, feet, lap, neck) exist and land; swarms are deterministic per
 *    frame; herds walk their path in order.
 *   npm run check:creatures   (or: npx tsx scripts/check-creatures.ts)
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beastOf } from "../src/lib/studio/beasts";
import { CreatureDraw, HerdDraw, SPECIES, SwarmDraw, creatureFor, creatureSocket, herdAt, matchCreature, mouthAt, placeBy, poseCreature, swarmAt, type CreatureFrame } from "../src/remotion/creature";

let failed = 0;
const ok = (cond: unknown, what: string) => { console.log(`${cond ? "ok  " : "FAIL"} ${what}`); if (!cond) failed++; };
const noThrow = (what: string, fn: () => unknown) => { try { fn(); ok(true, what); } catch (e) { ok(false, `${what} (threw ${(e as Error).message})`); } };
const STYLES = ["plain", "lightShadow", "notebookDoodle"];

// ───────────── 1. catalogue ─────────────
ok(SPECIES.length >= 40, `at least 40 species (${SPECIES.length})`);
ok(new Set(SPECIES.map((s) => s.id)).size === SPECIES.length, "species ids are unique");
ok(SPECIES.every((s) => /[ঀ-৿]/.test(s.name.bn)), "every species has a Bangla name");
const want = ["cow", "goat", "dog", "cat", "tiger", "elephant", "horse", "buffalo", "deer", "fox", "mouse", "crow", "myna", "doel", "owl", "kingfisher", "hen", "duck", "pigeon", "bat", "dragon", "rui", "ilish", "dolphin", "crocodile", "snake", "worm", "bee", "butterfly", "mosquito", "ant", "firefly", "robot", "sheet_ghost", "tree_ghost", "fish_ghost", "wisp"];
const missing = want.filter((id) => !SPECIES.some((s) => s.id === id));
ok(!missing.length, `the task's species are all there${missing.length ? `; missing ${missing.join(", ")}` : ""}`);
ok(["Q4", "BW", "FS", "IN", "RB", "GH"].every((p) => SPECIES.some((s) => s.plan === p)), "all six body plans are used");
ok(SPECIES.every((s) => s.gaits.includes(s.gait)), "every default gait is one the species has");
ok(["cow", "goat", "dog", "cat", "tiger", "elephant", "horse", "buffalo", "deer", "fox", "mouse"].every((id) => ["walk", "trot", "run", "sit", "lie"].every((g) => SPECIES.find((s) => s.id === id)!.gaits.includes(g as never) || id === "elephant")), "four-legged animals walk, trot, run, sit and lie");
ok(["crow", "myna", "doel", "owl", "kingfisher", "hen", "duck", "pigeon"].every((id) => ["flap", "glide", "hop", "peck"].every((g) => SPECIES.find((s) => s.id === id)!.gaits.includes(g as never))), "birds flap, glide, hop and peck");
ok(["rui", "ilish", "dolphin"].every((id) => SPECIES.find((s) => s.id === id)!.gaits.includes("swim")) && SPECIES.find((s) => s.id === "snake")!.gaits.includes("slither"), "fish swim, snakes slither");

// ───────────── 2. every species poses and draws ─────────────
const finite = (fr: CreatureFrame) => [...fr.prims, ...fr.under].every((m) => typeof m.d === "string" && !/NaN|Infinity|undefined/.test(m.d) && (!m.clip || !/NaN|Infinity/.test(m.clip)) && (!m.tf || !/NaN/.test(m.tf))) && Object.values(fr.sockets).every((s) => s && Number.isFinite(s.x) && Number.isFinite(s.y));
const broken: string[] = [], empty: string[] = [], nondet: string[] = [];
for (const sp of SPECIES) for (const seed of [0, 3, 42]) for (const style of STYLES) {
  const plan = creatureFor(sp.id, { seed, style });
  if (plan.id !== sp.id) broken.push(`${sp.id} came back as ${plan.id}`);
  for (const g of plan.gaits) for (const frame of [0, 7, 23, 61]) {
    try {
      const fr = poseCreature(plan, { frame, gait: g, talk: frame % 2 ? 0.7 : 0, mood: frame === 23 ? "angry" : "neutral" });
      if (!finite(fr)) broken.push(`${sp.id}#${seed} ${g} f${frame}`);
      if (!fr.prims.length) empty.push(`${sp.id} ${g}`);
      if (seed === 3 && style === "plain" && frame === 23 && JSON.stringify(poseCreature(plan, { frame, gait: g, talk: 0.7, mood: "angry" }).prims) !== JSON.stringify(poseCreature(creatureFor(sp.id, { seed, style }), { frame, gait: g, talk: 0.7, mood: "angry" }).prims)) nondet.push(`${sp.id} ${g}`);
    } catch (e) { broken.push(`${sp.id} ${g} threw ${(e as Error).message}`); }
  }
}
ok(!broken.length, `every species poses with finite marks (3 seeds × 3 styles × every gait × 4 frames)${broken.length ? `; ${broken.slice(0, 5).join(" | ")}` : ""}`);
ok(!empty.length, `every pose draws something${empty.length ? `; ${empty.slice(0, 5).join(" | ")}` : ""}`);
ok(!nondet.length, `posing is deterministic${nondet.length ? `; ${nondet.slice(0, 5).join(" | ")}` : ""}`);
const svgBad: string[] = [];
for (const sp of SPECIES) for (const style of STYLES) {
  try { const html = renderToStaticMarkup(React.createElement("svg", {}, React.createElement(CreatureDraw, { plan: creatureFor(sp.id, { seed: 5, style }), frame: 12, talk: 0.5, uid: `${sp.id}${style}` }))); if (html.length < 200 || /NaN/.test(html)) svgBad.push(`${sp.id}/${style}`); }
  catch (e) { svgBad.push(`${sp.id}/${style} threw ${(e as Error).message}`); }
}
ok(!svgBad.length, `every species draws to SVG in the three pens${svgBad.length ? `; ${svgBad.slice(0, 5).join(" | ")}` : ""}`);
ok(creatureFor("cow", { style: "retro3d" }).notes.some((n) => /3D style/.test(n)), "a 3D style is told it builds the animal itself");

// ───────────── 3. variation ─────────────
const varies = SPECIES.filter((s) => new Set([1, 2, 3, 4, 5, 6].map((seed) => creatureFor(s.id, { seed }).signature)).size < 4).map((s) => s.id);
ok(!varies.length, `six seeds give at least four different looks of every species${varies.length ? `; too alike: ${varies.join(", ")}` : ""}`);
ok(creatureFor("cow", { seed: 9 }).signature === creatureFor("cow", { seed: 9 }).signature, "the same seed gives the same cow");
ok(creatureFor("goat", { seed: "reel-abc" }).seed === creatureFor("goat", { seed: "reel-abc" }).seed, "a string seed is hashed the same way");
const kid = creatureFor("ছাগলছানা", { seed: 1 }), adult = creatureFor("ছাগল", { seed: 1 });
ok(kid.id === "goat" && kid.look.rig === "q4" && adult.look.rig === "q4" && kid.look.young && kid.look.bodyL < adult.look.bodyL, "a goat kid (ছাগলছানা) is a smaller, young goat");
ok(creatureFor("a huge elephant", { seed: 1 }).w > creatureFor("elephant", { seed: 1 }).w, "size words scale it");
const black = creatureFor("কালো ছাগল", { seed: 4 });
ok(black.look.rig === "q4" && black.look.main === "#2b2b33", "a colour word (কালো) tints it");

// ───────────── 4. words ─────────────
const words: [string, string | null][] = [
  ["গরু", "cow"], ["a white cow", "cow"], ["বাছুর", "cow"], ["কাকটা", "crow"], ["কাকগুলো", "crow"], ["কাকু", null], ["কাকা এসেছে", null], ["দোয়েল পাখি", "doel"], ["ইলিশ মাছ", "ilish"],
  ["মাছ", "rui"], ["puppy", "dog"], ["বিড়ালছানা", "cat"], ["গোখরা সাপ", "snake"], ["a red robot", "robot"], ["robot dog", "robot_dog"], ["petni", "tree_ghost"], ["পেত্নী", "tree_ghost"],
  ["মেছো ভূত", "fish_ghost"], ["ভূত", "sheet_ghost"], ["আলেয়া", "wisp"], ["মৌমাছি", "bee"], ["জোনাকি", "firefly"], ["a cricket bat", null], ["বাদুড়", "bat"], ["the bat flew out of the cave", "bat"],
  ["শিয়াল", "jackal"], ["হাতি", "elephant"], ["মহিষ", "buffalo"], ["ঘোড়া", "horse"], ["হরিণ", "deer"], ["ইঁদুর", "mouse"], ["কুমির", "crocodile"], ["প্রজাপতি", "butterfly"], ["মশা", "mosquito"], ["পিঁপড়া", "ant"],
  ["হাঁস", "duck"], ["মুরগি", "hen"], ["কবুতর", "pigeon"], ["পেঁচা", "owl"], ["মাছরাঙা", "kingfisher"], ["বাঘ", "tiger"], ["শুশুক", "dolphin"], ["কেঁচো", "worm"], ["baby dragon", "dragon"], ["জিনিস", null], ["education", null],
];
const wrong = words.filter(([w, id]) => matchCreature(w).id !== id).map(([w, id]) => `${w} → ${matchCreature(w).id} (want ${id})`);
ok(!wrong.length, `words in English and Bangla find the right creature (${words.length})${wrong.length ? `; ${wrong.join(" | ")}` : ""}`);
noThrow("junk never throws", () => { for (const j of [undefined, null, 42, {}, [], "", "   ", "💥💥", "x".repeat(5000), NaN]) { const p = creatureFor(j as never, { seed: NaN, style: 7 as never, size: "huge" as never, tint: "nope", era: {} as never, gait: 3 as never } as never); poseCreature(p, { frame: NaN, gait: "nonsense", talk: Infinity }); } poseCreature(null as never, { frame: 1 }); });
const unknown = creatureFor("unicorn", { seed: 1 });
ok(unknown.matched === "fallback" && unknown.notes.length > 0 && unknown.id === "critter", "an unknown creature gives a critter with a note");

// ───────────── 5. tone and safety ─────────────
ok(creatureFor("ghost", { tone: "comic" }).spooky === 0, "a comic ghost is friendly");
ok(creatureFor("ghost", { tone: "tense", intensity: 3 }).spooky > 0.55, "a tense intensity-3 ghost is eerie");
ok(creatureFor("ghost", { tone: "tense", intensity: 3, minor: true }).spooky <= 0.3, "a minor on screen keeps it friendly");
ok(creatureFor("a cow", { tone: "tense", intensity: 3 }).spooky <= 0.5, "a cow never turns eerie");
const jinn = creatureFor("জ্বীন", { seed: 1 });
ok(jinn.matched === "fallback" && jinn.notes.some((n) => /sacred|religious/.test(n)), "a jinn is not drawn from the kit (noted)");
ok(creatureFor("মামদো ভূত").notes.some((n) => /no faith or community markers/.test(n)), "a faith-marked ghost type is drawn generic (noted)");
const redTeeth: string[] = [];
for (const id of ["tiger", "crocodile", "dog", "fox", "fish_ghost"]) for (const tone of ["comic", "tense"]) {
  const p = creatureFor(id, { tone, intensity: 3 });
  const fr = poseCreature(p, { frame: 5, talk: 1, mood: "angry", gait: p.gait });
  for (const m of fr.prims) if (m.fill && /^#(?:[c-f][0-9a-f])(?:[0-3][0-9a-f]){2}$/i.test(m.fill) && m.role === "detail" && /Q/.test(m.d) && m.ink === 0.5) redTeeth.push(`${id}:${m.fill}`);
}
ok(!redTeeth.length, `teeth are never red${redTeeth.length ? `; ${redTeeth.join(", ")}` : ""}`);

// ───────────── 6. mouths ─────────────
const line = "আমি মাছ খাব";
ok(mouthAt(line, 0).open === 0 && mouthAt(line, 99).open === 0, "the mouth is shut before and after the line");
const opens = Array.from({ length: 40 }, (_, i) => mouthAt(line, i * 0.03).open);
ok(Math.max(...opens) > 0.5 && opens.filter((o) => o < 0.1).length > 3, "it opens and closes across the syllables");
ok(mouthAt("o", 0.09).shape === "O" && mouthAt("ki", 0.09).shape === "E" && mouthAt("আ", 0.09).shape === "A", "the vowel picks the shape");
const talking = renderToStaticMarkup(React.createElement("svg", {}, React.createElement(CreatureDraw, { plan: creatureFor("dog"), frame: 4, speech: { text: line, start: 0 } })));
const quiet = renderToStaticMarkup(React.createElement("svg", {}, React.createElement(CreatureDraw, { plan: creatureFor("dog"), frame: 4 })));
ok(talking !== quiet, "speech moves the mouth in the drawing");

// ───────────── 7. sockets ─────────────
ok(["horse", "elephant", "buffalo"].every((id) => { const s = creatureSocket(creatureFor(id), "ride"); return !!s && s.y < -150; }), "horse, elephant and buffalo have a rider seat on the back");
ok(["crow", "myna", "parrot"].every((id) => { const s = creatureSocket(creatureFor(id), "feet"); return !!s && Math.abs(s.x) < 1 && Math.abs(s.y) < 1; }), "a bird's feet are at its origin (put them on a shoulder)");
ok(!!creatureSocket(creatureFor("cat"), "lap", { gait: "lie" }) && !!creatureSocket(creatureFor("goat"), "neck") && !!creatureSocket(creatureFor("hen"), "hold"), "a cat has a lap socket, a goat a neck, a hen a hold");
const pl = placeBy(creatureFor("crow"), "feet", { x: 400, y: 300 }, { scale: 0.5 });
ok(Math.abs(pl.x - 400) < 1 && Math.abs(pl.y - 300) < 1, "placeBy puts a bird's feet on the point");
const walkA = creatureSocket(creatureFor("horse"), "ride", { frame: 0, gait: "run" })!, walkB = creatureSocket(creatureFor("horse"), "ride", { frame: 5, gait: "run" })!;
ok(walkA.y !== walkB.y, "the rider seat moves with the gallop");
ok(creatureSocket(creatureFor("horse"), "ride", { x: 100, flip: true, scale: 2 })!.x !== creatureSocket(creatureFor("horse"), "ride", { x: 100, scale: 2 })!.x, "sockets flip with the creature");

// ───────────── 8. swarms and herds ─────────────
const spec = { kind: "birds", seed: 11, count: 20, area: { x: 100, y: 100, w: 800, h: 400 } };
const late = JSON.stringify(swarmAt({ ...spec, seed: 12 }, 150));
for (let fr = 0; fr <= 150; fr += 7) swarmAt({ ...spec, seed: 12 }, fr);
ok(JSON.stringify(swarmAt({ ...spec, seed: 12 }, 150)) === late, "a swarm frame is the same whatever order frames are rendered in");
const ag = swarmAt(spec, 90);
ok(ag.length === 20 && ag.every((a) => Number.isFinite(a.x) && a.x > -200 && a.x < 1200 && a.y > -200 && a.y < 800), "a swarm keeps its members near its area");
const spread = (a: ReturnType<typeof swarmAt>) => Math.max(...a.map((q) => q.x)) - Math.min(...a.map((q) => q.x));
ok(spread(swarmAt({ kind: "bees", seed: 3 }, 60)) < spread(swarmAt({ kind: "birds", seed: 3, area: { x: 0, y: 0, w: 1080, h: 600 } }, 60)) * 1.5, "bees stay tighter than birds");
const pathed = swarmAt({ kind: "fish", seed: 2, path: [{ x: 0, y: 300 }, { x: 1000, y: 300 }], dur: 5 }, 150);
ok(pathed.reduce((s, a) => s + a.x, 0) / pathed.length > 500, "a shoal follows its path");
const fled = swarmAt({ kind: "birds", seed: 4, flee: { x: 540, y: 300, t: 1 }, area: { x: 340, y: 200, w: 400, h: 200 } }, 90);
const near = (a: ReturnType<typeof swarmAt>) => a.reduce((s, q) => s + Math.hypot(q.x - 540, q.y - 300), 0) / a.length;
ok(near(fled) > near(swarmAt({ kind: "birds", seed: 4, area: { x: 340, y: 200, w: 400, h: 200 } }, 90)), "a flock scatters from a flee point");
noThrow("a bad swarm spec never throws", () => { swarmAt({ kind: 5 as never, count: -3, area: { x: NaN, y: 0, w: 0, h: 0 } }, NaN); swarmAt(null as never, 10); });
const herd = { species: "cow", count: 4, seed: 3, path: [{ x: 0, y: 500 }, { x: 1080, y: 520 }], speed: 80, pauses: false, scale: 0.4 };
const h1 = herdAt(herd, 90), h2 = herdAt(herd, 180);
ok(h1.length === 4 && h1[0].x > h1[1].x - 1 && h2[0].x > h1[0].x, "a herd walks its path, the leader first");
ok(new Set(h1.map((m) => m.plan.signature)).size >= 3, "each cow in the herd is its own cow");
const ducks = herdAt({ species: "duck", count: 5, seed: 2, young: true, path: [{ x: 0, y: 400 }, { x: 1080, y: 400 }], lane: 0 }, 300);
ok(ducks.slice(1).every((d) => d.plan.look.rig === "bw" && ducks[0].plan.look.rig === "bw" && d.plan.look.bodyR < ducks[0].plan.look.bodyR) && ducks.every((d) => Math.abs(d.y - 400) < 1), "ducklings follow their mother in a line");
ok(herdAt({ ...herd, path: [{ x: 1080, y: 500 }, { x: 0, y: 500 }] }, 60)[0].face === -1, "a herd walking left faces left");
noThrow("swarms and herds draw to SVG", () => { for (const st of STYLES) { renderToStaticMarkup(React.createElement("svg", {}, React.createElement(SwarmDraw, { spec: { kind: "fireflies", seed: 1 }, frame: 30, style: st }), React.createElement(HerdDraw, { spec: herd, frame: 60, style: st }))); } });

// who owns, rides, sells or walks an animal is a person; an animal somebody owns is an animal
for (const [id, what, animal] of [["farmer","farmer, the cow's owner",false],["farmer","the cow's owner",false],["owner","owner of the cow",false],["karim","adult man, the goat's owner",false],["walker","dog walker",false],["rider","horse rider",false],["seller","bird seller",false],["vet","vet who heals the dog",false],["friend","the elephant's friend, a boy",false],["mahout","elephant's mahout",false],["cow","the farmer's cow",true],["dog","the shopkeeper's dog",true],["fox","fox in a shawl",true],["dino","baby dinosaur boy",true],["crow","a crow, the old woman's enemy",true],["cub","the lion's cub",true],["calf","the cow's calf",true],["kid","the goat's kid",true],["puppy","the dog's puppy",true]] as [string, string, boolean][]) ok(!!beastOf({ id, what }) === animal, `${what}: ${animal ? "an animal" : "a person"}`);

console.log(failed ? `\n${failed} check(s) FAILED` : "\nall creature checks passed");
process.exit(failed ? 1 : 0);
