import type { Character, Thing } from "../schema";
import type { WearKey } from "./types";

/**
 * Things people wear that a story takes off, puts on or passes to somebody else: a wig, a helmet, glasses, a ring, a
 * hat, a bag, a medal, a scarf. While it is worn the way the character was designed it is part of the drawing of that
 * character; from the first moment the story touches it, the character is drawn without it and the thing itself is
 * drawn at the joint it sits on, in a hand, or on the floor: one drawing, in the open thing grammar, for every style.
 */
export const WORN = ["wig", "helmet", "glasses", "hat", "ring", "bag", "medal", "scarf", "stain", "stick", "mask", "tank", "harness", /** laid round the shoulders: it is part of the drawn body (figure/where.ts) */ "coat", /** these too are garments of the drawn body */ "crown", "necklace", "tie", "gloves", "shoes", /** cloth before mouth and nose */ "facemask", /** cream, flour, mud about the mouth */ "smear", /** hair that was cut in the story: `thing` is its new style (recipe/schema.ts) */ "haircut", /** what a player wears while the game is on (sports/dress.ts): clothes too */ "kit"] as const;
export type WornKind = (typeof WORN)[number];
export type WornSlot = "hair" | "eyes" | "head" | "hand" | "shoulder" | "neck" | "chest" | /** pushed up onto the hair: glasses, goggles */ "crown";
const WORDS: [WornKind, RegExp][] = [
  ["mask", /\b(?:div(?:ing|er'?s)|scuba|snorkel\w*|swim\w*) (?:mask|goggles)|\bsnorkels?\b|ডুবুরির মুখোশ/i], ["tank", /\b(?:air|oxygen|scuba|diving) (?:tank|cylinder)s?\b|অক্সিজেন সিলিন্ডার/i], ["harness", /\b(?:climbing |safety )?harness\b/i],
  ["facemask", /\bmasks?\b|মাস্ক|মুখোশ/i], ["crown", /\b(?:crown|tiara)s?\b|মুকুট/i], ["gloves", /\b(?:gloves?|mittens?)\b|দস্তানা/i], ["shoes", /\b(?:shoes?|sandals?|slippers?|sneakers?|boots?|flip-?flops?)\b|জুতা|জুতো|স্যান্ডেল/i], ["necklace", /\b(?:necklaces?|garlands?|pendant|beads)\b|\bmala\b|মালা/i], ["tie", /\b(?:neck|bow ?)?tie\b/i],
  ["wig", /\bwigs?\b|toupee|hairpiece|পরচুলা/i], ["helmet", /helmet|হেলমেট/i], ["glasses", /glasses|spectacles|চশমা/i],
  ["medal", /medal|মেডেল|পদক|ribbon like a medal/i], ["ring", /(?<!\b(?:swim|swimming|rubber|life|boxing|key|onion|smoke|circus|teething) )\brings?\b(?! light)|আংটি/i], ["hat", /\b(?:hat|cap|topi)\b|টুপি/i],
  ["scarf", /scarf|gamcha|gamchha|orna|গামছা|ওড়না|মাফলার/i], ["bag", /\b(?:bag|backpack|satchel)\b|ব্যাগ|ঝোলা/i],
];
/** the worn thing some words name, or null ("a new sky blue scooter helmet" -> helmet) */
export const wornKindOf = (words: string): WornKind | null => WORDS.find(([, re]) => re.test(words))?.[0] ?? null;
export const isWorn = (k: unknown): k is WornKind => (WORN as readonly unknown[]).includes(k);
export const SLOT: Record<WornKind, WornSlot> = { wig: "hair", helmet: "hair", glasses: "eyes", hat: "head", ring: "hand", bag: "shoulder", medal: "neck", scarf: "neck", stain: "chest", stick: "hand", mask: "eyes", tank: "shoulder", harness: "chest", coat: "chest", crown: "hair", necklace: "neck", tie: "neck", gloves: "hand", shoes: "chest", facemask: "head", smear: "head", haircut: "hair", kit: "chest" };
/** what the drawn body puts on itself, as a garment of its recipe (figure/where.ts), and in which colour when no word gives one */
export const GARMENT: Partial<Record<WornKind, { what: string; slot: string; shape: string; color: string; length: number }>> = { haircut: { what: "", slot: "", shape: "", color: "", length: 0 }, coat: { what: "brown coat", slot: "outer", shape: "loose", color: "#8a5a34", length: 0.6 }, crown: { what: "gold crown", slot: "head", shape: "band", color: "#f0b52c", length: 0 }, necklace: { what: "necklace of beads", slot: "neck", shape: "band", color: "#e8b830", length: 0 }, tie: { what: "tie", slot: "neck", shape: "fitted", color: "#a83232", length: 0 }, gloves: { what: "gloves", slot: "hands", shape: "fitted", color: "#c8382c", length: 0 }, shoes: { what: "shoes", slot: "feet", shape: "fitted", color: "#c8382c", length: 0 }, /** (several garments at once: figure/where.ts asks sports/dress.ts for them) */ kit: { what: "kit", slot: "top", shape: "fitted", color: "#c8382c", length: 0 } };

type Fig = { hair?: string; head?: string; acc?: string[]; drape?: string } & Record<string, unknown>;
const without = <T,>(l: T[] | undefined, re: RegExp): T[] | undefined => (l ? l.filter((x) => !re.test(String((x as { kind?: unknown })?.kind ?? x))) : l);
const seen = new WeakMap<object, Map<string, Character>>();
/** The character as they look with these things taken out of their own drawing (cached: a frame never rebuilds one). */
export function charWithout(c: Character, kinds: readonly string[]): Character {
  if (!kinds.length) return c;
  let m = seen.get(c); if (!m) seen.set(c, (m = new Map()));
  const key = [...new Set(kinds)].sort().join("|"), hit = m.get(key);
  if (hit) return hit;
  let out = { ...c } as Character;
  const f0 = (c as { figure?: Fig }).figure, fig: Fig | undefined = f0 ? { ...f0 } : undefined;
  const face = (re: RegExp) => { if (out.look2) out = { ...out, look2: { ...out.look2, face: (out.look2 as { face?: unknown[] }).face?.filter((x) => !re.test(JSON.stringify(x))) } as Character["look2"] }; };
  for (const k of kinds) {
    if (k === "wig" || k === "helmet") {
      // a wig's owner is bald under it; a helmet only covers the hair, so nothing of the drawing goes
      if (k === "wig") { out = { ...out, hair: "bald" as Character["hair"], ...(out.look2 ? { look2: { ...out.look2, hair: [] } as Character["look2"] } : {}) }; if (fig) { fig.hair = "bald"; fig.head = "none"; } }
    } else if (k === "glasses") { out = { ...out, extras: without(out.extras, /glasses/) ?? [] }; if (fig) fig.acc = without(fig.acc, /glasses/); face(/glasses/); }
    else if (k === "hat") { if ((out.hair as string) === "cap") out = { ...out, hair: "short" as Character["hair"] }; out = { ...out, extras: without(out.extras, /cap|hat|topi/) ?? [] }; if (fig && /topi|cap|beret|gamchha/.test(fig.head ?? "")) fig.head = "none"; }
    else if (k === "bag") { out = { ...out, extras: without(out.extras, /bag/) ?? [] }; if (fig) fig.acc = without(fig.acc, /bag/); }
    else if (k === "scarf") { out = { ...out, extras: without(out.extras, /scarf/) ?? [] }; if (fig && fig.drape !== "anchal") fig.drape = "none"; }
  }
  if (fig) (out as { figure?: Fig }).figure = fig;
  m.set(key, out);
  return out;
}

/** what sits before the eyes can be pushed up onto the hair (`slot: "crown"` on the key); everything else has the one place */
const slotOf = (k: WearKey): WornSlot => ((k as { slot?: unknown }).slot === "crown" && SLOT[k.kind as WornKind] === "eyes" ? "crown" : SLOT[k.kind as WornKind]);
export type WornNow = { kind: WornKind; slot: WornSlot; thing?: string };
/** What somebody wears that is drawn on its own by now, and what has left their own drawing, from every wear key so far. */
export function wornAt(who: string, keys: readonly (WearKey & { f: number })[], g: number): { off: string[]; on: WornNow[] } {
  const off = new Set<string>(), on = new Map<string, WornNow>();
  for (const k of keys) {
    if (k.f > g) break;
    if (k.who !== who || !isWorn(k.kind)) continue;
    off.add(k.kind);
    if (k.on) on.set(k.kind, { kind: k.kind, slot: slotOf(k), ...(k.thing ? { thing: k.thing } : {}) }); else on.delete(k.kind);
  }
  return { off: [...off], on: [...on.values()] };
}

// ───────────── drawings, in the thing grammar (a 100 x 100 canvas) ─────────────
type Part = Record<string, unknown>;
const P = (shape: string, x: number, y: number, w: number, h: number, color: string, more: Part = {}): Part => ({ shape, role: "detail", x, y, w, h, color, ...more });
const tone = (hex: string, k: number) => { const n = parseInt(hex.slice(1), 16), f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, "0")).join("")}`; };
const COLOURS: [RegExp, string][] = [[/\bred\b|লাল/i, "#c8382c"], [/sky ?blue|আকাশি/i, "#5db6e8"], [/\bblue\b|নীল/i, "#2f62b0"], [/black|কালো/i, "#23222b"], [/yellow|হলুদ/i, "#eebb2e"], [/gold|সোনা/i, "#e0ab2c"], [/silver|steel|রুপা/i, "#b9c1ca"], [/green|সবুজ/i, "#3f8f55"], [/white|সাদা/i, "#f1ede2"], [/brown|বাদামি/i, "#7c5233"], [/pink|গোলাপি/i, "#e58aa6"]];
export const colourIn = (words: string, d: string) => /* the colour named first is the thing's own (a black wig with a blue clip is black) */ COLOURS.map(([re, c]) => ({ at: words.search(re), c })).filter((q) => q.at >= 0).sort((a, b) => a.at - b.at)[0]?.c ?? d;
/** words of a helmet made for no air */
export const SPACE = /\bspace|astronaut|cosmonaut|glass (?:bubble|dome)|মহাকাশ|নভো/i;
/** The parts of a worn thing, coloured by its words. `h` is its canvas against a person's height, `k` its canvas in head radii when worn. */
export function wornParts(kind: WornKind, what: string): { parts: Part[]; height: number } {
  const c = colourIn(what, kind === "wig" ? "#2b1d18" : kind === "helmet" ? "#c8382c" : kind === "ring" || kind === "medal" ? "#e0ab2c" : kind === "bag" ? "#8a5a34" : "#3b3f52"), d = tone(c, -0.3), l = tone(c, 0.35);
  if (kind === "wig") {
    const wavy = /wav|curl|long|ঢেউ|কোঁকড়া/i.test(what);
return { height: 0.26, parts: [P("blob", 15, 70, wavy ? 32 : 24, wavy ? 58 : 40, c), P("dome", 50, 41, 90, 38, c, { role: "body" }), P("blob", 90, 60, wavy ? 14 : 9, wavy ? 34 : 18, c), P("arc", 38, 38, 40, 18, l, { thick: 4 }), P("arc", 64, 42, 36, 18, d, { thick: 3 }), ...(wavy ? [P("arc", 13, 74, 16, 26, l, { thick: 3, rot: -70 })] : [])] };
  }
  // a space helmet is glass before the face: a pale shell behind, a ring at the neck and a thin rim; the face is always seen
  if (kind === "helmet" && SPACE.test(what)) return { height: 0.3, parts: [P("ellipse", 50, 48, 94, 90, "#cfe8f4", { role: "body", opacity: 0.22 }), P("ring", 50, 48, 94, 90, "#eef1f4", { thick: 5 }), P("round", 5, 50, 9, 26, "#d5dae0", { round: 0.6 }), P("arc", 66, 24, 28, 14, "#ffffff", { thick: 4, rot: 28 }), P("round", 50, 92, 76, 12, "#d5dae0", { round: 0.8 }), P("round", 50, 92, 76, 3, "#e8703a", { round: 1 })] };
  // (the pane is only a breath of blue: the eyes under it do the acting)
  if (kind === "mask") { const q = colourIn(what, "#2f6fb8"); return { height: 0.16, parts: [P("round", 14, 46, 26, 9, "#2a2a34", { round: 1 }), P("ellipse", 60, 50, 74, 54, "#d3edf6", { opacity: 0.16 }), P("ring", 60, 50, 78, 58, q, { role: "body", thick: 8 }), P("line", 17, 34, 6, 60, "#f0a030", { thick: 6 })] }; }
  if (kind === "facemask") { const q = colourIn(what, "#cfe4ea"); return { height: 0.12, parts: [P("round", 50, 50, 78, 62, q, { role: "body", round: 0.5 }), P("line", 50, 38, 62, 3, tone(q, -0.18), { thick: 3 }), P("line", 50, 52, 62, 3, tone(q, -0.18), { thick: 3 }), P("line", 50, 66, 62, 3, tone(q, -0.18), { thick: 3 }), P("line", 4, 36, 26, 3, tone(q, -0.25), { thick: 4, rot: 14 })] }; }
  if (kind === "smear") { const q = /#\w{6}/.exec(what)?.[0] ?? "#fffaf0"; return { height: 0.12, parts: [P("blob", 26, 40, 30, 34, q, { role: "body" }), P("blob", 77, 44, 28, 30, q), P("blob", 50, 76, 40, 24, q), P("blob", 58, 14, 18, 14, q)] }; }
  if (kind === "tank") return { height: 0.34, parts: [P("round", 50, 56, 40, 80, colourIn(what, "#f0bd38"), { role: "body", round: 1 }), P("round", 50, 40, 42, 6, "#5f6875", { round: 0.4 }), P("round", 50, 72, 42, 6, "#5f6875", { round: 0.4 }), P("round", 50, 12, 14, 12, "#5f6875", { round: 0.4 })] };
  if (kind === "harness") { const q = colourIn(what, "#e8703a"); return { height: 0.36, parts: [P("line", 30, 32, 56, 8, q, { thick: 8, rot: 76 }), P("line", 70, 32, 56, 8, q, { thick: 8, rot: -76 }), P("round", 50, 34, 44, 8, q, { round: 0.5 }), P("round", 50, 64, 74, 11, tone(q, -0.2), { role: "body", round: 0.5 }), P("line", 30, 84, 34, 8, q, { thick: 7, rot: 104 }), P("line", 70, 84, 34, 8, q, { thick: 7, rot: 76 }), P("ring", 50, 52, 13, 15, "#d5dae0", { thick: 4 })] }; }
  if (kind === "helmet") {
    const crack = /crack|ফাটল|broken/i.test(what);
return { height: 0.27, parts: [P("round", 17, 72, 32, 54, c, { round: 0.6 }), P("dome", 50, 39, 96, 40, c, { role: "body" }), P("round", 50, 58, 96, 7, d, { round: 1 }), P("arc", 36, 34, 34, 16, l, { thick: 5, rot: -16 }), P("round", 82, 52, 32, 13, "#33485e", { round: 0.6, rot: -8 }), P("round", 84, 50, 20, 4, "#9fc4de", { round: 1, rot: -8 }), P("line", 33, 80, 5, 34, d, { thick: 4, rot: 8 }), ...(crack ? [P("line", 24, 44, 24, 3, "#f3efe4", { thick: 3, rot: 58 }), P("line", 14, 62, 20, 3, "#f3efe4", { thick: 3, rot: 110 }), P("line", 22, 74, 14, 3, "#f3efe4", { thick: 2.6, rot: 48 })] : [])] };
  }
  if (kind === "glasses") return { height: 0.13, parts: [P("ring", 28, 52, 38, 38, "#23222b", { thick: 6 }), P("ring", 73, 52, 38, 38, "#23222b", { thick: 6 }), P("ellipse", 28, 52, 30, 30, "#d7ecf5", { opacity: 0.55 }), P("ellipse", 73, 52, 30, 30, "#d7ecf5", { opacity: 0.55 }), P("line", 50, 47, 10, 4, "#23222b", { thick: 5 })] };
  if (kind === "ring") return { height: 0.1, parts: [P("ring", 50, 64, 56, 56, /silver|রুপা/i.test(what) ? "#b9c1ca" : "#e0ab2c", { thick: 11 }), P("poly", 50, 26, 34, 32, /red|লাল/i.test(what) ? "#c8202c" : "#f4fbff", { sides: 6 }), P("poly", 46, 22, 10, 9, "#ffffff", { sides: 4, opacity: 0.8 })] };
  if (kind === "hat") return { height: 0.2, parts: [P("dome", 48, 50, 74, 60, c, { role: "body" }), P("round", 66, 80, 66, 10, d, { round: 1 }), P("line", 48, 74, 72, 4, l, { thick: 5 })] };
  if (kind === "medal") return { height: 0.22, parts: [P("line", 36, 26, 54, 5, "#c8382c", { thick: 8, rot: 64 }), P("line", 64, 26, 54, 5, "#c8382c", { thick: 8, rot: -64 }), P("ellipse", 50, 74, 40, 40, c, { role: "body" }), P("ellipse", 50, 74, 26, 26, l), P("star", 50, 74, 20, 20, d)] };
  // tea on a shirt: a big blot, two drops and a run (it is only ever put ON; a stick is only ever left behind)
  if (kind === "stain") return { height: 0.2, parts: [P("blob", 48, 44, 74, 58, "#a8703f", { role: "body" }), P("blob", 50, 42, 46, 34, "#8a5a34"), P("ellipse", 86, 74, 13, 15, "#a8703f"), P("ellipse", 16, 78, 9, 11, "#a8703f"), P("round", 58, 78, 9, 34, "#a8703f", { round: 1 })] };
  if (kind === "bag") return { height: 0.32, parts: [P("arc", 50, 22, 40, 34, d, { thick: 6 }), P("round", 50, 62, 80, 66, c, { role: "body", round: 0.25 }), P("round", 50, 44, 82, 28, d, { round: 0.4 }), P("round", 50, 72, 44, 28, l, { round: 0.25 }), P("rect", 50, 58, 10, 8, "#e0ab2c")] };
  return { height: 0.3, parts: [P("round", 50, 40, 70, 22, c, { round: 0.9 }), P("round", 64, 68, 20, 56, c, { round: 0.3, rot: -8 }), P("rect", 66, 90, 20, 5, l, { rot: -8 }), P("rect", 62, 78, 20, 4, l, { rot: -8 })] };
}
/** Where a worn thing sits, in the rig's units: which joint, the offset along and up from it turned with the head, and its size. */
export function wornPlace(w: WornNow, headR: number): { joint: "head" | "neck" | "haN" | "chest"; dx: number; dy: number; px: number; turn: boolean } {
  if (w.kind === "wig") return { joint: "head", dx: -headR * 0.04, dy: headR * 0.78, px: headR * 2.5, turn: true };
  if (w.kind === "helmet" && w.thing && SPACE.test(w.thing)) return { joint: "head", dx: headR * 0.04, dy: headR * 1.12, px: headR * 3.1, turn: true };
  // (up on the hair: over the forehead and tipped back a little, both rings to be seen against it)
  if (w.slot === "crown") return { joint: "head", dx: headR * 0.16, dy: -headR * 0.42, px: headR * (w.kind === "mask" ? 1.8 : 1.35), turn: true };
  if (w.kind === "smear") return { joint: "head", dx: headR * 0.34, dy: headR * 1.24, px: headR * 1.25, turn: true };
  if (w.kind === "facemask") return { joint: "head", dx: headR * 0.3, dy: headR * 1.12, px: headR * 1.2, turn: true };
  if (w.kind === "mask") return { joint: "head", dx: headR * 0.24, dy: headR * 0.72, px: headR * 2, turn: true };
  if (w.kind === "tank") return { joint: "chest", dx: -headR * 0.95, dy: headR * 1.15, px: headR * 2, turn: false };
  if (w.kind === "harness") return { joint: "chest", dx: headR * 0.04, dy: headR * 2.35, px: headR * 2.2, turn: false };
  if (w.kind === "helmet") return { joint: "head", dx: -headR * 0.02, dy: headR * 0.82, px: headR * 2.55, turn: true };
  if (w.kind === "glasses") return { joint: "head", dx: headR * 0.28, dy: headR * 0.62, px: headR * 1.35, turn: true };
  if (w.kind === "hat") return { joint: "head", dx: 0, dy: -headR * 0.3, px: headR * 2.0, turn: true };
  if (w.kind === "ring") return { joint: "haN", dx: 2, dy: 12, px: 26, turn: false };
  if (w.kind === "bag") return { joint: "chest", dx: -34, dy: 190, px: 130, turn: false };
  if (w.kind === "stain") return { joint: "chest", dx: 4, dy: 96, px: 118, turn: false };
  if (w.kind === "medal") return { joint: "neck", dx: 16, dy: 128, px: 104, turn: false };
  return { joint: "neck", dx: 10, dy: 92, px: 96, turn: false };
}
/** a thing that is something worn, given its drawing when it has none of its own */
export function dressThing(t: Thing): Thing {
  // (what it is, not what is on it: "a pearl in a gold ring" is a pearl)
  const kind = wornKindOf(`${t.id} ${t.what.split(/\s(?:with|in|on|from|inside|around|resting|lying|beside|under)\s/i)[0]}`);
  if (!kind || /* (the library has a drawing of this very one: a party hat is no bowler) */ (["hat", "mask", "ring"].includes(kind) || kind === "scarf" && /gamch?ha|গামছা/i.test(t.what)) && /from the prop library/.test(t.look ?? "") || GARMENT[kind] /* (in a hand or on the floor it is drawn as the thing it is) */ || (kind === "bag" && (t.prop || t.parts.length > 6)) || t.creature) return t;
  const d = wornParts(kind, `${t.id} ${t.what}`);
  return { ...t, parts: d.parts as unknown as Thing["parts"], height: d.height, prop: undefined, repeat: undefined };
}
