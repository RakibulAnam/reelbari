import { cleanStagingV1 } from "./v1clean";
import * as z from "zod"; // the namespace form: the player then leaves zod's 50 languages out
import type { SceneTimeline } from "../schema";
import { isThreeD } from "../looks";
import { BACKDROPS, FLOOR, LIGHTS, PIECES, W, layoutSet, type Layout, type SetPlan } from "./catalog";
import { ACTS, HOLDS, MOODS, groundPoseFor, poseFor, type Act, type Held, type Mood } from "./rig";
import { ACTION_KINDS, EMOTES, VFX_KINDS, WEATHERS, type Action, type ActorKey, type CamKey, type Curve, type Emote, type Intensity, type SetKey, type Shot, type Staging, type Vfx, type VfxKind, type Weather } from "./types";
import { ACTOR_V2_KEYS, CAM_V2_KEYS, SHOT_V2_KEYS, STAGING_V2_KEYS, cleanStaging, minorsOf, readActorV2, readCamV2, readShotIds, readShotV2, readStagingV2, readTextFx, type ShotCtx } from "./contract";
import { readEras } from "./eras";
import { PRESETS, DEFAULT_PRESET } from "./tone";
import { readDelta } from "../character/states/persistent";
import { readMotion } from "../character/roles/motion";
import { PROP_GRIPS, readProp } from "../character/hands/grips";

/** props the role kit can draw (roles/props.tsx PROP_ART), named here so this file stays free of drawing code */
const PROP_ART_IDS = new Set(["kettle", "tea_glass", "chalk", "pen", "cane", "lathi", "baton", "register", "file", "clipboard", "whistle", "walkie", "stethoscope", "ektara", "staff", "tasbih", "net", "oar", "pole", "sickle", "plough", "basket", "trunk", "gamchha", "umbrella", "broom", "kolshi", "tray", "gavel", "mic", "ladle", "dhak", "trumpet", "flask", "camera", "scissors", "tape", "wrench", "letters", "fishing_rod", "school_bag", "hand_bell", "lamp", "card"]);

/**
 * What a director hands in (the AI, or a person), and the check that turns it into a staging the engine can
 * play. The check is forgiving on purpose: a direction is never thrown away for one bad value. An unknown
 * spot becomes the nearest sensible one, an action the furniture cannot hold becomes its seated or lying
 * version, two actors never share a spot, and a camera never frames somebody who is not there.
 */
const str = (max: number) => z.preprocess((v) => (v == null ? undefined : String(v).trim().slice(0, max)), z.string().optional());
const num = z.preprocess((v) => { const n = typeof v === "string" ? parseFloat(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : undefined; }, z.number().optional());
const arr = <T extends z.ZodTypeAny>(item: T, max: number) => z.preprocess((v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object").slice(0, max) : []), z.array(item));
const bool = z.preprocess((v) => (typeof v === "boolean" ? v : v === "true" ? true : v === "false" ? false : undefined), z.boolean().optional());
/** contract v2 fields pass through the schema as they are; contract.ts reads and repairs them */
const loose = <K extends string>(keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, z.unknown().optional()])) as { [P in K]: z.ZodOptional<z.ZodUnknown> };

/** Phase 3 actor fields (read by readActorP3 below) */
const ACTOR_P3_KEYS = ["state", "states", "limits", "do"] as const;

export const DirectionSchema = z.object({
  sets: arr(z.object({
    place: str(12), light: str(12), wall: str(9), floor: str(9), backdrop: str(12),
    pieces: arr(z.object({ id: str(20), kind: str(20), x: num, color: str(9), label: str(24), thing: str(24), build: str(24) }), 10),
  }), 3),
  shots: arr(z.object({
    set: num,
    say: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim().toLowerCase() : null), z.string().nullable()),
    // three framings from a director's hand; a plan (keys with `lens`) has as many as it needs
    camera: z.preprocess((v) => (Array.isArray(v) && !v.some((k) => k?.lens) ? v.filter((k) => k && typeof k === "object").slice(0, 3) : v), arr(z.object({ at: num, shot: str(10), on: str(24), cut: bool, angle: str(6), ...loose(CAM_V2_KEYS) }), 12)),
    actors: arr(z.object({ who: str(24), at: num, spot: str(40), act: str(16), mood: str(12), hold: str(24), face: str(8), walk: bool, emote: str(10), ...loose(ACTOR_V2_KEYS), ...loose(ACTOR_P3_KEYS) }), 12),
    pieces: arr(z.object({ at: num, piece: str(20), open: num, knock: num, value: num, on: num, over: num }), 6),
    fx: arr(z.object({ at: num, text: str(16), on: str(20) }), 2),
    actions: arr(z.object({ at: num, kind: str(10), who: str(24), thing: str(24), to: str(40), result: str(8), count: num }), 4),
    // light and energy: written { at, kind, from, to, color } like the other keys ("t" and "d" are taken too)
    vfx: arr(z.object({ at: num, t: num, d: num, kind: str(16), from: str(40), to: str(40), color: str(20) }), 10),
    weather: z.preprocess((v) => (v && typeof v === "object" ? (v as { kind?: unknown }).kind : v), str(24)),
    title: z.preprocess((v) => (typeof v === "string" ? { text: v } : v && typeof v === "object" ? v : undefined), z.object({ at: num, t: num, text: str(200), fx: z.unknown().optional() }).optional()),
    ...loose(SHOT_V2_KEYS),
  }), 20),
  ...loose(STAGING_V2_KEYS),
});
export type Direction = z.infer<typeof DirectionSchema>;

/**
 * Phase 3 fields on an actor key, read leniently: `state` (persistent body states: "wet", "bandaged:head",
 * { add, remove, for }), `limits` (a horror range for a ghost body), `do` (a role's signature action, or a named
 * action from the motion list). Unknown values are left out with a note; nothing else changes.
 */
