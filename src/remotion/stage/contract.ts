import { readKeyed, readKeys } from "./curves";
import { readEras } from "./eras";
import { hash32 } from "./seed";
import { readTone } from "./tone";
import { readPropPath, readTravel } from "./travel";
import { readSurfaces } from "./surfaces";
import { readSubject } from "./subject";
import { MOODS } from "./rig";
import { SHADE_DOES } from "./shades";
import { LOOKS } from "../looks";
import type { Moment } from "../../lib/looks/direction/types";
import type { WorldBlock } from "../world/types";
import type { CamView, Carrier, MoveKind, Purpose } from "./cam";
import {
  BIND_KINDS, BRIDGE_KINDS, CARRIED_POSES, CHART_KINDS, CLOTH_ACTIONS, COVER_BEATS, CROWD_KINDS, CROWD_STATES, FORMATIONS, FRAME_SURFACES, GHOST_SHOWS,
  GRAPPLE_KINDS, GRIPS, HANDOFF_TARGETS, LENS_STATES, LINK_KINDS, LINK_VARY, MOUNT_PRESETS, OVERLAY_KINDS, PAINT_MEDIA, PAINT_ORDERS, PAINT_THEN, PANEL_LAYOUTS,
  POSTURES, REGISTERS, ROUTINE_SHAPES, ROUTINE_TRANSITIONS, SET_EVENTS, SOUND_TIERS, STITCH_VIA, TEXT_FX, TYPE_ENTRANCES, TYPE_EXITS, WRITE_MEDIA,
  type ActorKey, type ActorKeyV2, type Bind, type Bridge, type CamKey, type CamKeyV2, type CastRecord, type ClothAction, type Combat, type CombatBeat, type Crowd,
  type Curve, type FramePlan, type Grapple, type GrappleKind, type Gravity, type Intensity, type Line, type OverlayItem, type Paint, type PanelItem, type Panels,
  type Routine, type SetMotion, type SetMotionKey, type Shot, type ShotEvent, type ShotLink, type ShotV2, type SoundPlan, type Staging, type StagingV2,
  STEP_KINDS, STEP_PARTS, EASES, type Keyed, type Step, type TextFx, type TypeTrack, type Vec3, type WaterPlan, type Write, REPLAY_WORDS, type FpShotPlan, type ReplayPlan, type GlassKey, type LightKey, type ShadeKey, type ShotCue,
} from "./types";

/**
 * The lenient reader of the staging contract v2 (MASTER §1.7, §1.9): every reserved field a director may write,
 * cleaned to the typed shape in types.ts. Like the rest of the validator it repairs rather than rejects: an
 * unknown value falls back to a default or is left out WITH A NOTE, a list over its budget (T8) is cut, a rule
 * (minors, tone, frames) drops what breaks it. Nothing here throws, whatever it is handed.
 * A shot or staging with none of these fields gets nothing added.
 */

// ───────────── small readers ─────────────
type O = Record<string, unknown>;
const obj = (v: unknown): O | undefined => (v && typeof v === "object" && !Array.isArray(v) ? (v as O) : undefined);
const num = (v: unknown): number | undefined => { const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : undefined; };
const clampN = (v: unknown, a: number, b: number, d: number) => { const n = num(v); return n === undefined ? d : Math.max(a, Math.min(b, n)); };
const optN = (v: unknown, a: number, b: number) => { const n = num(v); return n === undefined ? undefined : Math.max(a, Math.min(b, n)); };
const t01 = (v: unknown, d = 0) => clampN(v, 0, 1, d);
const str = (v: unknown, max: number): string | undefined => { if (typeof v !== "string" && typeof v !== "number") return undefined; const s = String(v).replace(/\s+/g, " ").trim().slice(0, max); return s || undefined; };
/** an id as the engine writes them: lower case, digits, _ . @ - (a socket "price.line@0.6", a surface "frame.right") */
const ident = (v: unknown, max = 40): string | undefined => { const s = str(v, max)?.toLowerCase().replace(/\s+/g, "_"); return s && /^[a-z0-9_.@:()-]+$/.test(s) ? s : undefined; };
const bool = (v: unknown): boolean | undefined => (typeof v === "boolean" ? v : v === "true" ? true : v === "false" ? false : undefined);
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, Math.max(0, max)) : v === undefined || v === null ? [] : [v]);
const objs = (v: unknown): O[] => (Array.isArray(v) ? v : v && typeof v === "object" ? [v] : []).map(obj).filter((x): x is O => !!x);
function pick<T extends string>(all: readonly T[], v: unknown, d: T): T;
function pick<T extends string>(all: readonly T[], v: unknown, d?: undefined): T | undefined;
function pick<T extends string>(all: readonly T[], v: unknown, d?: T): T | undefined {
  const s = typeof v === "string" ? v.trim().toLowerCase().replace(/[\s-]+/g, "_") : undefined;
  return s && (all as readonly string[]).includes(s) ? (s as T) : d;
}
const vec3 = (v: unknown, lim: number): Vec3 | undefined => { if (!Array.isArray(v) || v.length < 2) return undefined; const p = [0, 1, 2].map((i) => clampN(v[i], -lim, lim, 0)); return [p[0], p[1], p[2]]; };
// ── readers put together from small ones, for the nested blocks : each gives the typed value, or undefined for what it cannot read ──
/** (the phantom part makes a reader fit ONE type exactly: a word missing from a list below is a type error) */
export type Rd<T> = ((v: unknown) => T | undefined) & { _?: (x: T) => void };
type Split<S extends string> = S extends `${infer A}|${infer B}` ? A | Split<B> : S;
type Must<T> = { [K in keyof T as undefined extends T[K] ? never : K]: Rd<T[K]> };
type May<T> = { [K in keyof T as undefined extends T[K] ? K : never]-?: Rd<Exclude<T[K], undefined>> };
export const E = <S extends string>(words: S): Rd<Split<S>> => { const all = words.split("|"); return (v) => (all.includes(v as string) ? (v as Split<S>) : undefined); };
export const I = <T extends number>(...all: T[]): Rd<T> => (v) => (all.includes(v as T) ? (v as T) : undefined);
export const N = (lo = -1e4, hi = 1e4, d?: number): Rd<number> => (v) => optN(v, lo, hi) ?? d;
export const T1 = N(0, 1), T0 = N(0, 1, 0), KEYED = (lo = -1e4, hi = 1e4): Rd<Keyed> => (v) => readKeyed(v, lo, hi);
export const S: Rd<string> = (v) => (typeof v === "string" && v.trim() ? v.slice(0, 60) : undefined);
export const L = <T,>(f: Rd<T>, max: number): Rd<T[]> => (v) => (Array.isArray(v) ? v.map(f).filter((x): x is Exclude<typeof x, undefined> => x !== undefined).slice(0, max) : undefined);
/** exactly n numbers */
const nums = <T extends number[]>(n: number): Rd<T> => (v) => (Array.isArray(v) && v.length === n && v.every((x) => typeof x === "number" && Number.isFinite(x)) ? (v as T) : undefined);
export const XY = nums<[number, number]>(2), XYZ = nums<[number, number, number]>(3), BOX = nums<[number, number, number, number]>(4);
/** fields that must be there (one that cannot be read leaves the whole thing out), and fields that may */
export const R = <T extends object>(must: Must<T>, may: May<T>): Rd<T> => (v) => {
  const r = obj(v), out: O = {};
  if (!r) return undefined;
  for (const [k, f] of Object.entries(must)) if ((out[k] = (f as Rd<unknown>)(r[k])) === undefined) return undefined;
  for (const [k, f] of Object.entries(may)) { const x = (f as Rd<unknown>)(r[k]); if (x !== undefined) out[k] = x; }
  return out as T;
};
export const or = <A, B>(a: Rd<A>, b: Rd<B>): Rd<A | B> => (v) => a(v) ?? b(v);
/** a written text cut to `max` grapheme clusters, never splitting a Bangla conjunct (T7) */
function graphemes(s: string, max: number): string {
  try {
    const Seg = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: string }) => { segment: (s: string) => Iterable<{ segment: string }> } }).Segmenter;
    if (Seg) { const parts = [...new Seg("bn", { granularity: "grapheme" }).segment(s)].map((x) => x.segment); return parts.length > max ? parts.slice(0, max).join("") : s; }
  } catch { /* no segmenter: fall through to code points */ }
  return Array.from(s).slice(0, max).join("");
}

// ───────────── what a shot's fields may refer to ─────────────
export type ShotCtx = {
  /** the shot's index, and how many shots the reel has */
  index: number; shotCount: number;
  /** every shot's id (undefined where a shot has none), after duplicates were dropped */
  shotIds: (string | undefined)[];
  /** the cast: people and acting things */
  who: Set<string>;
  /** set piece ids (and their things) of the shot's set */
  pieces: Set<string>;
  /** who is a child */
  minors: Set<string>;
  /** the most intensity the reel's tone shows on people (grapples need 1 or more) */
  peopleIntensity: Intensity;
  /** the shot's set and the previous shot's (a stitch with no `via` must stay in the same set) */
  set: number; prevSet: number | null;
  notes: string[];
};
const say = (c: ShotCtx, m: string) => c.notes.push(`scene ${c.index + 1}: ${m}`);

// budgets per shot (T8)
export const BUDGET = { curves: 4, crowds: 2, crowdCount: 200, onCarrier: 60, binds: 2, bindWho: 6, beats: 8, performers: 8, overlays: 6, stageOverlays: 2, handoffs: 2, events: 2, paints: 1, writes: 4, writeChars: 40, cloth: 2, panels: 3, lines: 8, inShot: 6, setKeys: 12, setEvents: 4, steps: 48, stepPath: 8 } as const;

/** sensible ranges for curve values, by parameter; anything else is kept within ±10000 */
const RANGE: Record<string, [number, number]> = {
  timeOfDay: [0, 24], weatherIntensity: [0, 1], waterLevel: [0, 1], push: [-0.5, 1], scale: [0.1, 4], alpha: [0, 1], age: [0, 120], depth: [0, 1],
  roll: [-360, 360], pitch: [-90, 90], heave: [-600, 600], sink: [0, 1], shake: [0, 1], open: [0, 1], on: [0, 1], fill: [0, 1], burn: [0, 1], value: [0, 1440], rot: [-720, 720], dx: [-3000, 3000], dy: [-3000, 3000],
};
const rangeOf = (param: string): [number, number] => RANGE[param] ?? [-10000, 10000];
/** numbers on a shot that may be fixed or a curve, and on an actor key that may be given as a curve */
const SHOT_PARAMS = new Set(["timeOfDay", "weatherIntensity", "waterLevel"]);
const SET_PARAMS = new Set(["roll", "pitch", "heave", "sink", "shake"]);

