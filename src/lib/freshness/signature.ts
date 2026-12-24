import { canonicalTemplate, type SceneTimeline } from "../../remotion/schema";
import { hash32 } from "../../remotion/stage/seed";
import type { CamKey, Shot, Staging } from "../../remotion/stage/types";
import type { Brief } from "../studio/brief";
import type { Fingerprint } from "../studio/shots/cost";
import { lightPresetOf } from "./data";

/**
 * Look signatures (MASTER §4, 08 §4.4): what a viewer notices of a reel in about two seconds, as plain strings
 * so they can be stored, compared and read by a person. One per shot and one merged per reel. Everything here is
 * read leniently: a staging from any era of the app, with any field missing or junk, gives a signature.
 */

/** one shot's look: where, in what light, and how the camera frames it */
export type ShotLook = {
  i: number;
  /** the place family (the brief's kind of place, else the set's room/outdoor and backdrop) */
  place: string;
  /** a light preset id (data.ts) */
  light: string;
  pov: string; size: string; angle: string; move: string;
  /** a linked shot (repeat, variant, branch) is exempt from re-roll and from the hook rule (MASTER §1.9.1) */
  linked: boolean;
};

/** a reel's merged look, as stored in the page memory */
export type ReelLook = {
  v: 1;
  /** which reel this is: a new version of the same reel replaces its entry and is never compared with itself */
  key: string;
  /** ISO time it was recorded */
  at: string;
  style: string; format: string; genre: string;
  register: string; intensity: number; preset: string; horror: boolean;
  palette: string;
  /** per set: place family, light preset, and the (place, palette, light) triple the rule checks */
  places: string[]; lights: string[]; triples: string[];
  /** the hook: (pov, size, move) of the first shot's first framing; null when the first shot is linked */
  hook: string | null;
  /** every unlinked shot's (pov, size, angle, move) */
  camera: string[];
  /** hero props: the kinds of piece standing in the sets */
  props: string[];
  /** the layout of each set (piece kinds and rough positions) as one hash */
  layout: string[];
  /** looks of the cast that is not canon (canon looks are meant to repeat) */
  cast: string[];
  /** a new reel: what its director used, so that the page's next reel in this style is another film (studio/shots/cost.ts) */
  print?: Fingerprint;
};

const str = (v: unknown, fallback = ""): string => (typeof v === "string" && v.trim() ? v.trim().toLowerCase().slice(0, 60) : fallback);
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
/** a short, stable id for any JSON-able value */
export const lookHash = (v: unknown): string => {
  try { return hash32(JSON.stringify(v) ?? "").toString(36); } catch { return "0"; }
};

/** a reel's identity across versions: its title, style and opening line */
export function reelKey(t: Pick<SceneTimeline, "title" | "template"> & { scenes?: { voiceover?: string | null }[] }): string {
  const first = arr<{ voiceover?: string | null }>(t.scenes)[0]?.voiceover ?? "";
  return lookHash([str(t.title), str(t.template), String(first).slice(0, 80)]);
}

/** how the camera feels it moves in a shot: a moving set counts as a move (MASTER §4) */
export function moveOf(cam: Partial<CamKey> | undefined, shot?: Partial<Shot>): string {
  const sm = shot?.setMotion as { kind?: string; roll?: unknown; pitch?: unknown; heave?: unknown; sink?: unknown } | undefined;
  if (sm && typeof sm === "object" && Object.keys(sm).length) return "set_motion";
  const named = str(cam?.move);
  if (named) return named;
  const push = num(cam?.push);
  if (push === undefined) return "drift";
  if (push <= 0.02) return "static";
  return push > 0.1 ? "push" : "drift";
}

/** the place family of set `k` */
function placeOf(staging: Staging, brief: Brief | undefined, k: number): string {
  const bp = brief?.places?.[k];
  if (bp && str(bp.kind)) return `${str(bp.kind)}${bp.indoor ? "" : "/out"}`;
  const plan = staging.sets?.[k];
  return plan ? `${str(plan.place, "room")}:${str(plan.backdrop, "none")}` : "unknown";
}

/** the hour a set plays at: the first of its shots that says one (contract v2 `timeOfDay`) */
function hourOf(staging: Staging, k: number): number | undefined {
  for (const sh of arr<Shot>(staging.shots)) {
    if ((sh?.set ?? 0) !== k) continue;
    const tod = sh?.timeOfDay as unknown;
    if (typeof tod === "number") return tod;
    if (Array.isArray(tod) && typeof (tod[0] as { v?: unknown })?.v === "number") return (tod[0] as { v: number }).v;
  }
  return undefined;
}

export function shotLooks(staging: Staging, brief?: Brief): ShotLook[] {
  return arr<Shot>(staging?.shots).map((sh, i) => {
    const k = num(sh?.set) ?? 0;
    const cam = arr<CamKey>(sh?.cam)[0];
    return {
      i, place: placeOf(staging, brief, k), light: lightPresetOf(str(staging.sets?.[k]?.light, "day"), hourOf(staging, k)),
      pov: str(cam?.pov, "third"), size: str(cam?.size, "wide"), angle: str(cam?.angle, "eye"), move: moveOf(cam, sh),
      linked: !!(sh?.link && typeof sh.link === "object"),
    };
  });
}

