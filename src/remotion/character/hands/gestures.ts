import type { Pose } from "../../stage/rig";
import { readHandKind, type HandKind } from "./shapes";

/**
 * Gestures: a hand shape (or a pair) together with where the arms put it. A single hand shape says nothing if it
 * is at the hip; a salam is a flat hand ON THE HEART, a namaste is two flat palms joined AT THE CHEST. Arm angles
 * are absolute rig angles (rig.tsx: 0 down, 90 forward, 180 up) worked out against the rig's own bone lengths.
 *
 * Respect: greetings and prayer hands are drawn plainly and are never the joke (MASTER §3.3 rules 4–8, 47); a dua
 * is framed as the worship rules say (wide, from behind in a congregation) by the shot validator, not here.
 */
export type Gesture = {
  hands: [HandKind, HandKind | null];
  arms: Partial<Pick<Pose, "armN" | "armF">>;
  lean?: number; head?: number;
  /** both hands move together (namaste, dua, clap) */
  pair?: boolean;
  /** greeting or prayer: plain, respectful, never a punchline */
  respect?: boolean;
  says: string;
};
export const GESTURES = {
  namaste: { hands: ["namaste", "namaste"], arms: { armN: [22, 150], armF: [30, 148] }, head: 6, pair: true, respect: true, says: "joined palms at the chest: namaste, thanks" },
  salam: { hands: ["salam", null], arms: { armN: [-20, 123] }, lean: 4, head: 8, respect: true, says: "right hand laid on the heart, a small bow: salam" },
  adab: { hands: ["salute", null], arms: { armN: [100, 219] }, lean: 6, head: 10, respect: true, says: "fingers raised to the forehead, head bowed: adab" },
  dua: { hands: ["cupped", "cupped"], arms: { armN: [20, 118], armF: [26, 116] }, head: 12, pair: true, respect: true, says: "both palms cupped up before the chest: dua" },
  clap: { hands: ["open", "open"], arms: { armN: [60, 124], armF: [56, 118] }, pair: true, says: "applause" },
  salute: { hands: ["salute", null], arms: { armN: [95, 215] }, head: -2, says: "flat hand at the brow" },
  thumbs_up: { hands: ["thumbs_up", null], arms: { armN: [20, 95] }, says: "forearm level, thumb up" },
  thumbs_down: { hands: ["thumbs_down", null], arms: { armN: [20, 95] }, says: "forearm level, thumb down" },
  wave: { hands: ["wave", null], arms: { armN: [150, 196] }, says: "hand high, wrist swinging" },
  point: { hands: ["point", null], arms: { armN: [84, 88] }, says: "arm straight out, index pointing" },
  shush: { hands: ["shush", null], arms: { armN: [70, 194] }, head: 4, says: "index finger to the lips" },
  beckon: { hands: ["beckon", null], arms: { armN: [70, 100] }, says: "palm-down scoop towards the body: come here" },
  stop: { hands: ["open", null], arms: { armN: [96, 100] }, lean: -6, says: "palm out at arm's length" },
  peace: { hands: ["peace", null], arms: { armN: [40, 172] }, says: "V raised by the face" },
  count_2: { hands: ["count_2", null], arms: { armN: [40, 175] }, says: "two fingers up" },
  count_3: { hands: ["count_3", null], arms: { armN: [40, 175] }, says: "three fingers up" },
  count_4: { hands: ["count_4", null], arms: { armN: [40, 175] }, says: "four fingers up" },
  fist_pump: { hands: ["fist", null], arms: { armN: [150, 178] }, lean: -4, says: "fist punched up: yes!" },
} satisfies Record<string, Gesture>;
export type GestureName = keyof typeof GESTURES;
export const GESTURE_NAMES = Object.keys(GESTURES) as GestureName[];

const G_ALIAS: Record<string, GestureName> = {
  nomoskar: "namaste", "নমস্কার": "namaste", pranam: "namaste", "সালাম": "salam", assalamualaikum: "salam", greet: "salam", "আদাব": "adab",
  pray: "dua", munajat: "dua", "দোয়া": "dua", applause: "clap", "হাততালি": "clap", like: "thumbs_up", come: "beckon", quiet: "shush", yes: "fist_pump",
};
/** Any word to a gesture, or null (the caller keeps whatever pose it had). */
export function readGesture(raw: unknown): GestureName | null {
  if (typeof raw !== "string") return null;
  const w = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return (GESTURE_NAMES as string[]).includes(w) ? (w as GestureName) : G_ALIAS[w] ?? G_ALIAS[raw.trim()] ?? null;
}

/** A gesture laid over a pose: the arms it needs, its lean and head, and the hand shapes [near, far]. */
export function gesturePose(name: GestureName | string, pose: Pose): { pose: Pose; hands: [HandKind | null, HandKind | null] } {
  const g: Gesture | undefined = (GESTURES as Record<string, Gesture>)[readGesture(name) ?? ""];
  if (!g) return { pose, hands: [null, null] };
  return {
    pose: { ...pose, ...(g.arms.armN ? { armN: g.arms.armN } : {}), ...(g.arms.armF ? { armF: g.arms.armF } : {}), lean: pose.lean + (g.lean ?? 0), head: pose.head + (g.head ?? 0) },
    hands: [readHandKind(g.hands[0]), g.hands[1] ? readHandKind(g.hands[1]) : null],
  };
}
