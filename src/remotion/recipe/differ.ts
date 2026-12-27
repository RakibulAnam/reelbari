import { bodyOf, fallsTo } from "./body";
import { bodyFor, isHuman, whoIs, type BodyStyle, type CastWords } from "./build";
import { clamp } from "./math";
import { colourGap, coloursApart, inWords, mainColour, repairRecipe } from "./repair";
import type { Recipe } from "./schema";
import { solve } from "./solve";
import { boundsOf, covers, groupsOf } from "./view";

/**
 * The difference check (docs/CHARACTER_SYSTEM.md, section 5): two leads must differ on at least 3 of these traits, and
 * their outlines, scaled to one height, must not overlap by more than about 0.75. Colour, skin and face swaps never
 * count alone.
 */
export const TRAITS = ["plan", "height", "heads", "torso", "posture", "outline", "signature", "clothes", "headwear", "colour"] as const;
export type Trait = (typeof TRAITS)[number];
export const MIN_TRAITS = 3, MAX_OVERLAP = 0.75;
/** two real people of one height share most of an outline, and are still two people: this is the limit between bodies a style has folded */
export const REAL_OVERLAP = 0.88;
/** outlines are laid over one another at one height, so two ordinary men share much of theirs; each thing more that tells them apart (hair, hem, size, colour) buys a little of that */
const realLimit = (traits: number) => REAL_OVERLAP + (traits >= 5 ? 0.06 : traits === 4 ? 0.04 : 0);
export type Difference = {
  /** the traits on which the two really differ */
  traits: Trait[];
  /** how much of the outlines is shared, 0..1; null when it was not measured */
  overlap: number | null;
  ok: boolean;
};

const ROWS = 56, COLS = 72;
const shapes = new Map<string, Uint8Array>();
/** the outline of a character standing still, as a small black and white picture, every character at one height */
function shapeOf(r: Recipe): Uint8Array {
  const b = bodyOf(r), had = shapes.get(b.key); if (had) return had;
  const gs = groupsOf(solve(b)), box = boundsOf(gs), k = (box.y1 - box.y0) / ROWS || 1, out = new Uint8Array(ROWS * COLS), all = gs.flatMap((g) => g.pieces).flatMap((p) => p.polys.map((q) => ({ ...p, polys: [q], b: [Math.min(...q.map((v) => v[0])), Math.max(...q.map((v) => v[0])), Math.min(...q.map((v) => v[1])), Math.max(...q.map((v) => v[1]))] })));
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const x = (i - COLS / 2 + 0.5) * k, y = box.y0 + (j + 0.5) * k; if (all.some((p) => x >= p.b[0] && x <= p.b[1] && y >= p.b[2] && y <= p.b[3] && covers(p, x, y))) out[j * COLS + i] = 1; }
  if (shapes.size > 200) shapes.clear(); shapes.set(b.key, out); return out;
}
/** how much of two outlines is the same, laid over one another where they fit best */
export function overlapOf(a: Recipe, b: Recipe): number {
  const A = shapeOf(a), B = shapeOf(b); let best = 0;
  for (let dx = -5; dx <= 5; dx++) { let both = 0, any = 0; for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const p = A[j * COLS + i], q = i + dx >= 0 && i + dx < COLS ? B[j * COLS + i + dx] : 0; both += p & q; any += p | q; } best = Math.max(best, both / Math.max(1, any)); }
  return best;
}
/** what the top of somebody looks like as a shape: the hat if there is one, else the hair, and what grows there */
function topOf(r: Recipe): string {
  const hat = r.garments.find((g) => g.slot === "head"), grows = r.extras.filter((e) => ["horns", "crest", "antenna", "mane", "halo", "lid"].includes(e.kind)).map((e) => e.kind).join("+");
  if (grows) return grows; if (hat) return /hijab|veil|scarf|hood/i.test(hat.what) ? "cloth" : /helmet/i.test(hat.what) ? "helmet" : /turban|pagri/i.test(hat.what) ? "turban" : /crown/i.test(hat.what) ? "crown" : `hat-${hat.shape}`;
  const s = r.hair.style; return ["short", "crop", "side-part"].includes(s) ? "short" : ["bald", "none", "fringe-bald"].includes(s) ? "bare" : ["mop", "curly", "afro"].includes(s) ? "cloud" : ["long", "locs", "ponytail", "braid"].includes(s) ? "long" : s;
}
const beardOf = (r: Recipe) => (["full", "long"].includes(r.face.beard.kind) ? "beard" : r.face.nose.kind === "beak" || r.face.nose.kind === "trunk" || r.face.nose.kind === "snout" ? r.face.nose.kind : "");
const apart = (a: number, b: number) => Math.max(a, b) / Math.max(1e-6, Math.min(a, b));
const nouns = (s: string) => new Set(s.toLowerCase().split(/[^a-z\u0980-\u09ff]+/).filter((w) => w.length > 3 && !/^(with|that|very|huge|tiny|long|short|small|great|enormous|round|over|under|like|from|their|than)$/.test(w)));

