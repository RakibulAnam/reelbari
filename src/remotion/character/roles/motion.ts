import type { Pose } from "../../stage/rig";
import { readHandKind, type HandKind } from "../hands/shapes";
import type { Socket } from "../hands/grips";

/**
 * Role motions: the idle loops and signature actions of roles and professions, as key poses on the rig's joints.
 *
 * A motion is a short list of keys (t 0..1 across one cycle of `sec` seconds). Each key sets only the joints it
 * cares about, in absolute rig angles (0 down, 90 forward, 180 up); joints no key sets stay as the stance has them.
 * An `additive` motion adds its numbers to the stance instead (a sway, a breath), so it can ride on any pose.
 * Keys also switch hand shapes (stepwise), drive a prop's own parameters (a kettle's tilt, a net's open) and fire
 * events at a moment of the cycle: a sound from the sound kit, a contact for the contact bus, a vfx, a voice cue.
 *
 * `motionAt` is a pure function of time, so a frame renders the same whenever it is rendered.
 */
type Pair = [number, number];
export type MotionKey = {
  t: number;
  lean?: number; head?: number; hip?: number;
  armN?: Pair; armF?: Pair; legN?: Pair; legF?: Pair;
  /** [near, far] hand shapes from this key on (null: the hand is free; absent: unchanged) */
  hands?: [HandKind | null, HandKind | null];
  /** the held props' own parameters (tilt 0..1, pour 0..1, open 0..1, swing -1..1, lift 0..1) */
  prop?: Record<string, number>;
  /** 0..1 mouth open (calling, singing) */
  talk?: number;
};
export const MOTION_EVENT_KINDS = ["sound", "contact", "vfx", "cue"] as const;
/**
 * sound: an id of the sound kit (lib/sound SFX); contact: a typed event for the contact bus; vfx: an effect at a
 * socket; cue: a named moment the voice or sound systems may give a sound to later (an ektara pluck, a whistle).
 */
export type MotionEvent = { t: number; kind: (typeof MOTION_EVENT_KINDS)[number]; id: string; at?: Socket | "mouth" | "feet" | "prop" };
export type Motion = {
  id: string;
  says: string;
  /** one cycle, seconds */
  sec: number;
  loop: boolean;
  additive?: boolean;
  /** the motion sits on a seat (pedalling) or walks (the caller moves the actor; the legs here only step) */
  base?: "stand" | "sit" | "walk";
  keys: MotionKey[];
  events?: MotionEvent[];
  /** props the motion moves to another socket while it plays (the net leaves the shoulder for both hands) */
  holds?: { prop: string; socket: Socket }[];
  /** framing rule for the shot validator: shown wide only (rituals, MASTER rule 2 and 5) */
  wide?: boolean;
};

const POSE_NUMS = ["lean", "head", "hip"] as const;
const POSE_PAIRS = ["armN", "armF", "legN", "legF"] as const;
const smooth = (x: number) => x * x * (3 - 2 * x);
const fin = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/** the keys around phase p that set `get`, and how far between them p is (wrapping when the motion loops) */
function around<T>(keys: MotionKey[], p: number, loop: boolean, get: (k: MotionKey) => T | undefined): { a: T; b: T; k: number } | null {
  const ks = keys.filter((k) => get(k) !== undefined);
  if (!ks.length) return null;
  let i = -1;
  for (let j = 0; j < ks.length; j++) if (ks[j].t <= p) i = j;
  if (i < 0) {
    if (!loop) return { a: get(ks[0])!, b: get(ks[0])!, k: 0 };
    const last = ks[ks.length - 1], first = ks[0];
    const span = 1 - last.t + first.t;
    return { a: get(last)!, b: get(first)!, k: span > 0 ? smooth((p + 1 - last.t) / span) : 0 };
  }
  const a = ks[i], b = ks[i + 1] ?? (loop ? { ...ks[0], t: ks[0].t + 1 } : a);
  const span = b.t - a.t;
  return { a: get(a)!, b: get(b)!, k: span > 0 ? smooth(Math.max(0, Math.min(1, (p - a.t) / span))) : 0 };
}

export type MotionFrame = {
  /** 0..1 through the cycle */
  phase: number;
  /** the joints the motion sets at this moment (absolute, or deltas when `additive`) */
  pose: Partial<Pose>;
  additive: boolean;
  hands: [HandKind | null, HandKind | null] | null;
  prop: Record<string, number>;
  talk: number | null;
};

