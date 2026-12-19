import type { Pose, Solved } from "../../stage/rig";
import { handFrame, handToWorld } from "./draw";
import { handShape, readHandKind, type HandKind, type HP } from "./shapes";

/**
 * The GRIP system (MASTER item 23, 11 §5 "every prop socket maps to one grip type"): where a held thing sits on a
 * body and at what angle, so a lathi lies across the fist, a cup stays level, a basket rides the head and a kolshi
 * sits on the hip, whatever pose the arm is in.
 *
 * Props are drawn in their own frame with the place you hold them at the origin and their working end ("up": the
 * umbrella's canopy, the kettle's lid, the pen's tip-away end) towards -y. A grip says which SOCKET carries the prop,
 * which hand shape holds it, and the prop's angle in that socket. `placeProp` turns that into a transform for the
 * prop on the rig's solved joints; it never throws, and an unknown prop gets a sensible one-hand grip.
 */

export const SOCKETS = ["hand.r", "hand.l", "both", "shoulder", "head-carry", "hip"] as const;
export type Socket = (typeof SOCKETS)[number];
/** the grip families of 11 §5 */
export const GRIP_TYPES = ["power", "precision", "hook", "spherical", "lateral", "tripod", "flat", "two_hand", "cradle", "worn"] as const;
export type GripType = (typeof GRIP_TYPES)[number];

export type Grip = {
  prop: string;
  socket: Socket;
  type: GripType;
  /** the shape of the hand that holds it (for both: each hand) */
  hand: HandKind;
  /** the other hand, when the socket keeps one busy steadying (a basket on the head, a kolshi on the hip) */
  other?: HandKind;
  /**
   * In a hand: the prop's up axis, degrees from the forearm towards the thumb (90 = across the fist, thumb side up).
   * In both hands: degrees off the line from the far hand to the near one. On the body: degrees off the body's up.
   */
  axis: number;
  /** the prop stays level with the world whatever the arm does (a cup, a tray, a basket); `axis` is then its tilt */
  upright?: boolean;
  /** where in the hand it sits, overriding the hand shape's own grip point (hand frame: along, across) */
  at?: [number, number];
  /** drawn size against the rig */
  scale: number;
  /** drawn over the body even in the far hand (an instrument held out in front: the ektara) */
  front?: boolean;
  /** a pose suggestion for the arms this grip needs (absolute rig angles), for the body builder to blend towards */
  arms?: Partial<Pick<Pose, "armN" | "armF">>;
};

type G = Omit<Grip, "prop" | "scale"> & { scale?: number };
const HAND = (hand: HandKind, axis: number, type: GripType, more: Partial<G> = {}): G => ({ socket: "hand.r", hand, axis, type, ...more });