/** how somebody's clothes change their outline: how far down each piece hangs, how wide, and whether the arms are bare */
function clothesOf(r: Recipe): number[] {
  const low = (slots: string[]) => Math.max(0, ...r.garments.filter((g) => slots.includes(g.slot)).map((g) => (g.slot === "top" || g.slot === "outer" ? fallsTo(g) : g.length))), falls = r.garments.some((g) => (g.slot === "bottom" || g.slot === "full") && (g.shape === "wrap" || g.shape === "flared"));
  const upper = r.garments.find((g) => ["outer", "top", "full"].includes(g.slot)), sleeve = upper?.sleeve ?? (/vest|sleeveless|tank/i.test(upper?.what ?? "") ? 0 : /t-shirt|blouse|frock|half/i.test(upper?.what ?? "") ? 0.35 : 1);
  return [low(["bottom", "full"]), low(["top", "outer"]), falls ? 1 : 0, sleeve * 0.6, r.garments.some((g) => g.slot === "drape" || (g.slot === "outer" && g.shape === "cape")) ? 1 : 0];
}
/** Two people as one style draws them. Normal people differ by less than cartoons do, and by what they wear. */
function comparePeople(a: Recipe, b: Recipe): Difference {
  const traits: Trait[] = [], A = clothesOf(a), B = clothesOf(b), over = (r: Recipe) => { const t = topOf(r); return r.garments.some((g) => g.slot === "head") ? t : ""; };
  if (apart(a.height, b.height) >= 1.1) traits.push("height");
  if (apart(a.torso.width, b.torso.width) >= 1.12) traits.push("torso");
  if (Math.abs(a.torso.hunch - b.torso.hunch) >= 0.12) traits.push("posture");
  if (topOf(a) !== topOf(b)) traits.push("outline");
  if (A.some((v, i) => Math.abs(v - B[i]) >= 0.2)) traits.push("clothes");
  if (over(a) !== over(b) || beardOf(a) !== beardOf(b) || (a.face.moustache.kind === "none") !== (b.face.moustache.kind === "none")) traits.push("headwear");
  if (colourGap(mainColour(a), mainColour(b)) >= 28) traits.push("colour");
  const overlap = overlapOf(a, b); return { traits, overlap, ok: traits.length >= MIN_TRAITS && overlap <= realLimit(traits.length) };
}

/** With `style`, two people are compared as that style draws them; without it, or when one is no person, as their recipes stand. */
export function compareRecipes(a: Recipe, b: Recipe, style?: BodyStyle, words: readonly [CastWords?, CastWords?] = []): Difference {
  if (a === b) return { traits: [], overlap: 1, ok: false };
  if (style || (a.build && b.build)) { const p = style ? bodyFor(style, a, whoIs(a, words[0])) : a, q = style ? bodyFor(style, b, whoIs(b, words[1])) : b; if (p.build && q.build && isHuman(a) && isHuman(b)) return comparePeople(p, q); }
  const traits: Trait[] = [];
  if (a.plan !== b.plan || (a.plan === "mix" && (a.mix.upper !== b.mix.upper || a.mix.lower !== b.mix.lower))) traits.push("plan");
  if (apart(a.height, b.height) >= 1.18) traits.push("height");
  if (apart(a.heads, b.heads) >= 1.22) traits.push("heads");
  const wide = apart(a.torso.width * (1 + a.torso.belly * 0.15), b.torso.width * (1 + b.torso.belly * 0.15));
  if (wide >= 1.4 || (a.torso.shape !== b.torso.shape && wide >= 1.15)) traits.push("torso");
  if (Math.abs(a.torso.hunch - b.torso.hunch) >= 0.2) traits.push("posture");
  if (topOf(a) !== topOf(b) || beardOf(a) !== beardOf(b)) traits.push("outline");
  if (a.signature.what && b.signature.what) { const A = nouns(a.signature.what); if (a.signature.at !== b.signature.at && ![...nouns(b.signature.what)].some((w) => A.has(w))) traits.push("signature"); }
  const overlap = overlapOf(a, b);
  // two round little people may share more of an outline when nearly everything else about them differs
  return { traits, overlap, ok: traits.length >= MIN_TRAITS && overlap <= MAX_OVERLAP + (traits.length >= 5 ? 0.06 : 0) };
}