function readActorP3(a: Record<string, unknown>, who: string, i: number, notes: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const st = a.state ?? a.states;
  if (st !== undefined && st !== null && st !== "") {
    const clean = typeof st === "string" ? st.trim().slice(0, 80) : Array.isArray(st) ? st.filter((x) => typeof x === "string").slice(0, 8).map((x) => (x as string).trim().slice(0, 40)) : st && typeof st === "object" ? st : undefined;
    if (clean !== undefined && readDelta(clean)) out.state = clean;
    else notes.push(`scene ${i + 1}: ${who}'s state "${String(st).slice(0, 40)}" is not one the engine knows; left out`);
  }
  if (typeof a.limits === "string" && a.limits.trim()) out.limits = a.limits.trim().toLowerCase().slice(0, 16);
  if (a.do !== undefined && a.do !== null && a.do !== "") {
    const d = a.do === true ? "signature" : typeof a.do === "string" ? a.do.trim().toLowerCase().replace(/[\s-]+/g, "_").slice(0, 24) : "";
    if (d === "signature" || readMotion(d)) out.do = d;
    else notes.push(`scene ${i + 1}: ${who}'s action "${String(a.do).slice(0, 24)}" is not in the motion list; left out`);
  }
  return out;
}

const HEX = /^#[0-9a-f]{6}$/i;
const hex = (v: string | undefined, d: string) => (v && HEX.test(v) ? v.toLowerCase() : d);
const pick = <T extends string>(list: readonly T[], v: string | undefined, d: T): T => (list as readonly string[]).includes(v ?? "") ? (v as T) : d;
const t01 = (v: number | undefined) => Math.max(0, Math.min(0.95, v ?? 0));
const clampN = (v: number | undefined, a: number, b: number, d: number) => (v === undefined || !Number.isFinite(v) ? d : Math.max(a, Math.min(b, v)));
/** what a director may call an effect, a colour or the weather, in its own words */
const VFX_ALIAS: Record<string, VfxKind> = { spell: "bolt", zap: "bolt", blast: "bolt", magic: "sparks", sparkle: "sparks", spark: "sparks", explosion: "burst", explode: "burst", boom: "burst", impact: "burst", ray: "beam", laser: "beam", flames: "fire", flame: "fire", aura: "glow", light: "glow", barrier: "shield", bubble: "shield", mist: "smoke", puff: "smoke", vapour: "steam", vapor: "steam", thunder: "lightning", dizzy: "stars", rune: "runes", glyphs: "runes", star: "stars", streak: "trail" };
const WEATHER_ALIAS: Record<string, Weather> = { rainy: "rain", raining: "rain", drizzle: "rain", thunderstorm: "storm", thunder: "storm", stormy: "storm", snowy: "snow", snowing: "snow", mist: "fog", misty: "fog", foggy: "fog", haze: "fog", windy: "wind", breeze: "wind", dusty: "dust", sandstorm: "dust", autumn: "leaves", leaf: "leaves" };
const COLOR_NAMES: Record<string, string> = { red: "#ff3b3b", orange: "#ff8a1f", yellow: "#ffe14d", gold: "#ffcf3a", golden: "#ffcf3a", green: "#3ee07a", lime: "#a6f04a", teal: "#2fd6c3", cyan: "#4fe3ff", blue: "#3d8bff", navy: "#2a3d8f", purple: "#a35cff", violet: "#a35cff", magenta: "#ff4fd8", pink: "#ff7ab8", white: "#ffffff", silver: "#d8dde6", grey: "#8a8f99", gray: "#8a8f99", black: "#1d1b26", dark: "#2a2236", brown: "#8a5a3a" };
/** a colour as #rrggbb: a hex code, or a plain name ("dark purple" is the darker purple) */
function colorOf(v: string | undefined): string | undefined {
  if (!v) return undefined;
  const c = v.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(c)) return c;
  if (/^#[0-9a-f]{3}$/.test(c)) return `#${[...c.slice(1)].map((x) => x + x).join("")}`;
  const words = c.split(/[\s_-]+/), base = [...words].reverse().find((w) => COLOR_NAMES[w]);
  if (!base) return undefined;
  const hex = COLOR_NAMES[base];
  if (!words.includes("dark") || base === "dark") return hex;
  const n = parseInt(hex.slice(1), 16);
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => Math.round(x * 0.45).toString(16).padStart(2, "0")).join("")}`;
}

/** Colours are given as they look in daylight (the engine does the night): one too dark to read is lifted. */
function daylight(c: string): string {
  const n = parseInt(c.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (lum >= 0.42) return c;
  const k = (0.5 - lum) / (1 - lum);
  return `#${[r, g, b].map((v) => Math.round(v + (255 - v) * k).toString(16).padStart(2, "0")).join("")}`;
}

export function cleanSet(s: Direction["sets"][number], things: Set<string>, needed: Set<string> = new Set(), builds: Set<string> = new Set()): SetPlan {
  const place = s.place === "outdoor" ? "outdoor" : "room";
  // a piece designed for this script (kind "built"): kept when its design exists; one that names a design by its kind or id is that design
  const buildOf = (p: { id?: string; kind?: string; build?: string }) => (p.build && builds.has(p.build) ? p.build : p.kind === "built" || !PIECES[p.kind ?? ""] ? [p.kind, p.id].find((v) => v && builds.has(v)) : undefined);
  return {
    place,
    light: pick(LIGHTS, s.light, "day"),
    wall: daylight(hex(s.wall, "#bfe0d2")),
    floor: daylight(hex(s.floor, place === "room" ? "#b9644c" : "#c9a36a")),
    backdrop: pick(BACKDROPS, s.backdrop, place === "outdoor" ? "village" : "none"),
    pieces: s.pieces
      .map((p) => { const b = buildOf(p); return b ? { ...p, kind: "built", build: b, id: p.id || b } : { ...p, build: undefined }; })
      .filter((p) => p.kind && (p.kind === "built" ? !!p.build : PIECES[p.kind] && (p.kind !== "thing" || (p.thing && things.has(p.thing)))))
      .map((p, i) => ({ id: p.id || p.kind!, kind: p.kind!, x: p.x ?? 15 + i * 30, color: p.color && HEX.test(p.color) ? p.color : undefined, label: p.label || undefined, thing: p.thing || undefined, ...(p.build ? { build: p.build } : {}) }))
      // when the back of the stage is over-full the last pieces are left out: the ones the action uses go first
      .sort((a, b) => Number(needed.has(b.id) || needed.has(b.build ?? "")) - Number(needed.has(a.id) || needed.has(a.build ?? ""))),
  };
}

/** Turns a direction into a staging for this timeline. `notes` say what had to be put right. */
/** acts a body cannot do sitting down: a seated actor given one stands up first */
const STAND_UP = new Set<Act>(["run", "tiptoe", "throw", "swing", "cheer", "handsHips"]);

