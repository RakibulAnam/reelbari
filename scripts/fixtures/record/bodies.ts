/** HOW A BODY IS, BY THE SENTENCE (src/lib/story/poses.ts): every rule on a small record, with what must be so and what must be left alone, in English and in Bangla. */
import { posed } from "../../../src/lib/story/poses";
import * as W from "../../../src/lib/story/rules";
import type { Deed, Is, Rec } from "../../../src/lib/story/types";

type Row = { s?: number; at?: string; d: (Partial<Deed> & { who: string; do: string })[]; world?: { what: string; word: string }[] };
const rec = (cast: Record<string, string>, places: Record<string, string>, tell: string[], beats: Row[], o: { start?: Record<string, Is>; things?: Record<string, string> } = {}): Rec => ({
  cast: Object.entries(cast).map(([id, what]) => ({ id, what })), places: Object.entries(places).map(([id, w]) => { const [what, has] = w.split("|"); return { id, what: what.replace(/^in /, ""), in: /^in /.test(what), has: has ? has.split(" ") : [] }; }),
  start: { ...Object.fromEntries(Object.keys(cast).map((c) => [c, { pose: "stand" }])), ...o.start }, things: o.things ?? {}, looks: {}, sentences: tell.map((text, i) => ({ n: i + 1, text, scene: i })),
  beats: beats.map((b, i) => ({ s: b.s ?? i + 1, place: b.at ?? Object.keys(places)[0], deeds: b.d.map((d) => ({ word: "", ...d })), ...(b.world ? { world: b.world } : {}) })),
} as unknown as Rec);
const end = (r: Rec, who: string, b: number): Is | undefined => { let is: Is | undefined = r.start[who]; r.beats.slice(0, b).forEach((q) => q.deeds.forEach((d) => { const t = d.then?.[who]; if (t && typeof t !== "string") is = t; if (d.who === who && d.end) is = d.end; })); return is; };
const stand: Is = { pose: "stand" };

