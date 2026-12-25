import type { After, Deed, Limb, Move, Path } from "./types";

/**
 * HOW A BODY DOES A DEED, in a few general parts: which limb, on what path, where, how hard, how often (Move), and what is true of
 * the thing afterwards (After). The record says them for a deed nobody foresaw; named verbs are presets of the same parts, and
 * without them they are guessed from our own short English (`how`). Reads English ids and `how`, never the script.
 */
export const LIMB = ["hand", "hands", "foot", "head", "mouth", "body"] as const;
export const PATH = ["press", "hold", "rub", "tap", "strike", "pull", "push", "tear", "join", "turn", "tilt", "scoop", "shake", "wave", "lift", "lower", "point", "strum", "blow"] as const;
/** a verb's word, in any of its forms, as a path. The first that stands in the text wins, so the narrow ones come before the broad ones */
const f = (l: string) => new RegExp(`\\b(?:${l})\\b`);
const WAY: [RegExp, Path][] = [
  [f("tear(?:s|ing)?|tore|rips?|ripp\\w+|shred\\w*|splits?|peel\\w*|unwrap\\w*|unfold\\w*|snaps? (?:it |the \\w+ )?in (?:two|half)|breaks? (?:it |the \\w+ )?(?:open|in two|in half|apart)"), "tear"],
  [f("claps?|clapp\\w+|joins?|joined|folds?|folded|folding|clasp\\w*|squeez\\w+ (?:her |his |their |both )?hands|palms together|press\\w* (?:her |his |their |both )?palms"), "join"],
  [f("strums?|strumm\\w+|plucks?|plucking"), "strum"],
  [f("blows?|blew|blowing|puffs?|whistl\\w*|spits?|kiss\\w*|sips?|bites?|licks?"), "blow"],
  [f("hits?|hitting|strikes?|striking|punch\\w*|slaps?|slapp\\w+|smack\\w*|kicks?|kicking|stomps?|stomp\\w+|stamps?|stamping|slams?|bangs?|banging|hammers?|hammering|chops?|chopping|pounds?|pounding|smash\\w*|whacks?|crack(?:s|ing)?|elbows?|beats?|beating|swats?|headbutts?|cuts?|cutting|slices?|slicing|stabs?"), "strike"],
  [f("taps?|tapp\\w+|knocks?|knocking|pats?|patting|drums?|drumming|pokes?|poking|types?|typing|counts?|counting|pecks?|dabs?|flicks?|snaps?|clicks?|sprinkl\\w*|tickl\\w*|nudges?|prods?|jabs?|nods?|nodding"), "tap"],
  [f("rubs?|rubb\\w+|wipes?|wiping|scrubs?|scrubb\\w+|wash\\w*|strokes?|stroking|polish\\w*|scratch\\w*|brush\\w*|comb(?:s|ing)?|sweeps?|sweeping|massag\\w*|smears?|smooth\\w*|paints?|painting|writes?|writing|draws?|drawing|scribbl\\w*|knead\\w*|grinds?|saws?|sawing|irons?|ironing|sands?|spreads?|erases?|dust(?:s|ing)?|sews?|sewing|stitch\\w*|traces?|caress\\w*|scrap\\w+|rakes?"), "rub"],
  [f("stirs?|stirring|turns?|turning|twists?|twisting|winds?|winding|cranks?|rolls?|rolling|spins?|spinning|unscrews?|screws?|wrings?|wringing|mix(?:es|ing)?|twirls?|rotat\\w*|whisks?|churn\\w*|ties?|tying|knots?|braids?|unlock\\w*|locks?"), "turn"],
  [f("pours?|pouring|tilts?|tilting|tips?|tipping|empt(?:y|ies|ying)|waters?|watering|spills?|leans?|bows?|bowing"), "tilt"],
  [f("scoops?|scooping|digs?|digging|shovels?|ladles?|spoons?|dips?|dipping|claws?|splash\\w*|bails?"), "scoop"],
  [f("shakes?|shaking|rattl\\w*|trembl\\w*|shivers?|shivering|jiggl\\w*|wobbl\\w*|sways?|swaying|shudder\\w*"), "shake"],
  [f("waves?|waving|fans?|fanning|swings?|swinging|flaps?|flapping|beckon\\w*|shoos?"), "wave"],
  [f("pushe?s?|pushing|shoves?|shoving|slides?|rams?"), "push"],
  [f("pulls?|pulling|tugs?|tugging|drags?|dragging|yanks?|draws? back|plucks? out|stretch\\w*"), "pull"],
  [f("lifts?|lifting|raises?|raising|holds? up|hoists?|toss\\w*|picks? up|shrugs?|throws? up"), "lift"],
  [f("lowers?|lowering|drops?|sinks?|crouch\\w*|squats?|puts? down|sets? down|lays?|ducks?|bends?|bending"), "lower"],
  [f("points?|pointing|gestur\\w*|reach\\w*|extends?|aims?"), "point"],
  [f("press\\w*|squeez\\w*|pinch\\w*|push\\w* in|crush\\w*|stuffs?|plugs?|crumpl\\w*|steps? on|sticks?"), "press"],
  [f("holds?|holding|covers?|covering|touch\\w*|grips?|grabs?|clutch\\w*|cups?|cupping|cradl\\w*|cross\\w*|puts?|places?|rests?|hugs?|keeps?|props?|plac\\w*|cov\\w*|tucks?|shields?|catch\\w*"), "hold"],
];
/** words for a limb; the place it goes to is read apart from it */
const BY: [RegExp, Limb][] = [[/^(?:hands|arms|fists|palms|fingers|elbows|both)$/, "hands"], [/^(?:hand|arm|fist|palm|finger|elbow|thumb|fingertips?|knuckles?)$/, "hand"], [/^(?:foot|feet|leg|legs|knee|knees|toe|toes|heel|heels)$/, "foot"], [/^(?:head|chin|forehead|face|eyes?|brow|nose)$/, "head"], [/^(?:mouth|lips?|tongue|teeth|cheeks?)$/, "mouth"], [/^(?:body|shoulders?|back|hips?|torso|whole|belly|waist)$/, "body"]];
/** where on a body: our words and what the stage has a point for (stage/steps.ts partPoint) */
export const PLACE: Record<string, string> = { head: "head", hair: "hair", forehead: "forehead", brow: "forehead", temple: "forehead", face: "face", eye: "eyes", eyes: "eyes", ear: "ear", ears: "ear", nose: "nose", cheek: "cheek", cheeks: "cheek", mouth: "mouth", lips: "mouth", lip: "mouth", teeth: "mouth", chin: "chin", beard: "chin", neck: "neck", throat: "neck", shoulder: "shoulder", shoulders: "shoulder", chest: "chest", heart: "chest", belly: "belly", stomach: "belly", tummy: "belly", waist: "belly", hip: "belly", back: "back", hand: "hand", hands: "front", palm: "front", palms: "front", wrist: "hand", arm: "elbow", elbow: "elbow", arms: "elbow", knee: "knee", knees: "knee", leg: "knee", legs: "knee", thigh: "knee", thighs: "knee", shin: "knee", foot: "foot", feet: "foot", toe: "foot", toes: "foot", ankle: "foot", calf: "knee", tongue: "mouth", nostril: "nose", nostrils: "nose", knuckles: "front" };
const DIR: Record<string, string> = { up: "up", upward: "up", upwards: "up", sky: "up", ceiling: "up", air: "up", down: "down", downward: "down", downwards: "down", ground: "down", floor: "down", earth: "down", ahead: "ahead", forward: "ahead", front: "ahead", together: "ahead", aside: "aside", side: "aside", sideways: "aside" };
const HARD = /\b(?:hard|strong(?:ly)?|firm(?:ly)?|violent(?:ly)?|forceful(?:ly)?|with all|angr\w+|fast|furious\w*)\b/, SOFT = /\b(?:soft(?:ly)?|gentl[ey]|light(?:ly)?|slow(?:ly)?|careful(?:ly)?|tender(?:ly)?)\b/;
const COUNT: Record<string, number> = { once: 1, twice: 2, thrice: 3, two: 2, three: 3, four: 4, five: 5, repeatedly: 5, again: 4 };
const times = (s: string): number | undefined => { const m = /\bx ?(\d+)\b|\b(\d+) times?\b/.exec(s), w = /\b(once|twice|thrice|repeatedly|again and again)\b|\b(two|three|four|five) times\b/.exec(s); const n = m ? +(m[1] ?? m[2]) : w ? COUNT[(w[1] ?? w[2]).split(" ")[0]] : undefined; return n ? Math.max(1, Math.min(8, n)) : undefined; };
const words = (s: string) => s.toLowerCase().replace(/'s\b/g, "").split(/[^a-z0-9-]+/).filter(Boolean);
const force = (s: string): Pick<Move, "force"> => (HARD.test(s) ? { force: "hard" } : SOFT.test(s) ? { force: "soft" } : {});
/** "own head", "omar knee", "letter", "up": the words of `l` that name a place, in our one spelling */
const atOf = (l: string[]): string | undefined => { const w = l.filter((x) => !/^(?:the|a|an|to|on|at|in|of|with|over|against|from|into|onto|and|it|x\d+|hard|soft|\d+|times?)$/.test(x)); if (!w.length) return undefined; if (/^(?:own|self|her|his|their)$/.test(w[0])) return PLACE[w[1]] ? `own ${PLACE[w[1]]}` : w[1] ? w[1] : undefined; const p = w.length > 1 ? PLACE[w[w.length - 1]] : undefined; return p ? `${w[0]} ${p}` : DIR[w[0]] ?? w[0]; };
/** the model's own words for it: "hand tap own head x3". null: not one of these */
export function moveOf(raw: unknown): Move | undefined {
  const s = typeof raw === "string" ? raw.toLowerCase().trim().slice(0, 80) : raw && typeof raw === "object" ? ["by", "path", "at", "force", "n"].map((k) => { const v = (raw as Record<string, unknown>)[k]; return v === undefined ? "" : k === "n" ? `x${v}` : String(v); }).join(" ").toLowerCase() : ""; if (!s) return undefined;
  const l = words(s), by = BY.find(([r]) => r.test(l[0] ?? ""))?.[1], rest = by ? l.slice(1) : l, k = rest.findIndex((w) => (PATH as readonly string[]).includes(w) || WAY.some(([r]) => r.test(w))); if (k < 0) return undefined;
  const w = rest[k], path = (PATH as readonly string[]).includes(w) ? (w as Path) : WAY.find(([r]) => r.test(w))![1], at = atOf(rest.slice(k + 1)), n = times(s); return { by: by ?? "hand", path, ...(at ? { at } : {}), ...force(s), ...(n ? { n } : {}) };
}
const DONE: [RegExp, After][] = [[/^(?:torn|ripped|shredded|split)/, "torn"], [/^(?:broken|smashed|cracked|shattered|crushed)/, "broken"], [/^(?:cut|sliced|chopped)/, "cut"], [/^(?:open|unlocked|unwrapped|unfolded|unrolled)/, "open"], [/^(?:closed|shut|locked)/, "closed"], [/^(?:empty|emptied|drained)/, "empty"], [/^(?:full|filled)/, "full"], [/^(?:wet|soaked|damp)/, "wet"], [/^(?:dirty|muddy|stained)/, "dirty"], [/^(?:clean|washed|shiny|polished|dry)/, "clean"], [/^(?:written|signed|drawn|painted)/, "written"], [/^(?:folded|crumpled|rolled)/, "folded"], [/^(?:lit|on|burning|glowing)$/, "lit"], [/^(?:out|off|unlit)$/, "out"]];
export const afterOf = (raw: unknown): After | undefined => { const w = typeof raw === "string" ? raw.toLowerCase().trim().replace(/^(?:is |now )/, "") : ""; return w ? DONE.find(([r]) => r.test(w))?.[1] : undefined; };
/** what a path makes of the thing it is done to, when the words say no more */
const MAKES: [RegExp, After][] = [[f("tears?|tearing|rips?|ripp\\w+|shred\\w*|breaks? (?:it |the \\w+ )?in (?:two|half)|snaps? (?:it |the \\w+ )?in (?:two|half)"), "torn"], [f("smash\\w*|cracks?|breaks?|crush\\w*|shatter\\w*"), "broken"], [f("cuts?|cutting|slices?|slicing|chops?|chopping|saws?"), "cut"], [f("open(?:s|ing)?|unwraps?|unfolds?|uncork\\w*|unlocks?|unscrews?|peels?"), "open"], [f("folds?|folding|crumpl\\w*|rolls? up"), "folded"], [f("wash\\w*|scrubs?|polish\\w*|wipes?|dusts?|cleans?"), "clean"], [f("empt(?:y|ies)|pours? out"), "empty"], [f("fills?|filling"), "full"], [f("writes?|writing|draws?|signs?|scribbl\\w*"), "written"], [f("lights|lighting|ignites?"), "lit"], [f("blows? out|snuffs?|puts? out|extinguish\\w*"), "out"], [f("dips?|soaks?|splash\\w*"), "wet"]];
export const makes = (how: string): After | undefined => MAKES.find(([r]) => r.test(how.toLowerCase()))?.[1];

/** the tool a craft is seen by, when nobody names one: nobody stirs or writes with a bare hand */
export const toolFor = (d: Pick<Deed, "do" | "to" | "with">): string | undefined => (d.do === "cook" && !d.with ? "ladle" : d.do === "cut" && !d.with && !/hair|grass|tree|rope|ribbon/.test(d.to ?? "") ? "knife" : d.do === "write" && !/pen|chalk|brush|marker|phone|laptop|computer/.test(d.with ?? "") ? (/board/.test(d.to ?? "") ? "chalk" : "pen") : undefined);
/** the parts of a deed only told in words; `people` and `things` are ids. null: no word in it says a movement */
export function guess(how: string, people: readonly string[], things: readonly string[]): Move | null {
  const s = ` ${how.toLowerCase().replace(/[,.;]/g, " ")} `, hit = WAY.map(([r, p]) => ({ p, m: r.exec(s) })).filter((x) => x.m).sort((a, b) => a.m!.index - b.m!.index || b.m![0].length - a.m![0].length)[0]; if (!hit) return null;
  const l = words(s), v = words(s.slice(0, hit.m!.index)).length, before = l.slice(0, v), after = l.slice(v + 1), limb = (q: string[]) => q.map((w) => BY.find(([r]) => r.test(w))?.[1]).find(Boolean);
  const own = (w: string) => /^(?:own|her|his|their|both|the|its)$/.test(w), named = (id: string) => { const i = s.indexOf(` ${id.replace(/-/g, " ")} `), j = s.indexOf(` ${id} `), k = s.indexOf(` ${id}'s `), z = Math.max(i, j, k); return z >= 0 ? z : id.split("-").filter((w) => w.length > 3).map((w) => s.indexOf(` ${w} `)).find((q) => q >= 0) ?? -1; };
  const first = (ids: readonly string[]) => ids.map((id) => ({ id, z: named(id) })).filter((x) => x.z >= 0).sort((a, b) => a.z - b.z).map((x) => x.id), who = first(people)[0], thing = first(things).find((x) => !(x in PLACE)), verb = hit.m![0].trim();
  // "with the foot", "using both hands", "foot kicks": the limb; what stands behind the verb is the place
  const tool = /\b(?:with|using) (?:(?:her|his|their|the|one|a|own|both|open|bare) )*(\w+)/.exec(s)?.[1], byVerb: Limb | undefined = /^(?:kick|stomp|stamp|step)/.test(verb) ? "foot" : /^(?:nod|headbutt)/.test(verb) ? "head" : hit.p === "blow" ? "mouth" : /^(?:bow|crouch|squat|shiver|trembl|shudder|sway|duck|bend|lean)/.test(verb) ? "body" : /^(?:clap|knead|wring|wash|squeez|tear|rip|fold|unfold|lift|hoist|shovel|dig|unwrap)/.test(verb) || hit.p === "tear" ? "hands" : undefined;
  const place = after.map((w, i) => ({ w, i })).filter(({ w }) => w in PLACE && w !== tool), ownLimb = place.find(({ w }) => BY.some(([r]) => r.test(w))), moves = limb(before) ?? (tool ? limb([tool]) : undefined);
  // "shakes her head", "stamps his foot", "waves both arms": what stands behind the verb is what moves
  const itself = !moves && ownLimb && !who && !thing && /^(?:shake|wave|tap|turn|lift|lower|tilt|strike|join|point|press)$/.test(hit.p) && !/\b(?:on|to|at|against|over)\b/.test(s.slice(hit.m!.index)) && (BY.find(([r]) => r.test(ownLimb.w))?.[1]), by = (moves ?? (itself || undefined) ?? byVerb ?? "hand") as Limb;
  const dir = after.map((w) => DIR[w]).find(Boolean), target = itself ? undefined : place.filter(({ i }) => !(own(after[i - 1] ?? "") && after[i - 1] === "both"))[0], at = target ? `${who ?? "own"} ${PLACE[target.w]}` : who ? `${who} ${by === "foot" ? "knee" : "shoulder"}` : thing ?? dir;
  if (!moves && !target && !who && !thing && ownLimb) return { by: /s$/.test(ownLimb.w) ? "hands" : by, path: hit.p, ...(dir ? { at: dir } : {}), ...force(s), ...(times(s) ? { n: times(s)! } : {}) };
  if (!who && !thing && /\b(?:hands|palms|arms|fists)\b/.test(s) && (/\btogether\b/.test(s) || /^cross/.test(verb))) return { by: "hands", path: hit.p, at: /^cross/.test(verb) ? "own chest" : "own front", ...force(s) };
  const n = times(s) ?? (/\b(?:again|keeps?|repeatedly|over and over)\b/.test(s) ? 5 : undefined); return { by, path: hit.p, ...(at ? { at } : {}), ...force(s), ...(n ? { n } : {}) };
}
