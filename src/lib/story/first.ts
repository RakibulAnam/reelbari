import { stuffIn } from "../../remotion/prop/stuff";
import { wornKindOf } from "../../remotion/stage/worn";
import { saysThing } from "./rules";
import { comesToLight } from "./sentences"; import { inHand } from "./held"; import { whatIsKept } from "./kept"; import { oneOfEach, whereItIs } from "./inside";
import { ANIMAL, GROUND } from "./repair";
import type { Deed, Rec } from "./types";

/**
 * WHEN A THING COMES INTO THE STORY, AND WHAT IS LEFT OF IT. The record lists every thing of the reel as if it were there from the first
 * second, and a model puts what somebody will use at some time into their hand. Here the deeds correct that: what is taken up lies there
 * before, what is baked is not there before it is baked, a helmet nobody touches is on the head. What is tipped out runs out and stays
 * on the floor, what a tool comes down on is not whole afterwards, a ball that was thrown is in no hand. Only deeds and things, no story.
 */
const VESSEL = /(?:^|-)(?:sack|bag|bucket|basket|bottle|flask|jar|jug|kettle|teapot|pots?|pan|pitcher|cup|glass|mug|bowl|box|crate|tin|can|barrel|drum|tub|packet|carton|pail|kolshi|matka)$/;
/** as long as an arm, or made to strike with: what comes down with it is brought down by whoever has it */
const TOOL = /(?:^|-)(?:broom|stick|cane|bat|club|hammer|mallet|axe|umbrella|pan|rod|racket|ladle|spoon|sword|shoe|sandal|slipper|book|rolling-pin|mop|oar|paddle|whip|pole|shovel|spade)$/;
/** what does not stay whole under a blow */
export const SOFT = /(?:^|-)(?:cake|pie|tart|pudding|pastry|dough|sand-?castle|tomato|watermelon|melon|egg|eggs|pumpkin|jelly|vase|pot|jar|glass|mirror|plate|cup|bowl|window|bottle|clay|kolshi|matka|snowman|pinata|coconut|walnut|clock|toy)$/;
/** small enough to be about somebody unseen until it is wanted */
const POCKET = /(?:^|-)(?:bottle|flask|phone|keys?|knife|letter|envelope|pen|pencil|torch|flashlight|handkerchief|money|cash|coins?|ring|photo|note|whistle|comb|matches|matchbox|lighter|map|compass|wallet|purse|card|ticket|medicine|chalk|biscuit|banana|magnifying-glass|notebook)$/;
/** what falls out of a mouth while it is poured: drawn as a thing of its own, straight down from the hand, whatever the style does with the vessel */
export const isStream = (id: string): boolean => id.endsWith("-stream");
/** what is poured in this deed, if a hand pours */
export const streamOf = (d: Pick<Deed, "do" | "how" | "with" | "to" | "move">): string | undefined => { const tilts = d.move ? d.move.path === "tilt" && /^hand/.test(d.move.by) : d.do === "other" && /\b(?:pours?|pouring|empties)\b/.test(d.how ?? ""), out = d.with ?? ""; return tilts && VESSEL.test(out) ? `${stuffIn(`${out} ${d.how ?? ""}`.replace(/-/g, " "))?.id ?? "water"}-stream` : undefined; };
/** somebody's hair is cut or shaved here; the style it has afterwards */
export const cutsHair = (d: Rec["beats"][number]["deeds"][number]): "mop" | "crop" | "bald" | undefined => { const h = how0(d); return /\bshav\w+\b.*\b(?:head|hair)\b/.test(h) ? "bald" : (d.do === "cut" || /\b(?:cuts?|cutting|snips?|snipped|trims?|trimmed|chops?|crops?|buzz\w*)\b/.test(h)) && /\b(?:hair|haircut|locks?|curls?|fringe|bangs|braids?|ponytail|pigtails?)\b/.test(h) && !/\b(?:can|could|will|wants?|offers?|says?|promises?)\b/.test(h) ? "crop" : undefined; };
/** what is long and thin, and ties one thing to another */
const LINE = /(?:^|-)(?:rope|chain|string|cord|lasso|leash|cable|twine)$/, TIES = /\b(?:t(?:ies?|ied|ying)|wrap(?:s|ped)?|loop(?:s|ed)?|throws?|threw|hook(?:s|ed)?|fasten(?:s|ed)?|knot(?:s|ted)?|wind(?:s)?|wound|attach(?:es|ed)?|hitch(?:es|ed)?|lasso(?:es|ed)?|chain(?:s|ed)?|clips?|clipped)\b.*\b(?:to|around|round|onto|on|over)\b/, FREES = /\b(?:unt(?:ies?|ied|ying)|unhook\w*|loosen\w*|lets? go|cuts?|unclip\w*|unchain\w*)\b/;
/** the ropes of a story: from which deed on it ties what to what (`near` is the hand or the thing at its other end), till it is untied */
export function linesOf(rec: Rec): { id: string; d: Rec["beats"][number]["deeds"][number]; s: number; to: string; near: string; free?: boolean }[] {
  const out: ReturnType<typeof linesOf> = [], cast = new Set(rec.cast.map((c) => c.id));
  for (const id of new Set([...Object.keys(rec.things), ...rec.beats.flatMap((b) => b.deeds.flatMap((d) => Object.keys(d.then ?? {})))])) { if (!LINE.test(id) || cast.has(id)) continue; let on: { to: string; near: string } | undefined;
    for (const b of rec.beats) for (const d of b.deeds) { const h = how0(d), mine = d.with === id || d.to === id || !!d.then && id in d.then && h.includes(id.split("-").pop()!), said = d.then?.[id];
      if (mine && !d.made && FREES.test(h)) { if (on) out.push({ id, d, s: b.s, ...on, free: true }); on = undefined; continue; }
      const goal = typeof said === "string" ? /^(?:on|in|around|round|at) (\S+)(?: (?:hands?|back|neck|waist))?$/.exec(said)?.[1] : undefined;
      if (mine && !d.made && cast.has(d.who) && (d.do === "tie" as string || TIES.test(`${h}`))) { const to = d.to && d.to !== id ? d.to : goal; if (to && to !== d.who && !/^(?:ground|floor|air)$/.test(to)) { on = { to, near: d.who }; out.push({ id, d, s: b.s, ...on }); continue; } }
      if (on && goal && goal !== on.to && goal !== on.near && !/^(?:ground|floor|place)$/.test(goal)) { on = { ...on, near: goal }; out.push({ id, d, s: b.s, ...on }); } } }
  return out;
}
/** what goes round an arm: a watch, a bangle. It is worn there, by an animal too */
const BAND = /(?:^|-)(?:watch|wristwatch|bracelet|bangles?|armband)$/;
/** somebody comes with it from somewhere else */
const BRINGS = /\b(?:fetch(?:es|ed)?|brings?|brought|bringing|comes? (?:back |in |out |over )?with|came (?:back |in |out |over )?with|returns? with|(?:walks?|walked|runs?|ran|comes?|came|steps?|stepped|enters?|entered|returns?|returned|arrives?|arrived)\b.*\b(?:with|carrying|holding|bringing)|gets? (?:a|an|the|some|his|her) .*\bfrom (?:the |another |his |her )?(?:other |next )?(?:room|house|kitchen|shop|market|yard|garden|outside|upstairs|car|shed))\b/;
const MAKES = /\b(?:bak|cook|prepar|mak|fr[yi]|knead|mix|brew)/, UP = /^(?:take|lift|catch)$/;

