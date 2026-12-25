import { nounsIn } from "../../remotion/world/kits/words";
import { z } from "zod";
import { ThingSchema, type SceneTimeline, type Thing } from "../../remotion/schema";
import { creatureSystem, creatureUser } from "../director/creature";
import { PROP_EXAMPLES } from "../director/prop-examples";
import { thingBounds } from "../../remotion/stage2d/draw";
import { hash32 } from "../../remotion/stage/seed";
import { matchProp, normWords, planToThing, propFor, stateFromWords } from "../../remotion/prop";
import { ask, type Caller, type Source } from "./ask";
import type { Look } from "./brief";
import { STAFF } from "./staff";
import { kitCreatureOf } from "../../remotion/creature/stagewire";
import { machineSize } from "../../remotion/prop/machines";
import { pictureKindOf, readyMade } from "./details";
import { madeFor, plainShape } from "../../remotion/prop/made";
import { ACTS, kindNamed, namedWhole } from "../../remotion/prop/kinds";

/**
 * The creature and prop designer (prompt in src/lib/director/creature.ts): anything alive that acts (a ghost,
 * an alien, a goat) or an object somebody carries is described, then drawn from simple parts. One call per
 * thing, all at once. Every design is fitted to its canvas and checked in code (judgeDesign): one that is almost
 * all white, has too few real parts or makes no shape is sent back once with what is wrong. A design that does
 * not hold up keeps the one it replaces; a thing nobody managed to draw is still seen, as a stand-in.
 */