/** which grapples need at least slapstick (1) to be shown at all (§1.7.3) */
export const GRAPPLE_MIN: Record<GrappleKind, Intensity> = { shoulder_ride: 0, piggyback: 0, hug_lift: 0, cradle_carry: 0, fireman_carry: 0, drag: 0, lift: 1, carry: 1, throw: 1, slam: 1, tackle: 1, pin: 1, ankle_hold: 1, chain_tackle: 1 };
const CARRIES = new Set<GrappleKind>(["shoulder_ride", "piggyback", "hug_lift", "cradle_carry", "fireman_carry", "drag", "carry", "lift"]);

/** May `by` do grapple `kind` to `on` here? Returns why not, or undefined when it may. */
export function grappleRefused(kind: GrappleKind, by: string | undefined, on: string | undefined, c: Pick<ShotCtx, "minors" | "peopleIntensity">): string | undefined {
  if (GRAPPLE_MIN[kind] > c.peopleIntensity) return `a ${kind} needs more intensity than the tone allows`;
  const minorOn = !!on && c.minors.has(on), minorBy = !!by && c.minors.has(by);
  // adults only carry children; children of the same age may tackle in sport at slapstick
  if (minorOn && !minorBy && !CARRIES.has(kind)) return `a child is never thrown, slammed or tackled (${kind})`;
  if (minorOn && minorBy && !CARRIES.has(kind) && !(kind === "tackle" && c.peopleIntensity >= 1)) return `children only tackle each other in sport (${kind})`;
  return undefined;
}

/** Text effects on written words or a title (≤ 3, in time order); an unknown effect is dropped. */
export function readTextFx(v: unknown): TextFx[] {
  return objs(v).slice(0, 3).map((f) => {
    const kind = pick(TEXT_FX, f.kind);
    if (!kind) return undefined;
    // a glitch flickers at most twice a second (the flash linter)
    const rate = optN(f.rate, 0.5, kind === "glitch" ? 2 : 30);
    return { t: t01(f.t ?? f.at), kind, ...(rate !== undefined ? { rate } : {}), ...(num(f.d) !== undefined ? { d: clampN(f.d, 0.05, 1, 0.3) } : {}) };
  }).filter((f): f is TextFx => !!f).sort((a, b) => a.t - b.t);
}

// ───────────── the planned camera and the world round the people (cam.ts, looks/direction/types.ts, world/types.ts) ─────────────
const PURPOSE = E("hook|place|talk|listen|deed|contact|thing|ride|crowd|turn|result|look|scale|close-out") satisfies Rd<Purpose>;
const CARRIER = E("person|shadow|hands|feet|reaction|light|sound|border|note|thing|emptyPlace|drawing|panel") satisfies Rd<Carrier>;
const MOVE = E("hold|creep|push|pull|track|lead|arc|crane|pan|whip|crash|mount") satisfies Rd<MoveKind>;
/** an id of a set-up or a join: styles add their own, so it is only checked for its shape */
const NAME: Rd<string> = (v) => (typeof v === "string" && /^[\w.-]{1,40}$/.test(v) ? v : undefined);
export const FLAG: Rd<boolean> = (v) => (typeof v === "boolean" ? v : undefined);
const CUE = R<NonNullable<CamView["cue"]>>({}, { word: N(0), act: N(0), beat: N(0) });
/** every number has a default (those of `wide-front`), so a damaged set-up is still a sane picture */
const LENS = R<CamView>(
  { setup: (v) => NAME(v) ?? "wide-front", why: (v) => PURPOSE(v) ?? "place", frame: (v) => L(S, 12)(v) ?? [], yaw: N(-180, 180, 0), pitch: N(-89, 89, 0), fov: N(5, 100, 32), share: N(0.02, 4, 0.34) },
  { by: CARRIER, cue: CUE, must: FLAG, skip: FLAG, at: XY, near: R({ kind: E("shoulder|thing|door|crowd|leaves"), edge: E("l|r|b") }, { who: S }), roll: N(-45, 45), move: R({ kind: MOVE, amount: N() }, { from: T1, to: T1 }), spot: S,
    stage: (v) => { const r = obj(v), who = obj(r?.who), rest = R<Omit<NonNullable<CamView["stage"]>, "who">>({}, { drop: L(S, 12), slide: (x) => { const m = obj(x); return m && Object.fromEntries(Object.entries(m).filter((e): e is [string, number] => num(e[1]) !== undefined)); }, mirrorSet: FLAG })(v); return who && { who: Object.fromEntries(Object.entries(who).flatMap(([w, x]) => { const y = R<{ dx?: number; dz?: number; turn?: number }>({}, { dx: N(), dz: N(), turn: N(-180, 180) })(x); return y ? [[w, y]] : []; })), ...rest }; } },
);
/** The planned set-up of a key; undefined when there is none in it (neither its name nor its angle can be read). */
export const readLens = (v: unknown): CamView | undefined => { const r = obj(v); return r && (NAME(r.setup) || num(r.yaw) !== undefined) ? LENS(r) : undefined; };
const TOLD = L(R<Moment>({ id: S, t0: T1, t1: T1, purpose: PURPOSE, must: (v) => v === true, heat: (v) => I(0, 1, 2, 3)(v) ?? 0, scene: N(0, 1e4, 0), newPlace: (v) => v === true }, { who: S, to: S, thing: S, joke: FLAG, frame: L(S, 12), by: CARRIER, cue: CUE, real: FLAG }), 24);

/**
 * The world of a shot, looked at from outside only: the right kind of thing under each name. What is IN it is read with the
 * first use, by worldIn (world/read.ts), so that its long lists of words are not in the first download: read `shot.world` through worldIn.
 */
const BLOCKS = ["place", "medium", "scale", "arena"], LISTS = ["surfaces", "supports", "forces", "assemblies", "play", "formations", "explain"];
function readWorld(v: unknown): WorldBlock | undefined {
  const r = obj(v) ?? {}, out: O = {};
  for (const k of BLOCKS) if (obj(r[k])) out[k] = r[k];
  for (const k of LISTS) { const l = Array.isArray(r[k]) ? (r[k] as unknown[]).filter(obj).slice(0, 40) : []; if (l.length) out[k] = l; }
  return Object.keys(out).length ? out : undefined;
}
/** What each style keeps on the shot: plain JSON, at most 4 KB each. A style nobody knows, and what is no JSON or too big, is left out. */
export const OWN_BYTES = 4096;
function readOwn(v: unknown): ShotV2["own"] {
  const out: Record<string, unknown> = {};
  for (const [id, x] of Object.entries(obj(v) ?? {})) {
    if (x === null || !Object.hasOwn(LOOKS, id)) continue;
    try { const s = JSON.stringify(x); if (s && new TextEncoder().encode(s).length <= OWN_BYTES) out[id] = JSON.parse(s); } catch { /* a circle: no JSON */ }
  }
  return Object.keys(out).length ? out : undefined;
}

// ───────────── the shot ─────────────
/** the v2 keys a direction's shot may carry (and the spellings a model may use for them) */
export const SHOT_V2_KEYS = ["id", "seedKey", "seed_key", "link", "time", "bridge", "timeOfDay", "time_of_day", "weatherIntensity", "weather_intensity", "water", "curves", "setMotion", "set_motion", "gravity", "crowds", "binds", "combat", "routine", "overlay", "overlays", "events", "paints", "writes", "cloth", "cloth_action", "clothActions", "panels", "type", "frame", "lines", "era", "year", "travel", "ride", "paths", "along_path", "surfaces", "lighting", "subject", "replay", "fp", "pov", "povWho", "pov_who", "hands", "tutorial", "steps", "shades", "shadows", "glass", "reflections", "lights", "down", "world", "join", "own", "told", "cues"] as const;
/** the keys of the cleaned ShotV2 (what a stored staging may hold) */
export const SHOT_V2_FIELDS = ["id", "seedKey", "link", "time", "bridge", "timeOfDay", "weatherIntensity", "water", "curves", "setMotion", "gravity", "crowds", "binds", "combat", "routine", "overlay", "events", "paints", "writes", "cloth", "panels", "type", "frame", "lines", "travel", "paths", "surfaces", "lighting", "subject", "replay", "fp", "steps", "shades", "glass", "lights", "down", "world", "join", "own", "told", "cues"] as const;

/** A shot's id: lower case, unique in the reel (a duplicate is dropped by readShotIds). */
export const shotId = (v: unknown) => { const s = str(v, 24)?.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, ""); return s || undefined; };
/** Every shot's id, duplicates dropped with a note. */
export function readShotIds(raws: readonly unknown[], notes: string[]): (string | undefined)[] {
  const seen = new Set<string>();
  return raws.map((r, i) => {
    const id = shotId(obj(r)?.id);
    if (id && seen.has(id)) { notes.push(`scene ${i + 1}: shot id "${id}" is used twice; the second was dropped`); return undefined; }
    if (id) seen.add(id);
    return id;
  });
}

/**
 * Reads every v2 field of one shot. `raw` is the director's shot (any shape); only fields that are present and
 * usable come back, so a shot with none of them returns {}. `extraCurves` are curves already read from the
 * shot's actors (an actor's `scale: [{t, v}]`): they share the shot's curve budget.
 */
