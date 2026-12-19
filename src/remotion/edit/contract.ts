import { LINK_KINDS, LINK_VARY, STITCH_VIA, type Shot, type Staging } from "../stage/types";

/**
 * The lenient reader of the edit layer's shot fields (MASTER §1.9.1 A-1 and §1.9.2 A-2), as the edit solver needs
 * them. The stage validator (stage/contract.ts) already cleans `link`, `time` and `bridge`; this file reads the
 * cleaned shape AND the few extra words the solver understands, from wherever they can reach a stored staging:
 *
 *  - `shot.link`         { kind: "repeat" | "variant" | "branch", of: <shot id>, vary: [...] } (A-1)
 *  - `shot.time.speed`   a replay's clock (0.25 is slow motion)
 *  - `shot.replay`       optional, a stored staging's richer form: a mode word, or
 *                        { mode, speed, from, to, at, badge, marker, split }. The Director's own path drops unknown shot
 *                        fields, so the same words are also read from a camera key's `move` (which the validator keeps):
 *  - `cam[k].move`       "replay", "instant_replay", "slowmo@0.25", "rewind@3", "freeze", "split_screen", "no_marker"
 *                        (none of these is a camera move word, so camera2.ts ignores them)
 *  - `shot.bridge`       { kind: "stitch", via?, run } (A-2): a hidden cut inside one continuous take
 *
 * Nothing here throws: an unknown word is ignored, a number is clamped, a link to a shot that is not there is no link.
 */

export const REPLAY_MODES = ["plain", "replay", "instant", "slowmo", "rewind", "freeze"] as const;
/** how a repeat is shown: plain (a recap or loop, no overlay), a replay, an instant replay, slow motion, a rewind, a freeze-frame */
export type ReplayMode = (typeof REPLAY_MODES)[number];
export const BRANCH_MARKERS = ["rewind", "split", "none"] as const;
/** how a variant or branch is announced: the last shot rewinds first, a split screen against the original, or nothing */
export type BranchMarker = (typeof BRANCH_MARKERS)[number];
export type LinkKind = (typeof LINK_KINDS)[number];
export type VaryGroup = (typeof LINK_VARY)[number];
export type StitchVia = (typeof STITCH_VIA)[number];

/** what one linked shot asks of the edit solver, read and repaired */
export type EditRead = {
  kind: LinkKind;
  /** the shot index of `link.of` */
  src: number;
  vary: VaryGroup[];
  mode: ReplayMode;
  /** the source clock: < 1 slow, > 1 fast; undefined fits the window into the shot */
  speed?: number;
  /** the part of the source shot that is replayed, as shares 0..1 */
  window: [number, number];
  /** a freeze-frame's moment, a share of the source */
  at: number;
  /** the corner badge: false, true (the mode's own word) or a written word */
  badge: boolean | string;
  marker: BranchMarker;
  /** the split screen's focus: the height (0 top .. 1 bottom) each half is centred on */
  splitFocus: number;
};

type O = Record<string, unknown>;
const obj = (v: unknown): O | undefined => (v && typeof v === "object" && !Array.isArray(v) ? (v as O) : undefined);
const num = (v: unknown): number | undefined => { const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : undefined; };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const word = (v: unknown): string => (typeof v === "string" ? v.trim().toLowerCase().replace(/[\s-]+/g, "_") : "");

/** the edit words a camera key's move (or `replay.mode`) may carry, and what each means */
const MODE_WORDS: Record<string, ReplayMode> = {
  plain: "plain", recap: "plain", previously: "plain", loop: "plain",
  replay: "replay", action_replay: "replay", re_play: "replay",
  instant: "instant", instant_replay: "instant", quick_replay: "instant",
  slowmo: "slowmo", slow_mo: "slowmo", slomo: "slowmo", slow_motion: "slowmo", slow: "slowmo",
  rewind: "rewind", reverse: "rewind", rewind_replay: "rewind", backwards: "rewind",
  freeze: "freeze", freeze_frame: "freeze", freezeframe: "freeze", pause: "freeze",
};
const MARKER_WORDS: Record<string, BranchMarker> = {
  split: "split", split_screen: "split", splitscreen: "split", side_by_side: "split",
  rewind_marker: "rewind", branch_rewind: "rewind", rewind: "rewind",
  no_marker: "none", none: "none", cut: "none",
};

/** one edit word with an optional "@number" ("slowmo@0.25", "rewind@3") */
export function readEditWord(raw: unknown): { mode?: ReplayMode; marker?: BranchMarker; amount?: number } | null {
  if (typeof raw !== "string") return null;
  // the amount is split off first, so a written minus ("rewind@-3") survives the word's clean-up
  const at = raw.indexOf("@");
  let amount: number | undefined;
  if (at >= 0) { const n = Number(raw.slice(at + 1).trim()); if (Number.isFinite(n)) amount = n; }
  const s = word(at >= 0 ? raw.slice(0, at) : raw);
  if (!s) return null;
  const mode = MODE_WORDS[s], marker = MARKER_WORDS[s];
  if (!mode && !marker) return null;
  return { ...(mode ? { mode } : {}), ...(marker ? { marker } : {}), ...(amount !== undefined ? { amount } : {}) };
}

