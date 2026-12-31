import { firstJsonObject } from "../../json";
import { TIME_SCALE, type Caller } from "../../studio/ask";
import { GUIDE } from "../guide";
import { isObj, objs, onlyBoxes } from "../tidy";
import { pngOf } from "./picture";
import { bareName, KIT_TYPES, tidyColors, tidyDrawing, type Drawing, type KitEntry, type KitType } from "./shape";
import type { KitStore } from "./store";

/**
 * What a story needs and nobody has drawn yet. A cheap model reads the story against the pen's own lists (find); what the kit has
 * already is taken from it (match); the rest is drawn by a stronger one while the director is at work, looked at by the cheap one,
 * drawn again once when it is not good, and kept for the next story. Anything that fails is simply not there: the director then
 * draws it in his own simple way, as before.
 */
export type Need = { name: string; type: KitType; bangla?: string; what: string; here: string; slots: string[]; size?: number; aliases: string[]; /** shown to nobody else: somebody's own shop sign, a famous character's looks */ own?: boolean; for?: string };
export type KitPlan = { /** what the director is told */ brief: string; needs: Need[]; /** ready some time later, by name */ drawings: Promise<Record<string, Drawing>>; notes: string[] };
export type Kit = { prepare(story: string, o: { until: number; wish?: string }): Promise<KitPlan | null>; /** what the film really shows, with the colours it was given */ filmed(names: string[], looks: { name: string; colors: Record<string, string> }[]): Promise<void> };

const cut = (a: string, b: string) => { const i = GUIDE.indexOf(a), j = GUIDE.indexOf(b, i); return i < 0 || j < 0 ? "" : GUIDE.slice(i, j); };
/** the pen's own lists, out of the director's guide, so that there is one list only */
export const PEN_HAS = () => `ANIMALS: ${/"kind":"([a-z|]+)"/.exec(GUIDE)?.[1].replace(/\|/g, " ") ?? ""}\nPEOPLE: any man, woman, child or old person, with hats, beards, glasses, scarves and every kind of clothes (also a white-sheet ghost); no other creature.\n${cut("PLACES:", "THINGS that")}${cut("THINGS that", "DRAW:")}MOVEMENTS:${cut(" pose: ", " fx: ")}`.replace(/\bhelmet\b/, "helmet(for a motorbike, the face is free)").replace(/\brobot\b/, "robot(a small toy)");
export const FIND = `You keep the drawing kit of a 2D cartoon film machine. You read a story and find what must be SEEN in its film and what the kit cannot show yet. Answer with ONE JSON object and nothing else.
{"seen":["1: dog = dog","2: rocket = rocket; space helmet (a glass bowl over the head) = NEW","4: fountain = NEW"],"missing":[{"name":"fountain","type":"thing","bangla":"ফোয়ারা","aliases":["water_fountain"],"what":"...","here":"...","slots":["liquid"],"size":2.2,"need":1}]}
seen: first go through the story, line by line, and write down every being, thing, place and movement one must see, in full words and with what it looks like, then "= <the kit's name>" when the kit's drawing looks like that, or "= NEW". Everything NEW comes into "missing".
name: one or two English words, the most GENERAL name, so that other stories can use the drawing: "fountain", never "diamond_fountain"; "alien", never the name somebody has in this story; "toothbrush", never "giant_toothbrush" (the kit can draw everything larger, smaller and in another colour).
type: "thing" (stands or is held) | "creature" (it acts, walks or talks, and is neither a human being nor an animal of the list: alien, robot that speaks, dragon, jinn, a talking mango) | "scenery" (a whole place whose sky and ground no backdrop of the kit shows: Mars, the moon, the bottom of the sea, inside a volcano) | "sky" (hangs in the sky: a planet, a ufo, a rainbow) | "worn" (goes over the WHOLE head, like a space helmet or an animal mask; an ordinary hat is not) | "move" (a bodily movement no pose of the kit can show and the story depends on).
what: one sentence for any story: what it is and by which parts a child knows it at once. here: how it looks in this story. No names of people in either.
slots: 1 to 4 short words for the colours that may differ from story to story (liquid, body, trim, skin). What is special here goes into "here" and into a slot, never into the name.
size: its height in metres, a cup 0.12, a door 2, a house 4. need: 1 when the story is not understood without it, else 2.
own: 1 for a real brand, a real person's likeness or a famous character of somebody else: give it a general name ("robot_cat") and describe a new, different one of our own; else leave it out.
RULES. Take the kit's thing whenever it looks nearly the same (a rickety chair is a chair, a palace may be a house). But a thing that shares only the WORD is missing: the kit's "helmet" is a rider's helmet, a glass space helmet is another thing; the kit's "cart" carries hay, a fuchka cart is another one. The kit draws only what the word usually means in a village or a town. Leave out what is only spoken of, feelings, sounds, light, words on a screen, and small parts of something else. A place with an ordinary sky and ground (a bank, a hospital room, an office) is no scenery: list the one thing that makes it known instead. At most 8, the most needed first; {"missing":[]} is a good answer for an everyday story.`;

