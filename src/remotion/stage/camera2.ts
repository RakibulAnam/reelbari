import type { CamKey, Shot } from "./types";
import { noise } from "./seed";

/**
 * Camera MOVES (MASTER §6 item 10, 06 §3.1): what a camera key's `move` does while that key is live.
 *
 * A move is written as one short word on a camera key (`CamKeyV2.move`), with an optional direction, target and
 * amount:  `name[_dir][:target][@amount]`, for example "push", "pull@0.4", "pan_left", "pan:mum", "whip:dad",
 * "tilt_up", "crane_down", "orbit", "handheld@2", "crash:boy", "rack:mum", "dutch@8", "creep", "punch".
 * The move plays from its key's `t` to the next key's `t` (or the end of the shot).
 *
 * Each move is resolved into three channels, so both stages show it without knowing about moves at all:
 *  - ZOOM: a multiplier on `pl.push`, which the 2D stage (box height) and the 3D stage (camera distance) already read.
 *    push, pull, creep (the slow push on a hold), crash zoom and punch-in are real camera moves in both.
 *  - FRAMING: a `camFrom` → `cam` glide the stages already draw: a pan or whip onto a named person, a rack-focus
 *    stand-in from one person to another, orbit-lite (eye level round to the side angle), crane (low ↔ high).
 *  - POST: a 2D transform of the finished picture (offset, roll, overscan scale, blur) for what the stages have no
 *    channel for: a pan or truck with no target, tilt, the crane's rise, dutch tilt, handheld drift, the whip's
 *    blur swing and the rack's focus breath. MainVideo applies it (CamPost); `pl.camMove.post` carries the same
 *    numbers so a stage that later draws moves itself can take them over (and MainVideo then stops applying them).
 *
 * Everything is closed form (MASTER T1): the state at a frame depends only on that frame. A shot with no `move`
 * anywhere resolves to null and nothing changes: old reels play exactly as before.
 * Offsets never show an edge: the post scale grows with the offset and the roll (just enough to cover the frame).
 */

export const CAM_MOVES = ["static", "push", "pull", "creep", "punch", "crash", "pan", "truck", "tilt", "crane", "orbit", "whip", "rack", "dutch", "handheld", "shake"] as const;
export type CamMoveKind = (typeof CAM_MOVES)[number];
export const MOVE_DIRS = ["left", "right", "up", "down", "in", "out"] as const;
export type MoveDir = (typeof MOVE_DIRS)[number];
/** a move as read from its word */
export type CamMoveSpec = { kind: CamMoveKind; dir?: MoveDir; to?: string; amount?: number };

/** the names a director (or a person) may also use for the same move (06 §3.1 codes included) */
const ALIASES: Record<string, CamMoveKind> = {
  locked: "static", none: "static", still: "static",
  push_in: "push", pushin: "push", dolly_in: "push", dolly: "push", zoom_in: "push", zoom: "push",
  pull_out: "pull", pullout: "pull", dolly_out: "pull", zoom_out: "pull", zoomout: "pull", reveal: "pull",
  slow_push: "creep", slow_zoom: "creep", ken_burns: "creep", kenburns: "creep", hold: "creep", drift: "creep",
  punch_in: "punch", jump_zoom: "punch",
  crash_zoom: "crash", crashzoom: "crash", snap_zoom: "crash", snap: "crash",
  track: "truck", tracking: "truck", follow: "truck", slide: "truck",
  pedestal: "crane", ped: "crane", boom: "crane", jib: "crane",
  arc: "orbit", orbit_lite: "orbit", circle: "orbit",
  whip_pan: "whip", whipt: "whip", swish: "whip",
  rack_focus: "rack", focus: "rack", focus_pull: "rack",
  dutch_tilt: "dutch", dutch_angle: "dutch", roll: "dutch", canted: "dutch",
  hand: "handheld", handheld_shake: "handheld", shaky: "handheld", vlog: "handheld",
  impact: "shake", jolt: "shake",
};
const isMove = (s: string): s is CamMoveKind => (CAM_MOVES as readonly string[]).includes(s);
const isDir = (s: string): s is MoveDir => (MOVE_DIRS as readonly string[]).includes(s);
const kindOf = (s: string): CamMoveKind | undefined => (isMove(s) ? s : ALIASES[s]);