export function readShotV2(raw: unknown, c: ShotCtx, extraCurves: Curve[] = []): ShotV2 & { era?: string; year?: number } {
  const r = obj(raw) ?? {};
  const out: ShotV2 & { era?: string; year?: number } = {};
  const has = (k: string) => r[k] !== undefined && r[k] !== null;
  const known = (id: string | undefined) => !!id && (c.who.has(id) || c.pieces.has(id));

  // ── A-1: id, seedKey, link, replay time ──
  const id = c.shotIds[c.index];
  if (id) out.id = id;
  if (has("link")) {
    const l = typeof r.link === "string" ? { of: r.link } : obj(r.link) ?? {};
    const of = shotId(l.of);
    if (!of || !c.shotIds.includes(of)) say(c, `a link to shot "${String(l.of)}", which does not exist, was left out`);
    else if (of === id) say(c, "a shot cannot link to itself; the link was left out");
    else {
      const vary = [...new Set(list(l.vary, 4).map((v) => pick(LINK_VARY, v)).filter((v): v is ShotLink["vary"][number] => !!v))];
      out.link = { kind: pick(LINK_KINDS, l.kind, "repeat"), of, vary };
    }
  }
  const seedKey = str(r.seedKey ?? r.seed_key, 32);
  // a linked shot draws with its source's seed, whatever it says (§1.9.1)
  if (seedKey && out.link) say(c, "a linked shot uses its source's seedKey; its own was dropped");
  else if (seedKey) out.seedKey = seedKey;
  if (has("time")) { const speed = optN(typeof r.time === "number" || typeof r.time === "string" ? r.time : obj(r.time)?.speed, 0.05, 8); if (speed !== undefined && speed !== 1) out.time = { speed }; }

  // ── A-2: bridges and stitched takes ──
  if (has("bridge") && c.index > 0) {
    const b = typeof r.bridge === "string" ? { kind: r.bridge } : obj(r.bridge) ?? {};
    const kind = pick(BRIDGE_KINDS, b.kind);
    if (!kind) say(c, `an unknown bridge "${String(b.kind)}" was left out`);
    else {
      const br: Bridge = { kind };
      if (kind === "stitch") {
        let via = pick(STITCH_VIA, b.via);
        // a seam with no wipe must continue the same set exactly; across sets it needs one
        if (!via && c.prevSet !== null && c.prevSet !== c.set) { via = "whip"; say(c, "a stitch into another place needs a wipe; a whip was used"); }
        if (via) br.via = via;
        br.run = ident(b.run, 24) ?? "oner";
      }
      out.bridge = br;
    }
  }

  // ── numbers that may be curves: time of day, weather, water ──
  const tod = readKeyed(r.timeOfDay ?? r.time_of_day, 0, 24);
  if (tod !== undefined) out.timeOfDay = tod;
  const wi = readKeyed(r.weatherIntensity ?? r.weather_intensity, 0, 1);
  if (wi !== undefined) out.weatherIntensity = wi;
  if (has("water")) {
    const w = typeof r.water === "number" || Array.isArray(r.water) ? { level: r.water } : obj(r.water) ?? {};
    const level = readKeyed(w.level, 0, 1);
    if (level !== undefined) {
      const col = typeof w.color === "string" && /^#[0-9a-f]{6}$/i.test(w.color) ? w.color.toLowerCase() : undefined;
      const wp: WaterPlan = { level };
      const flow = optN(w.flow, -1, 1);
      if (flow !== undefined) wp.flow = flow;
      if (col) wp.color = col;
      // Phase 2 (A6): what the water is and where it lies; regions and floats for a richer plan (waterplan.ts)
      const kind = pick(["river", "pond", "flood", "sea", "bath"] as const, w.kind), place = pick(["all", "front", "back", "left", "right", "pool"] as const, w.place ?? w.region);
      if (kind) wp.kind = kind;
      if (place) wp.place = place;
      const regions = objs(w.regions).slice(0, 4).map((g) => {
        const reg: NonNullable<WaterPlan["regions"]>[number] = {};
        const id = ident(g.id, 24), k = pick(["river", "pond", "flood", "sea", "bath"] as const, g.kind), pl = pick(["all", "front", "back", "left", "right", "pool"] as const, g.place ?? g.region), cl = pick(["clear", "muddy", "dark", "night"] as const, g.colour ?? g.color);
        if (id) reg.id = id;
        if (k) reg.kind = k;
        if (pl) reg.place = pl;
        if (cl) reg.colour = cl;
        for (const f of ["level", "flow", "x", "y", "w", "h", "bank", "shelf"] as const) { const n = f === "flow" ? optN(g[f], -1, 1) : f === "level" ? optN(g[f], 0, 1) : optN(g[f], -2000, 4000); if (n !== undefined) reg[f] = n; }
        return reg;
      }).filter((g) => Object.keys(g).length > 0);
      if (regions.length) wp.regions = regions;
      const floats = objs(w.floats).slice(0, 6).map((g) => {
        const kind = ident(g.kind ?? g.what, 16);
        if (!kind) return undefined;
        const fl: NonNullable<WaterPlan["floats"]>[number] = { kind };
        for (const f of ["x", "y", "size"] as const) { const n = optN(g[f], -2000, 4000); if (n !== undefined) fl[f] = n; }
        const st = pick(["bob", "drift", "sink"] as const, g.state);
        if (st) fl.state = st;
        const sa = optN(g.sinkAt ?? g.sink_at, 0, 1);
        if (sa !== undefined) fl.sinkAt = sa;
        return fl;
      }).filter((g): g is NonNullable<WaterPlan["floats"]>[number] => !!g);
      if (floats.length) wp.floats = floats;
      out.water = wp;
    }
  }

  // ── curves (≤ 4, T8) ──
  const curves: Curve[] = [...extraCurves];
  for (const k of objs(r.curves)) {
    const target = ident(k.target, 40), param = typeof k.param === "string" && /^[a-zA-Z][a-zA-Z0-9_]{0,23}$/.test(k.param) ? k.param : undefined;
    if (!target || !param) { say(c, "a curve with no target or parameter was left out"); continue; }
    const okTarget = target === "shot" ? SHOT_PARAMS.has(param) : target === "set" ? SET_PARAMS.has(param) : target.startsWith("ui.") || known(target);
    if (!okTarget) { say(c, `a curve on "${target}.${param}", which is not in the shot, was left out`); continue; }
    const [lo, hi] = rangeOf(param);
    const keys = readKeys(k.keys, lo, hi);
    if (!keys) { say(c, `a curve on ${target}.${param} has no usable keys`); continue; }
    curves.push({ target, param, keys, ...(bool(k.step) ? { step: true } : {}) });
  }
  if (curves.length > BUDGET.curves) say(c, `at most ${BUDGET.curves} curves per shot; ${curves.length - BUDGET.curves} left out`);
  if (curves.length) out.curves = curves.slice(0, BUDGET.curves);

  // ── gravity (A-9) first: setMotion's roll limit depends on it ──
  if (has("gravity")) {
    const g = typeof r.gravity === "string" || Array.isArray(r.gravity) ? { dir: r.gravity } : obj(r.gravity) ?? {};
    const MAG: Record<string, number> = { normal: 1, low: 0.3, moon: 0.17, zero: 0, none: 0, heavy: 2 };
    const dir: Gravity["dir"] | undefined = g.dir === "set_down" ? "set_down" : g.dir === "down" ? [0, -1, 0] : vec3(g.dir, 1);
    const magnitude = typeof g.dir === "string" && g.dir in MAG ? MAG[g.dir] : typeof g.magnitude === "string" ? MAG[g.magnitude] : optN(g.magnitude, 0, 3);
    if (Array.isArray(dir) && !dir.some((x) => x !== 0)) say(c, "a gravity with no direction was left out");
    else if (dir || magnitude !== undefined) {
      const keys = objs(g.keys).slice(0, 6).map((k) => ({ t: t01(k.t ?? k.at), dir: vec3(k.dir, 1) })).filter((k): k is { t: number; dir: Vec3 } => !!k.dir && k.dir.some((x) => x !== 0)).sort((a, b) => a.t - b.t);
      out.gravity = { dir: dir ?? [0, -1, 0], ...(magnitude !== undefined ? { magnitude } : {}), ...(keys.length ? { keys } : {}) };
    }
  }

  // ── A17: the set moves ──
  const smRaw = obj(r.setMotion ?? r.set_motion);
  if (smRaw) {
    const frame = smRaw.frame === "set" ? "set" : "world";
    const setDown = out.gravity?.dir === "set_down";
    // in set frame the camera rides the set: roll past ±30° needs gravity "set_down" (the room is the world)
    const rollLim = frame === "set" && !setDown ? 30 : 360;
    let clamped = false;
    const keys: SetMotionKey[] = objs(smRaw.keys).slice(0, BUDGET.setKeys).map((k) => {
      const roll = optN(k.roll, -360, 360);
      if (roll !== undefined && Math.abs(roll) > rollLim) clamped = true;
      const e = pick(["linear", "in", "out", "inOut", "hold", "back"] as const, k.ease);
      const key: SetMotionKey = { t: t01(k.t ?? k.at) };
      if (roll !== undefined) key.roll = Math.max(-rollLim, Math.min(rollLim, roll));
      const pitch = optN(k.pitch, -90, 90), heave = optN(k.heave, -600, 600), shake = optN(k.shake, 0, 1), sink = optN(k.sink, 0, 1);
      if (pitch !== undefined) key.pitch = pitch;
      if (heave !== undefined) key.heave = heave;
      if (shake !== undefined) key.shake = shake;
      if (sink !== undefined) key.sink = sink;
      if (e && e !== "linear") key.ease = e;
      return key;
    }).filter((k) => Object.keys(k).length > 1).sort((a, b) => a.t - b.t);
    if (clamped) say(c, `in set frame a set rolls at most ±${rollLim}° (more needs gravity "set_down")`);
    const rk = obj(smRaw.rock);
    const rock = rk && num(rk.period) ? { period: clampN(rk.period, 0.3, 20, 2.4), roll: clampN(rk.roll, -30, 30, 0), pitch: clampN(rk.pitch, -30, 30, 0) } : undefined;
    const events = objs(smRaw.events).slice(0, BUDGET.setEvents).map((e) => ({ t: t01(e.t ?? e.at), kind: pick(SET_EVENTS, e.kind), opening: ident(e.opening, 32) }))
      .filter((e): e is { t: number; kind: (typeof SET_EVENTS)[number]; opening: string | undefined } => {
        if (!e.kind) { say(c, "an unknown set event was left out"); return false; }
        // a capsize or an upend is seen from outside: only in world frame
        if ((e.kind === "capsize" || e.kind === "upend") && frame === "set") { say(c, `a ${e.kind} is only seen in world frame; left out`); return false; }
        return true;
      }).map((e) => ({ t: e.t, kind: e.kind, ...(e.opening ? { opening: e.opening } : {}) })).sort((a, b) => a.t - b.t);
    if (keys.length || rock || events.length) {
      const pv = smRaw.pivot, pm = typeof pv === "string" ? /^point\(\s*([\d.]+)\s*,\s*([\d.]+)\s*\)$/.exec(pv) : null, po = obj(pv);
      const pivot: SetMotion["pivot"] = pm ? { x: clampN(pm[1], 0, 1, 0.5), y: clampN(pm[2], 0, 1, 0.5) } : po ? { x: t01(po.x, 0.5), y: t01(po.y, 0.5) } : pv === "centre" || pv === "center" ? "centre" : "keel";
      const sm: SetMotion = { frame, pivot, keys };
      if (rock) sm.rock = rock;
      const loose = pick(["slide", "topple", "float", "fixed"] as const, smRaw.loose), actors = pick(["brace", "stagger", "slide"] as const, smRaw.actors);
      if (loose) sm.loose = loose;
      if (actors) sm.actors = actors;
      if (events.length) sm.events = events;
      out.setMotion = sm;
    }
  }

  // ── A1: crowds (≤ 2) ──
  const crowds: Crowd[] = [];
  for (const [n, k] of objs(r.crowds).entries()) {
    if (crowds.length >= BUDGET.crowds) { say(c, `at most ${BUDGET.crowds} crowds per shot; the rest were left out`); break; }
    const kind = pick(CROWD_KINDS, k.kind, "people");
    const region = str(k.region, 40);
    const onCarrier = !!region && /^on\(.+\)$/.test(region);
    const count = Math.round(clampN(k.count, 1, onCarrier ? BUDGET.onCarrier : BUDGET.crowdCount, 12));
    if (onCarrier && (num(k.count) ?? 0) > BUDGET.onCarrier) say(c, `a crowd on a carrier holds at most ${BUDGET.onCarrier}`);
    const posture = pick(POSTURES, k.posture);
    const keys = objs(k.keys).slice(0, 8).map((q) => {
      const key: Crowd["keys"][number] = { t: t01(q.t ?? q.at), state: pick(CROWD_STATES, q.state, "idle") };
      const sp = optN(q.speed, 0, 2), rp = obj(q.ripple);
      if (sp !== undefined) key.speed = sp;
      if (rp && ident(rp.from)) key.ripple = { from: ident(rp.from)!, ms: clampN(rp.ms, 0, 3000, 300) };
      return key;
    }).sort((a, b) => a.t - b.t);
    const crowd: Crowd = { id: ident(k.id, 24) ?? `crowd${n + 1}`, kind, pool: ident(k.pool, 32) ?? (kind === "vehicles" ? "traffic" : kind === "animals" ? "animals" : "people"), count, keys: keys.length ? keys : [{ t: 0, state: posture && posture !== "stand" ? "seated" : kind === "vehicles" ? "stream" : "idle" }] };
    if (posture) crowd.posture = posture;
    if (region) crowd.region = region;
    const formation = pick(FORMATIONS, k.formation);
    if (formation) crowd.formation = formation;
    const lanes = optN(k.lanes, 1, 8);
    if (lanes !== undefined) crowd.lanes = Math.round(lanes);
    if (ident(k.nav)) crowd.nav = ident(k.nav)!;
    if (k.queue === "per_flight") crowd.queue = "per_flight";
    crowds.push(crowd);
  }
  if (crowds.length) out.crowds = crowds;

  // ── A8: binds (≤ 2, ≤ 6 agents each), combat, one active grapple ──
  const binds: Bind[] = [];
  let grapples = 0;
  for (const k of objs(r.binds)) {
    if (binds.length >= BUDGET.binds) { say(c, `at most ${BUDGET.binds} binds per shot; the rest were left out`); break; }
    const kind = pick(BIND_KINDS, k.kind);
    const who0 = list(k.who, 12).map((w) => ident(w, 24)).filter((w): w is string => !!w);
    const who = [...new Set(who0.filter((w) => c.who.has(w)))];
    const on = ident(k.on, 48);
    if (!kind || !who.length || !on) { say(c, `a bind${kind ? ` (${kind})` : ""} with nobody in the cast or nothing to act on was left out`); continue; }
    if (who.length > BUDGET.bindWho) say(c, `a bind holds at most ${BUDGET.bindWho} people`);
    const bind: Bind = { kind, who: who.slice(0, BUDGET.bindWho), on, t: t01(k.t ?? k.at, 0), d: clampN(k.d, 0.05, 1, 0.5) };
    let gk = pick(GRAPPLE_KINDS, k.grapple ?? obj(k.grapple)?.kind);
    if (kind === "carry_person" && !gk) gk = "shoulder_ride";
    if (gk) {
      const why = grappleRefused(gk, bind.who[0], on, c) ?? (grapples >= 1 ? "one active grapple per shot" : undefined);
      if (why) { say(c, `a ${kind} bind was left out: ${why}`); continue; }
      bind.grapple = gk; grapples++;
    }
    const win = ident(k.win, 24);
    if (win && who.includes(win)) bind.win = win;
    const value = optN(k.value, 0, 1);
    if (value !== undefined) bind.value = value;
    binds.push(bind);
  }
  if (binds.length) out.binds = binds;
  const cb = obj(r.combat);
  if (cb) {
    const fighters = [...new Set(list(cb.fighters, 8).map((w) => ident(w, 24)).filter((w): w is string => !!w && c.who.has(w)))];
    if (fighters.length < 2) say(c, "a fight needs two fighters in the cast; it was left out");
    else {
      const beats: CombatBeat[] = [];
      const all = objs(cb.beats);
      if (all.length > BUDGET.beats) say(c, `at most ${BUDGET.beats} combat beats; the rest were left out`);
      for (const b of all.slice(0, BUDGET.beats)) {
        const by = ident(b.by, 24), move = ident(b.move, 24);
        if (!by || !fighters.includes(by) || !move) continue;
        const beat: CombatBeat = { by, move };
        const result = ident(b.result, 16);
        if (result) beat.result = result;
        const g = obj(b.grapple);
        const gk = pick(GRAPPLE_KINDS, g?.kind ?? (move !== "grapple" ? move : undefined));
        if (g || move === "grapple") {
          // the one held is the other fighter (the first one who is not the doer)
          const target = fighters.find((f) => f !== by);
          const why = !gk ? "an unknown grapple" : grappleRefused(gk, by, target, c);
          if (why) { say(c, `a combat beat was left out: ${why}`); continue; }
          const gr: Grapple = { kind: gk! };
          const grip = [...new Set(list(g?.grip, 2).map((x) => pick(GRIPS, x)).filter((x): x is Grapple["grip"] extends (infer U)[] | undefined ? U : never => !!x))];
          if (grip.length) gr.grip = grip;
          const lift = optN(g?.lift, 0, 1);
          if (lift !== undefined) gr.lift = lift;
          if (ident(g?.arc, 20)) gr.arc = ident(g?.arc, 20)!;
          if (ident(g?.land, 20)) gr.land = ident(g?.land, 20)!;
          const pose = pick(CARRIED_POSES, g?.pose);
          if (pose) gr.pose = pose;
          beat.move = "grapple"; beat.grapple = gr;
        }
        beats.push(beat);
      }
      if (beats.length) {
        const combat: Combat = { fighters, t: t01(cb.t ?? cb.at, 0.1), d: clampN(cb.d, 0.05, 1, 0.8), beats };
        if (ident(cb.weapon, 20)) combat.weapon = ident(cb.weapon, 20)!;
        out.combat = combat;
      }
    }
  }

  // ── A18: routine (≤ 8 performers) ──
  const ro = obj(r.routine);
  if (ro) {
    const named = [...new Set(list(ro.performers, 16).map((w) => ident(w, 24)).filter((w): w is string => !!w))];
    const performers = (c.who.size ? named.filter((w) => c.who.has(w)) : named).slice(0, BUDGET.performers);
    if (named.length > BUDGET.performers) say(c, `a routine has at most ${BUDGET.performers} named performers`);
    if (!performers.length) say(c, "a routine with no performer in the cast was left out");
    else {
      const g = obj(ro.grid) ?? {};
      const beatsPerBar = Math.round(clampN(g.beatsPerBar, 2, 7, 4));
      const routine: Routine = {
        performers,
        grid: { bpm: clampN(g.bpm, 40, 220, 120), beatsPerBar, startBar: Math.round(clampN(g.startBar, 0, 999, 0)), ...(ident(g.song, 32) ? { song: ident(g.song, 32)! } : {}) },
        formations: objs(ro.formations).slice(0, 16).map((f) => {
          const shape = pick(ROUTINE_SHAPES, f.shape, "line");
          const slots = shape === "slots" ? list(f.slots, BUDGET.performers).map((p) => (Array.isArray(p) ? [t01(p[0], 0.5), t01(p[1], 0.5)] as [number, number] : undefined)).filter((p): p is [number, number] => !!p) : [];
          const lead = ident(f.lead, 24), tr = pick(ROUTINE_TRANSITIONS, f.transition);
          return { bar: Math.round(clampN(f.bar, 0, 999, 0)), shape: shape === "slots" && !slots.length ? "line" as const : shape, ...(lead && performers.includes(lead) ? { lead } : {}), ...(tr ? { transition: tr } : {}), ...(slots.length ? { slots } : {}) };
        }).sort((a, b) => a.bar - b.bar),
        moves: objs(ro.moves).slice(0, 32).map((m) => {
          const move = ident(m.move, 24);
          if (!move) return undefined;
          const w = m.who;
          const who: Routine["moves"][number]["who"] = w === "odd" || w === "even" || w === "all" ? w : (() => { const l = list(w, 8).map((x) => ident(x, 24)).filter((x): x is string => !!x && performers.includes(x)); return l.length ? l : "all"; })();
          const others = pick(["hold", "continue"] as const, m.others), mirror = pick(["all", "odd", "even"] as const, m.mirror), stagger = optN(m.stagger, 0, 1);
          return { bar: Math.round(clampN(m.bar, 0, 999, 0)), beat: Math.round(clampN(m.beat, 1, beatsPerBar, 1)), who, move, ...(others ? { others } : {}), ...(stagger !== undefined ? { stagger } : {}), ...(mirror ? { mirror } : {}) };
        }).filter((m): m is NonNullable<typeof m> => !!m).sort((a, b) => a.bar - b.bar || a.beat - b.beat),
      };
      out.routine = routine;
    }
  }

  // ── A-5 type track (one; counts as one overlay, zero curves) ──
  const ty = typeof r.type === "string" ? { source: r.type } : obj(r.type);
  if (ty) {
    const source = typeof ty.source === "string" && /^(line|phrase):[\w-]{1,32}$/.test(ty.source.trim()) ? ty.source.trim() : undefined;
    if (!source) say(c, "a type track needs a source line:<id> or phrase:<id>; it was left out");
    else {
      const lay = typeof ty.layout === "string" ? ty.layout.trim() : "";
      const layout = ["stack", "cascade", "orbit"].includes(lay) || /^(path|on):[\w.-]{1,32}$/.test(lay) ? lay : "stack";
      const tt: TypeTrack = { source, unit: ty.unit === "grapheme_cluster" ? "grapheme_cluster" : "word", layout, entrance: pick(TYPE_ENTRANCES, ty.entrance, "pop"), exit: pick(TYPE_EXITS, ty.exit, "fade") };
      if (ty.emphasis === "stress" || ty.emphasis === "beat") tt.emphasis = ty.emphasis;
      out.type = tt;
    }
  }

  // ── A11, A-6: overlays (≤ 6, ≤ 2 on the stage layer) ──
  const overlay: OverlayItem[] = [];
  const room = BUDGET.overlays - (out.type ? 1 : 0);
  let onStage = 0;
  const ovIds = new Set<string>();
  for (const [n, k] of objs(r.overlay ?? r.overlays).entries()) {
    if (overlay.length >= room) { say(c, `at most ${BUDGET.overlays} overlays per shot (a type track is one); the rest were left out`); break; }
    const kind = pick(OVERLAY_KINDS, k.kind);
    if (!kind) { say(c, `an unknown overlay "${String(k.kind)}" was left out`); continue; }
    let id = ident(k.id, 24) ?? `ov${n + 1}`;
    if (ovIds.has(id)) id = `${id}_${n + 1}`;
    ovIds.add(id);
    let layer: OverlayItem["layer"] = k.layer === "stage" ? "stage" : "overlay";
    if (layer === "stage" && onStage >= BUDGET.stageOverlays) { layer = "overlay"; say(c, `at most ${BUDGET.stageOverlays} overlays on the stage layer; ${id} is drawn over the picture`); }
    if (layer === "stage") onStage++;
    const item: OverlayItem = { id, kind, layer };
    if (kind === "chart") item.chart = pick(CHART_KINDS, k.chart, "line");
    const data = str(k.data, 48), anchor = ident(k.anchor), icon = ident(k.icon, 24), text = str(k.text, 80), on = ident(k.on), along = ident(k.along);
    if (data) item.data = data;
    if (anchor) item.anchor = anchor;
    // rule 33: a chart is data unless it is marked an illustration
    if (kind === "chart") item.illustrative = bool(k.illustrative) ?? false;
    else if (bool(k.illustrative) !== undefined) item.illustrative = bool(k.illustrative);
    const sockets = list(k.sockets, 6).map((s) => ident(s, 24)).filter((s): s is string => !!s);
    if (sockets.length && layer === "stage") item.sockets = sockets;
    if (icon) item.icon = icon;
    if (text) item.text = graphemes(text, 80);
    if (on) item.on = on;
    if (along) item.along = along;
    if (num(k.t ?? k.at) !== undefined) item.t = t01(k.t ?? k.at);
    if (num(k.d) !== undefined) item.d = clampN(k.d, 0.05, 1, 0.5);
    overlay.push(item);
  }
  if (overlay.length) out.overlay = overlay;

  // ── events: ≤ 2 (one transform), ≤ 2 handoffs, one camera detach ──
  const events: ShotEvent[] = [];
  let general = 0, handoffs = 0, transforms = 0, detaches = 0, contacts = 0;
  for (const e of objs(r.events).slice(0, 12).sort((a, b) => (num(a.t ?? a.at) ?? 0) - (num(b.t ?? b.at) ?? 0))) {
    const t = t01(e.t ?? e.at, 0.5);
    const kind = typeof e.kind === "string" ? e.kind.trim().toLowerCase() : "";
    if (kind === "handoff") {
      const from = ident(e.from, 24), to = typeof e.to === "string" ? { kind: e.to } : obj(e.to) ?? {};
      const tk = pick(HANDOFF_TARGETS, to.kind);
      if (handoffs >= BUDGET.handoffs) { say(c, `at most ${BUDGET.handoffs} handoffs per shot`); continue; }
      if (!from || !(ovIds.has(from) || known(from)) || !tk) { say(c, "a handoff from nothing on screen, or to nothing known, was left out"); continue; }
      const style = pick(["pop_out", "drop", "morph"] as const, e.style, "pop_out");
      events.push({ t, kind: "handoff", from, to: { kind: tk, ...(ident(to.preset, 24) ? { preset: ident(to.preset, 24)! } : {}), ...(ident(to.over, 24) ? { over: ident(to.over, 24)! } : {}), ...(ident(to.id, 24) ? { id: ident(to.id, 24)! } : {}) }, style });
      handoffs++;
    } else if (kind === "cam_detach") {
      if (detaches >= 1) { say(c, "one camera detach per shot"); continue; }
      events.push({ t, kind: "cam_detach", arc: ident(e.arc, 20) ?? "tumble", ...(ident(e.land, 24) ? { land: ident(e.land, 24)! } : {}) });
      detaches++;
    } else if (kind === "cam_contact") {
      const lens = pick(LENS_STATES, e.lens);
      if (!lens || contacts >= 2) { say(c, "a lens contact with no known lens state (or a third one) was left out"); continue; }
      events.push({ t, kind: "cam_contact", lens, ...(ident(e.by, 24) ? { by: ident(e.by, 24)! } : {}) });
      contacts++;
    } else if (["transform_set", "erode", "collapse", "morph", "grow", "timelapse"].includes(kind)) {
      if (general >= BUDGET.events) { say(c, `at most ${BUDGET.events} events per shot; a ${kind} was left out`); continue; }
      if (kind === "transform_set") {
        const to = ident(e.to, 32);
        if (!to || transforms >= 1) { say(c, "a place transform with no target (or a second one) was left out"); continue; }
        events.push({ t, kind: "transform_set", to, ...(ident(e.from, 32) ? { from: ident(e.from, 32)! } : {}), style: pick(["spread", "dissolve", "fold", "stretch", "slide"] as const, e.style, "dissolve"), ...(ident(e.origin, 24) ? { origin: ident(e.origin, 24)! } : {}), d: clampN(e.d, 0.05, 1, 0.3) });
        transforms++;
      } else if (kind === "erode") {
        const region = ident(e.region, 32), into = ident(e.into, 32);
        if (!region || !into) { say(c, "an erosion with no region or nothing to erode into was left out"); continue; }
        events.push({ t, kind: "erode", region, into, d: clampN(e.d, 0.05, 1, 0.5) });
      } else {
        const on = kind === "timelapse" ? ident(e.on, 32) ?? "sky" : ident(e.on ?? e.to, 32);
        // a time-lapse may be of the sky alone (the sun arcs, the shadows sweep): it needs no piece
        if (!on || !(known(on) || (kind === "timelapse" && on === "sky"))) { say(c, `a ${kind} of something not in the shot was left out`); continue; }
        // grow's `into` is kept as `to` (what the views read); a time-lapse's `to` is where the clock runs to (dusk, night...)
        const to = ident(e.into, 32) ?? (kind === "timelapse" || kind === "grow" ? ident(e.to, 32) : undefined);
        events.push({ t, kind: kind as "collapse", on, ...(to ? { to } : {}), d: clampN(e.d, 0.05, 1, 0.3) });
      }
      general++;
    } else if (kind) say(c, `an unknown event "${kind}" was left out`);
  }
  if (events.length) out.events = events;

  // ── A5: paints (one), writes with text effects ──
  for (const p of objs(r.paints)) {
    if (out.paints?.length) { say(c, "one paint per shot; the rest were left out"); break; }
    const on = ident(p.on), image = ident(p.image, 40);
    if (!on || !image) { say(c, "a paint with no surface or no image was left out"); continue; }
    const medium = pick(PAINT_MEDIA, p.medium, "brush");
    const paint: Paint = { id: ident(p.id, 24) ?? "paint1", on, image, medium, order: pick(PAINT_ORDERS, p.order, medium === "rice_paste" ? "radial" : "strokes"), t: t01(p.t ?? p.at, 0.1), d: clampN(p.d, 0.05, 1, 0.6) };
    const by = ident(p.by, 32);
    // the painter is a person in the cast, by a hand ("alam.r")
    if (by && c.who.has(by.split(".")[0])) paint.by = by;
    const then = pick(PAINT_THEN, p.then);
    if (then) paint.then = then;
    out.paints = [paint];
  }
  const fxOf = readTextFx;
  const writes: Write[] = [];
  for (const w of objs(r.writes)) {
    if (writes.length >= BUDGET.writes) { say(c, `at most ${BUDGET.writes} writes per shot`); break; }
    const on = ident(w.on), text0 = str(w.text, 400);
    if (!on || !text0) continue;
    const text = graphemes(text0, BUDGET.writeChars);
    if (text !== text0) say(c, `written words are at most ${BUDGET.writeChars} letters; "${text}" kept`);
    const wr: Write = { on, text, medium: pick(WRITE_MEDIA, w.medium, "pen"), t: t01(w.t ?? w.at) };
    if (num(w.d) !== undefined) wr.d = clampN(w.d, 0.05, 1, 0.4);
    const by = ident(w.by, 32);
    if (by && c.who.has(by.split(".")[0])) wr.by = by;
    const then = pick(PAINT_THEN, w.then);
    if (then) wr.then = then;
    const fx = fxOf(w.fx);
    if (fx.length) wr.fx = fx;
    writes.push(wr);
  }
  if (writes.length) out.writes = writes;

  // ── A19: soft objects in hands ──
  const cloth: ClothAction[] = [];
  for (const k of objs(r.cloth ?? r.cloth_action ?? r.clothActions)) {
    if (cloth.length >= BUDGET.cloth) { say(c, `at most ${BUDGET.cloth} cloth actions per shot`); break; }
    const action = pick(CLOTH_ACTIONS, k.action ?? k.id);
    const by = ident(k.by, 24);
    if (!action || !by || !c.who.has(by)) { say(c, "a cloth action with no known action or nobody in the cast to do it was left out"); continue; }
    const on = ident(k.on, 32);
    // dressing is only ever on adults (the cover beat hides the body; never undressing)
    if ((action === "sari_wrap" || action === "tie_tie") && (c.minors.has(by) || (on && c.minors.has(on)))) { say(c, `a ${action} on a child was left out`); continue; }
    const ca: ClothAction = { action, by, t: t01(k.t ?? k.at, 0.2), d: clampN(k.d, 0.05, 1, 0.5), cover: pick(COVER_BEATS, k.cover ?? k.cover_beat, "smear") };
    if (on) ca.on = on;
    const lf = optN(k.loopFrames ?? k.loop_frames, 6, 12);
    if (lf !== undefined) ca.loopFrames = Math.round(lf);
    const sq = obj(k.spriteSeq ?? k.sprite_seq);
    if (sq) ca.spriteSeq = { angle: pick(["front", "3q", "side"] as const, sq.angle, "front"), frames: Math.round(clampN(sq.frames, 8, 24, 12)) };
    const result = ident(k.result ?? k.result_state, 16);
    if (result) ca.result = result;
    const sfx = list(k.sfx, 4).map((s) => ident(s, 24)).filter((s): s is string => !!s);
    if (sfx.length) ca.sfx = sfx;
    cloth.push(ca);
  }
  if (cloth.length) out.cloth = cloth;

  // ── A-4: panels, each with its own era, grade and tone ──
  const pn = obj(r.panels);
  if (pn) {
    const items: PanelItem[] = objs(pn.items).slice(0, BUDGET.panels).map((it) => {
      const p: PanelItem = {};
      const set = num(it.set), era = ident(it.era, 24), year = num(it.year), grade = ident(it.grade, 16), on = ident(it.on, 24), tn = obj(it.tone);
      if (set !== undefined) p.set = Math.max(0, Math.round(set));
      if (era) p.era = era;
      if (year !== undefined && year >= -3000 && year <= 2200) p.year = Math.round(year);
      if (grade) p.grade = grade;
      if (on && c.who.has(on)) p.on = on;
      if (tn) { const reg = pick(REGISTERS, tn.register), it2 = optN(tn.intensity, 0, 3); if (reg || it2 !== undefined) p.tone = { ...(reg ? { register: reg } : {}), ...(it2 !== undefined ? { intensity: Math.round(it2) as Intensity } : {}) }; }
      return p;
    });
    if (items.length < 2) say(c, "panels need at least two items; left out");
    else {
      const panels: Panels = { layout: pick(PANEL_LAYOUTS, pn.layout, items.length === 3 ? "grid3" : "split_v"), items };
      const m = obj(pn.merge);
      if (m) panels.merge = { t: t01(m.t ?? m.at, 0.75), style: pick(["dissolve", "slide", "wipe"] as const, m.style, "dissolve") };
      out.panels = panels;
    }
  }

  // ── A-6: the frame as a stage ──
  if (has("frame")) {
    const fr = obj(r.frame);
    const surfaces = [...new Set(list(fr ? fr.surfaces : r.frame, 4).map((s) => pick(FRAME_SURFACES, typeof s === "string" ? s.replace(/^frame\./, "") : s)).filter((s): s is FramePlan["surfaces"][number] => !!s))];
    if (surfaces.length) out.frame = { surfaces };
  }

  // ── A-7, A-8: lines with a beat-locked flow or in sign ──
  const lines: Line[] = [];
  for (const l of objs(r.lines)) {
    if (lines.length >= BUDGET.lines) { say(c, `at most ${BUDGET.lines} lines per shot`); break; }
    const who = ident(l.who, 24);
    if (!who || !(c.who.has(who) || who === "narrator")) { say(c, `a line by "${String(l.who)}", who is not in the cast, was left out`); continue; }
    const line: Line = { who };
    const text = str(l.text, 200), caption = str(l.caption, 200);
    if (text) line.text = text;
    if (num(l.t ?? l.at) !== undefined) line.t = t01(l.t ?? l.at);
    const sy = typeof l.say === "string" ? { mode: l.say } : obj(l.say);
    const sign = sy?.mode === "sign";
    if (sign) {
      const gloss = list(sy!.gloss, 24).map((g) => str(g, 24)?.toUpperCase()).filter((g): g is string => !!g);
      const lang = str(sy!.lang, 8)?.toUpperCase();
      line.say = { mode: "sign", ...(lang ? { lang } : {}), ...(gloss.length ? { gloss } : {}), d: clampN(sy!.d, 0.3, 20, 2) };
      // a signed line is silent: captions are mandatory
      const cap = caption ?? text;
      if (!cap) { say(c, "a signed line with no caption was left out"); continue; }
      line.caption = cap;
    } else if (caption) line.caption = caption;
    const fl = obj(l.flow);
    if (fl && !sign) {
      const bars = Array.isArray(fl.bars) && num(fl.bars[0]) !== undefined ? [Math.max(0, Math.round(num(fl.bars[0])!)), Math.max(0, Math.round(num(fl.bars[1]) ?? num(fl.bars[0])!))] as [number, number] : undefined;
      line.flow = { grid: "song", ...(bars ? { bars: [Math.min(...bars), Math.max(...bars)] as [number, number] } : {}), syllablesPerBeat: Math.round(clampN(fl.syllablesPerBeat, 1, 4, 2)), swing: clampN(fl.swing, 0, 0.5, 0), anchor: fl.anchor === "upbeat" ? "upbeat" : "downbeat" };
    } else if (fl && sign) say(c, "a signed line has no beat flow; the flow was dropped");
    const face = obj(l.face);
    if (face && (ident(face.brows, 12) || ident(face.mouth, 12))) line.face = { ...(ident(face.brows, 12) ? { brows: ident(face.brows, 12)! } : {}), ...(ident(face.mouth, 12) ? { mouth: ident(face.mouth, 12)! } : {}) };
    lines.push(line);
  }
  if (lines.length) out.lines = lines;

  // ── Phase 2, A10: a ride (the world scrolls past a carrier), and props moving on paths ──
  if (has("travel") || has("ride")) {
    const tr = readTravel(r.travel ?? r.ride);
    if (tr) out.travel = tr;
    else say(c, "a ride with no carrier the engine knows was left out");
  }
  const paths = list(r.paths ?? r.along_path, 3).map((p, i) => readPropPath(p, i)).filter((p): p is NonNullable<ReturnType<typeof readPropPath>> => !!p);
  if (paths.length) out.paths = paths;
  // ── Phase 2, A1/A9: surfaces people sit, stand and climb on ──
  if (has("surfaces")) {
    const sf = readSurfaces(r.surfaces, c.notes).slice(0, 4);
    if (sf.length) out.surfaces = sf;
  }
  // ── Phase 2, A12: how the shot is lit (shadows through a window or a jali, a horror light, a leak, weather at the window) ──
  if (has("lighting")) {
    const lt = typeof r.lighting === "string" ? { gobo: r.lighting } : obj(r.lighting) ?? {};
    const gobo = pick(["window", "blinds", "bars", "jali", "leaves", "fan", "caustics"] as const, lt.gobo), horror = pick(["flicker", "under", "bulb", "sodium", "tube", "emergency"] as const, lt.horror ?? lt.gobo);
    const win = pick(["rain", "storm", "wind", "snow"] as const, lt.window), leak = optN(lt.leak, 0, 1);
    const li: NonNullable<ShotV2["lighting"]> = {};
    if (gobo) li.gobo = gobo;
    if (horror) li.horror = horror;
    if (win) li.window = win;
    if (leak !== undefined && leak > 0) li.leak = leak;
    if (Object.keys(li).length) out.lighting = li;
  }

  // ── Phase 4 (A16e): a tracked subject: an actor, a piece, or a prop on one of this shot's paths ──
  if (has("subject")) {
    const pathIds = new Set((out.paths ?? []).map((p) => (p as { id?: string }).id).filter((x): x is string => !!x));
    const sub = readSubject(r.subject, (id) => known(id.toLowerCase()) || pathIds.has(id.toLowerCase()));
    if (sub) out.subject = { ...sub, id: sub.id.toLowerCase() };
    else say(c, "a subject to follow that is not in the shot was left out");
  }
  // ── Phase 4 (A-1): a replay's richer form; only a linked shot can be a replay ──
  if (has("replay")) {
    const rp = typeof r.replay === "string" ? { mode: r.replay } : obj(r.replay) ?? {};
    const raw = typeof rp.mode === "string" ? rp.mode.trim().toLowerCase().replace(/[\s-]+/g, "_") : "";
    const word = raw.split("@")[0];
    const mode = (REPLAY_WORDS as readonly string[]).includes(word) ? word as ReplayPlan["mode"] : /slow/.test(word) ? "slowmo" : /instant/.test(word) ? "instant" : /rewind|reverse/.test(word) ? "rewind" : /freeze|pause/.test(word) ? "freeze" : /replay/.test(word) ? "replay" : undefined;
    if (!out.link) say(c, "a replay needs a link to the shot it replays; left out");
    else if (mode) {
      const rpl: ReplayPlan = { mode };
      const speed = optN(rp.speed ?? (raw.includes("@") ? raw.split("@")[1] : undefined), -8, 8), from = optN(rp.from, 0, 1), to = optN(rp.to, 0, 1), at = optN(rp.at, 0, 1), focus = optN(rp.focus, 0.25, 0.75);
      if (speed !== undefined && speed !== 0) rpl.speed = speed;
      if (from !== undefined) rpl.from = from;
      if (to !== undefined) rpl.to = to;
      if (at !== undefined) rpl.at = at;
      if (focus !== undefined) rpl.focus = focus;
      if (typeof rp.badge === "boolean") rpl.badge = rp.badge; else if (str(rp.badge, 18)) rpl.badge = str(rp.badge, 18)!;
      const marker = pick(["rewind", "split", "none"] as const, rp.marker);
      if (marker) rpl.marker = marker;
      out.replay = rpl;
    } else say(c, `an unknown replay mode "${raw}" was left out`);
  }
  // ── Phase 4 (A13): a first-person shot: the hands of whoever's eyes we see through do the work ──
  {
    const f = obj(r.fp) ?? {};
    const cams = Array.isArray(r.camera) ? r.camera : Array.isArray(r.cam) ? r.cam : [];
    const isFp = String(r.pov ?? f.pov ?? "").toLowerCase() === "fp" || r.fp === true || has("tutorial") || has("hands") || !!f.tutorial || Array.isArray(f.hands) || cams.some((k) => String(obj(k)?.pov ?? "").toLowerCase() === "fp");
    if (isFp) {
      const fp: FpShotPlan = { pov: "fp" };
      const who = ident(r.povWho ?? r.pov_who ?? f.povWho ?? f.who, 24);
      if (who && c.who.has(who)) fp.povWho = who;
      const tut = typeof (r.tutorial ?? f.tutorial) === "string" ? ident(r.tutorial ?? f.tutorial, 24) : ident(obj(r.tutorial ?? f.tutorial)?.id, 24);
      if (tut) fp.tutorial = tut;
      const hands = objs(r.hands ?? f.hands).slice(0, 24).flatMap((k) => {
        const verb = ident(k.verb, 20);
        if (!verb) return [];
        const hand = pick(["L", "R", "both"] as const, typeof k.hand === "string" ? (k.hand.toLowerCase() === "both" ? "both" : k.hand.toUpperCase()) : undefined, "R");
        const key: NonNullable<FpShotPlan["hands"]>[number] = { t: t01(k.t ?? k.at, 0.1), d: clampN(k.d, 0.03, 1, 0.3), verb, hand };
        for (const n of ["on", "with", "to"] as const) { const v = ident(k[n], 24); if (v) key[n] = v; }
        const text = str(k.text, 40); if (text) key.text = text;
        const n = optN(k.n, 1, 12); if (n !== undefined) key.n = Math.round(n);
        return [key];
      });
      if (hands.length) fp.hands = hands;
      const props = objs(f.props).slice(0, 10).flatMap((p) => { const id = ident(p.id, 24), kind = ident(p.kind, 20); return id && kind ? [{ id, kind }] : []; });
      if (props.length) fp.props = props;
      const surface = pick(["table", "floor", "door", "lap"] as const, f.surface ?? r.surface);
      if (surface) fp.surface = surface;
      if (fp.tutorial || fp.hands?.length || out.cloth?.length) out.fp = fp;
      else say(c, "a first-person shot with no hands, tutorial or cloth action to show was left out");
    }
  }

  // ── shadows, reflections and lights the story plays with (shades.ts, blackout.tsx) ──
  const shades = objs(r.shades ?? r.shadows).slice(0, 6).flatMap((k): ShadeKey[] => {
    const who = ident(k.who ?? k.of, 24), nobody = !who || /^(?:none|nobody|no_one|noone)$/i.test(who), n = optN(k.n ?? k.count, 0, 2), does = pick(SHADE_DOES, k.does ?? k.do), like = ident(k.like, 24), x = optN(k.x, 60, 1020);
    if (!nobody && !c.who.has(who!)) { say(c, `a shadow of "${who}", who is not in the cast; left out`); return []; }
    return [{ t: t01(k.t ?? k.at), ...(nobody ? {} : { who }), ...(n !== undefined ? { n: Math.round(n) } : {}), ...(does ? { does } : {}), ...(like && c.who.has(like) ? { like } : {}), ...(x !== undefined ? { x } : {}) }];
  }).sort((a, b) => a.t - b.t);
  if (shades.length) out.shades = shades;
  const glass = objs(r.glass ?? r.reflections).slice(0, 6).flatMap((k): GlassKey[] => {
    const where = ident(k.in ?? k.on, 40), s = ident(k.shows ?? k.show, 24), shows = !s || /^(?:true|self|real)$/i.test(s) ? "true" : /^(?:nobody|none|no_one|empty)$/i.test(s) ? "nobody" : s, age = pick(["older", "younger"] as const, k.age), mood = pick(MOODS, k.mood), does = pick(SHADE_DOES, k.does ?? k.do);
    if (!where || (shows !== "true" && shows !== "nobody" && shows !== "back" && !c.who.has(shows))) { say(c, `a reflection in "${String(k.in ?? k.on)}" was left out`); return []; }
    return [{ t: t01(k.t ?? k.at), in: where, shows, ...(age ? { age } : {}), ...(mood ? { mood } : {}), ...(does ? { does } : {}) }];
  }).sort((a, b) => a.t - b.t);
  if (glass.length) out.glass = glass;
  const lights = objs(r.lights).slice(0, 8).flatMap((k): LightKey[] => { const on = bool(k.on), dark = optN(k.k, 0, 1), source = ident(k.source, 40), who = ident(k.who, 24); return on === undefined ? [] : /* (the things of the reel are not known here: a flame nobody has does nothing) */ [{ t: t01(k.t ?? k.at), on, ...(dark !== undefined ? { k: dark } : {}), ...(source ? { source, ...(who && c.who.has(who) ? { who } : {}) } : {}) }]; }).sort((a, b) => a.t - b.t);
  if (lights.length) out.lights = lights;
  const down = objs(r.down).slice(0, 6).flatMap((k) => { const piece = ident(k.piece, 40), t = optN(k.t, -1, 1); return piece && t !== undefined ? [{ t, piece, to: k.to === -1 ? -1 as const : 1 as const }] : []; }); if (down.length) out.down = down;

  // ── the small steps of an acted beat: only for somebody in the cast, in time order ──
  if (has("steps")) {
    const steps: Step[] = [];
    for (const k of objs(r.steps)) {
      const who = ident(k.who ?? k.by, 24), kind = pick(STEP_KINDS, k.do ?? k.kind);
      if (!who || !c.who.has(who)) { say(c, `a step by "${String(k.who ?? k.by)}", who is not in the cast, was left out`); continue; }
      if (!kind) { say(c, `an unknown step "${String(k.do ?? k.kind)}" was left out`); continue; }
      const step: Step = { t: t01(k.t ?? k.at), d: clampN(k.d, 0.01, 1, 0.12), who, do: kind };
      const target = ident(k.target ?? k.to, 40), held = ident(k.with ?? k.thing, 40), part = pick(STEP_PARTS, k.part), amount = optN(k.amount, -1, 1), ease = EASES.find((e) => e === k.ease);
      if (target) step.target = target;
      if (held) step.with = held;
      if (part) step.part = part;
      const path = list(k.path, BUDGET.stepPath).flatMap((p): [number, number][] => (Array.isArray(p) && num(p[0]) !== undefined && num(p[1]) !== undefined ? [[clampN(p[0], -2000, 2000, 0), clampN(p[1], -2000, 2000, 0)]] : []));
      if (path.length) step.path = path;
      if (amount !== undefined) step.amount = amount;
      const n = optN(k.n, 1, 12); if (n !== undefined) step.n = Math.round(n);
      if (ease) step.ease = ease;
      steps.push(step);
    }
    if (steps.length > BUDGET.steps) say(c, `more than ${BUDGET.steps} steps; the last ones were left out`);
    if (steps.length) out.steps = steps.slice(0, BUDGET.steps).sort((a, b) => a.t - b.t);
  }

  // ── the world round the people, the join into the shot, what a style keeps for itself, the moments of the plan ──
  const j = obj(r.join), joinId = NAME(j?.id), told = has("told") ? TOLD(r.told) : undefined;
  if (joinId) { const d = optN(j!.d, 0, 60); out.join = { id: joinId, ...(d !== undefined ? { d } : {}) }; }
  if (told?.length) out.told = told;
  const cues = list(r.cues, 24).flatMap((v): ShotCue[] => { const k = obj(v), t = num(k?.t), s = num(k?.s); if (!k || t === undefined || s === undefined) return []; const n = (x: unknown) => num(x); const word = n(k.word), dt = n(k.dt), deed = n(k.deed), a = n(k.a), b = n(k.b); return [{ t: clampN(t, 0, 1, 0), s: Math.round(s), ...(word !== undefined ? { word: Math.round(word) } : {}), ...(dt !== undefined ? { dt: clampN(dt, -3, 6, 0) } : {}), ...(deed !== undefined ? { deed: Math.round(deed) } : {}), ...(a !== undefined ? { a: clampN(a, 0, 1, 0) } : {}), ...(b !== undefined ? { b: clampN(b, 0, 1, 0) } : {}) }]; });
  if (cues.length) out.cues = cues;
  for (const [k, v] of [["world", readWorld(r.world)], ["own", readOwn(r.own)]] as const) { if (v) (out as O)[k] = v; else if (has(k)) say(c, `nothing in "${k}" could be read; it was left out`); }

  // ── a shot may name its own era (sugar over the reel's era track) ──
  const era = ident(r.era, 24);
  if (era && /^[a-z][a-z0-9_]{1,23}$/.test(era)) { out.era = era; const y = num(r.year); if (y !== undefined && y >= -3000 && y <= 2200) out.year = Math.round(y); }
  return out;
}