const STAND_IN_CREATURE = [
  { shape: "blob", role: "body", x: 50, y: 62, w: 56, h: 70, rot: 0, color: "#8fdcb0", opacity: 1 },
  { shape: "ellipse", role: "eye", x: 40, y: 48, w: 12, h: 14, rot: 0, color: "#ffffff", opacity: 1 }, { shape: "ellipse", role: "eye", x: 60, y: 48, w: 12, h: 14, rot: 0, color: "#ffffff", opacity: 1 },
  { shape: "ellipse", role: "pupil", x: 41, y: 49, w: 5, h: 6, rot: 0, color: "#15161c", opacity: 1 }, { shape: "ellipse", role: "pupil", x: 61, y: 49, w: 5, h: 6, rot: 0, color: "#15161c", opacity: 1 },
  { shape: "arc", role: "mouth", x: 50, y: 64, w: 14, h: 5, rot: 0, color: "#15161c", opacity: 1 },
];
/** a turtle, side on and facing right: the one common fable animal the creature kit has no body for. A postman's cap and bag when the words give it them */
const TURTLE_WORDS = /\b(?:turtle|tortoise)s?\b|কচ্ছপ|কাছিম/i;
const turtle = (said: string) => {
  const e = (shape: string, role: string, x: number, y: number, w: number, h: number, color: string, more: object = {}) => ({ shape, role, x, y, w, h, rot: 0, color, opacity: 1, ...more }), skin = "#9cb35c", dark = "#7c9445", shell = "#6e5a33";
  return [
    e("ellipse", "detail", 9, 84, 14, 7, dark, { rot: -24 }), e("round", "detail", 27, 90, 13, 20, dark, { round: 0.5 }), e("round", "detail", 62, 90, 13, 20, dark, { round: 0.5 }),
    e("round", "detail", 78, 56, 13, 42, skin, { round: 0.6, rot: 16 }),
    e("dome", "body", 44, 57, 70, 50, shell, { pattern: "patches", color2: "#8f7846", count: 6 }), e("round", "body", 45, 82, 76, 9, "#a98c52", { round: 0.9 }),
    e("round", "detail", 35, 92, 14, 17, skin, { round: 0.5 }), e("round", "detail", 70, 92, 14, 17, skin, { round: 0.5 }),
    e("ellipse", "body", 85, 35, 27, 25, skin), e("ellipse", "eye", 88, 31, 9, 10, "#ffffff"), e("ellipse", "pupil", 90, 32, 4.4, 5.4, "#15161c"), e("arc", "mouth", 92, 42, 10, 4, "#3c4a20"),
    ...(/\bcap\b|টুপি/i.test(said) ? [e("dome", "detail", 83, 22, 25, 13, "#b79a5b"), e("round", "detail", 94, 27, 17, 4, "#8d733d", { round: 0.8 })] : []),
    ...(/\bbag\b|ব্যাগ/i.test(said) ? [e("line", "detail", 45, 57, 62, 3, "#5b3f22", { rot: 32, thick: 3 }), e("round", "detail", 24, 72, 22, 17, "#8a5f33", { round: 0.2 }), e("round", "detail", 24, 67, 22, 8, "#6d4824", { round: 0.3 })] : []),
  ];
};
const standInAlive = (t: Pick<Thing, "id" | "what" | "look">) => { const said = `${t.id} ${t.what ?? ""} ${t.look ?? ""}`; return TURTLE_WORDS.test(said) ? turtle(said) : STAND_IN_CREATURE; };
/** a prop nobody managed to draw is one of the hand-drawn ones when its name says what it is, else a library prop, else a plain well-made thing of its kind (prop/made.ts) */
const KNOWN: [RegExp, string][] = [[/foot.?ball|soccer|ফুটবল|\bball\b|বল/i, "football"], [/\bcans?\b|cola|coke|soda|ক্যান|কোলা/i, "cola-cans"], [/gift|prize|present|hamper|উপহার|পুরস্কার|গিফট/i, "gift-box"], [/\bpot\b|dekchi|handi|হাঁড়ি|ডেকচি|পাতিল/i, "cooking-pot"], [/fish|hilsa|ilish|ইলিশ|মাছ/i, "hilsa"], [/(?<!micro|mega|gramo|head|ear|tele|saxo|xylo)phone|mobile|(?<!মাইক্রো|টেলি|হেড|গ্রামো|মেগা)ফোন|মোবাইল/i, "phone"], [/\bbat\b|ব্যাট/i, "cricket-bat"], [/\bcup\b|\btea\b|cha\b|চা|কাপ/i, "tea-cup"]];
function standInFor(t: Thing, accent: string): unknown {
  const made = readyMade(t); if (made) return made;
  // (its own drawing in the library, by its full name; then the sort of thing it is; and only then something that is named alike)
  const sort = kindNamed(t.what || t.id.replace(/-/g, " ")); if (sort) { const plain = plainShape(t.what || t.id.replace(/-/g, " "), accent); return (namedWhole(t.what || t.id.replace(/-/g, " ")) ? null : libraryThing(t, true)) ?? { ...t, height: t.height && t.height !== 1 && t.height !== 0.6 ? t.height : plain.height, motion: "still", parts: plain.parts }; }
  // (what it is, not what is on it: a school bag with a fish patch is a bag)
  const said = `${t.id} ${t.what}`, itself = `${t.id} ${t.what.split(/\s(?:with|holding|showing|under|for)\s/)[0]}`, hit = KNOWN.find(([re]) => re.test(itself)), ex = hit && PROP_EXAMPLES.find((e) => e.id === hit[1]);
  // not one of the hand-drawn examples: the prop library (a kettle, a hand fan, a rickshaw, different in every reel), else a parcel
  if (!ex) { const lib = libraryThing(t); /* (the library's props were drawn by hand: the designer's "three parts at least" would turn an umbrella or a letter into a parcel) */ if (lib) return lib; const plain = plainShape(`${t.what || t.id.replace(/-/g, " ")}`, accent); return { ...t, height: t.height && t.height !== 1 ? t.height : plain.height, motion: "still", parts: plain.parts }; }
  const several = /\b(two|three|four|five|six|stack|pile|row|pyramid)\b|তিন|দুই|চার|পাঁচ/i.test(said);
  return { ...t, height: ex.height, motion: ex.motion, parts: ex.parts, repeat: "repeat" in ex && several ? ex.repeat : null };
}
// ───────────── the prop library (src/remotion/prop) ─────────────
/** words that only colour, age or describe an object: "an old red umbrella" is still exactly an umbrella */
const MODIFIERS = /\b(a|an|the|one|small|big|large|little|old|new|broken|cracked|wet|dirty|empty|full|half|open|closed|lit|unlit|hot|steaming|burning|red|blue|green|yellow|black|white|pink|orange|purple|brown|golden|gold|silver|grey|gray|clay|brass|steel|plastic|wooden|tin|glass|of|tea|cha|hanging|aluminium|aluminum|metal|iron|bamboo|paper|cloth|shiny|rusty|dented|worn|tiny|huge|tall|short|round|square|simple|plain|traditional|village|family|his|her|their|its|hard|soft|leather|rubber|heavy|light|thin|thick|long|fine|neat|bright|dark|cheap|fancy|favourite|favorite|trusty|battered)\b|লাল|নীল|সবুজ|হলুদ|কালো|সাদা|পুরনো|নতুন|ভাঙা|ভেজা|খালি|ভরা|মাটির|একটা|একটি|ছোট|বড়/g;
/** the word that was known is the thing itself and not what it is made of or for: a stone lion is no stone, fish crates are no fish */
const ofHead = (said: string, m: { id: string | null; group?: string }): boolean => {
  const l = normWords(normWords(said).split(/\s(?:held|carried|on|in|inside|with|from|for|that|which|by|near|under|at|of|beside|behind|over|to|full|made|tied|lying|standing|hanging|being)\s/)[0].replace(MODIFIERS, " ")).split(" ").filter(Boolean); if (!l.length || /[^\x00-\x7f]/.test(l.join(""))) return true;
  return [1, 2, 3].some((n) => { const w = l.slice(-n).join(" "); return [w, w.replace(/(?<=[a-z]{2})s$/, ""), w.replace(/(?<=[a-z]{2})es$/, "")].some((q) => { const c = matchProp(q); return c.how !== "none" && c.id === m.id && c.group === m.group && (n === 1 || c.how !== "word"); }); });
};
/**
 * The library prop a thing's words name, or null. `exact`: only when the words are the prop's name plus describing
 * words ("a red umbrella", "পুরনো ট্রাঙ্ক"), never a phrase that is about something else ("an umbrella-shaped ghost").
 */