/** The pairs of a cast that look too much alike, for the designer to change. */
export function tooAlike(cast: readonly ({ id: string; recipe: Recipe } & CastWords)[], style?: BodyStyle): { a: string; b: string; difference: Difference }[] {
  return cast.flatMap((x, i) => cast.slice(i + 1).flatMap((y) => { const difference = compareRecipes(x.recipe, y.recipe, style, [x, y]); return difference.ok ? [] : [{ a: x.id, b: y.id, difference }]; }));
}

// ───────────── putting a pair apart in code ─────────────
const copy = (r: Recipe): Recipe => JSON.parse(JSON.stringify(r)) as Recipe;
const child = (r: Recipe) => r.height < 0.78 && r.heads < 3.6;
/** the changes that can be made to somebody without making them somebody else; each is one step further from `o` */
const CHANGES: ((r: Recipe, o: Recipe) => boolean)[] = [
  // broad against narrow
  (r, o) => { const up = r.torso.width >= o.torso.width, k = up ? 1.42 : 0.64; r.torso.width = clamp(r.torso.width * k, 0.12, r.plan === "biped" ? Math.max(0.56, r.torso.width) : 0.8); r.torso.depth = clamp(r.torso.depth * (up ? 1.3 : 0.75), 0.1, 0.56); r.torso.shape = up ? (o.torso.shape === "ball" ? "pear" : r.torso.shape === "triangle" ? "triangle" : "ball") : o.torso.shape === "stick" ? "bean" : "stick"; if (!up) { r.torso.belly = 0; r.legs.thick *= 0.75; r.arms.thick *= 0.75; } else { r.legs.thick *= 1.2; r.arms.thick *= 1.12; } return true; },
  // tall against small, and a grown-up stays a grown-up
  (r, o) => { const kid = child(r), up = kid ? r.height > o.height && r.height < 0.62 : r.height >= o.height; const h = clamp(r.height * (up ? 1.22 : 0.8), kid ? 0.4 : r.plan === "biped" ? 0.72 : 0.1, kid ? 0.78 : r.plan === "biped" ? 1.4 : 3); if (apart(h, r.height) < 1.05) return false; r.height = h; return true; },
  // a big head against a small one
  (r, o) => { const big = r.heads <= o.heads, v = clamp(r.heads * (big ? 0.76 : 1.32), child(r) ? 2 : 2.3, child(r) ? 3.4 : 6.5); if (apart(v, r.heads) < 1.1) return false; r.heads = v; return true; },
  // legs and body share the height another way
  (r, o) => { if (r.legs.kind === "none") return false; r.legs.length = clamp(r.legs.length * (r.legs.length >= o.legs.length ? 1.35 : 0.6), 0.1, 0.55); r.arms.length = clamp(r.arms.length * (r.legs.length >= o.legs.length ? 1.12 : 0.9), 0.2, 0.7); return true; },
  // how it holds itself
  (r, o) => { r.torso.hunch = clamp(o.torso.hunch > 0.15 ? -0.12 : r.torso.hunch + 0.34, -0.3, 0.6); return true; },
  // the hair, unless that is who it is
  (r, o) => { if (r.signature.at === "top" || r.garments.some((g) => g.slot === "head") || ["none"].includes(r.hair.style) || /hair|bun|braid/i.test(r.signature.what)) return false; const long = ["long", "braid", "ponytail", "bun", "bob", "locs"].includes(r.hair.style), list = (long ? ["bun", "ponytail", "bob", "curly", "long"] : ["spiky", "afro", "crop", "mop", "side-part"]) as Recipe["hair"]["style"][], was = topOf(o); const to = list.find((s) => { const t = copy(r); t.hair.style = s; return topOf(t) !== was; }); if (!to) return false; r.hair.style = to; r.hair.volume = Math.max(r.hair.volume, 0.9); return true; },
  (r, o) => { const h = r.height >= o.height ? 1.12 : 0.88; r.height = clamp(r.height * h, 0.1, 3); r.head.shape = o.head.shape === "wide" ? "long" : "wide"; r.head.width = clamp(r.head.width * (r.head.shape === "wide" ? 1.12 : 0.88), 0.6, 1.5); return true; },
];
/** another cut, for short hair and for long, unless the hair is who they are */
const hairTo = (short: Recipe["hair"]["style"], long: Recipe["hair"]["style"]): (typeof CHANGES)[number] => (r) => { if (r.signature.at === "top" || r.garments.some((g) => g.slot === "head") || ["none", "bald", "fringe-bald"].includes(r.hair.style) || /hair|bun|braid/i.test(r.signature.what)) return false; const to = ["long", "braid", "ponytail", "bun", "bob", "locs"].includes(r.hair.style) ? long : short; if (to === r.hair.style) return false; r.hair.style = to; r.hair.volume = Math.max(r.hair.volume, 0.9); return true; };
/** a moustache, for a grown man who has none */
const MOUSTACHED: (typeof CHANGES)[number] = (r) => { if (child(r) || r.face.moustache.kind !== "none" || r.face.beard.kind !== "none" || !["short", "crop", "side-part", "bald", "fringe-bald", "none"].includes(r.hair.style) || r.garments.some((g) => /sari|saree|blouse|kameez|frock|skirt|orna|hijab|gown/i.test(g.what))) return false; r.face.moustache.kind = "thick" as Recipe["face"]["moustache"]["kind"]; return true; };
/** the same for people a style draws in real proportions: small steps, so that nobody becomes a caricature */
const GENTLE: typeof CHANGES = [
  (r, o) => { const up = r.torso.width >= o.torso.width, w = clamp(r.torso.width * (up ? 1.28 : 0.76), 0.18, 0.42); if (apart(w, r.torso.width) < 1.05) return false; r.torso.width = w; r.torso.shape = up ? "pear" : "stick"; r.torso.belly = up ? Math.max(0.2, r.torso.belly) : 0; return true; },
  (r, o) => { const kid = child(r), h = clamp(r.height * (r.height >= o.height ? 1.1 : 0.9), kid ? 0.42 : 0.8, kid ? 0.78 : 1.14); if (apart(h, r.height) < 1.03) return false; r.height = h; return true; },
  hairTo("curly", "bun"), hairTo("spiky", "ponytail"), hairTo("side-part", "bob"),
  // broad shoulders and strong arms
  (r) => { if (child(r) || r.torso.shape === "triangle" || r.torso.hunch > 0.2) return false; r.torso.shape = "triangle"; r.torso.belly = 0; r.torso.width = Math.max(0.4, r.torso.width); r.arms.thick = Math.max(0.075, r.arms.thick); return true; },
  // half the sleeve, or all of it
  (r) => { const g = r.garments.find((q) => q.slot === "top" && !/blouse|vest/i.test(q.what)); if (!g || r.garments.some((q) => q.slot === "full" || q.slot === "outer")) return false; g.sleeve = (g.sleeve ?? 1) > 0.5 ? 0.35 : 1; return true; },
  // a shirt worn long, or tucked in
  (r, o) => { const g = r.garments.find((q) => q.slot === "top" && !/blouse/i.test(q.what)); if (!g || r.garments.some((q) => q.slot === "full")) return false; const long = Math.max(0, ...o.garments.filter((q) => q.slot === "top").map(fallsTo)) < 0.2; /* (over shorts nobody wears a long one; and only a shirt that is called long hangs below the hip, body.ts) */ if (long && r.garments.some((q) => q.slot === "bottom" && q.length < 0.6)) return false; g.length = long ? 0.32 : 0; g.shape = long ? "loose" : "fitted"; g.what = `${long ? "long " : ""}${g.what.replace(/^long /, "")}`; return true; },
  MOUSTACHED,
  (r) => { const best = SPARE_TOPS.find((c) => colourGap(c, mainColour(r)) > 40); const g = r.garments.find((q) => q.color === mainColour(r)); if (!best || !g || inWords(g)) return false; g.color = best; return true; },
];
const SPARE_TOPS = ["#2f7f8f", "#c8443c", "#e0a32e", "#7b55a0"], GENTLE_WORDS = ["build", "height", "hair", "hair", "hair", "strength", "sleeves", "how the shirt is worn", "moustache", "colour"];
/** the other one seen from the other side, so that a change can also go the other way (when somebody else already stands on this side) */
const mirror = (o: Recipe, r: Recipe): Recipe => ({ ...o, height: r.height >= o.height ? r.height * 1.01 : r.height * 0.99, heads: r.heads <= o.heads ? r.heads * 0.99 : r.heads * 1.01, torso: { ...o.torso, width: r.torso.width >= o.torso.width ? r.torso.width * 1.01 : r.torso.width * 0.99 }, legs: { ...o.legs, length: r.legs.length >= o.legs.length ? r.legs.length * 1.01 : r.legs.length * 0.99 } });
/**
 * Differing on three traits is enough for a check and not for an eye: a designer dresses every man in short hair, a shirt
 * and dark trousers. What the story leaves open is dealt out here, so that of two people of one sex also the crown, what
 * grows on the face, the light and dark of the clothes, the legs and the cut differ: seen from behind and as a shadow too.
 * `said` (what the story itself says of somebody) and their signature are never touched.
 */
