import React from "react";
import { DIM } from "./dims";
import type { Character } from "../schema";
import { readFigure, type Figure } from "../character/body";

/**
 * The actor rig of the stage engine: one jointed cartoon body that can stand, sit, lie down, walk and act.
 * A pose is a set of limb angles, so any two poses blend, and a body always keeps its proportions.
 *
 * Angles are in degrees, measured from "straight down": 0 hangs down, 90 points forward (the way the actor
 * faces), 180 points up, negative points backward. The actor is drawn facing right and mirrored for left.
 */
export type Pose = {
  /** torso tilt: 0 upright, 90 bent flat forward, -90 lying on the back */
  lean: number;
  /** head tilt added to the torso's */
  head: number;
  /** [upper arm, forearm] of the arm nearer the camera, then the far one */
  armN: [number, number];
  armF: [number, number];
  /** [thigh, shin] */
  legN: [number, number];
  legF: [number, number];
  /** how high the hip sits above the spot the actor is placed on */
  hip: number;
  /** 0..1: the near hand points with one finger (drawn big, so the gesture reads on a phone) */
  finger?: number;
};

export { DIM };
const STAND_HIP = DIM.thigh + DIM.shin + DIM.foot;

const BASE_POSES = {
  stand: { lean: 0, head: 0, armN: [6, 12], armF: [-6, 2], legN: [3, 0], legF: [-4, 0], hip: STAND_HIP },
  handsHips: { lean: -2, head: 2, armN: [-42, 46], armF: [44, -34], legN: [6, 2], legF: [-8, 0], hip: STAND_HIP },
  armsCrossed: { lean: -4, head: 4, armN: [-14, 74], armF: [34, -62], legN: [5, 2], legF: [-7, 0], hip: STAND_HIP },
  point: { lean: 4, head: 0, armN: [84, 88], armF: [-10, 0], legN: [8, 2], legF: [-8, 0], hip: STAND_HIP },
  leanIn: { lean: 14, head: -6, armN: [-38, 40], armF: [40, 20], legN: [10, 2], legF: [-10, -4], hip: STAND_HIP - 4 },
  shrug: { lean: 0, head: 6, armN: [34, 128], armF: [40, 132], legN: [3, 0], legF: [-4, 0], hip: STAND_HIP },
  facepalm: { lean: 6, head: 14, armN: [60, 168], armF: [-6, 6], legN: [3, 0], legF: [-4, 0], hip: STAND_HIP },
  startled: { lean: -8, head: -6, armN: [128, 162], armF: [140, 170], legN: [10, 0], legF: [-12, 0], hip: STAND_HIP },
  phone: { lean: 6, head: 16, armN: [30, 116], armF: [26, 108], legN: [3, 0], legF: [-4, 0], hip: STAND_HIP },
  read: { lean: 4, head: 10, armN: [34, 112], armF: [30, 106], legN: [3, 0], legF: [-4, 0], hip: STAND_HIP },
  hide: { lean: -3, head: -2, armN: [-48, -22], armF: [-30, -14], legN: [3, 0], legF: [-4, 0], hip: STAND_HIP },
  slump: { lean: 12, head: 22, armN: [6, 14], armF: [2, 10], legN: [3, 0], legF: [-4, 0], hip: STAND_HIP - 6 },
  wave: { lean: -2, head: -2, armN: [150, 196], armF: [-6, 2], legN: [3, 0], legF: [-4, 0], hip: STAND_HIP },
  think: { lean: 2, head: 8, armN: [40, 164], armF: [50, 100], legN: [3, 0], legF: [-4, 0], hip: STAND_HIP },
  cheer: { lean: -4, head: -8, armN: [158, 176], armF: [166, 186], legN: [8, 0], legF: [-10, 0], hip: STAND_HIP + 10 },
  give: { lean: 6, head: 0, armN: [62, 96], armF: [-6, 4], legN: [6, 0], legF: [-6, 0], hip: STAND_HIP },
  drink: { lean: -2, head: -10, armN: [40, 158], armF: [-6, 4], legN: [3, 0], legF: [-4, 0], hip: STAND_HIP },
  cry: { lean: 10, head: 18, armN: [56, 166], armF: [62, 170], legN: [3, 0], legF: [-4, 0], hip: STAND_HIP - 4 },
  // flat on the floor after a fall, arms flung forward
  fallen: { lean: 86, head: -24, armN: [160, 176], armF: [146, 168], legN: [-84, -88], legF: [-78, -92], hip: 30 },
  // a kick: the leg swings back while the arms go out, then right through
  kickBack: { lean: 10, head: 4, armN: [-46, -30], armF: [70, 96], legN: [-52, -96], legF: [6, 0], hip: STAND_HIP - 4 },
  kick: { lean: -16, head: -6, armN: [96, 110], armF: [-60, -36], legN: [84, 8], legF: [-10, 0], hip: STAND_HIP + 4 },
  // big, specific gestures: each one reads from across the room
  fingerUp: { lean: -4, head: -8, armN: [132, 184], armF: [-18, 40], legN: [4, 0], legF: [-6, 0], hip: STAND_HIP, finger: 1 },
  stop: { lean: -6, head: -2, armN: [96, 100], armF: [-8, 6], legN: [8, 0], legF: [-8, 0], hip: STAND_HIP },
  // holding something up high to the ceiling (a phone hunting for signal, a trophy): one arm straight up, eyes on it
  holdUp: { lean: -8, head: -26, armN: [172, 178], armF: [-30, 30], legN: [10, 0], legF: [-12, 0], hip: STAND_HIP + 4 },
  // creeping on tiptoe, mid-step: knees bent, one foot lifted, arms out for balance
  tiptoe: { lean: 10, head: -6, armN: [70, 96], armF: [-60, -20], legN: [34, -40], legF: [-10, 4], hip: STAND_HIP - 4 },
  throw: { lean: 16, head: 4, armN: [128, 70], armF: [-40, -20], legN: [22, -6], legF: [-22, 10], hip: STAND_HIP - 4 },
  swing: { lean: -12, head: -4, armN: [118, 150], armF: [108, 138], legN: [14, 0], legF: [-14, 0], hip: STAND_HIP - 2 },
  laugh: { lean: -14, head: -16, armN: [24, 104], armF: [20, 98], legN: [6, 0], legF: [-8, 0], hip: STAND_HIP },
  beg: { lean: 16, head: 10, armN: [64, 118], armF: [58, 112], legN: [10, 0], legF: [-6, 0], hip: STAND_HIP - 8 },
  clap: { lean: -2, head: -4, armN: [60, 124], armF: [56, 118], legN: [3, 0], legF: [-4, 0], hip: STAND_HIP },
  run: { lean: 14, head: -4, armN: [70, 150], armF: [-50, 40], legN: [46, -40], legF: [-34, 30], hip: STAND_HIP - 4 },
  // how a body stands in what goes on around it, while it has nothing else to do (story/stage/face.ts): in danger behind a forearm, in smoke with a hand
  // before the mouth, on its guard, small with fear, cold, in grief, out of breath
  brace: { lean: 12, head: 8, armN: [104, 152], armF: [40, 104], legN: [34, -28], legF: [14, -38], hip: STAND_HIP - 30 },
  cough: { lean: 26, head: 10, armN: [34, 146], armF: [16, 92], legN: [22, -18], legF: [4, -24], hip: STAND_HIP - 12 },
  wary: { lean: 9, head: -6, armN: [26, 86], armF: [22, 82], legN: [30, -20], legF: [2, -34], hip: STAND_HIP - 22 },
  cower: { lean: 12, head: 16, armN: [28, 146], armF: [34, 150], legN: [28, -26], legF: [16, -34], hip: STAND_HIP - 24 },
  shiver: { lean: 12, head: 14, armN: [-10, 86], armF: [32, -70], legN: [14, -12], legF: [6, -16], hip: STAND_HIP - 8 },
  mourn: { lean: 11, head: 28, armN: [8, 26], armF: [4, 22], legN: [3, 0], legF: [-4, 0], hip: STAND_HIP - 4 },
  winded: { lean: 38, head: -12, armN: [16, 2], armF: [12, -2], legN: [22, -16], legF: [2, -22], hip: STAND_HIP - 14 },
  // what one feels, while the hands are free: head on the chest and hands clasped low; breath let go, a hand on the heart; turned from a smell with a hand
  // before the nose and the other against it; a hand before a grin, the shoulders up; the chest out; both hands at the heart; fists down, neck forward; hands up before the face
  ashamed: { lean: 9, head: 34, armN: [18, 40], armF: [22, 36], legN: [2, 0], legF: [-2, 0], hip: STAND_HIP - 6 },
  relieved: { lean: -9, head: -16, armN: [34, 128], armF: [-8, 4], legN: [6, -4], legF: [-4, -4], hip: STAND_HIP - 6 },
  disgusted: { lean: -15, head: -10, armN: [50, 164], armF: [84, 96], legN: [10, 0], legF: [-14, 0], hip: STAND_HIP - 4 },
  weary: { lean: 24, head: 18, armN: [34, 26], armF: [27, 18], legN: [14, -20], legF: [-2, -20], hip: STAND_HIP - 18 },
  yawn: { lean: -13, head: -20, armN: [150, 215], armF: [172, 200], legN: [6, -4], legF: [-6, 0], hip: STAND_HIP },
  /* (both arms out to the sides) */ open: { lean: 0, head: 0, armN: [88, 92], armF: [-88, -92], legN: [12, 0], legF: [-14, 0], hip: STAND_HIP },
  glad: { lean: -5, head: -9, armN: [62, 128], armF: [54, 122], legN: [5, 0], legF: [-5, 0], hip: STAND_HIP },
  giggle: { lean: 11, head: 6, armN: [40, 112], armF: [34, 104], legN: [10, -10], legF: [-2, -12], hip: STAND_HIP - 8 },
  proudly: { lean: -9, head: -12, armN: [-44, 48], armF: [46, -36], legN: [12, 0], legF: [-14, 0], hip: STAND_HIP + 2 },
  tender: { lean: 6, head: 12, armN: [36, 126], armF: [40, 130], legN: [3, 0], legF: [-4, 0], hip: STAND_HIP },
  rage: { lean: 13, head: -10, armN: [-30, 34], armF: [30, 74], legN: [18, -4], legF: [-18, 2], hip: STAND_HIP - 10 },
  terror: { lean: -14, head: -4, armN: [52, 150], armF: [66, 138], legN: [26, -22], legF: [-6, -30], hip: STAND_HIP - 20 },
  // on a seat: the spot is the seat's top edge
  sit: { lean: 3, head: 0, armN: [14, 62], armF: [10, 58], legN: [88, 2], legF: [84, 6], hip: 20 },
  sitPhone: { lean: 10, head: 14, armN: [34, 118], armF: [30, 112], legN: [88, 2], legF: [84, 6], hip: 20 },
  sitStartled: { lean: -10, head: -8, armN: [120, 158], armF: [132, 168], legN: [80, -8], legF: [74, 4], hip: 20 },
  sitHide: { lean: -2, head: -2, armN: [-52, -24], armF: [34, 108], legN: [88, 2], legF: [84, 6], hip: 20 },
  sitRead: { lean: 6, head: 8, armN: [36, 112], armF: [32, 106], legN: [88, 2], legF: [84, 6], hip: 20 },
  sitSlump: { lean: 16, head: 22, armN: [8, 24], armF: [4, 18], legN: [88, 2], legF: [84, 6], hip: 20 },
  // on a bed, on the back: the spot is where the hip rests
  lie: { lean: -90, head: 10, armN: [-80, -86], armF: [-84, -88], legN: [90, 90], legF: [90, 90], hip: 24 },
  liePhone: { lean: -84, head: 34, armN: [176, -172], armF: [168, -178], legN: [132, 46], legF: [92, 88], hip: 24 },
} satisfies Record<string, Pose>;
export const POSES: Record<string, Pose> = { ...BASE_POSES };
export type PoseName = string;

