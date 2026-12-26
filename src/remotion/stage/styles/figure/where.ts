import { garmentOf } from "../../worn";
import type { Character, SceneTimeline } from "../../../schema";
import type { P3, Recipe } from "../../../recipe";
import { bodyOf, project, readRecipe, recipeOf, recipesOf, solve, unitPx, viewOf } from "./late";
import { BASE, FLOOR } from "../../catalog";
import { DEFAULT_CHAR, type ActorNow } from "../../play";
import { POSES } from "../../rig";
import { actingFor } from "./acting";
import { kitted } from "../../../sports/dress";

/**
 * Where the parts of a recipe's body are on the stage, for everything that is not drawing: the camera, the bubble, an
 * emote, a hand sent to somebody's cheek. The stage plans with its own rig; a granny half as tall has her head elsewhere.
 */
/** from the actor's spot, stage px, x as the picture has it */
type Pt = { x: number; y: number };
export type BodySpots = Record<"head" | "mouth" | "hand" | "handF" | "chest" | "belly" | "chin" | "back" | "hip" | "foot" | "top", Pt> & { /** the head's radius */ r: number; /** half as wide as the trunk or the head, as it is turned now */ half: number; /** round the whole body */ box: { l: number; r: number; t: number; b: number }; /** bending down to a hand (bow) */ bowed?: boolean };

const FEW = 60;
/** the puller or boatman of a ride nobody in the story drives (ride.ts aboard): a lungi, a vest and a gamcha, nobody in particular */
export const DRIVER = "@driver";
let crew: Recipe | undefined;
const driver = () => (crew ??= readRecipe({ seed: 7, says: "a rickshaw puller", height: 0.98, heads: 4.6, torso: { shape: "bean", width: 0.24, depth: 0.17 }, head: { shape: "round", jaw: 0.6 }, face: { moustache: { kind: "thick", width: 0.5 }, nose: { kind: "wide", size: 0.22 } }, hair: { style: "short", color: "#1f1612" }, colors: { skin: "#9a6440" }, garments: [{ what: "vest", slot: "top", shape: "fitted", color: "#f1ede2", sleeve: 0 }, { what: "lungi", slot: "bottom", shape: "wrap", color: "#3d7a5e", pattern: "checks", length: 0.62 }, { what: "gamcha", slot: "neck", shape: "loose", color: "#c8443c", color2: "#f3eee2", pattern: "checks", length: 0.35 }] }));
/** somebody a shot names and nobody designed: an ordinary person */
const strangers = new Map<string, Recipe>();
const stranger = (who: string) => { let r = strangers.get(who); if (!r) strangers.set(who, (r = recipeOf(DEFAULT_CHAR(who)))); return r; };
/** those two wear the style's proportions like the rest of the cast: a cast of one each, kept, so the bodies are made once */
const passers = new Map<string, Character[]>();
const passer = (t: Pick<SceneTimeline, "template">, who: string): Recipe | undefined => {
  let c = passers.get(who); if (!c) passers.set(who, (c = [{ ...DEFAULT_CHAR(who), age: "adult", gender: "male", recipe: who === DRIVER ? driver() : stranger(who) }]));
  try { return recipesOf({ characters: c, things: [], template: t.template }).get(who); } catch { return c[0].recipe ?? undefined; }
};
/** the recipe of somebody in this reel; none for a thing that is not alive */
export function recipeFor(t: Pick<SceneTimeline, "template" | "characters" | "things">, who: string): Recipe | undefined {
  if (who === DRIVER || !t.characters?.some((c) => c.id === who) && !t.things?.some((x) => x.id === who)) return passer(t, who);
  if (who === DRIVER) return driver();
  try { return recipesOf(t).get(who) ?? (t.things?.some((x) => x.id === who) ? undefined : stranger(who)); } catch { return undefined; }
}
/**
 * Somebody carried (on shoulders, on a back, in arms) is placed by a bind as a rig that floats at a hip height. A recipe's
 * body sits on its spot, so the spot goes up to the seat it was given.
 */
