import { afterOf, guess, makes, PLACE } from "./move";
import type { Said } from "./now";
import { phraseAt, textHas } from "./sentences";
import { ANIMAL, GROUND, rename, VEHICLE, WET } from "./repair";
import { ordered } from "./rules";
import { DO, POSE, REL, type Deed, type Is, type Rec } from "./types";

/**
 * ONE THING, ONE NAME. A cheap model writes pieces of its own sentences where a thing should stand ("radio-hugged-to-chest", "finger",
 * "full of water"): they would be drawn as things. Here every id of the record is a noun that is there, a part of the body stands
 * only where a limb is asked for, a place is "REL ID" and nothing behind it. Reads our own English ids, never the script.
 */
const LIMBS = "hands?|feet|foot|toes?|tiptoes?|heels?|faces?|eyes?|eyelids?|nose|nostrils?|ears?|heads?|foreheads?|brows?|eyebrows?|hair|mouth|lips?|tongue|teeth|chin|cheeks?|necks?|throat|shoulders?|chest|back|belly|stomach|arms?|elbows?|wrists?|palms?|fists?|fingers?|fingertips?|thumbs?|legs?|knees?|thighs?|calves|calf|ankles?|body|breath|smile|skin|lap|waist|hips?|paws?|tails?|beaks?|snouts?|wings?|claws?|hoo(?:f|ves)";
const LIMB_ID = new RegExp(`^(?:[a-z]+s-|(?:left|right|upper|lower|own|his|her|their|my|one|two|both|bare|open|index|swollen|lock-of|first)-)*(?:${LIMBS})$`);
const LIMB1 = new RegExp(`^(?:${LIMBS})$`);
/** a word for a part of a body, not for a thing */
export const isLimb = (id: string): boolean => LIMB_ID.test(id);
const STOPS = new Set([...REL, "over", "above", "below", "out", "up", "down", "off", "to", "from", "with", "without", "into", "onto", "is", "are", "was", "be", "and", "or", "that", "which", "for", "by", "still", "not", "no", "while", "toward", "towards", "around", "across", "through", "against", "near", "now", "beneath", "between", "next", "just", "it"]);
const PLAIN = new Set<string>([...DO.filter((d) => !/^(?:drink|play|work|cook|call|ride|cut)$/.test(d)), ...POSE, "thing", "things", "nothing", "none", "full", "empty", "wet", "dry", "clean", "dirty", "same", "calm", "ready", "alone", "visible", "together", "half", "piece", "pose", "gone", "place", "picture", "scene", "position", "viewer", "action", "motion", "movement", "one", "two", "three", "both", "other", "others", "someone", "something", "way", "end", "effort", "side", "halfway", "ahead"]);
const DONE = (w: string) => /ing$/.test(w) && w.length > 5 && !/^(?:building|painting|drawing|ceiling|railing|clothing|earring|string|spring|swing|dressing|pudding|duckling|wedding|awning|stocking|morning|evening|lightning|frosting|icing|bedding|shelving|fencing|scaffolding)$/.test(w) || /[^aeiou]ed$/.test(w) && w.length > 5 && !/^(?:hundred|naked|sacred)$/.test(w) || /^(?:torn|broken|open|opened|closed|shut|bent|held|hung|worn|cut|lit|wrung|split|spilt|tied)$/.test(w);
/** the noun in a piece of text that was made an id: "radio-hugged-to-chest" -> "radio"; "" when there is none */
export function nounOf(id: string): string {
  const all = id.split("-").filter((w) => w && !/^(?:the|a|an|his|her|their|its|my|some)$/.test(w)), k = all.findIndex((w, i) => STOPS.has(w) && !(i === 0 && w === "next" && all.length > 1)), l = k < 0 ? all : all.slice(0, k); while (l.length && (DONE(l[l.length - 1]) || /^\d+$/.test(l[l.length - 1]) && l.length < 2 || l.length > 1 && (LIMB1.test(l[l.length - 1]) && !/^(?:clock|cliff|rock)$/.test(l[l.length - 2]) || PLAIN.has(l[l.length - 1])))) l.pop();
  const of = l.indexOf("of"), head = l[(of > 0 ? of : l.length) - 1]; return !l.length || l.length > 4 || of === 0 || !head || PLAIN.has(head) || PLAIN.has(l[0]) && l.length > 1 && /^(?:stand|sit|point|look|nothing|hold|lie)$/.test(l[0]) || isLimb(l.join("-")) ? "" : l.join("-");
}
/** the next roof, the far bank: another one than the roof and the bank */
const APART = /^(?:next|other|far|second|opposite|another|neighbou?ring)$/;
/** the thing among these that is meant: the same one, or the only one with the same last word ("mango", "green-mango") */
export function sameOne(id: string, among: readonly string[]): string | undefined {
  if (among.includes(id)) return id; const of = id.indexOf("-of-"); if (of > 0 && among.includes(id.slice(0, of))) return id.slice(0, of); const w = id.split("-"), like = among.filter((x) => { const v = x.split("-"), [s, l] = v.length < w.length ? [v, w] : [w, v]; return s[s.length - 1] === l[l.length - 1] && s.every((q) => l.includes(q)) && !l.some((q) => APART.test(q) && !s.includes(q)); }); return like.length === 1 ? like[0] : undefined;
}
/** what is thrown, laid or given is `with`, and `to` is where or whom; of every other deed `to` is the thing and `with` the tool */
const HANDS_ON = /^(?:put|throw|give|drop|wear|takeoff|shoot|take|catch)$/;
const PLACED = new RegExp(`^(?:lies? |lying |standing |placed )?(${REL.join("|")}|into|onto|inside|over|below|near|atop|underneath)\\s+(.+)$`), RELS: Record<string, string> = { into: "in", inside: "in", onto: "on", atop: "on", over: "above", below: "under", underneath: "under", near: "beside" };