export function asTold(rec0: Rec): Rec {
  const rec = structuredClone(rec0); oneOfEach(rec); inHand(rec); whatIsKept(rec); whereItIs(rec); const cast = new Set(rec.cast.map((c) => c.id)), things = rec.things, all = rec.beats.flatMap((b) => b.deeds.map((d) => ({ b, d }))), text = (s: number) => rec.sentences[s - 1]?.text ?? "";
  const names = (d: Deed, id: string) => d.with === id || d.to === id || d.who === id || d.end?.of === id || !!d.then && id in d.then, hasIt = (id: string) => /^in (\S+) (?:hands?|arms?)$/.exec(things[id] ?? "")?.[1];

  for (const { b, d } of all) {
    if (d.made) continue; const how = (d.how ?? "").toLowerCase();
    if (d.do === "wipe" && !d.to && !d.part && /\b(?:from|off) (?:his|her|its|their|the) (?:mouth|lips?|chin)\b/.test(how)) d.part = "mouth";
    // (a torch in his teeth)
    if (d.with && d.do !== "eat" && !cast.has(d.with) && cast.has(d.who) && /\b(?:in|between|with) (?:his|her|its|their|the) (?:teeth|mouth|lips|jaws?)\b/.test(how)) { d.then = { ...d.then, [d.with]: `in ${d.who} mouth` }; if (d.part === "mouth") delete d.part; const i = rec.beats.indexOf(b), next = rec.beats.slice(i).flatMap((q) => q.deeds).find((x) => x !== d && rec.beats.slice(i).some((q) => q !== b && q.deeds.includes(x)) && x.who === d.who && x.with === d.with); if (next && !next.then?.[d.with] && !/\b(?:teeth|mouth|lips)\b/.test(how0(next))) next.then = { ...next.then, [d.with]: `in ${d.who} hand` }; }
    // (drinks the bottle: it is in the hand while they do)
    if (/^(?:drink|read|call|write)$/.test(d.do) && d.to && !d.with && hasIt(d.to) === d.who) d.with = d.to;
    // (the brakes fall off the tram: they lie on the road then, not on the tram)
    if (!cast.has(d.who) && d.who in things && /^(?:fall|drop|slip|other|break)$/.test(d.do) && /\b(?:falls?|fell|drops?|comes?|came|breaks?|broke|rolls?|slips?|slides?) (?:off|out|down|from)\b/.test(how) && d.end?.of && !cast.has(d.end.of) && (d.end.of === d.to || things[d.who]?.endsWith(` ${d.end.of}`))) d.end = { pose: "lie", rel: "on", of: "ground" };
    // (swings the bat at the ball: the bat is what it is done with)
    if (d.do === "hit" && d.to && !d.with && hasIt(d.to) === d.who) { const at = Object.keys(things).find((x) => x !== d.to && new RegExp(`\\b(?:at|against|into) (?:the |a |an |his |her )?(?:\\w+ )?${x.split("-").pop()}\\b`).test(how)); if (at) { d.with = d.to; d.to = at; } }
    // what a hand tips over runs out, and is there from then on
    const tips = /^(?:pour|tip|spill|empt|dump|upturn|overturn|knock\w* over|turns? over|scatter|sprinkl)/.test(how) || d.move?.path === "tilt" && /^hand/.test(d.move.by), /** the ground, the place itself, or nothing that stands there */ floor = (x: string | undefined) => !x || GROUND.test(x) || x === b.place || !cast.has(x) && !(x in things) && !rec.places.some((p) => p.has.includes(x)),
      /* (tips the sand out: out of the sack it is in) */ holder = [d.with, d.to].map((x) => /^in (\S+)$/.exec(things[x ?? ""] ?? "")?.[1]).find((x) => x && VESSEL.test(x) && x in things), out = tips && cast.has(d.who) ? [d.to, d.with, holder].find((x) => x && !cast.has(x) && VESSEL.test(x)) : undefined; if (out && out === holder && ![d.to, d.with].includes(out)) { if (d.to && things[d.to] === `in ${out}`) d.to = out; if (d.with && things[d.with] === `in ${out}`) d.with = out; }
    if (out && (d.to === out && !d.with || d.with === out && (d.to === out || floor(d.to))) && !/^(?:re)?fills?\b/.test(how)) {
      const within = Object.keys(things).filter((x) => x !== out && things[x] === `in ${out}`), loose = within.find((x) => stuffIn(x.replace(/-/g, " "))), inside = within.filter((x) => x !== loose), stuff = stuffIn(`${loose ?? ""} ${out} ${how}`.replace(/-/g, " ")); d.do = "work"; d.with = out; delete d.to; d.after = "empty"; d.move = { ...d.move, by: "hand", path: "tilt" }; delete d.move.at; if (d.end?.of === out) d.end = { pose: d.end.pose };
      if (d.then) delete d.then[out]; const next = rec.beats[rec.beats.indexOf(b) + 1]; if (next?.place === b.place && !next.deeds.some((x) => x.with === out || x.to === out)) next.deeds.unshift({ who: d.who, do: "put", with: out, word: text(next.s).trim().split(/\s+/)[0] ?? "", made: true });
      d.then = { ...d.then, ...Object.fromEntries(inside.map((x) => [x, "on ground"])) }; if (stuff && !inside.length) { const id = `${stuff.id}-spill`; things[id] = "gone"; d.then[id] = "on ground"; /* (the rice of the bowl is the rice on the floor) */ if (loose) { delete things[loose]; delete d.then[loose]; for (const { b: q, d: x } of all) { const to = q.s > b.s || q === b && q.deeds.indexOf(x) > q.deeds.indexOf(d) ? id : out; if (x.to === loose) x.to = to; if (x.with === loose) x.with = to; if (x.end?.of === loose) x.end.of = to; if (x.then) delete x.then[loose]; } } }
      { const has = hasIt(out); if (has && has !== d.who && all.find((q) => !q.d.made && names(q.d, out))?.d === d) things[out] = `in ${d.who} hand`; }
    } else if (!cast.has(d.who) && /\b(?:spill|splash|pours? out|runs? out)/.test(how) && stuffIn(d.who.replace(/-/g, " ")) && (!d.to || GROUND.test(d.to) || VESSEL.test(d.to))) { const id = `${stuffIn(d.who.replace(/-/g, " "))!.id}-spill`; things[id] = "gone"; d.then = { ...d.then, [id]: "on ground" }; }
    // the blow of what somebody has in the hand is theirs; what is soft or brittle is not whole after it
    if (!cast.has(d.who) && d.to && d.to !== d.who && !GROUND.test(d.to) && TOOL.test(d.who) && /^(?:fall|hit|drop|bump|other)$/.test(d.do) && /\b(?:falls?|lands?|hits?|strikes?|comes? down|crash\w*|slams?|smash\w*)\b/.test(how || d.do)) {
      const last = all.filter((q) => q.b.s <= b.s && all.indexOf(q) < all.findIndex((x) => x.d === d) && !q.d.made && cast.has(q.d.who) && (q.d.with === d.who || q.d.to === d.who)).pop()?.d, who = last ? (/^(?:put|throw|drop|give)$/.test(last.do) ? undefined : last.who) : hasIt(d.who);
      if (who) { const tool = d.who; b.deeds = b.deeds.filter((x) => !(x.made && x.do === "throw" && x.with === tool)); Object.assign(d, { who, do: "hit", with: tool, how: `strikes ${d.to.replace(/-/g, " ")} with the ${tool.replace(/-/g, " ")}`, move: { by: "hand", path: "strike", at: d.to, force: "hard" } }); delete d.end; delete d.then; }
    }
    if (d.to && !cast.has(d.to) && SOFT.test(d.to) && !d.after && ((d.do === "hit" || d.do === "kick") && !/\b(?:tap|knock|touch|pat|peck|brush)/.test(how) && (!!d.with && TOOL.test(d.with) || d.move?.force === "hard") || !cast.has(d.who) && /^(?:fall|hit)$/.test(d.do) || /^(?:smash|crush|squash|stomp|stamp)/.test(how))) d.after = "broken";
  }

  // a river, a road, the sky are the place itself, never a thing that lies about in it
  for (const id of Object.keys(things)) if (/(?:^|-)(?:river|lake|sea|ocean|pond|sky|moon|sun|stars|mountains?|hills?|fields?|road|beach|shore|bank|riverbank)$/.test(id) && rec.places.some((p) => p.has.includes(id) || p.id.includes(id))) delete things[id];
  // a sill, a ledge of a place that has a window is that window's
  for (const p of rec.places) { const w = p.has.find((h) => /(?:^|-)window$/.test(h)), l = p.has.filter((h) => /(?:^|-)(?:sill|ledge)$/.test(h)); if (!w || !l.length) continue; p.has = p.has.filter((h) => !l.includes(h)); const as = (v: string) => l.reduce((q, h) => q.replace(new RegExp(`(^| )${h}(?= |$)`), `$1${w}`), v);
    for (const [k, v] of Object.entries(things)) { if (l.includes(k)) delete things[k]; else things[k] = as(v); } for (const b of rec.beats) if (b.place === p.id) for (const d of b.deeds) { if (d.to) d.to = as(d.to); if (d.end?.of) d.end.of = as(d.end.of); for (const [k, v] of Object.entries(d.then ?? {})) if (typeof v === "string") d.then![k] = as(v); } }
  // carried on the shoulder, on the back, on the head: there, not in the hand
  for (const { d } of all) { const m = /\bon(?:to)? (?:his|her|their|its|one|the) (shoulder|back|head)s?\b/.exec(how0(d))?.[1]; if (!m || !d.with || !cast.has(d.who) || cast.has(d.with) || !/^(?:carry|lift|take|hold|other|go|walk|come)$/.test(d.do)) continue; d.then = { ...d.then, [d.with]: `on ${d.who} ${m}` }; }
  // hair that is cut is cut from then on, and the bowl or the cap it was cut round comes off with it
  for (const { b, d } of all) { if (!cutsHair(d) || !d.to || !cast.has(d.to)) continue; const on = all.filter((q) => (q.b.s < b.s || q.b === b) && q.d !== d && q.d.then).flatMap((q) => Object.entries(q.d.then!).filter(([x, v]) => !cast.has(x) && typeof v === "string" && new RegExp(`^on ${d.to} (?:head|hair)$`).test(v)).map(([x]) => x)).pop() ?? Object.keys(things).find((x) => things[x] === `on ${d.to} head`); if (!on) continue;
    d.then = { ...d.then, [on]: "on ground" }; for (const q of all) if (q.b.s > b.s && q.d.who === d.to && q.d.with === on && !(q.d.then && on in q.d.then)) { delete q.d.with; if (q.d.how) q.d.how = q.d.how.replace(/ with (?:the |a |an |her |his )?[\w-]+ on (?:her|his|their) (?:head|hair)\b/, ""); } }
  // somebody who is made in the story is not there before that word
  { const seen = new Set<string>(); for (const { d } of all) { const one = d.to; if (one && cast.has(one) && one !== d.who && !seen.has(one) && cast.has(d.who) && /\b(?:shap|mak|made|mould|mold|carv|sculpt|build|built|sew|knit|weav|wove|fold|draw)\w*\b(?: (?:a|an|the|her|his|their|new|small|little|big|tiny|\w+))* /.test(how0(d)) && !/\b(?:mak\w+|made) (?:\w+ )?(?:laugh|cry|smile|happy|sad|angry|jump|run|sit|stand|food|tea|for|way)\b/.test(how0(d)) && one.split("-").some((w) => how0(d).includes(w)) && rec.start[one]?.pose !== "gone") { rec.start[one] = { pose: "gone" }; d.then = { ...d.then, [one]: d.then?.[one] ?? { pose: "stand" } }; } for (const w of [d.who, d.to, d.with, ...Object.keys(d.then ?? {})]) if (w) seen.add(w); } }
  // what somebody shapes out of a lump is that lump: one thing, there from the word it is made at
  for (const { d } of all) { if (!d.to || !cast.has(d.to) || !cast.has(d.who) || !d.with || cast.has(d.with) || !/\b(?:shap|mak|mad|mould|mold|carv|sculpt|build|built|sew|knit|fold)/.test(how0(d))) continue; const m = d.with, one = d.to; if (!one.split("-").some((w) => w === m || m.split("-").includes(w)) && !/\b(?:from|out of|of)\b/.test(how0(d)) || /(?:^|-)(?:knife|needle|chisel|hammer|scissors|wheel|tool)$/.test(m)) continue;
    delete d.with; delete things[m]; for (const p of rec.places) p.has = p.has.filter((h) => h !== m); for (const q of all) { if (q.d.with === m) delete q.d.with; if (q.d.to === m) delete q.d.to; if (q.d.then && m in q.d.then) delete q.d.then[m]; } if (all.find((q) => q.d.who === one || q.d.to === one || q.d.with === one || q.d.then && one in q.d.then)?.d === d) { rec.start[one] = { pose: "gone" }; d.then = { ...d.then, [one]: { pose: "stand" } }; } }
  // what is held and also acts by itself has been set down by then: nobody carries a second one of it
  for (const { d } of all) if (d.with && cast.has(d.with) && d.do === "put" && d.then && typeof d.then[d.with] === "object") delete d.with;
  // "winces as his ear is pulled": what is done to them is somebody else's hand, not theirs
  for (const { d } of all) { const m = /^(.*?)[, ]*\b(?:as|while|when) (?:his|her|their|its|the) [a-z' -]+ (?:is|are|gets?|was|were) (?:being )?[a-z]+(?:ed|ught|own|ung|en)\b/i.exec(d.how ?? ""); if (!m || m[1].trim().split(/\s+/).length > 5 || !m[1].trim() || !cast.has(d.who)) continue; d.how = m[1].trim(); delete d.move; if (d.to && cast.has(d.to)) delete d.to; }
  // "pours the bucket of water": it is the bucket that is lifted and tipped, no jug
  for (const { d } of all) { const of = /\bpour(?:s|ed|ing)? (?:out )?(?:the |a |an |his |her |their |one )?(?:whole |full |big |small )?([a-z-]+) of\b/.exec(how0(d))?.[1], v = of && Object.keys(things).find((id) => id.split("-").pop() === of); if (!v || !VESSEL.test(v) || d.with === v) continue; const no = d.with; d.with = v; if (d.to === v) delete d.to; if (d.then && v in d.then) delete d.then[v];
    if (no && things[no] && !rec.sentences.some((s) => saysThing(s.text, no)) && !all.some((q) => q.d !== d && [q.d.with, q.d.to].includes(no))) delete things[no]; }
  // a rope that ties something is unrolled for that, and nobody wears it afterwards
  for (const id of new Set(linesOf(rec).map((l) => l.id))) { things[id] ??= `in ${linesOf(rec).find((l) => l.id === id)!.near} hand`; const one = [...cast].find((w) => things[id]?.startsWith(`on ${w}`)); if (one) things[id] = `in ${one} pocket`; for (const b of rec.beats) b.deeds = b.deeds.filter((d) => !(d.made && d.with === id && /^(?:wear|hold|carry)$/.test(d.do))); }
  // what goes round an arm is on it, and moves from arm to arm. Seen on somebody else with no word of how: it had gone before that
  for (const id of Object.keys(things)) if (BAND.test(id) && !cast.has(id)) {
    const on = (v: string) => { const w = /^(?:in|on|around|round) (\S+)(?: (?:pocket|hands?|arms?|wrist|body|leg|tentacles?|paw|back))?$/.exec(v)?.[1]; return w && cast.has(w) ? w : undefined; };
    let had = on(things[id]); const used = all.find((q) => !q.d.made && (q.d.with === id || !!q.d.then && id in q.d.then)); if (had && !(/^in /.test(things[id]) && used && used.d.who === had && !/^(?:wear|look)$/.test(used.d.do))) things[id] = `on ${had} wrist`; else if (had) continue;
    for (const { b, d } of all) {
      const to = d.do === "wear" && d.with === id && cast.has(d.who) ? d.who : /\b(?:wear|put|strap|fasten|tie|slip)/.test(`${d.do} ${how0(d)}`) && d.then?.[id] ? on(d.then[id] as string) : undefined; if (!to) continue; const state = d.do === "wear" && /\b(?:wears|wearing|wore|has)\b/.test(how0(d));
      d.then = { ...d.then, [id]: `on ${to} wrist` }; if (state) { d.do = "other"; delete d.with; delete d.to; d.word = text(b.s).trim().split(/\s+/)[0]; d.move = { by: "hand", path: "lift", at: "up" }; }
      if (state && had && had !== to) { const i = rec.beats.indexOf(b), was = rec.beats[i - 1]; if (was?.deeds.length && !was.deeds.some((x) => x.then && id in x.then)) was.deeds.unshift({ who: had, do: "other", made: true, word: text(was.s).trim().split(/\s+/)[0], then: { [id]: "gone" } }); /* (they look at the bare arm) */ for (const x of was?.deeds ?? []) if (x.do === "look" && x.to === id) delete x.to; } had = to;
    }
  }

  // a blanket given to somebody is round them, not in a fist
  for (const { d } of all) for (const [x, v] of Object.entries(d.then ?? {})) if (typeof v === "string" && /(?:^|-)(?:blanket|quilt|shawl|coat|jacket|towel|cloak|kantha)$/.test(x)) { const w = /^(?:on|over|around) (\S+)$/.exec(v)?.[1]; if (w && cast.has(w)) d.then![x] = `on ${w} back`; }
  // what lay under it is seen when it is wiped, dug or lifted away
  for (const { d } of all) if (d.to && cast.has(d.who) && /^(?:wipe|dig|pull|lift|take|open|push|blow)$/.test(d.do)) for (const x of Object.keys(things)) if (things[x] === `under ${d.to}` && !(d.then && x in d.then)) d.then = { ...d.then, [x]: "on ground" };
  // what somebody wraps in their coat is in their arms, and goes where they go until it does something itself or is set down
  { const by = new Map<string, string>(); for (const b of rec.beats) for (const d of b.deeds) {
    const how = how0(d); if (by.has(d.who) && !d.made) by.delete(d.who); if (cast.has(d.who) && d.to && cast.has(d.to) && /\b(?:wrap|bundl|swaddl|tuck|cradl|scoop|pick(?:s|ed)? .*up)/.test(how) && animal(rec, d.to)) { by.set(d.to, d.who); d.then = { ...d.then, [d.to]: { pose: "lie", rel: "on", of: d.who } }; if (/^(?:other|touch|take)$/.test(d.do)) d.do = "hold"; continue; }
    for (const [x, w] of by) { if (d.with === x || d.to === x && /^(?:put|drop|throw|give)$/.test(d.do)) { by.delete(x); continue; } if (d.who === w && !(d.then && x in d.then)) d.then = { ...d.then, [x]: { pose: "lie", rel: "on", of: w } }; }
  } }
  for (const { b, d } of all) { const x = cast.has(d.who) && b.deeds.includes(d) ? streamOf(d) : undefined; if (x) things[x] = "gone"; }
  // what was thrown is in no hand until somebody takes or catches it again
  { const away = new Set<string>(); for (const b of rec.beats) b.deeds = b.deeds.filter((d) => { const x = d.with; if (d.made) return !(x && away.has(x) && /^(?:hold|throw)$/.test(d.do)); for (const y of [d.with, d.to]) if (y && UP.test(d.do)) away.delete(y); if (x && !cast.has(x)) { if (/^(?:throw|kick|shoot)$/.test(d.do)) away.add(x); else if (/^(?:hold|carry|give|put)$/.test(d.do)) away.delete(x); } return true; }); }

  for (const id of Object.keys(things)) {
    if (cast.has(id)) continue; const who = hasIt(id), mine = all.filter((q) => names(q.d, id) && q.b.deeds.includes(q.d)), first = mine.find((q) => !q.d.made), kind = wornKindOf(id.replace(/-/g, " "));
    if (who && kind && /^(?:helmet|hat|crown|glasses|wig|mask|facemask)$/.test(kind)) {
      // worn, unless a hand has something to do with it: then it was on until it is taken off
      const used = mine.find((q) => !q.d.made && (q.d.with === id || q.d.to === id && /^(?:take|give|put|hold|lift|carry|throw|catch|drop|wear|takeoff|wipe|wash|clean|pull|push|touch|reach|open|work|hit)$/.test(q.d.do) || !!q.d.then && id in q.d.then)); if (!used || used.d.do === "takeoff" && used.d.who === who) { things[id] = `on ${who} ${/glasses|mask/.test(kind) ? "eyes" : "head"}`; for (const b of rec.beats) b.deeds = b.deeds.filter((d) => !(d.made && d.do === "hold" && d.with === id && d.who === who)); } continue;
    }
    // (somebody else picks it up, out of nobody's hand: it lay there)
    if (who && first && first.d.who !== who && !all.some((q) => q.d.who === who && !q.d.made) && UP.test(first.d.do) && (first.d.with ?? first.d.to) === id && !cast.has(first.d.to ?? "") && !/\bfrom\b/.test(how0(first.d))) { things[id] = "on ground"; continue; }
    const baked = !!first && first.d.do === "cook" && first.d.with === id && !TOOL.test(id) && !VESSEL.test(id) && !/(?:^|-)(?:knife|fire|stove|oven|fork|tongs|whisk)$/.test(id);
    if (who && first && first.d.who === who && !baked) {
      const early = rec.sentences.some((s) => s.n < first.b.s && saysThing(s.text, id)) || rec.beats.some((q) => q.s < first.b.s && q.about === id), how = first.d.how ?? "", said = mine.some((q) => q.d.made && q.b.s < first.b.s);
      if (UP.test(first.d.do) && (first.d.do !== "lift" || /\b(?:pick|grab|takes?|from|off)/.test(how)) && !/\bholds?\b/.test(how) && (first.d.with ?? first.d.to) === id) { const from = /\b(?:from|off|out of) (?:the |a |an |his |her |their )?([a-z' -]+)$/.exec(how)?.[1].trim().split(" ").pop(), of = from && rec.places.find((p) => p.id === first.b.place)?.has.find((h) => h.split("-").pop() === from); if (from && /pocket|bag|purse|jacket|coat/.test(from)) things[id] = `in ${who} pocket`; else if (!early) things[id] = of ? `on ${of}` : "on ground"; else continue; for (const q of mine) if (q.d.made && q.b.s < first.b.s) q.b.deeds = q.b.deeds.filter((d) => d !== q.d); }
      else if (first.b.s > (POCKET.test(id) ? 1 : 2) && /* (whoever is brought into the story with a thing has it) */ all.some((q) => q.d.who === who && !q.d.made && q.b.s < first.b.s) && !early && !said && (first.d.with === id || first.d.to === id && /^(?:drink|eat|read|call|write|play|work|open|cut|blow|look|other)$/.test(first.d.do) || /^(?:give|put|throw|hold)$/.test(first.d.do))) things[id] = `in ${who} pocket`;
      continue;
    }
    // what somebody brings was not there before that word, and is in their hand from then on
    const came = !cast.has(id) ? mine.find((q) => !q.d.made && cast.has(q.d.who) && [q.d.to, q.d.with].includes(id) && BRINGS.test(how0(q.d))) : undefined; if (came && came === first && /* (it comes with them, on their shoulder) */ things[id] !== `on ${came.d.who} shoulder` && things[id] !== `on ${came.d.who} back` && !rec.sentences.some((s) => s.n < came.b.s && saysThing(s.text, id))) { things[id] = "gone"; if (!(came.d.then && came.d.then[id])) came.d.then = { ...came.d.then, [id]: `in ${came.d.who} hand` }; continue; }
    // what the story brings later on ("that night there was a bowl on the floor") was not there before that
    if (!who && things[id] !== "gone" && !first && !mine.length) { const s = rec.sentences.find((q) => saysThing(q.text, id)), b = rec.beats.find((q) => q.s === s?.n), was = things[id]; if (s && s.n > 1 && b && cast.size && comesToLight(s.text)) { things[id] = "gone"; b.deeds.unshift({ who: [...cast][0], do: "other", made: true, word: s.text.trim().split(/\s+/)[0], then: { [id]: was } }); } continue; }
    // (what somebody puts there later was not there from the start)
    if (!who && first?.d.do === "put" && first.d.with === id && cast.has(first.d.who) && first.b.s > 1 && first.d.then?.[id] === things[id] && !rec.sentences.some((s) => s.n < first.b.s && saysThing(s.text, id))) { things[id] = `in ${first.d.who} pocket`; continue; }
    // what is baked or cooked is there when the story comes to it, not while it is being made
    if (!first || !baked && first.d.to !== id || first.d.do !== "cook" && !(first.d.do === "work" && MAKES.test(how0(first.d))) || VESSEL.test(id) || first.d.then && id in first.d.then || things[id] === "gone") continue;
    const next = mine.find((q) => q.b.s > first.b.s && !q.d.made); if (!next || rec.sentences.some((s) => s.n < first.b.s && saysThing(s.text, id))) continue; const at = rec.beats.find((b) => b.s === next.b.s - 1)!; const was = things[id], bare = (x: Rec["start"][string] | undefined) => (x?.of === id ? { pose: x.pose } : x);
    things[id] = "gone"; for (const c of cast) { const s = bare(rec.start[c]); if (s) rec.start[c] = s; } for (const b of rec.beats) if (b.s < next.b.s) for (const d of b.deeds) if (d.end) d.end = bare(d.end); if (baked) delete first.d.with; else delete first.d.to;
    at.deeds.push({ who: first.d.who, do: "other", made: true, word: text(at.s).trim().split(/\s+/).pop() ?? "", then: { [id]: next.d.with === id && cast.has(next.d.who) ? `in ${next.d.who} hand` : /^(?:in place|in \S+ hands?)$/.test(was) ? "on table" : was } });
  }
  return rec;
}
const how0 = (d: Deed) => (d.how ?? "").toLowerCase();
const animal = (rec: Rec, id: string): boolean => { const c = rec.cast.find((q) => q.id === id); return !!c && (!!c.living || [c.id, c.what ?? ""].some((x) => ANIMAL.test(x.replace(/-/g, " "))) || /\b(?:pup|puppy|kitten|cub|chick|lamb|bird|baby|infant)\b/.test(`${c.id} ${c.what}`)); };