export function libraryProp(t: Pick<Thing, "id" | "what">, exact = false): string | null {
  const said = (t.what || t.id.replace(/-/g, " ")).slice(0, 120);
  // (several of a thing, or one that floats or burns, is that thing: "floating cars")
  const one = nounsIn(said)[0]?.name ?? said.replace(/\b(?:tethers?|lifeline|mooring lines?|tow line)\b/i, "rope").replace(/\b[a-z]{3,}ing (?=[a-z])/gi, "").replace(/(?<=[a-z]{2}(?:[^s\s]))s\s*$/i, ""), m0 = matchProp(said), m = m0.how === "none" && /^[\x00-\x7f]+$/.test(said) ? matchProp(one) : m0;
  // (both its words together are a sort of their own: a phone box is no box)
  if (m.how !== "id" && m.how !== "name" && namedWhole(said)) return null;
  if (!m.id && !m.group || m.how === "word" && !ofHead(said, m)) {
    // ("a rope cargo net with a steel hook ring" is a net)
    const head = normWords(said).split(/\s(?:held|carried|on|in|inside|with|from|for|that|which|by|near|under|at|of|beside|behind|over|to|full|made|tied|lying|standing|hanging|being)\s/)[0].split(" ").pop()!, h = head === normWords(said) ? null : matchProp(head); return h && (h.how === "id" || h.how === "name" || h.how === "group") ? head : null;
  }
  if (!exact) return m.how === "none" ? null : m === m0 ? said : one;
  if (m.how === "id" || m.how === "name") return said;
  // the object is named before any clause that only says where it is or who has it: "a hanging lantern on a hook",
  // "a big black umbrella held by a constable", "a cup of milk tea". Cut there, drop describing words, and try the
  // word as written and in the singular ("glass cups" is still a cup)
  const head = normWords(said).split(/\s(?:held|carried|on|in|inside|with|from|for|that|which|by|near|under|at|of|beside|behind|over|to)\s/)[0];
  const core = head.replace(MODIFIERS, " ").replace(/\s+/g, " ").trim();
  const ok = (w: string) => { const c = matchProp(w); return !!w && (c.how === "id" || c.how === "name" || c.how === "group"); };
  return ok(core) || (!/sses$/.test(core) && ok(core.replace(/(?<=[a-z]{2})(es|s)$/, ""))) || ok(core.replace(/(?<=[a-z]{2})s$/, "")) ? said : null;
}
/**
 * A library prop as a Thing: drawn from the prop system's parts with a seed from the thing's id, so the same reel
 * keeps the same kettle and the next reel draws another. Never throws; null when the words name no prop.
 */