const STYLE = `You draw for the kit of a 2D cartoon film machine: bold, funny, clean cartoon drawings, like a good children's cartoon. A drawing is JSON; the pen adds a thick dark ink outline and a soft shade to the solid shapes by itself.
Shapes, painted in order from back to front:
["el",x,y,rx,ry,colour] an oval with ink. ["poly",[[x,y],...],colour] straight corners, with ink. ["blob",[[x,y],...],colour] a smooth closed curve THROUGH the points, with ink: best for anything organic. ["line",[[x,y],...],width,colour] a smooth band with ink round it (a pipe, a leg, a cable).
Without ink: ["mark",[[x,y],...],width,colour] highlights, folds, scratches. ["flat",[[x,y],...],colour] a smooth patch: light, reflections, spots. ["glow",x,y,rx,ry,colour] a half transparent oval: shine, glass.
A colour is "#rrggbb" or "$slot", a slot of "colors" that a later story may change. Whatever is special to this story goes into a slot, never into the form. Use the slots you are given, and at most three more.
How to draw well: think first of the outline a child would know at once. Big clear forms first, then the two or three parts that make it THIS thing, then few details, then highlights. Parts touch and overlap where they are joined, nothing floats by accident. Strong clear colours, 4 to 6 of them; never one big box. No letters or words.
"anim" (0 to 4 entries) lets parts move softly: {"of":[first,last] (places of the shapes in the list, from 0),"move":"sway|flap|spin|bob|drift|pulse|twinkle|flow","at":[x,y] the point it turns round,"by":degrees or units,"sec":1.5}. flow makes light run along lines and marks (falling water). Only what would really move.
Answer with ONE JSON object and nothing else.`;
const HOW: Record<KitType, string> = {
  thing: `A THING. Field: x -50 to 50 (up to -90..90 when it is wide), y from 0, the ground, up to 100: use the whole height. 10 to 40 shapes. Seen from the side or a little from the front.
{"size":2.2,"colors":{"slot":"#.."},"shapes":[...],"anim":[...],"variations":[{"name":"..","colors":{"slot":"#.."}},{..}],"why":"one sentence: why it is drawn like this"}`,
  sky: `SOMETHING THAT HANGS IN THE SKY. Field: x -50 to 50, y 0 to 100, its middle at 0,50; no ground, no sky behind it. 6 to 30 shapes.
{"size":1.5,"colors":{..},"shapes":[...],"anim":[...],"variations":[{..},{..}],"why":".."}`,
  worn: `SOMETHING THAT GOES OVER THE WHOLE HEAD of a person or an animal. Field: the head under it is an oval from x -34 to 34 and y 14 to 82, its face looks at us. Your thing goes round it: its collar at y 0 to 18, its top at about 98, x -48 to 48. The face MUST be seen: in front of it put nothing solid, only "glow" and thin "mark"s; the shell round the face is a "line". 5 to 20 shapes.
{"size":0.5,"colors":{..},"shapes":[...],"variations":[{..},{..}],"why":".."}`,
  scenery: `A WHOLE PLACE behind the people. "sky": 2 to 4 colours from top to horizon. "stars":1 when stars are seen. "ground": 2 colours, at the horizon and near us. "shapes": the far things that stand on the horizon (hills, rocks, reefs, towers): x -160 to 160, y 0 (the horizon) up to 25..75, the furthest first and paler; they reach a little below 0 so that no gap is seen; 6 to 24 shapes. "floor": what lies on the ground, seen flat from above (craters, cracks, puddles): x -160 to 160, y -4 down to -95, wide and low ovals, small near the horizon and large near us, not in the middle where the people stand (x -30 to 30); 4 to 16 shapes. The picture is repeated to the left and to the right, turned round, so nothing important touches x -160 or 160. No people, no planet, no sun or moon (they are hung up separately).
{"sky":["#..","#.."],"stars":0,"ground":["#..","#.."],"colors":{..},"shapes":[...],"floor":[...],"variations":[{..}],"why":".."}`,
  creature: `A CREATURE THAT ACTS. The machine gives it a body that walks, sits, holds and dances; you draw what makes it this creature: its HEAD. "shapes": the head alone with ears, horns, antennae, hair: x -60 to 60, the chin at y 0, the crown at about 100 (antennae and horns may go to 150); 6 to 25 shapes. Draw NO eyes and NO mouth, the machine draws living ones: "eyes":[[x,y,radius],...] (1 to 5, radius 9 to 24, big ones are charming, at least 2 apart from each other), "mouth":[x,y,width] (width 25 to 50, low enough to be clear of the eyes). What it wears, holds or carries only in this story (glasses, a hat, a scarf, a book) is NOT drawn: the machine puts it on, and the next story has the same creature without it. Where they go the head is one plain surface of "$skin". "big": size of the head, 1 is a human's, 1.2 to 1.6 is cute. "body":{"base":"person" (two legs, hands) or the four-legged animal of the machine whose body fits (cat dog cow horse elephant lion bear crocodile ...),"height":1.2 metres,"build":0.7 to 1.5,"skin":"$skin","wear":"bare|shirt|tshirt|sweater|shorts|panjabi|lungi|vest|coat|uniform|saree|kameez|frock|gown","top":"$suit","bottom":"$suit","belly":"$..."}. "back": wings, tail or shell, seen behind the whole body: x -80 to 80, y 0 the feet, 100 the crown (a four-legged one looks to the right, its back at y 60, its tail at x -45); 0 to 10 shapes; "backAnim" moves them as "anim" moves the head's parts (wings: flap or sway round where they are joined).
{"colors":{"skin":"#..",..},"shapes":[...],"anim":[...],"eyes":[[..]],"mouth":[..],"big":1.2,"body":{..},"back":[...],"backAnim":[...],"variations":[{..},{..}],"why":".."}`,
  move: `A MOVEMENT of the body, seen from the side, looking to the right, repeated round and round: 2 to 8 "frames", the last one leads back into the first; "sec": how long one round takes. One frame: {"hip":height of the hip above the feet's ground in leg lengths (0.95 standing, 0.35 squatting),"lean":the back's lean forward in radians (0 upright, 1 bent far over, -0.4 back),"up":how high the whole body is off the ground in leg lengths,"turn":the whole body turned forward in radians (1.4 lying on the belly in the air, -1.4 on the back),"f":[[x,y],[x,y]] the two feet from under the hip in leg lengths, x forward, y up from the ground,"a":[[x,y],[x,y]] the two hands from the shoulder in arm lengths, x forward, y DOWN (0.93 hanging, -0.9 straight up); nobody can reach further than 1}.
Example, digging: {"sec":0.9,"frames":[{"hip":0.8,"lean":0.75,"up":0,"turn":0,"f":[[-0.35,0],[0.4,0]],"a":[[0.35,0.85],[0.55,0.75]]},{"hip":0.72,"lean":0.95,"up":0,"turn":0,"f":[[-0.35,0],[0.4,0]],"a":[[0.6,0.9],[0.85,0.7]]},{"hip":0.9,"lean":0.3,"up":0,"turn":0,"f":[[-0.35,0],[0.4,0]],"a":[[-0.5,0.2],[-0.25,-0.05]]}],"why":".."}
Make it big and clear, as an animator would: a silhouette nobody can mistake.`,
};
const words = (s: string) => new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !/^(the|and|for|with|that|this|from|its|has|are|one|who|which|when|small|large|big|round|used|made|known|like|top|two)$/.test(w)));
/** the few of the kit that may be the same thing: by the words of their names and what is said of them */
export function alike(n: Need, all: KitEntry[], max = 6): KitEntry[] {
  const a = words([n.name, ...n.aliases].join(" ")), b = words(n.what);
  return all.filter((e) => e.type === n.type || (n.type !== "move" && e.type !== "move" && n.type !== "scenery" && e.type !== "scenery")).map((e) => { const c = words([e.name, ...e.aliases].join(" ")), d = words(e.what); let s = 0; for (const w of a) s += c.has(w) ? 4 : d.has(w) ? 2 : 0; for (const w of b) s += c.has(w) ? 2 : d.has(w) ? 0.5 : 0; return { e, s }; }).filter((x) => x.s >= 3).sort((x, y) => y.s - x.s || y.e.uses - x.e.uses).slice(0, max).map((x) => x.e);
}
export const sameName = (n: Need, all: KitEntry[]) => { const mine = [n.name, ...n.aliases]; return all.find((e) => e.type === n.type && e.name === n.name) ?? all.find((e) => e.type === n.type && [e.name, ...e.aliases].some((x) => mine.includes(x))); };

