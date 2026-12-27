import { clamp, drawOf, mix, smooth } from "../math";
import type { Recipe } from "../schema";
import type { Who } from "./types";

/**
 * A PERSON AS A SCULPTOR WOULD MEASURE THEM. No head, nose or body is picked from a list: about forty measures, each -1..1
 * with 0 an ordinary person, are pushed freely, so two people differ in bone and flesh and not in paint. They come in
 * three layers, the later over the earlier: small natural differences of their own seed and age; what the script's words
 * say ("a gaunt old fisherman with a crooked nose"), read here, so that it holds without any AI; and the designer's own
 * numbers (`recipe.sculpt`). What no measure can say is added as free pieces (extras and garments with `parts`).
 */
export const MEASURES = {
  // the skull and the flesh on it
  tall: "head squat .. tall", wide: "head narrow .. broad", crown: "top of the head narrow .. broad", brow: "forehead low .. high", cheeks: "hollow .. puffed", jowls: "none .. hanging", jaw: "fine .. heavy and square", chin: "receding .. jutting", ridge: "smooth .. heavy ridge over the eyes",
  // the features
  eyes: "tiny .. huge", apart: "eyes close together .. far apart", bulge: "eyes sunken .. bulging", lids: "wide awake .. heavy lids", bags: "none .. heavy bags", slant: "eyes droop outward .. lift outward",
  nose: "short .. long", nosewide: "thin .. bulbous", noseout: "flat .. sticks far out", droop: "nose turned up .. hangs over the lip", hook: "scooped .. humped bridge", crooked: "straight .. broken nose",
  ears: "small .. huge", earsout: "flat to the head .. stick out", mouth: "small .. wide", lips: "thin .. full", brows: "thin .. thick eyebrows", lined: "smooth .. deeply wrinkled",
  // the body
  neck: "none .. long", neckthick: "thin .. bull neck", shoulders: "narrow, sloping .. very broad", chest: "sunken .. barrel", belly: "flat .. huge", hips: "narrow .. wide", flesh: "skin and bone .. very fat", muscle: "slight .. a wrestler",
  arms: "short .. long", hands: "small .. huge", legs: "short .. long", feet: "small .. huge", stoop: "upright .. bent double", head: "small head on a big body .. big head on a small body",
} as const;
export type Measure = keyof typeof MEASURES;
export type Measures = Partial<Record<Measure, number>>;
export type Sculpt = Record<Measure, number>;
const ALL = Object.keys(MEASURES) as Measure[];

/** anything a designer sends, read number by number; nothing when there is nothing */
export function readMeasures(raw: unknown): Measures | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined; const out: Measures = {};
  for (const [k0, v] of Object.entries(raw)) { const k = k0.toLowerCase().replace(/[^a-z]/g, "") as Measure, n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN; if (ALL.includes(k) && Number.isFinite(n)) out[k] = Math.round(clamp(n, -1, 1) * 100) / 100; }
  return Object.keys(out).length ? out : undefined;
}