export function libraryThing(t: Thing, exact = false): Thing | null {
  try {
    const said = libraryProp(t, exact);
    if (!said) return null;
    const seed = hash32(`${t.id}:${t.what}`);
    const plan = propFor(said, { seed });
    if (plan.matched === "fallback") return null;
    const th = planToThing(plan, t.id, { height: t.height && t.height !== 1 ? t.height : undefined });
    // the library reference rides with the parts: a 2D stage redraws it through the prop system (states, sockets,
    // the style's pen); anything that knows only parts draws the parts, which are the same prop flattened
    const words = stateWords(said);
    return th.parts.length >= 1 ? { ...th, what: t.what || th.what, voice: t.voice, prop: { words: said, seed, ...(words ? { state: words } : {}) } } : null;
  } catch { return null; }
}

/** the state words in a thing's description ("a broken cup", "a lit lantern", "ভাঙা কাপ"), kept as its starting state */
function stateWords(said: string): string {
  try { const st = stateFromWords(said); return Object.keys(st).length ? said.slice(0, 80) : ""; } catch { return ""; }
}

/** a thing with nothing drawn gets a stand-in: a friendly blob if it is alive; an object, a known one by its name or a plain parcel */
/** the grey blob with eyes the repair desk gives a thing that came without a drawing (director/repair.ts): not a drawing */
export const isBlank = (t: Pick<Thing, "parts">) => t.parts.length === 3 && t.parts[0].shape === "blob" && t.parts[0].color === "#9a9a9a" && t.parts[1].role === "eye" && t.parts[2].role === "eye";
/** a car that comes, a vending machine that hums: it acts and is a thing all the same, so nobody designs a body with a face for it */
export const isEngine = (t: Pick<Thing, "id" | "what" | "voice" | "creature"> & Partial<Pick<Thing, "feels">>): boolean => !t.voice && !t.feels && !t.creature && !kitCreatureThing(t as Thing) && !!(libraryProp(t, true) || madeFor(t.what || t.id) || ACTS.has(kindNamed(t.what || t.id.replace(/-/g, " "))?.sort ?? "thing"));
export function withStandIns(things: Thing[], alive: Set<string>, accent = "#f2c81e"): Thing[] {
  things = things.map((t) => (isBlank(t) ? { ...t, parts: [] } : t));
  // (an object the hand-drawn examples know, a hilsa for the pot, stays an object; any other animal is a kit creature)
  const objectWord = (t: Thing) => KNOWN.some(([re]) => re.test(`${t.id} ${t.what}`)) || !!readyMade(t) || !!kindNamed(t.what || t.id.replace(/-/g, " "));
  return things.map((t) => (t.parts.length ? t : alive.has(t.id) || t.voice || t.creature ? kitCreatureThing(t)?.thing ?? ThingSchema.parse(/* (a car that comes, a machine that hums, is that machine, with no eyes) */ isEngine(t) ? standInFor(t, accent) : { ...t, parts: standInAlive(t) }) : (!objectWord(t) ? kitCreatureThing(t)?.thing : null) ?? ThingSchema.parse(standInFor(t, accent))));
}

