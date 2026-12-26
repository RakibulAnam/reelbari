import React from "react";
import type { Acting, Body, Frame, Mark, P2, P3, Part, Piece, Recipe, View } from "../../recipe";
import type { ActorNow } from "../play";
import type { ActorDraw } from "../rig";
import { actingFor } from "./figure/acting";
import { bodyOf, faceMarks, groupsOf, project, recipeOf, recipesOf, solve, stepped, unitPx, viewOf } from "./figure/late"; // the neutral pen is on every page, the recipe core is not
import { melt, soft, straight } from "./figure/melt";

/**
 * PEOPLE FOR A 2D STYLE. A flat style never works out where a hand is: it asks `figureAt(now)` and paints what it gets.
 *
 *   const Actor = ({ d }) => { const fig = figureAt(d.now!); return <g>{fig.groups.map(paintOneGroup)}</g>; };
 *
 * The stage does the rest: `d.now` is filled in for EVERYBODY who acts, people
 * and creatures alike (granny, king, octopus, fox, teapot: all from their recipe), and the bubble, the camera and the
 * captions use the head as it is drawn.
 *
 * SPACE. Stage pixels, x to the right, y DOWN, the origin is the actor's spot (the floor under it, or the top of the
 * seat). The figure always faces the RIGHT; the stage mirrors it. A line 6 px wide is 6 px wide on a child and on a giant.
 *
 * WHAT YOU GET (`Fig`)
 *  groups   far to near; paint them in this order and hands, props and faces cover one another rightly. One group is one
 *           lump of the body: torso, head, arm0 (the near one), arm1, leg0.., skirt, skirt-behind, back, tail, wing0.., held..
 *    line     its outline: closed lines, everything melted together (even-odd). `d` is the same as a soft path. Fill it
 *             with your ground colour first, so nothing behind shows through
 *    ink      the outline as a pen draws it: the stretch where an arm grows out of the trunk, a neck out of a collar, is
 *             left open, so limbs do not look stuck on. Stroke it LAST. `inkD` is it as a path
 *    regions  what is in it, skin first: runs of one colour and one thing (a shirt, a beard, a stripe), each with its own
 *             line, d, colour, material, pattern, layer, and `grain`: where it sits and how it is turned, so hatching or
 *             a check pattern stays on the cloth when the arm moves (patternTransform). `mark`: stripes and spots, no line
 *    marks    the face, on the group that carries it: white, pupil, glint, lid, brow, mouth, teeth, tongue, visor;
 *             closed shapes, or lines with a width `w`. Paint them after the regions
 *    held     what this arm's hand holds, to be painted BEFORE the group so the fingers lie over it: <Held of={g} />
 *  shadow   the contact shadow's ellipse on the floor (null: in the air, or up on a seat)
 *  head     middle, radius and turn of the head; `eyes`; `mouth`; `box` round everything
 *  frame, body, view, px   the solved body itself, for a style that wants more (fig.at(p) is a body point in pixels)
 *
 * Partial occlusion, sitting, riding (hands on the bar, feet on the pedals), lying, carried things put away while a hand
 * is busy: all of it is already in the groups and their order.
 *
 * Pen helpers for any style: `hatchIn(line, ...)` (strokes that start at an edge: shade), `scribbleIn` (filled in with a
 * pen), `shaky` (an uneven hand), `soft`/`straight` (points to a path), `melt` (outlines of your own pieces).
 *
 * THE REST OF THE FOLDER. figure/where.ts: how big everybody is drawn, and keeping people apart and inside the picture;
 * figure/ride.ts: seats and sizes on vehicles; figure/stage.tsx: hands that reach things; figure/acting.ts: the stage's
 * actor as an Acting (kept apart: the player loads it up front, this file only with a style).
 * Everything that is not a person goes through the hooks of `ArtStyle` in common.tsx: `place` (page, parts, pieces, rides),
 * `weather`, `Card` (crowds), `words` (captions), `Bubble`, `bare`. styles/doodle.tsx is the worked example of all of them.
 *
 * SPEED. A figure is about 3 ms on a laptop; the same moment asked twice (a shadow, a reflection) is free. Nothing here
 * uses an SVG filter or a clip path. Do not add either per figure: a phone makes the video.
 */
export { actingFor, poseNow } from "./figure/acting";
export { melt, soft, straight, shaky, waver } from "./figure/melt";