/** The index of the shot a link points at (by id), or -1. A link to itself or to nothing is no link. */
export function linkSource(staging: Pick<Staging, "shots"> | null | undefined, index: number): number {
  const shots: Shot[] = Array.isArray(staging?.shots) ? staging!.shots : [];
  const sh = shots[index];
  const of = sh && typeof sh === "object" && sh.link && typeof sh.link === "object" && typeof sh.link.of === "string" ? sh.link.of : "";
  if (!of) return -1;
  const j = shots.findIndex((s) => !!s && typeof s === "object" && s.id === of);
  return j === index ? -1 : j;
}

/**
 * Reads what a linked shot asks for. Null when the shot has no usable link (every older shot): the solver then
 * leaves it exactly as it was.
 */
export function readEdit(staging: Pick<Staging, "shots"> | null | undefined, index: number): EditRead | null {
  try {
    const shots: Shot[] = Array.isArray(staging?.shots) ? staging!.shots : [];
    const sh = shots[index];
    if (!sh || typeof sh !== "object") return null;
    const src = linkSource(staging, index);
    if (src < 0) return null;
    const link = sh.link as unknown as O;
    const kind: LinkKind = (LINK_KINDS as readonly string[]).includes(String(link.kind)) ? (link.kind as LinkKind) : "repeat";
    const vary = (Array.isArray(link.vary) ? link.vary : []).filter((v): v is VaryGroup => (LINK_VARY as readonly string[]).includes(String(v)));
    // the richer stored form, a bare mode word, or the words on the camera keys
    const r = obj((sh as O).replay) ?? (typeof (sh as O).replay === "string" ? { mode: (sh as O).replay } : {});
    const fromWord = readEditWord(r.mode);
    let camWord: ReturnType<typeof readEditWord> = null;
    for (const k of Array.isArray(sh.cam) ? sh.cam : []) { camWord = readEditWord(k?.move); if (camWord) break; }
    const markerWord = readEditWord(r.marker) ?? (typeof r.split === "boolean" && r.split ? { marker: "split" as const } : null);
    const timeSpeed = num(obj(sh.time)?.speed);
    const rawSpeed = num(r.speed) ?? fromWord?.amount ?? camWord?.amount ?? timeSpeed;
    // a rewind may be written with a negative speed; the size is what counts
    const speed = rawSpeed === undefined || rawSpeed === 0 ? undefined : clamp(Math.abs(rawSpeed), 0.05, 8);
    let mode: ReplayMode = fromWord?.mode ?? camWord?.mode ?? (rawSpeed !== undefined && rawSpeed < 0 ? "rewind" : speed !== undefined && speed < 1 ? "slowmo" : "plain");
    if (kind !== "repeat") mode = "plain";
    const from = clamp(num(r.from) ?? 0, 0, 1), to = clamp(num(r.to) ?? 1, 0, 1);
    const window: [number, number] = to - from >= 0.05 ? [from, to] : [0, 1];
    const at = clamp(num(r.at) ?? (mode === "freeze" ? 0.6 : 1), 0, 1);
    const b = r.badge;
    const badge: boolean | string = typeof b === "string" && b.trim() ? b.trim().slice(0, 18) : typeof b === "boolean" ? b : mode !== "plain";
    // a variant or branch says how it is announced; a repeat never shows a marker
    const marker: BranchMarker = kind === "repeat" ? "none" : markerWord?.marker ?? (camWord?.marker && !camWord.mode ? camWord.marker : undefined) ?? "rewind";
    const splitFocus = clamp(num(r.focus) ?? num(obj(r.split)?.focus) ?? 0.6, 0.25, 0.75);
    return { kind, src, vary, mode, ...(speed !== undefined ? { speed } : {}), window, at, badge, marker, splitFocus };
  } catch {
    return null;
  }
}

/** a stitched seam into shot `index` (A-2): its wipe (null: a plain cut inside one set) and the take it belongs to */
export type StitchRead = { via: StitchVia | null; run: string };

/** Reads a stitch bridge leniently; null for any other bridge or none (the first shot has no seam). */
export function readStitch(staging: Pick<Staging, "shots"> | null | undefined, index: number): StitchRead | null {
  try {
    if (index <= 0) return null;
    const sh = Array.isArray(staging?.shots) ? staging!.shots[index] : undefined;
    const b = sh && typeof sh === "object" ? (sh.bridge as unknown) : undefined;
    const o = typeof b === "string" ? { kind: b } : obj(b);
    if (!o || word(o.kind) !== "stitch") return null;
    const v = word(o.via);
    const via = (STITCH_VIA as readonly string[]).includes(v) ? (v as StitchVia) : null;
    const run = typeof o.run === "string" && o.run.trim() ? o.run.trim().toLowerCase().slice(0, 24) : "oner";
    return { via, run };
  } catch {
    return null;
  }
}