/** what words mean in clay. Every rule that fits is added; several may (a "thin old giant") */
const WORDS: readonly (readonly [RegExp, Measures])[] = [
  [/\b(gaunt|emaciated|skeletal|starv\w+|bony|haggard)\b|কঙ্কালসার|হাড়জিরজিরে/, { flesh: -0.95, cheeks: -0.95, bags: 0.6, ridge: 0.5, neckthick: -0.7, belly: -0.8, wide: -0.4, jaw: -0.2, tall: 0.4 }],
  [/\b(thin|skinny|slim|lean|slender)\b|রোগা|চিকন|শুকনা|পাতলা/, { flesh: -0.65, cheeks: -0.5, neckthick: -0.5, wide: -0.35, belly: -0.6 }],
  [/\b(lanky|gangly|tall and thin|beanpole)\b/, { flesh: -0.6, legs: 0.7, arms: 0.6, neck: 0.7, tall: 0.5, head: -0.3 }],
  [/\b(fat|obese|enormous|very round|huge belly)\b|মোটা/, { flesh: 0.95, belly: 0.95, cheeks: 0.8, jowls: 0.8, neck: -0.9, wide: 0.5, neckthick: 0.6 }],
  [/\b(plump|chubby|round|stout|portly|well[- ]fed|heavy(?:set)?|tubby)\b|গোলগাল|নাদুসনুদুস/, { flesh: 0.6, belly: 0.6, cheeks: 0.7, jowls: 0.35, neck: -0.5, wide: 0.35 }],
  [/\b(pot|big|round|fat) ?-?(belly|bellied)\b|ভুঁড়ি/, { belly: 0.9, flesh: 0.25 }],
  [/\b(muscular|strong|burly|brawny|wrestler|bodybuilder|blacksmith|powerful|sturdy)\b|শক্তিশালী|পালোয়ান|বলিষ্ঠ/, { muscle: 0.85, shoulders: 0.8, neckthick: 0.8, jaw: 0.6, chest: 0.7, hands: 0.5, head: -0.35 }],
  [/\b(giant|hulking|massive|huge man)\b|দৈত্য/, { muscle: 0.6, shoulders: 1, chest: 0.8, jaw: 0.8, ridge: 0.7, head: -0.7, hands: 0.8, eyes: -0.4 }],
  [/\b(broad[- ]shouldered|broad shoulders)\b/, { shoulders: 0.9, muscle: 0.4 }],
  [/\b(tiny|small|little|petite|frail|delicate)\b|ছোটখাটো|দুর্বল/, { muscle: -0.5, hands: -0.3, shoulders: -0.5, flesh: -0.25 }],
  [/\b(dwarf|gnome|short and)\b|বামন/, { legs: -0.9, arms: -0.3, head: 0.6, hands: 0.5, nosewide: 0.5 }],
  [/\b(hunch\w*|stoop\w*|bent(?: back| over| double)?|crooked back)\b|কুঁজো|বাঁকা পিঠ/, { stoop: 0.8 }],
  [/\b(lined|wrinkl\w+|weathered|leathery|craggy|ancient)\b|কুঁচকানো|ভাঁজ/, { lined: 0.95, bags: 0.6, lids: 0.4 }],
  [/\b(tired|weary|exhausted|sleepy|worn[- ]out)\b|ক্লান্ত/, { lids: 0.7, bags: 0.8, slant: -0.4 }],
  [/\b(sad|sorrowful|mournful|lonely|gentle|kind(?:ly)?|soft)\b|দুঃখী|নরম|দয়ালু/, { slant: -0.45, eyes: 0.15, jaw: -0.2 }],
  [/\b(stern|strict|grim|harsh|angry|gruff|cruel)\b|রাগী|কড়া|নিষ্ঠুর/, { ridge: 0.7, brows: 0.6, jaw: 0.5, lips: -0.6, slant: 0.4, eyes: -0.2 }],
  [/\b(sly|cunning|crafty|shifty|greedy|miser\w*|scheming|thief)\b|চালাক|ধূর্ত|লোভী|কৃপণ|চোর/, { apart: -0.55, eyes: -0.35, nose: 0.7, noseout: 0.7, chin: 0.5, wide: -0.4, lids: 0.45, slant: 0.4 }],
  [/\b(proud|arrogant|vain|haughty|pompous|rich|noble)\b|অহংকারী|ধনী/, { chin: 0.4, nose: 0.4, droop: -0.3, lids: 0.45, chest: 0.4 }],
  [/\b(foolish|silly|simple|goofy|clumsy|dim)\b|বোকা/, { apart: 0.6, eyes: 0.35, chin: -0.55, mouth: 0.45, ears: 0.5, earsout: 0.6 }],
  [/\b(curious|innocent|wide-eyed|bright[- ]eyed|dreamy)\b|কৌতূহলী/, { eyes: 0.6, lids: -0.6, brow: 0.35 }],
  [/\b(nervous|timid|shy|scared|anxious)\b|ভীতু|লাজুক/, { eyes: 0.4, chin: -0.45, shoulders: -0.5, bulge: 0.4, stoop: 0.15 }],
  [/\b(witch|crone|hag)\b|ডাইনি/, { nose: 0.9, droop: 0.8, hook: 0.9, chin: 0.9, noseout: 0.8, cheeks: -0.7, stoop: 0.6, lined: 0.8 }],
  [/\b(long|big|large|huge|prominent)[- ](?:\w+ )?nose\b|লম্বা নাক|বড় নাক/, { nose: 0.9, noseout: 0.75, nosewide: 0.35 }],
  [/\b(hook(?:ed)?|beak(?:y|ed)?|aquiline|hawk)[- ]?(?:\w+ )?nose\b/, { nose: 0.65, hook: 0.95, droop: 0.7, noseout: 0.6, nosewide: -0.3 }],
  [/\b(crooked|broken)[- ](?:\w+ )?nose\b/, { crooked: 0.9, nosewide: 0.35 }], [/\b(bulbous|round|red|potato|fat)[- ](?:\w+ )?nose\b/, { nosewide: 0.95, noseout: 0.35 }],
  [/\b(snub|button|small|tiny|upturned)[- ](?:\w+ )?nose\b/, { nose: -0.7, droop: -0.8, noseout: -0.3 }], [/\b(flat)[- ](?:\w+ )?nose\b/, { noseout: -0.9, nosewide: 0.6 }],
  [/\b(big|large|huge|jug)[- ](?:\w+ )?ears?\b|বড় কান/, { ears: 0.9, earsout: 0.8 }], [/\b(big|large|huge|round|wide)[- ](?:\w+ )?eyes?\b|বড় চোখ|ডাগর/, { eyes: 0.75, lids: -0.4 }], [/\b(small|narrow|beady|squint\w*)[- ](?:\w+ )?eyes?\b/, { eyes: -0.75 }], [/\b(sunken|hollow|deep-set)[- ](?:\w+ )?eyes?\b/, { bulge: -0.8, bags: 0.7, ridge: 0.5 }], [/\bbulging eyes?\b/, { bulge: 0.9, eyes: 0.5 }],
  [/\b(square|strong|heavy|broad)[- ](?:\w+ )?(?:jaw|face|chin)\b/, { jaw: 0.9, chin: 0.4 }], [/\b(long|narrow|thin)[- ](?:\w+ )?(?:face|head)\b/, { tall: 0.8, wide: -0.6 }], [/\b(round|moon|broad|wide|full)[- ](?:\w+ )?(?:face|head|cheeks)\b/, { cheeks: 0.7, tall: -0.4, wide: 0.5 }], [/\b(double chin|jowl\w*)\b/, { jowls: 0.95 }], [/\b(pointed|long|sharp)[- ]chin\b/, { chin: 0.9, jaw: -0.7 }],
  [/\b(big|large|strong|rough|calloused|huge)[- ](?:\w+ )?hands?\b/, { hands: 0.85 }], [/\blong[- ]legg?s?(?:ed)?\b/, { legs: 0.8 }], [/\bbushy (?:eye)?brows?\b/, { brows: 0.95, ridge: 0.4 }],
  // what a life's work leaves on a body
  [/\b(farmer|labou?rer|porter|builder|fisherman|mason|carpenter|sailor|miner|potter|rickshaw)\b|কৃষক|জেলে|মাঝি|মিস্ত্রি|রিকশা/, { muscle: 0.35, hands: 0.5, lined: 0.35, ridge: 0.2 }],
  [/\b(scholar|clerk|professor|teacher|accountant|scientist|programmer|librarian)\b|শিক্ষক|কেরানি/, { brow: 0.6, crown: 0.5, muscle: -0.4, shoulders: -0.35, stoop: 0.15, wide: -0.15 }],
  [/\b(soldier|guard|police\w*|officer|warrior|knight)\b|সৈনিক|পুলিশ/, { chest: 0.5, shoulders: 0.55, jaw: 0.5, neckthick: 0.35, stoop: -0.4 }],
  [/\b(king|landlord|merchant|banker|boss|mayor|zamindar)\b|রাজা|জমিদার|মহাজন/, { flesh: 0.45, belly: 0.55, jowls: 0.5, chest: 0.4, chin: 0.15 }],
  [/\b(monk|beggar|hermit|saint|sage|prisoner|refugee)\b|ভিক্ষুক|সাধু|ফকির/, { flesh: -0.5, cheeks: -0.55, lined: 0.4, neck: 0.25 }],
  [/\b(cook|chef|baker|butcher|innkeeper)\b|বাবুর্চি|কসাই/, { flesh: 0.5, belly: 0.5, cheeks: 0.5, hands: 0.35 }], [/\b(dancer|acrobat|ballerina|runner)\b/, { neck: 0.6, legs: 0.6, flesh: -0.4, stoop: -0.4 }],
];
const NOT = /\b(?:not|no|never|without|isn't|wasn't)\s+(?:\w+\s+)?$/;
/** the measures the words of a description give */
export function saidOf(text: string): Measures {
  const s = text.toLowerCase(), out: Measures = {};
  for (const [re, m] of WORDS) { const q = re.exec(s); if (!q || NOT.test(s.slice(0, q.index))) continue; for (const [k, v] of Object.entries(m) as [Measure, number][]) { const had = out[k]; out[k] = had === undefined ? v : Math.sign(had) === Math.sign(v) ? (Math.abs(v) > Math.abs(had) ? v : had) : had + v; } }
  return out;
}