// ───────────── an actor key ─────────────
export const ACTOR_V2_KEYS = ["visibleIn", "visible_in", "lookIn", "look_in", "controlledBy", "controlled_by", "ghostShow", "ghost_show", "depth", "swim", "float", "scale", "age", "on", "alpha"] as const;
export const ACTOR_V2_FIELDS = ["visibleIn", "lookIn", "controlledBy", "ghostShow", "depth", "swim", "float", "scale", "age", "on"] as const;
const viewId = (v: unknown) => { const s = ident(v, 16); return s && /^[a-z][a-z0-9_]*$/.test(s) ? s : undefined; };

/**
 * Reads the v2 fields of one actor key. A number given as a curve (scale: [{t, v}]) becomes a curve on the actor
 * (returned in `curves`, for the shot's budget) instead of a fixed value.
 */
export function readActorV2(raw: unknown, who: string, c: Pick<ShotCtx, "who" | "notes" | "index">): { key: ActorKeyV2; curves: Curve[] } {
  const r = obj(raw) ?? {};
  const key: ActorKeyV2 = {};
  const curves: Curve[] = [];
  const vis = r.visibleIn ?? r.visible_in;
  if (vis !== undefined && vis !== null) key.visibleIn = [...new Set(list(vis, 6).map(viewId).filter((v): v is string => !!v))];
  const li = obj(r.lookIn ?? r.look_in);
  if (li) { const m = Object.fromEntries(Object.entries(li).slice(0, 6).map(([v, x]) => [viewId(v), ident(x, 24)]).filter((e): e is [string, string] => !!e[0] && !!e[1])); if (Object.keys(m).length) key.lookIn = m; }
  const cb = r.controlledBy ?? r.controlled_by;
  if (cb === null || cb === "none" || cb === "null") key.controlledBy = null;
  else if (cb !== undefined) { const id = ident(cb, 24); if (id && id !== who && c.who.has(id)) key.controlledBy = id; else c.notes.push(`scene ${c.index + 1}: ${who} controlled by "${String(cb)}", who is not in the cast; left out`); }
  const gs = pick(GHOST_SHOWS, r.ghostShow ?? r.ghost_show);
  if (gs) key.ghostShow = gs;
  const swim = bool(r.swim), float = bool(r.float);
  if (swim !== undefined) key.swim = swim;
  if (float !== undefined) key.float = float;
  const on = ident(r.on, 40);
  if (on) key.on = on;
  // numbers: fixed on the key, or a curve over the shot
  const numeric: [keyof ActorKeyV2 | "alpha", number, number][] = [["scale", 0.1, 4], ["age", 0, 120], ["depth", 0, 1], ["alpha", 0, 1]];
  for (const [p, lo, hi] of numeric) {
    const v = r[p];
    if (v === undefined || v === null) continue;
    if (Array.isArray(v) || (obj(v) && !("v" in obj(v)!))) { const keys = readKeys(v, lo, hi); if (keys) curves.push({ target: who, param: p, keys }); continue; }
    const n = optN(v, lo, hi);
    // alpha has no fixed form on a key: a fixed alpha is a one-key curve
    if (n !== undefined) { if (p === "alpha") curves.push({ target: who, param: "alpha", keys: [{ t: 0, v: n }] }); else (key as Record<string, number>)[p] = n; }
  }
  return { key, curves };
}

