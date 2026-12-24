import type { Contact as ComicContact } from "../stage/comic";
import type { Moment } from "../../lib/looks/direction/types";
import { readSubject } from "../stage/subject";
import type { PropPath } from "../stage/travel";
import type { Action, ActorKey, Bind, CamKey, Combat, Crowd, Curve, OverlayItem, ReplayPlan, Shot, ShotLink, Vfx, WaterPlan } from "../stage/types";

/**
 * A SHOT PATCH: what a planner (a fight, a kabaddi raid, a cricket run-out, a documentary beat) adds to one shot, in
 * the very fields the stages already read: actor keys (play.ts actorAt), actions (action.ts: hits, falls, throws),
 * the fight's grapple beats (grapple.ts), camera keys with moves (camera2.ts), shakes, sound words and hand-written
 * comic marks (comic.tsx), visual effects (vfx.tsx), curves (curves.ts: an actor's dx, dy, rot; a HUD's value),
 * overlays (overlay/spec.ts: score bug, timer, splash, labels), crowds (crowd/plan.ts), props on paths (travel.ts).
 *
 * Nothing here draws. A planner is a pure function from a few words of intent to a patch; `applyPatch` merges the
 * patch onto a shot. Every field is optional and only what the planner set is touched (T4: a shot that gets no
 * patch is the shot it was). Contacts are not invented here: a `hit` action, a fall, a path's bounce or a grapple
 * beat lands on the contact bus (contact.ts) on the frame the picture shows it; `contacts` only carries the marks
 * the bus never makes (a whoosh past a dodge, a clash of sticks, a bonk on a block).
 */

export type Lang = "bn" | "en";
/** a camera wish a renderer or the edit layer may act on: a 2-4 frame hold on an impact, slow motion on the big hit */
export type CamHint = { kind: "impact_frame" | "slowmo" | "whip" | "cutaway" | "follow"; t: number; on?: string; frames?: number; speed?: number };
/** a designed prop the reel must carry as a Thing (the studio turns `words` into one with the prop library) */
export type NeedThing = { id: string; words: string; for?: string };
/** a follow-up shot the planner suggests (an instant replay in slow motion of the shot it planned) */
export type ExtraShot = { link: ShotLink; replay: ReplayPlan; time?: { speed: number }; cam: CamKey[]; overlay?: OverlayItem[] };
/** where the place should be (a court, a pitch, a river bank): words for the place system, or a set plan sketch */
export type SetWish = { place: "outdoor" | "room"; backdrop?: string; light?: "day" | "evening" | "night" | "lit"; words: string; pieces?: { id: string; kind: string; thing?: string; x: number }[] };

export type ShotPatch = {
  actors?: Record<string, ActorKey[]>;
  actions?: Action[];
  combat?: Combat;
  binds?: Bind[];
  cam?: CamKey[];
  shakes?: number[];
  fx?: { t: number; text: string; at: string }[];
  vfx?: Vfx[];
  curves?: Curve[];
  overlay?: OverlayItem[];
  crowds?: Crowd[];
  paths?: PropPath[];
  /** the shot's water (a river for a boat race): only set when the shot has none of its own */
  water?: WaterPlan;
  subject?: string;
  /** comic marks the contact bus does not make (comic.tsx readContacts' hand-written shape) */
  contacts?: (Omit<ComicContact, "at"> & { at: string | { x: number; y: number } })[];
  title?: Shot["title"];
  lines?: { who: string; text: string; t: number }[];
  /** not shot fields: what the caller needs to know or do */
  things?: NeedThing[];
  hints?: CamHint[];
  extra?: ExtraShot[];
  set?: SetWish;
  /** a narrator's words for the shot (non-fiction), in the reel's language */
  narration?: string;
  /** an era and year the shot should be read in (non-fiction re-enactments: the archival grade follows the era) */
  era?: { era: string; year?: number; grade: string };
  /** why something asked for was changed or left out (respect rules, tone caps, budgets) */
  notes: string[];
};

export const emptyPatch = (): ShotPatch => ({ notes: [] });

// ───────────── small, lenient helpers every planner shares ─────────────
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
export const num = (v: unknown): number | undefined => { const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : undefined; };
/** shot time rounded to the 1/1000 (stable fingerprints, short JSON) */
export const r3 = (v: number) => Math.round(clamp(v) * 1000) / 1000;
export const ident = (v: unknown, max = 24): string | undefined => {
  if (typeof v !== "string") return undefined;
  const s = v.trim().slice(0, max);
  return /^[A-Za-z0-9_.\-ঀ-৿]+$/.test(s) ? s : undefined;
};
export const ids = (v: unknown, max = 8): string[] => [...new Set((Array.isArray(v) ? v : typeof v === "string" ? v.split(/[\s,]+/) : []).map((x) => ident(x)).filter((x): x is string => !!x))].slice(0, max);