/** what the stage says about an actor for one frame (Stage.tsx fills it; tests may make one with `poseNow`) */
export type FigNow = {
  recipe: Recipe;
  /** the actor with its last pose, look and mood */
  a: ActorNow;
  talk?: number; blink?: boolean;
  /** seconds, for what sways by itself */
  sec: number;
  /** seated: how far below the spot the floor is, px */
  floorPx?: number;
  /** hands that touch something: a point of the stage, px, and how far they are on their way (0..1) */
  reach?: { by: 0 | 1; at: { x: number; y: number }; k: number; ear?: boolean | "mid"; /** the arm may get this much longer (solve.ts) */ long?: number; /** a hug: the arms go round, the body stays */ hug?: boolean | "hand"; /** between two hands: what is held stands clear of both */ give?: boolean; /** higher than their own chin: the arm goes up behind their own head */ past?: boolean; /** what is held is up over their own head: it stands on the hands */ over?: boolean; /** the point is on somebody else's face: a fingertip there, not a flat hand */ face?: boolean; /** beside another one's head, as drawn: a style whose arms stretch brings the phone all the way (`at` is as far as an arm goes) */ beside?: { x: number; y: number } }[];
  /** the hand that holds (the near one, 0, when it is not said) */
  by?: 0 | 1;
  /** what of them the picture shows, in the figure's own px (Stage.tsx): what lies far outside it is not worked out. A style asks for it (`seenOnly`) */
  win?: Win;
  /** a smaller picture (720 lines): the outlines are worked out as much coarser as its pixels are */ coarse?: number;
  /** draw this limb alone: the near arm of whoever is behind in a hug, over the one they hold */
  only?: string;
  /** what was spilled on their clothes stays there */
  stain?: boolean;
  /** the thing in the hand, drawn with its grip at (0, 0) and its top up, in stage px; `size` its longer side; `turn` extra degrees */
  held?: { node: React.ReactNode; size: number; turn?: number; /** a picture is held level by its lower edge: what is on it is there to be seen */ /** something with a drink or food in it: it is carried level */ full?: boolean; level?: boolean } | null;
  /** worn on its own by now (a wig back on): drawn round (0, 0) for a head of 1 px radius times `r` */
  worn?: { key: string; joint: "head" | "neck" | "hand" | "shoulder"; node: (r: number) => React.ReactNode }[];
  /** a head is never turned further than this from the viewer, however far the body turns (degrees): a style whose faces only work in three-quarter view */
  headYaw?: number;
  /** a page of its own: head, trunk and legs each turned their own way, degrees (common.tsx ArtStyle.turn; kantha: 90, 20, 80). They stay joined at the neck and the hip */
  turn?: { head: number; trunk: number; legs: number };
  /** an acting of one's own instead of the actor's (sheets) */
  acting?: Acting;
};
export type Win = { x0: number; y0: number; x1: number; y1: number };
export type Region = {
  key: string; part: Part; color: string; behind: boolean; /** a stripe, a spot: no line round it */ mark: boolean;
  line: P2[][]; d: string;
  /** where it sits (px) and how far its up is turned from the picture's up (degrees), and the size of a body unit */
  grain: { x: number; y: number; rot: number };
  /** its longer side, px */ size: number;
  /** the box of the whole thing, where only a part of it is seen (seenOnly) */ whole?: Win;
};
export type FaceMark = { id: string; what: Mark["what"]; d: string; pts: P2[]; closed: boolean; color: string; w: number; c: P2 };
export type FigGroup = {
  name: string; kind: "torso" | "head" | "arm" | "leg" | "skirt" | "back" | "tail" | "wing" | "held" | "other";
  line: P2[][]; d: string; ink: { pts: P2[]; closed: boolean }[]; inkD: string;
  regions: Region[]; marks: FaceMark[];
  /** there is more in it than `regions` has: the rest lies outside the picture (seenOnly) */ more?: boolean;
  held: { node: React.ReactNode; x: number; y: number; rot: number }[];
  worn: { key: string; x: number; y: number; rot: number; node: React.ReactNode }[];
  /** one finger held up or pointing: from the fist's middle, the way it points (degrees from up), its length and half width */
  finger?: { x: number; y: number; rot: number; l: number; w: number; color: string };
  /** a blot on the clothes: where on this group, and how big */
  stain?: { x: number; y: number; r: number };
  /** where it grows out of the trunk: no line and no shade within `r` of it, so the two read as one */
  joint: { x: number; y: number; r: number } | null;
};
export type Fig = {
  key: string; px: number; body: Body; frame: Frame; view: View;
  groups: FigGroup[];
  shadow: { x: number; y: number; rx: number; ry: number } | null;
  head: { x: number; y: number; r: number; rot: number };
  eyes: P2[]; mouth: P2;
  box: { x0: number; y0: number; x1: number; y1: number };
  at: (p: P3) => P2;
  /** the same for a point of one group, where a page turns the parts of a body their own way (FigNow.turn) */
  atOf: (group: string, p: P3) => P2;
};
/** the outlines of a body in one stand, without its face and what it holds */
type Drawn = { groups: FigGroup[]; box: Fig["box"] };

const KINDS: [RegExp, FigGroup["kind"]][] = [[/^torso/, "torso"], [/^head/, "head"], [/^arm/, "arm"], [/^leg/, "leg"], [/^skirt/, "skirt"], [/^(?:back|barrel)/, "back"], [/^(?:tail|pony|trunk)/, "tail"], [/^wing/, "wing"], [/^held/, "held"]];
const within = (l: readonly P2[], x: number, y: number): boolean => { let s = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const a = l[i], b = l[j]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) s = !s; } return s; };
/** is this point inside a shape (its lines, even-odd) */
export const inShape = (ls: readonly (readonly P2[])[], x: number, y: number): boolean => ls.reduce((s, l) => (within(l, x, y) ? !s : s), false);

/** somebody drawn without a stage (a sheet, a picker): their recipe in the pose they were given. With the reel's style they have the body they have in the reel */
export const alone = (d: ActorDraw, reel?: { template?: string }): FigNow => ({ recipe: reel?.template ? castOf(d.char, reel) : recipeOf(d.char), sec: d.frame / 30, talk: d.talk, blink: d.blink, a: { who: d.char.id, x: 0, y: 0, scale: 1, face: 1, pose: d.pose, mood: d.mood, held: null, look: d.look, moveT: 1, walking: false, spot: "" } as unknown as FigNow["a"] });
/** (the cast is kept by its list: one list for each person) */
const lists = new WeakMap<object, ActorDraw["char"][]>();
const castOf = (c: ActorDraw["char"], reel: { template?: string }): Recipe => { let l = lists.get(c); if (!l) lists.set(c, (l = [c])); return recipesOf({ characters: l, template: reel.template } as Parameters<typeof recipesOf>[0]).get(c.id) ?? recipeOf(c); };

/**
 * Close up, most of a body is outside the picture: legs of two metres that nobody sees, with all their dots. The pieces are cut off well
 * outside of what is seen, so no line, shade or dot in the picture knows of it. The cut goes in steps, or a slow move would make a new
 * drawing in every frame. Somebody who is wholly in the picture is not touched at all.
 */
const ASIDE = 170, STEP = 120;
export function seenOnly(n: FigNow, w: Win | undefined): FigNow {
  if (!w || n.a.ride) return n; const b = bodyOf(n.recipe), tall = b.H * unitPx(n.a, b);
  if (w.x0 < -tall && w.x1 > tall && w.y0 < -tall * 1.5 && w.y1 > tall * 0.4) return n;
  const lo = (v: number) => Math.floor((v - ASIDE) / STEP) * STEP, hi = (v: number) => Math.ceil((v + ASIDE) / STEP) * STEP; return { ...n, win: { x0: lo(w.x0), y0: lo(w.y0), x1: hi(w.x1), y1: hi(w.y1) } };
}
const out = (b: Win, w: Win) => b.x0 < w.x0 || b.x1 > w.x1 || b.y0 < w.y0 || b.y1 > w.y1;
/** a convex piece without what lies outside; [] when nothing is left */
function cutTo(q: P2[], w: Win): P2[] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of q) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x0 >= w.x0 && x1 <= w.x1 && y0 >= w.y0 && y1 <= w.y1) return q; if (x1 < w.x0 || x0 > w.x1 || y1 < w.y0 || y0 > w.y1) return [];
  let l = q; for (const [i, at, s] of [[0, w.x0, 1], [0, w.x1, -1], [1, w.y0, 1], [1, w.y1, -1]] as const) { const out: P2[] = []; for (let k = 0, j = l.length - 1; k < l.length; j = k++) { const a = l[j], b = l[k], u = (a[i] - at) * s, v = (b[i] - at) * s; if (u < 0 !== v < 0) { const t = u / (u - v); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } if (v >= 0) out.push(b); } l = out; }
  return l.length > 2 ? l : [];
}

