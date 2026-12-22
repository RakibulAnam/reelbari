import { bodyOf } from "./body";
import { clamp } from "./math";
import { coloursApart, repairRecipe } from "./repair";
import type { Recipe } from "./schema";
import { solve } from "./solve";
import { boundsOf, covers, groupsOf } from "./view";

/**
 * The difference check (docs/CHARACTER_SYSTEM.md, section 5): two leads must differ on at least 3 of these traits, and
 * their outlines, scaled to one height, must not overlap by more than about 0.75. Colour, skin and face swaps never
 * count alone.
 */
export const TRAITS = ["plan", "height", "heads", "torso", "posture", "outline", "signature"] as const;
export type Trait = (typeof TRAITS)[number];
export const MIN_TRAITS = 3, MAX_OVERLAP = 0.75;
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

export function compareRecipes(a: Recipe, b: Recipe): Difference {
  if (a === b) return { traits: [], overlap: 1, ok: false };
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
export function tooAlike(cast: readonly { id: string; recipe: Recipe }[]): { a: string; b: string; difference: Difference }[] {
  return cast.flatMap((x, i) => cast.slice(i + 1).flatMap((y) => { const difference = compareRecipes(x.recipe, y.recipe); return difference.ok ? [] : [{ a: x.id, b: y.id, difference }]; }));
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
/** the other one seen from the other side, so that a change can also go the other way (when somebody else already stands on this side) */
const mirror = (o: Recipe, r: Recipe): Recipe => ({ ...o, height: r.height >= o.height ? r.height * 1.01 : r.height * 0.99, heads: r.heads <= o.heads ? r.heads * 0.99 : r.heads * 1.01, torso: { ...o.torso, width: r.torso.width >= o.torso.width ? r.torso.width * 1.01 : r.torso.width * 0.99 }, legs: { ...o.legs, length: r.legs.length >= o.legs.length ? r.legs.length * 1.01 : r.legs.length * 0.99 } });
export type Apart = { recipe: Recipe; /** what was changed to tell it from the others, in plain words, if anything */ changed: string[] };
/**
 * A whole cast put right and told apart: each recipe repaired, then each later character changed (never its signature)
 * until it stands off everybody before it, then no two in one main colour. `known` are characters it must not look
 * like either: the customer's from earlier reels. `twins`: pairs the story wants alike, as "a|b".
 */
export function castApart(cast: readonly { id: string; recipe: Recipe }[], o: { known?: readonly Recipe[]; twins?: ReadonlySet<string> } = {}): Map<string, Apart> {
  const out = new Map<string, Apart>(), done: { id: string; recipe: Recipe }[] = [];
  for (const { id, recipe } of cast) {
    let r = repairRecipe(recipe).recipe; const changed: string[] = [];
    const others = [...(o.known ?? []).map((q) => ({ id: "", recipe: q })), ...done].filter((q) => !o.twins?.has(`${q.id}|${id}`) && !o.twins?.has(`${id}|${q.id}`));
    // how far it still is from being told apart, over everybody; the change that helps most is made first
    const worst = (x: Recipe) => { let w = { score: 0, of: null as Recipe | null }; for (const q of others) { const d = compareRecipes(q.recipe, x); if (d.ok) continue; const s = Math.max(0, MIN_TRAITS - d.traits.length) + Math.max(0, (d.overlap ?? 0) - MAX_OVERLAP) * 8 + 0.01; if (s > w.score) w = { score: s, of: q.recipe }; } return w; };
    let now = worst(r); const left = CHANGES.map((c, i) => ({ c, i }));
    for (let k = 0; k < 10 && now.of; k++) {
      if (!left.length || k === 6) left.splice(0, 9, ...CHANGES.map((c, i) => ({ c, i })));
      const tries = left.flatMap((q) => { return [now.of!, mirror(now.of!, r)].flatMap((of) => { const t = copy(r); if (!q.c(t, of)) return []; const fixed = repairRecipe(t).recipe; return [{ q, t: fixed, w: worst(fixed) }]; }); }).sort((x, y) => x.w.score - y.w.score || x.q.i - y.q.i);
      if (!tries.length) break; const best = tries[0]; r = best.t; now = best.w; left.splice(left.indexOf(best.q), 1); const word = ["build", "height", "head size", "legs", "posture", "hair", "size and head shape"][best.q.i]; if (!changed.includes(word)) changed.push(word);
    }
    done.push({ id, recipe: r }); out.set(id, { recipe: r, changed });
  }
  const painted = coloursApart(done.map((q) => q.recipe)); done.forEach((q, i) => { out.get(q.id)!.recipe = painted[i]; });
  return out;
}