// ───────────── a camera key ─────────────
export const CAM_V2_KEYS = ["mount", "from", "pov", "view", "waterline", "move", "lens"] as const;
/** Reads the v2 fields of one camera key. `mount.to` must be "free", somebody in the cast (or their socket) or a piece. */
export function readCamV2(raw: unknown, c: Pick<ShotCtx, "who" | "pieces" | "notes" | "index">): CamKeyV2 {
  const r = obj(raw) ?? {};
  const out: CamKeyV2 = {};
  const m = typeof r.mount === "string" ? { to: r.mount } : obj(r.mount);
  if (m) {
    const to = ident(m.to, 40), preset = pick(MOUNT_PRESETS, m.preset);
    const base = to?.split(".")[0];
    if (to && (to === "free" || (base && (c.who.has(base) || c.pieces.has(base))))) {
      const off = vec3(m.offset, 5);
      out.mount = { to, ...(off ? { offset: off } : {}), ...(preset ? { preset } : {}) };
    } else c.notes.push(`scene ${c.index + 1}: a camera mounted on "${String(m.to)}", which is not in the shot, was left out`);
  }
  if (r.from === "prev_end") out.from = "prev_end";
  const pov = str(r.pov, 12)?.toUpperCase().replace(/[^A-Z0-9_]/g, "");
  if (pov) out.pov = pov;
  const view = viewId(r.view);
  if (view) out.view = view;
  const wl = pick(["above", "split", "below"] as const, r.waterline);
  if (wl) out.waterline = wl;
  const mv = ident(r.move, 20);
  if (mv) out.move = mv;
  const lens = readLens(r.lens);
  if (lens) out.lens = lens;
  else if (r.lens !== undefined && r.lens !== null) c.notes.push(`scene ${c.index + 1}: a planned set-up that could not be read was left out`);
  return out;
}

