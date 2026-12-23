import type { Bridge, Shot, Staging } from "../stage/types";

/**
 * Transitions between shots (MASTER §6 item 10, 06 §3.2): how the picture gets from one shot into the next.
 *
 * Chosen per shot, for the way INTO that shot:
 *  - `shot.transition` (new, optional): "dissolve", "dip_white", "whip_left", "iris", "glitch", "page", "smash",
 *    "match", "cut", an optional "@seconds" ("dissolve@0.6"), or an object { kind, d (seconds), color, dir };
 *  - else the shot's `bridge` (contract v2, A-2): a stitched take's wipe and the era bridges map onto these;
 *  - else nothing: a hard cut, exactly as before (an old reel never has either field).
 *
 * TIMING NEVER CHANGES: every shot keeps its own frames and its own audio. A transition is played inside the frames
 * the two shots already have: the end of the outgoing shot (its "out" half) and the start of the incoming one (its
 * "in" half). The overlapping kinds (dissolve, match cut, page turn) draw the outgoing shot's last frame, held, over
 * the first frames of the incoming shot, so nothing is added to the reel's length.
 */

export const TRANSITIONS = ["cut", "smash", "whip", "match", "dissolve", "dip", "iris", "glitch", "page"] as const;
export type TransitionKind = (typeof TRANSITIONS)[number];
export type TransitionPlan = {
  kind: TransitionKind;
  /** frames played at the end of the outgoing shot, and at the start of the incoming one */
  outFrames: number; inFrames: number;
  /** the outgoing shot's last frame is held and drawn over the incoming shot for `inFrames` */
  overlap: boolean;
  /** the colour a dip or an iris goes through */
  color: string;
  /** a whip's direction: 1 the picture leaves to the left (the camera swings right), -1 the other way */
  dir: 1 | -1;
};

/** the written shape of `shot.transition`, before it is read */
export type TransitionField = string | { kind?: string; d?: number; color?: string; dir?: "left" | "right" | 1 | -1 };
export type ShotWithTransition = Shot & { transition?: TransitionField };

/** frames at 30 fps: [out, in]; the overlapping kinds only have an in half */
const FRAMES: Record<Exclude<TransitionKind, "cut">, [number, number]> = {
  smash: [0, 4], whip: [5, 5], match: [0, 4], dissolve: [0, 12], dip: [7, 7], iris: [8, 8], glitch: [2, 6], page: [0, 14],
};
const OVERLAP = new Set<TransitionKind>(["dissolve", "match", "page"]);

const ALIASES: Record<string, TransitionKind> = {
  hard: "cut", hard_cut: "cut", none: "cut", jump: "cut", jump_cut: "cut",
  smash_cut: "smash", flash: "smash", white_pop: "smash", pop: "smash",
  whip_pan: "whip", whipt: "whip", swish: "whip", whip_transition: "whip",
  match_cut: "match", matchcut: "match",
  crossfade: "dissolve", cross_fade: "dissolve", cross_dissolve: "dissolve", mix: "dissolve", fade_through: "dissolve", memory: "dissolve",
  fade: "dip", fade_black: "dip", fade_to_black: "dip", dip_black: "dip", dip_to_black: "dip", fade_white: "dip", dip_white: "dip", dip_to_white: "dip", blackout: "dip",
  iris_in: "iris", iris_out: "iris", circle: "iris", circle_wipe: "iris",
  glitch_cut: "glitch", static: "glitch", vhs: "glitch",
  page_turn: "page", page_curl: "page", page_flip: "page", book: "page", storybook: "page",
};
const isKind = (s: string): s is TransitionKind => (TRANSITIONS as readonly string[]).includes(s);
const COLOR = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Reads a written transition leniently; null when it does not read (the bridge, or a hard cut, is used instead). */
export function readTransition(raw: unknown): { kind: TransitionKind; sec?: number; color?: string; dir?: 1 | -1 } | null {
  let word: unknown = raw, sec: number | undefined, color: string | undefined, dir: 1 | -1 | undefined;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const o = raw as Record<string, unknown>;
    word = o.kind;
    if (typeof o.d === "number" && Number.isFinite(o.d)) sec = o.d;
    if (typeof o.color === "string" && COLOR.test(o.color.trim())) color = o.color.trim();
    if (o.dir === "right" || o.dir === -1) dir = -1; else if (o.dir === "left" || o.dir === 1) dir = 1;
  }
  if (typeof word !== "string") return null;
  let s = word.trim().toLowerCase().replace(/[\s-]+/g, "_");
  const at = s.indexOf("@");
  if (at >= 0) { const n = Number(s.slice(at + 1)); if (Number.isFinite(n)) sec = n; s = s.slice(0, at); }
  if (/(^|_)white$/.test(s)) color ??= "#ffffff";
  if (/(^|_)black$/.test(s)) color ??= "#000000";
  if (/_right$/.test(s)) dir ??= -1;
  if (/_left$/.test(s)) dir ??= 1;
  let kind: TransitionKind | undefined = isKind(s) ? s : ALIASES[s];
  if (!kind) { const base = s.replace(/_(left|right|white|black)$/, ""); kind = isKind(base) ? base : ALIASES[base]; }
  if (!kind) return null;
  return { kind, ...(sec !== undefined ? { sec } : {}), ...(color ? { color } : {}), ...(dir ? { dir } : {}) };
}