const recent = new Map<string, Fig>(), shapes = new Map<string, Drawn>();
/** what has been worked out and what was kept, for a measurement (scripts) */
export const figureWork = { asked: 0, kept: 0, reused: 0, built: 0, /** lumps taken from before, lumps outlined anew */ lumps: 0, melted: 0 };
/** begin with nothing kept (a check that the pictures are the same without it) */
export const forget = () => { recent.clear(); shapes.clear(); lumps.clear(); };
/** one lump of a body (an arm, the head) as it was last drawn: while an arm goes up, the trunk is not drawn again */
const lumps = new Map<string, Pick<FigGroup, "line" | "d" | "regions" | "more">>();
/** the points of a lump as one number, to a third of a px (two seeds, so that two lumps never pass for one) */
const printOf = (g: { pieces: Piece[] }, px: number): string => { let a = 17, b = 7919; for (const p of g.pieces) { a = (Math.imul(a, 31) + (p.behind ? 5 : 3)) | 0; for (const q of p.polys) { b = (Math.imul(b, 37) + q.length) | 0; for (const [x, y] of q) { const u = Math.round(x * px * 3), v = Math.round(y * px * 3); a = (Math.imul(a, 31) + u) | 0; a = (Math.imul(a, 31) + v) | 0; b = (Math.imul(b ^ u, 16777619) + v) | 0; } } } return `${a},${b}`; };
/**
 * A pose as a drawing holds it: whole degrees and small steps, and what sways by itself goes on in every fourth frame. A slow lean is
 * then a few drawings and not one for every frame. A walk and a run stay as smooth as they are told.
 */
const HELD = 4 / 30;
function settled(act: Acting): Acting {
  const to = (v: unknown, n: number): unknown => (typeof v === "number" ? Math.round(v / n) * n : Array.isArray(v) ? v.map((q) => to(q, n)) : v), all = <T extends object>(o: T | undefined, n: (key: string) => number): T | undefined => o && (Object.fromEntries(Object.entries(o).map(([k, v]) => [k, to(v, n(k))])) as T), deg = (p?: Acting["pose"]) => all(p, () => 1) as Acting["pose"];
  const life = act.life && { ...all(act.life, (k) => (/^(?:x|z|dip)$/.test(k) ? 0.004 : /^(?:roll|turn|side)$/.test(k) ? 1 : 0.02)), ...(act.life.strike ? { strike: { ...act.life.strike, from: deg(act.life.strike.from), to: deg(act.life.strike.to), k: to(act.life.strike.k, 0.04) } } : {}) };
  return { ...act, pose: act.pose && ({ ...deg(act.pose), ...(act.pose.finger === undefined ? {} : { finger: act.pose.finger }) } as Acting["pose"]), ...(life ? { life: life as Acting["life"] } : {}), ...(act.reach ? { reach: act.reach.map((q) => ({ ...q, to: to(q.to, 0.004) as P3, k: to(q.k ?? 1, 0.04) as number })) } : {}), ...(act.lookAt ? { lookAt: act.lookAt.map((v) => Math.round(v)) as P3 } : {}) };
}
const keep = <T,>(m: Map<string, T>, k: string, v: T, most: number): T => { if (m.size >= most) m.delete(m.keys().next().value!); m.set(k, v); return v; };
/** numbers finer than anyone sees do not make another drawing */
const fine = (_: string, v: unknown) => (typeof v === "number" ? Math.round(v * 500) / 500 : v);
/**
 * The groups of one actor at one moment. Never throws on a recipe that was read by readRecipe.
 *
 * A figure seen by a planned camera is drawn ONCE per pose and kept: the way it is turned goes in steps (recipe/view.ts stepped), its
 * size is the one the set-up began with (stage.tsx `k`), and as long as its bones stand where they stood the outlines are the same
 * ones, however the mouth and the eyes go. A creep or a push never works a figure out again; a step, a cut and an arc do.
 */
export function figureAt(n: FigNow): Fig {
  if (n.only) { const f = figureAt({ ...n, only: undefined }); return { ...f, shadow: null, groups: f.groups.filter((g) => g.name === n.only) }; }
  const body = bodyOf(n.recipe), px = unitPx(n.a, body), act0 = n.acting ?? actingFor(n, body, px), seen = (act0 as { seen?: View }).seen, held = !!seen && !act0.walk && !n.a.ride, act = held ? settled(act0) : act0; figureWork.asked++;
  if (held) n = { ...n, sec: Math.floor(n.sec / HELD + 1e-6) * HELD };
  const key = `${body.key}${n.a.spot?.endsWith(".mouth") ? "^" : ""}|${px.toFixed(2)}|${n.sec.toFixed(3)}|${n.held ? 1 : 0}|${n.worn?.length ?? 0}${n.stain ? "s" : ""}${n.headYaw ?? ""}${n.turn ? JSON.stringify(n.turn) : ""}${winKey(n)}|${seen ? JSON.stringify({ ...act, seen: stepped(seen) }, fine) : JSON.stringify(act)}`, had = recent.get(key);
  // the drawing is the same; what is in the hand moves by itself
  if (had) { figureWork.kept++; return n.held || n.worn?.length ? { ...had, groups: dress(had.groups, n, had) } : had; }
  return keep(recent, key, build(n, body, px, act, key), 40);
}
const winKey = (n: FigNow): string => (n.win ? `w${n.win.x0},${n.win.y0},${n.win.x1},${n.win.y1}` : "") + (n.coarse ? `c${n.coarse}` : "");
/** where every bone stands and how it is seen, as a word: the outlines of a body are the same whenever this is */
function standing(f: Frame, v: View, body: Body, px: number, n: FigNow): string {
  let s = `${body.key}${n.a.spot?.endsWith(".mouth") ? "^" : ""}|${px.toFixed(1)}|${v.yaw}|${v.pitch}|${v.lens?.map((q) => q.toFixed(3)) ?? ""}|${f.post}${f.kneels ?? ""}${[...f.hidden].join()}|${n.turn ? JSON.stringify(n.turn) : ""}${winKey(n)}`;
  // half a stage px of a grown-up: nobody sees less
  for (const id in f.bones) { const b = f.bones[id]; s += `|${b.p.map((q) => Math.round(q * 1000)).join()}`; for (const q of [b.x, b.y, b.z]) s += `,${q.map((w) => Math.round(w * 100)).join()}`; }
  return s;
}