/** A seeded draw in 0..1 from a seed and a salt (FNV-1a then a xorshift scramble): same inputs, same answer (T1). */
export function draw(seed: unknown, salt: string | number): number {
  let h = 2166136261 >>> 0;
  const s = `${typeof seed === "number" || typeof seed === "string" ? seed : 0}|${salt}`;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0;
  return (h % 100000) / 100000;
}
export const pickOf = <T,>(list: readonly T[], seed: unknown, salt: string | number): T => list[Math.min(list.length - 1, Math.floor(draw(seed, salt) * list.length))];

/** words in the reel's language: Bangla first */
export const say = (lang: Lang | undefined, bn: string, en: string) => (lang === "en" ? en : bn);
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
export const digits = (n: number, lang?: Lang) => (lang === "en" ? String(n) : String(n).replace(/\d/g, (d) => BN_DIGITS[Number(d)]));

/** a builder that collects a patch with the bookkeeping every planner needs */
export class PatchBuilder {
  p: ShotPatch = emptyPatch();
  key(who: string, k: ActorKey) { ((this.p.actors ??= {})[who] ??= []).push({ ...k, t: r3(k.t) }); return this; }
  action(a: Action) { (this.p.actions ??= []).push({ ...a, t: r3(a.t) }); return this; }
  cam(k: CamKey) { (this.p.cam ??= []).push({ ...k, t: r3(k.t) }); return this; }
  shake(t: number) { (this.p.shakes ??= []).push(r3(t)); return this; }
  vfx(v: Vfx) { if ((this.p.vfx ??= []).length < 6) this.p.vfx.push({ ...v, t: r3(v.t) }); return this; }
  curve(c: Curve) { if ((this.p.curves ??= []).length < 4) this.p.curves.push(c); else this.note(`at most 4 curves per shot; ${c.target}.${c.param} was left out`); return this; }
  overlay(o: OverlayItem) { if ((this.p.overlay ??= []).length < 6) this.p.overlay.push(o); else this.note(`at most 6 overlays per shot; ${o.id} was left out`); return this; }
  crowd(c: Crowd) { if ((this.p.crowds ??= []).length < 2) this.p.crowds.push(c); return this; }
  path(pp: PropPath) { if ((this.p.paths ??= []).length < 3) this.p.paths.push(pp); else this.note(`at most 3 props on paths per shot; ${pp.id} was left out`); return this; }
  mark(c: NonNullable<ShotPatch["contacts"]>[number]) { if ((this.p.contacts ??= []).length < 12) this.p.contacts.push({ ...c, t: r3(c.t) }); return this; }
  fx(t: number, text: string, at = "room") { (this.p.fx ??= []).push({ t: r3(t), text, at }); return this; }
  thing(n: NeedThing) { if (!(this.p.things ??= []).some((x) => x.id === n.id)) this.p.things.push(n); return this; }
  hint(h: CamHint) { (this.p.hints ??= []).push({ ...h, t: r3(h.t) }); return this; }
  note(m: string) { if (!this.p.notes.includes(m)) this.p.notes.push(m); return this; }
  done(): ShotPatch {
    const p = this.p;
    // every list in time order, so a renderer that walks them in order sees them as they happen
    // keys at the same moment become one key (the later wish wins): a recovery and the next wind-up never fight
    for (const [who, list] of Object.entries(p.actors ?? {})) {
      list.sort((a, b) => a.t - b.t);
      const merged: ActorKey[] = [];
      for (const k of list) { const last = merged[merged.length - 1]; if (last && last.t === k.t) merged[merged.length - 1] = { ...last, ...k }; else merged.push(k); }
      p.actors![who] = merged;
    }
    p.actions?.sort((a, b) => a.t - b.t);
    p.cam?.sort((a, b) => a.t - b.t);
    p.vfx?.sort((a, b) => a.t - b.t);
    p.shakes?.sort((a, b) => a - b);
    p.fx?.sort((a, b) => a.t - b.t);
    p.contacts?.sort((a, b) => a.t - b.t);
    p.hints?.sort((a, b) => a.t - b.t);
    if (p.shakes) p.shakes = [...new Set(p.shakes)];
    return p;
  }
}