// ───────────── the creature kit (src/remotion/creature, MASTER item 34) ─────────────
/**
 * A living thing the creature kit has (any animal or creature in the script, by its id or what it is: a goat, কাক,
 * a sheet ghost) is drawn by the kit: `creature` set, its height the species' own against a grown-up, and flat
 * stand-in parts kept for anything that only knows parts. Null when the kit has nothing that is it (an alien, a jinn,
 * a made-up monster: the AI designer draws those). `solid` says a 3D stage builds it as an animal (four-legged,
 * bird, fish); insects, robots and ghosts still want a designed card there.
 */
export function kitCreatureThing(th: Thing, seed = 0): { thing: Thing; solid: boolean } | null {
  try {
    if (namedWhole(th.what || th.id.replace(/-/g, " "))) return null; // (a hot dog is no dog)
    const hit = kitCreatureOf({ id: th.id, what: th.what ?? "", look: th.look ?? null }, hash32(`${seed}|${th.id}`));
    if (!hit) return null;
    const parsed = ThingSchema.safeParse({ ...th, creature: th.creature ?? hit.creature, height: hit.height, motion: th.motion === "still" ? "walk" : th.motion, parts: th.parts.length ? th.parts : STAND_IN_CREATURE });
    if (!parsed.success) return null;
    return { thing: parsed.data, solid: hit.plan === "Q4" || hit.plan === "BW" || (hit.plan === "FS" && !/snake|croc|worm/.test(hit.id)) };
  } catch { return null; }
}

// ───────────── a design is checked before it is used ─────────────
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** white or nearly: it vanishes on a pale sky and on a page */
const pale = (c: string) => Math.min(...rgb(c)) >= 0xec;
const FLOATS = new Set(["float", "fly", "drift", "swim"]);
/**
 * Puts a design right where code can: an object loses a face it was given by mistake, and a drawing that sits
 * small in the middle of its canvas, hangs above the ground or runs off the edge is moved and scaled to fill
 * it (its longer side 94 of the 100 units, its lowest part on the ground).
 */
export function fitDesign(thing: Thing, alive: boolean): Thing {
  let parts = thing.parts;
  // (an animal nobody has a body for is seen from the side: one eye. Two eyes or a mouth are a face, and that goes)
  const isFace = parts.filter((p) => p.role === "eye").length > 1 || parts.some((p) => p.role === "mouth");
  if (!alive) parts = parts.filter((p) => !isFace || !["eye", "pupil", "mouth", "nose"].includes(p.role)).map((p) => (["eye", "pupil", "nose"].includes(p.role) ? { ...p, role: "detail" } : p));
  const b = thingBounds(parts), w = b.x1 - b.x0, h = b.y1 - b.y0, span = Math.max(w, h);
  if (!parts.length || span < 1) return { ...thing, parts };
  const floats = FLOATS.has(thing.motion);
  const off = b.x0 < -1 || b.x1 > 101 || b.y0 < -1 || b.y1 > 101, small = span < 80, hangs = !floats && b.y1 < 94, aside = Math.abs((b.x0 + b.x1) / 2 - 50) > 8;
  if (!off && !small && !hangs && !aside) return { ...thing, parts };
  const s = small || off ? Math.min(94 / w, (floats ? 94 : 96) / h, 5) : 1;
  const cx = (b.x0 + b.x1) / 2, bottom = floats && !off && !small ? b.y1 : floats ? 50 + (h * s) / 2 : 99;
  return { ...thing, parts: parts.map((p) => ({ ...p, x: 50 + (p.x - cx) * s, y: bottom + (p.y - b.y1) * s, w: p.w * s, h: p.h * s, ...(p.thick ? { thick: p.thick * s } : {}) })) };
}
/**
 * What is wrong with a design, in words the designer can act on (nothing = it holds up): too few real parts,
 * a drawing that is almost all white, or one that does not make a shape on its canvas.
 */