const kept = new WeakMap<Recipe, Map<string, Sculpt>>();
/** everything about one person, every measure filled in; the same object for the same person */
export function sculptOf(r: Recipe, w: Who): Sculpt {
  const key = `${w.age}${w.sex}`; let had = kept.get(r); if (!had) kept.set(r, (had = new Map())); const old1 = had.get(key); if (old1) return old1;
  const dr = drawOf(`${r.seed}|${r.says}|sculpt`), small = w.age === "toddler" ? 1 : w.age === "child" ? 0.85 : w.age === "teen" ? 0.35 : 0, old = w.age === "old" ? 1 : 0, f = w.sex === "f" ? 1 : 0;
  // nature: everybody is somewhere, most near the middle, a few far out; the features of a face further than the frame
  const own = (k: Measure) => { const a = dr(k), b = dr(`${k}'`), v = (a + b - 1) * (["nose", "nosewide", "noseout", "droop", "hook", "tall", "wide", "crown", "cheeks", "jaw", "chin", "ears", "earsout", "apart"].includes(k) ? 0.7 : 0.5); return v * (1 - small * 0.45); };
  const base: Measures = {
    cheeks: small * 0.55 - old * 0.3, jaw: -small * 0.6 - f * 0.4, chin: -small * 0.35 + old * 0.2, ridge: -small * 0.7 - f * 0.45, brow: small * 0.4, eyes: small * 0.45 + f * 0.15, lids: old * 0.45 - small * 0.35, bags: old * 0.6 - small * 0.6, slant: old * -0.35 + f * 0.1,
    nose: old * 0.4 - small * 0.75 - f * 0.12, nosewide: old * 0.25 - small * 0.1 - f * 0.2, noseout: -small * 0.5, droop: old * 0.45 - small * 0.7, hook: -small * 0.5 - f * 0.2, ears: old * 0.45 + small * 0.15 - f * 0.2, lips: f * 0.3 - old * 0.5, brows: old * 0.3 - f * 0.3 - small * 0.35, lined: old * 0.6 - 0.35 - small * 0.6,
    neckthick: -small * 0.3 - f * 0.3 - old * 0.3, shoulders: -f * 0.25, jowls: -small, hands: -small * 0.1, flesh: w.mass * 0.8, belly: Math.max(0, w.mass) * 0.8, muscle: w.strength * 1.4 - 0.5, stoop: w.stoop,
  };
  const said = saidOf([r.says, r.signature.what, r.exaggeration.trait].join(". ")), nk = r.face.nose.kind, shape = r.head.shape;
  // the few words of the older lists still count, below the script's own
  const worded: Measures = { ...(nk === "long" ? { nose: 0.7, noseout: 0.5 } : nk === "hook" ? { nose: 0.5, hook: 0.8, droop: 0.5 } : nk === "wide" ? { nosewide: 0.75 } : nk === "small" ? { nose: -0.45 } : {}), ...(shape === "long" ? { tall: 0.6, wide: -0.4 } : shape === "wide" ? { wide: 0.65, tall: -0.3 } : shape === "square" ? { jaw: 0.8 } : shape === "heart" ? { crown: 0.6, jaw: -0.5 } : shape === "pear" ? { crown: -0.6, jowls: 0.5 } : shape === "egg" ? { crown: 0.25, tall: 0.25 } : {}) };
  const out = {} as Sculpt;
  for (const k of ALL) {
    const natural = clamp((base[k] ?? 0) + own(k), -1, 1), a = worded[k], b = said[k], c = r.sculpt?.[k as keyof typeof r.sculpt] as number | undefined;
    let v = natural; if (a !== undefined) v = mix(v, a, 0.6); if (b !== undefined) v = mix(v, b, 0.85); if (c !== undefined) v = mix(v, c, 0.92);
    out[k] = Math.round(clamp(v, -1, 1) * 1000) / 1000;
  }
  // (a child told to be thin is a thin child: its flesh never goes to an old man's)
  if (small > 0.5) { out.lined = -1; out.jowls = -1; out.bags = Math.min(out.bags, -0.2); out.cheeks = Math.max(out.cheeks, -0.1); out.muscle = Math.min(out.muscle, 0); out.ridge = Math.min(out.ridge, -0.4); }
  had.set(key, out); return out;
}

