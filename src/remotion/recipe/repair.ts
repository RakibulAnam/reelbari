import { bodyOf, faceOnBody, isLevel, type Body } from "./body";
import { clothOn, colourGap } from "./dress";
import { faceMarks } from "./face";
import { clamp, hashOf } from "./math";
import { readRecipe, type Garment, type Recipe, type RecipeSolid } from "./schema";
import { solve, type Frame } from "./solve";
import { covers, groupsOf, project, viewOf, type View } from "./view";

/**
 * The repair pass (docs/CHARACTER_SYSTEM.md, step 4): a recipe is put right in code before anybody draws it. Parts snap
 * to the surface they belong to, faces come to the front, bodies stand on the ground, skirts and coats are limited,
 * nothing covers a face or a hand. The AI is asked again only when `failed` says why.
 */
export type RecipeFix = {
  /** which field ("garments.1.flare") and what was done to it, in plain words */
  path: string; what: string;
};
export type Repaired = { recipe: Recipe; fixes: RecipeFix[]; /** what code cannot put right, told back to the designer */ failed: string[] };

// ───────────── colours ─────────────
const rgb = (c: string): [number, number, number] => { const v = parseInt(c.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
const hexOf = (v: readonly number[]) => `#${v.map((q) => Math.round(clamp(q, 0, 255)).toString(16).padStart(2, "0")).join("")}`;
export { colourGap } from "./dress";
const lum = (c: string) => { const [r, g, b] = rgb(c); return (0.3 * r + 0.59 * g + 0.11 * b) / 255; };
const toward = (c: string, to: string, k: number) => { const a = rgb(c), b = rgb(to); return hexOf(a.map((v, i) => v + (b[i] - v) * k)); };

const copy = (r: Recipe): Recipe => JSON.parse(JSON.stringify(r)) as Recipe;
/** a person or something dressed like one: it gets clothes when the designer forgot them */
const isPerson = (r: Recipe) => r.plan === "biped" && r.head.ears.kind === "human" && !["snout", "beak", "trunk"].includes(r.face.nose.kind) && r.face.eyes.kind !== "one";
/** the skins people have, and the words that say it is not a person after all */
const HUMAN = ["#f1c9a5", "#e0ac7e", "#c98d5e", "#a86f45", "#8a5636", "#6b4028", "#4a2c1c"];
const BEAST = /\b(tiger|lion|fox|wolf|jackal|cat|dog|bear|mouse|rat|monkey|cow|bull|goat|rabbit|deer|horse|donkey|pig|elephant|leopard|squirrel|animal|elf|fairy|goblin|demon|jinn|werewolf|bat|owl)\b/i;
const ANIMAL = new Set(["quadruped", "bird", "many-legged", "serpent", "winged", "blob", "object", "machine"]);

/** is any of a face's marks behind something that is not the face? (seen from where a flat style sees it) */
export function hiddenFace(f: Frame, v: View = viewOf(f)): { what: "eyes" | "mouth"; by: string; of?: { list: string; i: number } }[] {
  const gs = groupsOf(f, v), i = gs.findIndex((g) => g.name === (f.body.head.onBody ? "torso" : "head")), out: { what: "eyes" | "mouth"; by: string; of?: { list: string; i: number } }[] = [], hz = project(f.bones.head.p, v).z;
  const marks = faceMarks(f), spots: ["eyes" | "mouth", [number, number, number]][] = [];
  const m = marks.find((q) => q.what === "mouth"); if (m) spots.push(["mouth", m.c]);
  for (const q of marks) if (q.what === "pupil" || q.what === "visor") { const s = project([q.c[0] + q.n[0], q.c[1] + q.n[1], q.c[2] + q.n[2]], v).z - project(q.c, v).z; if (s > 0.12) spots.push(["eyes", q.c]); }
  for (const [what, at] of spots) {
    const s = project(at, v);
    for (const p of gs[i]?.pieces ?? []) if (!p.behind && ["hat", "worn", "extra", "held", "garment"].includes(p.part.what) && p.z > Math.max(hz, s.z - f.body.head.h * 0.12) && covers(p, s.x, s.y)) out.push({ what, by: p.part.id, of: p.part.of });
    for (const g of gs.slice(i + 1)) for (const p of g.pieces) if (p.part.what !== "head" && covers(p, s.x, s.y)) out.push({ what, by: p.part.id, of: p.part.of });
  }
  return out;
}

/** "one arm only", "lost his left arm", "three-eyed": what the words say of somebody's limbs and eyes */
function missing(says: string): { arms?: 0 | 1; eyes?: 1 | 3 } {
  const s = says.toLowerCase(), arms = /\b(?:armless|no arms|without arms)\b|হাত নেই/.test(s) ? 0 : /\b(?:one|single)[- ]armed\b|\b(?:only one|just one|a single|with one) arm\b|\bone arm(?: only|(?= is missing| missing| gone)|(?=[,.;]|$))|\b(?:lost|missing|without) (?:an?|one|his|her|its|the) (?:left |right )?arm\b|\b(?:left|right|other|one) arm (?:is )?(?:missing|gone|torn off)\b|এক ?(?:হাতওয়ালা|হাত কাটা)|একটা(?:ই)? হাত/.test(s) ? 1 : undefined;
  const eyes = /\bthree[- ]eye(?:d|s)\b|\bthree (?:\w+ )?eyes\b|তিন ?চোখ/.test(s) ? 3 : /\bone[- ]eyed\b|\b(?:only )?one (?:big |huge |round |large )*eye\b|\bcyclops\b/.test(s) ? 1 : undefined;
  return { ...(arms === undefined ? {} : { arms }), ...(eyes ? { eyes } : {}) };
}
const cache = new Map<string, Repaired>();
/** Puts one recipe right. The same recipe always comes back the same; one that was right comes back as it was. Never throws. */
export function repairRecipe(input: Recipe): Repaired {
  // a body folded for a style is made by code at read time: there is nothing to put right in it, and nothing to store
  if (input.build) return { recipe: input, fixes: [], failed: [] };
  const key = JSON.stringify(input), had = cache.get(key); if (had) return had;
  let out: Repaired; try { out = repair(input); } catch (e) { out = { recipe: input, fixes: [], failed: [`it could not be built: ${e instanceof Error ? e.message : String(e)}`] }; }
  if (cache.size > 300) cache.clear(); cache.set(key, out); return out;
}
function repair(input: Recipe): Repaired {
  const r = copy(input), fixes: RecipeFix[] = [], failed: string[] = [];
  const fix = (path: string, what: string) => { fixes.push({ path, what }); };
  /** keeps a number between two others, and says so */
  const keep = <K extends string>(o: Record<K, number>, k: K, lo: number, hi: number, path: string, why: string) => { const v = clamp(o[k], lo, Math.max(lo, hi)); if (Math.abs(v - o[k]) > 1e-6) { o[k] = v; fix(path, why); } };
  if (!r.seed) r.seed = hashOf(key0(r)) || 1;
  const level = isLevel(r), onBody = faceOnBody(r), two = r.plan === "biped" || (r.plan === "mix" && !level);

  // ears on top of the head are an animal's: a designer who writes "round" ears for a barber means a barber's ears
  if (r.plan === "biped" && ["pointed", "round", "floppy", "big"].includes(r.head.ears.kind) && !["snout", "beak", "trunk"].includes(r.face.nose.kind) && !r.extras.some((e) => ["tail", "horns", "mane"].includes(e.kind)) && HUMAN.some((c) => colourGap(c, r.colors.skin) < 20) && !BEAST.test(`${r.says} ${r.signature.what}`)) { const jug = r.head.ears.kind === "big"; r.head.ears.kind = "human"; r.head.ears.size = clamp(r.head.ears.size * (jug ? 1.4 : 1), 0.6, 1.7); fix("head.ears", "a person's ears, at the sides of the head"); }

  // ───── what the words say is missing, or is there once more ─────
  const lack = missing(r.says); if (lack.arms !== undefined && r.arms.kind !== "none" && r.arms.count !== lack.arms) { r.arms.count = lack.arms; fix("arms.count", `the words say ${lack.arms ? "one arm" : "no arms"}`); }
  if (lack.eyes === 3 && r.face.eyes.count !== 3 && !["one", "visor", "none"].includes(r.face.eyes.kind)) { r.face.eyes.count = 3; fix("face.eyes", "the words say three eyes"); }
  if (lack.eyes === 1 && r.plan !== "biped" || lack.eyes === 1 && r.head.ears.kind === "none") { if (r.face.eyes.kind !== "one" && r.face.eyes.kind !== "visor") { r.face.eyes.kind = "one"; fix("face.eyes", "the words say one eye"); } }
  // ───── the right number of limbs for the plan ─────
  if (r.plan === "quadruped" || (r.plan === "winged" && r.legs.count >= 3)) { if (r.legs.count !== 4 || r.legs.kind === "none") { r.legs.count = 4; if (r.legs.kind === "none") r.legs.kind = "paw"; fix("legs", "a four-legged body stands on four legs"); } if (r.legs.kind === "leg") r.legs.kind = "paw"; if (r.arms.count && r.arms.kind !== "wing") { r.arms.kind = "none"; r.arms.count = 0; fix("arms", "a four-legged body has no arms: it holds things with its mouth"); } }
  if (r.plan === "bird" && r.legs.count !== 2) { r.legs.count = 2; r.legs.kind = "bird"; fix("legs", "a bird stands on two legs"); }
  if (r.plan === "many-legged" && r.legs.count < 6) { r.legs.count = 6; if (r.legs.kind === "none") r.legs.kind = "peg"; fix("legs", "an insect stands on six legs or more"); }
  if (r.plan === "biped") { if (r.legs.count !== 2 && r.legs.kind !== "none") { r.legs.count = 2; fix("legs.count", "it walks on two legs"); } if (r.arms.count > 4) { r.arms.count = 4; fix("arms.count", "at most four arms"); } if (r.arms.count % 2 && r.arms.count > 1) r.arms.count--; }
  if (r.arms.kind !== "none" && r.arms.count === 0) r.arms.kind = "none";
  if (r.legs.kind !== "none" && r.legs.count === 0) r.legs.kind = "none";

  // ───── lengths that add up ─────
  keep(r, "heads", onBody ? 1 : level ? 1.6 : 1.8, 8, "heads", "a head that fits its body");
  if (two || r.plan === "machine") {
    const head = 1 / r.heads, legs = r.legs.kind === "none" ? 0 : r.legs.length, room = 0.84 - head, want = legs + r.torso.neck;
    if (want > room && want > 0) { const k = Math.max(0.15, room) / want; r.legs.length *= k; r.torso.neck *= k; fix("legs.length", "shorter, so that a body fits between the head and the legs"); }
    if (r.plan === "biped") keep(r.torso, "width", 0.1, 0.85, "torso.width", "a body that still has a shape");
    keep(r.torso, "depth", r.torso.width * 0.45, Math.max(0.2, r.torso.width * 1.3), "torso.depth", "as deep as a body that wide");
  }
  if (r.torso.length) { if (level) keep(r.torso, "length", 0.6, 2.2, "torso.length", "a body its legs can carry"); else if (r.plan === "serpent") keep(r.torso, "length", 1, 4.5, "torso.length", "a length the picture can hold"); }
  if (level) { keep(r.torso, "width", 0.16, 0.95, "torso.width", "a body its legs can carry"); keep(r.torso, "depth", 0.18, 0.95, "torso.depth", "a body its legs can carry"); keep(r.legs, "length", 0.12, 0.62, "legs.length", "legs that carry it"); }
  if (r.legs.kind !== "none") { keep(r.legs, "thick", 0.008, Math.max(0.03, Math.min(r.legs.length * 0.95, r.torso.width * (level ? 0.3 : 0.42))), "legs.thick", "two legs that fit under the body side by side"); keep(r.legs, "foot", 0.5, 2.2, "legs.foot", "feet it can walk on"); }
  if (r.arms.kind !== "none") { keep(r.arms, "thick", 0.008, Math.max(0.03, Math.min(r.arms.length * 0.3, 0.16)), "arms.thick", "an arm that can bend"); keep(r.arms, "hand", 0.5, 2, "arms.hand", "hands that can hold"); }

  // ───── the face ─────
  const F = r.face;
  if (F.eyes.kind === "none") { F.eyes.kind = "dot"; fix("face.eyes", "somebody who acts has eyes"); }
  keep(F.eyes, "size", 0.06, F.eyes.kind === "one" ? 0.55 : 0.36, "face.eyes.size", "eyes that fit the face"); keep(F.eyes, "y", -0.25, 0.5, "face.eyes.y", "eyes on the front of the head");
  if (F.eyes.lid > 0.75) { F.eyes.lid = 0.6; fix("face.eyes.lid", "eyes that are open enough to act"); }
  if (F.nose.kind !== "none" && F.nose.kind !== "trunk" && F.nose.y > F.eyes.y - 0.12) { F.nose.y = Math.max(-0.5, F.eyes.y - 0.22); fix("face.nose.y", "the nose under the eyes"); }
  if (["button", "small", "wide", "hook", "long"].includes(F.nose.kind)) keep(F.nose, "size", 0.06, F.nose.kind === "long" ? 0.45 : 0.42, "face.nose.size", "a nose that leaves the eyes and the mouth free");
  if (F.nose.kind === "beak" && !level) keep(F.nose, "size", 0.15, r.plan === "bird" ? 1.8 : 0.7, "face.nose.size", "a beak it can carry");
  if (F.mouth.y > F.nose.y - 0.18 && !["beak", "snout"].includes(F.nose.kind)) { F.mouth.y = Math.max(-0.85, F.nose.y - 0.3); fix("face.mouth.y", "the mouth under the nose"); }
  if (F.mouth.kind === "none" && ["none", "stubble"].includes(F.beard.kind) && F.nose.kind !== "beak") { F.mouth.kind = "line"; fix("face.mouth", "somebody who speaks has a mouth"); }
  if (F.beard.length > 1.2 && F.beard.kind !== "long") F.beard.length = 1.2;
  // a head of hair is a person's: an animal has its mane or its crest
  if (ANIMAL.has(r.plan) && ["short", "crop", "mop", "side-part"].includes(r.hair.style)) r.hair.style = "none";
  if ((level || r.plan === "bird" || r.plan === "serpent") && r.head.ears.kind === "human") r.head.ears.kind = r.plan === "quadruped" || r.plan === "winged" ? "round" : "none";
  if (level && F.nose.kind === "button") F.nose.kind = "snout";

  // ───── clothes ─────
  const covered = (g: Garment) => ["top", "full"].includes(g.slot) || (g.slot === "outer" && g.shape !== "cape");
  if (isPerson(r)) {
    if (!r.garments.some(covered)) { r.garments.unshift(garment({ what: "plain shirt", slot: "top", shape: "fitted", color: pickColour(r, "#c9762f"), length: 0 })); fix("garments", "a shirt: nobody goes on stage undressed"); }
    if (!r.garments.some((g) => g.slot === "bottom" || g.slot === "full" || (g.slot === "outer" && g.shape !== "cape" && g.length > 0.6))) { r.garments.push(garment({ what: "plain trousers", slot: "bottom", shape: "fitted", color: "#3b4256", length: 0.95 })); fix("garments", "trousers under the shirt"); }
  }
  const seen = new Set<string>();
  r.garments = r.garments.filter((g) => { const one = ["bottom", "full", "outer", "head", "face", "feet", "hands"].includes(g.slot) ? g.slot : `${g.slot}:${g.what}`; if (seen.has(one)) { fix("garments", `one ${g.slot} at a time: "${g.what}" left out`); return false; } seen.add(one); return true; });
  for (const g of r.garments) if (g.slot === "head" && /\b(?:cloth|shawl|kerchief|ghomta|sari|saree|anchal)\b/i.test(g.what) && !/turban|band|cap|hat/i.test(g.what)) { g.what = "veil"; g.shape = "wrap"; fix("garments", "a cloth over the head is a veil, not a cap"); }
  if (r.garments.some((g) => g.slot === "head" && /hijab|veil|headscarf|hood/i.test(g.what))) r.hair.style = "none"; // it is all under the cloth
  r.garments.forEach((g, i) => {
    const at = `garments.${i}`;
    keep(g, "flare", 0, g.slot === "head" ? 1.2 : 1, `${at}.flare`, "no wider than it can walk in"); // the hem stays under about one and a half times the body
    if (["full", "bottom"].includes(g.slot)) keep(g, "length", g.slot === "bottom" ? 0.25 : 0.3, 0.95, `${at}.length`, "the feet can be seen under it");
    if (g.slot === "outer") keep(g, "length", 0, g.shape === "cape" ? 0.9 : 0.82, `${at}.length`, "a coat that leaves the feet free");
    // cloth of the body's own colour makes a body with nothing on
    if (!["head", "waist", "neck"].includes(g.slot) && colourGap(g.color, r.colors.skin) < 17 && !inWords(g)) { g.color = clothOn(r.colors.skin, g.color); fix(`${at}.color`, "a colour that stands off the skin"); }
    g.parts = solids(g.parts, 1.7, 1.2, `${at}.parts`, fix);
  });
  const top = r.garments.find(covered), low = r.garments.find((g) => g.slot === "bottom");
  if (top && low && !/\b(?:suit|uniform|pyjamas?|pajamas?|overalls|tracksuit)\b/i.test(low.what) && colourGap(top.color, low.color) < 9) { low.color = toward(low.color, lum(low.color) > 0.45 ? "#1f2a44" : "#e8dcc0", 0.4); fix("garments", "the two halves told apart"); }

  // ───── what it carries, what grows on it ─────
  let hands = 0; const canHold = r.arms.kind !== "none" ? Math.min(2, r.arms.count) : 1;
  r.carried = r.carried.filter((c, i) => {
    if (["face", "head", "top", "neck", "chest", "belly", "feet"].includes(c.at)) { c.at = "grasper"; fix(`carried.${i}.at`, "held in the hand, not over the face"); }
    if (c.at === "mouth" && r.arms.kind !== "none") { c.at = "grasper"; fix(`carried.${i}.at`, "it has hands to hold it"); }
    if (c.at.startsWith("grasper")) { if (hands >= canHold) { fix(`carried.${i}`, `no free hand for "${c.what}"`); return false; } c.at = hands++ ? "grasper2" : "grasper"; }
    const tall = /cane|staff|stick|broom|pole|spear|lathi|oar|umbrella|flag/i.test(c.what); keep(c, "size", 0.06, c.at === "back" ? 0.46 : tall ? (/umbrella|flag|pole/i.test(c.what) || r.plan !== "biped" ? 0.85 : clamp(0.97 - 1 / r.heads - r.torso.neck, 0.45, 0.85)) : c.at === "waist" ? 0.2 : SMALL.test(c.what) ? 0.15 : /bag|basket|case|bucket|sack|lantern/i.test(c.what) ? 0.3 : 0.24, `carried.${i}.size`, "a size it can carry without hiding behind it");
    c.parts = solids(c.parts, 1.5, 1.5, `carried.${i}.parts`, fix); return true;
  });
  const MOST: Record<string, number> = { horns: 0.36, tail: 0.95, trunk: 0.7, crest: 0.3, antenna: 0.32, wings: 0.95, tusks: 0.3, spikes: 0.16, spout: 0.6, handle: 0.7, halo: 0.3, mane: 0.4, fins: 0.4, shell: 0.6, lid: 0.5, wheel: 0.4, other: 0.4 };
  r.extras.forEach((e, i) => { keep(e, "size", e.kind === "tail" ? 0.1 : e.kind === "trunk" ? 0.25 : 0.03, MOST[e.kind], `extras.${i}.size`, "a size that does not hide the character"); e.parts = solids(e.parts, e.at === "face" ? 0.9 : 1.6, e.at === "face" ? 0.3 : 1.3, `extras.${i}.parts`, fix); });
  if (r.extras.some((e) => e.kind === "trunk")) F.nose.kind = "trunk";
  r.form = solids(r.form, 1, 1.1, "form", fix);
  if (r.form.length) { // the solids fill the body's own box, feet to head
    const hi = Math.max(...r.form.map((s) => s.at[1] + s.size[1])), lo = Math.min(...r.form.map((s) => s.at[1] - s.size[1])), w = Math.max(...r.form.map((s) => Math.abs(s.at[0]) + s.size[0]));
    if (hi - lo < 1.6 || hi > 1.15 || lo < -1.15) { const k = 2 / Math.max(0.1, hi - lo), m = (hi + lo) / 2; for (const s of r.form) { s.at[1] = (s.at[1] - m) * k; s.size[1] *= k; } fix("form", "its shapes fill its whole height"); }
    if (w < 0.8 || w > 1.15) { for (const s of r.form) { s.at[0] /= w; s.size[0] /= w; } fix("form", "its shapes fill its whole width"); }
  }

  // ───── built once, and looked at: arms that reach, a face that shows ─────
  let b: Body = bodyOf(r);
  const arm = b.limbs.find((l) => l.use === "arm" && ["arm", "rod", "claw", "tentacle"].includes(l.kind));
  if (arm && b.form === "upright" && !b.head.onBody) {
    // a hand reaches its own mouth: to drink, to phone, to be shocked
    const sh = [arm.at[0], b.spine.hip + Number(arm.bone.slice(1)) * b.spine.seg + arm.at[1], arm.at[2]], m = [b.face.mouth.at[0], b.head.rest[1] + b.face.mouth.at[1], b.head.rest[2] + b.face.mouth.at[2]], need = Math.hypot(m[0] - sh[0], m[1] - sh[1], m[2] - sh[2]), has = arm.seg.reduce((x, y) => x + y, 0) + arm.end;
    if (has < need * 1.04) { r.arms.length = Math.min(0.75, r.arms.length + (need * 1.04 - has) / b.H); fix("arms.length", "long enough to reach its own mouth"); b = bodyOf(copy(r)); }
  }
  for (let turn = 0; turn < 4; turn++) {
    const f = solve(bodyOf(copy(r))), h = hiddenFace(f); if (!h.length) break;
    const o = h.find((q) => q.of)?.of; if (!o) { if (turn === 0) failed.push(`its ${h[0].what} are behind its own ${h[0].by.replace(/\d+$/, "")}: move them to the front`); break; }
    if (o.list === "garments") { const g = r.garments[o.i]; if (g.parts.length) g.parts = []; else r.garments.splice(o.i, 1); fix(`garments.${o.i}`, `"${g.what}" no longer covers the face`); }
    else if (o.list === "extras") { const e = r.extras[o.i]; if (e.parts.length && e.kind !== "other") e.parts = []; else r.extras.splice(o.i, 1); fix(`extras.${o.i}`, `"${e.what || e.kind}" no longer covers the face`); }
    else { const c = r.carried[o.i]; if (c.size > 0.2) c.size *= 0.6; else r.carried.splice(o.i, 1); fix(`carried.${o.i}`, `"${c.what}" no longer covers the face`); }
  }
  return { recipe: r, fixes, failed };
}
const key0 = (r: Recipe) => JSON.stringify({ ...r, seed: 0 });
const garment = (g: Partial<Garment>): Garment => readRecipe({ garments: [g] })!.garments[0];
const pickColour = (r: Recipe, def: string) => ["#c9762f", "#3f7fb5", "#4b8f5a", "#b8443f", "#7a5aa8"][r.seed % 5] ?? def;
/** things that fit in a fist, whatever size the designer gave them */
const SMALL = /cup|glass\b|mug|phone|mobile|torch|key|pen\b|pencil|coin|ring|letter|envelope|card|photo|egg\b|spoon|knife|whistle|watch|purse|wallet|toy|remote|bulb|flower|sweet|biscuit|note/i;
/** solids that ran away from what they sit on come back to it */
function solids(list: RecipeSolid[], reach: number, most: number, path: string, fix: (p: string, w: string) => void): RecipeSolid[] {
  let moved = false;
  const out = list.map((s) => { const size = s.size.map((v) => clamp(v, 0.02, most)) as RecipeSolid["size"], at = s.at.map((v) => clamp(v, -reach, reach)) as RecipeSolid["at"]; if (size.some((v, i) => v !== s.size[i]) || at.some((v, i) => v !== s.at[i])) moved = true; return { ...s, at, size }; });
  if (moved) fix(path, "its shapes sit on the body, at a size that fits it"); return out;
}

// ───────────── a whole cast ─────────────
/** the colour people know somebody by: the biggest garment, or the body itself */
export const mainColour = (r: Recipe): string => { const g = ["outer", "full", "top", "drape", "bottom"].flatMap((s) => r.garments.filter((q) => q.slot === s && (s !== "outer" || q.shape !== "cape"))); return g[0]?.color ?? r.colors.skin; };
const SPARE = ["#c8443c", "#2f7f8f", "#e0a32e", "#5b8a3c", "#7b55a0", "#d9743a", "#3f5fa8", "#b5487c", "#f0e2c4", "#6b4a34"];
/** a colour that is said ("a white suit") stays that colour: people are told apart by something else */
export const inWords = (g: { what: string }): boolean => /\b(?:white|black|red|blue|green|yellow|orange|purple|violet|pink|brown|gr[ae]y|gold(?:en)?|silver|cream|beige|maroon|navy|teal|turquoise|olive|khaki|saffron|indigo)\b|সাদা|কালো|লাল|নীল|সবুজ|হলুদ|কমলা|বেগুনি|গোলাপি|বাদামি|ধূসর|সোনালি/i.test(g.what);
/** no two of a cast wear the same main colour: the later one changes */
export function coloursApart(cast: readonly Recipe[]): Recipe[] {
  const out: Recipe[] = [];
  for (const r0 of cast) {
    let r = r0; const mine = mainColour(r), clash = out.some((o) => colourGap(mainColour(o), mine) < 16);
    const i = clash ? r.garments.findIndex((g) => g.color === mine && !inWords(g)) : -1;
    if (i >= 0) { const best = [...SPARE].map((c) => ({ c, d: Math.min(colourGap(c, r.colors.skin) * 1.4, ...out.map((o) => colourGap(mainColour(o), c))) })).sort((a, b) => b.d - a.d)[0]; r = copy(r); r.garments[i].color = best.c; }
    out.push(r);
  }
  return out;
}