/** name, whether it holds */
export function bodyRules(): [string, boolean][] {
  const out: [string, boolean][] = [], ok = (n: string, v: unknown) => out.push([n, !!v]);
  // ── the words, both languages, and the ones that only look like them
  const says = (n: string, f: (t: string) => boolean, yes: string[], no: string[]) => { for (const t of yes) ok(`${n}: "${t}"`, f(t)); for (const t of no) ok(`${n}, not: "${t}"`, !f(t)); };
  says("asleep", W.asleepIn, ["a sleeping snake", "is fast asleep", "snores by the fire", "ঘুমন্ত সাপ", "কুকুরটা ঘুমিয়ে আছে", "সে নাক ডাকছে"], ["a tired snake", "সে বসে আছে", "slips on the step"]);
  says("roused", W.rousedIn, ["opens its eyes", "wakes up", "তার চোখ খুলল", "সে জেগে উঠল"], ["opens the door", "দরজা খুলল"]);
  says("clasped", W.claspsIn, ["pulls the child to her chest", "carries him out", "বাচ্চাটাকে বুকে টেনে নিল", "মেয়েটিকে কোলে তুলে নিল"], ["pulls the rope", "দড়ি টানল"]);
  says("mud", W.mudIn, ["falls in the mud", "কাদায় পড়ল"], ["falls on the grass", "ঘাসে পড়ল"]);
  says("turned away", W.turnsAway, ["turns its head away", "turns her back to him", "মুখ ফিরিয়ে নিল"], ["turns the key", "চাবি ঘোরাল"]);
  says("clap", W.clapsIn, ["claps loudly", "রাজা হাততালি দিলেন"], ["claims the crown", "হাত নাড়ল"]);
  says("drift", W.driftsIn, ["floats down the corridor", "নভোচারী ভাসছে"], ["walks down the corridor", "হাঁটছে"]);
  says("ride a wave", W.ridesWave, ["rides the wave", "shoots up out of the foam", "ঢেউয়ের মাথায় উঠল"], ["looks at the wave", "রাস্তায় হাঁটল"]);
  says("coming", W.arrivesIn, ["walks in through the door", "came home", "arrives at the fair", "লোকটা ঘরে ঢুকল", "সে ফিরে এলো"], ["tells the boss", "cuts the hair", "falls asleep", "বসকে বলল", "চুল কাটল"]);
  // ── the same record told in English and in Bangla
  for (const [l, T] of [["en", { sleep: "A sleeping snake lay on the box. It opened its eyes.", carry: "She pulled the child to her chest.", jump: "He jumped into the river.", mud: "He fell in the mud.", clap: "The king clapped.", away: "The peacock turned its head away.", surf: "She paddled out. She shot out of the foam." }], ["bn", { sleep: "একটা ঘুমন্ত সাপ বাক্সে শুয়ে ছিল। তার চোখ খুলল।", carry: "সে বাচ্চাটাকে বুকে টেনে নিল।", jump: "সে নদীতে ঝাঁপ দিল।", mud: "সে কাদায় পড়ল।", clap: "রাজা হাততালি দিলেন।", away: "ময়ূরটা মুখ ফিরিয়ে নিল।", surf: "সে প্যাডেল করে এগোল। সে ফেনা থেকে বেরিয়ে এল।" }]] as const) {
    const n = (t: string) => `${l} ${t}`, two = (t: string) => t.split(/(?<=[.।]) /);
    // asleep: down until the waking word, and still down with open eyes
    let r = posed(rec({ snake: "sleeping snake", mira: "girl" }, { vault: "in stone vault|box" }, two(T.sleep), [{ d: [{ who: "mira", do: "look", to: "snake", end: stand }] }, { d: [{ who: "snake", do: "open", how: "opens its eyes", end: stand }] }], { start: { snake: { pose: "stand", rel: "on", of: "box" } } }));
    ok(n("a sleeper lies where it was put"), r.start.snake.pose === "lie" && r.start.snake.of === "box"); ok(n("open eyes are not feet"), end(r, "snake", 2)?.pose === "lie");
    r = posed(rec({ snake: "green snake", mira: "girl" }, { vault: "in stone vault|box" }, ["The snake waited."], [{ d: [{ who: "mira", do: "look", to: "snake", end: stand }] }], { start: { snake: { pose: "stand" } } })); ok(n("who is awake is left alone"), r.start.snake.pose === "stand");
    // carried needs a carrier
    r = posed(rec({ nurse: "nurse", child: "small child" }, { street: "street" }, [T.carry], [{ d: [{ who: "nurse", do: "pull", to: "child", how: "pulls the child to her chest", word: "", end: stand }] }])); ok(n("who is clasped rides on the one who clasps"), end(r, "child", 1)?.of === "nurse");
    r = posed(rec({ nurse: "nurse", child: "small child" }, { street: "street" }, ["."], [{ d: [{ who: "child", do: "cry", end: { pose: "ride", rel: "on", of: "nurse" } }] }], { start: { nurse: { pose: "gone" } } })); ok(n("without a carrier the plain pose"), end(r, "child", 1)?.pose === "stand");
    // into the water: its own place; a pool in a house stays
    const leap = (what: string, to: string) => posed(rec({ mira: "girl" }, { hall: `in ${what}|${to}`, camp: "forest camp" }, ["She ran.", T.jump], [{ d: [{ who: "mira", do: "run", end: stand }] }, { d: [{ who: "mira", do: "jump", to, end: { pose: "swim", rel: "in", of: to } }] }]));
    r = leap("stone temple hall", "river"); ok(n("no river runs through the hall"), r.beats[1].place !== "hall" && !r.places.find((p) => p.id === "hall")!.has.includes("river") && !r.places.find((p) => p.id === r.beats[1].place)!.in); ok(n("and the run stays in the hall"), r.beats[0].place === "hall");
    r = leap("hall with a swimming pool", "pool"); ok(n("a pool in a house stays there"), r.beats[1].place === "hall");
    // mud: a patch of it, and they lie in it; grass is no mud
    const fall = (how: string) => posed(rec({ goni: "man" }, { road: "village road" }, [T.mud], [{ d: [{ who: "goni", do: "fall", how, end: { pose: "lie" } }] }])); r = fall("falls flat in the mud"); ok(n("who falls into mud lies in it"), end(r, "goni", 1)?.of === "mud-puddle" && r.places[0].has.includes("mud-puddle")); ok(n("on the grass there is no mud"), !fall("falls flat on the grass").places[0].has.length);
    // clapping hands are empty; another deed keeps the drum
    const beat = (how: string) => posed(rec({ king: "king" }, { hall: "in palace hall" }, [T.clap], [{ d: [{ who: "king", do: "other", how, end: stand }] }], { things: { drum: "in king hand" } })).beats[0].deeds[0].then?.drum; if (l === "en") ok(n("only clapping empties the hands"), !beat("nods his head")); ok(n("hands that clap are empty"), beat("claps his hands") === "on ground");
    r = posed(rec({ king: "king", peacock: "peacock" }, { hall: "in palace hall" }, [T.away], [{ d: [{ who: "peacock", do: "other", how: "turns its head away", move: { by: "head", path: "turn" } as never, end: stand }] }])); ok(n("who turns away turns"), r.beats[0].deeds[0].do === "turn" && !r.beats[0].deeds[0].move && r.beats[0].deeds[0].to === "king");
    // on the board, on the water; a blackboard is none
    const surf = (thing: string) => posed(rec({ mira: "girl" }, { beach: "sandy beach by the sea" }, two(T.surf), [{ d: [{ who: "mira", do: "row", to: thing, how: `paddles the ${thing} out`, end: { pose: "gone" } }] }, { d: [{ who: "mira", do: "jump", how: "shoots up out of the foam", end: { pose: "swim" } }] }], { things: { [thing]: "in mira hand" } }));
    r = surf("surfboard"); ok(n("paddling is on the belly on the water"), end(r, "mira", 1)?.pose === "swim" && end(r, "mira", 1)?.of === "surf" && r.beats[0].place === "surf"); ok(n("out of the foam is up on the board"), end(r, "mira", 2)?.pose === "float"); ok(n("the board is under them, not in the hand"), r.beats[0].deeds.some((d) => d.then?.surfboard === "gone"));
    r = posed(rec({ mira: "girl" }, { school: "in classroom" }, ["."], [{ d: [{ who: "mira", do: "write", to: "board", how: "writes on the board", end: stand }] }], { things: { board: "in place" } })); ok(n("a school board is no surfboard"), r.beats[0].place === "school");
    // weightless: in space, not in the bath
    const float = (what: string) => posed(rec({ hale: "commander" }, { cabin: `in ${what}` }, ["."], [{ d: [{ who: "hale", do: "go", how: "floats down the corridor", end: { pose: "float" } }] }])).places[0].what; ok(n("in a spaceship nothing has weight"), /weightless/.test(float("rocket cabin"))); ok(n("in a bath there is weight"), !/weightless/.test(float("bathroom with a bath of water")));
    // whoever the first sentence is about is there from the first picture, unless it tells of them coming
    const N2 = l === "en" ? { tell: "I told my boss I was sick.", in: "The boss came in.", nap: "The cook fell asleep in the pot." } : { tell: "আমি বসকে বললাম আমি অসুস্থ।", in: "বস ঘরে ঢুকল।", nap: "রাঁধুনি হাঁড়িতে ঘুমিয়ে পড়ল।" };
    const opens = (text: string, d: Partial<Deed> & { do: string }, made = false) => posed(rec({ mira: "woman" }, { room: "in office" }, [text], [{ d: [...(made ? [{ who: "mira", do: "come", made: true, end: stand } as never] : []), { who: "mira", ...d }] }], { start: { mira: { pose: "gone" } } }));
    r = opens(N2.tell, { do: "other", how: "tells the boss", end: { pose: "gone" } }); ok(n("the first sentence has its person"), r.start.mira.pose === "stand" && end(r, "mira", 1)?.pose === "stand");
    r = opens(N2.tell, { do: "look", how: "looks at the boss", end: stand }, true); ok(n("a made arrival goes"), r.start.mira.pose === "stand" && !r.beats[0].deeds.some((d) => d.do === "come"));
    r = opens(N2.in, { do: "come", how: "comes in", end: stand }); ok(n("who comes in is not there before"), r.start.mira.pose === "gone");
    r = opens(N2.tell, { do: "leave", how: "leaves", end: { pose: "gone" } }); ok(n("who leaves still leaves"), end(r, "mira", 1)?.pose === "gone");
    // to fall asleep is no fall
    r = posed(rec({ cook: "cook" }, { kitchen: "in kitchen|pot" }, [N2.nap], [{ d: [{ who: "cook", do: "fall", how: "falls asleep in the pot", to: "pot", end: { pose: "lie", rel: "in", of: "pot" } }] }])); ok(n("falling asleep knocks nothing over"), r.beats[0].deeds.every((d) => d.do !== "fall") && end(r, "cook", 1)?.pose === "sit");
    r = posed(rec({ cook: "cook" }, { kitchen: "in kitchen|pot" }, ["."], [{ d: [{ who: "cook", do: "fall", how: "falls over the pot", to: "pot", end: { pose: "lie" } }] }])); ok(n("a real fall stays one"), r.beats[0].deeds.some((d) => d.do === "fall"));
    // without weight a thing that floats off hangs in the air until it is caught
    r = posed(rec({ hale: "commander" }, { cabin: "in rocket cabin" }, [".", "."], [{ d: [{ who: "hale", do: "stand", end: stand }, { who: "pen", do: "other", how: "floats away from the hand", end: { pose: "float" } }] }, { d: [{ who: "hale", do: "catch", with: "pen", how: "catches the pen", end: stand }] }], { things: { pen: "in hale hand" } })); ok(n("a thing adrift is in the air"), r.beats[0].deeds.some((d) => d.then?.pen === "in air")); ok(n("and caught it is in the hand"), r.beats[1].deeds.some((d) => d.then?.pen === "in hale hand")); ok(n("nobody stands without weight"), end(r, "hale", 2)?.pose === "float");
    // a window of the house is a place on the house
    r = posed(rec({ girl: "girl", nurse: "nurse" }, { street: "outside of a house|window", window: "window of a house" }, [".", "."], [{ at: "window", d: [{ who: "girl", do: "stand", end: stand }] }, { at: "street", d: [{ who: "nurse", do: "look", to: "girl", end: stand }] }])); ok(n("who is at the window is seen there from the street"), r.places.length === 1 && r.start.girl.of === "window" && r.beats[0].place === "street");
    // sitting where they lay in the mud
    r = posed(rec({ goni: "man" }, { road: "village road" }, [T.mud, "."], [{ d: [{ who: "goni", do: "fall", how: "falls flat in the mud", end: { pose: "lie" } }] }, { d: [{ who: "goni", do: "sit", how: "sits up in the mud", end: { pose: "sit" } }, { who: "goni", do: "laugh", end: { pose: "sit" } }] }])); ok(n("who sits up in the mud sits in it"), end(r, "goni", 2)?.of === "mud-puddle");
    // twice is once
    r = surf("surfboard"); ok(n("the rules hold still"), JSON.stringify(posed(r)) === JSON.stringify(posed(posed(r))));
  }
  return out;
}