/** a phone at an ear lies along the cheek, from the ear down to the mouth, whichever way the wrist is turned */
const b0 = (n: FigNow) => bodyOf(n.recipe).head.onBody;
type Look = Pick<Fig, "head" | "at" | "frame" | "view">;
/** things in hands and on heads, put on their groups */
function dress(groups: FigGroup[], n: FigNow, fig: Look & Pick<Fig, "px">): FigGroup[] {
  let atEar = ""; const heldOn = new Map<string, FigGroup["held"]>(), wornOn = new Map<string, FigGroup["worn"]>(), v = fig.view;
  if (n.held) for (const h of fig.frame.held.slice(0, 1)) {
    const g = fig.frame.joints.graspers[h.grasper], p = fig.at(h.at.p), t = project([h.at.p[0] + h.at.y[0], h.at.p[1] + h.at.y[1], h.at.p[2] + h.at.y[2]], v), o = project(h.at.p, v);
    // seen nearly end-on a thing would spin on a hair: it keeps upright then
    // something long held out to somebody stands up in the hand, it is not a spear pointed at them
    const out = n.held.size > 0.24 * fig.px ? Math.min(1, 2 * Math.max(0, ...(n.reach ?? []).map((q) => (!q.ear && q.by === h.grasper ? q.k : 0)))) : 0;
    const call = n.reach?.some((q) => q.ear && q.by === h.grasper && q.k > 0.5) && !b0(n), dx = t.x - o.x, dy = t.y - o.y, l = Math.hypot(dx, dy), rot = call ? fig.head.rot - 14 : l < 0.12 ? 0 : (Math.atan2(dx, -dy) * 180) / Math.PI * Math.min(1, (l - 0.12) / 0.2);
    const arms = fig.frame.limbs.filter((q) => q.limb.use === "arm"), arm = g.by === "mouth" || g.by === "beak" ? null : arms.find((q) => { const e = q.points[q.points.length - 1]; return Math.hypot(e[0] - g.root[0], e[1] - g.root[1], e[2] - g.root[2]) >= 0 && q.points[0].every((c, i) => Math.abs(c - g.root[i]) < 1e-6); });
    const name = arm && groups.some((q) => q.name === arm.limb.id) ? arm.limb.id : groups.some((q) => q.name === "head") ? "head" : "torso";
    // a phone at an ear lies along the jaw of the head as it is drawn: from the ear down, clear of the eyes, as long as that takes
    if (call) { const R = fig.head.r, c = Math.cos((fig.head.rot * Math.PI) / 180), s = Math.sin((fig.head.rot * Math.PI) / 180), u = -0.5 * R, w = 0.42 * R, k = Math.max(0.6, Math.min(2.4, (1.2 * R) / Math.max(1, n.held.size))); atEar = name; heldOn.set(name, [{ node: <g transform={`scale(${k.toFixed(2)})`}>{n.held.node}</g>, x: fig.head.x + u * c - w * s, y: fig.head.y + u * s + w * c, rot: fig.head.rot }]); continue; }
    let turn = rot + (Math.max(-24, Math.min(24, rot)) - rot) * out + (n.held.turn ?? 0), x = p[0], y = p[1];
    // seen, not swallowed: what the fist would hide sticks out of it, on the side away from the forearm
    const word = String(n.a.held ?? ""), limb = arm && fig.frame.limbs.find((q) => q.limb.id === arm.limb.id);
    if (n.held.level) {
      // by the corner nearest the arm that holds it, so that neither the sleeve nor the fist lies over what it shows
      turn = Math.max(-7, Math.min(7, rot * 0.2)) + (n.held.turn ?? 0); if (limb) { const s = fig.at(limb.points[0]), e = fig.at(limb.points[limb.points.length - 2]), dx = fig.head.x - s[0], to = Math.abs(dx) > n.held.size * 0.1 ? dx : p[0] - e[0]; x += Math.sign(to || 1) * n.held.size * 0.36; }
    }
    // held up over the head it stands on the hands, seen whole
    else if (limb && (n.reach ?? []).some((q) => q.over && q.k > 0.4)) { turn = n.held.turn ?? 0; y -= limb.limb.end * fig.px * 0.7 + n.held.size * 0.4; }
    // held out to somebody it stands upright over the hand, between the two
    else if (limb && (n.reach ?? []).some((q) => !q.ear && q.by === h.grasper && q.k > 0.4) && !/bag|basket|case|bucket|lantern|cane|staff|stick|broom|pole|spear|lathi|oar/i.test(word)) { turn = Math.max(-8, Math.min(8, rot * 0.2)) + (n.held.turn ?? 0); { const e = limb.limb.end * fig.px; y -= n.held.full && e < 0.05 * fig.px * fig.frame.body.H ? n.held.size * 0.27 + e * 0.1 : /* (on an open hand it stands; a big fist it must clear) */ e * Math.max(0.7, Math.min((n.reach ?? []).some((q) => q.by === h.grasper && q.give) ? 1.7 : 0.85, 2.4 - (n.held.size / e) * 0.35)); /* (something small stands clear of both fists) */ } }
    else if (limb && !call && !/bag|basket|case|bucket|lantern|cane|staff|stick|broom|pole|spear|lathi|oar/i.test(word) && n.held.size < 0.5 * fig.px * fig.frame.body.H) {
      const e = fig.at(limb.points[limb.points.length - 1]), q = fig.at(limb.points[limb.points.length - 2]), R = limb.limb.end * fig.px * 1.5, S = n.held.size, back = (Math.atan2(q[0] - e[0], -(q[1] - e[1])) * 180) / Math.PI, near = Math.hypot(q[0] - e[0], q[1] - e[1]) / Math.max(1, R);
      const d = ((turn - back + 540) % 360) - 180, want = 62 * Math.min(1, near); if (Math.abs(d) < want) turn = back + (d < 0 || (d < 8 && back > 0) ? -want : want);
      // (nor lost behind a chin or a long beard: it leans out to the front there)
      { const u = (turn * Math.PI) / 180, m = R * 0.6 + S * 0.4, dx = x + Math.sin(u) * m - fig.head.x, dy = y - Math.cos(u) * m - fig.head.y, r = fig.head.r * 1.45, w = Math.max(0, Math.min(1, (r - Math.hypot(dx, dy)) / (r * 0.35))); turn += (68 - turn) * w; }
      const out2 = Math.max(0, Math.min(R * 0.95, R * 1.15 - S * 0.22)), u = (turn * Math.PI) / 180; x += Math.sin(u) * out2; y -= Math.cos(u) * out2;
    }
    // nobody spills: what is full is level, but for the last bit of the way to the mouth
    if (n.held.full) { const d = Math.hypot(x - fig.head.x, y - fig.head.y - fig.head.r * 0.5) / Math.max(1, fig.head.r), w = Math.max(0, Math.min(1, (d - 1) / 0.7)); turn += (Math.max(-5, Math.min(5, turn * 0.15)) - turn) * w * w * (3 - 2 * w); }
    heldOn.set(name, [{ node: n.held.node, x, y, rot: turn }]);
  }
  // (what is strapped on lies along the back: with somebody who swims or falls it turns with them)
  const strap = (k: string): { rot: number; at: P2; r: number } | null => { if (k !== "tank" && k !== "harness") return null; const b = fig.frame.bones, l = b[`s${fig.frame.body.spine.n - 1}`], a = b.s0 && l ? fig.at(b.s0.p) : null, c = a ? fig.at([l.p[0] + l.y[0] * fig.frame.body.spine.seg, l.p[1] + l.y[1] * fig.frame.body.spine.seg, l.p[2] + l.y[2] * fig.frame.body.spine.seg]) : null, d = a && c ? (Math.atan2(c[0] - a[0], a[1] - c[1]) * 180) / Math.PI : 0; if (!a || !c) return null; const l1 = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, /* (as long as the trunk it is on, whatever size the head) */ r = Math.max(fig.head.r * 0.8, l1 * (k === "tank" ? 0.42 : 0.44)), down = (k === "tank" ? 0.15 : 1.25) * r - 0.5 * l1; /* (the thing is drawn that far below its joint, standing on its foot: its middle comes to the middle of the back) */ return { rot: d, r, at: [c[0] + ((c[0] - a[0]) / l1) * down, c[1] + ((c[1] - a[1]) / l1) * down] }; };
  for (const w of n.worn ?? []) {
    const h = fig.head, j = fig.frame.joints, at: P2 = w.joint === "head" ? [h.x, h.y] : fig.at(w.joint === "hand" ? j.graspers[0].at : j.contacts.chin.at), name = w.joint === "hand" && groups.some((g) => g.name === "arm0") ? "arm0" : w.joint === "head" && groups.some((g) => g.name === "head") ? "head" : "torso";
    const tied = strap(w.key); wornOn.set(name, [...(wornOn.get(name) ?? []), { key: w.key, x: (tied?.at ?? at)[0], y: (tied?.at ?? at)[1], rot: w.joint === "head" ? h.rot : tied?.rot ?? 0, node: w.node(tied?.r ?? h.r) }]);
  }
  // the far hand holds something out: that arm goes before the chest, or a stout body would hide what it is all about
  if (n.held && n.by === 1 && (n.reach ?? []).some((q) => q.by === 1 && q.k > 0.3)) { const i = groups.findIndex((g) => g.name === "arm1"), j = groups.findIndex((g) => g.name === "torso"); if (i >= 0 && i < j) { const q = [...groups]; q.splice(j, 0, q.splice(i, 1)[0]); groups = q; } }
  // a hand that goes up to somebody taller: that arm is on the far side of the own head, not over the own eyes
  for (const c of n.reach ?? []) if (c.past && c.k > 0.3) { const i = groups.findIndex((g) => g.name === `arm${c.by}`), j = groups.findIndex((g) => g.name === "head"); if (i > j && j >= 0) { const q = [...groups]; q.splice(j, 0, q.splice(i, 1)[0]); groups = q; } }
  // a phone at the ear is there for the whole call: its arm is before the head, whichever way the elbow swings
  if (atEar) { const i = groups.findIndex((g) => g.name === atEar), j = groups.findIndex((g) => g.name === "head"); if (i >= 0 && i < j) { const q = [...groups]; q.splice(j, 0, q.splice(i, 1)[0]); groups = q; } }
  return groups.map((g) => ({ ...g, held: heldOn.get(g.name) ?? [], worn: wornOn.get(g.name) ?? [] }));
}