export function judgeDesign(thing: Thing, alive: boolean): string[] {
  const why: string[] = [];
  const parts = thing.parts.filter((p) => p.role !== "glow");
  const area = (p: Thing["parts"][number]) => (p.shape === "line" || p.shape === "arc" ? Math.max(p.w, p.h) * (p.thick ?? Math.max(1.5, Math.min(p.w, p.h))) : p.shape === "text" ? p.w * p.h * 0.4 : p.w * p.h * (p.shape === "rect" || p.shape === "round" || p.shape === "cylinder" ? 1 : 0.75));
  // a real part is one you can see at the size a prop is shown; a pattern, a label and a repeat do the work of several
  const real = parts.filter((p) => area(p) >= 10);
  const worth = real.length + real.filter((p) => p.pattern).length * 2 + ((thing.repeat?.count ?? 1) > 1 ? 2 : 0);
  if (alive ? real.length < 6 : worth < 3) why.push(alive ? `only ${real.length} parts that can be seen: a creature needs a body, a head, limbs and a face (10 to 24 parts)` : `only ${real.length} part(s) that can be seen: draw the object's body and its two or three telling features (3 to 9 parts, or a pattern)`);
  if (parts.length) {
    const b = thingBounds(parts), w = b.x1 - b.x0, h = b.y1 - b.y0;
    if (Math.max(w, h) < 40 || Math.min(w, h) < 6) why.push(`the drawing is ${Math.round(w)} x ${Math.round(h)} on a 100 x 100 canvas: make it fill the canvas`);
    // how much of it is white: by area, a pattern or a clipped label counting for the part it is on
    let total = 0, white = 0;
    for (const p of real) { if (p.clip) continue; const a = area(p); total += a; white += a * (pale(p.color) ? (p.pattern ? (pale(p.color2 ?? "#000000") ? 1 : 0.45) : 1) : 0); }
    for (const p of real) if (p.clip && !pale(p.color)) white -= Math.min(white, area(p) * 0.6);
    if (total > 0 && white / total > 0.7) why.push("it is almost all white, so it disappears on a pale sky or a page: give its body the object's real colour (a white thing is drawn off-white #f3ecdd with a coloured band, rim or pattern)");
    const colours = new Set(real.flatMap((p) => [p.color, ...(p.pattern && p.color2 ? [p.color2] : [])]));
    if (real.length >= 3 && colours.size < 2) why.push("everything is one colour: use 2 to 4 colours so its features can be told apart");
  }
  return why;
}

/**
 * Designs the listed things (at most six: every call costs a little, and a reel shows only so much).
 * `alive` are the ones that act as characters; the rest are objects and get no face.
 */