const grown = (w: ReturnType<typeof whoIs>) => w.age === "adult" || w.age === "old";
const faceOf = (r: Recipe) => (r.face.beard.kind !== "none" && r.face.beard.kind !== "stubble" ? "beard" : r.face.moustache.kind !== "none" ? "moustache" : r.face.eyes.glasses ? "glasses" : "bare");
const lower = (r: Recipe) => r.garments.find((g) => g.slot === "bottom");
const TOPS = ["#efe2c4", "#2f6b4f", "#e0a32e", "#7b2f3b", "#3a3f58", "#5fa3b8", "#c8613c"], LEGS = ["#b9a37c", "#2c2f3a", "#4d6f96", "#6d6a45", "#8f9399", "#5a3d2e"];
const furthest = (list: readonly string[], from: readonly string[], skin: string) => list.map((c) => ({ c, d: Math.min(colourGap(c, skin) * 1.3, ...from.map((o) => colourGap(c, o))) })).sort((a, b) => b.d - a.d)[0];
function dealOut(done: ({ id: string; recipe: Recipe; said?: string; dressed?: "work" | "script" } & CastWords)[], style: BodyStyle, twins?: ReadonlySet<string>): string[][] {
  const out: string[][] = done.map(() => []), groups = new Map<string, number[]>();
  done.forEach((q, i) => { if (!isHuman(q.recipe)) return; const w = whoIs(q.recipe, q), k = `${w.sex}|${w.age === "child" || w.age === "toddler"}`; groups.set(k, [...(groups.get(k) ?? []), i]); });
  for (const [k, l] of groups) l.forEach((i, n) => {
    const q = done[i], first = l.slice(0, n).filter((j) => !twins?.has(`${done[j].id}|${q.id}`) && !twins?.has(`${q.id}|${done[j].id}`)), before = first.map((j) => done[j].recipe); if (!before.length) return;
    // (a deal that brings two outlines closer than they were is dealt again without its hair or its cut)
    const words = { age: q.age, gender: q.gender }, near = (x: Recipe) => before.map((o, j) => compareRecipes(o, x, style, [done[first[j]], words]).ok), had0 = near(repairRecipe(q.recipe).recipe);
    for (const skip of ["", "cut", "hair", "hair cut", "hair cut face"]) { const d = deal(q, before, k, n, skip), now = near(d.recipe); if (skip !== "hair cut face" && now.some((ok, j) => !ok && had0[j])) continue; q.recipe = d.recipe; out[i] = d.did; break; }
  });
  return out;
}
function deal(q: { recipe: Recipe; said?: string; dressed?: "work" | "script" } & CastWords, before: readonly Recipe[], k: string, n: number, skip: string): { recipe: Recipe; did: string[] } {
    const did: string[] = [], r = copy(q.recipe), w = whoIs(r, q), man = w.sex === "m", said = `${q.said ?? ""} ${r.signature.what}`, open = (re: RegExp) => !re.test(said);
    if (!/hair/.test(skip) && !r.garments.some((g) => g.slot === "head") && r.signature.at !== "top" && r.hair.style !== "none" && open(/hair|bald|braid|bun\b|curl|locs|চুল|টাক|খোঁপা|বেণী/i) && before.some((o) => topOf(o) === topOf(r))) {
      const list = (man ? [...(w.age === "teen" ? ["curly", "spiky", "short"] : w.age === "old" ? ["fringe-bald", "short", "curly"] : k.endsWith("true") ? ["spiky", "curly", "short"] : r.seed % 2 ? ["curly", "spiky", "short"] : ["spiky", "curly", "short"])] : ["bun", "long", "braid", "bob", "ponytail", "curly"]) as Recipe["hair"]["style"][];
      const to = list.find((s) => { const t = copy(r); t.hair.style = s; return !before.some((o) => topOf(o) === topOf(t)); }); if (to) { r.hair.style = to; did.push("hair"); }
    }
    // (a head of curls has to stand out from the head, or from behind it is short hair again)
    if (/^(?:curly|spiky|mop)$/.test(r.hair.style)) r.hair.volume = Math.max(r.hair.volume, 1.4);
    if (!/face/.test(skip) && man && !k.endsWith("true") && r.signature.at !== "face" && open(/beard|moustache|mustache|shave|glasses|spectacles|দাড়ি|দাড়ি|গোঁফ|চশমা/i) && before.some((o) => faceOf(o) === faceOf(r))) {
      const to = (grown(w) ? [...(r.seed % 3 ? ["beard", "moustache"] : ["moustache", "beard"]), "glasses", "bare"] : ["glasses", "beard", "bare"]).find((f) => !before.some((o) => faceOf(o) === f));
      if (to && to !== faceOf(r)) { if (to === "moustache") r.face.moustache.kind = "thick"; if (to === "beard") r.face.beard = { ...r.face.beard, kind: grown(w) ? "full" : "short" }; if (to === "glasses") r.face.eyes.glasses = "round"; if (to === "bare") { r.face.beard.kind = "none"; r.face.moustache.kind = "none"; } did.push("face"); }
    }
    const plain = q.dressed !== "work" && r.garments.every((g) => !/uniform|suit|sari|saree|apron|coat|overall|robe|costume|jersey|armou?r/i.test(g.what)), upper = r.garments.find((g) => g.slot === "top"), legs = lower(r);
    if (plain && !q.dressed && upper && !r.garments.some((g) => g.slot === "full" || g.slot === "outer") && open(/shirt|panjabi|kurta|vest|jacket|dress|kameez|শার্ট|পাঞ্জাবি|গেঞ্জি|জামা/i)) {
      // light beside dark: two strong colours of one depth are one grey in lamp light
      const had = before.map(mainColour), best = furthest(TOPS, had, r.colors.skin); if (Math.min(...had.map((c) => colourGap(c, upper.color))) < 40 && best.d > 40 && n > 1 && !inWords(upper)) { upper.color = best.c; did.push("colour"); }
      const cut = (x: Recipe) => { const g = x.garments.find((v) => v.slot === "top"); return x.garments.some((v) => v.slot === "outer") ? "open" : !g ? "" : fallsTo(g) >= 0.2 ? "long" : (g.sleeve ?? (/t-shirt|half|short-sleeve/i.test(g.what) ? 0.35 : 1)) < 0.6 ? "half" : "whole"; };
      if (man && !/cut/.test(skip) && before.some((o) => cut(o) === cut(r))) { const to = ["half", "whole", "long", "open"].find((c) => !before.some((o) => cut(o) === c) && (c !== "long" || !legs || legs.length > 0.6)); if (to === "half") upper.sleeve = 0.35; if (to === "whole") upper.sleeve = 1; if (to === "long") { upper.length = 0.34; upper.shape = "loose"; upper.what = `long ${upper.what.replace(/^long /, "")}`; } if (to === "open" && r.garments.length < 6) r.garments.push({ ...copy(r).garments[r.garments.indexOf(upper)], what: "open waistcoat", slot: "outer", shape: "loose", sleeve: 0, length: 0.04, color: furthest(["#3a3f58", "#6b4a35", "#8c8f74"], [upper.color], r.colors.skin).c } as Recipe["garments"][number]); if (to) did.push("cut"); }
    }
    if (plain && legs && !inWords(legs) && open(/trousers|pants|jeans|lungi|shorts|skirt|লুঙ্গি|প্যান্ট/i)) { const had = before.flatMap((o) => lower(o)?.color ?? []), best = had.length ? furthest(LEGS, [...had, upper?.color ?? "#808080"], r.colors.skin) : null; if (best && Math.min(...had.map((c) => colourGap(c, legs.color))) < 30 && best.d > 12) { legs.color = best.c; did.push("trousers"); } }
  return { recipe: repairRecipe(r).recipe, did };
}
export type Apart = { recipe: Recipe; /** what was changed to tell it from the others, in plain words, if anything */ changed: string[] };
/**
 * A whole cast put right and told apart: each recipe repaired, then each later character changed (never its signature)
 * until it stands off everybody before it, then no two in one main colour. `known` are characters it must not look
 * like either: the customer's from earlier reels. `twins`: pairs the story wants alike, as "a|b".
 */
