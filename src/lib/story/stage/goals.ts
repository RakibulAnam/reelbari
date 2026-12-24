import type { DeedPart, Do } from "../types";
/**
 * A free description of a deed ("arm holds painting out toward marco") as a deed the compiler knows. It reads our own short English of
 * `how`, never the script. What it cannot read stays a free deed: the body turns to its target and one hand reaches it.
 */
const VERB: [RegExp, Do][] = [
  [/\b(?:hands?|gives?|giving|passe?s?) (?:over|it|the|her|his|to)\b|\bgives?\b|\bpresents?\b/, "give"], [/\b(?:holds?|held|holding|shows?|offers?|raises?|lifts?|extends?|presents?)\b/, "hold"], [/\b(?:grabs?|takes?|picks?|snatch\w*|grips?)\b/, "take"], [/\b(?:puts?|places?|tucks?|lays?|sets?|shoves?|hides?|slides?)\b/, "put"],
  [/\b(?:pushe?s?|presse?s?)\b/, "push"], [/\b(?:pulls?|drags?|tugs?)\b/, "pull"], [/\b(?:touche?s?|pats?|strokes?|taps?|rubs?|scratch\w*|covers?|clutch\w*)\b/, "touch"], [/\b(?:reache?s?|stretche?s?)\b/, "reach"], [/\b(?:points?|gestures?)\b/, "point"], [/\bwaves?\b/, "wave"], [/\bnods?\b/, "nod"],
  [/\b(?:lands?|crouche?s?|squats?)\b/, "bend"], [/\bbounces?\b/, "dribble"], [/\b(?:laughs?|giggles?|smiles?|grins?)\b/, "laugh"], [/\b(?:cries|weeps?|sobs?)\b/, "cry"], [/\b(?:looks?|stares?|gazes?|peers?|glances?|watche?s?)\b/, "look"], [/\b(?:hugs?|embraces?)\b/, "hug"], [/\b(?:jumps?|leaps?|hops?)\b/, "jump"], [/\bwipes?\b/, "wipe"],
];
const PART: [RegExp, DeedPart][] = [[/\bheads?\b|\bhair\b/, "head"], [/\b(?:both hands|hands|arms)\b/, "hands"], [/\bhand|arm|finger|palm\b/, "hand"], [/\bfoot|feet|leg|toe\b/, "foot"], [/\bback\b/, "back"], [/\bmouth|lips\b/, "mouth"]];
export function goalOf(how: string, people: readonly string[], things: readonly string[]): { do: Do; with?: string; to?: string; part?: DeedPart } | null {
  const s = ` ${how.toLowerCase()} `, verb = VERB.map(([r, d]) => ({ d, at: s.search(r) })).filter((x) => x.at >= 0)[0]; if (!verb) return null;
  const find = (l: readonly string[]) => l.find((id) => s.includes(` ${id} `) || s.includes(` ${id.replace(/-/g, " ")} `) || s.includes(` ${id}'s `) || id.split("-").some((w) => w.length > 3 && s.includes(` ${w} `))), thing = find(things), who = find(people), part = PART.find(([r]) => r.test(s))?.[1];
  return { do: verb.d === "give" && (!thing || !who) ? "hold" : verb.d, ...(thing ? { with: thing } : {}), ...(who ? { to: who } : {}), ...(part ? { part } : {}) };
}