export function raised(a: ActorNow, on: boolean): ActorNow {
  if (!on || a.thingPx || a.pose.hip < 60) return a;
  const up = (a.pose.hip - 20) * a.scale;
  return { ...a, y: a.y - up, pose: { ...a.pose, hip: 20 }, /* (in somebody's arms: no shade of their own on the floor) */ aloft: true } as ActorNow;
}
export function spotsOf(a: ActorNow, recipe: Recipe, sec: number): BodySpots {
  const body = bodyOf(recipe), px = pxOf(a, recipe), f = solve(body, { ...actingFor({ recipe, a, sec }, body, px), bare: true }, sec), v = viewOf(f), j = f.joints;
  const at = (p: P3): Pt => { const q = project(p, v); return { x: q.x * px * a.face, y: q.y * px }; }, g = j.graspers;
  const head = at(j.head.at), r = Math.max(body.head.h, body.head.rx) * px;
  const c = Math.abs(Math.cos((v.yaw * Math.PI) / 180)), s = Math.abs(Math.sin((v.yaw * Math.PI) / 180)), turned = (rx: number, rz: number) => Math.hypot(rx * c, rz * s) * px;
  const arm = body.limbs.find((l) => l.use === "arm"), half = body.form === "upright" ? Math.max(...[0.1, 0.45, 0.8].map((u) => { const q = body.girth(u); return turned(q.rx, q.rz); }), turned(body.head.rx, body.head.rz), turned(Math.abs(arm?.at[0] ?? 0) + (arm?.r0 ?? 0) * 1.6, 0)) : (body.H * px) * 0.5;
  const box = { l: head.x - r, r: head.x + r, t: head.y - r, b: 6 }, take = (p: Pt, k: number) => { box.l = Math.min(box.l, p.x - k); box.r = Math.max(box.r, p.x + k); box.t = Math.min(box.t, p.y - k); };
  /* (a tail is looked at by its root: its tip may leave the picture, and makes nobody taller) */ for (const l of f.limbs) for (const p of l.limb.use === "tail" && l.limb.kind === "tail" && l.limb.id !== "tail99" ? l.points.slice(0, 3) : l.points) take(at(p), Math.max(l.limb.r1, l.limb.end) * px);
  for (let i = 0; i < body.spine.n; i++) take(at(f.bones[`s${i}`].p), (() => { const q = body.girth((i + 0.5) / body.spine.n); return turned(q.rx, q.rz); })());
  return { half, box, head, r, mouth: at(j.mouth.at), hand: at(g[0].at), handF: at((g[1] ?? g[0]).at), chest: at(f.bones[`s${body.spine.n - 1}`].p), belly: at(j.contacts.belly.at), chin: at(j.contacts.chin.at), back: at(j.back.at), hip: at(j.contacts.hip.at), foot: at(j.feet[0]?.at ?? j.seat.at), top: { x: head.x, y: head.y - r } };
}
const pxOf = (a: ActorNow, r: Recipe) => unitPx(a, bodyOf(r));
/** short legs that hang above the floor from a chair made for longer ones: the body sinks onto it until the feet nearly stand (a branch or a wall stays high) */
function settle(a: ActorNow, at: BodySpots): number {
  if (a.ride || a.lift || a.thingPx || a.pose.hip >= 100 || a.pose.hip < 1 || !a.spot.includes(".")) return 0;
  const gap = FLOOR + BASE + 16 - (a.y + at.foot.y); return gap > 6 && gap < 190 ? Math.min(gap, 84) : 0;
}
/** without what they have left behind this time (their cane): the same recipe, kept, so its body is only built once */
const light = new WeakMap<Recipe, Recipe>(), hurt = new WeakMap<Recipe, Map<string, Recipe>>();
/** the same person many years on, or many years ago (a mirror shows it): white hair, bent, glasses, their lines; or none of it */
function aged(marks: string[], r: Recipe): Recipe {
  const old = marks.includes("older"), man = r.face.beard.kind !== "none" || r.face.moustache.kind !== "none" || ["crop", "short", "side-part", "spiky", "fringe-bald", "bald"].includes(r.hair.style); if (!old && !marks.includes("younger")) return r;
  const f = r.face, bare = !r.garments.some((g) => g.slot === "head");
  if (!old) return { ...r, hair: { ...r.hair, color: "#1f1612", ...(/bald/.test(r.hair.style) ? { style: "short" as const, volume: 0.6 } : {}) }, torso: { ...r.torso, hunch: Math.min(0, r.torso.hunch) }, carried: r.carried.filter((c) => !/cane|staff|stick/i.test(c.what)), face: { ...f, eyes: { ...f.eyes, lid: Math.min(0.08, f.eyes.lid), glasses: "" }, beard: { ...f.beard, kind: "none" }, moustache: { ...f.moustache, kind: "none" } } };
  return { ...r, hair: { ...r.hair, color: "#f1eee6", ...(man && bare ? { style: "fringe-bald" as const } : r.hair.style === "none" ? {} : !man ? { style: "bun" as const } : {}) }, torso: { ...r.torso, hunch: Math.max(r.torso.hunch, 0.42) },
    face: { ...f, eyes: { ...f.eyes, lid: Math.max(0.34, f.eyes.lid), glasses: f.eyes.glasses || "round" }, brows: { ...f.brows, kind: "thick" }, ...(man ? { beard: { kind: "full" as const, length: Math.max(0.5, f.beard.length) }, moustache: { ...f.moustache, kind: "thick" as const } } : {}) } };
}
/** ... and with what the story has done to them: soaked, muddy, bandaged, somebody else's eyes. One recipe per state, so each body is built once */
function marked(a: ActorNow, r: Recipe): Recipe {
  if (!a.marks?.length) return r; const k = a.marks.join(); let m = hurt.get(r); if (!m) hurt.set(r, (m = new Map())); let q = m.get(k); if (!q) m.set(k, (q = { ...aged(a.marks, r), state: a.marks })); return q;
}
export const unladen = (a: ActorNow, r: Recipe): Recipe => marked(a, without(a, r));
/** a coat somebody has laid round them: it hangs open from the shoulders */
const coated = new WeakMap<Recipe, Map<string, Recipe>>();
const capless = new WeakMap<Recipe, Recipe>(), bald = new WeakMap<Recipe, Recipe>(), bare = new WeakMap<Recipe, Recipe>();
/** which garments of somebody's own drawing a worn thing of the story stands for */
const OWN: Record<string, RegExp> = { shoes: /^feet/, hat: /^head (?!.*(?:crown|tiara|hijab|veil))/i, helmet: /^head (?!.*(?:crown|tiara|hijab|veil))/i, crown: /^head .*(?:crown|tiara)/i, scarf: /^neck .*(?:scarf|gamch|muffler|orna)/i, necklace: /^neck .*(?:necklace|garland|mala|chain|beads)/i, tie: /^neck .*tie/i };
function without(a: ActorNow, r0: Recipe): Recipe {
  // whoever wears a wig has nothing under it, on the head or on the floor
  let r = r0; if (a.off?.includes("wig") && !/^(?:bald|none)$/.test(r0.hair.style)) { let q = bald.get(r0); if (!q) bald.set(r0, (q = { ...r0, hair: { ...r0.hair, style: "bald" } })); r = q; }
  // (one thing on the head: a hat of the story takes the place of their own cap)
  if (a.worn?.some((w) => /^(?:hat|helmet|wig)$/.test(w.kind)) && r.garments.some((g) => g.slot === "head")) { const r1 = r; let q = capless.get(r1); if (!q) capless.set(r1, (q = { ...r1, garments: r1.garments.filter((g) => g.slot !== "head") })); r = q; }
  // (what is off, or not on yet, is not on their own drawing either: the king without his crown, the cook before the tall hat)
  { const bared = a.off?.filter((k) => OWN[k]).join("|"); if (bared && r.garments.some((g) => bared.split("|").some((k) => OWN[k].test(`${g.slot} ${g.what}`)))) { let m = coated.get(r); if (!m) coated.set(r, (m = new Map())); let q = m.get(`-${bared}`); if (!q) { const l = bared.split("|"); m.set(`-${bared}`, (q = { ...r, garments: r.garments.filter((g) => !l.some((k) => OWN[k].test(`${g.slot} ${g.what}`))) })); } r = q; } }
  // whoever has taken their glasses off, or pushed them up, does not look through a second pair
  if (a.off?.includes("glasses") && r.face.eyes.glasses) { let q = bare.get(r); if (!q) bare.set(r, (q = { ...r, face: { ...r.face, eyes: { ...r.face.eyes, glasses: "" } } })); r = q; }
  // (a tie takes the place of a scarf, a crown the place of a cap; one recipe for each set of them)
  const on = a.worn?.filter((w) => garmentOf(w)?.slot && w.kind !== "kit") ?? []; if (on.length) { const key = on.map((w) => `${w.kind}:${w.thing ?? ""}`).join("|"); let m = coated.get(r); if (!m) coated.set(r, (m = new Map())); let q = m.get(key); if (!q) { const add = on.map((w) => { const g = garmentOf(w)!; return { ...g, pattern: "none", flare: g.flare ?? (g.slot === "outer" ? 0.2 : 0), parts: [] } as unknown as Recipe["garments"][number]; }); m.set(key, (q = { ...r, garments: [...r.garments.filter((g) => !add.some((x) => x.slot === g.slot)), ...add] })); } r = q; }
  { const cut = a.worn?.find((w) => w.kind === "haircut")?.thing; if (cut) { let m = coated.get(r); if (!m) coated.set(r, (m = new Map())); let q = m.get(cut); if (!q) m.set(cut, (q = { ...r, hair: { ...r.hair, style: cut as Recipe["hair"]["style"], length: 0.1, parts: [] } })); r = q; } }
  r = kitted(r, a.worn?.find((w) => w.kind === "kit")?.thing);
  if (!a.off?.includes("stick") || !r.carried.length) return r;
  let q = light.get(r); if (!q) light.set(r, (q = { ...r, carried: r.carried.filter((c) => !/cane|staff|stick|lathi/i.test(c.what)) })); return q;
}
/** in bed the head lies on the pillow, however long the body is; the feet end where they end */
const pillow = (a: ActorNow, at: BodySpots): number => { if (a.spot.endsWith(".mouth")) return a.face * 30 - at.head.x; if (!a.spot.endsWith(".lie") || Math.abs(a.pose.lean) < 30) return 0; const w = Math.min(1, (Math.abs(a.pose.lean) - 30) / 40), s = Math.sign(at.head.x); return (s * 205 - at.head.x) * w; };
/** somebody looking out of a tank: only the head is over the rim, however tall they are; an animal sits up in it, its chest and forepaws over the rim */
const rim = (a: ActorNow, at: BodySpots): number => (a.spot.endsWith(".mouth") ? -186 - (at.head.y + at.r) - (a.thingPx ? at.r * 0.95 : 0) : 0);
/** in a modelled world a seat has a top the body is put on (stage3d/seats3.ts), so nobody is let down through it; and a bed is sat on at the middle of its long open side, not at the footboard */
export const MODELLED = new Set<unknown>(["clay", "retro3d"]);
const bedside = (a: ActorNow, placed?: readonly { id: string; kind: string; flip?: boolean }[]): number => { if (!a.spot.endsWith(".sit") || a.from === null && a.moveT < 1) return 0; const b = placed?.find((p) => p.kind === "bed" && a.spot === `${p.id}.sit`); return b ? (b.flip ? 195 : -195) * smooth(a.walking || a.from?.endsWith(".lie") ? a.moveT : 1) : 0; };
/** Everybody in a frame, with the spots of the body that is drawn (`at`). */
export function withSpots(t: SceneTimeline, actors: ActorNow[], sec: number, placed?: readonly { id: string; kind: string; flip?: boolean }[]): ActorNow[] {
  if (actors.length > FEW) return actors; const solid = MODELLED.has(t.template);
  return actors.map((a) => { const r = recipeFor(t, a.who); if (!r) return a; try { const at = spotsOf(a, r, sec); return { ...a, x: a.x + pillow(a, at) + (solid ? bedside(a, placed) : 0), y: a.y + (solid ? 0 : settle(a, at)) + rim(a, at), at }; } catch { return a; } });
}
/** the point of somebody's body a step names ("cheek", "hand"), where it is really drawn */
export function partAt(a: ActorNow, part: string | undefined): Pt | null {
  const s = a.at; if (!s) return null; const p = part ?? "chest", face = a.face;
  const q: Pt = /^(?:hand|sleeve)$/.test(p) ? s.hand : /^handF|sleeveF$/.test(p) ? s.handF : /mouth/.test(p) ? s.mouth : p === "crown" ? { x: s.head.x + face * s.r * 0.08, y: s.head.y - s.r * 0.86 } : p === "over" ? { x: s.head.x + face * s.r * 0.2, y: s.head.y - s.r * 1.55 } : /^(?:head|hair)$/.test(p) ? { x: s.head.x, y: s.head.y - s.r * 0.8 } : /ear$|headB|nape/.test(p) ? { x: s.head.x - face * s.r * 0.6, y: s.head.y } : /cheek|face|nose|headN|earN/.test(p) ? { x: s.head.x + face * s.r * 0.75, y: s.head.y + s.r * 0.25 } : /eyes|forehead/.test(p) ? { x: s.head.x + face * s.r * 0.7, y: s.head.y - s.r * 0.35 } : /neck|chin/.test(p) ? s.chin : /back/.test(p) ? s.back : /shoulder/.test(p) ? s.chest : /hip|pocket|lap/.test(p) ? s.hip : p === "wave" ? { x: s.head.x + face * (s.r + 74), y: s.head.y - s.r * 0.35 } : /* (a hand that carries the voice: before the chin, past the face) */ p === "call" ? { x: s.head.x + face * s.r * 1.5, y: s.head.y + s.r * 0.8 } : p === "knee" ? { x: s.hip.x + (s.foot.x - s.hip.x) * 0.45 + face * s.r * 0.3, y: s.hip.y + (s.foot.y - s.hip.y) * 0.42 } : /foot/.test(p) ? s.foot : s.belly;
  return { x: a.x + q.x, y: a.y + q.y };
}