export async function designThings(call: Caller | null, t: SceneTimeline, ids: string[], alive: Set<string>, look?: Look, deadline?: number): Promise<{ things: Thing[]; sources: Record<string, Source> }> {
  const out = [...(t.things ?? [])];
  const sources: Record<string, Source> = {};
  const system = creatureSystem(t.template);
  await Promise.all([...new Set(ids)].slice(0, 6).map(async (id) => {
    const i = out.findIndex((x) => x.id === id);
    if (i < 0) return;
    const was = out[i];
    // a living thing the creature kit has is drawn by its rigs: free, instant, seeded, and it walks, flies and talks.
    // A four-legged animal, a bird or a fish needs nothing more (a 3D stage builds it solid); an insect, a robot or a
    // ghost still gets a designed card for 3D, with the kit drawing it on the 2D stages
    if (alive.has(id) || was.voice) {
      const kit = kitCreatureThing(was, hash32(t.title ?? ""));
      if (kit?.solid) { out[i] = kit.thing; sources[id] = "fallback"; console.info(`[studio] ${id}: from the creature kit (${kit.thing.creature?.words})`); return; }
      if (kit) out[i] = { ...was, creature: kit.thing.creature, height: kit.thing.height };
    }
    // an object the prop library names exactly is drawn from the library: free, instant, and varied by seed
    if (!alive.has(id) && !was.voice) {
      // a picture is said as data, a thing with parts that move is made in code: when its words say enough, nobody is asked
      const made = readyMade(was), drawn = pictureKindOf(was.what || id);
      if (made && (!call || !(drawn ? /^(?:photo|painting|drawing|map)$/.test(drawn) : !machineSize(was.what || id) && (was.what ?? "").split(/\s+/).length > 7))) { out[i] = made; sources[id] = "fallback"; console.info(`[studio] ${id}: made in code (${made.parts.length} parts)`); return; }
      const lib = drawn ? null : libraryThing(was, true);
      if (lib) { out[i] = lib; sources[id] = "fallback"; console.info(`[studio] ${id}: from the prop library (${lib.parts.length} parts)`); return; }
      // not an object the library knows, but an animal the creature kit has (a goat standing in the yard)
      const kit = kitCreatureThing(was, hash32(t.title ?? ""));
      if (kit?.solid) { out[i] = kit.thing; sources[id] = "fallback"; console.info(`[studio] ${id}: from the creature kit (${kit.thing.creature?.words})`); return; }
    }
    const order = [
      alive.has(id) ? "It is ALIVE and acts in the story like a character: give it a face." : pictureKindOf(was.what || id) ? `It is a PICTURE (${pictureKindOf(was.what || id)}): answer with "picture", saying what the story shows in it. No "parts" are needed. The people are: ${(t.characters ?? []).map((c) => `${c.id} (${c.name || c.id})`).join(", ") || "nobody"}.` : "It is an OBJECT: no eyes, no mouth, no arms, no legs of a person: its real parts in their real proportions, seen from the side that shows best what it is. Only if it is an ANIMAL: that animal from the side as it is really built, on its own number of legs, with one plain round eye, no eyebrows, never standing up like a person.",
      look ? `The reel's accent colour is ${look.accent}: use it for one detail where it fits.` : "",
    ].filter(Boolean).join(" ");
    // a design that parses but does not hold up is sent back with what is wrong; the best one seen is kept in case nothing better comes
    let spare: Thing | null = null;
    // (whoever is alive is designed with the cast: no second drawing is asked for)
    const { value, source } = await ask<Record<string, unknown>, Thing | null>(alive.has(id) || was.voice ? null : call, "creature", {
      system, user: creatureUser(t, was, order), schema: z.record(z.string(), z.unknown()),
      repair: (raw) => {
        const p = ThingSchema.safeParse({ ...raw, id, voice: was.voice });
        // a picture's parts are made from what is in it (details.ts gives its people their looks)
        if (p.success && p.data.picture && !alive.has(id)) { const base = readyMade(was); return { ...p.data, prop: undefined, repeat: undefined, height: base?.height ?? p.data.height, parts: base?.parts ?? p.data.parts, picture: p.data.picture }; }
        if (!p.success || !p.data.parts.length) return null;
        const fit = fitDesign(p.data, alive.has(id)), why = judgeDesign(fit, alive.has(id));
        if (!why.length) return fit;
        if (fit.parts.length >= 2 && (!spare || fit.parts.length > spare.parts.length)) spare = fit;
        throw new Error(why.join("; "));
      },
      fallback: () => spare ?? readyMade(was),
      maxTokens: STAFF.creature.maxTokens, temperature: STAFF.creature.temperature, timeoutMs: STAFF.creature.timeoutMs, deadline, label: `creature designer (${id})`,
    });
    sources[id] = source;
    if (value) { out[i] = out[i].creature ? { ...value, creature: out[i].creature, height: out[i].height } : value; console.info(`[studio] ${id}: ${value.parts.length} parts. ${value.look?.slice(0, 90) ?? ""}`); }
  }));
  return { things: withStandIns(out, alive, look?.accent), sources };
}