/** a measure as a factor: 1 in the middle, `lo` at -1 and `hi` at 1 */
export const by = (v: number, lo: number, hi: number) => (v < 0 ? mix(1, lo, -v) : mix(1, hi, v));
const bell = (y: number, at: number, wide: number) => Math.exp(-(((y - at) / wide) ** 2));
/**
 * The head at height y (-1 the chin .. 1 the crown): half width, how far to the front, how far back; against its widest. Everybody's is
 * one smooth egg of clay, broad at the cheeks and narrower at the top; the measures lean on that egg and never put corners on it.
 */
export function headOf(S: Sculpt, y: number): { w: number; f: number; b: number } {
  const top = Math.pow(Math.max(0, 1 - Math.pow(clamp(y), 2.2)), 1 / 2.15), low = Math.pow(Math.max(0, 1 - Math.pow(clamp(-y), 2.7)), 1 / 2.4), e = y >= 0 ? top : low, up = smooth(0.05, 0.9, y);
  let w = e * (1 - 0.07 * up + up * (S.crown >= 0 ? 0.1 : 0.17) * S.crown);
  w += e * ((S.cheeks >= 0 ? 0.13 : 0.08) * S.cheeks * bell(y, -0.3, 0.34) + (S.jaw >= 0 ? 0.13 : 0.15) * S.jaw * bell(y, -0.72, 0.34) + 0.11 * Math.max(0, S.jowls) * bell(y, -0.66, 0.26) + 0.035 * bell(y, -0.28, 0.4));
  const f = e * (1 - 0.04 * up + 0.06 * S.brow * bell(y, 0.55, 0.3) + 0.03 * Math.max(0, S.ridge) * bell(y, 0.27, 0.16) + 0.04 * Math.max(0, S.cheeks) * bell(y, -0.28, 0.3) + 0.13 * S.chin * bell(y, -0.8, 0.24));
  const b = e * (1.04 - 0.14 * smooth(-0.3, -1, y));
  return { w: Math.max(0.02, w), f: Math.max(0.02, f), b: Math.max(0.02, b) };
}
/** the heights where its rings lie: close together where the face has form */
export const HEAD_AT: readonly number[] = [1, 0.985, 0.95, 0.89, 0.81, 0.71, 0.6, 0.49, 0.39, 0.3, 0.22, 0.14, 0.06, -0.03, -0.12, -0.21, -0.3, -0.4, -0.5, -0.59, -0.67, -0.75, -0.82, -0.885, -0.94, -0.98, -1];