/**
 * What an actor is doing, whatever they are doing it on: the engine picks the standing, seated or lying
 * version, so a direction can never ask for a pose the furniture cannot hold.
 */
export const ACTS = ["idle", "phone", "read", "startled", "hide", "frozen", "slump", "sleep", "handsHips", "armsCrossed", "point", "shrug", "facepalm", "leanIn", "wave", "think", "cheer", "give", "drink", "cry", "fingerUp", "stop", "throw", "swing", "laugh", "beg", "clap", "run", "holdUp", "tiptoe"] as const;
export type Act = (typeof ACTS)[number];
const SIT_OWN: Partial<Record<Act, string>> = { idle: "sit", frozen: "sit", phone: "sitPhone", startled: "sitStartled", hide: "sitHide", read: "sitRead", slump: "sitSlump", sleep: "sitSlump" };
const STAND_OWN: Partial<Record<Act, string>> = { idle: "stand", frozen: "startled", sleep: "slump" };
export function poseFor(act: Act, kind: "stand" | "sit" | "lie"): PoseName {
  if (kind === "lie") return act === "phone" || act === "read" ? "liePhone" : "lie";
  if (kind === "stand") return STAND_OWN[act] ?? act;
  if (SIT_OWN[act]) return SIT_OWN[act]!;
  // the standing upper body on seated legs
  const name = `sit:${act}`;
  if (!POSES[name]) { const up = POSES[act] ?? POSES.stand; POSES[name] = { ...up, lean: up.lean * 0.6 + 2, legN: [88, 2], legF: [84, 6], hip: 20 }; }
  return name;
}
/** the states of a body (not acts a direction asks for) */
const BODIES = ["brace", "cough", "wary", "cower", "shiver", "mourn", "winded", "ashamed", "relieved", "disgusted", "giggle", "weary", "yawn", "glad", "proudly", "tender", "rage", "terror"] as unknown as readonly Act[];
for (const a of [...ACTS, ...BODIES]) poseFor(a, "sit");
/** cross-legged on the floor, a mat or a pati: the spot is the floor under the hip */
export const GROUND_LEGS = { legN: [80, -96] as [number, number], legF: [78, -100] as [number, number], hip: 20 };
/**
 * What an actor is doing on the floor (a mat, a pati, the ground at a prayer or a picnic): the act's upper body over
 * crossed legs. Registered as `ground:<act>` so a stored staging names it like any other pose.
 */