/** How each prop is held when nothing says otherwise. */
export const PROP_GRIPS: Record<string, G> = {
  // the rig's own held items (rig.tsx HOLDS), so old props get the same grip system
  phone: HAND("grip_cylinder", 100, "power"),
  book: HAND("grip_flat", 0, "flat", { upright: true }),
  bookUpside: HAND("grip_flat", 180, "flat", { upright: true }),
  cup: HAND("holding_cup", 0, "tripod", { upright: true }),
  money: HAND("pinch", 80, "precision"),
  bag: HAND("hook", 180, "hook", { upright: true }),
  // role props
  kettle: HAND("grip_cylinder", 0, "power", { upright: true, at: [18, 0] }),
  tea_glass: HAND("holding_cup", 0, "tripod", { upright: true }),
  chalk: HAND("writing", 70, "precision"),
  pen: HAND("writing", 70, "precision"),
  cane: HAND("grip_cylinder", 100, "power"),
  register: HAND("grip_flat", 0, "flat", { upright: true }),
  file: HAND("grip_flat", 0, "flat", { upright: true }),
  clipboard: HAND("grip_flat", -10, "flat", { upright: true }),
  lathi: HAND("grip_cylinder", 25, "power"),
  baton: HAND("grip_cylinder", 95, "power"),
  whistle: HAND("pinch", 90, "precision"),
  walkie: HAND("grip_cylinder", 90, "power"),
  stethoscope: { socket: "shoulder", hand: "relaxed", axis: 0, type: "worn" },
  chest_piece: HAND("pinch", 90, "precision"),
  ektara: { socket: "hand.l", hand: "grip_cylinder", other: "point", axis: 8, upright: true, type: "power", front: true, arms: { armF: [30, 120], armN: [40, 110] } },
  staff: HAND("grip_cylinder", 0, "power", { upright: true, at: [18, 0] }),
  tasbih: HAND("pinch", 0, "precision", { upright: true }),
  net: { socket: "both", hand: "grip_cylinder", axis: 0, type: "two_hand", arms: { armN: [70, 100], armF: [50, 80] } },
  oar: { socket: "both", hand: "grip_cylinder", axis: 0, type: "two_hand", arms: { armN: [50, 80], armF: [70, 110] } },
  pole: { socket: "both", hand: "grip_cylinder", axis: 0, type: "two_hand", arms: { armN: [40, 70], armF: [70, 100] } },
  sickle: HAND("grip_cylinder", 90, "power"),
  plough: { socket: "both", hand: "grip_cylinder", axis: 150, upright: true, type: "two_hand", arms: { armN: [40, 60], armF: [30, 50] } },
  basket: { socket: "head-carry", hand: "relaxed", other: "grip_flat", axis: 0, type: "flat", upright: true, arms: { armF: [170, 180] } },
  trunk: { socket: "head-carry", hand: "relaxed", other: "grip_flat", axis: 0, type: "flat", upright: true, arms: { armF: [170, 180] } },
  lamp: HAND("grip_cylinder", 0, "power", { upright: true }),
  gamchha: { socket: "shoulder", hand: "relaxed", axis: 0, type: "worn" },
  umbrella: HAND("grip_cylinder", 90, "power", { arms: { armN: [60, 100] } }),
  broom: HAND("grip_cylinder", -80, "power"),
  kolshi: { socket: "hip", hand: "spherical", axis: 0, type: "spherical", upright: true, arms: { armN: [-6, 74] } },
  tray: HAND("grip_flat", 0, "flat", { upright: true, arms: { armN: [20, 92] } }),
  gavel: HAND("grip_cylinder", 90, "power"),
  mic: HAND("grip_cylinder", 90, "power"),
  ladle: HAND("grip_cylinder", -70, "power"),
  dhak: { socket: "shoulder", hand: "grip_cylinder", axis: 0, type: "worn" },
  drum_stick: HAND("grip_cylinder", 90, "power"),
  trumpet: HAND("grip_cylinder", 0, "power", { arms: { armN: [70, 150] } }),
  flask: HAND("spherical", 0, "spherical", { upright: true }),
  camera: { socket: "both", hand: "grip_cylinder", axis: 90, type: "two_hand", arms: { armN: [40, 150], armF: [30, 140] } },
  scissors: HAND("pinch", 80, "precision"),
  tape: { socket: "shoulder", hand: "relaxed", axis: 0, type: "worn" },
  wrench: HAND("grip_cylinder", 90, "power"),
  letters: HAND("lateral", 80, "lateral"),
  fishing_rod: HAND("grip_cylinder", 70, "power"),
  school_bag: { socket: "shoulder", hand: "hook", axis: 0, type: "worn" },
  ticket_notes: HAND("lateral", 60, "lateral"),
  hand_bell: HAND("grip_cylinder", 180, "power"),
  card: HAND("lateral", 90, "lateral"),
  baby: { socket: "both", hand: "grip_flat", axis: 90, type: "cradle", upright: true, arms: { armN: [30, 96], armF: [22, 86] } },
};
const PROP_ALIAS: Record<string, string> = {
  kettle_tea: "kettle", "কেতলি": "kettle", glass: "tea_glass", tea: "tea_glass", "চা": "tea_glass", "চক": "chalk", stick: "lathi", "লাঠি": "lathi",
  danda: "lathi", walking_stick: "staff", "লাঠিভর": "staff", rod: "fishing_rod", "জাল": "net", "বৈঠা": "oar", "লগি": "pole", "কাস্তে": "sickle",
  "লাঙল": "plough", plow: "plough", "ঝুড়ি": "basket", "গামছা": "gamchha", gamcha: "gamchha", "ছাতা": "umbrella", "ঝাড়ু": "broom",
  "কলসি": "kolshi", pot: "kolshi", "একতারা": "ektara", "তসবিহ": "tasbih", beads: "tasbih", "বাঁশি": "whistle", "রেজিস্টার": "register",
  bell: "hand_bell", "ঘণ্টা": "hand_bell", microphone: "mic", ledger: "register", notebook: "register", "স্টেথোস্কোপ": "stethoscope",
  "ঢাক": "dhak", "ট্রাঙ্ক": "trunk", suitcase: "trunk", schoolbag: "school_bag", backpack: "school_bag",
};