/** Reads a move word leniently; anything it cannot read is null (no move), never an error. */
export function parseMove(raw: unknown): CamMoveSpec | null {
  if (typeof raw !== "string") return null;
  let s = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (!s) return null;
  let amount: number | undefined;
  const at = s.indexOf("@");
  if (at >= 0) { const n = Number(s.slice(at + 1)); if (Number.isFinite(n)) amount = n; s = s.slice(0, at); }
  let to: string | undefined;
  const colon = s.indexOf(":");
  if (colon >= 0) { to = s.slice(colon + 1).replace(/^_+|_+$/g, "") || undefined; s = s.slice(0, colon); }
  s = s.replace(/^_+|_+$/g, "");
  let kind = kindOf(s), dir: MoveDir | undefined;
  if (!kind) {
    // "pan_left", "crane_up", "whip_right": the last word is a direction
    const i = s.lastIndexOf("_");
    if (i > 0 && isDir(s.slice(i + 1))) { kind = kindOf(s.slice(0, i)); dir = s.slice(i + 1) as MoveDir; }
  }
  if (!kind) return null;
  // the zoom family's own direction words: "zoom_in" is a push, "zoom_out" a pull
  if (dir === "in" && kind === "pull") kind = "push";
  if (dir === "out" && kind === "push") kind = "pull";
  return { kind, ...(dir ? { dir } : {}), ...(to ? { to } : {}), ...(amount !== undefined ? { amount } : {}) };
}

/** a 2D transform of the finished 1080×1920 picture; identity is {0, 0, 0, 1, 0} */
export type CamPost = {
  /** screen px: + moves the picture right / down */
  dx: number; dy: number;
  /** degrees, + turns the picture clockwise */
  roll: number;
  /** overscan: just enough to keep the frame covered at this offset and roll */
  scale: number;
  /** px of blur; `blurDir` "x" is a horizontal motion blur (a whip), "all" a focus blur (a rack) */
  blur: number; blurDir: "x" | "all";
};
export const POST_IDENTITY: CamPost = { dx: 0, dy: 0, roll: 0, scale: 1, blur: 0, blurDir: "all" };

/** what the live move does at this frame */
export type CamMoveNow = {
  kind: CamMoveKind; spec: CamMoveSpec;
  /** 0..1 through the move (raw, not eased) */
  p: number;
  /** a multiplier on the stage's push (1 = none) */
  zoom: number;
  /** a framing glide the stages draw as camFrom → cam (null: the key's own framing) */
  framing: { from: CamKey; to: CamKey; glide: number } | null;
  /** an impact shake for the stages' shake channel (signed, 0 = none) */
  shake: number;
  post: CamPost;
  /** where the previous key's move left the framing: the live key's arrival glides from here, not from the bare key */
  arriveFrom: CamKey | null;
};

const W = 1080, H = 1920;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
/** a camera key arrives over this many frames when it glides (play.ts uses the same 16) */
export const ARRIVE = 16;

/** how far each move goes when no amount is written, and the range an amount is held to */
const AMOUNT: Record<CamMoveKind, [def: number, lo: number, hi: number]> = {
  static: [0, 0, 0], push: [0.25, 0.02, 1], pull: [0.25, 0.02, 1], creep: [0.08, 0.01, 0.3], punch: [0.3, 0.05, 0.8], crash: [0.6, 0.1, 1.5],
  pan: [0.06, 0.01, 0.12], truck: [0.08, 0.01, 0.14], tilt: [0.05, 0.01, 0.1], crane: [0.05, 0.01, 0.1], orbit: [1, 0, 1],
  whip: [1, 0.3, 1.5], rack: [1, 0.3, 2], dutch: [4, 1, 8], handheld: [1, 0.2, 3], shake: [1, 0.2, 2],
};
const amountOf = (s: CamMoveSpec) => { const [d, lo, hi] = AMOUNT[s.kind]; return clamp(fin(s.amount, d), lo, hi); };
/** moves that change who or how the stages frame (camFrom → cam), and so wait for the key's own arrival */
const FRAMING = new Set<CamMoveKind>(["orbit", "crane"]);
const framesMove = (s: CamMoveSpec) => FRAMING.has(s.kind) || ((s.kind === "pan" || s.kind === "whip" || s.kind === "rack" || s.kind === "crash" || s.kind === "truck") && !!s.to);

