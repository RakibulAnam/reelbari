import { settle as meaning } from "./sense";
import { grounded, strange } from "./apart"; import { landed, metLater } from "./landed"; import { placed } from "./placed";
import { goalOf } from "./goals";
import { whole } from "./whole";
import { allDo, befalls, unreal, weatherIn } from "./rules";
import { sexAge, soundOf, wordsOf, underWay } from "./sentences";
import { HIGH } from "./stage/spots";
import type { Beat, Deed, Is, Pose, Rec, Sentence } from "./types";

/**
 * What a cheap model leaves out or muddles, put right by rule before anybody plays the record (STORY 4.3, R1 to R15). General
 * rules only: nothing here knows any one story. Each change is noted.
 */
const LOW = new Set<Pose>(["crawl", "lie", "hang", "float", "swim", "climb"]), UPRIGHT = new Set(["laugh", "hug", "give", "open", "close", "dance", "throw", "kick", "shoot", "dribble", "run", "wave", "cook", "write", "work", "jump", "follow", "leave", "go"]);
const CARRIES = new Set(["pull", "lift", "carry", "catch"]), COMES = new Set(["come", "go", "fall", "run", "ride", "row", "climb", "drive", "leave", "follow", "jump", "crawl", "swim"]);
export const VEHICLE = /\bcng\b|auto-?rickshaw|motor-?bike|\blaunch\b|metro|(?<!toy.|paper.)boat|canoe|dinghy|raft|ship|ferry|launch|cycle|bike|scoot|rickshaw|\bcar\b|\bvan\b|truck|lorry|\bbus\b|taxi|jeep|train|tram|plane|horse|cart|wagon|sledge|sled|(?<!toy.|paper.|bottle.)rocket(?!.?(?:toy|model))|helicopter|submarine|\btractor\b|space.?(?:ship|craft)|hot.air.balloon/;
/** our own words for the ground everybody stands on: no piece, no edge */
export const GROUND = /^(?:the-)?(?:ground|floor|road|street|lane|path|court|field|yard|grass|sand|beach|pavement|sidewalk|footpath|water|flood-?water|earth|snow|mud|room|here|there|place|outside|inside|air|sky|side|edge-of-road|roadside|middle|cent(?:er|re)|(?:\S+-)?(?:tracks?|rails?|rail-?lines?|tram-?lines?|railway))$/;
/** where things float and people swim */
export const WET = /(?:^|-)(?:water|sea|river|lake|pond|canal|ocean|stream|waves|flood(?:-?water)?|mid-?river)$/;
export const ANIMAL = /\b(?:cat|kitten|dog|puppy|bird|crow|parrot|pigeon|sparrow|owl|hen|chicken|rooster|duck|goose|cow|calf|goat|sheep|lamb|horse|donkey|monkey|elephant|tiger|lion|bear|fox|rabbit|mouse|rat|squirrel|frog|snake|turtle|tortoise|fish|robot|dragon|ox|oxen|bull|bullock|buffalo|camel|deer|wolf|pig|pony|mule|crocodile|dolphin|whale|shark|crab|lizard|leopard|giraffe|zebra|panda|penguin|swan|eagle|kitty|pup|hound|butterfly|bee|moth|ant|spider)$/;
const EDGE = /^(.*?)-?(?:edge|ledge|rim|brink|gutter|eaves?|side|top|end)$/;
export const text = (i: Is | undefined) => (i ? [i.pose, i.rel, i.of].filter(Boolean).join(" ") : "");
const same = (a: Is | undefined, b: Is | undefined) => text(a) === text(b);
/** the word number at which a deed happens; -1: not in the sentence */
export function wordAt(sentence: string, word: string): number {
  const c = (s: string) => s.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]+/gu, "").trim(), all = wordsOf(sentence).map(c), w = c(word).split(/\s+/).filter(Boolean); if (!w.length) return -1;
  for (const like of [(a: string, b: string) => a === b, (a: string, b: string) => a.startsWith(b), (a: string, b: string) => a.includes(b)]) for (let i = 0; i + w.length <= all.length; i++) if (w.every((x, j) => like(all[i + j], x))) return i;
  return -1;
}
const SAID: [RegExp, Deed["do"]][] = [[/\b(?:casts?|flings?|throws?)\b.*\b(?:net|line)\b/, "throw"], [/\b(?:oars?|paddles?)\b.*\bwater\b|\b(?:pulls?|strokes?|works?|plies)\b.*\b(?:oars?|paddles?)\b/, "row"], [/\b(?:swings?|throws?)\b.*\b(?:gloves?|fists?|punch(?:es)?)\b/, "hit"], [/^(?:\w+ (?:in|up|over|closer) and )?(?:speaks?|talks?|says?|tells?|asks?|explains?|answers?|replies)\b/, "call"], [/\bbarks?\b/, "shout"]];
const near = (a: string, b: string) => { const x = a.toLowerCase(), y = b.toLowerCase(); let n = 0; while (n < x.length && x[n] === y[n]) n++; return (2 * n) / (x.length + y.length || 1); };
/** where a deed belongs when no place is told: our own ids and verbs -> id, what, indoors */
const HOMES: [RegExp, string, string, boolean][] = [
  [/\b(?:river|pond|lake|boat|fish(?:ing)?|swim|row)\b/, "riverbank", "a green river bank", false], [/\b(?:sea|beach|wave|sand)\b/, "beach", "a sea beach", false],
  [/\b(?:bus|car|rickshaw|truck|bicycle|motorbike|drive|road|street)\b/, "street", "a street in the town", false], [/\b(?:well|tree|branch|cow|goat|hen|chicken|dig|spade|kite|rock|garden|flower|seed|broom|tubewell|mango tree)\b/, "yard", "the yard of a village house", false],
  [/\b(?:ball|bat|goal|football|cricket|race)\b/, "field", "a green playing field", false], [/\b(?:cook|stove|pot|pan|kettle|ladle|knife|peel|chop|rice|egg|onion|vegetables?|dough|soup|tea|plate|spoon)\b/, "kitchen", "a small kitchen", true],
  [/\b(?:blackboard|chalk|exam|classroom)\b/, "classroom", "a classroom", true], [/\b(?:laptop|computer|printer|stapler)\b/, "office", "an office", true], [/./, "living-room", "a living room", true],
];