export function readNeeds(raw: unknown, has: (name: string, type: KitType) => boolean, max: number): Need[] {
  const out: Need[] = [];
  for (const m of objs(isObj(raw) ? raw.missing : []).sort((a, b) => (Number(a.need) || 1) - (Number(b.need) || 1))) {
    // (a giant toothbrush is a toothbrush, drawn larger)
    const name = bareName(m.name).replace(/^(?:(?:giant|huge|big|large|small|tiny|little|old|new|golden|silver|magic|magical|beautiful|broken)_)+(?=.)/, ""), type = String(m.type) as KitType, str = (v: unknown, k: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, k) : "");
    if (!name || !KIT_TYPES.includes(type) || has(name, type) || out.some((x) => x.name === name)) continue; const size = Number(m.size);
    out.push({ name, type, what: str(m.what, 260) || name, here: str(m.here, 260), slots: (Array.isArray(m.slots) ? m.slots : []).map((s) => bareName(s).replace(/_/g, "")).filter(Boolean).slice(0, 4), aliases: (Array.isArray(m.aliases) ? m.aliases : []).map(bareName).filter((x) => x && x !== name).slice(0, 5), ...(str(m.bangla, 40) ? { bangla: str(m.bangla, 40) } : {}), ...(size > 0 ? { size: Math.min(9, size) } : {}), ...(Number(m.own) ? { own: true } : {}) });
    if (out.length >= max) break;
  }
  return out;
}
const USE: Record<KitType, (n: string) => string> = {
  thing: (n) => `a thing: use it by its name like any other ("what":"${n}"), standing, held or as a piece of a place`,
  creature: (n) => `somebody of the cast: {"id":"..","kind":"${n}","height":..}; walks, talks, holds and feels like a person, needs no hair and no clothes from you; "glasses":1 gives glasses`,
  scenery: (n) => `a whole place: "places":{"..":{"backdrop":"${n}","pieces":[]}}; it has its own sky and ground`,
  sky: (n) => `hangs in the sky of a place: put {"what":"${n}","x":0.8} under its "pieces"; for a picture of it alone, the camera on it and nobody in "who"`,
  worn: (n) => `goes over the head: "worn":"${n}" in a beat, it stays on in the next shots until "worn":"none"; before that it can be held`,
  move: (n) => `a movement: "pose":"${n}" in a beat, for people and animals`,
};
export function briefOf(needs: Need[], known: Record<string, Drawing>): string {
  if (!needs.length) return ""; return `DRAWN FOR THIS STORY by our artist, as good as the things of your list. Use each of them wherever the story shows it, by exactly this name, and never draw it again under "draw":\n${needs.map((n) => { const d = known[n.name], slots = d ? Object.keys(d.colors ?? {}) : n.slots, looks = (d?.variations ?? []).map((v) => v.name).filter(Boolean); return `- ${n.name}: ${n.what}${n.here ? ` Here: ${n.here}` : ""} ${USE[n.type](n.name)}.${n.type === "thing" && (d?.size ?? n.size) ? ` ${d?.size ?? n.size} m high.` : ""}${slots.length && n.type !== "move" ? ` Its colours can be set where it is used, only when they should differ from the usual: "colors":{${slots.map((s) => `"${s}":"#.."`).join(",")}}${looks.length ? ` or "look":"${looks.join("|")}"` : ""}.` : ""}`; }).join("\n")}`;
}