export function castApart(cast: readonly ({ id: string; recipe: Recipe; /** what the story itself says of how they look */ said?: string; /** in the clothes of their work: left alone; in those the script names: only what it leaves open changes */ dressed?: "work" | "script" } & CastWords)[], o: { known?: readonly Recipe[]; twins?: ReadonlySet<string>; /** the style that draws them, for a reel of the new bodies */ style?: BodyStyle } = {}): Map<string, Apart> {
  const out = new Map<string, Apart>(), done: ({ id: string; recipe: Recipe; said?: string; dressed?: "work" | "script" } & CastWords)[] = [];
  for (const { id, recipe, age, gender, said, dressed } of cast) {
    let r = repairRecipe(recipe).recipe; const changed: string[] = [], real = Boolean(o.style) && isHuman(r), steps = !real ? CHANGES : whoIs(r, { age, gender }).sex === "f" ? GENTLE.filter((c) => c !== MOUSTACHED) : GENTLE;
    const others = [...(o.known ?? []).map((q): { id: string; recipe: Recipe } & CastWords => ({ id: "", recipe: q })), ...done].filter((q) => !o.twins?.has(`${q.id}|${id}`) && !o.twins?.has(`${id}|${q.id}`));
    // how far it still is from being told apart, over everybody; the change that helps most is made first
    const worst = (x: Recipe) => { let w = { score: 0, of: null as Recipe | null }, all = 0; for (const q of others) { const d = compareRecipes(q.recipe, x, o.style, [q, { age, gender }]); if (d.ok) continue; const s = Math.max(0, MIN_TRAITS - d.traits.length) + Math.max(0, (d.overlap ?? 0) - (real && isHuman(q.recipe) ? realLimit(d.traits.length) : MAX_OVERLAP)) * 8 + 0.01; all += s; if (s > w.score) w = { score: s, of: q.recipe }; } return real ? { ...w, score: all } : w; };
    const seen = new Set([JSON.stringify(r)]); let now = worst(r), top = { r, now, n: 0 }; const left = steps.map((c, i) => ({ c, i }));
    for (let k = 0; k < (real ? 14 : 10) && now.of; k++) {
      if (!left.length || k === 6) left.splice(0, 9, ...steps.map((c, i) => ({ c, i })));
      const tries = (real ? steps.map((c, i) => ({ c, i })) : left).flatMap((q) => { return [now.of!, mirror(now.of!, r)].flatMap((of) => { const t = copy(r); if (!q.c(t, of)) return []; const fixed = repairRecipe(t).recipe; return [{ q, t: fixed, w: worst(fixed) }]; }); }).sort((x, y) => x.w.score - y.w.score || x.q.i - y.q.i);
      // (small steps can get stuck: a real cast may take one that does not help at once, never back to where it was)
      const best = real ? tries.find((q) => !seen.has(JSON.stringify(q.t))) : tries[0]; if (!best) break; if (real) seen.add(JSON.stringify(best.t)); r = best.t; now = best.w; if (!real) left.splice(left.indexOf(best.q), 1); const word = real ? GENTLE_WORDS[GENTLE.indexOf(best.q.c)] : ["build", "height", "head size", "legs", "posture", "hair", "size and head shape"][best.q.i]; if (!changed.includes(word)) changed.push(word);
      if (now.score < top.now.score) top = { r, now, n: changed.length };
    }
    if (real) { r = top.r; changed.length = top.n; }
    done.push({ id, recipe: r, age, gender, said, dressed }); out.set(id, { recipe: r, changed });
  }
  if (o.style) dealOut(done, o.style, o.twins).forEach((l, i) => { const a = out.get(done[i].id)!; for (const w of l) if (!a.changed.includes(w)) a.changed.push(w); });
  const painted = coloursApart(done.map((q) => q.recipe)); done.forEach((q, i) => { out.get(q.id)!.recipe = painted[i]; });
  return out;
}