export const hookOf = (s: Pick<ShotLook, "pov" | "size" | "move">): string => `${s.pov}|${s.size}|${s.move}`;

/** canon character ids: their looks are meant to stay the same across a series, so they never count as repeats */
export function canonIds(staging: Staging, timeline?: Pick<SceneTimeline, "characters">): Set<string> {
  const ids = new Set<string>();
  for (const c of arr<{ id?: unknown; canon?: unknown }>(staging?.cast)) if (typeof c?.id === "string" && c.canon) ids.add(c.id);
  for (const c of arr<{ id?: unknown; canon?: unknown }>(timeline?.characters)) if (typeof c?.id === "string" && c.canon) ids.add(c.id);
  return ids;
}

/**
 * The reel's merged signature. `palette` defaults to the brief's look. Linked shots are left out of the camera
 * list and never make the hook.
 */
export function reelLook(timeline: SceneTimeline, staging: Staging, brief?: Brief, at: Date = new Date()): ReelLook {
  const shots = shotLooks(staging, brief);
  const sets = arr<Staging["sets"][number]>(staging?.sets);
  const palette = str(brief?.look?.palette, "house");
  const places = sets.map((_, k) => placeOf(staging, brief, k));
  const lights = sets.map((p, k) => lightPresetOf(str(p?.light, "day"), hourOf(staging, k)));
  const first = shots[0];
  const canon = canonIds(staging, timeline);
  const tone = (staging?.tone ?? {}) as { register?: unknown; intensity?: unknown; preset?: unknown };
  const genre = arr<string>(brief?.genre).map((g) => str(g)).filter(Boolean).join(",");
  const feel = `${genre} ${str(brief?.tone)} ${str(tone.preset)} ${str(tone.register)}`;
  return {
    v: 1, key: reelKey(timeline), at: at.toISOString(),
    style: str(typeof timeline?.template === "string" ? canonicalTemplate(timeline.template) : "", "clay"), format: str(brief?.format, "story"), genre,
    register: str(tone.register, "comic"), intensity: num(tone.intensity) ?? 1, preset: str(tone.preset, ""),
    horror: /horror|ghost|haunt|spook|bhoot|ভূত|পেত্নী|জিন/i.test(feel),
    palette, places, lights, triples: places.map((pl, k) => `${pl}|${palette}|${lights[k]}`),
    hook: first && !first.linked ? hookOf(first) : null,
    camera: shots.filter((s) => !s.linked).map((s) => `${s.pov}|${s.size}|${s.angle}|${s.move}`),
    props: [...new Set(sets.flatMap((p) => arr<{ id?: string; kind?: string }>(p?.pieces).map((x) => str(x?.kind === "built" ? x?.id : x?.kind).replace(/\d+$/, "")).filter(Boolean)))],
    layout: sets.map((p) => lookHash(arr<{ kind?: string; x?: number }>(p?.pieces).map((x) => [str(x?.kind), Math.round((num(x?.x) ?? 0) / 10)]))),
    cast: arr<{ id?: string; look2?: unknown; look?: unknown }>(timeline?.characters)
      .filter((c) => typeof c?.id === "string" && !canon.has(c.id) && (c.look2 || c.look))
      .map((c) => lookHash(c.look2 ?? c.look)),
  };
}

/** a stored signature read back leniently: junk in the store is skipped, never thrown on */
export function readLook(raw: unknown): ReelLook | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.key !== "string" || !r.key) return null;
  const print = readPrint(r.print);
  const strs = (v: unknown) => arr<unknown>(v).filter((x): x is string => typeof x === "string").slice(0, 60);
  return {
    v: 1, key: r.key, at: typeof r.at === "string" ? r.at : new Date(0).toISOString(),
    style: canonicalTemplate(str(r.style)), format: str(r.format), genre: typeof r.genre === "string" ? r.genre : "",
    register: str(r.register, "comic"), intensity: num(r.intensity) ?? 1, preset: str(r.preset), horror: r.horror === true,
    palette: str(r.palette, "house"), places: strs(r.places), lights: strs(r.lights), triples: strs(r.triples),
    hook: typeof r.hook === "string" ? r.hook : null, camera: strs(r.camera), props: strs(r.props), layout: strs(r.layout), cast: strs(r.cast),
    ...(print ? { print } : {}),
  };
}
/** the fingerprint in a stored look; undefined when it cannot be read */
function readPrint(raw: unknown): Fingerprint | undefined {
  const p = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {}, s = (v: unknown) => (typeof v === "string" ? v.slice(0, 60) : "");
  if (!s(p.style) || !s(p.opening) || !s(p.ending)) return undefined;
  return { style: s(p.style) as Fingerprint["style"], opening: s(p.opening), ending: s(p.ending), signatures: arr<unknown>(p.signatures).filter((x): x is string => typeof x === "string").slice(0, 40), joke: s(p.joke) as Fingerprint["joke"], palette: s(p.palette), place: s(p.place) };
}