const UP_THERE = /\.(?:ear|cheek|face|head|hair|crown|mouth|eyes|nose|forehead|neck|chin)$/;
/** a hand sent to a face that is far above the sender's own (a small man, a tall one's ear) */
export function tooHigh(actors: readonly ActorNow[], who: string, target: string): boolean {
  if (!UP_THERE.test(target)) return false; const a = actors.find((q) => q.who === who), b = actors.find((q) => q.who === target.split(".")[0]); if (!a?.at || !b?.at || a === b) return false;
  return !!b.at.bowed || b.y + b.at.head.y < a.y + a.at.top.y;
}
/** a free body on its own two feet, that can go down on a knee */
const upOnFeet = (a: ActorNow, r: Recipe): boolean => !!a.at && bodyOf(r).form === "upright" && !a.ride && !a.lift && !a.thingPx && !a.walking && a.layer === "floor" && a.pose.hip > 150 && Math.abs(a.pose.lean) < 32;
/**
 * ... and the tall one comes down to it, instead of a short arm stretched across its owner's own face, or a long one let
 * hang at a child's forehead: on one knee when a head or more is between the two faces, with a bend of the back for the
 * rest. A whisper is said into the ear: whoever has a free hand at another one's ear bends their head to it.
 */
export function bow(t: SceneTimeline, actors: ActorNow[], touch: Record<string, { target?: string; k?: number; part?: string }> | undefined, sec: number): ActorNow[] {
  if (!touch) return actors; let out = actors; const solid = MODELLED.has(t.template); /* (a modelled body bends in the round, and is looked down on: half as deep reads the same) */
  for (const [who, q] of Object.entries(touch)) {
    const k = Math.min(1, q.k ?? 1); if (k < 0.02 || !q.target || q.part === "graspers" || q.target.startsWith("self.")) continue;
    // a hand to a hand is an arm's length: whoever stands on the floor keeps their head clear of the other one's (somebody up on a bench is not spaced by spread)
    const shows = /\.eyes$/.test(q.target) && !!out.find((x) => x.who === who)?.held; /* (what is held before somebody's eyes is held out, not up beside one's own head) */
    if (shows || /\.(?:hand|handF|front|hip|sleeve|pocket)$/.test(q.target)) { const stoops = (z: ActorNow) => (recipeFor(t, z.who)?.torso.hunch ?? 0) > 0.25, a = out.find((x) => x.who === who), b = out.find((x) => x.who === q.target!.split(".")[0]), free = (x: ActorNow) => !x.ride && !x.lift && !x.thingPx && !x.walking && x.layer === "floor" && x.pose.hip > 100 && !/\.(?:top|sit|lie|seat)/.test(x.spot); if (!a?.at || !b?.at || a === b) continue; const m = free(a) ? a : free(b) ? b : undefined, o = m === a ? b : a; if (!m) continue; const R = m.at!.r + o.at!.r, hx = m.x + m.at!.head.x - o.x - o.at!.head.x, hy = Math.abs(m.y + m.at!.head.y - o.y - o.at!.head.y), over = (R * (shows ? 2.2 : solid ? (stoops(m) || stoops(o) ? 2.1 : 1.7) : /* (soft bodies bend further than their pose says) */ t.template === "rubberHose" ? 2.15 : stoops(m) || stoops(o) ? 1.85 : 1.5) - Math.abs(hx)) * smooth((R * 1.35 - hy) / (R * 0.4)), d = Math.sign(hx || m.x - o.x) || 1; if (over > 0.5) { const x = Math.max(m.at!.half + 10, Math.min(1070 - m.at!.half, m.x + d * over * smooth(k))), n = { ...m, x }, rest = free(o) ? Math.max(0, over * smooth(k) - Math.abs(x - m.x)) : 0; out = out.map((z) => (z.who === m.who ? n : z.who === o.who && rest > 0 ? { ...z, x: z.x - d * rest } : z)); } continue; }
    if (!UP_THERE.test(q.target)) continue;
    const a = out.find((x) => x.who === who), b = out.find((x) => x.who === q.target!.split(".")[0]); if (!a?.at || !b?.at || a === b || a.ride || b.ride) continue;
    const high = tooHigh(actors, who, q.target), T = high ? b : a, S = high ? a : b, r = recipeFor(t, T.who), far = S.y + S.at!.head.y - T.y - T.at!.head.y; if (!r || T.lift || T.pose.hip < 60) continue;
    const whisper = !a.held && /\.ear$/.test(q.target); if (!high && !whisper && far < T.at!.r * 2.2) continue;
    const kneels = upOnFeet(T, r) && far > T.at!.r * (high ? 3.1 : 2.4) && Math.abs(S.pose.lean) < 45, e = smooth(k), mix = (u: number, v: number) => u + (v - u) * e, leg = (u: readonly [number, number], v: [number, number]): [number, number] => [mix(u[0], v[0]), mix(u[1], v[1])], p = T.pose, d = S.x > T.x ? 1 : -1;
    if (!high && !kneels && !(whisper && upOnFeet(T, r))) continue;
    const pose = (lean: number): ActorNow["pose"] => ({ ...p, lean, head: p.head + (high ? 8 : 4) * k, ...(kneels ? { legN: leg(p.legN, [84, 2]), legF: leg(p.legF, [6, -86]), hip: mix(p.hip, 128) } : {}) });
    const look: ActorNow["look"] = [T.look[0], T.look[1] + ((far > T.at!.r ? 0.6 : 0.1) - T.look[1]) * k], down = (lean: number): ActorNow => { const c = { ...T, pose: pose(lean), look }; return { ...c, at: spotsOf(c, r, sec) }; };
    try {
      // as deep as it takes to have the face where the other one's hand (or mouth) gets to; settled on the full pose, so it is one slope
      let deep: number;
      if (kneels) { const near = S.at!.head.y + S.at!.r * 0.35, full = { ...T, pose: { ...p, legN: [84, 2] as [number, number], legF: [6, -86] as [number, number], hip: 128, lean: 0 } }, at = spotsOf(full, r, sec), gap = S.y + (high ? (/\.ear$/.test(q.target) && a.held ? near : S.at!.chin.y) /* (a phone stands up out of the hand: the hand itself stays at the chin) */ : S.at!.head.y - S.at!.r * 0.9) - T.y - at.mouth.y, arm = Math.max(1, at.hip.y - at.head.y); deep = gap <= 0 ? 4 : Math.min(solid ? 36 : 40, (Math.acos(Math.max(-1, 1 - gap / arm)) * 180) / Math.PI); }
      else if (high) deep = p.lean + Math.min(46, 24 + (Math.max(0, S.y + S.at!.chin.y - T.y - T.at!.head.y) / Math.max(1, -T.at!.top.y)) * 60);
      else deep = Math.max(p.lean, Math.min(24, 13 + Math.max(0, far) * 0.06));
      const c = down(p.lean + (deep - p.lean) * (kneels ? e : k));
      // room for the bent knee and for two heads side by side, and no further off than the arm that reaches is long: whoever comes down also comes near
      const tallPx = bodyOf(r).H * pxOf(T, r), ra = recipeFor(t, who), limb = ra && bodyOf(ra).limbs.find((l) => l.use === "arm"), arm = limb ? limb.seg.reduce((n, v) => n + v, 0) * pxOf(a, ra!) : 200, R = c.at!.r + S.at!.r, apart = whisper ? R * (solid ? 1.4 : 1.12)  : a.held ? Math.max(R * 1.3, Math.min(R * 2.3, b.at!.r * 1.1 + arm * (high && !solid ? 0.4 : 0.7) + (/\.ear$/.test(q.target) ? 16 : Math.max(48, (limb?.end ?? 0) * 2.6 * pxOf(a, ra!))))) /* (what is held needs its own room between the two faces) */ : Math.max(R * 1.08, Math.min(R * 1.9, b.at!.r + arm * (solid ? 0.8 : 0.95))), need = Math.max(kneels ? 0.2 * tallPx + S.at!.half * 0.9 : 0, apart + (c.at!.head.x - S.at!.head.x) * d), more = need - Math.abs(S.x - T.x), over = (more > 0 ? more : kneels || high ? Math.max(-180, more) * (1 - smooth((-more - 180) / 150)) : 0) * (kneels ? e : k), x = over !== 0 ? Math.max(c.at!.half + 20, Math.min(1060 - c.at!.half, c.x - d * over)) : c.x, rest = over > 0 ? Math.max(0, over - Math.abs(x - c.x)) : 0;
      const m: ActorNow = { ...c, x, at: { ...c.at!, ...(high ? { bowed: true } : {}) } }; out = out.map((z) => (z.who === T.who ? m : z.who === S.who && rest > 0 ? { ...z, x: z.x + d * rest } : z));
    } catch { /* stands as it did */ }
  }
  return out;
}

