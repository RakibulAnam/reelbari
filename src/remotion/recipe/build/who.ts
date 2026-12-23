import { clamp } from "../math";
import type { Recipe } from "../schema";
import type { Age, Who } from "./types";

/**
 * Who somebody is, read from a recipe and, when the reel knows them, from the cast's own words for age and sex. A recipe
 * speaks in one cartoon's shares (a stout man is a ball of 3.5 heads); this turns it into what every style can use: how
 * old, how heavy, how strong, how bent. Pure and never throws.
 */
const FEMALE = /\b(woman|girl|mother|mom|aunt(?:y|ie)?|grandm\w+|granny|lady|sister|daughter|wife|bride|queen|she|her|khala|nani|dadi)\b/i, MALE = /\b(man|boy|father|uncle|grandf\w+|brother|son|husband|king|he|his|chacha|mama|nana|dada)\b/i;
const OLD = /\b(old|elderly|aged|grandm\w+|grandf\w+|granny|nana|nani|dada|dadi)\b/i, YOUNG = /\b(child|kid|boy|girl|schoolboy|schoolgirl)\b/i, TEEN = /\b(teen\w*|adolescent|college)\b/i, BABY = /\b(toddler|baby|infant)\b/i;
const STRONG = /\b(muscular|wrestler|strong|blacksmith|bodybuilder|burly|porter|champion)\b/i, FAT = /\b(fat|stout|plump|chubby|heavy|round)\b/i, THIN = /\b(thin|skinny|lean|lanky|slim|bony)\b/i;
/** how tall each age stands next to a grown man, [man, woman] */
export const TALL: Record<Age, readonly [number, number]> = { toddler: [0.5, 0.49], child: [0.7, 0.69], teen: [0.9, 0.87], adult: [1, 0.93], old: [0.94, 0.86] };

const HUMAN_NOSE = (r: Recipe) => !["snout", "beak", "trunk"].includes(r.face.nose.kind);
/** a human being: animals, giants, spirits, robots and things keep the body their recipe gave them */
export const isHuman = (r: Recipe) => r.plan === "biped" && r.head.ears.kind === "human" && HUMAN_NOSE(r) && !["one", "stalk", "visor", "none", "button"].includes(r.face.eyes.kind) && ["arm", "none"].includes(r.arms.kind) && r.arms.count <= 2 && r.legs.kind === "leg" && r.legs.count === 2 && r.height >= 0.36 && r.height <= 1.45 && !r.extras.some((e) => ["tail", "horns", "trunk", "shell", "tusks", "spikes", "fins", "antenna", "mane"].includes(e.kind));
/** an animal that stands up in clothes: a person's limbs under its own, bigger head */
export const isDressedAnimal = (r: Recipe) => r.plan === "biped" && !isHuman(r) && r.garments.length > 0 && r.arms.kind === "arm" && r.arms.count === 2 && ["leg", "paw"].includes(r.legs.kind) && r.legs.count === 2 && r.height >= 0.36 && r.height <= 1.45 && (!HUMAN_NOSE(r) || ["pointed", "round", "floppy", "big"].includes(r.head.ears.kind));