export function groundPoseFor(act: Act): PoseName {
  if (act === "sleep") return "lie";
  const name = `ground:${act}`;
  if (!POSES[name]) { const up = POSES[poseFor(act, "sit")] ?? POSES.sit; POSES[name] = { ...up, lean: up.lean + 4, ...GROUND_LEGS }; }
  return name;
}
for (const a of [...ACTS, ...BODIES]) groundPoseFor(a);
for (const a of [...ACTS, ...BODIES]) groundPoseFor(a);

/** A step of the walk cycle (phase 0..1). */
export function walkPose(phase: number): Pose {
  const s = Math.sin(phase * Math.PI * 2), c = Math.cos(phase * Math.PI * 2);
  return {
    lean: 4, head: -2,
    armN: [-s * 26, -s * 26 + 22], armF: [s * 26, s * 26 + 22],
    legN: [s * 26, s * 26 - Math.max(0, c) * 34], legF: [-s * 26, -s * 26 - Math.max(0, -c) * 34],
    hip: STAND_HIP - 4 + Math.abs(c) * 6,
  };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function blendPose(a: Pose, b: Pose, t: number): Pose {
  const m2 = (x: [number, number], y: [number, number]): [number, number] => [mix(x[0], y[0], t), mix(x[1], y[1], t)];
  return { lean: mix(a.lean, b.lean, t), head: mix(a.head, b.head, t), armN: m2(a.armN, b.armN), armF: m2(a.armF, b.armF), legN: m2(a.legN, b.legN), legF: m2(a.legF, b.legF), hip: mix(a.hip, b.hip, t), finger: mix(a.finger ?? 0, b.finger ?? 0, t) };
}

type P = { x: number; y: number };
const rad = (d: number) => (d * Math.PI) / 180;
const dir = (a: number, l: number): P => ({ x: Math.sin(rad(a)) * l, y: Math.cos(rad(a)) * l });
const add = (a: P, b: P): P => ({ x: a.x + b.x, y: a.y + b.y });
const rot = (p: P, d: number): P => ({ x: p.x * Math.cos(rad(d)) - p.y * Math.sin(rad(d)), y: p.x * Math.sin(rad(d)) + p.y * Math.cos(rad(d)) });

export type Solved = {
  hip: P; chest: P; neck: P; head: P; headRot: number;
  shN: P; elN: P; haN: P; shF: P; elF: P; haF: P;
  hpN: P; knN: P; ftN: P; hpF: P; knF: P; ftF: P;
};
/** Joint positions of a pose, relative to the spot the actor is placed on (facing right, y down). */
export function solve(p: Pose): Solved {
  const hip: P = { x: 0, y: -p.hip };
  const up = (h: number, fwd = 0) => add(hip, rot({ x: fwd, y: -h }, p.lean));
  const chest = up(DIM.torso);
  const neck = up(DIM.torso + DIM.neck);
  const headRot = p.lean + p.head;
  const head = add(neck, rot({ x: 6, y: -DIM.headR * 0.86 }, headRot));
  const shN = up(DIM.torso - 22, -10), shF = up(DIM.torso - 22, 16);
  const elN = add(shN, dir(p.armN[0], DIM.upper)), haN = add(elN, dir(p.armN[1], DIM.fore));
  const elF = add(shF, dir(p.armF[0], DIM.upper)), haF = add(elF, dir(p.armF[1], DIM.fore));
  const hpN = up(4, -8), hpF = up(4, 10);
  const knN = add(hpN, dir(p.legN[0], DIM.thigh)), ftN = add(knN, dir(p.legN[1], DIM.shin));
  const knF = add(hpF, dir(p.legF[0], DIM.thigh)), ftF = add(knF, dir(p.legF[1], DIM.shin));
  return { hip, chest, neck, head, headRot, shN, elN, haN, shF, elF, haF, hpN, knN, ftN, hpF, knF, ftF };
}

// ───────────── drawing ─────────────
export const MOODS = ["neutral", "happy", "sleepy", "shock", "nervous", "stern", "deadpan", "sad", "angry"] as const;
export type Mood = (typeof MOODS)[number];
export const HOLDS = ["phone", "book", "bookUpside", "cup", "money", "bag"] as const;
export type Held = (typeof HOLDS)[number] | null;
export type ActorDraw = {
  char: Character;
  pose: Pose;
  mood: Mood;
  /** 0..1 mouth open while speaking */
  talk: number;
  /** -1..1 where the eyes look, along and across */
  look: [number, number];
  blink: boolean;
  held: Held;
  /** colour of the phone screen */
  screen?: string;
  frame: number;
  /** a dark scene, for art styles that draw night in their own way */
  dark?: boolean;
  /** how much the camera magnifies this body, for a style whose pen keeps its weight on the page */
  zoom?: number;
  /** the body itself, from the recipe (styles/figure.tsx); the rest of this is only a hint. Absent when somebody is drawn without a stage */
  now?: import("./styles/figure").FigNow;
  /** what of this body the picture shows, in its own px (seen through a lens only): a style may leave out what lies far outside (figure.tsx seenOnly) */
  win?: import("./styles/figure").Win;
};
const figCache = new WeakMap<object, Figure | null>();
/** the composed body somebody is planned as, if any: read leniently once per stored object, never throws */
export function figureOf(char: Character | undefined): Figure | null {
  const raw = (char as { figure?: unknown } | undefined)?.figure;
  if (!raw || typeof raw !== "object") return null;
  let f = figCache.get(raw);
  if (f === undefined) { f = readFigure(raw); figCache.set(raw, f); }
  return f;
}
const INK = "#1d1b2e";

/** the rig's own small things, as a hand holds them */
export function heldItem(at: P, held: Held, d: ActorDraw): React.ReactNode {
  if (held === "phone") return (
    <g transform={`translate(${at.x} ${at.y}) rotate(${d.pose.lean < -45 ? 78 : -14}) scale(1.3)`}>
      <rect x={-10} y={-62} width={20} height={84} rx={7} fill="#20222e" stroke={INK} strokeWidth={5} />
      <rect x={6} y={-56} width={8} height={72} rx={3} fill={d.screen ?? "#8fe3ff"} />
    </g>
  );
  if (held === "book" || held === "bookUpside") return (
    <g transform={`translate(${at.x + 10} ${at.y - 18}) rotate(${held === "bookUpside" ? 172 : -8})`}>
      <path d="M-46 -62 L46 -62 L46 62 L-46 62 Z" fill="#c8402f" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <path d="M-46 -62 L-34 -62 L-34 62 L-46 62 Z" fill="#8e2a1f" />
      <rect x={-22} y={-40} width={56} height={30} rx={4} fill="#fff4d6" stroke={INK} strokeWidth={3} />
      <path d="M-12 -30 H24 M-12 -20 H14" stroke={INK} strokeWidth={4} strokeLinecap="round" />
      <path d="M-10 26 l12 -16 l12 16 Z" fill="#fff4d6" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
    </g>
  );
  if (held === "cup") return <g transform={`translate(${at.x + 8} ${at.y - 20})`}><path d="M-18 -22 H18 L13 24 H-13 Z" fill="#fff8e0" stroke={INK} strokeWidth={5} strokeLinejoin="round" /><path d="M18 -10 q18 2 14 16 q-4 10 -18 8" fill="none" stroke={INK} strokeWidth={5} /><path d="M-14 -14 H14" stroke="#b9744a" strokeWidth={7} /></g>;
  if (held === "money") return <g transform={`translate(${at.x + 12} ${at.y - 16}) rotate(-12)`}><rect x={-34} y={-20} width={68} height={40} rx={4} fill="#8fcf8a" stroke={INK} strokeWidth={5} /><circle r={11} fill="#5fae62" stroke={INK} strokeWidth={3} /></g>;
  if (held === "bag") return <g transform={`translate(${at.x} ${at.y + 6})`}><path d="M-22 4 q22 -44 44 0" fill="none" stroke={INK} strokeWidth={6} /><path d="M-40 4 H40 L32 92 H-32 Z" fill="#e8825a" stroke={INK} strokeWidth={5} strokeLinejoin="round" /></g>;
  return null;
}