/** hair, beards and fur run together softly; a hat's brim and a shoe keep their corners */
const softness = (p: Part) => (p.what === "hair" || p.what === "beard" ? 0.022 : p.what === "limb" || p.what === "body" || p.what === "sleeve" || p.what === "leg-cloth" || p.what === "garment" ? 0.012 : 0.006);
function build(n: FigNow, body: Body, px: number, act: Acting, key: string): Fig {
  const frame = solve(body, act, n.sec), view0 = viewOf(frame), H = body.H, up = body.form === "upright" && !body.head.onBody, parts = n.turn && up ? n.turn : null, view: View = parts ? { ...view0, yaw: parts.trunk } : view0, peeps = n.a.spot?.endsWith(".mouth") && body.form !== "upright";
  const turned = !parts && n.headYaw !== undefined && view.yaw > n.headYaw + 1 && up && !view.real, hv: View = turned ? { ...view, yaw: n.headYaw! } : parts ? { ...view, yaw: parts.head } : view, lv: View = parts ? { ...view, yaw: parts.legs } : view;
  // the head as it looks from less far round, on the spot where the turned one was; legs turned their own way stay under the hip
  const off = (p: P3, v: View): P2 => { if (v === view) return [0, 0]; const a = project(p, view), b = project(p, v); return [a.x - b.x, a.y - b.y]; }, [sx, sy] = off(parts ? (frame.bones.n0 ?? frame.bones.head).p : frame.bones.head.p, hv), [lx, ly] = off(frame.bones.s0.p, lv);
  const below = (name: string) => /^(?:leg|skirt)/.test(name), atHead = (p: P3): P2 => { const q = project(p, hv); return [(q.x + sx) * px, (q.y + sy) * px]; };
  const at = (p: P3): P2 => { const q = project(p, view); return [q.x * px, q.y * px]; }, atLegs = (p: P3): P2 => { const q = project(p, lv); return [(q.x + lx) * px, (q.y + ly) * px]; }, atOf = (name: string, p: P3): P2 => (parts && name === "head" ? atHead(p) : parts && below(name) ? atLegs(p) : at(p));
  const sk = view.real ? standing(frame, view, body, px, n) : "", kept = sk ? shapes.get(sk) : undefined; if (kept) figureWork.reused++; else figureWork.built++;
  const shape = kept ?? outlines(); if (sk && !kept) keep(shapes, sk, shape, 60);
  const box = shape.box, groups: FigGroup[] = shape.groups.map((g) => ({ ...g, marks: [] })), torso = groups.find((g) => g.name === "torso");
  function outlines(): Drawn {
  const all1 = groupsOf(frame, view), moved = (g: ReturnType<typeof groupsOf>[number], x0: number, y0: number) => ({ ...g, pieces: g.pieces.map((p) => ({ ...p, polys: p.polys.map((q) => q.map(([x, y]) => [x + x0, y + y0] as P2)) })) });
  const swap = (l: typeof all1, v: View, is: (name: string) => boolean, x: number, y: number) => { const o = groupsOf(frame, v, is); return l.map((g) => { const h = is(g.name) ? o.find((q) => q.name === g.name) : undefined; return h ? moved(h, x, y) : g; }); };
  const all2 = turned || parts ? swap(all1, hv, (q) => q === "head", sx, sy) : all1, all0 = parts ? swap(all2, lv, below, lx, ly) : all2;
  // looking out of something: the rest of a long body is down inside it, not out at the back
  const raw = peeps ? all0.filter((g) => (frame.post === "sit" ? !/^(?:tail|skirt|leg[2-9])/.test(g.name) : /^(?:head|held|arm)/.test(g.name))) : all0;
  const fineness = n.coarse ?? 1, cell = Math.max(3.4, Math.min(6, H * px * 0.0105)) * fineness;
  const big = (q: P2[][]) => q.map((l) => l.map(([x, y]) => [x * px, y * px] as P2));
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }, win = n.win;
  const groups: FigGroup[] = raw.map((g) => {
    const kind = KINDS.find(([re]) => re.test(g.name))?.[1] ?? "other";
    const grainOf = (part: Part): Region["grain"] => { const s = part.shape, bone = frame.bones[s.kind === "loft" ? s.rings[0].bone : s.bone], o = bone ? atOf(g.name, bone.p) : ([0, 0] as P2), t = bone ? atOf(g.name, [bone.p[0] + bone.y[0], bone.p[1] + bone.y[1], bone.p[2] + bone.y[2]]) : ([0, -1] as P2); return { x: o[0], y: o[1], rot: (Math.atan2(t[0] - o[0], -(t[1] - o[1])) * 180) / Math.PI }; };
    const lk = sk ? `${body.key}|${g.name}|${px.toFixed(1)}|${printOf(g, px)}${winKey(n)}` : "", same0 = lk ? lumps.get(lk) : undefined;
    if (same0) { figureWork.lumps++; for (const l of same0.line) for (const [x, y] of l) { if (x < box.x0) box.x0 = x; if (x > box.x1) box.x1 = x; if (y < box.y0) box.y0 = y; if (y > box.y1) box.y1 = y; } return { name: g.name, kind, ...same0, regions: same0.regions.map((r) => ({ ...r, grain: grainOf(r.part) })), ink: same0.line.map((pts) => ({ pts, closed: true })), inkD: "", marks: [], held: [], worn: [], joint: null }; }
    figureWork.melted++;
    // runs of one colour of one thing
    const runs = new Map<string, { p: Piece; polys: P2[][] }>();
    for (const p of g.pieces) {
      const q = p.part, k = `${p.behind ? "b" : ""}${q.layer}${q.what === "ear" || q.what === "nose" || q.what === "hand" || q.what === "foot" ? q.id : ""}|${q.of ? `${q.of.list}${q.of.i}` : q.what}|${q.color}`;
      const had = runs.get(k), polys = big(p.polys); if (had) had.polys.push(...polys); else runs.set(k, { p, polys });
    }
    // (the rims of glasses stand out past a turned face: they are not part of its outline)
    // (how fine a line is goes by the whole lump, and how big a thing is by the whole thing)
    const wide = (l: P2[][]) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const q of l) for (const [x, y] of q) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { x0, y0, x1, y1 }; }, long = (b: Win) => Math.max(b.x1 - b.x0, b.y1 - b.y0), whole = new Map([...runs].map(([k, r]) => [k, wide(r.polys)])), size0 = win ? long(wide([...runs.values()].flatMap((r) => r.polys))) : 0;
    const count = runs.size, alone1 = count === 1;
    // (a pattern is laid out over the whole of its cloth)
    if (win) for (const [k, r] of runs) { if (r.p.part.pattern && r.p.part.pattern !== "none") continue; r.polys = r.polys.flatMap((q) => { const c = cutTo(q, win); return c.length ? [c] : []; }); if (!r.polys.length) runs.delete(k); }
    const all: P2[][] = []; for (const r of runs.values()) if (r.p.part.what !== "glasses" && (!r.p.behind || kind === "skirt" || g.pieces.length === 1)) for (const q of r.polys) all.push(q);
    if (!all.length) for (const r of runs.values()) all.push(...r.polys);
    const line = melt(all, { blend: 0.012 * H * px, cell: Math.max(cell, size0 / 150) });
    for (const l of line) for (const [x, y] of l) { if (x < box.x0) box.x0 = x; if (x > box.x1) box.x1 = x; if (y < box.y0) box.y0 = y; if (y > box.y1) box.y1 = y; }
    const regions: Region[] = [...runs].map(([k, r]) => {
      const size = long(whole.get(k)!), mark = r.p.part.what === "mark", one = r.polys.length === 1, small = size < cell * 5;
      const same = alone1; // the whole lump is one thing: its line is the outline
      const l = same ? line : mark || one ? r.polys : melt(r.polys, { blend: softness(r.p.part) * H * px, cell: Math.max(small ? 2.4 * fineness : cell, win ? size / 150 : 0) });
      return { key: k, part: r.p.part, color: r.p.part.color, behind: !!r.p.behind, mark, line: l, d: l.map((q) => (mark || (one && q.length < 7) ? straight(q) : soft(q))).join(""), grain: grainOf(r.p.part), size, ...(win && out(whole.get(k)!, win) ? { whole: whole.get(k)! } : {}) };
    });
    const more = regions.length < count, d = line.map((q) => soft(q)).join(""); if (lk) keep(lumps, lk, { line, d, regions, more }, 400);
    return { name: g.name, kind, line, d, more, ink: line.map((pts) => ({ pts, closed: true })), inkD: "", regions, marks: [], held: [], worn: [], joint: null };
  });
  const torso = groups.find((g) => g.name === "torso"), skirt = groups.find((g) => g.name === "skirt"), order = (g?: FigGroup) => (g ? groups.indexOf(g) : -1);
  // where a limb grows out of the trunk its line stays open
  for (const g of groups) {
    const limb = frame.limbs.find((q) => q.limb.id === g.name); let root: P2 | null = null, R = 0;
    if (limb) { root = atOf(g.name, limb.points[0]); R = limb.limb.r0 * px * (g.kind === "leg" ? 1.9 : 1.75); }
    else if (g.kind === "head" && !body.head.onBody) { const nk = frame.bones.n0?.p ?? frame.bones.head.p; root = at(nk); R = Math.max(body.neck.r, 0.02) * px * 1.7; }
    if (root && torso && torso !== g) {
      const host = [torso, ...(skirt && order(skirt) < order(g) ? [skirt] : [])].filter((h) => order(h) < order(g)); if (host.length) g.joint = { x: root[0], y: root[1], r: R }; if (host.length) g.ink = g.ink.flatMap((l) => openAt(l.pts, (p) => Math.hypot(p[0] - root![0], p[1] - root![1]) < R && host.some((h) => inShape(h.line, p[0], p[1]))));
    }
    g.inkD = g.ink.map((l) => soft(l.pts, l.closed)).join("");
  }
  // (nothing of them in the picture: where they stand is still a place)
  if (box.x0 > box.x1) { box.x0 = box.x1 = 0; box.y0 = box.y1 = 0; }
  return { groups, box };
  }
  // the face
  const face = groups.find((g) => g.name === (body.head.onBody ? "torso" : "head")), eyes: P2[] = []; let mouth: P2 | null = null;
  const marks0 = faceMarks(frame).map((m) => { const c = project(m.c, hv); return { m, c, nz: project([m.c[0] + m.n[0], m.c[1] + m.n[1], m.c[2] + m.n[2]], hv).z - c.z }; }), isEye = (q: { m: { id: string } }) => /^eye(?:-1|0|1)/.test(q.m.id);
  // a cheek that is seen has its eye: where both have just gone round the edge, the nearer one is drawn inside it. From behind there is only hair
  const lost = marks0.some((q) => isEye(q) && q.nz >= 0.12) ? null : marks0.filter((q) => isEye(q) && q.nz > -0.5).sort((a, b) => b.nz - a.nz)[0], side = lost && /^eye(?:-1|0|1)/.exec(lost.m.id)![0], hx = project(frame.bones.head.p, hv), top = project([frame.bones.head.p[0] + frame.bones.head.y[0], frame.bones.head.p[1] + frame.bones.head.y[1], frame.bones.head.p[2] + frame.bones.head.y[2]], hv);
  const inward = (): P2 => { const ux = top.x - hx.x, uy = top.y - hx.y, l = Math.hypot(ux, uy) || 1, nx = -uy / l, ny = ux / l, out = (lost!.c.x - hx.x) * nx + (lost!.c.y - hx.y) * ny, go = -Math.sign(out) * Math.max(0, Math.abs(out) - body.head.rx * 0.6); return [nx * go * px, ny * go * px]; }, shift: P2 = lost ? inward() : [0, 0];
  for (const { m, c, nz } of marks0) {
    const moved = !!side && new RegExp(`^${side}(?!\\d)`).test(m.id); if (nz < 0.12 && !moved) continue;
    const pts = m.pts.map((p): P2 => { const q = atHead(p); return moved ? [q[0] + shift[0], q[1] + shift[1]] : q; }), mc: P2 = [(c.x + sx) * px + (moved ? shift[0] : 0), (c.y + sy) * px + (moved ? shift[1] : 0)];
    if (m.what === "pupil" || m.what === "visor") eyes.push(mc); if (m.what === "mouth" && !mouth) mouth = mc;
    face?.marks.push({ id: m.id, what: m.what, pts, closed: m.closed, d: soft(pts, m.closed), color: m.color, w: Math.max(1.5, (m.w ?? 0.01) * px), c: mc });
  }
  // a raised or pointing finger: said by the pose, drawn on the near hand
  const fin = (act.pose?.finger ?? 0), a0 = frame.limbs.find((q) => q.limb.use === "arm"), onto = a0 && groups.find((g) => g.name === a0.limb.id);
  if (fin > 0.55 && a0 && onto && !act.hold?.length) { const e = at(frame.joints.graspers[0].at), p = at(a0.points[a0.points.length - 2]), l = Math.hypot(e[0] - p[0], e[1] - p[1]) || 1, w = Math.max(5, a0.limb.end * px * 0.36); onto.finger = { x: e[0], y: e[1], rot: (Math.atan2((e[0] - p[0]) / l, -(e[1] - p[1]) / l) * 180) / Math.PI * 0.6, l: a0.limb.end * px * 2.5 * fin, w, color: onto.regions.find((q) => q.part.what === "hand")?.color ?? n.recipe.colors.skin }; }
  if (n.stain && torso) { /* on the chest, over the arms at rest, and broad: seen from the front, from the side and in a picture of the face */ const c = project(frame.joints.contacts.belly.at, view), n0 = frame.bones.n0?.p, top = n0 ? project(n0, view) : c, G = body.girth(0.6), r = Math.max(18, G.rx * px * 0.56), k = 0.52; torso.stain = { x: (c.x * 0.72 * (1 - k) + (top.x * 0.55 + c.x * 0.4) * k) * px, y: Math.max((c.y * (1 - k) + top.y * k) * px, top.y * px + r * 0.8), r }; }
  const hp = atOf("head", frame.bones.head.p), top0 = atOf("head", [frame.bones.head.p[0] + frame.bones.head.y[0], frame.bones.head.p[1] + frame.bones.head.y[1], frame.bones.head.p[2] + frame.bones.head.y[2]]);
  const head = { x: hp[0], y: hp[1], r: Math.max(body.head.h, body.head.rx) * px, rot: (Math.atan2(top0[0] - hp[0], -(top0[1] - hp[1])) * 180) / Math.PI };
  const low = [...frame.joints.feet.map((q) => atOf("leg0", q.at)), ...(frame.post === "ground" || frame.post === "lie" ? [[box.x0 * 0.8, 0] as P2, [box.x1 * 0.8, 0] as P2] : [])], xs = low.filter((p) => p[1] > -0.12 * H * px).map((p) => p[0]);
  const wide = body.girth(0.3).rx * px, mid = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : (box.x0 + box.x1) / 2, rx = Math.max(wide * 1.25, xs.length ? (Math.max(...xs) - Math.min(...xs)) / 2 + wide * 0.7 : (box.x1 - box.x0) * 0.4);
  const shadow = act.lift || n.a.lift || (n.a as { aloft?: boolean }).aloft || /* (carried by the world: its shade is on the ground, stage/holds.tsx) */ frame.post === "free" || frame.post === "ride" || (frame.post === "sit" && frame.settle > 0.5) || body.form === "fish" ? null : { x: mid, y: 0, rx, ry: Math.min(rx * 0.2, 24) };
  const look = { head, at, frame, view, px };
  return { key, px, body, frame, view, groups: dress(groups, n, look), shadow, head, eyes, mouth: mouth ?? [head.x, head.y + head.r * 0.4], box, at, atOf };
}
/** a closed line without the points that `drop` names: what is left, in open pieces */
function openAt(l: P2[], drop: (p: P2) => boolean): { pts: P2[]; closed: boolean }[] {
  const cut = l.map(drop), N = l.length, first = cut.findIndex((c, i) => c && !cut[(i + 1) % N]);
  if (first < 0) return cut[0] ? [] : [{ pts: l, closed: true }];
  const out: { pts: P2[]; closed: boolean }[] = []; let cur: P2[] = [];
  for (let k = 1; k <= N; k++) { const i = (first + k) % N; if (cut[i]) { if (cur.length > 2) out.push({ pts: cur, closed: false }); cur = []; } else cur.push(l[i]); }
  if (cur.length > 2) out.push({ pts: cur, closed: false });
  return out;
}