/** The cover scale for a picture turned by `deg`: the turned frame still fills 1080×1920. */
export function coverFor(deg: number): number {
  const a = Math.abs(deg) * (Math.PI / 180), c = Math.cos(a), s = Math.sin(a);
  return Math.max((W * c + H * s) / W, (W * s + H * c) / H);
}

/** the frames a camera key's move plays over: from the key to the next key (or the shot's end) */
export function moveWindow(cams: readonly CamKey[], ci: number, dur: number): [number, number] {
  const f0 = clamp(fin(cams[ci]?.t, 0)) * dur;
  const next = cams[ci + 1] ? clamp(fin(cams[ci + 1].t, 1)) * dur : dur;
  return [f0, Math.max(f0 + 1, next)];
}
/** the live camera key at a shot frame: the last whose t has passed (as play.ts picks it) */
export function liveKey(cams: readonly CamKey[], frame: number, dur: number): number {
  let ci = 0;
  cams.forEach((c, i) => { if (frame >= fin(c?.t, 0) * dur) ci = i; });
  return ci;
}

/** how far through its move a key is (0..1), and the frames since it began */
function progress(spec: CamMoveSpec, key: CamKey, ci: number, f0: number, f1: number, frame: number, fps: number) {
  // framing moves start once the key's own glide has arrived, so the two never fight over camFrom
  const start = f0 + (framesMove(spec) && ci > 0 && !key.cut ? ARRIVE : 0);
  const s = fps / 30;
  const len = spec.kind === "whip" ? 9 * s : spec.kind === "crash" ? 5 * s : spec.kind === "punch" ? 1 : spec.kind === "rack" ? Math.min(f1 - start, 24 * s) : spec.kind === "dutch" ? 14 * s : spec.kind === "shake" ? 7 * s : f1 - start;
  return { p: clamp((frame - start) / Math.max(1, len)), d: frame - start, start };
}

/** The post transform of one move at progress p (d: frames since it began, at the shot's frame). */
function postOf(spec: CamMoveSpec, p: number, d: number, frame: number, f1: number, seed: number, fps: number): CamPost {
  const a = amountOf(spec);
  const out: CamPost = { ...POST_IDENTITY };
  const sideways = spec.dir === "left" ? 1 : spec.dir === "right" ? -1 : 0;
  switch (spec.kind) {
    case "pan": case "truck": {
      // with a target the stages pan for real (framing); with only a direction the picture slides
      if (spec.to) break;
      // the camera turns left, so the picture slides right; a truck travels further and steadier
      const e = spec.kind === "truck" ? p : easeInOut(p);
      out.dx = (sideways || 1) * a * W * e;
      break;
    }
    case "tilt": {
      // tilting up, the picture slides down (head-to-toe reveals tilt down: the picture slides up)
      out.dy = (spec.dir === "down" ? -1 : 1) * a * H * easeInOut(p);
      break;
    }
    case "crane": {
      // the rise (or fall) that goes with the stages' angle change
      out.dy = (spec.dir === "down" ? -1 : 1) * a * H * easeInOut(p);
      break;
    }
    case "orbit": {
      // a little parallax drift sideways as the camera comes round
      out.dx = (sideways || 1) * 0.02 * W * easeInOut(p);
      break;
    }
    case "dutch": {
      out.roll = (spec.dir === "left" ? -1 : 1) * a * easeInOut(p);
      break;
    }
    case "whip": {
      // a fast swing out and back with a horizontal smear peaking in the middle (a cut hides under it)
      const swing = Math.sin(Math.PI * p);
      out.dx = (sideways || -1) * 0.07 * W * a * swing;
      out.blur = p > 0 && p < 1 ? 34 * a * swing : 0;
      out.blurDir = "x";
      break;
    }
    case "rack": {
      // the stand-in for a focus pull: the picture softens and sharpens again as the framing changes subject
      const b = Math.sin(Math.PI * p);
      out.blur = p > 0 && p < 1 ? 5 * a * b * b : 0;
      break;
    }
    case "handheld": {
      // a hand holding the camera: slow drift, a little roll, fading in and out so it never pops
      const sec = frame / (fps || 30), env = clamp(d / 8) * clamp((f1 - frame) / 8);
      out.dx = noise(seed, "hh.x", sec * 0.9) * 9 * a * env;
      out.dy = noise(seed, "hh.y", sec * 1.1) * 7 * a * env;
      out.roll = noise(seed, "hh.r", sec * 0.7) * 0.45 * a * env;
      // the overscan follows the envelope, not the wobble, so the picture never breathes in and out
      out.scale = coverFor(0.45 * a * env) * (1 + (2 * 9 * a * env) / W);
      return out;
    }
    default: break;
  }
  out.scale = coverFor(out.roll) * (1 + 2 * Math.max(Math.abs(out.dx) / W, Math.abs(out.dy) / H));
  return out;
}