export type CastWords = { age?: string | null; gender?: string | null };
export function whoIs(r: Recipe, cast?: CastWords): Who {
  const said = `${r.says} ${r.signature.what} ${r.exaggeration.trait}`, H = r.height, hs = r.hair.style, bearded = r.face.beard.kind !== "none" || r.face.moustache.kind !== "none";
  const grey = /^#([9a-f])[0-9a-f]\1[0-9a-f]\1/i.test(r.hair.color), womanly = r.garments.some((g) => /sari|saree|blouse|kameez|frock|dress|skirt|orna|hijab|gown/i.test(g.what)) || ["bun", "braid", "ponytail", "bob"].includes(hs);
  const sex: Who["sex"] = cast?.gender ? (cast.gender === "female" ? "f" : "m") : bearded ? "m" : FEMALE.test(said) ? "f" : MALE.test(said) ? "m" : womanly ? "f" : "m";
  const c = cast?.age, small = H < 0.58;
  const age: Age = c === "child" ? (BABY.test(said) || H < 0.5 ? "toddler" : "child") : c === "old" ? "old" : c === "young" ? (TEEN.test(said) || H < 0.84 ? "teen" : "adult") : c === "adult" ? "adult"
    : BABY.test(said) ? "toddler" : OLD.test(said) ? "old" : TEEN.test(said) ? "teen" : small ? "child" : H < 0.8 && !bearded && !grey && (YOUNG.test(said) || r.torso.hunch < 0.15) ? "child" : grey ? "old" : "adult";
  // the trunk against an ordinary one of the old shares, then the shape's own word for it
  const T = r.torso, wide = T.width * (1 + 0.3 * T.belly), mid = age === "child" || age === "toddler" ? 0.33 : 0.3, form = { ball: 0.45, pear: 0.22, barrel: 0.12, cone: 0, bean: 0, box: 0.05, triangle: -0.1, stick: -0.4 }[T.shape];
  const heavy = clamp((wide - mid) / 0.34, -0.5, 0.75) + form + (FAT.test(said) ? 0.2 : THIN.test(said) ? -0.25 : 0);
  const strength = clamp((T.shape === "triangle" ? 0.45 : T.shape === "box" || T.shape === "barrel" ? 0.2 : 0) + (r.arms.thick - 0.055) * 8 + (STRONG.test(said) ? 0.4 : 0) + (T.shape === "triangle" && T.width > 0.45 ? 0.2 : 0));
  // a broad strong man is broad from strength, not from fat
  const mass = clamp(strength > 0.5 ? Math.min(heavy, 0.25) : heavy, -1, 1), row = TALL[age][sex === "f" ? 1 : 0];
  return { person: isHuman(r), age, sex, mass, strength: age === "toddler" || age === "child" ? strength * 0.3 : strength, stoop: clamp(age === "old" ? Math.max(sex === "f" ? 0.45 : 0.32, T.hunch * 1.7) : Math.max(0, T.hunch) * 1.2), tall: clamp((H / row - 1) / 0.15, -1, 1) };
}

/** What a designer says about a person: `whoIs` the other way round, so that the recipe it makes reads back the same. */
export type BodyWords = { age?: unknown; sex?: unknown; mass?: unknown; strength?: unknown; stoop?: unknown };
const share = (v: unknown, lo: number, hi: number) => { const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN; return Number.isFinite(n) ? clamp(n, lo, hi) : undefined; };
/** The words turned into the recipe's own fields. An answer without them (every older one) comes back as it is. */
export function withBody(raw: Record<string, unknown>, cast?: CastWords): Record<string, unknown> {
  const w = raw.body as BodyWords | undefined; if (!w || typeof w !== "object") return raw;
  const mass = share(w.mass, -1, 1), strong = share(w.strength, 0, 1), stoop = share(w.stoop, 0, 1), { body: _, ...rest } = raw; void _;
  if (mass === undefined && strong === undefined && stoop === undefined) return rest;
  const said = String(w.age ?? ""), age: Age = cast?.age === "child" ? (/toddler|baby/i.test(said) ? "toddler" : "child") : cast?.age === "old" ? "old" : cast?.age === "young" ? "teen" : cast?.age ? "adult" : (Object.keys(TALL).find((k) => k === said) as Age | undefined) ?? "adult";
  const small = age === "toddler" || age === "child", mid = small ? 0.33 : 0.3, m = mass ?? 0, s = strong ?? 0.3, big = s > 0.5 && !small, own = (k: string) => (rest[k] && typeof rest[k] === "object" ? (rest[k] as object) : {});
  const [shape, form, belly] = big ? ["triangle", -0.1, 0] as const : m > 0.55 ? ["ball", 0.45, 0.4] as const : m > 0.25 ? ["pear", 0.22, 0.2] as const : m < -0.3 ? ["stick", -0.4, 0] as const : ["bean", 0, 0] as const;
  const width = (mid + ((big ? Math.max(m, s * 0.3) : m) - form) * 0.34) / (1 + 0.3 * belly);
  // the shares below are for whoever still draws the older bodies; the new ones take their lengths from the style
  const heads = { toddler: 2.3, child: 2.8, teen: 4.1, adult: 4.3, old: 3.8 }[age] - Math.max(0, m) * 0.5 + Math.max(0, -m) * 0.5 + (big ? 0.4 : 0);
  return {
    ...rest, heads, torso: { ...own("torso"), shape, width: Math.max(0.16, width), depth: Math.max(0.14, width * (m > 0.55 ? 0.85 : 0.66)), belly, hunch: (stoop ?? 0) / (age === "old" ? 1.7 : 1.2) },
    arms: { ...own("arms"), thick: clamp(0.055 + (s - (big ? 0.45 : 0.1)) / 8, 0.03, 0.1) },
  };
}