/** who has both arms round whom, and how far they are into it */
export function hugsIn(touch: Record<string, { target?: string; part?: string; k?: number }> | undefined, l: readonly ActorNow[]): Map<string, { with: string; k: number }> {
  const out = new Map<string, { with: string; k: number }>(); if (!touch) return out;
  for (const a of l) { const t = touch[a.who], o = t?.part === "graspers" && t.target?.endsWith(".back") ? l.find((q) => q.who !== a.who && t.target === `${q.who}.back`) : undefined; if (!t || !o?.at || !a.at || out.has(a.who) || a.ride || o.ride) continue; const k = smooth(Math.max(t.k ?? 0, touch[o.who]?.k ?? 0)); if (k > 0.01) { out.set(a.who, { with: o.who, k }); out.set(o.who, { with: a.who, k }); } }
  return out;
}
/** two who hug stop where their chests or heads meet; whoever is much taller goes down on a knee with a straight back; the smaller one is in front */
export function embrace(t: SceneTimeline, actors: ActorNow[], touch: Parameters<typeof hugsIn>[0], sec: number): ActorNow[] {
  if (MODELLED.has(t.template)) return actors; const hugs = hugsIn(touch, actors); if (!hugs.size) return actors;
  const size = (a: ActorNow) => { const r = recipeFor(t, a.who); return r && bodyOf(r).form === "upright" ? { r, tall: bodyOf(r).H * pxOf(a, r), half: a.at!.half, chest: Math.max(bodyOf(r).girth(0.5).rx * 0.85, bodyOf(r).girth(0.35).rz) * pxOf(a, r), head: a.at!.r } : null; }, mix = (u: number, v: number, k: number) => u + (v - u) * k;
  const near = actors.map((a) => {
    const h = hugs.get(a.who), o = h && actors.find((q) => q.who === h.with), A = h && size(a), B = o && size(o); if (!h || !o || !A || !B || Math.abs(a.pose.lean) > 60 || Math.abs(o.pose.lean) > 60) return a;
    const d = o.x > a.x || (o.x === a.x && a.who < o.who) ? 1 : -1, k = h.k, stands = a.pose.hip > 150, low = stands && B.tall < A.tall * 0.86, p = a.pose, gap = Math.max((A.head + B.head) * 1.1, (A.chest + B.chest) * 0.95) /* (as wide as the chests are, whatever the arms do) */, mid = Math.max(A.half + gap / 2 + 20, Math.min(1060 - gap / 2 - A.half, (a.x + o.x) / 2)), q = (u: readonly [number, number], v: readonly [number, number]): [number, number] => [mix(u[0], v[0], k), mix(u[1], v[1], k)];
    const c: ActorNow = { ...a, x: mix(a.x, mid - (d * gap) / 2, k), y: mix(a.y, (a.y + o.y) / 2 + (A.tall < B.tall || (A.tall === B.tall && a.who < o.who) ? 12 : -8), k), face: (k > 0.15 ? d : a.face) as 1 | -1, pose: { ...p, lean: mix(p.lean, 3 - (A.r.torso.hunch ?? 0) * 44 /* (a bent back straightens for it, or the head keeps the two apart) */, k), head: mix(p.head, 3, k), armN: q(p.armN, [40, 50]), armF: q(p.armF, [40, 50]), ...(low ? { legN: q(p.legN, [84, 2]), legF: q(p.legF, [6, -86]), hip: mix(p.hip, 128, k) } : stands ? { legN: q(p.legN, [4, 0]), legF: q(p.legF, [-5, 0]), hip: mix(p.hip, 224, k) } : {}) } };
    try { return { ...c, at: spotsOf(c, A.r, sec) }; } catch { return a; }
  });
  // heads side by side, not one over the other's face
  return near.map((a) => { const h = hugs.get(a.who), o = h && near.find((q) => q.who === h.with); if (!h || !o?.at || !a.at) return a; const dx = a.x + a.at.head.x - o.x - o.at.head.x, dy = Math.abs(a.y + a.at.head.y - o.y - o.at.head.y), R = a.at.r + o.at.r, need = dy < R ? Math.sqrt(R * R - dy * dy) * 1.2 : 0, over = need - Math.abs(dx) * (dx * (a.x - o.x) < 0 ? -1 : 1); return over > 0 ? { ...a, x: a.x + (Math.sign(a.x - o.x) || 1) * (over / 2) * h.k } : a; });
}
/**
 * Where a hand meets somebody else's body: a thing goes over in the open between the two, as high as the shorter one's
 * belly, so both hands get there and no sleeve crosses a face.
 */