/** The motion at `sec` seconds after it started (lenient: a bad time is 0, a motion without keys sets nothing). */
export function motionAt(m: Motion | null | undefined, sec: number): MotionFrame {
  const empty: MotionFrame = { phase: 0, pose: {}, additive: !!m?.additive, hands: null, prop: {}, talk: null };
  if (!m || !Array.isArray(m.keys) || !m.keys.length) return empty;
  const cyc = fin(m.sec) && m.sec > 0.05 ? m.sec : 1;
  const s = fin(sec) ? Math.max(0, sec) : 0;
  const phase = m.loop ? (s / cyc) % 1 : Math.min(1, s / cyc);
  const keys = [...m.keys].filter((k) => fin(k.t)).sort((a, b) => a.t - b.t);
  const pose: Partial<Pose> = {};
  for (const f of POSE_NUMS) { const r = around(keys, phase, m.loop, (k) => (fin(k[f]) ? k[f] : undefined)); if (r) pose[f] = r.a + (r.b - r.a) * r.k; }
  for (const f of POSE_PAIRS) {
    const r = around(keys, phase, m.loop, (k) => k[f]);
    if (r) pose[f] = [r.a[0] + (r.b[0] - r.a[0]) * r.k, r.a[1] + (r.b[1] - r.a[1]) * r.k];
  }
  const props: Record<string, number> = {};
  const names = new Set(keys.flatMap((k) => Object.keys(k.prop ?? {})));
  for (const n of names) { const r = around(keys, phase, m.loop, (k) => (fin(k.prop?.[n]) ? k.prop![n] : undefined)); if (r) props[n] = r.a + (r.b - r.a) * r.k; }
  const tk = around(keys, phase, m.loop, (k) => (fin(k.talk) ? k.talk : undefined));
  // hand shapes switch, they do not blend: the last key at or before now that sets them (looping: the cycle's last)
  let hands: MotionFrame["hands"] = null;
  for (const k of keys) if (k.hands && k.t <= phase) hands = k.hands;
  if (!hands && m.loop) for (const k of keys) if (k.hands) hands = k.hands;
  if (!hands) hands = keys.find((k) => k.hands)?.hands ?? null;
  if (hands) hands = [hands[0] ? readHandKind(hands[0]) : null, hands[1] ? readHandKind(hands[1]) : null];
  return { phase, pose, additive: !!m.additive, hands, prop: props, talk: tk ? tk.a + (tk.b - tk.a) * tk.k : null };
}

/** The events a motion fires in the time window [from, to) seconds after it started (loops fire every cycle). */
export function motionEvents(m: Motion | null | undefined, from: number, to: number): (MotionEvent & { sec: number })[] {
  if (!m?.events?.length || !fin(from) || !fin(to) || to <= from) return [];
  const cyc = fin(m.sec) && m.sec > 0.05 ? m.sec : 1;
  const out: (MotionEvent & { sec: number })[] = [];
  const first = m.loop ? Math.floor(Math.max(0, from) / cyc) : 0, last = m.loop ? Math.floor(to / cyc) : 0;
  for (let c = first; c <= Math.min(last, first + 50); c++) for (const e of m.events) {
    const at = (c + Math.max(0, Math.min(1, e.t))) * cyc;
    if (at >= from && at < to) out.push({ ...e, sec: at });
  }
  return out;
}

/** A motion frame laid over a stance pose. */
export function applyMotion(base: Pose, mf: MotionFrame, weight = 1): Pose {
  const w = fin(weight) ? Math.max(0, Math.min(1, weight)) : 1;
  const out: Pose = { ...base, armN: [...base.armN], armF: [...base.armF], legN: [...base.legN], legF: [...base.legF] };
  for (const f of POSE_NUMS) { const v = mf.pose[f]; if (fin(v)) out[f] = mf.additive ? base[f] + v * w : base[f] + (v - base[f]) * w; }
  for (const f of POSE_PAIRS) {
    const v = mf.pose[f];
    if (v) out[f] = mf.additive ? [base[f][0] + v[0] * w, base[f][1] + v[1] * w] : [base[f][0] + (v[0] - base[f][0]) * w, base[f][1] + (v[1] - base[f][1]) * w];
  }
  return out;
}

// ───────────── the motion library ─────────────
const STAND_HIP = 224;
/** the rig's walk cycle (rig.tsx walkPose) as four keys, scaled by `amp`, merged into a motion's keys */
function walk(keys: MotionKey[], amp = 1): MotionKey[] {
  const at = (t: number): Partial<MotionKey> => {
    const s = Math.sin(t * Math.PI * 2), c = Math.cos(t * Math.PI * 2), a = 26 * amp;
    return { legN: [s * a, s * a - Math.max(0, c) * 34 * amp], legF: [-s * a, -s * a - Math.max(0, -c) * 34 * amp] };
  };
  const ts = [0, 0.25, 0.5, 0.75];
  const out = keys.map((k) => ({ ...k }));
  for (const t of ts) { const k = out.find((x) => Math.abs(x.t - t) < 1e-6); if (k) Object.assign(k, at(t)); else out.push({ t, ...at(t) }); }
  return out.sort((a, b) => a.t - b.t);
}
const M = (id: string, says: string, sec: number, loop: boolean, keys: MotionKey[], more: Partial<Motion> = {}): Motion => ({ id, says, sec, loop, keys, ...more });

