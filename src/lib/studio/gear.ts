import type { Character, SceneTimeline } from "../../remotion/schema";
import type { Recipe } from "../../remotion/recipe";
import { GarmentSchema, type Garment } from "../../remotion/recipe/schema";
import type { Shot, Staging, WearKey } from "../../remotion/stage/types";
import { wornKindOf, type WornKind } from "../../remotion/stage/worn";
import type { WorldScene } from "./worldwords";
import type { Ledger } from "./ledger";

/**
 * What somebody's work or the world they are in puts on them, without anybody having to write it: a cook's white jacket,
 * a diver's mask and tank under the sea, a glass helmet where there is no air, a harness on a rock face.
 */
const re = (r: RegExp) => new RegExp(r.source.normalize("NFC"), r.flags);
export type Calling = "waiter" | "chef" | "pilot" | "builder" | "climber" | "diver" | "astronaut" | "captain";
type Cut = Pick<Garment, "what" | "slot"> & Partial<Garment>;
const DARK = "#26304c";
const JOBS: { id: Calling; /** the word for one of them */ is: RegExp; /** words of clothes that already are those of the work */ fits: RegExp; /** in the text for the look kit */ says: string; wears: Cut[] }[] = [
  { id: "waiter", is: re(/\b(?:waiter|waitress|barista)\b|ওয়েটার/i), fits: /waist ?coat|apron|vest/i, says: "waiter", wears: [{ what: "white shirt", slot: "top", shape: "fitted", color: "#f4f2ec", length: 0.04 }, { what: "waistcoat", slot: "outer", shape: "fitted", color: "#2b2d3a", length: 0.06, sleeve: 0 }, { what: "dark trousers", slot: "bottom", shape: "fitted", color: "#1f1f26", length: 0.95 }] },
  { id: "chef", is: re(/\b(?:(?:head |sous |pastry )?chef|cook)\b(?! (?:the|a|an|some|it|dinner|lunch|breakfast|food|for)\b)|শেফ|(?<![\u0980-\u09ff])(?:বাবুর্চি|পাচক)/i), fits: /chef|cook|apron/i, says: "chef", wears: [{ what: "chef's white jacket", slot: "top", shape: "loose", color: "#f6f4ee", length: 0.14 }, { what: "chef's hat", slot: "head", shape: "cap", color: "#fbf8f0" }, { what: "checked trousers", slot: "bottom", shape: "loose", color: "#4a4e5c", length: 0.95, pattern: "checks" }] },
  { id: "pilot", is: re(/\b(?:(?:airline |co-?|bush )?pilot|flight captain)\b|পাইলট|বৈমানিক/i), fits: /pilot|flight|uniform/i, says: "pilot", wears: [{ what: "white shirt", slot: "top", shape: "fitted", color: "#f4f2ec", length: 0 }, { what: "pilot's jacket with gold cuffs", slot: "outer", shape: "fitted", color: DARK, color2: "#d9ab3c", pattern: "border", length: 0.14 }, { what: "pilot's cap", slot: "head", shape: "cap", color: DARK }, { what: "dark trousers", slot: "bottom", shape: "fitted", color: DARK, length: 0.95 }] },
  { id: "builder", is: re(/\b(?:builder|construction worker|bricklayer|scaffolder)\b|রাজমিস্ত্রি|নির্মাণ ?(?:শ্রমিক|কর্মী)/i), fits: /hard hat|hi-?vis|bright vest|gamcha|lungi/i, says: "construction worker", wears: [{ what: "work shirt", slot: "top", shape: "loose", color: "#8796a8", length: 0.08 }, { what: "bright work vest", slot: "outer", shape: "loose", color: "#f08a24", color2: "#e8ecc0", pattern: "stripes", length: 0.08, sleeve: 0 }, { what: "hard hat", slot: "head", shape: "cap", color: "#f2c81e" }, { what: "work trousers", slot: "bottom", shape: "loose", color: "#4a5570", length: 0.95 }, { what: "boots", slot: "feet", color: "#5a4030", length: 0.35 }] },
  { id: "climber", is: re(/\b(?:(?:rock |mountain |ice )?climber|mountaineer|alpinist)\b|পর্বতারোহী/i), fits: /climb|mountain/i, says: "climber", wears: [{ what: "light climbing jacket", slot: "top", shape: "loose", color: "", length: 0.12 }, { what: "climbing helmet", slot: "head", shape: "cap", color: "#ef7d22" }, { what: "tough trousers", slot: "bottom", shape: "loose", color: "#6d6a52", length: 0.93 }, { what: "climbing boots", slot: "feet", color: "#4a3426", length: 0.3 }] },
  { id: "diver", is: re(/\b(?:scuba[- ]?div(?:er|ing)|(?:deep[- ]sea |sea |free ?)?diver)\b|ডুবুরি/i), fits: /wet ?suit|diving suit/i, says: "diver in a wetsuit", wears: [{ what: "wetsuit", slot: "top", shape: "fitted", color: "#23303f", color2: "", pattern: "border", length: 0.05, sleeve: 1 }, { what: "wetsuit legs", slot: "bottom", shape: "fitted", color: "#23303f", length: 0.95 }] },
  // (rank is seen on the head alone: the clothes stay their own)
  { id: "captain", is: re(/\b(?:(?:ship|sea|ferry|boat|steamer|tug)(?:'s)?[- ]captain|captain of (?:the|a) (?:ship|boat|ferry|steamer)|skipper)\b|জাহাজের ক্যাপ্টেন|সারেং/i), fits: /captain|peaked/i, says: "ship's captain with a peaked cap", wears: [{ what: "captain's peaked cap", slot: "head", shape: "cap", color: DARK }] },
  { id: "astronaut", is: re(/\b(?:astronaut|cosmonaut|space ?(?:man|woman|walker))\b|নভোচারী|মহাকাশচারী/i), fits: /space ?suit/i, says: "astronaut", wears: [{ what: "space suit", slot: "top", shape: "loose", color: "#eef0ee", color2: "", pattern: "border", length: 0.06, sleeve: 1 }, { what: "space suit legs", slot: "bottom", shape: "loose", color: "#eef0ee", length: 0.97 }, { what: "belt", slot: "waist", color: "#e2662f" }, { what: "moon boots", slot: "feet", color: "#d5dae0", length: 0.4 }] },
];
/** who is at home there and needs nothing on */
const NATIVE = re(/\b(?:mermaid|merman|alien|robot|android|ghost|fish|martian)\b|মৎস্যকন্যা|এলিয়েন|রোবট|ভূত/i);
const SEA_BED = re(/\b(?:scuba|div(?:er|es?|ing) (?:down|deep|to|into|under|along|past|towards?|over|suit|mask|gear)|diver|reef|coral|ship ?wreck|wreck|sea ?bed|sea ?floor|ocean floor|deep sea|underwater|under the sea)\b|ডুবুরি|প্রবাল|সমুদ্রের (?:তল|নিচ)|সাগরের (?:তল|নিচ)/i);
const DROWNS = re(/\b(?:drown\w*|sinks? (?:down )?(?:in|into|under)|falls? (?:in|into) the|swimming pool|pool)\b|ডুবে যা|তলিয়ে|সুইমিং ?পুল/i);

const escaped = (s: string) => s.normalize("NFC").replace(/[^\p{L}\p{M}\p{N} ]/gu, ".");
const worldOfScene = (led: Ledger, i: number): WorldScene | undefined => (led.scenes[i] as { world?: WorldScene } | undefined)?.world;
const inScene = (t: SceneTimeline, i: number): string[] => { const s = t.scenes[i]; return [...new Set([...(s.present ?? (s.cast ?? []).map((c) => c.who)), ...(s.speaker && !s.narrated ? [s.speaker] : []), ...(t.characters ?? []).filter((c) => (c.name ?? "").trim().length > 1 && new RegExp(`(?:^|[^\\p{L}\\p{M}])${escaped(c.name!.trim())}(?![\\p{L}\\p{M}])`, "iu").test((s.shot ?? "").normalize("NFC"))).map((c) => c.id)])]; };
const human = (c: Character) => !NATIVE.test([c.name, c.look].filter(Boolean).join(" "));

/** What the world of this scene asks somebody to wear on top of their clothes. */
function needs(t: SceneTimeline, led: Ledger, i: number, who: string): WornKind[] {
  const w = worldOfScene(led, i); if (!w) return [];
  const seen = `${t.scenes[i].shot ?? ""} ${t.scenes[i].place?.detail ?? ""}`, held = [w.start[who], w.end[who]];
  if (/^(?:vacuum|thin|mars)$/.test(w.around)) return ["helmet"];
  if (w.around === "under" && w.place?.key !== "pool" && SEA_BED.test(t.scenes.slice(0, i + 1).map((s) => s.shot ?? "").join(" ")) && !DROWNS.test(seen)) return ["mask", "tank"];
  if (held.some((s) => s && /^(?:hands\+feet|harness)$/.test(s.by)) && /^(?:wall|rope)$/.test(w.surface?.kind ?? "") && !/\b(?:tree|ladder|fence|drain ?pipe|gate)\b|গাছ|মই/i.test(seen)) return ["harness"];
  return [];
}

/** The work of each person, from their own words, from what the script calls them, or from the world they are seen in. */
export function callingsOf(t: SceneTimeline, led: Ledger): Map<string, Calling> {
  const out = new Map<string, Calling>(), shots = t.scenes.map((s) => (s.shot ?? "").normalize("NFC"));
  for (const c of t.characters ?? []) {
    if (!human(c)) continue;
    const own = [c.name, t.production?.cast?.find((x) => x.id === c.id)?.role, c.look].filter(Boolean).join(". ").normalize("NFC"), name = escaped((c.name ?? "").trim());
    // "Ana, a young chef, tastes the soup", "Ben is the pilot"
    const called = name.length > 1 ? new RegExp(`(?:^|[^\\p{L}\\p{M}])${name}(?:,| is| was|\\s*\\()\\s*(?:(?:a|an|the|our|his|her|their)\\s)?(?:[\\p{L}\\p{M}-]+\\s){0,3}[\\p{L}\\p{M}-]+`, "giu") : null, said = called ? shots.flatMap((s) => s.match(called) ?? []).join(". ") : "";
    const job = JOBS.find((j) => j.is.test(own)) ?? JOBS.find((j) => j.is.test(said)); if (job) { out.set(c.id, job.id); continue; }
    if (c.age === "child") continue;
    for (let i = 0; i < t.scenes.length && !out.has(c.id); i++) { if (!inScene(t, i).includes(c.id)) continue; const n = needs(t, led, i, c.id); if (n.includes("helmet")) out.set(c.id, "astronaut"); else if (n.includes("tank")) out.set(c.id, "diver"); else if (n.includes("harness")) out.set(c.id, "climber"); }
  }
  return out;
}
/** the words that tell the look kit what somebody is */
export const callingWords = (k: Calling | undefined) => (k ? JOBS.find((j) => j.id === k)!.says : "");

/** The body in the clothes of its work. What the designer already dressed for it stays; what the script itself names is never touched (the caller sees to that). */
export function dressedForWork(r: Recipe, k: Calling | undefined): Recipe {
  const job = k && JOBS.find((j) => j.id === k); if (!job) return r;
  // (the glass helmet is put on where there is no air, so it is no part of the body)
  const bare = k === "astronaut" || k === "diver" ? r.garments.filter((g) => !["head", "face"].includes(g.slot)) : r.garments;
  /* (a space suit is one suit from the neck to the boots, whatever cut the designer gave it: its colour stays as its border) */ if (k !== "astronaut" && bare.some((g) => job.fits.test(g.what))) return { ...r, garments: bare };
  const own = r.garments.find((g) => ["top", "full", "outer"].includes(g.slot))?.color ?? "#d8743a", slots = new Set([...(job.wears.some((g) => g.slot === "top") ? ["top", "bottom", "full", "outer", "drape", "waist"] : []), ...job.wears.map((g) => g.slot)]);
  const suit = k === "astronaut" ? bare.find((g) => job.fits.test(g.what))?.color : undefined; const wears = job.wears.map((g) => (suit && /suit/.test(g.what) ? { ...g, color: suit, ...(g.color2 !== undefined ? { color2: "#eef0ee" } : {}) } : g)).map((g) => GarmentSchema.parse({ length: 0.1, ...g, color: g.color || own, ...(g.color2 !== undefined ? { color2: g.color2 || own } : {}) }));
  return { ...r, garments: [...wears, ...bare.filter((g) => !slots.has(g.slot))].slice(0, 6) };
}

const ASTRO = /\bastronauts?\b|\bcosmonauts?\b|space ?suit|নভোচারী|মহাকাশচারী/i;
/** Puts the gear on where the world asks for it and takes it off where it does not. A thing of the story of the same kind is the story's own business. */
export function putOnGear(staging: Staging, t: SceneTimeline, led: Ledger): Staging {
  const people = (t.characters ?? []).filter(human), told = new Set((t.things ?? []).map((x) => wornKindOf(`${x.id} ${x.what}`)).filter(Boolean)), now = new Map<string, WornKind[]>();
  const shots = staging.shots.map((sh, i): Shot => {
    const keys: WearKey[] = [];
    for (const c of people) {
      const acts = sh.actors?.[c.id]; if (!acts?.length) continue;
      /* (whoever needs it a moment later in this same place has it on from the first moment there) */ const at = (j: number): WornKind[] => { const l0 = needs(t, led, j, c.id), n = staging.shots[j + 1], places = (t.story as { places?: { id: string; what: string; in?: boolean }[] } | undefined)?.places ?? [], l = /* (a place of the record on the moon or in space: no air there either) */ !l0.length && ASTRO.test(`${c.id} ${c.name} ${c.look ?? ""}`) && staging.sets[sh.set ?? 0]?.place === "outdoor" && places.some((p) => !p.in && /\b(?:moon|lunar|crater|asteroid|orbit|outer space)\b/.test(`${p.id.replace(/-/g, " ")} ${p.what}`) && !/\bmoonlit\b|\bunder the\b/.test(p.what)) ? (["helmet"] as WornKind[]) : l0; return l.length || !n || (n.set ?? 0) !== (sh.set ?? 0) || !n.actors?.[c.id]?.length ? l : at(j + 1); }, want = at(i).filter((k) => !told.has(k)), had = now.get(c.id) ?? [];
      for (const k of had) if (!want.includes(k)) keys.push({ t: 0, who: c.id, kind: k, on: false });
      for (const k of want) if (!had.includes(k)) keys.push({ t: 0, who: c.id, kind: k, on: true, ...(k === "helmet" ? { thing: "space_helmet" } : {}) });
      now.set(c.id, want);
    }
    return keys.length ? { ...sh, wears: [...keys, ...(sh.wears ?? [])] } : sh;
  });
  return { ...staging, shots };
}