export function meets(me: ActorNow, who: ActorNow, part: string | undefined): Pt | null {
  const a = me.at, b = who.at; if (!a || !b || !/^(?:front|hand)$/.test(part ?? "") || Math.abs(me.pose.lean) > 45 || Math.abs(who.pose.lean) > 45) return null;
  const s = who.x > me.x ? 1 : -1, l = me.x + s * a.half, r = who.x - s * b.half; const low = (q: ActorNow) => q.y + q.at!.hip.y - q.at!.top.y * (me.pose.hip > 140 && who.pose.hip > 140 ? 0.03 : 0.1); /* (no lower than the taller one's hand hangs: a child on the floor lifts theirs) */
  const A = Math.max(1, -a.top.y), B = Math.max(1, -b.top.y), u = 0.5 - ((B - A) / Math.max(A, B)) * 0.3; /* (nearer to the shorter one, whose arms are shorter) */
  return { x: l + (r - l) * Math.max(0.25, Math.min(0.75, u)), y: Math.max(Math.min(Math.max(me.y + (a.belly.y * 2 + a.chest.y) / 3, who.y + (b.belly.y * 2 + b.chest.y) / 3), low(me), low(who)), Math.min(...[me, who].map((q) => q.y + q.at!.hip.y - q.at!.top.y * 0.02), Math.max(...[me, who].map((q) => q.y + q.at!.chin.y + q.at!.r * 0.55))) /* (never up before a face, as far as the taller one's hand gets down) */) };
}
/** a hand sent up to a thing over its owner's own chin (a switch, a map, a picture on the wall) is the far one too, for the same reason */
export const upHigh = (a: ActorNow, q: { target?: string; at?: Pt; part?: string } | undefined): boolean => !!q?.at && !!a.at && !a.ride && !q.part?.match(/graspers|grasper2|foot/) && !/^self\.|^up$|\.(?:front|hand|back|hip)$/.test(q.target ?? "") && (q.at.x - a.x) * a.face > 0 && q.at.y < a.y + a.at.chin.y + a.at.r * 0.2;
/** a hand on another one's face, ear or mouth is the far one, for as long as the scene lasts: the near arm would lie across its owner's own face */
export const farHand = (t: SceneTimeline, a: ActorNow, steps: readonly { who: string; target?: string; part?: string }[] | undefined): boolean => !a.ride && !!steps?.some((s) => s.who === a.who && s.part !== "graspers" && UP_THERE.test(s.target ?? "") && !s.target!.startsWith("self.")) && (() => { const r = recipeFor(t, a.who); return !!r && bodyOf(r).form === "upright" && bodyOf(r).limbs.filter((l) => l.use === "arm").length > 1; })();