/** Any prop word to a prop id the grip table knows; an unknown word keeps its own (cleaned) id. */
export function readProp(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const w = raw.trim().toLowerCase().replace(/[\s-]+/g, "_").slice(0, 40);
  return PROP_GRIPS[w] ? w : PROP_ALIAS[w] ?? PROP_ALIAS[raw.trim()] ?? w;
}
const SOCKET_ALIAS: Record<string, Socket> = {
  right: "hand.r", r: "hand.r", hand: "hand.r", near: "hand.r", left: "hand.l", l: "hand.l", far: "hand.l", two: "both", two_hand: "both",
  head: "head-carry", head_carry: "head-carry", on_head: "head-carry", waist: "hip", back: "shoulder", neck: "shoulder",
};
export function readSocket(raw: unknown): Socket | null {
  if (typeof raw !== "string") return null;
  const w = raw.trim().toLowerCase();
  if ((SOCKETS as readonly string[]).includes(w)) return w as Socket;
  return SOCKET_ALIAS[w.replace(/[\s-]+/g, "_")] ?? null;
}

/**
 * How `prop` is held, optionally as a `role` holds it (a role's own hold list can move it to another socket: the
 * fisher's net rides the shoulder until he casts). Unknown props get a power grip in the near hand.
 */
export function gripFor(prop: unknown, role?: { holds?: { prop: string; socket?: Socket; axis?: number }[] } | null, socket?: unknown): Grip {
  const id = readProp(prop) || "thing";
  const base: G = PROP_GRIPS[id] ?? HAND("grip_cylinder", 90, "power");
  const own = role?.holds?.find((h) => readProp(h.prop) === id);
  const sock = readSocket(socket) ?? own?.socket ?? base.socket;
  let g: Grip = { prop: id, ...base, scale: base.scale ?? 1, socket: sock };
  if (own?.axis !== undefined && Number.isFinite(own.axis)) g = { ...g, axis: own.axis };
  // moved into a hand from a body socket (a gamchha taken off the shoulder to wipe a brow): a hand shape that holds it
  if ((sock === "hand.r" || sock === "hand.l") && (base.socket === "shoulder" || base.socket === "head-carry" || base.socket === "hip") && base.type === "worn") g = { ...g, hand: "grip_cylinder", type: "power", axis: 90 };
  if (sock === "both" && base.socket !== "both") g = { ...g, hand: "grip_cylinder", type: "two_hand", axis: 0 };
  return g;
}

/** Where the prop goes: its origin in the actor's space, its rotation (SVG degrees) and size; `hand` is the hand it is in. */
export type Placed = { x: number; y: number; rot: number; scale: number; hand: "N" | "F" | "both" | null; behind: boolean };
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const rotP = (p: HP, d: number): HP => ({ x: p.x * Math.cos(rad(d)) - p.y * Math.sin(rad(d)), y: p.x * Math.sin(rad(d)) + p.y * Math.cos(rad(d)) });
const ok = (n: unknown) => typeof n === "number" && Number.isFinite(n);
/** the SVG rotation that turns a prop's up (-y) onto direction d */
const upTo = (d: HP) => deg(Math.atan2(d.x, -d.y));