/** a camera wish of a planner, as the shot planner takes it (studio/finish.ts Hint) */
export type PatchHint = Omit<Moment, "id" | "heat" | "newPlace"> & { heat?: Moment["heat"] };
/** The camera keys of a planner as things to be seen: near ones on somebody are the blow or its answer, far ones the play as a whole. */
export function camAsks(cam: readonly CamKey[], scene: number, people: ReadonlySet<string>): PatchHint[] {
  const l = [...cam].sort((a, b) => a.t - b.t);
  return l.flatMap((k, i): PatchHint[] => {
    const t0 = clamp(k.t), t1 = clamp(l[i + 1]?.t ?? 1); if (t1 - t0 < 0.05) return [];
    const who = k.on && people.has(k.on) ? k.on : undefined, near = k.size === "close" || k.size === "medium" || k.size === "insert", base = { scene, t0, t1, must: false, heat: 3 as const };
    if (near || k.size === "two") return who || k.on ? [{ ...base, purpose: k.size === "insert" || !who ? "thing" : /^(?:punch|crash)/.test(String(k.move ?? "")) ? "turn" : "contact", ...(who ? { who } : { thing: k.on }) }] : [];
    // (the plain wide is what the planner takes anyway; one that looks up after a ball, or pulls out, is asked for)
    return /^(?:tilt_up|pull)/.test(String(k.move ?? "")) ? [{ ...base, purpose: "scale" }] : [];
  });
}

/**
 * Merges a patch onto a shot. Lists are appended (actor keys per actor, then sorted by time), the camera keys of the
 * patch REPLACE the shot's from the patch's first key on (a planner's framing is the shot's framing for its span),
 * single fields (combat, subject, title) are set only when the patch has them. Never throws; junk in, the shot out.
 * `asks` (a new reel): the shot's camera is left alone, and what the planner wanted seen is added to that list instead.
 */
export function applyPatch(shot: Shot, patch: ShotPatch | null | undefined, asks?: { hints: PatchHint[]; scene: number }): Shot {
  if (!patch || typeof patch !== "object" || !shot || typeof shot !== "object") return shot;
  try {
    const out: Shot & { contacts?: unknown; lines?: unknown } = { ...shot };
    if (patch.actors && Object.keys(patch.actors).length) {
      const actors: Record<string, ActorKey[]> = { ...(shot.actors ?? {}) };
      for (const [who, keys] of Object.entries(patch.actors)) actors[who] = [...(actors[who] ?? []), ...keys].sort((a, b) => a.t - b.t);
      out.actors = actors;
    }
    const cat = <T,>(a: T[] | undefined, b: T[] | undefined, by?: (x: T) => number) => { const all = [...(a ?? []), ...(b ?? [])]; return by ? all.sort((x, y) => by(x) - by(y)) : all; };
    if (patch.actions?.length) out.actions = cat(shot.actions, patch.actions, (a) => a.t);
    if (patch.cam?.length && asks) asks.hints.push(...camAsks(patch.cam, asks.scene, new Set([...Object.keys(shot.actors ?? {}), ...Object.keys(patch.actors ?? {})])));
    else if (patch.cam?.length) { const t0 = patch.cam[0].t; out.cam = [...(shot.cam ?? []).filter((k) => k.t < t0), ...patch.cam]; }
    if (patch.shakes?.length) out.shakes = [...new Set(cat(shot.shakes, patch.shakes))].sort((a, b) => a - b);
    if (patch.fx?.length) out.fx = cat(shot.fx, patch.fx, (x) => x.t);
    if (patch.vfx?.length) out.vfx = cat(shot.vfx, patch.vfx, (x) => x.t).slice(0, 6);
    if (patch.curves?.length) out.curves = cat(shot.curves, patch.curves).slice(0, 4);
    if (patch.overlay?.length) out.overlay = cat(shot.overlay, patch.overlay).slice(0, 6);
    if (patch.crowds?.length) out.crowds = cat(shot.crowds, patch.crowds).slice(0, 2);
    if (patch.paths?.length) out.paths = cat(shot.paths, patch.paths).slice(0, 3);
    if (patch.binds?.length) out.binds = cat(shot.binds, patch.binds).slice(0, 2);
    if (patch.combat) out.combat = patch.combat;
    if (patch.water && !shot.water) out.water = patch.water;
    if (patch.subject) { const sub = readSubject(patch.subject); if (sub) out.subject = sub; }
    if (patch.title) out.title = patch.title;
    if (patch.contacts?.length) out.contacts = [...(Array.isArray(out.contacts) ? out.contacts : []), ...patch.contacts];
    return out;
  } catch {
    return shot;
  }
}
