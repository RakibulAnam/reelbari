import type { Mood } from "../../remotion/stage/rig";
import type { StepKind, StepPart } from "../../remotion/stage/types";
import type { DeedPart, Do } from "./types";
/** A free description of a deed ("arm holds painting out toward marco") as what the stage can do. It reads our own short English of `how`, never the script. goalOf: a deed the compiler has a row for. bodyGoal: what hands, look and face do when there is none. null: neither is sure, and the body only turns to its target: a wrong gesture is worse than none. */
const VERB: [RegExp, Do][] = [
  [/\b(?:hands?|gives?|giving|passe?s?) (?:over|it|the|her|his|to)\b|\bhands \w+ to\b|\bgives?\b|\bpresents?\b/, "give"], [/\b(?:grabs?|takes?|picks?|snatch\w*|scoops?)\b/, "take"], [/\b(?:puts?|places?|tucks?|lays?|sets?|shoves?|hides?|slides?)\b/, "put"], [/\b(?:holds?|held|holding|shows?|offers?|raises?|lifts?|extends?|brings?|points? (?:the |a )?(?:phone|camera)|swings? .*\bout)\b/, "hold"], [/\b(?:drops?|lets? (?:it |the \w+ )?go)\b/, "drop"],
  [/\bpushe?s?\b/, "push"], [/\b(?:pulls?|drags?|tugs?)\b/, "pull"], [/\b(?:touche?s?|pats?|strokes?|taps?|scratch\w*|grips?|presse?s?)\b/, "touch"], [/\b(?:reache?s?|stretche?s?)\b/, "reach"], [/\b(?:points?|gestures?)\b/, "point"], [/\bwaves?\b/, "wave"], [/\bnods?\b/, "nod"], [/\b(?:cuts?|slices?)\b/, "cut"], [/\bblows?\b/, "blow"],
  [/\b(?:crouche?s?|squats?)\b/, "bend"], [/\b(?:bounces|dribbles?)\b/, "dribble"], [/\b(?:laughs?|giggles?)\b/, "laugh"], [/\b(?:cries|weeps?|sobs?)\b/, "cry"], [/\b(?:looks?|stares?|gazes?|peers?|glances?|watche?s?)\b/, "look"], [/\b(?:hugs?|embraces?)\b/, "hug"], [/\b(?:jumps?|leaps?|hops?)\b/, "jump"], [/\bwipes?\b/, "wipe"],
];
/** these are done to something: without it nobody knows with what the hand should go where */
const NEEDS = /^(?:give|take|put|hold|push|pull|cut|touch|reach)$/;
const PART: [RegExp, DeedPart][] = [[/\bheads?\b|\bhair\b/, "head"], [/\b(?:both hands|hands|arms)\b/, "hands"], [/\b(?:hand|arm|fingers?|palm)\b/, "hand"], [/\b(?:foot|feet|legs?|toes?)\b/, "foot"], [/\bback\b/, "back"], [/\b(?:mouth|lips)\b/, "mouth"]];
export type BodyGoal = { /** a pose of the rig */ act?: string; hand?: { do: StepKind; target: string; part?: StepPart; amount?: number }; mood?: Mood; /** the head goes from side to side */ no?: true; /** it is a state, and there already */ rest?: true };
const self = (at: string, two = false, act: StepKind = "hold", mood?: Mood): BodyGoal => ({ hand: { do: act, target: `self.${at}`, part: two ? "graspers" : "grasper", ...(act === "hold" ? { amount: 0 } : {}) }, ...(mood ? { mood } : {}) });
const BODY: [RegExp, BodyGoal][] = [
  [/\byawn\w*\b/, { act: "yawn" as never, mood: "sleepy" }],
  [/\b(?:digs?|digging|dug|claws?|scrapes?|shovels?|burrow\w*)\b/, { act: "leanIn", hand: { do: "wipe", part: "graspers", target: "down", amount: 0.6 } }],
  // things and water do what they do elsewhere (world.ts, contest.ts)
  [/\b(?:rim|hoop|net|flood\w*|water (?:breaks|bursts|rushes|spills|pours|climbs)|banks?|dam|trunk|stem|flame goes|snaps?|hinges|tail|grows?)\b/, { rest: true }],
  [/\b(?:tap|taps|tapping)\b.*\bhead\b/, self("head", false, "press")], [/\bcup(?:s|ped)? (?:both )?hands\b/, self("mouth", true)], [/\bhands? .*\b(?:to|over|on|cover\w*) (?:her |his |their )?(?:own )?mouths?\b/, self("mouth", true, "hold", "shock")], [/\bcovers? (?:her |his |their |own )*mouth\b/, self("mouth", true, "hold", "shock")], [/\bscratch\w* (?:her |his |their |own )*(?:head|hair)\b/, self("head", false, "press")], [/\bcovers? (?:her |his |their |both )?eyes\b/, self("eyes", true, "hold", "nervous")],
  [/\b(?:hand|hands) .*\bforehead\b/, self("forehead", false, "hold", "sad")], [/\bsearch\w* .*\b(?:face|air)\b/, self("face", true, "wipe", "nervous")], [/\bchin on (?:her |his |their )?hand\b/, { act: "think" }],
  [/\b(?:rubs?|rubbing)\b.*\b(?:knees?|legs?|thigh)\b/, self("knee", true, "wipe", "sad")], [/\b(?:clutch\w*|grabs?|grips?|holds?)\b.*\b(?:knees?|legs?|thigh)\b/, self("knee", true, "hold", "sad")], [/\b(?:own|her|his) (?:chest|heart)\b/, self("chest")],
  [/\b(?:shakes?|shaking)\b.*\bhead\b|\bhead\b.*\b(?:shakes?|shaking)\b/, { no: true }], [/\bshrugs?\b|\bshoulders raised\b|\bpalms up\b|\bopen hands\b/, { act: "shrug" }], [/\b(?:warning|stop) gesture\b|\bpalms? (?:open|out)\b|\bopen hand toward\b/, { act: "stop" }], [/\bplead\w*|\bhands folded\b|\bbegs?\b/, { act: "beg", mood: "sad" }],
  [/\b(?:one|two|a|three) fingers?\b(?!.*\b(?:between|eyes)\b)/, { act: "fingerUp" }], [/\b(?:arms?|hands) (?:\w+ )?(?:up|raised|over heads?|in the air|shoot up)\b|\braises? (?:both )?(?:arms|hands)\b|\bcheer\w*|\bfists\b/, { act: "cheer", mood: "happy" }], [/\b(?:arms?|hands) (?:\w+ )?wide\b/, { act: "shrug" }], [/\btoast\b/, { act: "holdUp", mood: "happy" }],
  [/\bfolds?\b.*\b(?:paper|sheet|plane|letter|cloth)\b/, self("front", true, "press")], [/\bshoulders shake\b/, { act: "cry", mood: "sad" }], [/\bshakes? all over\b|\btrembl\w*|\bshiver\w*/, { act: "frozen", mood: "nervous" }], [/\bwinces?\b/, { mood: "sad" }],
  [/\bbreath\w* out\b|\bbreath\w*.*\brelie|\brelie\w*.*\bbreath|\bsighs?\b/, { act: "relieved" as never }], [/\bbreath\w*\b/, { act: "frozen", mood: "nervous" }], [/\beye(?:s|lids)\b.*\b(?:shut|close[sd]?|closing)\b|\bclose[sd]? (?:both |her |his |their |own )*eyes\b/, { mood: "sleepy" }], [/\b(?:smiles?|grins?)\b/, { mood: "happy" }], [/\bmouth opens\b.*\bno\b/, { act: "startled", mood: "shock" }],
  [/\b(?:stays?|still|stuck|sink|sunk|stands?|sits|lies|waits?|floats?|drifts?|hovers?|hangs?|unmoved|does not|leave the|lands?|touch down|feet|hooves|legs)\b|\bspeaks?\b|\bmouth (?:says|asks|answers)\b/, { rest: true }],
];
/** hands at something that stands or lies there, by what is done to it */
const WORK: [RegExp, NonNullable<BodyGoal["hand"]>][] = [[/\b(?:pours?|tips?|tilts?|waters?)\b/, { do: "hold", target: "" }], [/\bswitch\b|\bpresse?s?\b/, { do: "press", target: "", amount: 1 }], [/\b(?:lights?|relights?|strikes?|flicks?)\b.*\b(?:lamp|lantern|wick|candle|stove|match)\b/, { do: "reach", target: "" }]];
/** what the body does by itself; `at`: the things and pieces of the story it may be done to */
export function bodyGoal(how: string, at: readonly string[] = []): BodyGoal | null {
  const s = ` ${how.toLowerCase()} `, work = WORK.find(([r]) => r.test(s)), on = work && named(s, at).pop(); if (work && on) return { hand: { ...work[1], target: on } }; if (work && /\b(?:pours?|tips?|tilts?)\b/.test(s)) return null;
  return BODY.find(([r]) => r.test(s))?.[1] ?? null;
}
/** the things of `l` that are named, in their order: what a deed is done with comes before where it goes */
const spot = (s: string, id: string) => Math.max(s.lastIndexOf(` ${id} `), s.lastIndexOf(` ${id.replace(/-/g, " ")} `), s.lastIndexOf(` ${id}'s `), ...id.split("-").filter((w) => w.length > 3).map((w) => s.lastIndexOf(` ${w} `)));
const named = (s0: string, l: readonly string[]) => { const s = s0.replace(/[,.;]/g, " "); return l.map((id) => ({ id, at: spot(s, id) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at).map((x) => x.id); };
export function goalOf(how: string, people: readonly string[], things: readonly string[]): { do: Do; with?: string; to?: string; part?: DeedPart } | null {
  const s = ` ${how.toLowerCase()} `, [thing, other] = named(s, things), who = named(s, people).pop(), verb = VERB.map(([r, d]) => ({ d, at: s.search(r) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at)[0], b = bodyGoal(how, things);
  if (!verb || NEEDS.test(verb.d) && !thing && !who || b && (!thing || b.hand?.target === thing) && !(who && verb.d === "give")) return null; const part = PART.find(([r]) => r.test(s))?.[1];
  const at = /^(?:cut|blow|push|pull|touch|wipe|reach)$/.test(verb.d); // (these are done to the thing, not with it)
  return { do: verb.d === "give" && (!thing || !who) ? "hold" : verb.d, ...(thing && !at ? { with: thing } : {}), ...(who ?? (at ? thing : other) ? { to: who ?? (at ? thing : other) } : {}), ...(part ? { part } : {}) };
}