/** How a contract-v2 bridge is shown: a stitched take's wipe, the era bridges. A plain `cut` (or a stitch in the same place) is a cut. */
export function fromBridge(b: Bridge | null | undefined): TransitionKind | null {
  if (!b || typeof b !== "object") return null;
  switch (b.kind) {
    case "stitch":
      switch (b.via) { case "whip": case "pass_behind": return "whip"; case "dark": case "door": return "dip"; case "push_through": return "dissolve"; default: return null; }
    case "time_skip": case "date_card": return "dip";
    case "portal": return "iris";
    case "memory": return "dissolve";
    case "match_cut": return "match";
    default: return null;
  }
}

/**
 * The transition INTO shot `index`, fitted to the frames both shots have (each half at most 40% of its shot).
 * `sceneFrames` are the frames of every shot (computeTimelineMeta). Null: a hard cut, nothing to draw.
 */
export function transitionInto(staging: Staging | null | undefined, index: number, fps: number, sceneFrames: readonly number[]): TransitionPlan | null {
  try {
    const shot = staging?.shots?.[index] as ShotWithTransition | undefined;
    if (!shot || typeof shot !== "object") return null;
    const read = readTransition(shot.transition);
    const kind = read?.kind ?? (index > 0 ? fromBridge(shot.bridge) : null);
    if (!kind || kind === "cut") return null;
    const overlap = OVERLAP.has(kind);
    // a circle closing is a wink at the audience: between two moments in one place it cuts a scene in two, and in a tender,
    // a grave or a frightening story it breaks the mood (the ending just goes on, or melts into the new place)
    if (kind === "iris" && index > 0 && shot.bridge?.kind !== "portal") {
      const before = staging?.shots?.[index - 1], t = staging?.tone as { preset?: string; register?: string } | undefined;
      if (typeof shot.set === "number" && before?.set === shot.set) return null;
      if (/^(?:gentle|solemn|heroic_solemn|spooky_comic)$/.test(t?.preset ?? "") || /^(?:warm|grave|tense)$/.test(t?.register ?? "")) return transitionInto({ ...staging!, shots: staging!.shots.map((s, i) => (i === index ? { ...s, transition: "dissolve" } : s)) as Staging["shots"] }, index, fps, sceneFrames);
    }
    // the first shot has nothing before it: only an entrance (a fade or an iris in from the colour) makes sense
    if (index === 0 && (overlap || kind === "whip")) return null;
    const k = (fps || 30) / 30;
    let [out, inn] = FRAMES[kind];
    if (read?.sec !== undefined && read.sec > 0) {
      const total = read.sec * (fps || 30), share = out + inn > 0 ? out / (out + inn) : 0;
      out = total * share; inn = total - out;
    } else { out *= k; inn *= k; }
    const prev = index > 0 ? sceneFrames[index - 1] ?? 0 : 0, cur = sceneFrames[index] ?? 0;
    const outFrames = index === 0 ? 0 : Math.round(clamp(out, 0, Math.floor(prev * 0.4)));
    const inFrames = Math.round(clamp(inn, 0, Math.floor(Math.min(cur, overlap ? prev || cur : cur) * 0.4)));
    if (outFrames + inFrames < 1) return null;
    return { kind, outFrames, inFrames, overlap, color: read?.color ?? (kind === "iris" || kind === "dip" ? "#000000" : "#ffffff"), dir: read?.dir ?? 1 };
  } catch {
    return null;
  }
}
