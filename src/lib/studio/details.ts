import type { Character, SceneTimeline, Thing } from "../../remotion/schema";
import { FLOOR, W, layoutSet } from "../../remotion/stage/catalog";
import type { LayKey, SetKey, Shot, Staging } from "../../remotion/stage/types";
import { recipesOf } from "../../remotion/recipe/convert";
import type { Recipe } from "../../remotion/recipe/schema";
import { colourIn, doorParts, fanParts, madeFor } from "../../remotion/prop/made";
import { kindNamed } from "../../remotion/prop/kinds";
import { hasMoves } from "../../remotion/prop/moving";
import { decal, pictureThing, type PicItem, type PicLook, type PictureKind, type PictureSpec } from "../../remotion/prop/picture";
import { propFor } from "../../remotion/prop/plan";
import { planToThing } from "../../remotion/prop/thing";

/**
 * WHAT IS ON THINGS AND WHAT PART OF THEM MOVES, read from a script's words (English and Bangla): a photo with the
 * story's own people in it, a child's map with the palm tree, the pond and the red door it names, a painting that
 * comes out of its newspaper, a fish sewn on a bag, chalk marks up a wall, one fan blade that does not stop, a door
 * with no handle on this side, the corner of an envelope under a jar, what the TV shows. Runs on the finished staging,
 * so it works with and without the AI; a designer's own `picture` or `move` is kept and only given the cast's looks.
 */
type Words = { title: string; shots: string[]; all: string };
const NUM: [RegExp, number][] = [[/\b(?:six|6)\b|ছয়|ছয়|ছটা/i, 6], [/\b(?:five|5)\b|পাঁচ/i, 5], [/\b(?:four|4)\b|চার(?:টা|টি|জন|\s)/i, 4], [/\b(?:three|3)\b|তিন(?:টা|টি|জন|\s)/i, 3], [/\b(?:two|2|both|pair)\b|দুই|দুটো|দুটি|দুজন|দুইটা/i, 2], [/\b(?:one|a|an|1)\b|এক/i, 1]];
const count = (s: string) => NUM.find(([re]) => re.test(s))?.[1] ?? 1;

// ───────────── is it a picture, and of what ─────────────
const NOT_A_PICTURE = /camera|album|phone|mobile|laptop|\bbook\b|frame shop|photographer|painter\b|painted (?!picture|portrait|scene|canvas|landscape)|paint ?(?:brush|box|pot|tube)|brush/i;
const KIND: [RegExp, PictureKind][] = [
  [/world ?map|wall map|map on the wall|map of the world|বিশ্ব ?ম্যাপ|পৃথিবীর মানচিত্র/i, "worldmap"], [/(?:foot|shoe|boot|paw)[ -]?(?:prints?|marks?)|(?:জুতার|জুতোর|পায়ের|পায়ের) ছাপ/i, "prints"],
  [/chalk[^,.]*(?:marks?|lines?|strokes?|tally|drawing|writing)|(?:height|tally) marks?|চকের দাগ/i, "chalk"], [/(?:crayon|child\S*|hand[- ]?drawn|treasure|pencil)[^,.]*\bmap\b|আঁকা (?:ম্যাপ|মানচিত্র)/i, "map"],
  [/\b(?:crayon|child\S*|kid\S*|pencil|charcoal)\b[^,.]*\b(?:drawing|picture|sketch)|\b(?:drawing|sketch|doodle)\b|হাতে আঁকা|স্কেচ/i, "drawing"], [/\bphoto(?:graph)?s?\b|\bportrait\b|\bsnapshot\b|পোর্ট্রেট|ফটো/i, "photo"], [/\bpaintings?\b|painted (?:picture|portrait|scene)|আঁকা ছবি|পেইন্টিং/i, "painting"], [/^\S*\s*ছবি/i, "photo"],
  [/^(?:an? |the )?(?:\w+ ){0,2}stain\b|(?:রক্তের|কালির|চায়ের|তেলের) দাগ/i, "stain"],
];
/** what sort of picture the words name, or null: a camera, a painted door and a photo album are not one */
export function pictureKindOf(said: string): PictureKind | null { const head = said.split(/\b(?:holding|showing|with a|under|behind|next to)\b/)[0]; if (NOT_A_PICTURE.test(head)) return null; return KIND.find(([re]) => re.test(head))?.[1] ?? null; }