// ───────────── the reel ─────────────
export const STAGING_V2_KEYS = ["seed", "eras", "era", "tone", "sound", "cast"] as const;
/** Reads the reel-level v2 fields: seed, eras, tone, sound and the cast record. */
export function readStagingV2(raw: unknown, shotCount: number, who: Set<string>, notes: string[]): StagingV2 {
  const r = obj(raw) ?? {};
  const out: StagingV2 = {};
  if (r.seed !== undefined && r.seed !== null) {
    const n = num(r.seed);
    out.seed = n !== undefined ? Math.abs(Math.round(n)) >>> 0 : typeof r.seed === "string" && r.seed.trim() ? hash32(r.seed.trim()) : 0;
  }
  const eras = readEras(r.eras ?? r.era, shotCount, notes);
  if (eras) out.eras = eras;
  const tone = readTone(r.tone, notes);
  if (tone) out.tone = tone;
  const so = typeof r.sound === "string" ? { mix: r.sound } : obj(r.sound);
  if (so) {
    const tr = obj(so.tier);
    const tier = tr ? { ...(pick(SOUND_TIERS, tr.contact) ? { contact: pick(SOUND_TIERS, tr.contact)! } : {}), ...(pick(SOUND_TIERS, tr.beds) ? { beds: pick(SOUND_TIERS, tr.beds)! } : {}), ...(pick(["procedural", "procedural_flagged", "silent"] as const, tr.fallback) ? { fallback: pick(["procedural", "procedural_flagged", "silent"] as const, tr.fallback)! } : {}) } : undefined;
    const sound: SoundPlan = { mix: so.mix === "foley_first" ? "foley_first" : "normal" };
    const music = ident(so.music, 24);
    // foley-first drops the music (12 §3)
    if (sound.mix === "foley_first") sound.music = "none";
    else if (music) sound.music = music;
    if (tier && Object.keys(tier).length) sound.tier = tier;
    out.sound = sound;
  }
  const cast: CastRecord[] = [];
  for (const k of objs(r.cast).slice(0, 24)) {
    const id = ident(k.id, 24);
    if (!id || (who.size && !who.has(id)) || cast.some((x) => x.id === id)) continue;
    const rec: CastRecord = { id };
    for (const f of ["role", "voice", "timbre", "dialect", "canon"] as const) { const v = ident(k[f], 32); if (v) rec[f] = v; }
    const minor = bool(k.minor);
    if (minor !== undefined) rec.minor = minor;
    cast.push(rec);
  }
  if (cast.length) out.cast = cast;
  return out;
}