export type KitOptions = { /** new drawings one film may cost */ max: number; has: (name: string, type: KitType) => boolean };
export function growingKit(call: Caller, store: KitStore, o: KitOptions): Kit {
  let mine = new Map<string, KitEntry>();
  const ask = async (role: "finder" | "drawing", system: string, user: string, ms: number, until: number, image?: string, step = 0): Promise<unknown> => { const t = Math.min(ms * TIME_SCALE, until - Date.now()); if (t < 4000) throw new Error("no time left"); return firstJsonObject(await call(role, { messages: [{ role: "system", content: system }, { role: "user", content: user }], temperature: role === "drawing" ? 0.7 : 0.2, maxTokens: role === "drawing" ? 12_000 : 5000, timeoutMs: t, step, ...(image ? { image } : {}), think: role === "drawing" ? "medium" : false })); };
  /** a stranger looks at it */
  async function look(n: Need, d: Drawing, until: number): Promise<{ score: number; wrong: string; png: string } | null> {
    const png = await pngOf(d); if (!png) return null;
    const v = await ask("finder", `You are the strict art director of a children's cartoon. You see one drawing. Answer with ONE JSON object: {"see":"what it shows, before you read on, in a few words","score":0 to 10,"wrong":"the one to three worst faults, short, with the place; empty if none"}. 9: lovely and known at once. 7: good enough for the film. 5: one guesses what it is. 3: broken, ugly or something else. Faults that count: not recognisable, parts that float or are cut off, parts in the wrong place, plain boxes, a face that is covered, muddy colours.`, `It is meant to be: ${n.name.replace(/_/g, " ")}. ${n.what}${n.here ? ` In this story: ${n.here}` : ""}${n.type === "creature" ? " (Judge the head, wings and colours; the body is only a stand-in.)" : n.type === "move" ? " (A movement, picture by picture, played round and round; the figure is only a stand-in.)" : n.type === "worn" ? " (The brown face inside is only there to show how it is worn.)" : ""}`, 30_000, until, png);
    const s = isObj(v) ? Number(v.score) : NaN; return Number.isFinite(s) ? { score: s, wrong: String((v as { wrong?: unknown }).wrong ?? "").slice(0, 400), png } : null;
  }
  async function draw(n: Need, until: number, notes: string[]): Promise<Drawing | null> {
    const t0 = Date.now(), brief = `Draw: ${n.name.replace(/_/g, " ")}. ${n.what}\nIn this story: ${n.here || "nothing special"}\nColour slots: ${n.slots.join(", ") || "yours to choose"}.${n.size && n.type === "thing" ? ` Its height: ${n.size} m.` : ""}${n.type === "move" ? "" : " Give 2 variations of the colours."}`, system = `${STYLE}\n\n${HOW[n.type]}`;
    let d: Drawing | null = null, why = "", raw: unknown;
    for (let k = 0; k < 2 && !d; k++) try { raw = await ask("drawing", system, `${brief}${why ? `\n\nYour last answer could not be used: ${why}. Again, the whole JSON.` : ""}`, 75_000, until, undefined, k); const q = tidyDrawing(raw, n.type, n.name); if (typeof q === "string") why = q; else if (q.type === "thing" && onlyBoxes(q)) why = "it is only a box or two"; else d = q; } catch (e) { why = e instanceof Error ? e.message.slice(0, 120) : String(e); }
    if (!d) { notes.push(`${n.name}: not drawn (${why})`); return null; }
    let v = await look(n, d, until).catch(() => null);
    if (v && v.score < 7) try {
      const q = tidyDrawing(await ask("drawing", system, `${brief}\n\nThis picture is your drawing as the pen painted it. Its JSON:\n${JSON.stringify(raw)}\n\nThe art director says: ${v.wrong || "it is not good enough"}. Look at the picture yourself, then answer with the whole improved JSON.`, 75_000, until, v.png), n.type, n.name);
      if (typeof q !== "string") { const v2 = await look(n, q, until).catch(() => null); if (!v2 || v2.score >= v.score) { d = q; v = v2 ?? v; } }
    } catch { /* (the first one stays) */ }
    notes.push(`${n.name}: drawn in ${Math.round((Date.now() - t0) / 1000)} s${v ? `, ${v.score} of 10` : ""}`);
    // (a poor one is not shown and not kept: the director finds another way)
    if (v && v.score < 4) return null;
    if (isObj(raw) && typeof raw.why === "string") d.why = /^.{40,400}[.!?](?=\s|$)/s.exec(raw.why)?.[0] ?? raw.why.slice(0, 400);
    if (!n.own && (!v || v.score >= 6)) try { const { why: reason, ...drawing } = d; const e = await store.add({ name: n.name, type: n.type, aliases: n.aliases, ...(n.bangla ? { bangla: n.bangla } : {}), what: n.what, ...(reason ? { why: String(reason) } : {}), drawing: drawing as Drawing, ...(v ? { score: v.score } : {}) }); mine.set(n.name, e); } catch (e) { notes.push(`${n.name}: not kept (${e instanceof Error ? e.message.slice(0, 100) : e})`); }
    delete d.why; return d;
  }
  return {
    async prepare(story, { until, wish }) {
      const notes: string[] = [], t0 = Date.now(); mine = new Map();
      try {
        const all = store.all().catch((e) => { notes.push(`the kit cannot be read: ${e instanceof Error ? e.message.slice(0, 80) : e}`); return [] as KitEntry[]; });
        const raw = await ask("finder", FIND, `THE KIT HAS:\n${PEN_HAS()}\n\nTHE STORY:\n${story}${wish ? `\n\nThe film is made already. Now the client wishes: "${wish}". List only what THIS WISH needs and the kit does not have.` : ""}`, 40_000, Math.min(until, Date.now() + 45_000 * TIME_SCALE));
        const kit = await all, needs = readNeeds(raw, o.has, 8), known: Record<string, Drawing> = {};
        const take = (n: Need, e: KitEntry) => { mine.set(e.name, e); n.name = e.name; n.type = e.type; known[e.name] = { ...e.drawing, name: e.name, type: e.type }; };
        const open: { n: Need; like: KitEntry[] }[] = []; for (const n of needs) { const e = n.own ? undefined : sameName(n, kit); if (e) take(n, e); else if (!n.own) { const like = alike(n, kit); if (like.length) open.push({ n, like }); } }
        if (open.length) try {
          const v = await ask("finder", `A cartoon film needs some drawings; the kit has some that may be the same thing under another name. Say for each which one can be used just as it is (its colours can be changed), or "" when none looks right to a viewer: a rowing boat is no ship, a space helmet is no diving mask. Answer with ONE JSON object: {"same":{"<needed>":"<name in the kit or empty>"}}`, open.map(({ n, like }) => `NEEDED ${n.name} (${n.type}): ${n.what} Here: ${n.here}\n${like.map((e) => `  - ${e.name} (${e.type}): ${e.what}`).join("\n")}`).join("\n"), 20_000, until);
          const same = isObj(v) && isObj(v.same) ? v.same : {}; for (const { n, like } of open) { const e = like.find((x) => x.name === bareName(same[n.name])); if (e) { const old = n.name; take(n, e); if (!e.aliases.includes(old) && e.aliases.length < 12) void store.change(e.id, { aliases: [...e.aliases, old] }).catch(() => undefined); } }
        } catch { /* (then they are drawn) */ }
        const had = Object.keys(known), fresh = needs.filter((n) => !known[n.name]).slice(0, o.max), list = needs.filter((n) => known[n.name] || fresh.includes(n)).filter((n, i, l) => l.findIndex((x) => x.name === n.name) === i);
        notes.push(`the kit: ${list.length ? `${had.length ? `has ${had.join(", ")}` : "has nothing of it"}${fresh.length ? `; draws ${fresh.map((n) => n.name).join(", ")}` : ""}` : "nothing is missing"} (${Math.round((Date.now() - t0) / 1000)} s)`);
        const drawings = Promise.all(fresh.map(async (n) => [n.name, await draw(n, until, notes).catch(() => null)] as const)).then((r) => ({ ...known, ...Object.fromEntries(r.filter((x): x is readonly [string, Drawing] => !!x[1])) }));
        return { brief: briefOf(list, known), needs: list, drawings, notes };
      } catch (e) { notes.push(`the kit was not asked: ${e instanceof Error ? e.message.slice(0, 120) : e}`); return { brief: "", needs: [], drawings: Promise.resolve({}), notes }; }
    },
    async filmed(names, looks) {
      const all = names.flatMap((n) => { const e = mine.get(n); return e ? [e] : []; }); if (all.length) await store.used(all.map((e) => e.id));
      // colours nobody had thought of are kept as a variation
      for (const l of looks) { const e = mine.get(l.name), c = tidyColors(l.colors); if (!e) continue; const own = Object.fromEntries(Object.entries(c).filter(([k, v]) => k in (e.drawing.colors ?? {}) && e.drawing.colors![k] !== v)), had = e.drawing.variations ?? []; if (!Object.keys(own).length || had.length >= 8 || had.some((v) => JSON.stringify(v.colors) === JSON.stringify(own))) continue; e.drawing = { ...e.drawing, variations: [...had, { name: `look ${had.length + 1}`, colors: own }] }; await store.change(e.id, { drawing: e.drawing }); }
    },
  };
}