/** what a picture may have in it, besides people: the words, and what the picture draws */
const SEEN: [RegExp, string][] = [
  [/palm(?: tree)?|coconut tree|তালগাছ|তাল গাছ|নারকেল ?গাছ|খেজুর ?গাছ/i, "palm tree"], [/\bpond\b|\blake\b|পুকুর|দিঘি/i, "pond"], [/\briver\b|\bsea\b|নদী|সাগর/i, "river"], [/\bdoor\b|দরজা/i, "door"], [/\bhouse\b|\bhome\b|\bhut\b|কুঁড়ে|বাড়ি(?!র)|বাড়ি(?!র)/i, "house"], [/\bsun\b|সূর্য/i, "sun"], [/\bmoon\b|চাঁদ/i, "moon"], [/clouds?\b|মেঘ/i, "cloud"], [/\bhills?\b|mountains?|পাহাড়|পাহাড়/i, "hill"],
  [/(?<!palm |coconut )\btrees?\b|(?<!তাল|তাল |নারকেল |খেজুর )গাছ/i, "tree"], [/flowers?\b|ফুল/i, "flower"], [/\bboat\b|নৌকা/i, "boat"], [/\bfish\b|মাছ(?!ও)/i, "fish"], [/\bbirds?\b|পাখি/i, "bird"], [/\bbench\b|বেঞ্চ/i, "bench"], [/\b(?:chair|sofa)\b|চেয়ার|চেয়ার|সোফা/i, "chair"], [/\btable\b|টেবিল/i, "table"], [/\bbed\b|খাট|বিছানা/i, "bed"], [/\bwindow\b|জানালা/i, "window"],
  [/\bheart\b|হৃদয়/i, "heart"], [/\bstars?\b|তারা(?=[\s,।]|$)/i, "star"], [/\bflag\b|পতাকা/i, "flag"], [/\bbag\b|ব্যাগ/i, "bag"], [/\bcar\b|গাড়ি|গাড়ি/i, "car"], [/\bcat\b|বিড়াল|বিড়াল/i, "cat"], [/\bball\b|ফুটবল|\bবল\b/i, "football"], [/\brickshaw\b|রিকশা/i, "rickshaw"], [/\bkite\b|ঘুড়ি|ঘুড়ি/i, "kite"],
];
const KIN: [RegExp, Partial<PicItem>][] = [[/\b(?:mother|mum|mom)\b|আম্মা|আম্মু|(?:^|\s)মা(?:য়ের|য়ের|কে)?(?=[\s,।]|$)/i, { female: true }], [/\bfather\b|\bdad\b|আব্বা|আব্বু|(?:^|\s)বাবা/i, {}], [/\bgrand(?:mother|ma)\b|\bold (?:woman|lady)\b|দাদি|নানি/i, { female: true, old: true }], [/\bgrand(?:father|pa)\b|\bold man\b|দাদু|দাদা|নানা(?=[\s,।]|$)/i, { old: true }]];
const CHILDREN = /(?:\b(?:two|three|four|five|both|a|the|one|1|2|3|4)\b|দুই|দুটো|তিন|চার|এক)?\s*(?:\b(?:little|small|young|tiny|happy|laughing|smiling)\b|ছোট|\s)*\s*(\bboys?\b|\bbrothers?\b|\bgirls?\b|\bsisters?\b|\bchildren\b|\bkids?\b|\bchild\b(?!'s)|ছেলে|মেয়ে|মেয়ে|ভাই|বোন|বাচ্চা)/i;
const FAR = /দূরে|পেছনে|পিছনে|\bfar\b|distance|behind|background/i, HOLDS = /হাতে|ধরে|\bhold(?:s|ing)?\b|carry|\bwith (?:a|an|the|his|her)\b/i;

/** the looks of somebody as a small picture shows them */
export function picLookOf(r: Recipe | undefined, c?: Pick<Character, "skin" | "hairColor" | "topColor" | "bottomColor" | "hair" | "extras" | "gender">): PicLook {
  const g = (slot: RegExp) => r?.garments.find((q) => slot.test(q.slot)), full = g(/^full$|drape/), top = full ?? g(/^top$|outer/), low = full ?? g(/^bottom$|waist/), hat = g(/^head$/), animal = r && !/biped|mix/.test(r.plan) || r && !["human", "none"].includes(r.head.ears.kind);
  return {
    skin: r?.colors.skin ?? c?.skin ?? "#b97a50", hair: r?.hair.color ?? c?.hairColor ?? "#1f1612", hairStyle: animal ? "none" : r?.hair.style ?? c?.hair ?? "short", top: top?.color ?? c?.topColor ?? (animal ? r!.colors.second ?? r!.colors.skin : "#3f6fb5"), bottom: low?.color ?? c?.bottomColor ?? "#3b3f52",
    ...(low && /^(?:full|drape)$/.test(low.slot) || low && /wrap|flared|skirt/.test(low.shape) && low.length > 0.6 ? { long: true } : {}), ...(r?.face.eyes.glasses || c?.extras?.some((x) => /glass/.test(x)) ? { glasses: true } : {}), ...(r && r.face.beard.kind !== "none" || c?.extras?.some((x) => /beard/.test(x)) ? { beard: r?.hair.color ?? c?.hairColor ?? "#d8d4cc" } : {}),
    ...(hat ? { hat: hat.what || "hat", hatColor: hat.color } : {}), ...(animal && r!.head.ears.kind !== "none" ? { ears: r!.head.ears.kind } : {}), ...(r ? { tall: r.height } : {}),
  };
}
/** as they were when they were small: dark hair on their head, no beard, no spectacles */
const younger = (l: PicLook): PicLook => ({ ...l, hair: "#1f1612", hairStyle: /bald|none|fringe/.test(l.hairStyle) ? "short" : l.hairStyle, beard: undefined, glasses: undefined, hat: undefined, long: undefined });

type Cast = { id: string; name: string; gender: string; age: string; look: PicLook }[];
const named = (s: string, cast: Cast) => cast.filter((c) => c.name.split(/\s+/).some((w) => w.length > 2 && s.includes(w)) || new RegExp(`\\b${c.id.replace(/[^a-z0-9]/gi, ".")}\\b`, "i").test(s));
/** what the words put in a picture: things with their own colours, people of the story as themselves, others by their kind */
export function itemsFrom(said: string, cast: Cast): PicItem[] {
  const out: PicItem[] = [];
  for (const s of said.split(/[।.!?\n]+/).map((x) => x.trim()).filter(Boolean)) {
    const far = FAR.test(s) && out.length > 0, holds = HOLDS.test(s), kids = CHILDREN.exec(s), people: PicItem[] = named(s, cast).map((c) => ({ what: "person", who: c.id, look: c.look, ...(c.age === "child" ? { young: true } : {}) }));
    if (kids) { const n = Math.max(/s$|ren$/i.test(kids[1]) ? 2 : 1, count(kids[0])), girls = /girl|sister|মেয়ে|মেয়ে|বোন/i.test(kids[1]), them = cast.filter((c) => c.age !== "child" && (c.gender === "female") === girls); /* (as many grown-ups as the photo has children: it is them, long ago) */ const grown = them.length === n ? them : []; for (let i = 0; i < Math.min(4, n); i++) people.push({ what: "person", young: true, ...(girls ? { female: true } : {}), ...(grown[i] ? { who: grown[i].id, look: younger(grown[i].look) } : { color: ["#3f8f8a", "#c8553c", "#d9a03a", "#6f5fa8"][i] }) }); }
    for (const [re, k] of KIN) if (re.test(s) && !(k.female && !k.old && people.some((x) => x.female))) people.push({ what: "person", ...k });
    const things: PicItem[] = SEEN.filter(([re]) => re.test(s)).map(([re, what]) => { const at = s.search(re), before = s.slice(Math.max(0, at - 26), at).split(/[,،]| and | আর |ে\s(?=\S+\s\S+$)/).pop() ?? "", color = colourIn(before.split(/\s+/).slice(-4).join(" ")); return { what, ...(color ? { color } : {}) }; });
    // what they hold is in a hand, not beside them; what they sit on is under them
    if (holds && people.length) { const b = things.findIndex((x) => x.what === "bag"), h = b >= 0 ? b : things.findIndex((x) => /flower|fish|ball|flag|kite|star|heart/.test(x.what)); if (h >= 0) { const [x] = things.splice(h, 1), who = people[people.length > 1 && kids ? 0 : people.length - 1]; who.holds = x.what; if (x.color) who.holdsColor = x.color; const patch = things.findIndex((q) => q.what === "fish"); if (patch >= 0) things.splice(patch, 1); } }
    const seat = things.find((x) => /bench|chair|bed/.test(x.what)); if (seat && people.length && !holds) { seat.x = 0.34; seat.y = 0.9; seat.size = 0.3; people.forEach((x, i) => { x.pose = "sit"; x.x = 0.34 + (i - (people.length - 1) / 2) * 0.24; x.y = 0.94; x.size = 0.62; }); }
    if (far) { for (const x of people) { x.x = 0.82; x.y = 0.8; x.size = 0.46; } for (const x of things) if (x.what === "door") { x.x = 0.82; x.y = 0.8; x.size = 0.6; } else x.size = 0.24; }
    for (const x of [...things, ...people]) if (!out.some((q) => q.what === x.what && q.who === x.who && (q.what !== "person" || !!q.who))|| x.what === "person" && !x.who && x.young) out.push(x);
  }
  return out.slice(0, 9);
}
/** the sentences of a shot that say what is IN the picture, and those that go on about it */
const INSIDE = /(?:ছবিতে|ছবির (?:ভেতর|মধ্যে)|ম্যাপে|মানচিত্রে|কাগজে|আঁকা)|\b(?:in|on) (?:the|his|her|that) (?:painting|picture|photo|drawing|map|paper)\b|\b(?:painting|picture|photo|drawing|map) (?:shows|of)\b|\bdrawn\b/i;
const insideOf = (shot: string, sheet: boolean): string => { const s = shot.split(/(?<=[।.!?])\s+/), i = s.findIndex((x) => INSIDE.test(x) && (sheet || !/কাগজে|\bpaper\b/i.test(x) || /ছবিতে|painting shows|in the (?:painting|photo|picture)/i.test(x))); return i < 0 ? "" : s.slice(i, i + 2).join(" "); };

/** a picture as data, from what the thing is called and what the shots say is in it */
export function pictureFrom(th: Pick<Thing, "id" | "what" | "look">, shots: readonly string[], cast: Cast): PictureSpec | null {
  const said = `${th.what ?? ""}`, kind = pictureKindOf(said) ?? pictureKindOf(th.id.replace(/-/g, " ")); if (!kind) return null;
  const faded = /faded|old\b|creased|পুরোনো|পুরনো|বিবর্ণ/i.test(said), quote = /["“'‘]([^"”'’]{1,40})["”'’]/.exec(said)?.[1];
  if (kind === "worldmap" || kind === "chalk" || kind === "prints" || kind === "stain") return { kind, items: [], ...(faded ? { faded } : {}), ...(quote ? { text: quote } : {}), ...(kind === "stain" || kind === "prints" ? { color: colourIn(said) ?? (/blood|রক্ত/i.test(said) ? "#9a2620" : kind === "stain" ? "#6b4326" : "#5a4a3c") } : {}) };
  let items = itemsFrom(said.replace(/^.*?\b(?:map|drawing|photo(?:graph)?|painting|picture|portrait)\b(?: of| with| showing)?/i, " "), cast); const seen = shots.map((s) => insideOf(s, kind === "map" || kind === "drawing")).filter(Boolean);
  // (what the shots say is in it adds what its name leaves out: nobody is drawn twice)
  const bare = kind === "map" || kind === "drawing";
  for (const s of seen) { const people = items.some((q) => q.what === "person"); for (const x of itemsFrom(s, cast)) if (x.what === "person" ? !bare && !people || !bare && (!!x.who && !items.some((q) => q.young)) && !items.some((q) => q.who === x.who) : !items.some((q) => q.what === x.what || q.holds === x.what) && !items.some((q) => q.young && q.holds)) items = [...items, x].slice(0, 9); }
  if (!items.length) items = kind === "photo" ? cast.slice(0, 3).map((c) => ({ what: "person", who: c.id, look: c.look, ...(c.age === "child" ? { young: true } : {}) })) : kind === "painting" ? [{ what: "hill", x: 0.72, y: 0.74, size: 0.4 }, { what: "sun", x: 0.22, y: 0.36, size: 0.22 }, { what: "house", x: 0.34, y: 0.86, size: 0.4 }, { what: "tree", x: 0.72, y: 0.9, size: 0.5 }] : [{ what: "house", x: 0.32, y: 0.9, size: 0.56 }, { what: "sun", x: 0.84, y: 0.36, size: 0.26 }, { what: "tree", x: 0.72, y: 0.92, size: 0.5 }];
  if (!items.length) items = [{ what: "person" }];
  return { kind, items, ...(faded ? { faded } : {}), ...(quote ? { text: quote } : {}), ...(/wrapped|মোড়|মোড়/i.test(said) ? { wrapped: /brown/i.test(said) ? "#b98a54" : /gift|colou?r/i.test(said) ? "#c8553c" : "#d9cfb4" } : {}) };
}
/** something sewn, stuck or painted on another thing: "a blue bag with a yellow fish patch sewn on" */
const ON = /\bwith (?:an? |the )?([\w\s-]{2,40}?)\s*(patch|sticker|badge|emblem|logo|symbol|stain|drawing|painted|sewn|printed|embroidered|stitched)\b|(\S+(?:\s\S+)?)\s*(?:সেলাই করা|আঁকা|ছাপা|লাগানো)\s/i;
export function decalFrom(said: string, shots: readonly string[], noun?: RegExp): PictureSpec | null {
  const m = ON.exec(said) ?? (noun ? shots.map((s) => { const q = ON.exec(s); return q && noun.test(s.slice(q.index + q[0].length, q.index + q[0].length + 30)) ? q : null; }).find(Boolean) ?? null : null); if (!m) return null; const w = m[1] ?? m[3] ?? "";
  if (/stain/i.test(m[2] ?? "")) return { kind: "stain", items: [], color: colourIn(w) ?? "#6b4326" };
  const thing = SEEN.find(([re]) => re.test(w)); if (!thing) return /patch/i.test(m[2] ?? "") ? { kind: "patch", items: [], color: colourIn(w) ?? "#c8553c" } : null; const color = colourIn(w); return { kind: "patch", items: [{ what: thing[1], ...(color ? { color } : {}) }] };
}

// ───────────── on the staging ─────────────
const OPENS = /খোলে|খুলে|খোলেন|খুলল|\bopens?\b|\bopened\b|unlock|lifts? the lid/i, SHUTS = /বন্ধ কর|\bcloses?\b|\bshuts?\b/i, UNWRAPS = /ছিঁড়|ছিঁড়|মোড়ক খ|\b(?:tears?|rips?|unwraps?|pulls? off) /i, FLIPS = /উল্টে|উল্টিয়ে|উল্টো পিঠ|পেছনটা|\b(?:turns?|flips?) (?:it|the \w+) (?:over|round|around)|\bthe back of\b/i;
const NO_HANDLE = /হাতল নেই|হাতল ছাড়া|হাতলটা নেই|ধরার মতো কিছু নেই|\bno (?:handle|knob|doorknob)\b|(?:handle|knob) (?:is |was )?(?:missing|gone)|without a (?:handle|knob)|nothing to (?:hold|grab|pull)/i;
const FAN = /ফ্যান|\b(?:ceiling )?fan\b/i, BLADE = /ডানা|পাখা(?=\S*\s(?:থাম|ঘুর))|\bblades?\b/i, FAN_STOPS = /সুইচ টিপ|সুইচ বন্ধ|সুইচটাই বন্ধ|(?:ফ্যান|ডানা)\S*\s(?:\S+\s){0,2}থেমে|ফ্যান থাম|(?:fan|blades?) (?:stops?|slows?|has stopped|have stopped)|switch(?:es)? (?:it |the fan )?off|flips the switch/i, FAN_GOES = /ফ্যান চাল|ফ্যান(?:টা)? আবার ঘুর|(?:fan|blades?) (?:starts?|turns? again)|switch(?:es)? (?:it |the fan )?on/i;
const CORNER = /(?:নিচে|নিচ থেকে|তলা থেকে|ভেতর থেকে|ফাঁক দিয়ে)[^।]{0,30}(?:কোনা|কিনারা|মাথা)[^।]{0,20}(?:বেরিয়ে|বেরিয়ে|দেখা যা)|\b(?:corner|edge|end) of [^.]{2,40} (?:sticks?|sticking|peeks?|peeking|pokes?|poking|shows?|showing) (?:out )?(?:from )?(?:under|beneath|below|behind)/i;
const PRINTS = /(?:জুতার|জুতোর|পায়ের|পায়ের) ছাপ|\b(?:shoe|foot|boot|paw)[ -]?prints?\b/i, TV = /টিভি|টেলিভিশন|\btv\b|television/i, SAME_ROOM = /(?:এই|আমাদের|নিজেদের|একই) (?:\S+\s){0,2}ঘর|ঘরটাই|(?:this|the same|our|their|very|own) (?:\w+ )?room|নিজেদের(?:ই)? দেখ|(?:sees?|watch(?:es)?|shows?) (?:themselves|himself|herself|us|them)\b/i;

export type Detailed = { staging: Staging; things: Thing[]; notes: string[] };
/**
 * Puts pictures, moving parts and marks on a staged reel. Returns the same staging object with keys added, and the
 * things with their pictures drawn. Never throws: a reel without details is still a reel.
 */
export function addDetails(staging: Staging, t: SceneTimeline, seen?: readonly string[]): Detailed {
  const notes: string[] = [], had = t.things ?? [];
  try { return detail(staging, t, seen, notes); } catch (e) { console.warn(`[studio] details skipped: ${e instanceof Error ? e.message : e}`); return { staging, things: had, notes }; }
}
function detail(staging: Staging, t: SceneTimeline, seen: readonly string[] | undefined, notes: string[]): Detailed {
  const shots = staging.shots as Shot[], actsOf = (i: number) => t.scenes[i]?.acts ?? [], own = (i: number) => `${seen?.[i] ?? ""} ${t.scenes[i]?.shot ?? ""}`.replace(/Heard:.*$|On screen:.*$/gm, ""), words: Words = { title: t.title ?? "", shots: t.scenes.map((s, i) => `${own(i)} ${actsOf(i).map((a) => a.text ?? "").join(" ")}`), all: "" };
  words.all = [...words.shots, ...t.scenes.map((s) => s.voiceover ?? ""), ...t.scenes.map((s) => (s.place as { detail?: string } | null | undefined)?.detail ?? "")].join(" \n ");
  const things = new Map((t.things ?? []).map((x) => [x.id, x])), living = (x: Thing) => !!(x.voice || x.creature || x.recipe), bodies = recipesOf({ characters: t.characters ?? [], things: t.things ?? [], template: t.template });
  const cast: Cast = [...(t.characters ?? []).map((c) => ({ id: c.id, name: c.name || c.id, gender: c.gender, age: c.age, look: picLookOf(bodies.get(c.id), c) })), ...[...things.values()].filter(living).map((x) => ({ id: x.id, name: x.id, gender: "", age: "adult", look: picLookOf(bodies.get(x.id)) }))];
  const push = (i: number, k: SetKey) => { const sh = shots[i]; (sh.setKeys ??= []).push(k); sh.setKeys.sort((a, b) => a.t - b.t); }, lay = (i: number, k: LayKey) => { const sh = shots[i]; (sh.lays ??= []).push(k); sh.lays.sort((a, b) => a.t - b.t); };
  const runEnd = (i: number) => { let j = i; while (j + 1 < shots.length && (shots[j + 1].set ?? 0) === (shots[i].set ?? 0)) j++; return j; }, opensRun = (i: number) => i === 0 || (shots[i].set ?? 0) !== (shots[i - 1].set ?? 0);
  /** when in the shot an action on this thing is done */
  const moment = (i: number, who: string, id: string, re?: RegExp) => { const l = (shots[i].steps ?? []).filter((s) => s.who === who), hit = (re && l.find((s) => re.test(s.do))) ?? l.find((s) => s.target?.split(".")[0] === id); return hit ? Math.min(0.9, hit.t + hit.d * 0.25) : 0.4; };

  // ── pictures, and what is sewn or painted on things ──
  for (const th of things.values()) {
    if (living(th)) continue; const said = `${th.what ?? ""}`;
    const spec = th.picture ? { ...th.picture, items: th.picture.items.map((x) => { const c = x.who ? cast.find((q) => q.id === x.who) : undefined; return c ? { ...x, look: x.young && c.age !== "child" ? younger(c.look) : c.look } : x; }) } : pictureFrom(th, words.shots, cast);
    if (spec) {
      // the other side of a sheet is written on when the story turns it over
      if (/^(?:map|drawing|photo|writing)$/.test(spec.kind) && spec.back === undefined && t.scenes.some((_, i) => actsOf(i).some((a) => a.thing === th.id && FLIPS.test(a.text ?? "")))) spec.back = "";
      const onWall = spec.kind === "chalk" || spec.kind === "worldmap"; things.set(th.id, { ...pictureThing(th, spec), height: onWall ? Math.max(spec.kind === "chalk" ? 0.86 : 0.8, Math.min(1.1, th.height ?? 0.8)) : th.height }); notes.push(`${th.id}: a ${spec.kind} of ${spec.items.map((x) => x.who ?? x.what).join(", ") || "itself"}`); continue;
    }
    const noun = /\bbag\b|ব্যাগ/i.test(said) ? /ব্যাগ|\bbag\b/i : undefined, on = decalFrom(said, words.shots, noun); if (!on) continue;
    const flat = th.prop ? planToThing(propFor(th.prop.words, { seed: th.prop.seed, ...(th.prop.tint ? { tint: th.prop.tint } : {}) }), th.id) : th; if (!flat.parts.length) continue;
    const big = [...flat.parts].filter((q) => !q.clip && !["line", "arc", "ring", "text"].includes(q.shape)).sort((a, b) => b.w * b.h - a.w * a.h)[0] ?? flat.parts[0];
    things.set(th.id, { ...th, prop: undefined, parts: [...flat.parts.map((q) => ({ ...q })), ...decal(on, { x: big.x, y: big.y + big.h * 0.06, w: Math.min(big.w, big.h) * 0.62 })].slice(0, 72) as Thing["parts"] }); notes.push(`${th.id}: ${on.items[0]?.what ?? on.kind} on it`);
  }

  // ── what opens, shuts, is torn off or turned over ──
  const state = new Map<string, { open?: number; side?: number; on?: number }>(), set = (i: number, id: string, k: Omit<SetKey, "t" | "piece">, at: number) => { push(i, { t: at, piece: id, ...k }); state.set(id, { ...state.get(id), ...(k.open !== undefined ? { open: k.open } : {}), ...(k.side !== undefined ? { side: k.side } : {}), ...(k.on !== undefined ? { on: k.on } : {}) }); };
  const moving = (id: string | undefined): Thing | undefined => { const th = id ? things.get(id) : undefined; return th && (hasMoves(th) || th.prop) ? th : undefined; };
  // a fan of which the story says something: how many blades, and the one that is not like the others
  const fanAt = shots.map((_, i) => i).filter((i) => FAN.test(own(i)) && (BLADE.test(own(i)) || FAN_STOPS.test(own(i)) || /ঘুর|turn|spin/i.test(own(i))) || BLADE.test(own(i)) && FAN.test(words.all)); let fan: string | undefined;
  if (fanAt.length && !/টেবিল ফ্যান|table fan|hand fan|হাতপাখা/i.test(words.all)) {
    const talk = words.all.split(/[।.!?\n]+/).filter((s) => BLADE.test(s)), n = Math.max(3, ...talk.map((s) => count(s.replace(/এক(?:টা|টি)|\b(?:one|a|an|the)\b/gi, "")))), odd = /(?:এক(?:টা|টি)|\bone\b)[^।.!?]{0,50}(?:ডানা|এখনও ঘুর|ঘুরছে|blade|still (?:turn|spin)|keeps? (?:turn|spin))/i.test(words.all);
    fan = [...things.values()].find((x) => /\bfan\b|ফ্যান/i.test(`${x.id} ${x.what}`) && !/hand/i.test(x.what))?.id ?? "storyfan";
    things.set(fan, { ...(things.get(fan) ?? ({ id: fan, what: "a ceiling fan", motion: "still", seeThrough: 0, glow: null, voice: "" } as unknown as Thing)), prop: undefined, repeat: undefined, height: 0.86, parts: fanParts(n, odd) } as Thing);
    const sets = new Set(fanAt.map((i) => shots[i].set ?? 0)); for (const st of sets) staging.sets[st].pieces = staging.sets[st].pieces.filter((q) => q.thing !== fan);
    shots.forEach((sh, i) => { if (sets.has(sh.set ?? 0) && opensRun(i)) lay(i, { t: 0, thing: fan!, at: `@290,${FLOOR + 100}`, hung: true, lift: FAN_LIFT }); }); notes.push(`fan: ${n} blades${odd ? ", one of its own mind" : ""}`);
  }
  // a corner of something under something else
  for (const i of shots.keys()) {
    const m = CORNER.exec(own(i)); if (!m || state.has(`corner${shots[i].set ?? 0}`)) continue; const s = own(i).slice(Math.max(0, m.index - 40), m.index + m[0].length + 20), names = [...things.values()].filter((x) => !living(x) && nameHit(x, s)); if (names.length < 2) continue;
    // (what is flat and small is under what is heavier)
    const flatOne = names.find((x) => /envelope|letter|paper|note|photo|card|ticket|খাম|চিঠি/i.test(x.what)) ?? names.sort((a, b) => (a.height ?? 1) - (b.height ?? 1))[0], over = names.find((x) => x !== flatOne)!; state.set(`corner${shots[i].set ?? 0}`, {});
    const from = (() => { let k = i; while (k > 0 && (shots[k - 1].set ?? 0) === (shots[i].set ?? 0)) k--; return k; })(), last = runEnd(i); let where: LayKey | undefined; for (let k = from; k <= i; k++) for (const l of shots[k].lays ?? []) if (l.thing === over.id && l.at) where = l;
    const stands = where?.at ?? layoutSet(staging.sets[shots[i].set ?? 0], Object.fromEntries([...things.values()].map((x) => [x.id, x.height ?? 1])), (t.builds ?? []) as never).placed.find((p) => p.thing === over.id)?.id; if (!stands) continue;
    const dx = where?.dx ?? 0, side = 56, taken = (() => { for (let k = i; k <= last; k++) for (const a of actsOf(k)) if ((a.thing === over.id || a.thing === flatOne.id) && /pick|give|hold|exit/.test(a.do)) return { k, at: moment(k, a.who, over.id) }; return { k: last + 1, at: 1 }; })();
    for (let k = from; k <= last; k++) { const sh = shots[k]; if (sh.lays) sh.lays = sh.lays.filter((l) => !(l.thing === flatOne.id && (k < taken.k || k === taken.k && l.t < taken.at))); if (k < taken.k) for (const ks of Object.values(sh.actors ?? {})) for (const q of ks) if (q.hold === flatOne.id) delete q.hold; if (!sh.lays?.length) delete sh.lays; }
    lay(from, { t: 0, thing: flatOne.id, at: stands, dx: dx + side, below: true });
    // pushed further in: only a sliver is left
    for (let k = i; k < taken.k && k <= last; k++) { const a = actsOf(k).find((x) => x.thing === flatOne.id && x.do === "hide"); if (a) { const at = moment(k, a.who, flatOne.id); for (let q = 0; q <= 5; q++) lay(k, { t: Math.min(0.95, at + q * 0.02), thing: flatOne.id, at: stands, dx: dx + side - q * 8, below: true }); break; } }
    if (taken.k <= last) { const holder = Object.values(shots[taken.k].actors ?? {}).some((ks) => ks.some((q) => q.hold === flatOne.id)); if (holder || taken.k <= last) lay(taken.k, { t: Math.min(0.97, taken.at + 0.12), thing: flatOne.id, at: holder ? null : stands, dx, ...(holder ? {} : {}) }); }
    notes.push(`${flatOne.id}: a corner of it under ${over.id}`);
  }
  shots.forEach((sh, i) => {
    // what a cut to another place finds as it was left
    if (opensRun(i)) for (const [id, s] of state) if (things.has(id) && (s.open || s.side || s.on === 0)) { if (fan === id) { if (s.on === 0) push(i, { t: 0, piece: id, on: 0 }); } else push(i, { t: 0, piece: id, over: 0.01, ...(s.open ? { open: s.open } : {}), ...(s.side ? { side: s.side } : {}) }); }
    const w = words.shots[i];
    if (fan && fanAt.some((k) => (shots[k].set ?? 0) === (sh.set ?? 0))) {
      const off = state.get(fan)?.on === 0; if (!off && FAN_STOPS.test(`${w} ${t.scenes[i].voiceover ?? ""}`)) { const a = actsOf(i).find((x) => /সুইচ|switch/i.test(x.text ?? "")), l = a && (sh.steps ?? []).filter((x) => x.who === a.who && /press|reach/.test(x.do)).pop(); set(i, fan, { on: 0 }, l ? Math.min(0.92, l.t + l.d * 0.6) : a ? 0.7 : 0.08); } else if (off && FAN_GOES.test(w)) set(i, fan, { on: 1 }, 0.3);
    }
    for (const a of actsOf(i)) {
      const text = a.text ?? "", th = moving(a.thing) ?? [...things.values()].find((x) => !living(x) && hasMoves(x) && x.id !== fan && nameHit(x, text)); if (!th) continue; const pic = th.picture, at = moment(i, a.who, th.id, UNWRAPS.test(text) ? /tear|pull/ : undefined);
      if (pic?.wrapped && UNWRAPS.test(text)) set(i, th.id, { open: 1, over: 0.9 }, at);
      else if (pic?.back !== undefined && FLIPS.test(text)) set(i, th.id, { side: state.get(th.id)?.side ? 0 : 1, over: 0.3 }, at);
      else if (!pic && OPENS.test(text) && canOpen(th)) set(i, th.id, { open: 1, over: 0.5 }, at); else if (!pic && SHUTS.test(text) && canOpen(th)) set(i, th.id, { open: 0, over: 0.4 }, at);
    }
    { const shut = /(দরজা|বাক্স|ড্রয়ার|ঢাকনা)\S*\s(?:\S+\s){0,2}বন্ধ হ|\b(door|box|drawer|lid)\b[^.]{0,16}\b(?:shuts|closes|slams|is shut)\b/i.exec(`${w} ${t.scenes[i].voiceover ?? ""} ${(t.scenes[i] as { headline?: string }).headline ?? ""}`); if (shut) { const d = [...things.values()].find((x) => state.get(x.id)?.open && nameHit(x, shut[0])); if (d) set(i, d.id, { open: 0, over: 0.35 }, 0.12); } }
    // a sheet that was turned over shows its picture again when the words are about the picture
    for (const [id, s] of state) if (s.side && things.get(id)?.picture?.items.length) { const v = `${t.scenes[i].voiceover ?? ""}`; if (itemsFrom(v, []).filter((x) => things.get(id)!.picture!.items.some((q) => q.what === x.what)).length >= 2) set(i, id, { side: 0, over: 0.3 }, 0.04); }
    if (NO_HANDLE.test(w)) { const d = [...things.values()].find((x) => /\bdoor\b|দরজা/i.test(`${x.id} ${x.what}`) && !living(x)); if (d && !state.get(d.id)?.side) set(i, d.id, { side: 1, over: 0.01 }, 0); }
    // prints in the dust, on the floor beside whoever looks at them
    if (PRINTS.test(own(i)) && ![...things.values()].some((x) => x.picture?.kind === "prints" && state.has(x.id))) {
      const id = [...things.values()].find((x) => x.picture?.kind === "prints")?.id ?? "storyprints"; if (!things.has(id)) things.set(id, pictureThing({ id, what: "a pair of shoe prints in the dust", height: 0.72, motion: "still", seeThrough: 0, glow: null, voice: "", parts: [] } as unknown as Thing, { kind: "prints", items: [], color: "#5a4a3c" }));
      const who = actsOf(i)[0]?.who ?? Object.keys(sh.actors ?? {})[0], xs = shots.slice(0, i + 1).filter((q) => (q.set ?? 0) === (sh.set ?? 0)).flatMap((q) => Object.values(q.actors ?? {})).flatMap((ks) => ks.map((k) => Number(/^@(-?\d+)/.exec(k.at ?? "")?.[1])).filter(Number.isFinite)), mine = Number(/^@(-?\d+)/.exec((sh.actors?.[who] ?? []).map((k) => k.at ?? "").filter((x) => x.startsWith("@")).pop() ?? "")?.[1]);
      const free = [220, 330, 440, 540, 640, 750, 860].map((x) => ({ x, d: Math.min(400, ...xs.map((q) => Math.abs(q - x))), n: Number.isFinite(mine) ? Math.abs(mine - x) : 0 })).sort((p, q) => q.d - q.n * 0.4 - (p.d - p.n * 0.4))[0]; lay(i, { t: 0, thing: id, at: `@${Math.min(W - 150, Math.max(150, free.x))},${FLOOR + 440}` }); state.set(id, {}); notes.push(`${id}: prints on the floor`);
    }
  });
  // what hangs on a wall hung there before anybody spoke of it, and still does in every later shot of the place
  for (const th of things.values()) {
    if (!th.picture || !shots.some((sh) => sh.lays?.some((l) => l.thing === th.id && l.wall))) continue; const first = new Map<number, LayKey>(); shots.forEach((sh) => { const l = sh.lays?.find((q) => q.thing === th.id && q.wall); if (l && !first.has(sh.set ?? 0)) first.set(sh.set ?? 0, l); });
    let taken = false; shots.forEach((sh, i) => { const l = first.get(sh.set ?? 0), held = Object.values(sh.actors ?? {}).some((ks) => ks.some((k) => k.hold === th.id)); if (l && !taken && opensRun(i) && !held && !sh.lays?.some((q) => q.thing === th.id && q.t < 0.05)) lay(i, { ...l, t: 0 }); taken ||= held; });
  }
  // ── what the TV shows ──
  staging.sets.forEach((plan, si) => {
    const mine = shots.map((_, i) => i).filter((i) => (shots[i].set ?? 0) === si), tv = plan.pieces.find((p) => p.kind === "tv"); if (!tv || tv.thing) return;
    const said = mine.flatMap((i) => `${words.shots[i]}।${t.scenes[i].voiceover ?? ""}।${(t.scenes[i] as { headline?: string }).headline ?? ""}`.split(/[।!?.\n]+/)).filter((s) => TV.test(s) || SAME_ROOM.test(s)), id = `onscreen${si || ""}`; let spec: PictureSpec | null = null;
    if (said.some((s) => TV.test(s)) && said.some((s) => SAME_ROOM.test(s))) spec = roomOnScreen(plan, mine.flatMap((i) => Object.entries(shots[i].actors ?? {}).map(([who, ks]) => ({ who, x: Number(/^@(-?\d+)/.exec(ks.map((k) => k.at ?? "").filter((x) => x.startsWith("@")).pop() ?? "")?.[1]) }))), cast);
    else { const items = itemsFrom(said.filter((s) => TV.test(s)).join("। ").replace(new RegExp(TV.source, "gi"), " "), cast).filter((x) => !/chair|table|bed|door|window/.test(x.what) && !x.who); if (items.length) spec = { kind: "screen", items }; }
    if (!spec) return; things.set(id, pictureThing({ id, what: "what is on TV", height: 0.5, motion: "still", seeThrough: 0, glow: null, voice: "", parts: [] } as unknown as Thing, spec)); tv.thing = id; notes.push(`the TV shows ${spec.indoors ? "the room it stands in" : spec.items.map((x) => x.what).join(", ")}`);
    if (!mine.some((i) => shots[i].setKeys?.some((k) => k.piece === tv.id && k.on !== undefined))) for (const i of mine) if (opensRun(i)) push(i, { t: 0, piece: tv.id, on: 1 });
  });
  return { staging, things: [...things.values()], notes };
}
/** how high the fan's rod hangs over the floor line, px */
const FAN_LIFT = 860;
const canOpen = (th: Thing) => th.parts.some((q) => q.move && (q.move.by === "open" || !q.move.by) && /swing|slide|hinge|show|hide|peel/.test(q.move.k)) || !!th.prop;
/** the room itself on its own TV: its walls and floor, what stands in it, and whoever is there, where they are */
export function roomOnScreen(plan: { wall?: string; floor?: string; pieces: { kind: string; x?: number; thing?: string }[] }, at: { who: string; x: number }[], cast: Cast): PictureSpec {
  const put: PicItem[] = plan.pieces.filter((p) => p.kind !== "thing").slice(0, 4).map((p) => ({ what: p.kind === "tv" ? "tv" : p.kind, x: Math.min(0.9, Math.max(0.1, (p.x ?? 50) / 100)), y: p.kind === "tv" ? 0.56 : 0.78, size: p.kind === "door" ? 0.6 : p.kind === "tv" ? 0.3 : 0.32 })), seen = new Map<string, number>(); for (const a of at) seen.set(a.who, Number.isFinite(a.x) ? a.x : seen.get(a.who) ?? NaN);
  const people = [...seen].flatMap(([who, x], i): PicItem[] => { const c = cast.find((q) => q.id === who); return c ? [{ what: "person", who, look: c.look, x: Math.min(0.86, Math.max(0.14, Number.isFinite(x) ? x / W : 0.3 + i * 0.36)), y: 0.96, size: c.age === "child" ? 0.6 : 0.64, ...(c.age === "child" ? { young: true } : {}) }] : []; });
  for (let i = 1; i < people.length; i++) if (Math.abs(people[i].x! - people[i - 1].x!) < 0.2) people[i].x = Math.min(0.88, people[i - 1].x! + 0.24); return { kind: "screen", items: [...put, ...people], indoors: { wall: plan.wall, floor: plan.floor } };
}
/** the words name this thing, in English or in Bangla */
const BN: [RegExp, RegExp][] = [[/envelope|ticket/i, /খাম|টিকিট/], [/jar/i, /বয়াম|বয়াম/], [/letter/i, /চিঠি/], [/paper|map/i, /কাগজ|ম্যাপ|মানচিত্র/], [/photo|picture|painting/i, /ছবি/], [/box|chest|trunk/i, /বাক্স|সিন্দুক|ট্রাঙ্ক/], [/drawer|dresser/i, /ড্রয়ার|ড্রয়ার/], [/door/i, /দরজা/], [/book|album|diary/i, /বই|অ্যালবাম|ডায়েরি/], [/clock|watch/i, /ঘড়ি|ঘড়ি/], [/pot\b/i, /হাঁড়ি|হাঁড়ি/], [/bag/i, /ব্যাগ/], [/key/i, /চাবি/], [/plate/i, /থালা/], [/pillow/i, /বালিশ/], [/book/i, /বই/]];
const nameHit = (x: Thing, s: string): boolean => { const w = `${x.id} ${x.what}`; return BN.some(([en, bn]) => en.test(w) && bn.test(s)) || (x.what.toLowerCase().match(/[a-z]{3,}/g) ?? []).filter((q) => !/^(?:the|and|old|big|red|tin|its|his|her|one|two|new|lid|out|off|for|has|from|with|wooden|small|large|brown|holding|blue|green|black|white|glass|cloth|yellow|train|cash)$/.test(q)).some((q) => new RegExp(`\\b${q}s?\\b`, "i").test(s)); };
/** a listed object that is a picture, or one made here with its moving parts, before anybody is asked to design it */
export function readyMade(th: Thing): Thing | null {
  const said = `${th.what || th.id.replace(/-/g, " ")}`; const kind = pictureKindOf(said); if (kind) { const spec = pictureFrom(th, [], []); return spec ? { ...pictureThing(th, spec), picture: undefined, ...(th.height && th.height !== 1 ? {} : { height: 0.34 }) } : null; }
  { const k = kindNamed(said); if (k?.kind === "stone door") return { ...th, prop: undefined, height: Math.max(k.height, th.height ?? 0), parts: k.make(colourIn(said), said) }; }
  if (/\bdoor\b|দরজা/i.test(said) && !/key|bell|mat|handle|knob|চাবি/i.test(said)) return { ...th, prop: undefined, height: th.height && th.height !== 1 ? th.height : 1.05, parts: doorParts(colourIn(said) ?? "#a9713f") };
  const m = madeFor(said); return m ? { ...th, prop: undefined, height: th.height && th.height !== 1 ? th.height : m.height, parts: m.parts } : null;
}