/** the zoom of one move at progress p (a multiplier on the stage's push) */
function zoomOf(spec: CamMoveSpec, p: number): number {
  const a = amountOf(spec);
  switch (spec.kind) {
    case "push": return 1 + a * easeInOut(p);
    // a pull starts tight and opens out to the key's own framing (the stages cannot frame wider than wide)
    case "pull": return 1 + a * (1 - easeInOut(p));
    case "creep": return 1 + a * p;
    case "punch": return p > 0 ? 1 + a : 1;
    case "crash": return 1 + a * easeOut(p);
    default: return 1;
  }
}

const sum = (a: CamPost, b: CamPost, k: number): CamPost => {
  const dx = a.dx + b.dx * k, dy = a.dy + b.dy * k, roll = a.roll + b.roll * k;
  return { dx, dy, roll, scale: coverFor(roll) * (1 + 2 * Math.max(Math.abs(dx) / W, Math.abs(dy) / H)), blur: Math.max(a.blur, b.blur * k), blurDir: a.blur >= b.blur * k ? a.blurDir : b.blurDir };
};

/** true when any camera key of the shot has a move word that reads */
export function shotHasMoves(shot: Shot | null | undefined): boolean {
  return Array.isArray(shot?.cam) && shot!.cam.some((k) => !!parseMove(k?.move));
}

/**
 * Where the previous key's move ended: a pan, a dutch roll or a crash zoom does not snap back when the next key
 * starts. It eases away over the next key's arrival (16 frames), and a `cut` key drops it at once.
 */
function carryOf(cams: readonly CamKey[], ci: number, frame: number, dur: number, seed: number, fps: number): { post: CamPost; zoom: number } | null {
  if (ci <= 0 || cams[ci]?.cut) return null;
  const spec = parseMove(cams[ci - 1]?.move);
  if (!spec) return null;
  const [p0, p1] = moveWindow(cams, ci - 1, dur);
  const end = progress(spec, cams[ci - 1], ci - 1, p0, p1, p1, fps);
  const k = 1 - easeInOut(clamp((frame - moveWindow(cams, ci, dur)[0]) / ARRIVE));
  if (k <= 0) return null;
  // handheld fades itself out, a whip and a rack end where they began: only lasting offsets carry
  const post = spec.kind === "handheld" || spec.kind === "whip" || spec.kind === "rack" ? POST_IDENTITY : postOf(spec, end.p, end.d, p1, p1 + 999, seed, fps);
  return { post: sum(POST_IDENTITY, post, k), zoom: 1 + (zoomOf(spec, end.p) - 1) * k };
}

/**
 * The post transform of a shot at a frame (no actors needed, so MainVideo can call it without playing the scene).
 * Null when the shot has no moves at all.
 */
export function camPostAt(shot: Shot | null | undefined, frame: number, dur: number, seed = 0, fps = 30): CamPost | null {
  try {
    if (!shotHasMoves(shot)) return null;
    const cams = shot!.cam;
    const ci = liveKey(cams, frame, dur);
    const carry = carryOf(cams, ci, frame, dur, seed, fps);
    const spec = parseMove(cams[ci]?.move);
    let post = carry?.post ?? POST_IDENTITY;
    if (spec) {
      const [f0, f1] = moveWindow(cams, ci, dur);
      const pr = progress(spec, cams[ci], ci, f0, f1, frame, fps);
      post = sum(post, postOf(spec, pr.p, pr.d, frame, f1, seed, fps), 1);
    }
    return post;
  } catch {
    return null;
  }
}