/** What a hand holds, in its place: paint it just before the group it belongs to. */
export const Held: React.FC<{ of: FigGroup }> = ({ of }) => (of.held.length ? <>{of.held.map((h, i) => <g key={i} transform={`translate(${h.x.toFixed(1)} ${h.y.toFixed(1)}) rotate(${h.rot.toFixed(1)})`}>{h.node}</g>)}</> : null);
/** What is worn on its own by now: paint it just after the group. */
export const WornOn: React.FC<{ of: FigGroup }> = ({ of }) => (of.worn.length ? <>{of.worn.map((w) => <g key={w.key} transform={`translate(${w.x.toFixed(1)} ${w.y.toFixed(1)}) rotate(${w.rot.toFixed(1)})`}>{w.node}</g>)}</> : null);

// ───────────── the pen ─────────────
/** where lines at `angle` degrees, `gap` px apart, cross a shape: pairs of points, in and out. They are counted from (ox, oy), so they move with it */
export function scan(ls: readonly (readonly P2[])[], angle: number, gap: number, ox = 0, oy = 0): [P2, P2][] {
  const c = Math.cos((angle * Math.PI) / 180), s = Math.sin((angle * Math.PI) / 180), rows = new Map<number, number[]>();
  for (const l of ls) for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
    const ax = l[j][0] - ox, ay = l[j][1] - oy, bx = l[i][0] - ox, by = l[i][1] - oy, u0 = ax * c + ay * s, v0 = -ax * s + ay * c, u1 = bx * c + by * s, v1 = -bx * s + by * c; if (v0 === v1) continue;
    const lo = Math.min(v0, v1), hi = Math.max(v0, v1); for (let k = Math.ceil(lo / gap); k * gap < hi; k++) { const t = (k * gap - v0) / (v1 - v0); (rows.get(k) ?? rows.set(k, []).get(k)!).push(u0 + (u1 - u0) * t); }
  }
  const out: [P2, P2][] = [], P = (u: number, v: number): P2 => [ox + u * c - v * s, oy + u * s + v * c];
  for (const k of [...rows.keys()].sort((a, b) => a - b)) { const r = rows.get(k)!.sort((a, b) => a - b); for (let i = 0; i + 1 < r.length; i += 2) out.push([P(r[i], k * gap), P(r[i + 1], k * gap)]); }
  return out;
}
const f1 = (v: number) => v.toFixed(1), jog = (k: number) => { const q = Math.sin(k * 12.9898 + 4.1) * 43758.5453; return q - Math.floor(q); };
/** Pen strokes for shade: they start at the edge that `angle` points to and end inside, no two as long (`deep` px at most). A path to stroke. */
export function hatchIn(ls: readonly (readonly P2[])[], o: { angle?: number; gap?: number; deep?: number; x?: number; y?: number; inset?: number; /** none that start in here (a group's joint) */ skip?: { x: number; y: number; r: number } | null } = {}): string {
  const { angle = -48, gap = 8, deep = 30, x = 0, y = 0, inset = 2, skip } = o; let d = "";
  scan(ls, angle, gap, x, y).forEach(([a, b], i) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < gap * 0.8 || (skip && Math.hypot(b[0] - skip.x, b[1] - skip.y) < skip.r * 1.15)) return; const n = Math.min(l * 0.46, deep * (0.55 + 0.45 * jog(i))), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; d += `M${f1(b[0] - ux * inset)} ${f1(b[1] - uy * inset)}L${f1(b[0] - ux * (inset + n))} ${f1(b[1] - uy * (inset + n))}`; });
  return d;
}
/** A shape filled in with one pen, to and fro without lifting it: dark hair, a black shoe. A path to stroke with about 0.7 of the gap. */
export function scribbleIn(ls: readonly (readonly P2[])[], o: { angle?: number; gap?: number; x?: number; y?: number; inset?: number } = {}): string {
  const { angle = -52, gap = 6, x = 0, y = 0, inset = 2.5 } = o; let d = "", last: P2 | null = null, flip = false;
  for (const [a, b] of scan(ls, angle, gap, x, y)) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < inset * 2.4) { last = null; continue; }
    const ux = ((b[0] - a[0]) / l) * inset, uy = ((b[1] - a[1]) / l) * inset, p: P2 = [a[0] + ux, a[1] + uy], q: P2 = [b[0] - ux, b[1] - uy], [s, e] = flip ? [q, p] : [p, q];
    d += `${last && Math.hypot(last[0] - s[0], last[1] - s[1]) < gap * 2.6 ? "L" : "M"}${f1(s[0])} ${f1(s[1])}L${f1(e[0])} ${f1(e[1])}`; last = e; flip = !flip;
  }
  return d;
}