/** what a deed is done to, as its own words say it: "pulls the nail out of the wall" -> nail; behind over, under, through, out of, into: wall; behind with: the tool */
function objects(how: string, ids: readonly string[]): { it?: string; past?: string; tool?: string } {
  const w = how.toLowerCase().replace(/'s\b/g, "").split(/[\s-]+/), at = ids.map((id) => { const v = id.split("-"), last = v[v.length - 1].replace(/(?:es|s)$/, ""); return { id, i: w.findIndex((x, k) => k > 0 && x.replace(/(?:es|s)$/, "") === last) }; }).filter((x) => x.i > 0).sort((a, b) => a.i - b.i), out: { it?: string; past?: string; tool?: string } = {};
  for (const x of at) { const p = w.slice(1, x.i).reverse().find((q) => /^(?:with|over|under|through|of|from|inside|into|onto|in|on|across|behind|to|at|off|around|against|along|towards?|beside|above|between|for|past|down|up)$/.test(q)); if (p === "with") out.tool ??= x.id; else if (!p || /^(?:up|down|off)$/.test(p) && !/^(?:climb|run|walk|go|slid|jump|crawl|roll|fall|push|drag|carr)/.test(w[0])) out.it ??= x.id; else if (!/^(?:for|of)$/.test(p) || /\bout of\b/.test(how)) out.past ??= x.id; } return out;
}
const FAMILY: Partial<Record<Deed["do"], RegExp>> = { wipe: /^(?:wip|wash|clean|scrub|rub|dr[iy]|sweep|mop|dust|polish|brush|rins|scrap|lick|dab)/, cut: /^(?:cut|slic|chop|saw|trim|carv|snip|peel|shear|mow|split|crack|dic|harvest|reap)/ };
/** a verb without its ending, near enough to see that two are the same */
const stem = (w: string) => w.replace(/[^a-z]/g, "").replace(/(?:ing|ed|es|s|e)$/, "").replace(/(.)\1$/, "$1");
/** the deeds a word names by itself, though the model called them "other" */
const NAMED: Record<string, Deed["do"]> = { caught: "catch", threw: "throw", gave: "give", ran: "run", ate: "eat", drank: "drink", ...Object.fromEntries(DO.filter((d) => !/^(?:other|work|play|look|call|stand|hit|open|close|wear|take|hold)$/.test(d)).map((d) => [stem(d), d])), sleep: "lie", walk: "go", chas: "follow", drag: "pull", hop: "jump", leap: "jump", peek: "look", peep: "look", star: "look", gaz: "look", stroll: "go", sprint: "run" };
/** nobody has these in their hands */
const STAYS = /(?:^|-)(?:ladder|cart|door|gate|handrail|railing|stove|nest|shutter|well|table|desk|bench|bed|tree|wall|fence|shelf|stairs?|house|boat|car|cot|oven|padlock)$/;
const WILLED = /^(?:look|point|other|wave|nod|laugh|stand|come|go|follow|turn|sit)$/;
export function clean(rec: Rec, said: Said, declared: readonly string[]): void {
  // (whoever only looks on while somebody else is told of is nobody)
  if (rec.cast.length > 1 && rec.cast.some((c) => c.id === "me")) { const mine = rec.beats.flatMap((b) => b.deeds.filter((d) => d.who === "me")), theirs = rec.beats.flatMap((b) => b.deeds.filter((d) => d.who !== "me" && rec.cast.some((c) => c.id === d.who))); if (!mine.some((d) => d.key) && theirs.some((d) => d.key) && mine.every((d) => WILLED.test(d.do) && !d.with && (!d.to || rec.cast.some((c) => c.id === d.to))) && !rec.sentences.some((s) => s.says === "me" || /\b(?:you|your)\b/i.test(s.text))) { rec.cast = rec.cast.filter((c) => c.id !== "me"); delete rec.start.me; for (const b of rec.beats) { b.deeds = b.deeds.filter((d) => d.who !== "me"); delete said[b.s]?.me; } } }
  // (the one person of the story stands there while "me" does it all: they are the one who does it)
  { const others = rec.cast.filter((c) => c.id !== "me" && !(c.n && c.n > 1)), does = (id: string) => rec.beats.some((b) => b.deeds.some((d) => d.who === id)); if (others.length === 1 && rec.cast.some((c) => c.id === "me") && does("me") && !does(others[0].id) && !/child|baby|kid|patient|girl|boy/.test(`${others[0].id} ${others[0].what}`) && !ANIMAL.test(others[0].id)) { const id = others[0].id, was = rec.start[id]; rec.cast = rec.cast.filter((c) => c.id !== "me"); delete rec.start.me; rename(rec, "me", id); if (was) rec.start[id] = was; for (const r of Object.values(said)) if (r.me) { r[id] = r.me; delete r.me; } } }
  for (const c of rec.cast) { const w = c.id.split("-"); if (w.length > 1 && DONE(w[0]) && !rec.cast.some((x) => x.id === w.slice(1).join("-")) && !(c.id in rec.things)) { const old = c.id, now = w.slice(1).join("-"); rename(rec, old, now); for (const x of rec.cast) if (x.id === old) x.id = now; for (const r of Object.values(said)) if (r[old]) { r[now] = r[old]; delete r[old]; } } }
  // (whom something is done to in the first sentence is there)
  for (const c of rec.cast) if (rec.start[c.id]?.pose === "gone") { const l = rec.beats[0]?.deeds ?? [], i = l.findIndex((d) => d.who === c.id || d.to === c.id); if (i >= 0 && l[i].to === c.id && !l.some((d) => d.who === c.id && /^(?:come|go|run|ride|enter|follow|fall|jump|climb)$/.test(d.do)) && !/^(?:call|search|follow)$/.test(l[i].do)) rec.start[c.id] = { pose: "stand" }; }
  // (a river, the water: it may run and climb, but it is nobody)
  for (const c of [...rec.cast]) if (WET.test(c.id)) { rec.cast = rec.cast.filter((x) => x !== c); delete rec.start[c.id]; rec.things[c.id] ??= "in place"; for (const r of Object.values(said)) delete r[c.id]; }
  const cast = new Set(rec.cast.map((c) => c.id)), text = rec.sentences.map((s) => s.text).join(" "), first = rec.cast.find((c) => c.id !== "me")?.id ?? "me";
  const sure = [...new Set([...declared.map(nounOf).filter(Boolean)])], to = new Map<string, string>(), one: string[] = [];
  // (the longer name is the thing the script tells of: "mango" and "green-mango")
  for (const id of [...sure].sort((a, b) => +/-of-/.test(a) - +/-of-/.test(b) || b.length - a.length)) if (!cast.has(id)) { const had = sameOne(id, one); if (had && had !== id) to.set(id, had); else one.push(id); }
  const verbs = new Set(rec.beats.flatMap((b) => b.deeds.flatMap((d) => [d.word, d.how?.split(" ")[0] ?? ""].map((x) => stem(x.toLowerCase())))).filter(Boolean));
  /** the id as it is to be; "" when it is nothing one could see */
  const name = (id: string, /** (only said in passing: it must be in the script's words) */ loose = false): string => {
    if (cast.has(id) || rec.places.some((p) => p.id === id) || one.includes(id)) return id; const n = (to.get(id) ?? nounOf(id)).split("-").filter((w, i, l) => l.length < 2 && !cast.has(w.replace(/s$/, "")) || l.length > 1 && !(/s$/.test(w) && cast.has(w.slice(0, -1)))).join("-"); if (!n || loose && verbs.has(stem(n))) return ""; if (cast.has(n)) return n; const like = sameOne(n, one); if (like) return like; if (loose && !textHas(text, n)) return ""; one.push(n); return n;
  };
  const where = (v: string, who: string): string | undefined => {
    const m = PLACED.exec(v.toLowerCase().split(/[,;(]/)[0].trim()); if (!m) return /^gone\b|^in place/.test(v) ? v.split(/[,;]/)[0] : undefined; const rel = RELS[m[1]] ?? m[1]; let w = m[2].replace(/'s\b/g, "").split(/[\s-]+/).filter((x) => x && !/^(?:the|a|an|his|her|their|its|own)$/.test(x)); const k = w.findIndex((x, i) => i > 0 && STOPS.has(x)); if (k > 0) w = w.slice(0, k);
    const of = w.indexOf("of"), last = w[w.length - 1] ?? "", owner = rec.cast.map((c) => c.id).find((c) => c.split("-").every((x) => w.includes(x)));
    if (!(w[0] === "palm" && !owner) && isLimb(w.filter((x) => !owner?.split("-").includes(x) && x !== "of").join("-") || "-") || of > 0 && isLimb(w[0])) { const part = w.find((x) => isLimb(x) && !owner?.split("-").includes(x)) ?? last; return `${rel} ${owner ?? who} ${part}`; }
    if (owner) return w.length > owner.split("-").length && !isLimb(last) ? `${rel} ${owner} ${last}` : `${rel} ${owner}`; const n = name(w.join("-")); return n ? `${rel} ${n}` : undefined;
  };
  const state = (i: Is | undefined, who: string): Is | undefined => { if (!i?.of) return i; const whose = rec.cast.map((c) => c.id).find((c) => c !== who && c !== i.of && isLimb(i.of!.replace(`${c}s-`, `${c}-`).replace(`${c}-`, "")) && i.of!.startsWith(c)); if (whose) return { ...i, rel: "on", of: whose }; const n = isLimb(i.of) ? "" : name(i.of, true) || name(i.of); return !n || n === who ? { pose: i.pose } : { ...i, of: n, ...(i.rel === "above" && /^(?:stand|sit|kneel|crouch)$/.test(i.pose) && !/tree|roof|branch|wall|bridge/.test(n) ? { rel: "at" as const } : {}) }; };

  for (const p of rec.places) { p.has = [...new Set(p.has.map((h) => (cast.has(h) ? "" : name(h))).filter((h) => h && h !== p.id))]; if (!p.in && /\b(?:kitchen|bathroom|bedroom|living room|classroom|hallway|corridor|office|workshop|indoors?)\b/.test(`${p.id.replace(/-/g, " ")} ${p.what}`.toLowerCase()) && !/\b(?:outdoor|open|courtyard|yard|veranda|outside|roadside|street)\b/.test(p.what.toLowerCase())) p.in = true; }
  const things: Rec["things"] = {}; for (const [id, v] of Object.entries(rec.things)) { if (cast.has(id)) { things[id] = v; continue; } const n = name(id, !declared.includes(id)); if (!n || rec.places.some((p) => p.id === n)) continue; const at0 = where(v, first), at = at0 && STAYS.test(n) && /\b(?:hands?|arms?)$/.test(at0) ? undefined : at0; if (!(n in things) || things[n] === "in place") things[n] = at && at.split(" ")[1] !== n ? at : "in place"; }
  rec.things = things; for (const [w, i] of Object.entries(rec.start)) rec.start[w] = state(i, w)!;
  for (const b of rec.beats) {
    const s = rec.sentences[b.s - 1]; b.deeds = b.deeds.filter((d) => (!isLimb(d.who) || cast.has(d.who)) && !(s?.says && d.who !== s.says && cast.has(d.who) && (HANDS_ON.test(d.do) || d.do === "jump") && ordered(s.text, d.word)));
    for (const d of b.deeds) one1(d, b, s?.says ? "" : s?.text ?? "");
    b.deeds = b.deeds.filter((d, i, l) => { const p = l[i - 1]; if (!p || p.who !== d.who || p.do !== d.do || p.to !== d.to || p.with !== d.with || p.word !== d.word || p.how !== d.how) return true; if (d.end) p.end = d.end; if (d.key) p.key = true; if (d.then) p.then = { ...p.then, ...d.then }; l[i] = p; return false; });
    // (a pancake in the pan, a jug on the table: nobody has it in the hand unless they took it)
    const lies = (id: string, w: string) => { const l = rec.beats.filter((q) => q.s <= b.s).flatMap((q) => q.deeds), at = [...l].reverse().find((d) => d.then && typeof d.then[id] === "string")?.then?.[id] ?? rec.things[id], m = typeof at === "string" ? /^(?:in|on|under) (\S+)/.exec(at) : null; return !!m && !cast.has(m[1]) && !l.some((d) => d.who === w && (d.with === id || d.to === id) && /^(?:take|lift|hold|carry|catch|give|pull|eat|drink|reach)$/.test(d.do)) && l.some((d) => d.to === id || d.with === id || d.then && id in d.then); };
    for (const [w, x] of Object.entries(said[b.s] ?? {})) { x.is = state(x.is, w); x.has = x.has?.map((h) => ({ ...h, id: name(h.id, true) })).filter((h) => h.id && !cast.has(h.id) && h.id !== x.is?.of && !(/hand|arm/.test(h.at) && (lies(h.id, w) || STAYS.test(h.id) || VEHICLE.test(h.id.replace(/-/g, " ")) && !/toy|horse$/.test(h.id) || b.deeds.some((d) => d.who === w && (d.with === h.id || d.to === h.id) && /^(?:kick|throw|put|drop|push|climb|give|shoot)$/.test(d.do)))) && !WET.test(h.id) && !GROUND.test(h.id) && !rec.places.some((p) => p.id === h.id)); }
  }
  // (she slips and he pulls her into the boat: she sits there because he pulled, and not because she slipped)
  for (const b of rec.beats) b.deeds.forEach((d, i) => { if (!d.end || !/^(?:slip|fall|jump|climb|hang|hold|call|shout|reach)$/.test(d.do) || b.deeds.slice(i + 1).some((x) => x.who === d.who)) return; const by = b.deeds.slice(i + 1).find((x) => x.who !== d.who && x.to === d.who && /^(?:pull|push|lift|carry|put)$/.test(x.do)); if (!by) return; const had = by.then?.[d.who]; if (!had || typeof had === "object" && had.of === d.end.of) by.then = { ...by.then, [d.who]: d.end }; delete d.end; });
  // (whoever rides, runs or walks off and is gone in the next sentence left with that very movement)
  rec.beats.forEach((b, i) => { const next = rec.beats[i + 1]; if (!next || next.place !== b.place) return; for (const [w, x] of Object.entries(said[next.s] ?? {})) { if (x.is?.pose !== "gone" || next.deeds.some((d) => d.who === w) || said[b.s]?.[w]?.is?.pose === "gone") continue; const d = b.deeds.filter((q) => q.who === w).pop(); if (d && /^(?:ride|drive|row|run|go|leave|swim)$/.test(d.do) && !(d.to && cast.has(d.to))) { d.end = { pose: "gone" }; const now = said[b.s]?.[w]; if (now) now.is = { pose: "gone" }; } } });
  // (a thing the script never names and nobody uses is not there: the telephone of somebody who only calls out)
  { const used = new Set(rec.beats.flatMap((b) => [...b.deeds.flatMap((d) => [d.to, d.with, d.who, d.end?.of, ...Object.keys(d.then ?? {})]), ...Object.values(said[b.s] ?? {}).flatMap((x) => [x.is?.of, ...(x.has ?? []).map((h) => h.id)])])); for (const x of Object.keys(rec.things)) if (rec.things[x] === "in place" && !used.has(x) && !textHas(text, x)) delete rec.things[x]; }
  // (nobody holds a bicycle or a cart in the hand: it stands beside them)
  for (const [x, v] of Object.entries(rec.things)) { const m = /^(?:in|on) (\S+) (?:hands?|arms?)$/.exec(v); if (m && cast.has(m[1]) && (STAYS.test(x) || VEHICLE.test(x.replace(/-/g, " ")) && !/toy|horse$/.test(x))) rec.things[x] = `beside ${m[1]}`; }
  // (a thing that hangs, lies or stands somewhere does nothing: so it is once somebody has done theirs)
  for (const b of rec.beats) for (const d of [...b.deeds]) { if (cast.has(d.who) || !/^(?:other|lie|stand|sit|hold)$/.test(d.do) || !/^(?:hangs?|hanging|lies?|lying|rests?|resting|stands?|standing|sits?|sitting|dangl\w+|leans?|leaning)\b/.test(d.how ?? d.do) || !d.to || WET.test(d.to) || GROUND.test(d.to)) continue; const by = b.deeds.filter((x) => cast.has(x.who)).pop(); if (!by) continue; const rel = /\b(under|beside|behind|above|in|inside)\b/.exec(d.how ?? "")?.[1]?.replace("inside", "in") ?? "on"; by.then = { ...by.then, [d.who]: `${rel} ${d.to}` }; b.deeds = b.deeds.filter((x) => x !== d); }
  // (one thing is in one pair of hands: whoever was given it, or took it, has it, and the other has not)
  { const has = new Map<string, string>(); for (const b of rec.beats) { for (const d of b.deeds) { if (d.do === "give" && d.with && d.to && cast.has(d.to)) has.set(d.with, d.to); else if (d.do === "take" && (d.with ?? d.to)) has.set((d.with ?? d.to)!, d.who); } const now = said[b.s] ?? {}; for (const [x, w] of has) for (const [o, n] of Object.entries(now)) if (o !== w && n.has) n.has = n.has.filter((h) => h.id !== x); } }
  for (const b of rec.beats) for (const d of b.deeds) if (d.with && !cast.has(d.with) && !(d.with in rec.things)) rec.things[d.with] = "in place";

  function one1(d: Deed, b: Rec["beats"][number], line: string): void {
    const all = b.deeds;
    // (a part of the body is what does it or where it is done, and never a thing in the hand)
    const limb = (id: string) => { const w = id.split("-"), who = rec.cast.map((c) => c.id).find((c) => w.some((x) => x === c || x === `${c}s`)), part = PLACE[w[w.length - 1]]; return { who, part }; };
    // (how the doer is afterwards is their own end; a head that bumps against something is no blow)
    if (d.then && d.who in d.then) { const v = d.then[d.who]; if (typeof v === "object") d.end ??= v; delete d.then[d.who]; if (!Object.keys(d.then).length) delete d.then; }
    if (d.do === "hit" && /^(?:bump|bang|knock)\w*\b.*\b(?:head|forehead|knee|elbow|toe|shin)\b/.test(d.how ?? "")) d.do = "bump";
    // (somebody caught, pulled or carried is no tool: it is done to them, and where to is where they are then)
    if (d.with && cast.has(d.with) && d.with !== d.who && /^(?:catch|pull|push|lift|carry|hold|hug|kick|hit)$/.test(d.do) && !(d.to && cast.has(d.to))) { const goal = d.to && !isLimb(d.to) ? d.to : ""; if (goal && /^(?:pull|push|lift|carry)$/.test(d.do)) d.then = { ...d.then, [d.with]: `${VEHICLE.test(goal.replace(/-/g, " ")) || WET.test(goal) ? "in" : "on"} ${goal}` }; d.to = d.with; delete d.with; }
    if (d.with === "trunk" && ANIMAL.test(d.who.replace(/-/g, " "))) { delete d.with; d.part = "mouth"; }
    if (d.how && /^(?:with|in|on|at|a|the)\b/i.test(d.how)) delete d.how;
    if (d.with && !cast.has(d.with) && isLimb(d.with)) { d.part ??= /finger|palm|hand|arm|fist|thumb|elbow/.test(d.with) ? (/(?:hands|palms|arms|fists)$/.test(d.with) ? "hands" : "hand") : /foot|feet|toe|heel|leg|knee/.test(d.with) ? "foot" : /mouth|lip|tongue|teeth/.test(d.with) ? "mouth" : /head|chin|brow/.test(d.with) ? "head" : undefined; if (!d.part) delete d.part; delete d.with; }
    if (d.to && !cast.has(d.to) && isLimb(d.to)) { const { who, part } = limb(d.to); if (part && d.move && (!d.move.at || !d.move.at.includes(" "))) d.move.at = `${who && who !== d.who ? who : "own"} ${part}`; if (who && who !== d.who) d.to = who; else { delete d.to; /* (a hand on the head the glasses sit on is on the glasses) */ const there = part && d.do === "touch" ? Object.keys(rec.things).filter((x) => rec.things[x] === `on ${d.who} ${part}`) : []; if (there.length === 1) d.to = there[0]; if (part && !d.move) { d.move = { by: "hand", path: "hold", at: `own ${part}` }; if (d.do === "touch") d.how ??= `touches own ${part}`; } } }
    // (a call is a voice; a telephone only where the story has one)
    if (d.do === "call" && d.with && !cast.has(d.with) && !textHas(text, d.with)) delete d.with;
    if (d.to === d.who) delete d.to; if (d.with === d.who) delete d.with;
    if (d.to) { const n = name(d.to); if (n) d.to = n; else delete d.to; } if (d.with) { const n = name(d.with); if (n) d.with = n; else delete d.with; }
    if (d.with && d.with === d.to) { if (HANDS_ON.test(d.do)) delete d.to; else delete d.with; }
    // (a letter taken out of an envelope: what was inside is what is taken)
    if (d.do === "take" && d.to && d.with && !cast.has(d.to) && rec.things[d.to]?.split(" ")[1] === d.with) [d.to, d.with] = [d.with, d.to];
    if (d.how && /^(?:other|\W*)$/i.test(d.how.trim())) delete d.how; const ids = [...new Set([...Object.keys(rec.things), ...rec.places.flatMap((p) => p.has), ...one])].filter((x) => !cast.has(x) && !(x === "trunk" && ANIMAL.test(d.who.replace(/-/g, " "))));
    // (an English sentence says it itself, with every thing in it; the model's short words leave some out)
    { const p = d.how ? phraseAt(line, d.word, all.map((x) => x.word)) : "", n = (h: string) => Object.keys(objects(h, ids)).length; if (p && d.how && (stem(p.split(" ")[0]) !== stem(d.how.toLowerCase().split(" ")[0]) || n(p) > n(d.how))) d.how = p; }
    if (!d.how && (d.do === "other" || line)) { const p = phraseAt(line, d.word, all.map((x) => x.word)); if (p && (d.do === "other" || !p.startsWith(d.do) || /\b(?:over|under|through|out of|into|behind|between|across|off)\b/.test(p))) d.how = p; } if (!d.how && d.do === "other") d.how = d.move ? `${d.move.path} ${d.to ? "it" : ""}`.trim() : "moves";
    const re = FAMILY[d.do]; if (re && d.how && !re.test(d.how) && !d.how.startsWith(d.do)) d.do = "other"; if (/^(?:hold|touch|work|take|reach)$/.test(d.do) && d.how) { const k = /^(?:catch|pull|push|kick|throw|hug|lift|carry|drop|hit|eat|drink|give|climb|jump|run|cut|wipe)$/.exec(NAMED[stem(d.how.toLowerCase().split(" ")[0])] ?? "")?.[0]; if (k && (!d.then || k !== "give")) d.do = k as Deed["do"]; }
    if (d.do === "other" && d.how) { const k = NAMED[stem(d.how.toLowerCase().split(" ")[0])]; if (k && !(k === "hide" && (d.with || Object.keys(d.then ?? {}).length))) d.do = k; }
    if (d.how) {
      const o = objects(d.how, ids), whom = !!d.to && cast.has(d.to);
      // (tucked inside, hung over, laid upon: a thing is put there)
      if (d.do === "other" && o.it && o.past && o.it !== o.past && /^(?:tuck|stuff|hang|hung|lay|laid|place|insert|slide|slid|slip|stick|stuck|load|stack)/.test(d.how) && /\b(?:in|into|inside|on|onto|over|under|from)\b/.test(d.how) && !/\b(?:off|out)\b/.test(d.how)) { d.do = "put"; d.with = o.it; d.to = o.past; }
      if (HANDS_ON.test(d.do)) { if (o.it && o.it !== d.with && !whom) { if (!d.with || d.to === o.it) { const was0 = d.with; d.with = o.it; if (d.to === o.it) { if (was0) d.to = was0; else delete d.to; } } } if (o.past && !d.to && o.past !== d.with) d.to = o.past; }
      else if (o.it && o.it !== d.to && !whom) { if (d.with === o.it) delete d.with; d.to = o.it; }
      else if (!o.it && o.past && o.past !== d.to && !whom && (!d.to || d.with === o.past || rec.places.some((p) => p.id === d.to))) { if (d.with === o.past) delete d.with; d.to = o.past; }
      if (o.tool && !d.with && o.tool !== d.to && !HANDS_ON.test(d.do)) d.with = o.tool;
    }
    // "into the river", "onto the donkey": there it is afterwards, or whoever fell or jumped
    { const m = d.how ? /\b(into|onto|(?<=^(?:lands?|falls?|landed|fell) )(?:in|on))\s+(?:the |a |an |his |her |their )?([a-z' -]+)$/.exec(d.how.toLowerCase()) : null, rel = /^in/.test(m?.[1] ?? "") ? "in" : "on", x = m ? m[2].split(/ (?:in|on|at|of|near|beside|with|under|to) /)[0].trim().replace(/ /g, "-") : "", goal = x ? (rec.cast.find((c) => c.id === x)?.id ?? sameOne(x, ids)) : undefined, moved = HANDS_ON.test(d.do) ? d.with : d.to;
      if (goal && moved && goal !== moved && !cast.has(moved) && !isLimb(moved) && /^(?:put|throw|kick|drop|push|lift|pull|shoot|hit)$/.test(d.do)) d.then = { ...d.then, [moved]: `${rel} ${goal}` };
      else if (goal && /^(?:fall|jump|slip)$/.test(d.do) && !cast.has(goal) && d.end && d.end.pose !== "gone" && !WET.test(goal)) d.end = GROUND.test(goal) ? { pose: d.end.pose } : { ...d.end, rel, of: goal }; }
    const mine = [d.to, d.with].filter((x): x is string => !!x && !cast.has(x)), was = d.how ? makes(d.how.split(" ").slice(0, 3).join(" ")) : undefined;
    if (was && mine.length && d.do !== "take" && !(was === "wet" && /\b(?:in|into)\b/.test(d.how!)) && !WET.test(d.to ?? "")) d.after = was; else if (d.after === "out" && !/lamp|light|lantern|candle|fire|flame|stove|match|bulb|torch/.test(mine.join(" "))) delete d.after;
    // the verb says what the limb does, and the part of a body it names is where: the model's own parts are a guess beside that
    if (d.move?.at === "own head" && !/^(?:wave|lift|point|tilt|blow)$/.test(d.move.path) && (d.to || d.with) && !/head|hair|hat|cap|wear|ear\b|face/.test(`${d.how} ${Object.values(d.then ?? {}).join(" ")}`)) d.move.at = d.to ?? d.with;
    if (d.move?.at === "own foot" && d.move.by === "foot" && d.to) d.move.at = d.to;
    // (a hand that waves waves by itself: "at the own hand" is no place)
    if (/^(?:wave|nod|point|ride|row|run|go|walk|leave|come|give|call|shout)$/.test(d.do) && d.move && /^own (?:hand|hands)$/.test(d.move.at ?? "")) delete d.move;
    if (d.how) {
      const others = [...cast].filter((c) => c !== d.who), g = guess(d.how, others, mine), w = d.how.toLowerCase().split(/[^a-z'-]+/), g1 = guess(w[0], [], []), spot = w.map((x, i) => ({ x: x.replace(/'s$/, ""), i })).filter(({ x, i }) => i > 0 && x in PLACE && !/^(?:hands?|palms?)$/.test(x) && !/^(?:with|using)$/.test(w[i - 1]) && w[i - 2] !== "with").pop()?.x; const limbed = !!spot && d.move?.by === "foot" && PLACE[spot] === "foot" && !!d.to;
      if (d.do === "other" && !d.move) { if (g) d.move = g; } else if (d.move && g1 && d.do === "other" && !(/^crack/.test(w[0]) && spot) && !(d.move.by === "foot" && /^(?:dip|splash)/.test(w[0]))) d.move.path = g1.path;
      if (d.move && spot && !limbed && !d.move.at?.endsWith(` ${PLACE[spot]}`)) { const whose = others.find((c) => w.some((x) => x === `${c}'s` || x === c)) ?? (d.to && cast.has(d.to) ? d.to : undefined); if (!/^(?:up|down)$/.test(d.move.at ?? "") || whose) d.move.at = `${whose ?? "own"} ${PLACE[spot]}`; }
    }
    if (d.then) { const t: NonNullable<Deed["then"]> = {}; for (const [k, v] of Object.entries(d.then)) { if (cast.has(k)) { const i = typeof v === "string" ? undefined : state(v, k), at = typeof v === "string" ? where(v, d.who) : undefined; if (i) t[k] = i; else if (at) { /* (a person is somewhere in some pose; in somebody's arms is what lifting means) */ const [rel, ...of] = at.split(" "), was = said[b.s]?.[k]?.is; if (cast.has(of[0])) { if (!/^(?:lift|carry)$/.test(d.do)) t[k] = at; } else if (at === "gone") t[k] = { pose: "gone" }; else if ((REL as readonly string[]).includes(rel) && of.length) t[k] = state({ pose: was && was.pose !== "gone" ? was.pose : "stand", rel: rel as Is["rel"], of: of.join("-") }, k)!; } continue; } const n = isLimb(k) ? "" : name(k); if (!n || WET.test(n) || rec.places.some((p) => p.id === n)) continue; const at = typeof v === "string" ? where(v, d.who) : v.of ? where(`${v.rel ?? "on"} ${v.of.replace(/-/g, " ")}`, d.who) : v.pose === "gone" ? "gone" : undefined; if (at && at.split(" ")[1] !== n && !(/\boff\b/.test(d.how ?? "") && at === rec.things[n])) t[n] = at; else if (typeof v === "string") { const a = afterOf(v); if (a && mine.includes(n)) d.after ??= a; } } if (Object.keys(t).length) d.then = t; else delete d.then; }
    // (somebody lifted is in the arms, however they lie there; lifted to their feet they stand)
    if (/^(?:lift|carry)$/.test(d.do) && d.to && cast.has(d.to)) { const v = d.then?.[d.to], up = /\b(?:up|onto|out of|ashore|aboard)\b/.test(d.how ?? "") && /^(?:pull|haul|drag|help|heave|hoist)/.test(d.how ?? "") && !/\b(?:arms?|shoulders?|back|lap)\b/.test(d.how ?? ""); if (up && (!v || typeof v === "object" && (v.of === d.who || !v.of))) d.then = { ...d.then, [d.to]: { pose: "stand" } }; else if (v && typeof v === "object" && !v.of && v.pose !== "gone" && !(d.do === "lift" && v.pose === "stand")) { delete d.then![d.to]; if (!Object.keys(d.then!).length) delete d.then; } }
    d.end = state(d.end, d.who); if (!d.end) delete d.end;
  }
}