/** whoever was moved by somebody coming down to them (bow) does not stand in the face of an animal beside them: it goes back a step */
export function backOff(t: SceneTimeline, before: readonly ActorNow[], after: ActorNow[], touch: Record<string, { target?: string } | undefined> | undefined): ActorNow[] {
  const went = after.filter((b) => b.at && Math.abs(b.x - (before.find((q) => q.who === b.who)?.x ?? b.x)) > 1); if (!went.length) return after;
  return after.map((a) => { const r = recipeFor(t, a.who); if (!r || !long(a, r) || a.walking || a.ride || a.lift || a.layer !== "floor" || touch?.[a.who]) return a; const d = Math.sign(a.at!.head.x) || a.face; let x = a.x; for (const b of went) { if (b === a || Math.abs(b.y - a.y) > 90 || (b.x - a.x) * d < 0) continue; const over = (x + a.at!.head.x) * d + a.at!.r * 1.05 - (b.x * d - b.at!.half), moved = Math.abs(b.x - before.find((q) => q.who === b.who)!.x); if (over > 0) x -= d * Math.min(over, moved, 130); } return x === a.x ? a : { ...a, x }; });
}
/** half of what is really drawn of somebody who just stands there: arms that hang beside a round belly stick out further than the trunk */
const outer = new WeakMap<Recipe, number>();
const drawn = (a: ActorNow, r: Recipe): number => {
  let k = outer.get(r); if (k === undefined) { try { const b = spotsOf({ who: "", x: 0, y: 0, scale: 1, thingPx: bodyOf(r).H * 100, face: 1, pose: POSES.stand, look: [0, 0], mood: "neutral", moveT: 1, walking: false, spot: "" } as unknown as ActorNow, r, 0).box; k = (b.r - b.l) / 200; } catch { k = 0; } outer.set(r, k); }
  return k * pxOf(a, r);
};
/** how wide somebody stands, half, stage px: the trunk, the head or the shoulders, whatever the pose is just now */
const wide = (a: ActorNow, r: Recipe): number => { const b = bodyOf(r), px = pxOf(a, r), arm = b.limbs.find((l) => l.use === "arm"); return (b.form === "upright" ? Math.max(b.girth(0.1).rx, b.girth(0.45).rx, b.girth(0.8).rx, b.head.rx, Math.abs(arm?.at[0] ?? 0) + (arm?.r0 ?? 0) * 1.4) : b.H * 0.5) * px; };
/** an animal is long: half of it is before its spot and more behind (its tail) */
const long = (a: ActorNow, r: Recipe) => bodyOf(r).form !== "upright" && !!a.at;
/**
 * More people than the picture is wide: everybody in the row is drawn a little smaller, all by the same measure and for
 * the whole shot (`spots`: where the shot's keys put them), so they stand beside each other and not in a lump.
 */
export function fitRow(t: SceneTimeline, actors: ActorNow[], keys: Record<string, readonly { at?: string }[]> | undefined, spots: Record<string, { y: number } | undefined>): ActorNow[] {
  if (actors.length < 3 || actors.length > FEW || actors.some((a) => a.ride)) return actors;
  const low = (s: string | null | undefined) => { if (!s || s.startsWith("off") || s.endsWith(".outside")) return false; const m = /^@-?[\d.]+,(-?[\d.]+)/.exec(s), y = m ? Number(m[1]) : spots[s]?.y; return y === undefined || y > ROW_Y - 200; };
  let need = 40, n = 0;
  for (const a of actors) { const r = recipeFor(t, a.who); if (!r || !a.at || !(keys?.[a.who]?.some((k) => low(k.at)) || low(a.spot))) continue; n++; need += (long(a, r) ? bodyOf(r).H * pxOf(a, r) * 1.95 : 2 * Math.max(wide(a, r), drawn(a, r))) + 92; }
  const k = Math.max(0.78, Math.min(1, W0 / need)); if (n < 3 || k > 0.985) return actors;
  const by = (p: Pt): Pt => ({ x: p.x * k, y: p.y * k });
  return actors.map((a) => { const s = a.at; if (!s || a.lift || a.layer !== "floor") return a; const at = { ...s, r: s.r * k, half: s.half * k, box: { l: s.box.l * k, r: s.box.r * k, t: s.box.t * k, b: s.box.b } }; for (const q of ["head", "mouth", "hand", "handF", "chest", "belly", "chin", "back", "hip", "foot", "top"] as const) at[q] = by(s[q]); return { ...a, scale: a.scale * k, ...(a.thingPx ? { thingPx: a.thingPx * k } : {}), at }; });
}
const ROW_Y = 1610, W0 = 1080;
const tall = (a: ActorNow) => Math.max(200, -(a.at?.top.y ?? -500));
const smooth = (k: number) => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };
/**
 * Nobody stands inside anybody. The stage spaces people by the rig's one narrow body; a recipe may be three times as
 * wide. Two who overlap move apart, each by half (somebody seated or held by a bind stays), and nobody stands half out of
 * the picture. Every weight here is a slope, never a switch, so nobody jumps when a pose, a walk or a touch begins; and
 * somebody whose walk goes past another simply passes.
 */