/** who is a child: a character drawn as a child, or a cast record marked minor */
export function minorsOf(characters: readonly { id: string; age?: unknown }[] | undefined, cast: readonly CastRecord[] | undefined): Set<string> {
  const m = new Set((Array.isArray(characters) ? characters : []).filter((c) => c && typeof c.id === "string" && c.age === "child").map((c) => c.id.toLowerCase()));
  for (const c of Array.isArray(cast) ? cast : []) { if (!c || typeof c.id !== "string") continue; if (c.minor === true) m.add(c.id); else if (c.minor === false) m.delete(c.id); }
  return m;
}

// ───────────── a stored staging ─────────────
const V2_SHOT = new Set<string>(SHOT_V2_FIELDS), V2_ACTOR = new Set<string>(ACTOR_V2_FIELDS), V2_CAM = new Set<string>(CAM_V2_KEYS), V2_STAGING = new Set<string>(STAGING_V2_KEYS);
const hasAny = (o: unknown, keys: Set<string>) => !!o && typeof o === "object" && Object.keys(o).some((k) => keys.has(k));
const without = <T extends object>(o: T, keys: Set<string>): T => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.has(k))) as T;

/**
 * Re-checks the v2 fields of a STORED staging (one saved by an older or newer engine, or edited by hand), so the
 * player never meets a value it cannot play. Everything from before v2 is kept exactly as it is; a staging with no
 * v2 field anywhere comes back as the very same object.
 */