/**
 * The prop's transform on a solved body. `hs` is the head size the art style draws (for a basket on the head).
 * Works in the rig's facing-right space: the caller mirrors the whole actor for facing left, props included.
 */
export function placeProp(g: Grip, s: Solved, pose: Pose, opts: { hs?: number; handScale?: number } = {}): Placed {
  const hs = ok(opts.hs) ? opts.hs! : 1, hk = ok(opts.handScale) ? opts.handScale! : 1;
  const lean = ok(pose?.lean) ? pose.lean : 0;
  const inHand = (side: "N" | "F"): Placed => {
    const at = side === "N" ? s.haN : s.haF, fore = side === "N" ? pose.armN?.[1] ?? 0 : pose.armF?.[1] ?? 0;
    const fr = handFrame(at, fore, hk);
    const gp = g.at ? { x: g.at[0], y: g.at[1] } : handShape(g.hand, "flat").grip;
    const p = handToWorld(fr, gp);
    const d = { x: Math.cos(rad(g.axis)) * fr.u.x + Math.sin(rad(g.axis)) * fr.v.x, y: Math.cos(rad(g.axis)) * fr.u.y + Math.sin(rad(g.axis)) * fr.v.y };
    return { x: p.x, y: p.y, rot: g.upright ? g.axis : upTo(d), scale: g.scale, hand: side, behind: side === "F" && !g.front };
  };
  switch (g.socket) {
    case "hand.r": return inHand("N");
    case "hand.l": return inHand("F");
    case "both": {
      const n = inHand("N"), f = inHand("F");
      const line = { x: n.x - f.x, y: n.y - f.y }, len = Math.hypot(line.x, line.y) || 1;
      const d = rotP({ x: line.x / len, y: line.y / len }, g.axis);
      return { x: (n.x + f.x) / 2, y: (n.y + f.y) / 2, rot: g.upright ? g.axis : upTo(d), scale: g.scale, hand: "both", behind: false };
    }
    case "shoulder": {
      const p = { x: s.shN.x + rotP({ x: 4, y: -10 }, lean).x, y: s.shN.y + rotP({ x: 4, y: -10 }, lean).y };
      return { x: p.x, y: p.y, rot: lean + g.axis, scale: g.scale, hand: null, behind: false };
    }
    case "head-carry": {
      // on the crown: the head's radius (74, as the rig draws it) scaled by the style's head size, then a pad
      const top = rotP({ x: 4, y: -(74 * hs + 6) }, s.headRot);
      return { x: s.head.x + top.x, y: s.head.y + top.y, rot: s.headRot * 0.35 + g.axis, scale: g.scale, hand: null, behind: false };
    }
    case "hip": {
      const o = rotP({ x: 16, y: -44 }, lean);
      return { x: s.hpN.x + o.x, y: s.hpN.y + o.y, rot: g.upright ? g.axis : lean + g.axis, scale: g.scale, hand: null, behind: false };
    }
  }
}

/** The hand shapes a grip puts on [near, far] hands (null: that hand is free to do what the pose says). */
export function gripHands(g: Grip): [HandKind | null, HandKind | null] {
  const h = readHandKind(g.hand), o = g.other ? readHandKind(g.other) : null;
  switch (g.socket) {
    case "hand.r": return [h, o];
    case "hand.l": return [o, h];
    case "both": return [h, h];
    case "head-carry": return [h, o];
    case "hip": return [h, o];
    case "shoulder": return [g.type === "worn" ? null : h, null];
  }
}

/** The grip's arm suggestion merged over a pose (a body builder may instead blend towards it). */
export function gripPose(g: Grip, pose: Pose): Pose {
  return { ...pose, ...(g.arms?.armN ? { armN: g.arms.armN } : {}), ...(g.arms?.armF ? { armF: g.arms.armF } : {}) };
}