export const MOTIONS: Record<string, Motion> = Object.fromEntries([
  // ── idles (loops) ──
  M("breathe", "a slow breath", 3.2, true, [{ t: 0, lean: 0, head: 0, hip: 0 }, { t: 0.5, lean: 1, head: -1.5, hip: 1.5 }], { additive: true }),
  M("sway", "swaying gently to a tune", 2, true, [{ t: 0, lean: -4, head: -5 }, { t: 0.5, lean: 4, head: 5 }], { additive: true }),
  M("shift_weight", "weight from foot to foot", 4, true, [{ t: 0, lean: 0, legN: [0, 0], legF: [0, 0] }, { t: 0.5, lean: 2, legN: [5, 0], legF: [-4, 0] }], { additive: true }),
  M("rock_heels", "rocking heel to toe, on duty", 2.4, true, [{ t: 0, hip: 0, lean: 0 }, { t: 0.5, hip: 5, lean: -2 }], { additive: true }),
  M("look_around", "glancing left and right", 3, true, [{ t: 0, head: 0 }, { t: 0.3, head: -9 }, { t: 0.7, head: 9 }], { additive: true }),
  M("wipe_brow", "wipes the brow with the gamchha", 4, true, [
    { t: 0, armN: [6, 12], hands: ["relaxed", null] }, { t: 0.3, armN: [100, 219], head: 6, hands: ["grip_flat", null] },
    { t: 0.45, armN: [82, 206] }, { t: 0.6, armN: [100, 219] }, { t: 0.8, armN: [6, 12], head: 0, hands: ["relaxed", null] },
  ], { holds: [{ prop: "gamchha", socket: "hand.r" }] }),
  M("wipe_glass", "rubs a tea glass clean", 1.6, true, [
    { t: 0, armN: [30, 96], armF: [40, 104], hands: ["holding_cup", "grip_flat"] }, { t: 0.5, armN: [30, 96], armF: [30, 114] },
  ]),
  M("tap_cane", "taps the cane in the palm", 1.2, true, [
    { t: 0, armN: [30, 72], armF: [22, 84], hands: ["grip_cylinder", "grip_flat"] }, { t: 0.5, armN: [30, 98], armF: [22, 84] },
  ], { events: [{ t: 0.5, kind: "cue", id: "cane_tap", at: "hand.l" }] }),
  M("mend_net", "mends the net, fingers busy", 1.4, true, [
    { t: 0, armN: [30, 92], armF: [26, 88], head: 14, hands: ["pinch", "pinch"] }, { t: 0.5, armN: [34, 100], armF: [24, 84], head: 14 },
  ], { holds: [{ prop: "net", socket: "both" }] }),
  M("steady_load", "a hand up steadying the load on the head", 3, true, [{ t: 0, armF: [170, 180], head: 0, hands: [null, "grip_flat"] }, { t: 0.5, armF: [168, 178], head: -4 }]),
  M("hands_behind", "hands clasped behind the back", 3, true, [{ t: 0, armN: [-30, -8], armF: [-24, -10], hip: STAND_HIP, hands: ["fist", "fist"] }, { t: 0.5, armN: [-30, -8], armF: [-24, -10], hip: STAND_HIP + 4 }]),
  M("touch_stethoscope", "touches the stethoscope at the chest", 3, true, [{ t: 0, armN: [6, 12], hands: ["relaxed", null] }, { t: 0.4, armN: [-12, 140], hands: ["pinch", null] }, { t: 0.7, armN: [-12, 140] }, { t: 0.9, armN: [6, 12] }]),
  M("count_beads", "counts the tasbih, bead by bead", 0.9, true, [{ t: 0, armF: [20, 98], armN: [10, 6], hands: ["grip_cylinder", "pinch"] }, { t: 0.5, armF: [20, 104] }]),
  M("read_chart", "reads the chart, nodding", 3, true, [{ t: 0, armN: [30, 112], head: 12, hands: ["grip_flat", null] }, { t: 0.5, armN: [30, 110], head: 16 }]),
  M("fan_self", "fans the face in the heat", 0.7, true, [{ t: 0, armN: [40, 160], hands: ["grip_flat", null] }, { t: 0.5, armN: [46, 150] }]),
  M("stroke_moustache", "strokes the moustache, scheming", 1.8, true, [{ t: 0, armN: [70, 196], head: -4, hands: ["pinch", null] }, { t: 0.5, armN: [74, 190], head: -6 }]),

  // ── signature actions ──
  M("pour_high", "pours tea from height, kettle high, glass low", 2.4, false, [
    { t: 0, armN: [40, 110], armF: [30, 88], head: 0, hands: ["grip_cylinder", "holding_cup"], prop: { tilt: 0, pour: 0 } },
    { t: 0.25, armN: [108, 118], armF: [30, 80], head: 10, prop: { tilt: 0.2, pour: 0 } },
    { t: 0.35, prop: { tilt: 0.55, pour: 1 } }, { t: 0.75, armN: [112, 122], prop: { tilt: 0.55, pour: 1 } },
    { t: 0.85, prop: { tilt: 0.1, pour: 0 } }, { t: 1, armN: [40, 110], armF: [30, 88], head: 0, prop: { tilt: 0, pour: 0 } },
  ], { holds: [{ prop: "kettle", socket: "hand.r" }, { prop: "tea_glass", socket: "hand.l" }], events: [{ t: 0.35, kind: "sound", id: "tea_pour", at: "prop" }, { t: 0.92, kind: "sound", id: "cup_clink", at: "hand.l" }, { t: 0.4, kind: "vfx", id: "steam", at: "hand.l" }] }),
  M("pedal", "pedals the rickshaw, standing into the stroke", 0.8, true, [
    { t: 0, lean: 16, head: -6, hip: 200, armN: [72, 82], armF: [66, 76], legN: [85, 30], legF: [35, 25], hands: ["grip_cylinder", "grip_cylinder"] },
    { t: 0.25, legN: [60, -5], legF: [60, 60] }, { t: 0.5, legN: [35, 25], legF: [85, 30] }, { t: 0.75, legN: [60, 60], legF: [60, -5] },
  ], { base: "sit" }),
  M("write_board", "writes on the blackboard, chalk squeaking", 1.6, true, [
    { t: 0, lean: -2, head: -12, armN: [128, 118], hands: ["writing", null] }, { t: 0.25, armN: [122, 126] }, { t: 0.5, armN: [132, 114] }, { t: 0.75, armN: [124, 124] },
  ], { holds: [{ prop: "chalk", socket: "hand.r" }], events: [{ t: 0.1, kind: "contact", id: "write_stroke", at: "hand.r" }, { t: 0.6, kind: "contact", id: "write_stroke", at: "hand.r" }, { t: 0.3, kind: "vfx", id: "chalk_dust", at: "hand.r" }] }),
  M("cast_net", "winds back and throws the net wide over the water", 2.6, false, [
    { t: 0, lean: 0, armN: [60, 92], armF: [50, 80], hands: ["grip_cylinder", "grip_cylinder"], prop: { open: 0 } },
    { t: 0.35, lean: -10, head: -4, armN: [-40, 10], armF: [-30, 20], prop: { open: 0.1 } },
    { t: 0.55, lean: 16, head: 0, armN: [140, 150], armF: [130, 140], prop: { open: 0.6 }, hands: ["open", "open"] },
    { t: 0.75, lean: 12, armN: [110, 115], armF: [100, 110], prop: { open: 1 } }, { t: 1, lean: 4, armN: [60, 80], armF: [40, 70], prop: { open: 1 } },
  ], { holds: [{ prop: "net", socket: "both" }], events: [{ t: 0.55, kind: "sound", id: "whoosh" }, { t: 0.9, kind: "contact", id: "splash", at: "prop" }, { t: 0.9, kind: "vfx", id: "ripple", at: "prop" }] }),
  M("plough", "walks behind the plough, leaning into the handle", 1.4, true, walk([{ t: 0, lean: 20, head: -6, armN: [40, 62], armF: [32, 52], hands: ["grip_cylinder", "grip_cylinder"] }], 0.8), { base: "walk", holds: [{ prop: "plough", socket: "both" }] }),
  M("carry_head_walk", "walks with a load on the head, one hand steadying it", 1.2, true, walk([{ t: 0, lean: -2, armF: [170, 180], armN: [-14, 4], hands: [null, "grip_flat"] }, { t: 0.5, armN: [14, 26] }], 0.8), { base: "walk" }),
  M("call_out", "calls out the wares, hand at the mouth", 2.2, false, [
    { t: 0, head: 0, talk: 0 }, { t: 0.18, armF: [40, 178], head: -14, talk: 1, hands: [null, "open"] }, { t: 0.5, talk: 0.6 }, { t: 0.7, talk: 1 },
    { t: 0.9, armF: [-6, 2], head: 0, talk: 0 },
  ], { events: [{ t: 0.18, kind: "cue", id: "hawker_call", at: "mouth" }] }),
  M("whistle_blow", "blows the whistle, palm out: stop!", 1.6, false, [
    { t: 0, armN: [6, 12], armF: [-6, 2] }, { t: 0.2, armN: [40, 170], armF: [96, 100], hands: ["pinch", "open"], lean: -4 },
    { t: 0.8, armN: [40, 170], armF: [96, 100] }, { t: 1, armN: [6, 12], armF: [-6, 2], lean: 0 },
  ], { holds: [{ prop: "whistle", socket: "hand.r" }], events: [{ t: 0.22, kind: "cue", id: "whistle", at: "mouth" }] }),
  M("stethoscope_listen", "listens with the stethoscope, head tilted", 2.4, false, [
    { t: 0, armN: [6, 12], lean: 0, head: 0 }, { t: 0.3, armN: [68, 96], lean: 10, head: 14, hands: ["pinch", null] }, { t: 0.8, armN: [68, 96], lean: 10, head: 16 },
    { t: 1, armN: [6, 12], lean: 0, head: 0 },
  ], { holds: [{ prop: "chest_piece", socket: "hand.r" }] }),
  M("ektara_sing", "plucks the ektara and sings, swaying", 1, true, [
    { t: 0, lean: -5, head: -10, armF: [30, 122], armN: [40, 112], legN: [8, 0], talk: 0.8, hands: ["point", "grip_cylinder"] },
    { t: 0.25, armN: [40, 100] }, { t: 0.5, lean: 5, head: -6, armN: [40, 112], legN: [18, -12], talk: 0.3 }, { t: 0.75, armN: [40, 100] },
  ], { holds: [{ prop: "ektara", socket: "hand.l" }], events: [{ t: 0.25, kind: "cue", id: "ektara_pluck", at: "hand.l" }, { t: 0.75, kind: "cue", id: "ektara_pluck", at: "hand.l" }] }),
  M("staff_walk", "walks slowly with the staff, unhurried", 1.6, true, walk([{ t: 0, lean: 4, head: 2, armN: [16, 72], hands: ["grip_cylinder", "pinch"] }, { t: 0.5, armN: [30, 86] }], 0.6), { base: "walk", holds: [{ prop: "staff", socket: "hand.r" }, { prop: "tasbih", socket: "hand.l" }] }),
  M("gavel_bang", "raises the gavel and brings it down: order!", 1.2, false, [
    { t: 0, armN: [40, 100], hands: ["grip_cylinder", null] }, { t: 0.4, armN: [130, 175] }, { t: 0.55, armN: [70, 60] }, { t: 1, armN: [60, 70] },
  ], { holds: [{ prop: "gavel", socket: "hand.r" }], events: [{ t: 0.55, kind: "contact", id: "bang", at: "hand.r" }, { t: 0.55, kind: "sound", id: "thud" }] }),
  M("row", "rows the boat, oar dipping", 1.8, true, [
    { t: 0, lean: 18, armN: [100, 112], armF: [90, 100], hands: ["grip_cylinder", "grip_cylinder"] }, { t: 0.5, lean: -6, armN: [30, 60], armF: [20, 50] },
  ], { holds: [{ prop: "oar", socket: "both" }], events: [{ t: 0.05, kind: "vfx", id: "ripple", at: "prop" }] }),
  M("sweep", "sweeps with short strokes", 1, true, [{ t: 0, lean: 18, armN: [34, 44], hands: ["grip_cylinder", null] }, { t: 0.5, lean: 16, armN: [-10, 0] }], { holds: [{ prop: "broom", socket: "hand.r" }], events: [{ t: 0.5, kind: "sound", id: "swish" }, { t: 0.5, kind: "vfx", id: "dust_front", at: "feet" }] }),
  M("drum_dance", "beats the dhak and dances with it", 0.8, true, [
    { t: 0, hip: STAND_HIP, armN: [70, 130], lean: -4, hands: ["grip_cylinder", null] }, { t: 0.3, armN: [56, 64], hip: STAND_HIP - 8 }, { t: 0.6, armN: [70, 130], hip: STAND_HIP + 2 },
  ], { holds: [{ prop: "dhak", socket: "shoulder" }, { prop: "drum_stick", socket: "hand.r" }], events: [{ t: 0.3, kind: "cue", id: "dhak_beat", at: "prop" }] }),
  M("salute", "a crisp salute", 1.4, false, [{ t: 0, armN: [6, 12] }, { t: 0.25, armN: [95, 215], hands: ["salute", null], head: -2 }, { t: 0.8, armN: [95, 215] }, { t: 1, armN: [6, 12], head: 0 }]),
  M("march", "marches in step, arms swinging", 1, true, walk([{ t: 0, lean: -2, armN: [40, 50], armF: [-30, -20], hands: ["fist", "fist"] }, { t: 0.5, armN: [-30, -20], armF: [40, 50] }], 1.1), { base: "walk", events: [{ t: 0, kind: "contact", id: "step", at: "feet" }, { t: 0.5, kind: "contact", id: "step", at: "feet" }] }),
  M("chest_out_walk", "walks chest out, waving to everyone", 1.4, true, walk([{ t: 0, lean: -7, head: -6, armN: [110, 150], hands: ["wave", null] }, { t: 0.5, armN: [112, 156] }], 0.7), { base: "walk" }),
  M("stern_walk", "paces slowly between the rows, hands behind", 1.8, true, walk([{ t: 0, lean: 2, head: 6, armN: [-30, -8], armF: [-24, -10], hands: ["fist", "fist"] }], 0.6), { base: "walk" }),
  M("whisper", "leans in and whispers behind a hand", 2, false, [{ t: 0, lean: 0 }, { t: 0.25, lean: 14, head: -4, armN: [40, 176], hands: ["open", null], talk: 0.3 }, { t: 0.85, lean: 14, talk: 0.3 }, { t: 1, lean: 0, armN: [6, 12], talk: 0 }], { events: [{ t: 0.3, kind: "cue", id: "whisper", at: "mouth" }] }),
  M("write_recite", "writes in the register while reciting", 2, true, [{ t: 0, lean: 8, head: 14, armN: [40, 70], armF: [30, 96], hands: ["writing", "grip_flat"], talk: 0.4 }, { t: 0.5, armN: [44, 76], talk: 0.2 }], { holds: [{ prop: "pen", socket: "hand.r" }, { prop: "register", socket: "hand.l" }] }),
  M("hang_shout", "hangs off the bus door, shouting the route", 1.6, true, [{ t: 0, lean: -16, head: -6, armF: [170, 178], armN: [70, 100], talk: 1, hands: ["grip_flat", "grip_cylinder"] }, { t: 0.5, lean: -20, armN: [80, 110], talk: 0.4 }], { events: [{ t: 0, kind: "cue", id: "route_call", at: "mouth" }] }),
  M("aarti", "circles the lamp slowly (shown wide)", 2.4, true, [{ t: 0, armN: [40, 100], hands: ["grip_cylinder", null] }, { t: 0.25, armN: [60, 120] }, { t: 0.5, armN: [40, 140] }, { t: 0.75, armN: [20, 120] }], { wide: true, holds: [{ prop: "lamp", socket: "hand.r" }] }),
  M("hand_to_ear", "a hand raised by the ear (the call, shown wide and far)", 3, false, [{ t: 0, armN: [6, 12] }, { t: 0.2, armN: [150, 234], hands: ["open", null], head: -6 }, { t: 0.9, armN: [150, 234] }, { t: 1, armN: [6, 12], head: 0 }], { wide: true }),
  M("yawn", "a huge yawn on duty", 2, false, [{ t: 0, head: 0, talk: 0 }, { t: 0.3, head: -16, lean: -6, armN: [150, 186], armF: [140, 176], talk: 1, hands: ["fist", "fist"] }, { t: 0.7, talk: 1 }, { t: 1, head: 0, lean: 0, armN: [6, 12], armF: [-6, 2], talk: 0 }]),
  M("clipboard_shout", "points at the clipboard and barks orders", 1.6, false, [{ t: 0, armF: [30, 110], hands: ["point", "grip_flat"] }, { t: 0.3, armN: [84, 88], talk: 1, lean: 6 }, { t: 0.8, talk: 0.6 }, { t: 1, armN: [6, 12], talk: 0, lean: 0 }], { holds: [{ prop: "clipboard", socket: "hand.l" }] }),
  M("band_play", "marches and blows the trumpet", 1, true, walk([{ t: 0, armN: [70, 150], armF: [60, 140], head: -6, hands: ["grip_cylinder", "grip_cylinder"] }], 0.6), { base: "walk", holds: [{ prop: "trumpet", socket: "hand.r" }], events: [{ t: 0, kind: "cue", id: "brass", at: "prop" }] }),
  M("measure", "stretches the tape along an arm", 1.8, false, [{ t: 0, armN: [40, 90], armF: [40, 90], hands: ["pinch", "pinch"] }, { t: 0.5, armN: [80, 90], armF: [10, 60] }, { t: 1, armN: [40, 90], armF: [40, 90] }], { holds: [{ prop: "tape", socket: "both" }] }),
  M("snip", "snips the scissors in the air, snip-snip", 0.6, true, [{ t: 0, armN: [80, 130], hands: ["pinch", null], prop: { open: 1 } }, { t: 0.5, prop: { open: 0 } }], { holds: [{ prop: "scissors", socket: "hand.r" }], events: [{ t: 0.5, kind: "cue", id: "snip", at: "hand.r" }] }),
  M("thrust_mic", "thrusts the mic forward for an answer", 1.2, false, [{ t: 0, armN: [30, 90], hands: ["grip_cylinder", null] }, { t: 0.3, armN: [88, 92], lean: 10 }, { t: 1, armN: [88, 92], lean: 8 }], { holds: [{ prop: "mic", socket: "hand.r" }] }),
  M("shoot_photo", "crouches and takes the photo: flash", 1.4, false, [{ t: 0, armN: [40, 150], armF: [30, 140], hip: STAND_HIP }, { t: 0.4, hip: STAND_HIP - 30, lean: 10, legN: [60, -30], legF: [-10, -50] }, { t: 1, hip: STAND_HIP - 30 }], { holds: [{ prop: "camera", socket: "both" }], events: [{ t: 0.55, kind: "sound", id: "camera_shutter" }, { t: 0.55, kind: "vfx", id: "flash", at: "prop" }] }),
  M("check_pulse", "holds a wrist and checks the watch", 2.4, false, [{ t: 0, armN: [6, 12] }, { t: 0.25, armN: [60, 90], armF: [50, 140], head: 12, hands: ["pinch", "relaxed"] }, { t: 0.9, armN: [60, 90] }, { t: 1, armN: [6, 12], armF: [-6, 2], head: 0 }]),
  M("stir_deg", "stirs the big pot with a long paddle", 1.4, true, [{ t: 0, lean: 10, armN: [60, 40], armF: [50, 50], hands: ["grip_cylinder", "grip_cylinder"] }, { t: 0.5, lean: 4, armN: [30, 20], armF: [20, 30] }], { holds: [{ prop: "pole", socket: "both" }] }),
  M("card_raise", "raises a card high", 1.2, false, [{ t: 0, armN: [6, 12] }, { t: 0.3, armN: [168, 178], hands: ["lateral", null], head: -4 }, { t: 1, armN: [168, 178] }], { holds: [{ prop: "card", socket: "hand.r" }] }),
  M("signal_out", "finger raised high: out!", 1.2, false, [{ t: 0, armN: [6, 12] }, { t: 0.25, armN: [168, 180], hands: ["point", null] }, { t: 1, armN: [168, 180] }]),
  M("eureka", "holds the flask up: eureka!", 1.4, false, [{ t: 0, armN: [30, 100], hands: ["spherical", null] }, { t: 0.3, armN: [110, 140], head: -20, lean: -6 }, { t: 1, armN: [110, 140] }], { holds: [{ prop: "flask", socket: "hand.r" }], events: [{ t: 0.3, kind: "sound", id: "ding" }] }),
  M("ring_deliver", "rings the bell and holds out the letter", 1.8, false, [{ t: 0, armN: [6, 12] }, { t: 0.2, armF: [60, 160], hands: ["lateral", "grip_cylinder"] }, { t: 0.5, armN: [62, 96], armF: [-6, 2] }, { t: 1, armN: [62, 96] }], { holds: [{ prop: "letters", socket: "hand.r" }], events: [{ t: 0.25, kind: "sound", id: "bell" }] }),
  M("knock_give", "knocks, then hands over the parcel", 2, false, [{ t: 0, armN: [80, 150], hands: ["fist", null] }, { t: 0.15, armN: [86, 110] }, { t: 0.25, armN: [80, 150] }, { t: 0.35, armN: [86, 110] }, { t: 0.6, armN: [62, 96], hands: ["grip_flat", null] }, { t: 1, armN: [62, 96] }], { events: [{ t: 0.15, kind: "sound", id: "door_knock" }, { t: 0.35, kind: "contact", id: "knock", at: "hand.r" }] }),
  M("selfie_point", "selfie arm out, the other points: subscribe!", 1.6, false, [{ t: 0, armF: [120, 150], hands: ["point", "grip_cylinder"] }, { t: 0.3, armN: [84, 88], talk: 1 }, { t: 1, armN: [84, 88], talk: 0.4 }], { holds: [{ prop: "phone", socket: "hand.l" }] }),
  M("hammer", "hammers in steady strokes", 0.7, true, [{ t: 0, lean: 14, armN: [120, 160], hands: ["grip_cylinder", null] }, { t: 0.4, armN: [60, 40] }], { holds: [{ prop: "wrench", socket: "hand.r" }], events: [{ t: 0.4, kind: "contact", id: "bang", at: "hand.r" }] }),
  M("spray_hose", "braces and sprays the hose", 1.2, true, [{ t: 0, lean: 12, armN: [80, 90], armF: [70, 84], legN: [24, 0], legF: [-24, 0], hands: ["grip_cylinder", "grip_cylinder"] }, { t: 0.5, armN: [86, 96], armF: [76, 88] }], { holds: [{ prop: "pole", socket: "both" }], events: [{ t: 0, kind: "vfx", id: "spray", at: "prop" }] }),
  M("cap_throw", "throws the cap up in joy", 1.4, false, [{ t: 0, armN: [30, 100], hands: ["lateral", null] }, { t: 0.3, armN: [168, 178], hands: ["open", null], head: -16 }, { t: 1, armN: [160, 178], head: -12 }], { events: [{ t: 0.3, kind: "cue", id: "cheer" }] }),
  M("reveal", "a flourish of the hand: ta-da!", 1.2, false, [{ t: 0, armN: [40, 150], hands: ["fist", null] }, { t: 0.4, armN: [110, 120], hands: ["open", null], lean: -4 }, { t: 1, armN: [110, 120] }], { events: [{ t: 0.4, kind: "sound", id: "shimmer" }] }),
  M("declaim", "arms wide, declaiming to the crowd", 2, false, [{ t: 0, armN: [6, 12], armF: [-6, 2] }, { t: 0.3, armN: [120, 140], armF: [110, 130], head: -10, lean: -6, talk: 1, hands: ["open", "open"] }, { t: 0.8, talk: 0.7 }, { t: 1, talk: 0 }]),
  M("heart_sing", "hand on the heart, singing the conscience's song", 2, true, [{ t: 0, armN: [-20, 123], head: -6, talk: 0.8, hands: ["salam", null] }, { t: 0.5, head: 4, talk: 0.3 }]),
  M("megaphone_call", "calls through the megaphone: take shelter", 2, false, [{ t: 0, armN: [6, 12] }, { t: 0.2, armN: [70, 150], armF: [96, 100], talk: 1, hands: ["grip_cylinder", "open"] }, { t: 0.9, talk: 0.8 }, { t: 1, talk: 0 }], { holds: [{ prop: "mic", socket: "hand.r" }], events: [{ t: 0.2, kind: "cue", id: "megaphone", at: "mouth" }] }),
  M("point_direct", "points the way, arm straight", 1.4, false, [{ t: 0, armN: [6, 12] }, { t: 0.25, armN: [84, 88], hands: ["point", null], talk: 0.8 }, { t: 1, armN: [84, 88], talk: 0 }]),
  M("carry_trunk", "walks under a trunk on the head, both hands up", 1.3, true, walk([{ t: 0, lean: 4, armF: [170, 180], armN: [-14, 4], hands: [null, "grip_flat"] }, { t: 0.5, armN: [14, 26] }], 0.7), { base: "walk" }),
  M("umbrella_walk", "strolls under the umbrella, inspecting", 1.6, true, walk([{ t: 0, lean: -3, head: 4, armN: [60, 100], hands: ["grip_cylinder", null] }], 0.6), { base: "walk", holds: [{ prop: "umbrella", socket: "hand.r" }] }),
  M("raise_hand", "raises a hand to answer: I know!", 1.4, false, [{ t: 0, armN: [6, 12] }, { t: 0.25, armN: [166, 180], hands: ["open", null], lean: -3 }, { t: 1, armN: [166, 180] }]),
  M("salam_greet", "lays a hand on the heart with a small bow: salam", 2, false, [{ t: 0, armN: [6, 12], lean: 0, head: 0 }, { t: 0.3, armN: [-20, 123], lean: 6, head: 10, hands: ["salam", null] }, { t: 0.8, armN: [-20, 123], lean: 6, head: 10 }, { t: 1, armN: [6, 12], lean: 0, head: 0 }]),
  M("namaste_greet", "joins the palms at the chest: namaste", 2, false, [{ t: 0, armN: [6, 12], armF: [-6, 2], head: 0 }, { t: 0.3, armN: [22, 150], armF: [30, 148], head: 8, hands: ["namaste", "namaste"] }, { t: 0.8, armN: [22, 150], armF: [30, 148], head: 8 }, { t: 1, armN: [6, 12], armF: [-6, 2], head: 0 }]),
  M("harvest", "bends and cuts with the sickle", 1.2, true, [{ t: 0, lean: 50, hip: STAND_HIP - 30, legN: [40, -20], legF: [-10, -30], armN: [60, 30], armF: [70, 60], hands: ["grip_cylinder", "fist"] }, { t: 0.5, armN: [20, -10] }], { holds: [{ prop: "sickle", socket: "hand.r" }], events: [{ t: 0.5, kind: "sound", id: "swish" }] }),
].map((m) => [m.id, m]));

/** Any word to a motion of the library, or null. */
export function readMotion(raw: unknown): Motion | null {
  if (typeof raw !== "string") return null;
  return MOTIONS[raw.trim().toLowerCase().replace(/[\s-]+/g, "_")] ?? null;
}
