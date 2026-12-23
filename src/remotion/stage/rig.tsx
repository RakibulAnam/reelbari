import React from "react";
import { DIM } from "./dims";
import type { Character } from "../schema";
import { bodyOf, lookOf, wear, type Cloth, type Garment } from "./look";
import { ClothArt, bodyArt, headArt, uidOf, withHeadExtras, type MarkPen } from "./lookdraw";
import { AgeMarks } from "./styles/common";
import { cleanLook } from "./lookclean";
import { FigureBody, readFigure, type BodyHand, type BodyMotion, type Figure, type HeadLayers } from "../character/body";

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
  // on a seat: the spot is the seat's top edge
  sit: { lean: 3, head: 0, armN: [14, 62], armF: [10, 58], legN: [88, 2], legF: [84, 6], hip: 20 },
  sitPhone: { lean: 10, head: 14, armN: [34, 118], armF: [30, 112], legN: [88, 2], legF: [84, 6], hip: 20 },
  sitStartled: { lean: -10, head: -8, armN: [120, 158], armF: [132, 168], legN: [80, -8], legF: [74, 4], hip: 20 },
  sitHide: { lean: -2, head: -2, armN: [-52, -24], armF: [34, 108], legN: [88, 2], legF: [84, 6], hip: 20 },
  sitRead: { lean: 6, head: 8, armN: [36, 112], armF: [32, 106], legN: [88, 2], legF: [84, 6], hip: 20 },
  sitFrozen: { lean: -4, head: -4, armN: [20, 70], armF: [18, 64], legN: [86, 0], legF: [82, 8], hip: 20 },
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
const SIT_OWN: Partial<Record<Act, string>> = { idle: "sit", phone: "sitPhone", startled: "sitStartled", hide: "sitHide", read: "sitRead", frozen: "sitFrozen", slump: "sitSlump", sleep: "sitSlump" };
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
for (const a of ACTS) poseFor(a, "sit");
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
for (const a of ACTS) groundPoseFor(a);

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
  /** how this art style draws a body */
  body?: BodyLook;
  /** contract v2 `age`: 0..1 how grey the hair has gone (alive.ts ageLook); absent or 0 draws as before */
  grey?: number;
  /**
   * The composed body (character/body): slots, proportions, skirt legs, swinging hair and cloth. Given here or
   * carried on the character as `figure`; absent, the actor is drawn exactly as before.
   */
  figure?: Figure | Record<string, unknown>;
  /** how the body is moving, for what swings (hair, orna, anchal); absent, it stands and only the air moves */
  motion?: BodyMotion;
  /** astride a saddle or at a vehicle's wheel (ride.ts): a lungi is hitched up to the knee, a long skirt gathered */
  riding?: boolean;
  /** the body itself, for a style that draws everybody from their recipe (styles/figure.tsx); the rest of this is then only a hint */
  now?: import("./styles/figure").FigNow;
};
const figCache = new WeakMap<object, Figure | null>();
/** the figure an actor is drawn as, if any: read leniently once per stored object, never throws */
export function figureOf(d: Pick<ActorDraw, "figure" | "char">): Figure | null {
  const raw = d.figure ?? (d.char as { figure?: unknown } | undefined)?.figure;
  if (!raw || typeof raw !== "object") return null;
  let f = figCache.get(raw);
  if (f === undefined) { f = readFigure(raw); figCache.set(raw, f); }
  return f;
}
const markCache = new WeakMap<object, Character["look2"] | null>();
/**
 * The character a style's own face is drawn from under a composed figure: no hair, beard or marks of its own (the
 * figure brings them). A figure composed from the look kit carries its face-kit marks (a tip, kajal, a mole, a nose,
 * age lines, a crown the figure's head slots cannot draw): they come back as a face-only design, so the style's own
 * Face draws them in its own hand, exactly where the kit placed them.
 */