export function repair(rec0: Rec, /** ids of things that are drawn already */ known: readonly string[] = [], /** what the cast is called in the script */ names: Record<string, string> = {}): { rec: Rec; notes: string[]; /** a word that means several things → what it is here */ means: Record<string, string> } {
  const rec: Rec = structuredClone(rec0), notes: string[] = [], N = (s: string) => notes.push(s), of = (s: number): Sentence | undefined => rec.sentences[s - 1];
  // a sentence left out holds the picture: its states go on
  rec.beats = rec.sentences.map((s, i): Beat => rec.beats.find((b) => b.s === s.n) ?? { s: s.n, place: rec.beats.filter((b) => b.s < i + 1).pop()?.place ?? rec.beats[0]?.place ?? rec.places[0].id, deeds: [] });
  // (and one that plays in a place nobody described, as parts written apart may have it, plays where the story just was)
  rec.beats.forEach((b, i) => { if (!rec.places.some((p) => p.id === b.place)) b.place = rec.beats[i - 1]?.place ?? rec.places[0].id; });

  // where nobody says where it is, it is where such a thing is done, and not an empty plain
  if (rec.places.length === 1 && rec.places[0].what === "a plain place") { const all = [...rec.beats.flatMap((b) => b.deeds.flatMap((d) => [d.do, d.to, d.with, d.how, d.end?.of])), ...Object.keys(rec.things)].filter(Boolean).join(" ").replace(/-/g, " "), row = HOMES.find(([re]) => re.test(all)) ?? HOMES[HOMES.length - 1], p = rec.places[0], id = p.id; p.id = row[1]; p.what = row[2]; p.in = row[3]; for (const b of rec.beats) if (b.place === id) b.place = p.id; N(`nobody says where it is: ${p.what}`); }
  notes.push(...whole(rec), ...placed(rec), ...landed(rec));
  // whoever the reel knows by name and who does, says or suffers something belongs to the cast, also when a short answer leaves "cast" out
  for (const [id, name] of Object.entries(names)) if (!rec.cast.some((c) => c.id === id) && (rec.beats.some((x) => x.deeds.some((d) => d.who === id || d.to === id)) || rec.sentences.some((q) => q.says === id))) { rec.cast.push({ id, what: name }); N(`${id} is in the story: cast`); }
  // R23: somebody of the cast under a second id, their name in Latin letters ("person1", called গুল্টু, and "gultu")
  { const ids = new Set([...rec.cast.map((c) => c.id), ...Object.keys(rec.things).filter((x) => rec.beats.some((b) => b.deeds.some((d) => d.who === x))), ...rec.beats.flatMap((b) => b.deeds.map((d) => d.who))]); for (const [id, name] of Object.entries(names)) { const n = soundOf(name), twin = n.length > 1 && !known.includes(id) ? [...ids].find((x) => x !== id && !(x in names) && !known.includes(x) && (x === name.toLowerCase() || !/-/.test(x) && soundOf(x) === n && x.length < 14 && /* (a name in Latin letters is spelt nearly so: "rope" is not Rafi) */ (/[^\x00-\u024f]/.test(name) || near(x, name) > 0.6))) : undefined; if (!twin) continue; const was = rec.start[id]; rec.cast = rec.cast.filter((c) => c.id !== twin || !rec.cast.some((q) => q.id === id)); delete rec.things[twin]; rename(rec, twin, id); if (was && was.pose !== "gone" && rec.start[id]?.pose === "gone") rec.start[id] = was; if (!rec.cast.some((c) => c.id === id)) rec.cast.push({ id, what: name }); N(`${twin} is ${id}`); } }

  // R15: whoever speaks is in the cast; an id nobody knows goes to the nearest name
  // ("ref" is the referee: a shortened word, as long as only one of the cast fits it)
  const cut = (id: string) => { const l = rec.cast.filter((c) => Math.min(c.id.length, id.length) > 2 && (c.id.startsWith(id) || id.startsWith(c.id))); return l.length === 1 ? l[0] : undefined; };
  for (const s of rec.sentences) if (s.says && !rec.cast.some((c) => c.id === s.says) ) { const like = rec.cast.find((c) => c.id.split("-").includes(s.says!) || s.says!.split("-").includes(c.id)) ?? cut(s.says); if (like) { rename(rec, like.id, s.says); N(`${like.id} is ${s.says}`); } else rec.cast.push({ id: s.says, what: "" }); }
  // a cast entry that does nothing, says nothing and is handled like a thing is one (a cat that is only carried)
  for (const c of [...rec.cast]) if (c.id in rec.things) { if (ANIMAL.test(c.id.replace(/-/g, " ")) && !/\b(?:toy|teddy|stuffed|paper|wooden|clay)\b/.test(`${c.id.replace(/-/g, " ")} ${c.what}`) || rec.beats.some((b) => b.deeds.some((d) => d.who === c.id)) || rec.sentences.some((s) => s.says === c.id)) delete rec.things[c.id]; else { rec.cast = rec.cast.filter((x) => x !== c); delete rec.start[c.id]; } }
  // what the reel has a drawing of already keeps that name
  for (const k of known) if (!(k in rec.things) && !rec.cast.some((c) => c.id === k)) { const w = k.split("-"), like = Object.keys(rec.things).find((x) => !known.includes(x) && x.split("-").some((y) => y.length > 2 && w.includes(y))); if (like) { rename(rec, like, k); rec.things[k] = rec.things[like]; delete rec.things[like]; for (const p of rec.places) p.has = p.has.map((h) => (h === like ? k : h)); N(`${like} is ${k}`); } }
  { const text = rec.sentences.map((s) => s.text).join(" ").normalize("NFC").toLowerCase(), used = (id: string) => rec.sentences.some((s) => s.says === id) || rec.beats.some((b) => b.deeds.some((d) => [d.who, d.to, d.with, d.end?.of].includes(id) || !!d.then && (id in d.then || Object.values(d.then).some((v) => typeof v === "string" && v.split(" ").includes(id))))) || Object.values(rec.things).some((v) => v.split(" ").includes(id)); rec.cast = rec.cast.filter((c) => { const name = names[c.id]; if (!name || used(c.id) || wordsOf(`${name} ${c.id.replace(/-/g, " ")}`.normalize("NFC").toLowerCase()).some((w) => w.length > 1 && text.includes(w.replace(/\d+$/, "")))) return true; delete rec.start[c.id]; N(`${c.id} is not in the script`); return false; }); }
  const isThing = (id: string) => id in rec.things && !rec.cast.some((c) => c.id === id);
  const real = rec.cast.filter((c) => c.id !== "me"); if (real.length && rec.cast.length > real.length && /* (in an explainer "me" shows it to a child, a friend, a patient) */ (Object.keys(names).length || !rec.beats.some((b) => b.deeds.some((d) => d.who === "me")))) { /* R10 */ rec.cast = real; delete rec.start.me; for (const b of rec.beats) b.deeds = b.deeds.filter((d) => d.who !== "me"); N("me is nobody in a story"); }
  // who does something and is not in the cast: a thing that acts (a ball that rolls), or somebody the model forgot to list
  for (const b of rec.beats) for (const d of b.deeds) if (!rec.cast.some((c) => c.id === d.who) && !isThing(d.who)) {
    const like = rec.cast.find((c) => c.id.split("-").includes(d.who) || d.who.split("-").includes(c.id)) ?? cut(d.who) ?? rec.cast.map((c) => ({ c, k: near(c.id, d.who) })).filter((x) => x.k > 0.7).sort((x, y) => y.k - x.k)[0]?.c;
    if (like) d.who = like.id; else if (d.end || WET.test(d.who) || /^(?:other|fall|burst|open|close)$/.test(d.do)) rec.things[d.who] ??= "in place"; else rec.cast.push({ id: d.who, what: d.who.replace(/-/g, " ") });
  }
  // a living thing the model put with the things but lets act by its own will is somebody (a cat that jumps); one that is only handled stays a thing
  for (const id of Object.keys(rec.things)) if (known.includes(id) && ANIMAL.test(id.replace(/-/g, " ")) && !rec.cast.some((c) => c.id === id) && rec.beats.some((b) => b.deeds.some((d) => d.who === id && !/^(?:other|fall|open|close)$/.test(d.do)))) { const m = /^(on|in|under|beside|behind|before|at) (\S+)/.exec(rec.things[id]); rec.start[id] ??= { pose: "stand", ...(m ? { rel: m[1] as Is["rel"], of: m[2] } : {}) }; delete rec.things[id]; rec.cast.push({ id, what: id.replace(/-/g, " "), living: true }); N(`${id} lives`); }
  const cast = new Set(rec.cast.map((c) => c.id));
  // (an empty first picture is no picture: whoever its sentence names is seen in it)
  { const b = rec.beats[0], s = b && rec.sentences[b.s - 1]; if (s && !b.deeds.length && !s.says && Object.values(rec.start).every((i) => i.pose === "gone")) { const w = new Set(wordsOf(s.text.normalize("NFC").toLowerCase())); for (const c of rec.cast) if ([c.id, names[c.id] ?? ""].some((x) => x && x.normalize("NFC").toLowerCase().split(/[\s-]+/).some((q) => w.has(q)))) { rec.start[c.id] = { pose: "stand" }; N(`${c.id} is in the first picture`); } } }
  // (an animal or a machine whose own sentence comes in a later place is not in the first picture)
  { const first = rec.beats[0]?.place, seen = (q: Beat, id: string) => q.deeds.some((d) => [d.who, d.to, d.with, d.end?.of].includes(id)) || wordsOf(rec.sentences[q.s - 1].text.toLowerCase()).includes(id.split("-").pop()!); for (const c of rec.cast) if ((c.living || ANIMAL.test(c.id.replace(/-/g, " ")) || VEHICLE.test(c.id.replace(/-/g, " "))) && rec.start[c.id] && rec.start[c.id].pose !== "gone") { const at = rec.beats.filter((q) => seen(q, c.id)); if (at.length && !at.some((q) => q.place === first || /* (it lies there when the story comes to it: metLater) */ /^(?:lie|sit)$/.test(rec.start[c.id].pose) && q.deeds.some((d) => d.who === c.id || d.to === c.id)) && !Object.values(rec.start).some((i) => i.of === c.id)) { rec.start[c.id] = { pose: "gone" }; N(`${c.id} comes later`); } } }

  // gloves on hands and shoes on feet are worn, not held (a hold on the body, for play.ts)
  for (const [id, v] of Object.entries(rec.things)) if (/glove|mitten|shoe|sandal|slipper|sneaker|boot/.test(id)) rec.things[id] = v.replace(/^on (\S+) (?:hands?|feet|foot|legs?|toes)$/, /glove|mitten/.test(id) ? "on $1 neck" : "on $1 feet");
  // (a scooter that is "gone" and is ridden later was only not told of yet)
  for (const [id, v] of Object.entries(rec.things)) if (v === "gone" && !id.endsWith("-stream") && !rec.beats.some((b) => b.deeds.some((d) => (d.then?.[id] ?? "gone") !== "gone")) && rec.beats.some((b) => b.deeds.some((d) => cast.has(d.who) && [d.to, d.with].includes(id) && !(d.then && id in d.then)))) rec.things[id] = "in place";
  // the parts of a movement name whom or what it is done to: the deed knows it too
  for (const b of rec.beats) for (const d of b.deeds) { const x = d.move?.at?.split(" ")[0]; if (x && x in rec.things && !cast.has(x)) d.move!.at = x; if (!x || /^(?:own|up|down|ahead|aside)$/.test(x) || x === d.who || x === d.with || x === d.to) continue; const like = cast.has(x) || x in rec.things || rec.places.some((p) => p.has.includes(x)) ? x : [...cast, ...Object.keys(rec.things), ...rec.places.flatMap((p) => p.has)].find((y) => x.length > 2 && y.split("-").includes(x)); if (like) { d.move!.at = d.move!.at!.replace(x, like); if (like !== d.who && like !== d.with) d.to ??= like; } else if (d.to) d.move!.at = [d.to, ...d.move!.at!.split(" ").slice(1)].join(" "); else delete d.move!.at; }
  // our own words for a deed that has a name
  for (const b of rec.beats) for (const d of b.deeds) if (d.do === "other" && d.how && cast.has(d.who)) { const g = SAID.find(([r]) => r.test(d.how!)); if (!g) continue; N(`s${b.s} ${d.who}: ${d.how} = ${g[1]}`); d.do = g[1]; /* (she only says it: no hand rubs his shoulder) */ if (d.do === "call" && d.move) delete d.move; if (d.do === "throw" && !d.with) { const net = [d.to, ...Object.keys(rec.things)].find((x) => x && isThing(x) && /net|line|rod/.test(x)); if (net) { d.with = net; if (d.to === net) delete d.to; } } }

  // R16: a deed only described ("arm holds the letter out toward mina") is the deed it describes, when our own words for it say which
  for (const b of rec.beats) for (const d of b.deeds) if (d.do === "other" && d.how && cast.has(d.who)) { const g = goalOf(d.how, [...cast].filter((c) => c !== d.who), Object.keys(rec.things)); if (!g || g.do === "put" && (!g.with || g.with === (d.to ?? g.to)) || g.do === "jump" || d.move?.at?.startsWith("own ") || d.move && !/^(?:give|take|put|hold|drop|throw|catch)$/.test(g.do)) continue; d.do = g.do; d.with ??= g.with; if (!d.with) delete d.with; d.to ??= g.to; if (!d.to) delete d.to; d.part ??= g.part; if (!d.part) delete d.part; N(`s${b.s} ${d.who}: ${d.how} = ${d.do}`); }


  // R19: weather the sentence names and the record forgot
  { const on = new Map<string, Set<string>>(); for (const b of rec.beats) { const now = on.get(b.place) ?? new Set<string>(); on.set(b.place, now); for (const w of b.world ?? []) if (w.what === "calm") now.clear(); else now.add(w.what); const x = of(b.s), w = x && !x.says ? weatherIn(x.text) : undefined; if (w && !now.has(w) && !(w === "rain" && now.has("storm")) && !b.world?.some((q) => q.what === "calm")) { b.world = [...(b.world ?? []), { what: w }]; now.add(w); N(`s${b.s} ${w}`); } } }


  // R17: what a silent picture shows and the next voice tells again happens once, with the voice: the picture has them about to go
  rec.beats.forEach((b, i) => {
    const s = rec.sentences[b.s - 1]; if (!s || s.picture || s.says || b.deeds.length) return;
    for (let k = i - 1; k >= 0 && rec.sentences[rec.beats[k].s - 1]?.picture; k--) { const n = rec.beats[k].deeds.findIndex((d) => d.end?.pose === "gone" && cast.has(d.who)); if (n < 0) continue; const [d] = rec.beats[k].deeds.splice(n, 1), w = wordsOf(s.text); b.deeds.push({ ...d, word: w[w.length - 1] ?? "", key: true }); b.place = rec.beats[k].place; N(`s${b.s} tells again that ${d.who} leaves`); break; }
  });

  // (an open boat among the houses is no place of its own: who is in it is where it is)
  for (const p of [...rec.places]) { const w = p.id.split("-").pop()!, first = rec.beats.find((b) => b.place !== p.id && rec.beats.some((q) => q.place === p.id)); if (p.in || !/^(?:boat|raft|canoe|dinghy|cart|bicycle|bike|motorbike|rickshaw|scooter|van)$/.test(w) || !first || !(Object.keys(rec.things).some((x) => x.split("-").pop() === w) || rec.cast.some((c) => c.id.split("-").pop() === w))) continue; let last = first.place; for (const b of rec.beats) if (b.place === p.id) b.place = last; else last = b.place; rec.places = rec.places.filter((q) => q !== p); N(`${p.id} is no place of its own`); }
  // R13: two places joined by one leap or climb are one place with two floors
  for (let i = 0; i < rec.beats.length; i++) for (const d of rec.beats[i].deeds) if (/^(?:jump|climb|fall|slip)$/.test(d.do) && cast.has(d.who)) {
    const to = rec.places.find((p) => p.id === d.to || p.id === d.end?.of), from = rec.places.find((p) => p.id === (rec.beats[i].place === to?.id ? rec.beats[i - 1]?.place : rec.beats[i].place)); if (!to || !from || to === from) continue;
    from.has = [...new Set([...from.has, ...to.has, to.id])]; for (const b of rec.beats) if (b.place === to.id) b.place = from.id; rec.places = rec.places.filter((p) => p !== to); N(`${to.id} is part of ${from.id}`);
  }
  // R26: a place that is a staircase has one people climb and sit on
  // (and a roof, a bridge, a boat: whoever is told to be on it stands on something, not simply there)
  const RAISED = new RegExp(`(?:^|-)(?:stairs?|steps|staircase|ladder)$|${HIGH.source}|${VEHICLE.source}|trawler`);
  for (const p of rec.places) if (RAISED.test(p.id.replace(/-/g, " ")) && (!p.in || HIGH.test(p.id.replace(/-/g, " "))) && !p.has.some((h) => h === p.id) && (Object.values(rec.start).some((i) => i.of === p.id) || rec.beats.some((b) => b.place === p.id && b.deeds.some((d) => d.to === p.id || d.end?.of === p.id)))) { /* (the place takes another name: a piece called like its place is never built) */ const id = p.id, at = `${id}-place`; p.has = [id, ...p.has]; p.id = at; for (const b of rec.beats) if (b.place === id) b.place = at; N(`${id} stands in ${at}`); }
  const placeIds = new Set(rec.places.map((p) => p.id));
  /** R12: an edge belongs to its piece, the ground is no piece, anything else is ordered for the place */
  const settle = (i: Is | undefined, place: string): Is | undefined => {
    if (!i?.of) return i; let o = i.of; const here = rec.places.find((p) => p.id === place)!;
    if (cast.has(o) || here.has.includes(o)) return i;
    if (GROUND.test(o) || /-(?:floor|ground|road|street|highway|path|yard)$/.test(o) || o === place) return i.pose === "hang" ? { ...i, of: o } : { pose: i.pose };
    const e = EDGE.exec(o)?.[1]; if (e !== undefined) { const p = here.has.find((h) => h === e || h.endsWith(`-${e}`)) ?? (e && placeIds.has(e) ? e : here.has.find((h) => /roof|ledge|cliff|wall|bridge/.test(h))); if (p) return { ...i, of: p }; if (i.pose === "hang") return { ...i, of: here.id }; }
    if (placeIds.has(o)) return { pose: i.pose };
    const like = here.has.find((h) => h.split("-").includes(o) || o.split("-").includes(h)); if (like) o = like; else if (/* (the stairs of the house are not in the garden, unless this sentence says so) */ strange(rec, place, o)) return { pose: i.pose }; else if (!(o in rec.things)) { here.has.push(o); N(`${o} ordered for ${here.id}`); }
    return { ...i, of: o };
  };
  const st = new Map<string, Is>(), first = new Map<string, { s: number; d: Deed }>();
  for (const b of rec.beats) for (const d of b.deeds) if (!first.has(d.who)) first.set(d.who, { s: b.s, d });
  // R1: everybody has a start; whom the model left out of the first scene, and who does nothing in it, is not there yet
  const told1 = rec0.by === "ai" && Object.keys(rec0.start).length > 0;
  for (const c of rec.cast) { const f = first.get(c.id), talks = rec.sentences.find((s) => s.says === c.id)?.n ?? Infinity; if (!rec.start[c.id]) { rec.start[c.id] = { pose: f && (f.d.do === "come" || f.s > 1 && (told1 || /^(?:run|go|ride|row|follow|drive)$/.test(f.d.do))) && f.s <= talks || !f && talks === Infinity && !c.n ? "gone" : "stand" }; N(`start ${c.id} ${rec.start[c.id].pose}`); } st.set(c.id, (rec.start[c.id] = settle(rec.start[c.id], rec.beats[0].place)!)); }
  const vehicleOf = (d: Deed): string | undefined => [d.with, d.to, d.end?.of].find((x): x is string => !!x && !cast.has(x) && VEHICLE.test(x.replace(/-/g, " ")));

  for (const b of rec.beats) {
    const out: Deed[] = [], s = of(b.s)!, was0 = new Map(st), /** who was put under what for this sentence: once is enough */ under0 = new Set<string>();
    const make = (d: Deed, end: Is, do_: Deed["do"], to?: string) => { out.push({ who: d.who, do: do_, ...(to ? { to } : {}), word: d.word, end, made: true }); st.set(d.who, end); N(`s${b.s} ${d.who} ${do_}: ${text(end)}`); };
    // R2: whoever speaks is there
    if (s.says && cast.has(s.says) && (st.get(s.says)?.pose ?? "gone") === "gone" && !b.deeds.some((d) => d.who === s.says)) make({ who: s.says, do: "come", word: wordsOf(s.text)[0] ?? "" }, { pose: "stand" }, "come");
    for (const d of b.deeds) {
      if (!cast.has(d.who)) {
        // R18: a thing that falls or flies off lies where it came down, water too, and is not simply gone
        const down = d.to && !cast.has(d.to) && d.to !== d.who ? d.to : d.end?.of; if (isThing(d.who) && down && /* (rises above the clouds, loses three planks: nothing that ends up on them) */ !(d.do === "other" && /^(?:is|are|was|rises?|stands?|towers?|looms?|loses?|has|shines?|glows?|stays?|remains?|hangs?|dangles?|sways?|swings?|flaps?|flutters?|flies|rattles?|rings?|flows?|roars?|rushes|leans?|stretches|touches|reaches|covers?|shakes?|trembles?|creaks?)\b/.test(d.how ?? "")) && /^(?:fall|slip|drop|go|run|jump|throw|leave|other)$/.test(d.do) && (!d.end?.of || GROUND.test(d.end.of) || d.end.pose === "gone") && (WET.test(down) || d.do !== "leave" && !/^(?:sky|air|side|outside)$/.test(down))) { d.end = { pose: "lie", rel: WET.test(down) ? "in" : "on", of: WET.test(down) ? "water" : down }; N(`s${b.s} ${d.who} lies ${text(d.end)}`); out.push(d); continue; }
        if (d.end?.of && !(d.end.of in rec.things)) d.end = settle(d.end, b.place); out.push(d); continue;
      }
      // R9: only thought of, or denied
      if (!d.made && !(/* (words somebody says deny nothing they do meanwhile) */ s.says && /^(?:call|shout|ride|row|drive|sit)$/.test(d.do)) && unreal(s.text, d.word)) { N(`s${b.s} ${d.who} ${d.do} is only thought of`); continue; }
      d.end = settle(d.end, b.place); if (d.to && EDGE.test(d.to) && !rec.places.some((p) => p.has.includes(d.to!))) { const q = settle({ pose: "stand", rel: "on", of: d.to }, b.place); if (q?.of) d.to = q.of; }
      const was = st.get(d.who) ?? { pose: "gone" as const }, to = d.to ?? "";
      if (was.pose === "gone" && !COMES.has(d.do) && d.end?.pose !== "gone" && !(/* (found there, in that state: nobody walks in) */ d.end?.of && !cast.has(d.end.of) && (d.end.rel === "in" || d.end.rel === "under" || d.end.pose !== "stand"))) make(d, { pose: "stand" }, "come");
      // R14: a filler that only says again how they are
      if (/^(?:stand|sit|lie|kneel|crouch)$/.test(d.do) && same(d.end, st.get(d.who)) && !d.with && !d.key) continue;
      // R3: out from under it, or a head against it: they were under it
      const under = st.get(d.who);
      if ((d.do === "crawl" && (d.end?.rel !== "under" || /* (who knocks their head on it in the same breath was on the way out) */ b.deeds.slice(b.deeds.indexOf(d) + 1).some((x) => x.who === d.who && x.to === to && /^(?:bump|hit)$/.test(x.do))) || d.do === "bump" && d.part === "head") && to && !cast.has(to) && !(under?.of === to && under.rel === "under") && !GROUND.test(to) && !/\b(?:onto|on|into|in|across|along|over|towards?|through|up)\b/.test(d.how ?? "") && !under0.has(`${d.who} ${to}`)) {
        under0.add(`${d.who} ${to}`); const end: Is = { pose: "crawl", rel: "under", of: to }, going: Deed = { who: d.who, do: "crawl", to, word: "", end, made: true }, before = rec.beats.filter((q) => q.s < b.s && q.place === b.place && (of(q.s)?.says === d.who || q.deeds.some((x) => x.who === d.who && x.to === to))).pop();
        if (before) { going.word = wordsOf(of(before.s)!.text)[0] ?? ""; before.deeds.push(going); N(`s${before.s} ${d.who} goes under ${to}`); } else { going.word = wordsOf(s.text)[0] ?? ""; out.push(going); N(`s${b.s} ${d.who} goes under ${to}`); } st.set(d.who, end);
      }
      // R4: a low state ends before an upright deed
      const now = st.get(d.who)!;
      // (whoever is said to lie there afterwards as before does it lying: a laugh on the floor)
      const stays = !!d.end && d.end.pose === now.pose && (now.pose === "lie" || now.pose === "hang") && !/^(?:dance|run|jump|follow|leave|go|kick|cook|work)$/.test(d.do);
      if (!stays && (LOW.has(now.pose) || /* (told to stand afterwards: they got up for it) */ /^(?:kneel|crouch)$/.test(now.pose) && d.end?.pose === "stand") && now.pose !== "climb" && now.pose !== "swim" && UPRIGHT.has(d.do) && !(now.pose === "hang" && /^(?:give|wave)$/.test(d.do))) make(d, now.of ? { pose: "stand", rel: "beside", of: now.of } : { pose: "stand" }, "stand");
      // R6: whoever rows or rides sits in it
      if (/^(?:row|drive|ride)$/.test(d.do)) { const v = vehicleOf(d); if (v && st.get(d.who)?.of !== v) make(d, d.do === "ride" ? { pose: "ride", rel: "on", of: v } : { pose: "sit", rel: "in", of: v }, "sit", v); if (v && !d.with) d.with = v; }
      // (who was up and is down after it got there by it: a dive under the desk)
      if (d.end && !stays && UPRIGHT.has(d.do) && LOW.has(now.pose) && (d.end.pose === "crawl" || d.end.pose === "lie")) { d.end = d.end.of ? { pose: "stand", rel: "beside", of: d.end.of } : { pose: "stand" }; N(`s${b.s} ${d.who} is up after it`); }
      if (d.do === "hang" as string) d.do = "hold";
      // (a place beside somebody is the same place from wherever it is said: who sits on the sofa still sits on it)
      if (d.end) { const n = st.get(d.who)!; if (n.of && !cast.has(n.of) && /^(?:sit|ride|lie|hang)$/.test(n.pose) && d.end.pose === n.pose && (!d.end.of || cast.has(d.end.of)) && !/^(?:go|come|climb|jump|run|sit)$/.test(d.do)) d.end = { ...n }; st.set(d.who, d.end); }
      if (d.then) for (const [k, v] of Object.entries(d.then)) if (cast.has(k)) { const i = settle(typeof v === "string" ? undefined : v, b.place); if (i) { d.then[k] = i; st.set(k, i); } else delete d.then[k]; } else if (typeof v !== "string") d.then[k] = v.of ? `${v.rel ?? "on"} ${v.of}` : v.pose === "gone" ? "gone" : "on ground";
      // (pulled by her boot: a part of the one who is pulled, no tool of the one who pulls)
      if (d.with && to && cast.has(to) && new RegExp(`\\bby (?:his|her|its|their|\\w+'s) (?:\\w+ )?${d.with.split("-").pop()}\\b`, "i").test(d.how ?? "")) { N(`s${b.s} ${d.with} is ${to}'s own`); delete d.with; }
      // (what is put, dropped or thrown somewhere is not in that hand afterwards, whatever the record says of it)
      { const v = d.with ? d.then?.[d.with] : undefined; if (d.with && to && !cast.has(to) && to !== d.with && /^(?:put|drop|throw)$/.test(d.do) && typeof v === "string" && new RegExp(`\\bin ${d.who} (?:hands?|arms)\\b`).test(v)) { d.then = { ...d.then, [d.with]: d.do === "throw" ? "on ground" : `${/box|bag|basket|bucket|drawer|bin|well|pot|jar/.test(to) ? "in" : "on"} ${to}` }; N(`s${b.s} ${d.with} is left at ${to}`); } }
      // R7: whoever is pulled, lifted or caught is somewhere else afterwards
      const o = cast.has(to) ? to : undefined;
      if (CARRIES.has(d.do) && o && o !== d.who && !d.then?.[o] && !/* (a sack lifted onto a donkey: the donkey stays where it is) */ (d.with && d.with !== o && d.then?.[d.with])) { const h = st.get(o)?.pose, here = st.get(d.who), end: Is | null = d.do === "lift" || d.do === "carry" ? { pose: "ride", rel: "on", of: d.who } : d.do === "pull" && h && LOW.has(h) ? (here?.of && !cast.has(here.of) && /^(?:sit|ride)$/.test(here.pose) ? { ...here } : { pose: "sit", rel: "beside", of: d.who }) : null; if (end) { d.then = { ...d.then, [o]: end }; st.set(o, end); N(`s${b.s} then ${o} ${text(end)}`); } }
      out.push(d);
    }
    // R21: "everybody laughs": each of them who is there and has nothing else to do
    { const all = s.says ? undefined : allDo(s.text, !out.length); if (all) for (const c of rec.cast) if (!c.living && !(names[c.id] && s.text.normalize("NFC").toLowerCase().includes(names[c.id].normalize("NFC").toLowerCase())) && st.get(c.id)?.pose !== "gone" && !out.some((d) => d.who === c.id) && !all.rest.toLowerCase().includes(c.id)) { out.push({ who: c.id, do: all.do, ...(all.to ? { to: all.to } : {}), word: all.word, end: st.get(c.id), made: true }); N(`s${b.s} ${c.id} ${all.do}s with everybody`); } }
    // R8: a laugh or a cry is a deed, for each of them
    for (const [k, v] of Object.entries(b.feel ?? {})) if ((v === "laugh" || v === "cry") && cast.has(k) && st.get(k)?.pose !== "gone" && !out.some((d) => d.who === k && (d.do === v || v === "cry" && d.do === "wipe"))) { out.push({ who: k, do: v, word: wordsOf(s.text).pop() ?? "", end: st.get(k), made: true }); N(`s${b.s} ${k} ${v}s`); }
    // R11: the word is the sentence's own
    for (const d of out) if (wordAt(s.text, d.word) < 0) { const all = wordsOf(s.text), best = d.word ? all.map((w) => ({ w, k: near(w, d.word) })).sort((x, y) => y.k - x.k)[0] : undefined; d.word = best && best.k > 0.5 ? best.w : all[Math.floor(all.length / 2)] ?? ""; }
    b.deeds = out; void was0;
  }
  // a line is spoken by somebody who is there: R2 again for whoever a deed sent away in the middle of it
  if (!rec.beats.some((b) => b.deeds.length)) N("nothing happens");
  // whoever meets the piece with their head on the way out is still under it: they are out only after the bump
  for (const b of rec.beats) b.deeds.forEach((d, i) => { if (d.do !== "bump" || d.part !== "head" || !d.to || cast.has(d.to)) return; const out = b.deeds.slice(0, i).filter((x) => x.who === d.who).pop(); if (out?.do === "crawl" && out.end?.rel !== "under") { d.end = out.end ?? { pose: "stand", rel: "beside", of: d.to }; out.end = { pose: "crawl", rel: "under", of: d.to }; N(`s${b.s} ${d.who} is under ${d.to} until the bump`); } });
  // (a small boat on rough water has no ceiling; a taxi that has come to the hospital stands before it)
  for (const p of rec.places) if (p.in && /\b(?:boat|raft|canoe|dinghy|trawler|ferry|deck)\b/.test(`${p.id.replace(/-/g, " ")} ${p.what}`) && !/\b(?:cabin|inside|engine|below|hold|room|house)\b/.test(p.what)) p.in = false;
  /* (what nobody built has no walls, whatever the writer ticked) */ for (const p of rec.places) if (p.in && /\b(?:sea ?(?:floor|bed)|(?:ocean|sea|river|lake) (?:floor|bed|bottom)|under ?water|under the sea|desert|dunes|glacier|ice (?:field|sheet|floe)|moon|mars|planet|asteroid|volcano|meadow|jungle|forest|beach)\b/.test(`${p.id.replace(/-/g, " ")} ${p.what}`) && !/\b(?:room|house|home|hut|cabin|tent|station|ship|rocket|capsule|base|lab\w*|shop|hotel|aquarium|school|office|museum|lodge|cottage|submarine|cave|tunnel|dome|view|window|poster|painting)\b/.test(p.what)) p.in = false;
  for (const b of rec.beats) for (const d of b.deeds) if (d.end?.of && d.end.pose === "lie" && VEHICLE.test(d.who.replace(/-/g, " ")) && !GROUND.test(d.end.of) && !WET.test(d.end.of) && /^(?:go|come|run|drive|ride|other|leave)$/.test(d.do)) d.end = { pose: "stand", rel: "beside", of: d.end.of };
  // (who swims swims in the water that is there)
  for (const b of rec.beats) for (const d of b.deeds) if (d.end?.pose === "swim" && !d.end.of) { const p = rec.places.find((x) => x.id === b.place), wet = [...(p?.has ?? []), ...Object.keys(rec.things)].find((x) => WET.test(x)) ?? (WET.test(b.place) ? b.place : undefined); if (wet) d.end = { ...d.end, rel: "in", of: wet }; }
  // (a mountain that erupts bursts; lamps and shelves that shake by themselves: the earth shakes)
  for (const b of rec.beats) for (const d of b.deeds) if (!d.made && !cast.has(d.who) && !(b.world ?? []).some((w) => /^(?:burst|quake|wind|storm|fire)$/.test(w.what))) { const what = /^(?:erupts?|explodes?|bursts?|blows? up|goes off)\b/.test(d.how ?? "") ? "burst" as const : /(?:^|-)(?:lamps?|ceiling|walls?|ground|floor|shel(?:f|ves)|building|house)$/.test(d.who) && /\b(?:swings?|sways?|shakes?|rattles?|trembles?)\b/.test(d.how ?? "") && !rec.beats.some((q) => q.world?.some((w) => /^(?:wind|storm)$/.test(w.what))) ? "quake" as const : null; if (what) b.world = [...(b.world ?? []), { what, word: d.word }]; }
  // (who says something out loud telephones nobody)
  for (const b of rec.beats) for (const d of b.deeds) if (d.do === "call" && !/phone|mobile/.test(`${d.with} ${d.to}`) && /^(?:says?|said|tells?|told|asks?|answers?|replies|refuses|declares?|announces?|warns?|orders?)\b/.test(d.how ?? "")) d.do = "other";
  // (a blast, a fire, a fog are there when a sentence says so, and go on after it; the broom that comes down is neither, and breaks what it hits)
  { const had = new Set<string>(); for (const b of rec.beats) if (b.world) { const t = rec.sentences[b.s - 1]?.text ?? "", wet = /\b(?:flooded|water-?logged)\b/i.test(rec.places.find((p) => p.id === b.place)?.what ?? ""), keep = b.world.filter((w) => had.has(w.what) || w.what === "flood" && wet || befalls(w.what, t)); keep.forEach((w) => had.add(w.what)); if (keep.length < b.world.length) N(`s${b.s} no ${b.world.filter((w) => !keep.includes(w)).map((w) => w.what).join(", ")}: the sentence does not say it`); if (keep.length) b.world = keep; else delete b.world; } }
  { const inHand = new Map<string, string>(); for (const b of rec.beats) for (const d of b.deeds) { if (d.do === "take" && d.with) inHand.set(d.who, d.with); if (d.do === "hit" && d.to && !d.with && inHand.get(d.who) === d.to && d.end?.of && d.end.of !== d.to) { N(`s${b.s} ${d.to} hits ${d.end.of}`); d.with = d.to; d.to = d.end.of; if (d.move?.at === d.with) d.move.at = d.to; } } }
  // ("a small green sapling": a sentence that only names a thing brings it into the picture; the reader gave its name and no more)
  for (const id of new Set<string>(rec.beats.flatMap((b) => (b.deeds.length ? [] : (b.world ?? []).filter((w) => w.what === "calm" && /^[a-z][a-z-]+$/.test(w.word ?? "")).map((w) => w.word as string))))) { if (cast.has(id) || rec.things[id] || rec.places.some((p) => p.id === id || p.has.includes(id))) continue; const b = rec.beats.filter((q) => !q.deeds.length && q.world?.some((w) => w.word === id)).at(-1)!, i = rec.beats.indexOf(b), later = rec.beats.slice(i).flatMap((q) => q.deeds).filter((d) => new RegExp(`\\b${id.replace(/-/g, " ")}\\b`).test(d.how ?? "")), who = later[0]?.who ?? ""; if (!cast.has(who) || new RegExp(`\\b${id}\\b`, "i").test(rec.sentences[b.s - 1]?.text ?? "") && b.s === 1) continue;
    rec.things[id] = "gone"; const pose = rec.beats.slice(0, i).flatMap((q) => q.deeds).filter((d) => d.who === who && d.end).at(-1)?.end ?? rec.start[who]; b.deeds.push({ who, do: "look", how: `looks at the ${id.replace(/-/g, " ")}`, to: id, word: wordsOf(rec.sentences[b.s - 1]?.text ?? "").at(-1) ?? "", then: { [id]: "on ground" }, ...(pose ? { end: { ...pose } } : {}), made: true }); for (const d of later) if (!d.to) d.to = id; N(`s${b.s} ${id} is there`); }
  // ("from the door of the moving train": it goes on, though the sentence tells of somebody in it)
  for (const b of rec.beats) { const s = rec.sentences[b.s - 1]; if (!s || s.says || !underWay(s.text)) continue; const near = [...b.deeds.flatMap((d) => [d.end?.of, d.to]), b.about, ...(rec.places.find((p) => p.id === b.place)?.has ?? []), ...Object.keys(rec.things), b.place].filter((x): x is string => !!x), id = near.map((x) => x.replace(/-(?:door|doorway|window|roof|step|steps|seat|carriage|compartment|inside|bed|deck|place)$/, "").replace(/-(?:carriage|compartment)$/, "")).find((x) => VEHICLE.test(x.replace(/-/g, " ")) && !/toy/.test(x)); if (!id || b.deeds.some((d) => (d.who === id || d.to === id || d.with === id) && /^(?:go|come|leave|run|drive|ride|row|follow)$/.test(d.do))) continue;
    const car = near.find((x) => x === id || x === `${id}-carriage`) ?? id; if (!cast.has(car)) rec.things[car] ??= "in place"; b.deeds.unshift({ who: car, do: "go", how: "moves along", word: wordsOf(s.text)[0] ?? "", made: true }); N(`s${b.s} ${car} is moving`); }
  // man or woman, and how old: from what they are called, from "she" and "he", from the name
  for (const c of rec.cast) if (c.id !== "me" && !c.living && !(c.n && c.n > 1) && !ANIMAL.test(c.id.replace(/-/g, " "))) { const { gender, age } = sexAge({ id: c.id, name: names[c.id], what: c.what }, rec.sentences); if (gender) c.sex = gender; if (age) c.age = age; }
  notes.push(...grounded(rec), ...metLater(rec)); const means = meaning(rec, (a, b) => rename(rec, a, b)); for (const [a, b] of Object.entries(means)) N(`${a} is a ${b} here`); return { rec, notes, means };
}
export function rename(rec: Rec, a: string, b: string) {
  const f = (x: string | undefined) => (x === a ? b : x), is = (i: Is | undefined) => { if (i?.of === a) i.of = b; };
  for (const c of rec.cast) if (c.id === a) c.id = b; if (rec.start[a]) { rec.start[b] = rec.start[a]; delete rec.start[a]; } Object.values(rec.start).forEach(is);
  for (const [k, v] of Object.entries(rec.things)) rec.things[k] = v.split(" ").map((w) => (w === a ? b : w)).join(" ");
  for (const q of rec.beats) { if (q.about) q.about = f(q.about); for (const d of q.deeds) { d.who = f(d.who)!; if (d.to) d.to = f(d.to); if (d.with) d.with = f(d.with); if (d.move?.at) d.move.at = d.move.at.split(" ").map((w) => (w === a ? b : w)).join(" "); is(d.end); if (d.then) d.then = Object.fromEntries(Object.entries(d.then).map(([k, v]) => { if (typeof v !== "string") is(v); return [f(k)!, typeof v === "string" ? v.split(" ").map((w) => (w === a ? b : w)).join(" ") : v]; })); } if (q.feel) q.feel = Object.fromEntries(Object.entries(q.feel).map(([k, v]) => [f(k)!, v])); if (q.turns) q.turns = q.turns.map((t) => ({ ...t, who: f(t.who)!, ...(t.about ? { about: f(t.about) } : {}) })); }
}