/** a CSS transform for a post state (the picture is 1080×1920, transformed about its centre) */
export function postTransform(p: CamPost | null): string | undefined {
  if (!p) return undefined;
  const parts: string[] = [];
  if (Math.abs(p.dx) > 0.01 || Math.abs(p.dy) > 0.01) parts.push(`translate(${p.dx.toFixed(2)}px, ${p.dy.toFixed(2)}px)`);
  if (Math.abs(p.roll) > 0.001) parts.push(`rotate(${p.roll.toFixed(3)}deg)`);
  if (Math.abs(p.scale - 1) > 0.0005) parts.push(`scale(${p.scale.toFixed(4)})`);
  return parts.length ? parts.join(" ") : undefined;
}

/**
 * The live move of a shot at a frame, for play.ts: its zoom, its framing glide, its shake and its post transform.
 * `cast` is who is in the picture (to check a target exists; a missing target leaves the framing alone).
 * Null when the live key has no move and nothing carries over from the key before.
 */
export function camMoveAt(cams: readonly CamKey[], ci: number, frame: number, dur: number, seed: number, fps: number, cast: readonly string[]): CamMoveNow | null {
  try {
    const key = cams[ci];
    if (!key) return null;
    const spec = parseMove(key.move);
    const carry = carryOf(cams, ci, frame, dur, seed, fps);
    // a pan onto somebody ends on them: the next key glides on from there
    let arriveFrom: CamKey | null = null;
    if (ci > 0 && !key.cut && parseMove(cams[ci - 1]?.move)) {
      const end = moveWindow(cams, ci - 1, dur)[1];
      const prev = camMoveAt(cams, ci - 1, end, dur, seed, fps, cast);
      if (prev?.framing && prev.framing.glide >= 1) arriveFrom = prev.framing.to;
    }
    if (!spec && !carry && !arriveFrom) return null;
    if (!spec) return { kind: "static", spec: { kind: "static" }, p: 1, zoom: carry?.zoom ?? 1, framing: null, shake: 0, post: carry?.post ?? POST_IDENTITY, arriveFrom };
    const [f0, f1] = moveWindow(cams, ci, dur);
    const pr = progress(spec, key, ci, f0, f1, frame, fps);
    const zoom = zoomOf(spec, pr.p) * (carry?.zoom ?? 1);
    const post = sum(carry?.post ?? POST_IDENTITY, postOf(spec, pr.p, pr.d, frame, f1, seed, fps), 1);
    // a shake move is an impact: flips sign every frame and dies away over its frames
    const shake = spec.kind === "shake" && pr.d >= 0 && pr.p < 1 ? (Math.round(pr.d) % 2 ? -1 : 1) * (1 - pr.p) * amountOf(spec) : 0;
    // the framing: onto a named person (pan, whip, rack, crash, truck), round to the side (orbit), up or down (crane)
    let framing: CamMoveNow["framing"] = null;
    const target = spec.to && cast.includes(spec.to) ? spec.to : undefined;
    const sized = (k: CamKey): CamKey => (k.size === "wide" || k.size === "two" || k.size === "insert" ? { ...k, size: "medium" } : k);
    if (target && target !== key.on && (spec.kind === "pan" || spec.kind === "truck" || spec.kind === "rack")) {
      framing = { from: key, to: { ...sized(key), on: target }, glide: spec.kind === "rack" ? easeInOut(clamp((pr.p - 0.25) / 0.5)) : easeInOut(pr.p) };
    } else if (target && spec.kind === "whip") {
      // the subject changes under the smear, at the middle of the swing
      framing = { from: key, to: { ...sized(key), on: target }, glide: pr.p >= 0.5 ? 1 : 0 };
    } else if (target && spec.kind === "crash") {
      framing = { from: key, to: { ...key, size: "close", on: target }, glide: pr.d >= 0 ? 1 : 0 };
    } else if (spec.kind === "orbit") {
      framing = { from: key, to: { ...key, angle: key.angle === "side" ? "eye" : "side" }, glide: easeInOut(pr.p) };
    } else if (spec.kind === "crane") {
      framing = { from: key, to: { ...key, angle: spec.dir === "down" ? "low" : "high" }, glide: easeInOut(pr.p) };
    }
    return { kind: spec.kind, spec, p: pr.p, zoom, framing, shake, post, arriveFrom };
  } catch {
    return null;
  }
}