export const bareFace = (c: Character): Character => {
  const f = (c as { figure?: { marks?: unknown; skin?: unknown } }).figure;
  let look2: Character["look2"] | undefined;
  if (f && typeof f === "object" && Array.isArray(f.marks) && f.marks.length) {
    let l = markCache.get(f);
    if (l === undefined) { l = cleanLook({ says: "", skin: typeof f.skin === "string" ? f.skin : c.skin, hair: [], face: f.marks, top: { color: "#808080", length: "hip" } }) ?? null; markCache.set(f, l); }
    look2 = l ?? undefined;
  }
  return { ...c, gender: "male", hair: "bald" as Character["hair"], age: "adult", extras: [], look2 } as Character;
};
/** stick: line limbs and a white head; head: head size; line: outline weight */
export type BodyLook = { stick?: boolean; head?: number; line?: number };

const INK = "#1d1b2e";
const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
/** a hair colour gone `k` (0..1) of the way to silver; a colour it cannot read is treated as black */
const greyHair = (hex: string, k: number) => {
  const n = /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : 0x1f1612;
  const f = (v: number) => Math.round(v + (214 - v) * Math.max(0, Math.min(1, k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
const pts = (...p: P[]) => p.map((q, i) => `${i ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(" ");

/** A two-bone limb: ink underneath, the bare skin, then the sleeve or trouser leg as far as it reaches. */
const Limb: React.FC<{ a: P; b: P; c: P; w: number; skin: string; cloth: string; reach: number }> = ({ a, b, c, w, skin, cloth, reach }) => {
  const mid = reach <= 1 ? { x: a.x + (b.x - a.x) * reach, y: a.y + (b.y - a.y) * reach } : { x: b.x + (c.x - b.x) * (reach - 1), y: b.y + (c.y - b.y) * (reach - 1) };
  const clothPath = reach <= 1 ? pts(a, mid) : pts(a, b, mid);
  const common = { fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <g>
      <path d={pts(a, b, c)} stroke={INK} strokeWidth={w + 9} {...common} />
      <path d={pts(a, b, c)} stroke={skin} strokeWidth={w} {...common} />
      {reach > 0 ? <path d={clothPath} stroke={cloth} strokeWidth={w + 3} {...common} strokeLinecap={reach >= 2 ? "round" : "butt"} /> : null}
      {reach > 0 ? <path d={pts(a, a)} stroke={cloth} strokeWidth={w + 3} {...common} /> : null}
    </g>
  );
};

const Shoe: React.FC<{ at: P; ang: number; color: string }> = ({ at, ang, color }) => (
  <g transform={`translate(${at.x} ${at.y}) rotate(${-ang})`}>
    <path d="M-20 -6 Q-22 14 -4 15 L34 15 Q44 14 40 4 Q30 -8 8 -9 Z" fill={color} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
  </g>
);

const Hand: React.FC<{ at: P; skin: string }> = ({ at, skin }) => <circle cx={at.x} cy={at.y} r={19} fill={skin} stroke={INK} strokeWidth={5} />;

const Face: React.FC<{ d: ActorDraw; layers?: HeadLayers }> = ({ d, layers }) => {
  const { char, mood, talk, blink } = d;
  const R = DIM.headR;
  // a designed character: the engine keeps the head and its expressions, the design brings everything on it
  const lk = lookOf(char);
  const art = lk ? headArt(withHeadExtras(lk), { o: { x: 4, y: 0 }, rot: 0, u: R }, FLAT_PEN, lk.skin) : null;
  const skin = lk?.skin ?? char.skin ?? "#d9a77e";
  const grey = d.grey ?? 0;
  // greying hair blends the character's own hair colour towards silver
  const hair = grey > 0 ? greyHair(char.hairColor ?? "#1f1612", grey) : char.hairColor ?? "#1f1612";
  const female = !lk && char.gender === "female";
  const old = !lk && char.age === "old";
  const lx = d.look[0] * 6, ly = d.look[1] * 5;
  const wide = mood === "shock" ? 1.28 : mood === "nervous" ? 1.1 : 1;
  const lid = blink ? 1 : mood === "sleepy" ? 0.55 : mood === "deadpan" ? 0.45 : mood === "stern" || mood === "angry" ? 0.22 : 0;
  const eye = (cx: number, k: number) => {
    const rx = 15 * wide, ry = 19 * wide;
    return (
      <g key={k}>
        <ellipse cx={cx} cy={-6} rx={rx} ry={ry} fill="#fff" stroke={INK} strokeWidth={4} />
        <circle cx={cx + 3 + lx} cy={-4 + ly} r={mood === "shock" ? 5 : 8} fill={INK} />
        <circle cx={cx + 5 + lx} cy={-7 + ly} r={2.4} fill="#fff" />
        {lid > 0 ? <path d={`M${cx - rx - 2} ${-6 - ry - 2} H${cx + rx + 2} V${-6 - ry + ry * 2 * lid} Q${cx} ${-6 - ry + ry * 2 * lid + (blink ? 0 : 5)} ${cx - rx - 2} ${-6 - ry + ry * 2 * lid} Z`} fill={skin} /> : null}
        {lid > 0 ? <path d={`M${cx - rx} ${-6 - ry + ry * 2 * lid} Q${cx} ${-6 - ry + ry * 2 * lid + (blink ? 0 : 5)} ${cx + rx} ${-6 - ry + ry * 2 * lid}`} fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" /> : null}
      </g>
    );
  };
  // brows: [inner lift, outer lift] of each
  // how far each brow is raised at its [inner, outer] end
  const brow = { neutral: [0, 0], happy: [3, 2], sleepy: [-4, -2], shock: [16, 12], nervous: [14, 2], stern: [-9, 3], deadpan: [-3, -3], sad: [10, -4], angry: [-13, 5] }[mood];
  const by = -36 * (wide > 1.2 ? 1.18 : 1);
  const open = talk * 16;
  const mouth = (() => {
    const mx = 30, my = 36;
    if (talk > 0.08) return <path d={`M${mx - 16} ${my} Q${mx} ${my - 5} ${mx + 16} ${my} Q${mx} ${my + open * 1.9 + 6} ${mx - 16} ${my} Z`} fill="#5b1f2a" stroke={INK} strokeWidth={4} strokeLinejoin="round" />;
    switch (mood) {
      case "happy": return <path d={`M${mx - 20} ${my - 4} Q${mx} ${my + 20} ${mx + 20} ${my - 6} Q${mx} ${my + 2} ${mx - 20} ${my - 4} Z`} fill="#5b1f2a" stroke={INK} strokeWidth={4} strokeLinejoin="round" />;
      case "shock": return <ellipse cx={mx} cy={my + 6} rx={11} ry={16} fill="#5b1f2a" stroke={INK} strokeWidth={4} />;
      case "nervous": return <path d={`M${mx - 22} ${my + 2} Q${mx - 11} ${my - 8} ${mx} ${my + 2} Q${mx + 11} ${my + 12} ${mx + 22} ${my}`} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />;
      case "stern": case "angry": return <path d={`M${mx - 16} ${my + 6} Q${mx} ${my - 4} ${mx + 16} ${my + 6}`} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />;
      case "sad": return <path d={`M${mx - 14} ${my + 8} Q${mx} ${my - 2} ${mx + 14} ${my + 8}`} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />;
      case "deadpan": return <path d={`M${mx - 15} ${my + 2} H${mx + 15}`} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />;
      case "sleepy": return <ellipse cx={mx} cy={my + 2} rx={6} ry={5} fill="#5b1f2a" stroke={INK} strokeWidth={4} />;
      default: return <path d={`M${mx - 15} ${my} Q${mx} ${my + 9} ${mx + 15} ${my}`} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />;
    }
  })();
  const hairStyle = lk ? "bald" : String(char.hair ?? "short");
  const glasses = !lk && (char.extras ?? []).includes("glasses" as never);
  return (
    <g>
      {art?.behind}
      {layers?.behind}
      {/* hair behind the head */}
      {hairStyle === "bun" ? <circle cx={-46} cy={-58} r={30} fill={hair} stroke={INK} strokeWidth={5} /> : null}
      {hairStyle === "long" || hairStyle === "ponytail" || hairStyle === "braid" ? <path d={`M-58 -30 Q-96 40 -66 ${R + 44} Q-40 ${R + 20} -30 30 Z`} fill={hair} stroke={INK} strokeWidth={5} strokeLinejoin="round" /> : null}
      {/* ear, head */}
      <ellipse cx={-36} cy={8} rx={13} ry={17} fill={skin} stroke={INK} strokeWidth={5} />
      <ellipse cx={4} cy={0} rx={R - 3} ry={R} fill={skin} stroke={INK} strokeWidth={5} />
      {/* hair on the head */}
      {hairStyle === "bald" ? null : female ? (
        <path d={`M${-R + 3} 6 Q${-R - 6} -78 6 -${R + 6} Q76 -${R + 2} 76 -22 Q40 -52 4 -50 Q-30 -48 -40 -8 Q-52 -6 -56 22 Z`} fill={hair} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      ) : (
        <path d={`M${-R + 4} 2 Q${-R - 4} -76 4 -${R + 8} Q60 -${R + 10} 78 -30 Q60 -46 30 -42 L20 -56 L4 -40 L-8 -54 L-20 -36 Q-44 -30 -46 -4 Q-56 -4 -60 14 Z`} fill={hair} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      )}
      {art?.over}
      {layers?.over}
      {old ? <path d="M-10 -52 Q20 -62 54 -46" fill="none" stroke="#e8e6e0" strokeWidth={5} strokeLinecap="round" /> : null}
      {eye(10, 0)}
      {eye(48, 1)}
      <path d={`M${-8} ${by - brow[1]} L${24} ${by - brow[0]}`} stroke={INK} strokeWidth={7} strokeLinecap="round" />
      <path d={`M${36} ${by - brow[0]} L${66} ${by - brow[1]}`} stroke={INK} strokeWidth={7} strokeLinecap="round" />
      {glasses ? (
        <g fill="rgba(255,255,255,.14)" stroke={INK} strokeWidth={5}>
          <circle cx={10} cy={-6} r={24} />
          <circle cx={50} cy={-6} r={22} />
          <path d="M-14 -8 L-38 -4" fill="none" />
        </g>
      ) : null}
      <path d="M68 10 Q76 18 66 22" fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />
      {mouth}
      {grey > 0 ? <AgeMarks grey={grey} ink={INK} hair="#e4e2dc" ex={70} ey={-8} fx0={-6} fx1={62} fy={-50} top={-R + 6} /> : null}
      {art?.top}
      {layers?.top}
      {female ? <circle cx={30} cy={-44} r={5} fill="#b3122f" /> : null}
      {mood === "nervous" || mood === "happy" ? <ellipse cx={-6} cy={26} rx={13} ry={8} fill="#f08a7a" opacity={0.45} /> : null}
      {mood === "nervous" ? <path d={`M-30 ${-58 + ((d.frame * 1.6) % 34)} q-9 14 0 20 q9 -6 0 -20 Z`} fill="#8fd3ff" stroke={INK} strokeWidth={3} /> : null}
    </g>
  );
};

/** The actor, drawn facing right around the spot it stands, sits or lies on. */
export const Actor: React.FC<{ d: ActorDraw }> = ({ d }) => {
  if (d.body?.stick) return <StickActor d={d} />;
  const fig = figureOf(d);
  if (fig) return <FigureBody d={d} fig={fig} hand={FLAT_HAND} id={uidOf(d.char.id)} />;
  if (lookOf(d.char)) return <LookActor d={d} />;
  const s = solve(d.pose);
  const c = d.char;
  const hs = d.body?.head ?? 1, lw = d.body?.line ?? 5;
  const skin = c.skin ?? "#d9a77e";
  const top = c.topColor ?? "#3f6fb5";
  const bottom = c.bottomColor ?? "#3b3f52";
  const topKind = String(c.top ?? "shirt");
  const bottomKind = String(c.bottom ?? "pants");
  const saree = topKind === "saree" || topKind === "sari";
  const dress = saree || bottomKind === "skirt" || topKind === "kameez" || topKind === "burqa";
  const sleeve = saree ? 0.75 : topKind === "tshirt" || topKind === "vest" ? 0.7 : topKind === "panjabi" || topKind === "shirt" || topKind === "kameez" || topKind === "hoodie" ? 1.9 : 1.9;
  const legReach = bottomKind === "shorts" ? 0.8 : bottomKind === "lungi" ? 1.7 : 1.92;
  const blouse = saree ? shade(top, -0.35) : top;
  const shoe = c.gender === "female" ? "#7a4a2a" : "#2b2d3a";
  const footAng = (shin: number) => shin;
  // torso outline in its own tilted frame
  const stout = c.build === "stout" ? 10 : c.build === "slim" ? -6 : 0;
  const tw = 50 + stout;
  const torso = `M${-tw + 6} 8 Q${-tw - 4} ${-DIM.torso * 0.5} ${-tw + 12} ${-DIM.torso + 14} Q${-tw + 20} ${-DIM.torso - 6} 0 ${-DIM.torso - 8} Q${tw - 12} ${-DIM.torso - 6} ${tw - 2} ${-DIM.torso + 16} Q${tw + 8} ${-DIM.torso * 0.5} ${tw} 8 Q0 22 ${-tw + 6} 8 Z`;
  // a sari or kameez falls from the hips to the feet and hides the legs
  const hem = { x: (s.ftN.x + s.ftF.x) / 2, y: Math.max(s.ftN.y, s.ftF.y) - 6 };
  const skirt = `M${s.hip.x - tw} ${s.hip.y - 14} L${Math.min(s.ftN.x, s.ftF.x) - 46} ${hem.y} Q${hem.x} ${hem.y + 16} ${Math.max(s.ftN.x, s.ftF.x) + 46} ${hem.y} L${s.hip.x + tw} ${s.hip.y - 14} Z`;
  const item = (at: P, held: Held) => heldItem(at, held, d);
  return (
    <g>
      {/* far arm, far leg */}
      <Limb a={s.shF} b={s.elF} c={s.haF} w={DIM.arm} skin={shade(skin, -0.12)} cloth={shade(blouse, -0.14)} reach={sleeve} />
      <Hand at={s.haF} skin={shade(skin, -0.12)} />
      {!dress ? <Limb a={s.hpF} b={s.knF} c={s.ftF} w={DIM.leg} skin={shade(skin, -0.12)} cloth={shade(bottom, -0.14)} reach={legReach} /> : null}
      <Shoe at={{ x: s.ftF.x, y: s.ftF.y }} ang={footAng(d.pose.legF[1])} color={shade(shoe, -0.1)} />
      {/* near leg */}
      {!dress ? <Limb a={s.hpN} b={s.knN} c={s.ftN} w={DIM.leg} skin={skin} cloth={bottom} reach={legReach} /> : null}
      <Shoe at={{ x: s.ftN.x, y: s.ftN.y }} ang={footAng(d.pose.legN[1])} color={shoe} />
      {dress ? <path d={skirt} fill={saree ? top : bottom} stroke={INK} strokeWidth={lw} strokeLinejoin="round" /> : null}
      {saree ? <path d={`M${Math.min(s.ftN.x, s.ftF.x) - 40} ${hem.y - 22} Q${hem.x} ${hem.y - 6} ${Math.max(s.ftN.x, s.ftF.x) + 40} ${hem.y - 22}`} fill="none" stroke="#f2c94c" strokeWidth={8} /> : null}
      {/* torso */}
      <g transform={`translate(${s.hip.x} ${s.hip.y}) rotate(${d.pose.lean})`}>
        <path d={torso} fill={saree ? blouse : top} stroke={INK} strokeWidth={lw} strokeLinejoin="round" />
        {saree ? <path d={`M${-tw + 4} 6 Q${-tw - 2} ${-DIM.torso * 0.45} ${-tw + 10} ${-DIM.torso * 0.62} L${tw - 6} ${-DIM.torso + 12} Q${tw + 6} ${-DIM.torso * 0.5} ${tw} 8 Q0 20 ${-tw + 4} 6 Z`} fill={top} stroke={INK} strokeWidth={4} strokeLinejoin="round" /> : null}
        {saree ? <path d={`M${-tw + 12} ${-DIM.torso * 0.6} L${tw - 6} ${-DIM.torso + 14}`} stroke="#f2c94c" strokeWidth={7} /> : null}
        {!saree && topKind !== "tshirt" ? <path d={`M8 ${-DIM.torso - 4} L4 -10`} stroke={shade(top, -0.25)} strokeWidth={4} /> : null}
        {c.outer ? <path d={`M${-tw + 6} 8 Q${-tw - 4} ${-DIM.torso * 0.5} ${-tw + 12} ${-DIM.torso + 14} L-8 ${-DIM.torso + 6} L-14 10 Z`} fill={c.outer} stroke={INK} strokeWidth={4} strokeLinejoin="round" /> : null}
        {/* neck */}
        <path d={`M2 ${-DIM.torso - 2} L4 ${-DIM.torso - DIM.neck - 10}`} stroke={INK} strokeWidth={36} strokeLinecap="round" />
        <path d={`M2 ${-DIM.torso - 2} L4 ${-DIM.torso - DIM.neck - 10}`} stroke={skin} strokeWidth={27} strokeLinecap="round" />
      </g>
      {/* head */}
      <g transform={`translate(${s.head.x} ${s.head.y}) rotate(${s.headRot}) translate(0 ${-(hs - 1) * 58}) scale(${hs})`}>
        <Face d={d} />
      </g>
      {/* near arm and what it holds */}
      {item(s.haN, d.held)}
      <Limb a={s.shN} b={s.elN} c={s.haN} w={DIM.arm} skin={skin} cloth={blouse} reach={sleeve} />
      <Hand at={s.haN} skin={skin} />
    </g>
  );
};
/** The flat cartoon's hand: clean filled shapes with an even dark outline. */
const FLAT_PEN: MarkPen = {
  paint: (d, color, key) => <path key={key} d={d} fill={color} />,
  edge: (d, key, size) => <path key={key} d={d} fill="none" stroke={INK} strokeWidth={Math.max(2.5, Math.min(5, size * 0.3))} strokeLinejoin="round" />,
  line: (d, color, w, key) => <g key={key} fill="none" strokeLinecap="round" strokeLinejoin="round">{w > 9 ? <path d={d} stroke={INK} strokeWidth={w + 8} /> : null}<path d={d} stroke={color} strokeWidth={w} /></g>,
  tint: (c) => c,
};

/** A foot as the flat cartoon draws it: a shoe or boot in its colour, a sandal under a bare foot, or a bare foot. */
const FlatFoot: React.FC<{ at: P; ang: number; kind: string; color: string; skin: string; k: number }> = ({ at, ang, kind, color, skin, k }) => {
  const bare = "M-16 -4 Q-18 12 -2 12 L30 12 Q38 10 34 2 Q26 -6 6 -6 Z";
  return (
    <g transform={`translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${-ang}) scale(${k.toFixed(3)})`}>
      {kind === "boots" ? <path d="M-18 -30 L14 -30 L12 -6 Q30 -8 40 4 Q44 14 34 15 L-4 15 Q-22 14 -20 -6 Z" fill={color} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        : kind === "shoes" ? <path d="M-20 -6 Q-22 14 -4 15 L34 15 Q44 14 40 4 Q30 -8 8 -9 Z" fill={color} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        : <g>
            {kind === "sandal" ? <path d="M-18 10 L36 10 Q42 14 36 17 L-16 17 Q-22 14 -18 10 Z" fill={color} stroke={INK} strokeWidth={4} strokeLinejoin="round" /> : null}
            <path d={bare} fill={skin} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
            {kind === "sandal" ? <path d="M8 -5 L18 11" stroke={color} strokeWidth={5} strokeLinecap="round" /> : null}
          </g>}
    </g>
  );
};
/** The flat cartoon's hand for a composed figure: ink-outlined skin limbs with cloth over them, its own face. */
const FLAT_HAND: BodyHand = {
  pen: FLAT_PEN as MarkPen,
  ink: INK,
  skin: (hex) => hex,
  limb: (a, b, c, w, skin, cloth, reach, _far, key) => <Limb key={key} a={a} b={b} c={c} w={w} skin={skin} cloth={cloth ?? skin} reach={cloth ? reach : 0} />,
  hand: (p, skin, r, _far, key) => <circle key={key} cx={p.x} cy={p.y} r={Math.max(12, r)} fill={skin} stroke={INK} strokeWidth={5} />,
  foot: (p, ang, kind, color, skin, _far, k, key) => <FlatFoot key={key} at={p} ang={ang} kind={kind} color={color} skin={skin} k={k} />,
  neck: (a, b, w, skin) => <g><path d={`M${a.x} ${a.y} L${b.x} ${b.y}`} stroke={INK} strokeWidth={w + 9} strokeLinecap="round" /><path d={`M${a.x} ${a.y} L${b.x} ${b.y}`} stroke={skin} strokeWidth={w} strokeLinecap="round" /></g>,
  head: { frame: { cx: 4, cy: 0, rx: 71, ry: 74, eyes: [{ x: 10, y: -6 }, { x: 48, y: -6 }], mouth: { x: 30, y: 36 } }, draw: (d, layers) => <Face d={{ ...d, char: { ...bareFace(d.char), skin: (figureOf(d)?.skin ?? d.char.skin) as Character["skin"] } }} layers={layers} /> },
  held: (at, d) => heldItem(at, d.held, d),
  fold: INK,
};

/** A designed character on the flat cartoon's body: same joints, same face, dressed from the design. */
const LookActor: React.FC<{ d: ActorDraw }> = ({ d }) => {
  const lk = lookOf(d.char)!, s = solve(d.pose), b = bodyOf(lk);
  const hs = (d.body?.head ?? 1) * b.headK, lw = d.body?.line ?? 5;
  const skin = lk.skin, farSkin = shade(skin, -0.12);
  const w = wear(s, d.pose, lk, { tw: 50, round: 0, legW: DIM.leg });
  const top = lk.top, bot = w.bottom, shoe = lk.shoes ?? "#2b2d3a";
  const id = uidOf(d.char.id), ex = bodyArt(lk, s, d.pose, FLAT_PEN);
  const cloth = (c: Cloth, g: Garment, key: string) => <ClothArt key={key} c={c} g={g} pen={FLAT_PEN} id={id + key} color={c.far ? shade(g.color, -0.14) : undefined} fold={INK} />;
  const aw = DIM.arm * b.limb, gw = DIM.leg * b.limb * (w.legReach ? w.legWide : 1);
  void lw;
  return (
    <g>
      {ex.back}
      <Limb a={s.shF} b={s.elF} c={s.haF} w={aw} skin={farSkin} cloth={shade(top.color, -0.14)} reach={w.sleeve} />
      <Hand at={s.haF} skin={farSkin} />
      {ex.handFar}
      <Limb a={s.hpF} b={s.knF} c={s.ftF} w={gw} skin={farSkin} cloth={shade(bot.color, -0.14)} reach={w.legReach} />
      <Shoe at={s.ftF} ang={d.pose.legF[1]} color={shade(shoe, -0.1)} />
      <Limb a={s.hpN} b={s.knN} c={s.ftN} w={gw} skin={skin} cloth={bot.color} reach={w.legReach} />
      <Shoe at={s.ftN} ang={d.pose.legN[1]} color={shoe} />
      {ex.feet}
      {w.botLow.map((c, i) => cloth(c, bot, `b${i}`))}
      {w.topLow.map((c, i) => cloth(c, top, `t${i}`))}
      {w.under ? cloth(w.under, { ...top, color: skin, pattern: "plain" }, "u") : null}
      {w.band ? cloth(w.band, { ...bot, pattern: "plain" }, "w") : null}
      {cloth(w.torso, top, "c")}
      <g transform={`translate(${s.hip.x} ${s.hip.y}) rotate(${d.pose.lean})`}>
        <path d={`M2 ${-DIM.torso - 2} L4 ${-DIM.torso - DIM.neck - 10}`} stroke={INK} strokeWidth={36} strokeLinecap="round" />
        <path d={`M2 ${-DIM.torso - 2} L4 ${-DIM.torso - DIM.neck - 10}`} stroke={skin} strokeWidth={27} strokeLinecap="round" />
      </g>
      {ex.waist}{ex.chest}{ex.neck}
      <g transform={`translate(${s.head.x} ${s.head.y}) rotate(${s.headRot}) translate(0 ${-(hs - 1) * 58}) scale(${hs})`}>
        <Face d={d} />
      </g>
      {heldItem(s.haN, d.held, d)}
      <Limb a={s.shN} b={s.elN} c={s.haN} w={aw} skin={skin} cloth={top.color} reach={w.sleeve} />
      {ex.handNear}
      <Hand at={s.haN} skin={skin} />
    </g>
  );
};

export function heldItem(at: P, held: Held, d: ActorDraw): React.ReactNode {
  {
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
}



/**
 * The stickman body: the same joints and the same face, drawn as ink lines. The shirt colour runs down the
 * spine so two stick people can be told apart; a sari is a skirt on the same bones.
 */
const StickActor: React.FC<{ d: ActorDraw }> = ({ d }) => {
  const s = solve(d.pose);
  const c = d.char;
  const top = c.topColor ?? "#3f6fb5";
  const dress = ["saree", "sari", "kameez", "burqa"].includes(String(c.top)) || String(c.bottom) === "skirt";
  const line = { fill: "none", stroke: INK, strokeWidth: 13, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const foot = (f: P, shin: number) => { const a = (shin * Math.PI) / 180; return `M${f.x} ${f.y} l${Math.cos(a) * 30} ${-Math.sin(a) * 30}`; };
  const hem = Math.max(s.ftN.y, s.ftF.y) - 30;
  return (
    <g>
      <path d={pts(s.shF, s.elF, s.haF)} {...line} opacity={0.75} />
      <path d={`${pts(s.hpF, s.knF, s.ftF)} ${foot(s.ftF, d.pose.legF[1])}`} {...line} opacity={0.75} />
      <path d={`${pts(s.hpN, s.knN, s.ftN)} ${foot(s.ftN, d.pose.legN[1])}`} {...line} />
      {dress ? <path d={`M${s.hip.x - 30} ${s.hip.y - 30} L${Math.min(s.ftN.x, s.ftF.x) - 50} ${hem} Q${(s.ftN.x + s.ftF.x) / 2} ${hem + 18} ${Math.max(s.ftN.x, s.ftF.x) + 50} ${hem} L${s.hip.x + 30} ${s.hip.y - 30} Z`} fill={top} stroke={INK} strokeWidth={8} strokeLinejoin="round" /> : null}
      <path d={pts(s.hip, s.neck)} stroke={INK} strokeWidth={34} strokeLinecap="round" fill="none" />
      <path d={pts(s.hip, s.neck)} stroke={top} strokeWidth={22} strokeLinecap="round" fill="none" />
      <g transform={`translate(${s.head.x} ${s.head.y}) rotate(${s.headRot})`}>
        <Face d={{ ...d, char: { ...c, skin: "#ffffff" } as Character }} />
      </g>
      {heldItem(s.haN, d.held, d)}
      <path d={pts(s.shN, s.elN, s.haN)} {...line} />
      <circle cx={s.haN.x} cy={s.haN.y} r={11} fill={INK} />
    </g>
  );
};