export function spread(t: SceneTimeline, actors: ActorNow[], opts: { fixed?: (a: ActorNow) => number; /** two who have a hand on each other in this shot stand closer than strangers do */ touching?: (a: string, b: string) => boolean; /** more room between these two than anybody needs, px: a thing goes from hand to hand there */ apart?: (a: string, b: string) => number | undefined; /** the layout's spots: where a walk starts and ends */ spots?: Record<string, { x: number; y?: number } | undefined>; /** the frame the shot begins */ start?: number } = {}): ActorNow[] {
  // whoever walks to a place from the first frame of a shot has that place kept free from the cut on: the others stand where
  // they will stand and do not slide aside as the walker comes, and the walker goes at one pace to where there is room
  const spotOf = (s: string) => { const m = /^@(-?[\d.]+),(-?[\d.]+)/.exec(s); return m ? { x: Number(m[1]), y: Number(m[2]) } : opts.spots?.[s]; };
  const alone = actors.filter((a) => a.at && a.layer === "floor" && !a.spot.startsWith("off")).length < 2, early = new Map(opts.start === undefined ? [] : actors.flatMap((a) => { const e = a.at && a.walking && a.set !== undefined && (a.set <= opts.start! + 3 || alone) && a.layer === "floor" && !a.spot.startsWith("off") && !/\.(?:sit|lie|mouth|outside)/.test(a.spot) ? spotOf(a.spot) : undefined; return e ? [[a.who, e] as const] : []; }));
  if (early.size) {
    const there = spread(t, actors.map((a) => { const e = early.get(a.who); return e ? { ...a, x: e.x, y: e.y ?? a.y, walking: false, moveT: 1, pose: POSES.stand } : a; }), { ...opts, start: undefined }), to = new Map(there.map((a) => [a.who, a]));
    // (where they were drawn before they set off)
    const from0 = (a: ActorNow) => { const s = a.from && !a.from.startsWith("off") ? spotOf(a.from) : undefined; return s ? spread(t, [{ ...a, x: s.x, y: s.y ?? a.y, walking: false, moveT: 1, spot: a.from!, pose: POSES.stand }], { ...opts, start: undefined })[0].x - s.x : 0; };
    return actors.map((a) => {
      const e = early.get(a.who), q = to.get(a.who)!; if (!e) return q;
      const d0 = from0(a), x = a.x + d0 + (q.x - e.x - d0) * a.moveT, x0 = q.x - (a.way ?? 0) * a.face, pass = Math.max(0, ...there.map((b) => (b.who === a.who || early.has(b.who) || !b.at || b.layer !== "floor" || Math.abs(b.y - a.y) > 200 || /* (going to a place in front of them: before them) */ q.y - b.y > 60 || (x0 - b.x) * (q.x - b.x) >= 0 || Math.abs(q.x - b.x) <= 150 ? 0 : smooth(1.5 - Math.abs(x - b.x) / 330))));
      return { ...a, x, y: a.y + (q.y - (e.y ?? a.y)) * a.moveT - pass * 74 };
    });
  }
  const who = actors.filter((a) => a.at && a.layer === "floor" && (!a.lift || a.lift.hop) && !a.ride && !a.spot.endsWith(".outside") && !(a.spot.startsWith("off") && a.moveT >= 0.4)); if (!who.length) return actors;
  const half = new Map(who.map((a) => { const r = recipeFor(t, a.who); return [a, r ? wide(a, r) : a.at!.half]; })), whole = new Map(who.map((a) => { const r = recipeFor(t, a.who); return [a, Math.max(half.get(a)!, r ? drawn(a, r) : 0)]; }));
  const end = (spot: string | null | undefined, a: ActorNow) => { if (!spot) return a.x; const m = /^@(-?[\d.]+)/.exec(spot); return m ? Number(m[1]) : spot.startsWith("off") ? (/right/i.test(spot) ? 1500 : -420) : opts.spots?.[spot]?.x ?? a.x; };
  const from = (a: ActorNow) => (a.walking ? end(a.from, a) : a.x), to = (a: ActorNow) => (a.walking ? end(a.spot, a) : a.x);
  const calm = (a: ActorNow) => (a.walking ? smooth((Math.abs(a.moveT - 0.5) - 0.12) / 0.38) : 1);
  // standing on the floor 1, sitting or lying down 0; somebody going off gives up their place
  // on all fours somebody is long, not lying: they take room before and behind them, and give way like anybody
  const flat = (a: ActorNow) => smooth((Math.abs(a.pose.lean) - 30) / 35), fours = (a: ActorNow) => (a.pose.hip > 80 && a.pose.legN[0] > 50 && a.pose.legF[1] < -55 ? flat(a) : 0);
  const side = (m: Map<ActorNow, number>, a: ActorNow, to: 1 | -1) => { const rec = recipeFor(t, a.who); if (rec && long(a, rec)) return Math.max(m.get(a)!, (to > 0 ? a.at!.box.r : -a.at!.box.l)); const k = fours(a), n = m.get(a)!, sits = m === whole && !a.walking ? smooth((90 - a.pose.hip) / 50) * (1 - flat(a)) : 0; /* (the knees of somebody seated want room too) */ if (sits) return n + Math.max(0, (to > 0 ? a.at!.box.r : -a.at!.box.l) - n) * sits; return k ? n + (Math.max(n * 0.5, to > 0 ? a.at!.box.r : -a.at!.box.l) - n) * k : n; };
  const free = (a: ActorNow) => (/^bed\.sit/.test(a.spot) && !a.walking ? 1 : 0) + smooth((a.pose.hip - 50) / 90) * (1 - flat(a) + fours(a)) * (1 - Math.min(1, opts.fixed?.(a) ?? 0)), here = (a: ActorNow) => (a.spot.startsWith("off") ? 1 - smooth(a.moveT / 0.4) : 1);
  const lies = (a: ActorNow) => flat(a) - fours(a), x = new Map(who.map((a) => [a, a.x])), order = [...who].sort((a, b) => a.x - b.x || (a.who < b.who ? -1 : 1)), f = new Map(who.map((a) => [a, free(a)]));
  // air between people who have nothing to do with each other just now: as much as the picture has to spare, so nobody stands nose to back while half the floor is empty
  const near = who.filter((a) => a.y > ROW_Y - 200), count = near.reduce((n, a) => n + here(a), 0), spare = 1010 - near.reduce((n, a) => n + here(a) * (side(whole, a, 1) + side(whole, a, -1) + 26), 0), air = Math.max(0, Math.min(96, spare / Math.max(1.6, count)));
  // (what is only partly so counts for that part over all the passes together, not again in every one of them: else its slope is a step)
  const part = (w: number) => (w >= 0.999 ? 1 : 1 - (1 - Math.max(0, w)) ** (1 / 7));
  const low = actors.filter((b) => b.at && !b.ride && !b.lift && !b.thingPx && (f.has(b) || !b.layer.startsWith("behind") && !/\.(?:top|branch2?|roof|outside)$/.test(b.spot)));
  /** whoever had to go aside so somebody is seen: there may be less room for their elbow at the edge */
  const tight = new Set<ActorNow>(), size = (id: string) => Math.min(340, (t.things?.find((q) => q.id === id)?.height ?? 0.15) * 430);
  for (let pass = 0; pass < 14; pass++) {
    let moved = false;
    // (those who stand in one row come last: where there is not room for all, somebody seated further back gives way, not a child in front)
    const two = order.flatMap((a, i) => order.slice(i + 1).map((b) => [a, b] as const)); if (two.length > 1) two.sort((p, q) => Math.round((Math.abs(q[0].y - q[1].y) - Math.abs(p[0].y - p[1].y)) / 100));
    for (const [a, b] of two) {
      const far = 1 - smooth((Math.abs(a.y + (a.lift?.dy ?? 0) - b.y - (b.lift?.dy ?? 0)) - 200) / 160), w = far * here(a) * here(b) * (1 - lies(a)) * (1 - lies(b)) * ((from(a) - from(b)) * (to(a) - to(b)) <= 0 ? Math.min(calm(a), calm(b)) : 1); if (w < 0.01) continue;
      const close = opts.touching?.(a.who, b.who), push = ((close ? (side(half, a, 1) + side(half, b, -1)) * 1.06 : side(whole, a, 1) + side(whole, b, -1) + 26 + (opts.apart?.(a.who, b.who) ?? (Math.abs(a.y - b.y) > 130 ? 0 : air))) - (x.get(b)! - x.get(a)!)) * part(w); if (push < 0.4) continue;
      const ma = f.get(a)!, mb = f.get(b)!, t = push / Math.max(1, ma + mb); x.set(a, x.get(a)! - t * ma); x.set(b, x.get(b)! + t * mb); moved = moved || ma + mb > 0.02;
    }
    // somebody low or seated further back is not hidden behind the one who stands before them: whoever stands goes to the side
    for (const a of order) for (const b of low) { const d = a.y - b.y, bx = x.get(b) ?? b.x; if (a === b || d < 24 || a.walking || b.walking || f.get(a)! < 0.5 || ((f.get(b) ?? 0) > 0.5 && !/\.top$/.test(b.spot)) || flat(b) > 0.3 || opts.touching?.(a.who, b.who)) continue; const hx = bx + b.at!.head.x, hy = b.y + b.at!.head.y; if (hy < a.y + a.at!.chin.y - b.at!.r * 1.2) continue; const off = x.get(a)! - hx, /* (arms that are out before them, and the hand of the one behind when it holds something, want to be clear as well) */ arms = opts.apart?.(a.who, b.who) ? 0 : Math.max(0, Math.min(170, Math.max(off > 0 ? -a.at!.box.l : a.at!.box.r, off * a.face < 0 && a.held ? Math.abs(a.at!.hand.x) + size(a.held) / 2 : 0) - half.get(a)!)), grasp = b.held && off * b.face > 0 ? Math.max(0, Math.min(130, Math.abs(b.at!.hand.x - b.at!.head.x) - b.at!.r * (MODELLED.has(t.template) ? 0.2 : 0.6)) + (MODELLED.has(t.template) ? 40 : 0)) : 0, need = half.get(a)! + b.at!.r * 1.1 + Math.max(arms, grasp), over = need - Math.abs(off); if (over < 1) continue; const mid = pass || Math.abs(off) > b.at!.r * 0.5 || Math.abs(a.x - b.x) < 1 ? off : a.x - b.x /* (right before them the side is told by where the two stand, not by a head that sways as it coughs: they changed sides in the middle of a line) */, to = mid < 0 || (mid === 0 && a.who < b.who) ? -1 : 1, /* (as far as the edge of the picture lets them) */ go = Math.min(over, Math.max(0, to < 0 ? x.get(a)! - half.get(a)! - 20 : 1070 - half.get(a)! - x.get(a)!)), room = go > Math.min(over, 40) * 0.99; x.set(a, x.get(a)! + (room ? to * go : 0) * smooth((d - 24) / 60)); if (room) tight.add(a); moved = true; }
    // somebody up on a bench or a table has their head as high as whoever stands before it: that one stands to the side where there is room for it
    let resort = false; for (const a of [...order]) for (const b of actors) { if (!b.at || b.ride || b.lift || b.walking || b.thingPx || !/\.top$/.test(b.spot) || a === b || a.y - b.y < 24 || a.walking || f.get(a)! < 0.5 || opts.touching?.(a.who, b.who) || opts.apart?.(a.who, b.who)) continue; const R = a.at!.r + b.at.r, hx = x.get(a)! + a.at!.head.x - (x.get(b) ?? b.x) - b.at.head.x, near = smooth((R * 1.05 - Math.abs(a.y + a.at!.head.y - b.y - b.at.head.y)) / (R * 0.3)), need = R * 1.12; if (near < 0.01 || Math.abs(hx) >= need - 0.5) continue; const fits = (d: number) => { const q = x.get(a)! + d * need - hx; return q > half.get(a)! + 20 && q < 1060 - half.get(a)!; }, d0 = hx < 0 ? -1 : 1, d = fits(d0) ? d0 : fits(-d0) ? -d0 : 0; if (!d) continue; x.set(a, x.get(a)! + (d * need - hx) * near); moved = true; if (d !== d0) { resort = true; break; } }
    if (resort) order.sort((a, b) => x.get(a)! - x.get(b)! || (a.who < b.who ? -1 : 1));
    for (const a of order) {
      const l = lies(a) * (a.walking ? 0 : 1); if (l > 0.01) { const b = a.at!.box, q = x.get(a)!, over = Math.max(0, q + b.r - 1050) - Math.max(0, 30 - q - b.l); x.set(a, q - Math.max(-110, Math.min(110, over)) * l * (pass ? 0 : 1)); continue; }
      // room for an elbow as well: somebody with a hand on the hip is not cut by the edge
      const h = tight.has(a) ? half.get(a)! + 10 : Math.min(500, Math.max(whole.get(a)! + 20, Math.min(half.get(a)! * 1.05 + Math.max(44, 0.18 * tall(a)), whole.get(a)! * 1.12 + 44) + 14 * smooth(count - 3))), k = f.get(a)! * (a.walking && /^off/.test(`${a.from ?? ""}`) ? smooth((a.moveT - 0.45) / 0.55) : 1) * (a.spot.startsWith("off") ? 0 : 1); if (end(a.spot, a) < 0 || end(a.spot, a) > 1080) continue;
      const rec = recipeFor(t, a.who), c = rec && long(a, rec) ? 1 : fours(a), hl = h + (30 - a.at!.box.l - h) * c, hr = h + (30 + a.at!.box.r - h) * c;
      const d = (Math.min(1080 - hr, Math.max(hl, x.get(a)!)) - x.get(a)!) * (a.walking ? part(k) : k); if (Math.abs(d) > 0.4) { x.set(a, x.get(a)! + d); moved = true; }
    }
    if (!moved) break;
  }
  // somebody walking past another goes behind them, a little further up the floor, not through them
  const past = (a: ActorNow) => (!a.walking ? 0 : Math.max(0, ...who.map((b) => { if (b === a || b.walking || lies(b) > 0.3) return 0; const p = x.get(b)!; return (from(a) - p) * (to(a) - p) < 0 && Math.abs(to(a) - p) > 150 ? (1 - smooth((a.y - b.y - 20) / 60)) * smooth(1.5 - Math.abs(x.get(a)! - p) / 330) : 0; })));
  // no room beside somebody lying on the floor: an animal stands behind them, further up the floor
  const over = (a: ActorNow) => { const r = recipeFor(t, a.who); return !r || !long(a, r) || lies(a) > 0.3 || a.walking ? 0 : Math.max(0, ...who.map((b) => { if (b === a || lies(b) < 0.05 || Math.abs(a.y - b.y) > 90) return 0; const p = x.get(a)!, q = x.get(b)!; return smooth(Math.min(p + a.at!.box.r - q - b.at!.box.l, q + b.at!.box.r - p - a.at!.box.l) / 80 + 0.75) * lies(b); })); };
  return actors.map((a) => { const q = x.get(a), up = q === undefined ? 0 : Math.max(past(a) * 74, over(a) * 150); return q !== undefined && (Math.abs(q - a.x) > 0.5 || up > 0.5) ? { ...a, x: q, y: a.y - up } : a; });
}