/**
 * The nose in half heads: one big wedge that grows out of the forehead between the eyes, straight or humped, broader and further out down to
 * a blunt round tip, and turns back under it; no nostrils, no wings. Slices from the top down: [side, height, half width, how far off the face].
 */
export function noseLine(S: Sculpt, eyeY: number, floor: number): { rings: [number, number, number, number][]; tip: [number, number, number]; r: number } {
  const long = by(S.nose, 0.62, 1.45), out = 0.36 * by(S.noseout, 0.62, 1.55) * by(S.nose, 0.8, 1.15), fat = by(S.nosewide, 0.72, 1.45), r = 0.162 * fat * by(S.nose, 0.85, 1.12), side = 0.08 * S.crooked;
  const root = eyeY + 0.3, tipY = Math.max(floor + r, eyeY - 0.36 * long + (S.droop < 0 ? -0.08 : -0.05) * S.droop), hump = 0.1 * S.hook, th = 0.09 * by(S.nosewide, 0.8, 1.25), at = (t: number) => mix(root, tipY, t);
  const body = [0, 0.12, 0.26, 0.4, 0.55, 0.7, 0.84, 0.94, 1].map((t): [number, number, number, number] => [side * Math.sin(Math.PI * Math.min(1, t * 1.05)), at(t), mix(th, r, smooth(0.25, 0.95, t)), -0.02 * (1 - smooth(0, 0.4, t)) + out * Math.pow(t, 1.25) * (1 - 0.06 * smooth(0.86, 1, t)) + hump * Math.sin(Math.PI * t) * (1 - 0.3 * t)]);
  const under = [[0.22, 0.985, 0.975], [0.45, 0.94, 0.9], [0.67, 0.85, 0.78], [0.86, 0.71, 0.61], [1.02, 0.52, 0.41], [1.13, 0.28, 0.2]].map(([d, w, o]): [number, number, number, number] => [0, tipY - d * Math.max(r, out * 0.42) * (1 + 0.25 * Math.max(0, S.droop)), r * w, out * o]);
  return { rings: [...body, ...under], tip: [0, tipY, out], r };
}