export function cleanStaging(st: Staging, characters?: readonly { id: string; age?: unknown }[]): { staging: Staging; notes: string[] } {
  const notes: string[] = [];
  if (!st || !Array.isArray(st.shots)) return { staging: st, notes };
  const touched = hasAny(st, V2_STAGING) || st.shots.some((sh) => hasAny(sh, V2_SHOT) || Object.values(sh?.actors ?? {}).some((ks) => Array.isArray(ks) && ks.some((k) => hasAny(k, V2_ACTOR))) || (Array.isArray(sh?.cam) && sh.cam.some((k) => hasAny(k, V2_CAM))) || !!(sh?.title && "fx" in sh.title));
  if (!touched) return { staging: st, notes };
  const who = new Set<string>([...(characters ?? []).map((c) => c.id.toLowerCase()), ...st.shots.flatMap((sh) => Object.keys(sh?.actors ?? {}))]);
  const reel = readStagingV2(st, st.shots.length, new Set(), notes);
  const minors = minorsOf(characters, reel.cast);
  const shotIds = readShotIds(st.shots, notes);
  const peopleIntensity = (reel.tone?.cap.people ?? 1) as Intensity;
  const shots = st.shots.map((sh, i): Shot => {
    if (!sh || typeof sh !== "object") return sh;
    const set = sh.set ?? 0, plan = st.sets?.[set] ?? st.sets?.[0];
    const pieces = new Set((plan?.pieces ?? []).flatMap((p) => [p.id, p.thing].filter((x): x is string => !!x)));
    const c: ShotCtx = { index: i, shotCount: st.shots.length, shotIds, who, pieces, minors, peopleIntensity, set, prevSet: i > 0 ? st.shots[i - 1]?.set ?? 0 : null, notes };
    const actors = sh.actors && Object.fromEntries(Object.entries(sh.actors).map(([w, ks]) => [w, Array.isArray(ks) ? ks.map((k): ActorKey => (hasAny(k, V2_ACTOR) ? { ...without(k, V2_ACTOR), ...readActorV2(k, w, c).key } : k)) : ks]));
    const cam = Array.isArray(sh.cam) ? sh.cam.map((k): CamKey => (hasAny(k, V2_CAM) ? { ...without(k, V2_CAM), ...readCamV2(k, c) } : k)) : sh.cam;
    const title = sh.title && "fx" in sh.title ? (() => { const fx = readTextFx(sh.title!.fx); return { t: sh.title!.t, text: sh.title!.text, ...(fx.length ? { fx } : {}) }; })() : sh.title;
    const v2 = hasAny(sh, V2_SHOT) ? readShotV2(sh, c) : {};
    delete v2.era; delete v2.year;
    return { ...without(sh, V2_SHOT), ...(actors ? { actors } : {}), cam, ...(title ? { title } : {}), ...v2 } as Shot;
  });
  return { staging: { ...without(st, V2_STAGING), shots, ...reel } as Staging, notes };
}