/**
 * A thing that goes from one hand to another in this reel keeps one size: it is cut to the middle of the bodies that
 * hold it, not to whoever has it now (a giant's hand does not make a wig grow). In body units, the same for everybody
 * of a picture (recipe/act.ts unitPx); null: only one person ever holds it.
 */
const shared = new WeakMap<object, Map<string, { H: number; end: number; head: number } | null>>();
export function sharedSize(t: SceneTimeline, thing: string): { H: number; end: number; head: number } | null {
  let m = shared.get(t); if (!m) shared.set(t, (m = new Map())); const had = m.get(thing); if (had !== undefined) return had;
  const who = new Set<string>(); for (const s of t.staging?.shots ?? []) { for (const [w, ks] of Object.entries((s.actors ?? {}) as Record<string, readonly { hold?: string | null }[]>)) if (ks.some((k) => k.hold === thing)) who.add(w); for (const a of s.actions ?? []) if (a.thing === thing && a.kind === "give") { who.add(a.who); if (a.to) who.add(a.to); } }
  const bs = [...who].flatMap((w) => { const r = recipeFor(t, w), b = r && bodyOf(r); return b && b.form === "upright" ? [b] : []; }), mean = (f: (b: (typeof bs)[number]) => number) => bs.reduce((s, b) => s + f(b), 0) / bs.length;
  const q = bs.length < 2 ? null : { H: mean((b) => b.H), end: mean((b) => b.limbs.find((l) => l.use === "arm")?.end ?? 0), head: mean((b) => b.head.rx) }; m.set(thing, q); return q;
}
/** somebody whose hands have work in this reel: the thing of their trade (a rag, a ladle) is not in the way of it */
const works = new WeakMap<object, Set<string>>();
export function handsOn(t: SceneTimeline, who: string): boolean {
  let m = works.get(t); if (!m) { works.set(t, (m = new Set())); for (const s of t.staging?.shots ?? []) { for (const x of s.steps ?? []) if (/^(?:hold|press|grip|wipe)$/.test(x.do) && x.part !== "foot") m.add(x.who); for (const a of s.actions ?? []) if (a.kind === "give") { m.add(a.who); if (a.to) m.add(a.to); } } }
  return m.has(who);
}