export function toStaging(raw: unknown, timeline: SceneTimeline, built?: SetPlan[]): { staging: Staging; notes: string[] } {
  const d = DirectionSchema.parse(raw);
  const notes: string[] = [];
  const things = new Map((timeline.things ?? []).map((t) => [t.id, t.height ?? 1]));
  const needed = new Set<string>();
  for (const sh of d.shots) {
    for (const a of sh.actors) if (a.spot?.includes(".")) needed.add(a.spot.split(".")[0]);
    for (const k of sh.pieces) if (k.piece) needed.add(k.piece);
    for (const c of sh.camera) if (c.shot === "insert" && c.on) needed.add(c.on);
    for (const ac of sh.actions ?? []) if (ac.kind === "lift" && ac.to) needed.add(ac.to);
    for (const e of sh.vfx ?? []) for (const n of [e.from, e.to]) if (n) needed.add(n);
  }
  const builds = Object.fromEntries((timeline.builds ?? []).map((b) => [b.id, b]));
  const sets0 = built?.length ? [...built] : d.sets.map((s) => cleanSet(s, new Set(things.keys()), needed, new Set(Object.keys(builds))));
  // a story object somebody carries, or a creature that acts, is not also lying about as furniture
  const moving = new Set<string>();
  for (const sh of d.shots) for (const a of sh.actors) { if (a.hold && things.has(a.hold)) moving.add(a.hold); if (a.who && things.has(a.who)) moving.add(a.who); }
  for (const sh of d.shots) for (const a of sh.actors) void a;
  // something kicked, thrown, given or dropped travels: it is not furniture. What it is aimed AT stays standing.
  for (const sh of d.shots) for (const ac of sh.actions ?? []) if (ac.thing && things.has(ac.thing) && ["kick", "throw", "give", "drop"].includes(ac.kind ?? "")) moving.add(ac.thing);
  // what a kick, a throw or a blow is aimed AT is part of the place: nobody carries it off, even when a later line
  // has somebody "holding" it (the stack of cans stays where it fell)
  const plainId = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
  const aimedAt = new Set(d.shots.flatMap((sh) => (sh.actions ?? []).filter((ac) => ["kick", "throw", "hit"].includes(ac.kind ?? "") && ac.to).map((ac) => plainId(ac.to!))));
  for (const id of [...moving]) if (aimedAt.has(plainId(id))) moving.delete(id);
  for (const sh of d.shots) for (const a of sh.actors) if (a.hold && aimedAt.has(plainId(a.hold))) a.hold = undefined;
  const sets = sets0.map((st) => ({ ...st, pieces: st.pieces.filter((p) => !(p.kind === "thing" && p.thing && moving.has(p.thing))) }));
  // a piece that is kicked or thrown at: the set keeps it in clear view of the camera
  sets.forEach((st, si) => { const hit = d.shots.filter((sh) => (sh.set ?? 0) === si).flatMap((sh) => sh.actions ?? []).filter((ac) => ac.kind !== "lift").map((ac) => ac.to).find((to) => to && st.pieces.some((p) => p.id === to || p.thing === to || p.id === to.toLowerCase().replace(/[^a-z0-9]/g, ""))); const pc = hit ? st.pieces.find((p) => p.id === hit || p.thing === hit || p.id === hit.toLowerCase().replace(/[^a-z0-9]/g, "")) : undefined; if (pc) { (st as SetPlan).aim = pc.id; pc.x = (pc.x ?? 50) >= 50 ? 86 : 14; } });
  if (!sets.length) { sets.push({ place: "room", light: "day", wall: "#bfe0d2", floor: "#b9644c", backdrop: "none", pieces: [{ id: "window", kind: "window", x: 30 }, { id: "door", kind: "door", x: 85 }] }); notes.push("no set given: a plain room was used"); }
  const layouts: Layout[] = sets.map((s) => layoutSet(s, Object.fromEntries(things), builds));
  const cast = new Set([...(timeline.characters ?? []).map((c) => c.id), ...things.keys()]);
  // contract v2: the reel's seed, eras, tone, sound and cast record, and every shot's id (links need them all first)
  const castIds = new Set([...cast].map((c) => c.toLowerCase()));
  const reel = readStagingV2(raw, timeline.scenes.length, castIds, notes);
  const shotIds = readShotIds(timeline.scenes.map((_, i) => d.shots[i]), notes);
  const minors = minorsOf(timeline.characters, reel.cast);
  const peopleIntensity: Intensity = reel.tone?.cap.people ?? PRESETS[DEFAULT_PRESET].cap.people;
  const shotEras: { i: number; era: string; year?: number }[] = [];

  // where everybody is, carried from scene to scene while the place stays the same
  let here = new Map<string, string>();
  let lastSet = -1;
  const shots: Shot[] = timeline.scenes.map((scene, i) => {
    const s = d.shots[i];
    const setIdx = Math.max(0, Math.min(sets.length - 1, Math.round(s?.set ?? (lastSet < 0 ? 0 : lastSet))));
    if (setIdx !== lastSet) here = new Map();
    const prevSetIdx = lastSet;
    lastSet = setIdx;
    const L = layouts[setIdx];
    if (!s) { notes.push(`scene ${i + 1}: no direction, held on a wide shot`); return { set: setIdx, cam: [{ t: 0, size: "wide" }], say: null }; }

    // how far apart two people stand: the bigger the art style draws heads, the more room each needs
    const MIN = isThreeD(timeline.template) ? 250 : 300;
    const free = (want: string, who: string): string => {
      const taken = new Set([...here].filter(([w]) => w !== who).map(([, sp]) => sp));
      // two people never stand on top of each other: a standing spot must be clear of everybody else
      const others = [...here].filter(([w, sp]) => w !== who && L.spots[sp] && !sp.endsWith(".outside") && !sp.startsWith("off")).map(([, sp]) => L.spots[sp]);
      // …nor in another row straight behind (or in front of) somebody, where one head would hide the other
      const crowded = (n: string) => { const s = L.spots[n]; return s.kind === "stand" && !n.startsWith("off") && !n.endsWith(".outside") && others.some((o) => o.kind !== "lie" && (o.kind !== "stand" ? Math.abs(o.y - s.y) < 440 && Math.abs(o.x - s.x) < MIN : Math.abs(o.y - s.y) < 60 ? Math.abs(o.x - s.x) < (s.y < FLOOR + 300 ? 170 : MIN) : Math.abs(o.y - s.y) < 300 && Math.abs(o.x - s.x) < 200 * Math.max(1, (o.scale + s.scale) / 2))); };
      if (L.spots[want] && !taken.has(want) && !crowded(want)) return want;
      const near = L.spots[want] ?? L.spots.center;
      const open = Object.entries(L.spots).filter(([n, sp]) => !taken.has(n) && sp.kind === "stand" && !n.startsWith("off") && !n.endsWith(".outside") && !n.endsWith(".behind") && !n.endsWith(".in"));
      // the front of the floor first; the second row only when the front is full
      const options = open.filter(([n]) => !crowded(n)).sort((a, b) => Number(a[0].startsWith("back")) - Number(b[0].startsWith("back")) || Math.abs(a[1].x - near.x) - Math.abs(b[1].x - near.x));
      if (options[0]) return options[0][0];
      // a full stage: the spot furthest from everybody
      const far = (sp: { x: number }) => Math.min(...others.map((o) => Math.abs(o.x - sp.x)), 9999);
      return open.sort((a, b) => far(b[1]) - far(a[1]))[0]?.[0] ?? "center";
    };
    const resolveSpot = (want: string | undefined, who: string): string | undefined => {
      if (!want) return undefined;
      if (want === "off") return "off";
      if (L.spots[want]) return free(want, who);
      const [pid0, name] = want.split(".");
      // a piece may be named loosely ("hospital_bed"), or by the design it was built from
      const flat = pid0.toLowerCase().replace(/[^a-z0-9]/g, "");
      const pid = L.placed.find((p) => p.id === pid0)?.id ?? L.placed.find((p) => p.id === flat)?.id ?? L.placed.find((p) => p.build && (p.build.id === pid0 || p.build.id.toLowerCase().replace(/[^a-z0-9]/g, "") === flat))?.id ?? pid0;
      if (name && L.spots[`${pid}.${name}`]) return free(`${pid}.${name}`, who);
      const ofPiece = Object.keys(L.spots).filter((n) => n.startsWith(pid + "."));
      // the nearest real spot: by its name, by what the word means, else the piece's own first spot
      const means = /sleep|lying|lay|lie|rest|bed/i.test(name ?? "") ? "lie" : /seat|sit|chair|driv|rid|passenger|on$/i.test(name ?? "") ? "sit" : /door|enter|inside|behind|serv|sell|keeper/i.test(name ?? "") ? "stand" : null;
      const guess = ofPiece.find((n) => name && n.toLowerCase().includes(name.toLowerCase().slice(0, 3)))
        ?? (means ? ofPiece.find((n) => L.spots[n].kind === means && !n.endsWith(".front") && !n.endsWith(".outside")) : undefined)
        ?? ofPiece.find((n) => !n.endsWith(".front") && !n.endsWith(".outside")) ?? ofPiece.find((n) => n.endsWith(".front")) ?? ofPiece[0];
      notes.push(`scene ${i + 1}: ${who} sent to unknown spot "${want}", used ${guess ?? "the open floor"}`);
      return free(guess ?? "center", who);
    };

    const actors: Record<string, ActorKey[]> = {};
    const ctx: ShotCtx = { index: i, shotCount: timeline.scenes.length, shotIds, who: castIds, pieces: new Set(L.placed.flatMap((p) => [p.id, p.thing].filter((x): x is string => !!x))), minors, peopleIntensity, set: setIdx, prevSet: i > 0 ? prevSetIdx : null, notes };
    const actorCurves: Curve[] = [];
    for (const a of [...s.actors].sort((x, y) => (x.at ?? 0) - (y.at ?? 0))) {
      const who = (a.who ?? "").toLowerCase();
      if (!who || (cast.size && !cast.has(who))) { if (who) notes.push(`scene ${i + 1}: "${who}" is not in the cast`); continue; }
      const key: ActorKey = { t: t01(a.at) };
      let spot = resolveSpot(a.spot, who);
      let was = here.get(who);
      // somebody walking on comes in from the side nearer where they are going, not across the whole stage
      // (through whoever stands in the middle)
      if (was && spot && /^off(Left|Right)$/.test(was) && L.spots[spot] && !spot.startsWith("off")) {
        const nearer = L.spots[spot].x > W / 2 ? "offRight" : "offLeft";
        const k0 = (actors[who] ?? []).filter((k) => k.at === was).pop();
        if (nearer !== was && L.spots[nearer] && k0) { k0.at = nearer; here.set(who, nearer); was = nearer; }
      }
      if (!spot && !was) spot = free("center", who);
      if (spot === "off") { key.at = "off"; here.delete(who); (actors[who] ??= []).push(key); continue; }
      if (spot && spot !== was) {
        key.at = spot;
        const from = was ? L.spots[was] : undefined;
        // people walk across the floor; getting into or out of bed is a change of pose
        key.walk = !!from && from.kind !== "lie" && a.walk !== false && Math.abs(from.x - L.spots[spot].x) + Math.abs(from.y - L.spots[spot].y) > 60;
        here.set(who, spot);
        // somebody who sits down where another person is standing: the one standing steps aside
        const mine = L.spots[spot];
        if (mine.kind === "sit") for (const [w2, sp2] of [...here]) {
          const o = L.spots[sp2];
          if (w2 === who || !o || o.kind !== "stand" || sp2.startsWith("off") || sp2.endsWith(".outside") || Math.abs(o.x - mine.x) >= MIN) continue;
          const to = free(sp2, w2);
          if (to !== sp2) { here.set(w2, to); (actors[w2] ??= []).push({ t: key.t, at: to, walk: true }); }
        }
      }
      let now = L.spots[here.get(who)!];
      const act = things.has(who) ? "idle" : (pick(ACTS, a.act, "idle") as Act);
      // somebody seated who is now asked to run, creep, throw, swing, cheer or stand akimbo gets up first: to the
      // front of the piece they sat on (or the open floor), never "running" from a chair
      if (now?.kind === "sit" && !key.at && STAND_UP.has(act)) {
        const cur = here.get(who)!, pid = cur.split(".")[0];
        const up = free(L.spots[`${pid}.front`] ? `${pid}.front` : "center", who);
        if (up && up !== cur && L.spots[up]) { key.at = up; key.walk = false; here.set(who, up); now = L.spots[up]; notes.push(`scene ${i + 1}: ${who} gets up from ${cur} to ${act}`); }
      }
      if (a.act || key.at) key.pose = now.ground && now.kind === "sit" ? groundPoseFor(act) : poseFor(act, now.kind);
      if (a.mood) key.mood = pick(MOODS, a.mood, "neutral") as Mood;
      // a hand holds one of the rig's own items, or a thing designed for this story (and never itself)
      // Phase 3: a prop the grip table knows (an umbrella, a kettle, a broom) is held too, drawn in a shaped hand
      const gripProp = a.hold ? readProp(a.hold) : "";
      const hold = a.hold === "none" || a.hold === "null" ? null : (HOLDS as readonly string[]).includes(a.hold ?? "") ? (a.hold as Held) : a.hold && things.has(a.hold) && a.hold !== who ? a.hold : gripProp && (PROP_GRIPS[gripProp] || PROP_ART_IDS.has(gripProp)) && !things.has(who) ? gripProp : undefined;
      if (a.emote) key.emote = (EMOTES as readonly string[]).includes(a.emote) ? (a.emote as Emote) : undefined;
      if (hold !== undefined) key.hold = hold;
      else if (act === "phone") key.hold = "phone";
      else if (act === "read") key.hold = "book";
      else if (act === "drink") key.hold = "cup";
      if (a.face === "left") key.face = -1;
      else if (a.face === "right") key.face = 1;
      else {
        const others = [...here].filter(([w, sp]) => w !== who && L.spots[sp] && !sp.endsWith(".outside")).map(([, sp]) => L.spots[sp].x);
        if (others.length && !now.face) { const dx = others.reduce((p, c) => p + c, 0) / others.length - now.x; if (Math.abs(dx) > 40) key.face = dx > 0 ? 1 : -1; }
        else if (!others.length && !now.face && key.at) key.face = now.x > 560 ? -1 : 1;
      }
      key.look = act === "phone" || act === "read" ? (now.kind === "lie" ? [0.2, -0.8] : [0.2, 0.7]) : [0.6, 0];
      // contract v2: views, water, per-actor numbers (a number written as a curve becomes a curve on the actor)
      const v2 = readActorV2(a, who, ctx);
      Object.assign(key, v2.key);
      if (!things.has(who)) Object.assign(key, readActorP3(a as Record<string, unknown>, who, i, notes));
      actorCurves.push(...v2.curves);
      (actors[who] ??= []).push(key);
    }

    // whoever speaks is seen: a speaker still waiting outside a door comes in as the scene starts
    { const sp = s.say ? here.get(s.say) : undefined; const inn = sp?.endsWith(".outside") ? sp.replace(/\.outside$/, ".in") : undefined;
      if (s.say && inn && L.spots[inn]) { here.set(s.say, inn); (actors[s.say] ??= []).push({ t: 0.12, at: inn, walk: true }); } }
    const onStage = [...here].filter(([, sp]) => !sp.endsWith(".outside") && !sp.startsWith("off")).map(([w]) => w);
    // a line that talks ABOUT the speaker ("চাচা বললেন…", their own name, a reporting verb) is the narrator's
    const sayer = s.say ? (timeline.characters ?? []).find((c) => c.id === s.say) : undefined;
    const line = scene.voiceover;
    const reported = /(?:বলল|বললো|বললেন|বলে উঠল|বলে উঠলেন|জিজ্ঞেস করল|জিজ্ঞেস করলেন|শুধাল|শুধালেন|জবাব দিল|উত্তর দিল|উত্তর দিলেন|ভাবল|ভাবলেন|চিৎকার করল|চেঁচিয়ে উঠল|হেসে বলল|রেগে বলল)(?![\u0980-\u09FF])|( said | asked )/.test(line) || (!!sayer?.name && sayer.name.length > 1 && line.includes(sayer.name));
    const spoken = scene.narrated !== true && !reported;
    const say = !spoken ? null : s.say && onStage.includes(s.say) ? s.say : s.say && here.has(s.say) ? s.say : null;
    if (s.say && !spoken) notes.push(`scene ${i + 1}: the line describes ${s.say} rather than being spoken, so it is narrated`);
    if (s.say && !say) notes.push(`scene ${i + 1}: speaker "${s.say}" is not on stage, the line is narrated`);

    const cam: CamKey[] = [];
    let planned = false; // a plan was guarded when it was made: its keys are taken as they are
    for (const c of [...s.camera].sort((x, y) => (x.at ?? 0) - (y.at ?? 0))) {
      if (c.lens) {
        const v2 = readCamV2(c, ctx);
        if (v2.lens) { planned = true; cam.push({ t: t01(c.at), size: pick(["wide", "medium", "close", "two", "insert"] as const, c.shot, "wide"), ...(c.on ? { on: c.on.toLowerCase() } : {}), ...(c.cut !== undefined ? { cut: c.cut } : {}), ...(c.angle ? { angle: pick(["eye", "low", "high", "side"] as const, c.angle, "eye") } : {}), ...v2 }); continue; }
      }
      let size = pick(["wide", "medium", "close", "two", "insert"] as const, c.shot, "medium");
      let on = c.on?.toLowerCase();
      if (size === "insert" && !(on && L.marks[on])) size = on && onStage.includes(on) ? "close" : "wide";
      if (size === "two" && onStage.length < 2) size = "medium";
      if ((size === "medium" || size === "close") && !(on && onStage.includes(on))) {
        if (on && L.marks[on]) size = "insert";
        else on = say && onStage.includes(say) ? say : onStage[0];
        if (!on) size = "wide";
      }
      const prev = cam[cam.length - 1];
      const v2 = readCamV2(c, ctx);
      if (prev && prev.size === size && prev.on === on && !Object.keys(v2).length) continue;
      cam.push({ t: cam.length ? Math.max(0.2, t01(c.at)) : 0, size, on, cut: c.cut ?? (prev ? prev.size !== "wide" : undefined), angle: pick(["eye", "low", "high", "side"] as const, c.angle, "eye"), ...v2 });
    }
    // one camera mount per shot (T8); only the opening framing can carry the camera over from the shot before
    cam.forEach((c, k) => {
      if (c.mount && cam.findIndex((x) => x.mount) !== k) { delete c.mount; notes.push(`scene ${i + 1}: one camera mount per shot; a second was dropped`); }
      if (c.from && k > 0) delete c.from;
    });
    if (!cam.length) cam.push(onStage.length ? { t: 0, size: "medium", on: say ?? onStage[0] } : { t: 0, size: "wide" });
    // whoever speaks is on screen while they speak: a cut-away (a prop, the listener) may open the scene or
    // close it as a reaction, but the speaker is in frame by a third of the way in
    if (say && onStage.includes(say) && !planned) {
      const shows = (c: CamKey) => c.size === "wide" || c.size === "two" || ((c.size === "medium" || c.size === "close") && c.on === say);
      const first = cam.find(shows);
      if (!first || first.t > 0.4) {
        const kept = cam.filter((c) => c.t < 0.3 || shows(c) || c.t >= 0.62);
        kept.push({ t: kept.some((c) => c.t < 0.3) ? 0.3 : 0, size: "medium", on: say, cut: true });
        cam.splice(0, cam.length, ...kept.sort((x, y) => x.t - y.t));
        notes.push(`scene ${i + 1}: the camera was not on ${say} while they spoke; it is now`);
      }
    }

    const setKeys: SetKey[] = [];
    for (const k of s.pieces) {
      const p = L.placed.find((x) => x.id === k.piece);
      if (!p) { if (k.piece) notes.push(`scene ${i + 1}: no piece "${k.piece}" in the set`); continue; }
      const can = p.def.can ?? [];
      const key: SetKey = { t: t01(k.at), piece: p.id, over: k.over !== undefined ? Math.max(0.05, Math.min(6, k.over)) : undefined };
      if (k.open !== undefined && can.includes("open")) key.open = Math.max(0, Math.min(1, k.open));
      if (k.knock !== undefined && can.includes("knock")) key.knock = Math.max(0, Math.min(1, k.knock));
      if (k.value !== undefined && can.includes("value")) key.value = Math.max(0, Math.min(1440, k.value));
      if (k.on !== undefined && can.includes("on")) key.on = k.on > 0.5 ? 1 : 0;
      if (key.open !== undefined || key.knock !== undefined || key.value !== undefined || key.on !== undefined) setKeys.push(key);
      // a knock stops by itself
      if (key.knock && !s.pieces.some((o) => o.piece === k.piece && o.knock === 0)) setKeys.push({ t: Math.min(0.98, key.t + 0.35), piece: p.id, knock: 0, over: 0.15 });
    }
    // nobody walks through a closed door
    for (const [who, keys] of Object.entries(actors)) for (const k of keys) {
      const m = k.at?.match(/^(.+)\.in$/);
      const door = m && L.placed.find((x) => x.id === m[1] && x.def.can?.includes("open"));
      if (door && !setKeys.some((o) => o.piece === door.id && (o.open ?? 0) > 0.5) && !d.shots.slice(0, i).some((p) => p.pieces.some((o) => o.piece === door.id && (o.open ?? 0) > 0.5))) {
        setKeys.push({ t: Math.max(0, k.t - 0.02), piece: door.id, open: 1, over: 0.4 });
        notes.push(`scene ${i + 1}: opened ${door.id} for ${who}`);
      }
    }
    const fx = s.fx.filter((x) => x.text && x.on && L.marks[x.on]).map((x) => ({ t: t01(x.at), text: x.text!, at: x.on! }));
    // what HAPPENS: only what can really be played (somebody on stage does it, to something that is there)
    const present = new Set([...here].filter(([, sp]) => !sp.endsWith(".outside") && !sp.startsWith("off")).map(([w]) => w));
    const pieceOf = (id?: string) => (id ? L.placed.find((x) => x.id === id || x.thing === id || x.id === id.toLowerCase().replace(/[^a-z0-9]/g, ""))?.id : undefined);
    const actions: Action[] = [];
    for (const ac of [...(s.actions ?? [])].sort((x, y) => (x.at ?? 0.5) - (y.at ?? 0.5))) {
      const kind = (ACTION_KINDS as readonly string[]).includes(ac.kind ?? "") ? (ac.kind as Action["kind"]) : undefined;
      if (!kind || actions.length >= 3) continue;
      const who = ac.who && present.has(ac.who.toLowerCase()) ? ac.who.toLowerCase() : undefined;
      if (kind === "lift") {
        // a piece or a thing takes off (with whoever rides it), or a person floats up by themselves
        const t = Math.max(0.05, Math.min(0.9, t01(ac.at ?? 0.5))), pc = pieceOf(ac.to), body = ac.to && present.has(ac.to.toLowerCase()) ? ac.to.toLowerCase() : undefined;
        if (pc) actions.push({ t, kind, to: pc, ...(who ? { who } : {}) });
        else if (body ?? who) actions.push({ t, kind, who: body ?? who });
        else notes.push(`scene ${i + 1}: a lift of something that is not there was left out`);
        continue;
      }
      if (kind !== "fall" && !who) { notes.push(`scene ${i + 1}: an action by somebody who is not there was left out`); continue; }
      const thing = ac.thing && things.has(ac.thing) ? ac.thing : undefined;
      if ((kind === "kick" || kind === "throw" || kind === "give" || kind === "drop") && !thing) continue;
      const toRaw = (ac.to ?? "").toLowerCase();
      let to: string | undefined = toRaw && present.has(toRaw) && toRaw !== who ? toRaw : pieceOf(ac.to);
      let result: Action["result"] = ac.result === "miss" || ac.result === "catch" ? ac.result : "hit";
      if (kind === "give" && (!to || !present.has(to))) continue;
      if ((kind === "kick" || kind === "throw") && !to) { to = "off"; result = "miss"; }
      // somebody falling down: "who" falls (no target needed)
      if (kind === "fall" && !to && who) { actions.push({ t: Math.max(0.1, Math.min(0.9, t01(ac.at ?? 0.5))), kind, who }); continue; }
      if ((kind === "hit" || kind === "fall") && !to) continue;
      if (result === "catch" && !(to && present.has(to))) result = "hit";
      actions.push({ t: Math.max(0.1, Math.min(0.9, t01(ac.at ?? 0.5))), kind, who, thing, to, result, count: ac.count ? Math.max(1, Math.min(5, Math.round(ac.count))) : undefined });
    }
    // a shot at a target needs a clear lane: the one who kicks or throws stands well back from it, on the open
    // floor, and everybody else stands on the kicker's side or behind, never between the two
    for (const ac of actions) {
      const tp = ac.to && (ac.kind === "kick" || ac.kind === "throw") ? L.placed.find((x) => x.id === ac.to) : undefined;
      if (!tp || !ac.who) continue;
      const tx = tp.x + tp.w / 2, stands = (n: string) => L.spots[n]?.kind === "stand" && !n.startsWith("off") && !n.includes(".");
      const taken = () => new Set([...here].filter(([w]) => w !== ac.who).map(([, sp]) => sp));
      const move = (w: string, to: string, t: number) => { if (here.get(w) === to) return; here.set(w, to); (actors[w] ??= []).push({ t, at: to, walk: false }); actors[w].sort((x, y) => x.t - y.t); };
      const mine = L.spots[here.get(ac.who) ?? ""];
      if (!mine || Math.abs(mine.x - tx) < 420 || mine.y < FLOOR + 300) {
        const best = ["left", "center", "right"].filter((n) => L.spots[n]).sort((x, y) => Math.abs(L.spots[y].x - tx) - Math.abs(L.spots[x].x - tx))[0];
        if (best) { for (const [w2, sp2] of [...here]) if (w2 !== ac.who && sp2 === best) { const alt = Object.keys(L.spots).filter((n) => stands(n) && n.startsWith("back") && !taken().has(n))[0]; if (alt) move(w2, alt, 0); } move(ac.who, best, Math.max(0, ac.t - 0.3)); }
      }
      const dx = L.spots[here.get(ac.who)!].x;
      const lo = Math.min(dx, tx) + 90, hi = Math.max(dx, tx) + 150;
      for (const [w2, sp2] of [...here]) {
        const o = L.spots[sp2];
        if (w2 === ac.who || !o || o.kind !== "stand" || sp2.endsWith(".outside") || sp2.startsWith("off")) continue;
        const front = o.y >= FLOOR + 300, onTarget = Math.abs(o.x - tx) < 150;
        if (!(front && o.x > lo && o.x < hi) && !onTarget) continue;
        // out of the way: a free place in the back row, away from the target
        const open = Object.keys(L.spots).filter((n) => stands(n) && n.startsWith("back") && !taken().has(n) && Math.abs(L.spots[n].x - tx) >= 150);
        const to = open.sort((x, y) => Math.abs(L.spots[x].x - o.x) - Math.abs(L.spots[y].x - o.x))[0];
        if (to) move(w2, to, 0);
      }
    }
    // light, energy, smoke, weather and words on screen: only what names somebody or something in this scene
    const nameOf = (id?: string): string | undefined => {
      if (!id) return undefined;
      const low = id.trim().toLowerCase();
      if (low === "sky") return "sky";
      if (present.has(low) || (actors[low] && cast.has(low))) return low;
      return pieceOf(id) ?? (things.has(id) ? id : things.has(low) ? low : undefined);
    };
    const vfx: Vfx[] = [];
    for (const e of [...(s.vfx ?? [])].sort((x, y) => (x.at ?? x.t ?? 0) - (y.at ?? y.t ?? 0))) {
      const word = (e.kind ?? "").toLowerCase().trim();
      let kind = (VFX_KINDS as readonly string[]).includes(word) ? (word as VfxKind) : VFX_ALIAS[word];
      if (!kind) { if (word) notes.push(`scene ${i + 1}: an unknown effect "${word}" was left out`); continue; }
      let from = nameOf(e.from), to = nameOf(e.to);
      if (e.from && !from) notes.push(`scene ${i + 1}: a ${kind} from "${e.from}", who is not there`);
      // a bolt or a beam needs something to strike: without one it is sparks where it starts
      if ((kind === "bolt" || kind === "beam") && (!to || to === from)) { kind = "sparks"; to = undefined; }
      if (to === "sky" && kind !== "bolt" && kind !== "beam" && kind !== "lightning") to = undefined;
      // a spell with nobody named to cast it is cast by whoever speaks
      if (!from && ["bolt", "beam", "sparks", "glow", "shield", "runes"].includes(kind) && s.say && present.has(s.say)) from = s.say;
      const color = colorOf(e.color);
      vfx.push({ t: clampN(e.at ?? e.t, 0, 1, 0.3), d: clampN(e.d, 0.05, 1, 0.25), kind, ...(from ? { from } : {}), ...(to ? { to } : {}), ...(color ? { color } : {}) });
      if (vfx.length >= 6) break;
    }
    const wword = (s.weather ?? "").toLowerCase().trim();
    const weather = (WEATHERS as readonly string[]).includes(wword) ? (wword as Weather) : WEATHER_ALIAS[wword];
    const ttext = (s.title?.text ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
    const titleFx = s.title?.fx !== undefined ? readTextFx(s.title.fx) : [];
    const title = ttext ? { t: clampN(s.title?.at ?? s.title?.t, 0, 0.9, 0), text: ttext, ...(titleFx.length ? { fx: titleFx } : {}) } : undefined;
    // contract v2: every reserved field of the shot, read leniently; a shot with none gets nothing added
    const { era, year, ...v2 } = readShotV2(s, ctx, actorCurves);
    if (era) shotEras.push({ i, era, ...(year !== undefined ? { year } : {}) });
    // the camera carries over from the shot before only across a stitch, or within one place
    if (cam[0]?.from && !(v2.bridge?.kind === "stitch" || (i > 0 && prevSetIdx === setIdx))) { delete cam[0].from; notes.push(`scene ${i + 1}: the camera can only carry over across a stitch or within one place`); }
    return { set: setIdx, cam, actors, setKeys, say, fx, ...(actions.length ? { actions } : {}), ...(vfx.length ? { vfx } : {}), ...(weather ? { weather } : {}), ...(title ? { title } : {}), ...v2 };
  });
  // a shot that names its own era adds a span to the reel's era track (the track's own spans win)
  if (shotEras.length) {
    const t0 = reel.eras;
    const covered = (i: number) => !!t0?.track.some((s) => i >= s.shots[0] && i <= s.shots[1]);
    const eras = readEras({ ...(t0 ?? {}), list: [...(t0?.list ?? []), ...shotEras.map((e) => e.era)], default: t0?.default ?? shotEras[0].era, track: [...(t0?.track ?? []), ...shotEras.filter((e) => !covered(e.i)).map((e) => ({ shots: [e.i, e.i], era: e.era, year: e.year }))] }, timeline.scenes.length, notes);
    if (eras) reel.eras = eras;
  }
  return { staging: { sets, shots, ...reel }, notes };
}

/**
 * A direction with its camera replaced, scene by scene, by framings chosen after the blocking was settled (the
 * studio's Cameraman). A scene with no framings keeps the camera it had. Run toStaging on the result.
 */
export function mergeCamera(direction: { shots: Record<string, unknown>[] } & Record<string, unknown>, cameras: (Record<string, unknown>[] | undefined)[]): { shots: Record<string, unknown>[] } & Record<string, unknown> {
  return { ...direction, shots: direction.shots.map((sh, i) => (cameras[i]?.length ? { ...sh, camera: cameras[i] } : sh)) };
}

/** The kit, written out for the director. */
export function kitForDirector(): string {
  const lines = Object.entries(PIECES).map(([kind, p]) => {
    const spots = Object.entries(p.spots ?? {}).map(([n, s]) => `<id>.${n} (${s.kind})`).join(", ");
    return `- ${kind} [${p.where === "any" ? "room or outdoor" : p.where}${p.row === "wall" ? ", on the wall" : p.row === "back" ? `, ${p.w} wide` : ""}]: ${p.says}.${spots ? ` Spots: ${spots}.` : ""}${p.can ? ` Can: ${p.can.join(", ")}.` : ""}`;
  });
  return lines.join("\n");
}

// ───────────── a direction without a director ─────────────
const ROOMS = new Set(["home", "office", "shop", "school", "classroom", "hospital", "cafe", "restaurant", "kitchen", "bedroom", "room", "mosque", "station"]);
/** a map's own value for a key (never an inherited one such as "toString") */
const own = <V>(m: Record<string, V>, k: unknown): V | undefined => (typeof k === "string" && Object.hasOwn(m, k) ? m[k] : undefined);
const MOOD_OF: Record<string, Mood> = { happy: "happy", excited: "happy", proud: "happy", sad: "sad", crying: "sad", angry: "angry", scared: "nervous", nervous: "nervous", worried: "nervous", surprised: "shock", shocked: "shock", sleepy: "sleepy", tired: "sleepy", bored: "deadpan", smug: "deadpan", thinking: "neutral", neutral: "neutral" };
const ACT_OF: Record<string, Act> = { point: "point", wave: "wave", think: "think", shrug: "shrug", cheer: "cheer", facepalm: "facepalm", phone: "phone", read: "read", sit: "idle", cry: "cry", hands: "handsHips", arms: "armsCrossed" };

/**
 * A plain, sensible staging for a timeline nobody directed (an old project, the offline writer, a director
 * that could not be reached): the place from the script's own place note, the cast facing each other, the
 * camera on whoever speaks. Every video plays on the stage; a directed one just plays better.
 */
export function plainStaging(timeline: SceneTimeline): Staging {
  const place = timeline.scenes.find((s) => s.place)?.place;
  const kind = String(place?.kind ?? "home"), time = String(place?.time ?? "day");
  const room = ROOMS.has(kind) || /home|room|office|shop|school|class/.test(kind);
  const light = time === "night" ? (room ? "lit" : "night") : time === "golden" || time === "evening" ? "evening" : "day";
  const pal = place?.palette as { main?: string; second?: string } | null | undefined;
  const pieces = room
    ? [{ id: "window", kind: "window", x: 22 }, { id: "clock", kind: "clock", x: 52 }, { id: kind === "office" || kind === "school" ? "desk" : "sofa", kind: kind === "office" || kind === "school" ? "desk" : "sofa", x: 30 }, { id: "door", kind: "door", x: 86 }, { id: "rug", kind: "rug", x: 50 }]
    : [{ id: "tree", kind: "tree", x: 16 }, { id: /shop|market|stall|bazar/.test(kind) ? "stall" : "bench", kind: /shop|market|stall|bazar/.test(kind) ? "stall" : "bench", x: 62 }];
  const things = new Set((timeline.things ?? []).map((t) => t.id));
  const cast = new Set([...(timeline.characters ?? []).map((c) => c.id), ...things]);
  const placed = new Map<string, string>();
  const spots = ["left", "right", "center"];
  const shots = timeline.scenes.map((s, i) => {
    const who = [...new Set([...(s.cast ?? []).map((c) => c.who), ...(s.speaker ? [s.speaker] : [])])].filter((w) => cast.has(w)).slice(0, 3);
    const actors = who.map((w) => {
      const entry = (s.cast ?? []).find((c) => c.who === w);
      const first = !placed.has(w);
      if (first) placed.set(w, spots[placed.size % 3]);
      return { who: w, at: 0, spot: first ? placed.get(w) : undefined, act: own(ACT_OF, entry?.pose) ?? "idle", mood: own(MOOD_OF, entry?.mood ?? "neutral") ?? "neutral" };
    });
    const say = !s.narrated && s.speaker && cast.has(s.speaker) ? s.speaker : null;
    const camera = i === 0 ? [{ at: 0, shot: "wide" }, ...(say ?? who[0] ? [{ at: 0.45, shot: "medium", on: say ?? who[0] }] : [])]
      : who.length >= 2 && i % 3 === 2 ? [{ at: 0, shot: "two" }]
      : say ?? who[0] ? [{ at: 0, shot: i === timeline.scenes.length - 1 ? "medium" : "medium", on: say ?? who[0] }, ...(i === timeline.scenes.length - 1 ? [{ at: 0.6, shot: "close", on: say ?? who[0] }] : [])]
      : [{ at: 0, shot: "wide" }];
    return { set: 0, say, camera, actors, pieces: [], fx: [] };
  });
  return toStaging({ sets: [{ place: room ? "room" : "outdoor", light, wall: pal?.main ?? "#bfe0d2", floor: pal?.second ?? (room ? "#b9644c" : "#c9a36a"), backdrop: /village|field|farm/.test(kind) ? "village" : /river|ghat/.test(kind) ? "river" : "city", pieces }], shots }, timeline).staging;
}
const stagedCache = new WeakMap<object, SceneTimeline>();
/** The timeline with a staging: its own, or a plain one. */
export function ensureStaging(t: SceneTimeline): SceneTimeline {
  let out = stagedCache.get(t);
  if (out) return out;
  // the v1 fields made safe to play first (a bad AI staging or a client edit must not crash every frame)
  const st = t.staging === undefined ? undefined : cleanStagingV1<Staging>(t.staging);
  if (st?.sets?.length && st.shots?.length === t.scenes.length) {
    // a stored staging's v2 fields are checked again before they are played; one without any is left untouched
    const clean = cleanStaging(st, t.characters).staging;
    out = clean === t.staging ? t : { ...t, staging: clean };
    stagedCache.set(t, out);
    return out;
  }
  // a plain staging has no plan of the new directors: the reel then plays the old way
  if (!out) { out = { ...t, staging: plainStaging(t), ...(t.gen ? { gen: undefined } : {}) }; stagedCache.set(t, out); }
  return out;
}
