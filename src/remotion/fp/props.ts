import { rand } from "../stage/seed";
import { FP_H, FP_PROP_KINDS, FP_W, type FpPropKind, type FpPropSpec, type FpSocket, type P } from "./types";

/**
 * The first-person PROP kit: what each prop is made of (base parts with numbers), where a hand meets it (sockets),
 * how it varies from reel to reel (families picked by the seed), and where it stands on the table.
 *
 * Why families and not one drawing: the user asked that props never repeat reel after reel. Each kind has a few
 * shape families and a palette, and the shot seed (hashed with the prop id) picks one, so the cha cup in one reel
 * is a white cup with a blue rim and in the next a pink-banded one with a fatter body, while a replayed shot (same
 * seed key) draws the very same cup. No real brands or logos anywhere: phones and laptops are plain slabs.
 *
 * When src/remotion/prop lands (MASTER items 27–28) its sockets can be mapped onto these names; until then this
 * file defines the socket shape the hands use (`FpSocket`).
 */

/** How a prop sits and is held. Sizes are prop-local units (≈ px at scale 1), base centre at (0,0), up is -y. */
export type PropDef = {
  /** the box it fills, for layout and for a hand that has nothing more exact to aim at */
  w: number; h: number;
  sockets: Record<string, FpSocket>;
  /** the socket a hand takes it by when a verb does not name one */
  hold: string;
  /** the point liquid or leaves leave it by (a spout, a lip) */
  spout?: P;
  /** a tool lying on the table lies at this angle (degrees, + = clockwise); held, the verb sets it */
  rest?: number;
  /** stands on the wall or IS the frame (a door, a switchboard), not on the table */
  wall?: boolean;
  /** how many shape families it has */
  families: number;
};

const S = (x: number, y: number, grip: string, lean = 0): FpSocket => ({ x, y, grip, lean });

export const PROP_DEFS: Record<FpPropKind, PropDef> = {
  cup: { w: 230, h: 135, hold: "handle", families: 4, sockets: { handle: S(104, -72, "holding_cup", 10), rim: S(0, -128, "pinch"), inside: S(0, -105, "pinch") } },
  tea_glass: { w: 100, h: 150, hold: "body", spout: { x: -42, y: -148 }, families: 3, sockets: { body: S(0, -70, "grip_cylinder"), rim: S(0, -150, "pinch"), inside: S(0, -120, "pinch") } },
  kettle: { w: 300, h: 260, hold: "handle", spout: { x: -178, y: -168 }, families: 4, sockets: { handle: S(18, -262, "grip_cylinder"), lid: S(0, -205, "pinch") } },
  hari: { w: 300, h: 170, hold: "lip", spout: { x: -150, y: -160 }, families: 4, sockets: { lip: S(132, -110, "grip_flat", -10), inside: S(0, -135, "pinch"), rim: S(0, -165, "pinch") } },
  spoon: { w: 60, h: 230, hold: "grip", spout: { x: 0, y: -8 }, rest: 78, families: 3, sockets: { grip: S(0, -175, "grip_cylinder"), bowl: S(0, -10, "pinch") } },
  jug: { w: 170, h: 190, hold: "handle", spout: { x: -78, y: -186 }, families: 3, sockets: { handle: S(92, -100, "grip_cylinder"), rim: S(0, -185, "pinch") } },
  tea_tin: { w: 130, h: 150, hold: "body", families: 3, sockets: { body: S(0, -70, "spherical") } },
  knife: { w: 330, h: 50, hold: "grip", rest: 0, families: 3, sockets: { grip: S(110, -22, "grip_cylinder", 12), tip: S(-160, -20, "point") } },
  board: { w: 470, h: 240, hold: "edge", families: 3, sockets: { edge: S(-200, -40, "grip_flat"), top: S(0, -120, "open") } },
  potato: { w: 140, h: 100, hold: "body", families: 4, sockets: { body: S(25, -50, "spherical"), top: S(0, -100, "pinch") } },
  peeler: { w: 230, h: 40, hold: "grip", rest: -8, families: 2, sockets: { grip: S(75, -20, "grip_cylinder", 12), blade: S(-80, -20, "point") } },
  notebook: { w: 600, h: 400, hold: "edge", families: 4, sockets: { edge: S(-270, -90, "grip_flat", -15), page: S(150, -300, "writing"), corner: S(275, -40, "pinch") } },
  pen: { w: 30, h: 190, hold: "grip", spout: { x: 0, y: 0 }, rest: 70, families: 4, sockets: { grip: S(0, -62, "writing"), tip: S(0, 0, "pinch") } },
  laptop: { w: 660, h: 640, hold: "keysR", families: 3, sockets: { keysL: S(-140, -150, "relaxed", -6), keysR: S(140, -150, "relaxed", 6), screen: S(0, -430, "point") } },
  phone: { w: 170, h: 330, hold: "body", families: 4, sockets: { body: S(0, -90, "grip_cylinder", -8), screen: S(0, -180, "point") } },
  door: { w: 780, h: 1650, hold: "handle", wall: true, families: 4, sockets: { handle: S(270, -800, "grip_cylinder", 4), panel: S(40, -1030, "fist") } },
  box: { w: 400, h: 300, hold: "lid.r", families: 4, sockets: { "lid.l": S(-190, -262, "grip_flat", -14), "lid.r": S(190, -262, "grip_flat", 14), inside: S(0, -180, "pinch") } },
  trunk: { w: 520, h: 320, hold: "lid.r", families: 4, sockets: { "lid.l": S(-230, -290, "grip_flat", -14), "lid.r": S(230, -290, "grip_flat", 14), latch: S(0, -230, "pinch") } },
  money: { w: 280, h: 130, hold: "stack", families: 3, sockets: { stack: S(-70, -30, "grip_flat", -12), top: S(70, -45, "pinch") } },
  book: { w: 620, h: 400, hold: "left", families: 4, sockets: { left: S(-160, -170, "grip_flat", -10), corner: S(280, -40, "pinch", 8) } },
  button: { w: 340, h: 230, hold: "b2", wall: true, families: 3, sockets: { b1: S(-90, -115, "point"), b2: S(0, -115, "point"), b3: S(90, -115, "point") } },
  gamchha: { w: 420, h: 240, hold: "mid", families: 4, sockets: { mid: S(0, -120, "fist"), "corner.l": S(-180, -40, "pinch", -10), "corner.r": S(180, -40, "pinch", 10) } },
  lungi: { w: 980, h: 520, hold: "edge.r", families: 4, sockets: { "edge.l": S(-360, -330, "grip_cylinder", -10), "edge.r": S(360, -330, "grip_cylinder", 10), waist: S(0, -420, "fist") } },
  saree: { w: 520, h: 300, hold: "edge.r", families: 4, sockets: { "edge.l": S(-200, -160, "grip_flat", -10), "edge.r": S(200, -160, "grip_flat", 10), mid: S(0, -160, "pinch") } },
  shirt: { w: 460, h: 380, hold: "corner.r", families: 4, sockets: { "corner.l": S(-190, -40, "pinch", -10), "corner.r": S(190, -40, "pinch", 10), top: S(0, -330, "pinch") } },
  basin: { w: 480, h: 190, hold: "inside", families: 3, sockets: { inside: S(0, -120, "relaxed"), rim: S(220, -160, "grip_flat") } },
  paper: { w: 400, h: 400, hold: "corner.r", families: 4, sockets: { "corner.l": S(-180, -30, "pinch", -10), "corner.r": S(180, -30, "pinch", 10), top: S(0, -360, "pinch"), mid: S(0, -200, "pinch") } },
  slate: { w: 440, h: 320, hold: "edge", families: 2, sockets: { edge: S(-200, -100, "grip_flat", -15), page: S(80, -220, "writing") } },
};

export const readPropKind = (raw: unknown): FpPropKind | null => {
  const w = typeof raw === "string" ? raw.trim().toLowerCase().replace(/[\s-]+/g, "_") : "";
  if ((FP_PROP_KINDS as readonly string[]).includes(w)) return w as FpPropKind;
  const alias: Record<string, FpPropKind> = {
    cha: "cup", tea: "cup", teacup: "cup", mug: "cup", glass: "tea_glass", pot: "hari", pan: "hari", patil: "hari", dekchi: "hari", "হাঁড়ি": "hari",
    "কেটলি": "kettle", milk: "jug", "চামচ": "spoon", spatula: "spoon", "ছুরি": "knife", "বঁটি": "knife", boti: "knife", chopping_board: "board",
    "আলু": "potato", vegetable: "potato", onion: "potato", fruit: "potato", copy: "notebook", khata: "notebook", "খাতা": "notebook", pencil: "pen",
    computer: "laptop", keyboard: "laptop", mobile: "phone", "মোবাইল": "phone", "দরজা": "door", gift: "box", "বাক্স": "box", tin_trunk: "trunk",
    "টাকা": "money", taka: "money", notes: "money", "বই": "book", switch: "button", switchboard: "button", lift: "button", bell: "button",
    towel: "gamchha", "গামছা": "gamchha", "লুঙ্গি": "lungi", sari: "saree", "শাড়ি": "saree", clothes: "shirt", cloth: "gamchha", bowl: "basin",
    bucket: "basin", sink: "basin", "কাগজ": "paper", paper_boat: "paper", chalkboard: "slate", "স্লেট": "slate",
  };
  return alias[w] ?? null;
};

// ───────────── families: how one kind varies reel to reel ─────────────
/** A prop's drawn family: which shape (`v`) and the colours it is drawn in. */
export type Family = { v: number; c: string[]; k: number };

/** palettes per kind: each entry is one family's colours (body, accent, extra). Local, everyday, no brands. */
const PALETTES: Partial<Record<FpPropKind, string[][]>> = {
  cup: [["#fbfbf6", "#2f63b5", "#e7eef9"], ["#fff6f0", "#d2577a", "#f6d6df"], ["#f7f1df", "#3c8a5a", "#dcebd8"], ["#eef5fb", "#d29b2c", "#ffffff"]],
  tea_glass: [["#e7f3f4", "#b7d6da"], ["#eef2e6", "#c8d4b0"], ["#f2eee8", "#d6c8b6"]],
  kettle: [["#c9ced3", "#8f979e"], ["#d7d2c6", "#9a9282"], ["#3c7d6a", "#2a5a4b"], ["#b8473b", "#7f2c25"]],
  hari: [["#b9bec4", "#7f878e"], ["#c48a52", "#8a5a30"], ["#a9a39a", "#6f685e"], ["#c9c2b4", "#8b8170"]],
  spoon: [["#c4c9ce", "#8e959b"], ["#b88a5c", "#7f5b38"], ["#d0c7b4", "#958a74"]],
  jug: [["#d9dde1", "#9aa2a9"], ["#f2ebe0", "#b9a98f"], ["#cfe3ea", "#8fb2bf"]],
  tea_tin: [["#c43a35", "#f2c14e"], ["#2f6a4f", "#e9d8a6"], ["#264b8c", "#f0e2c0"]],
  knife: [["#d0d5d9", "#5b3a26"], ["#c7ccd0", "#2b2b2b"], ["#d9dcdf", "#8a5a30"]],
  board: [["#c99a63", "#a87a45"], ["#d7b58a", "#b38d5f"], ["#a8754a", "#83572f"]],
  potato: [["#c9a46a", "#a3824e"], ["#b98a5a", "#8d6640"], ["#d4b07a", "#b08e58"], ["#a86a8a", "#7d4a66"]],
  peeler: [["#d0d5d9", "#3f7d4a"], ["#d0d5d9", "#c0392b"]],
  notebook: [["#2f63b5", "#fbfbf3"], ["#c0392b", "#fbfbf3"], ["#3c8a5a", "#fbf7ea"], ["#7d4fa3", "#fbfbf3"]],
  pen: [["#2f63b5", "#e8e8e8"], ["#c0392b", "#f2f2f2"], ["#222222", "#d9b44a"], ["#3c8a5a", "#eeeeee"]],
  laptop: [["#5b6470", "#2b3038", "#9ec5ea"], ["#c7ccd2", "#3a4048", "#cfe3c4"], ["#3a3f47", "#1f2329", "#f3d9a4"]],
  phone: [["#2b2f36", "#3d7fd8", "#e85d75"], ["#e9e4dc", "#56b38a", "#3a3f47"], ["#1f5f8b", "#f2b84b", "#2b2f36"], ["#b5476b", "#6c5ce7", "#2b2f36"]],
  door: [["#7a4a2a", "#5a341c", "#d9b44a"], ["#3d6f8f", "#2c5068", "#c0c6cc"], ["#8c8f94", "#5f6267", "#c0392b"], ["#4f7a3d", "#375a2a", "#d9b44a"]],
  box: [["#d2577a", "#f2c14e", "#ffffff"], ["#2f63b5", "#f2f2f2", "#f2c14e"], ["#3c8a5a", "#c0392b", "#f6efe0"], ["#f2c14e", "#c0392b", "#ffffff"]],
  trunk: [["#2f5e8c", "#e8c35a", "#d2577a"], ["#2f7a5a", "#f2e2b8", "#c0392b"], ["#a8352f", "#f2c14e", "#3c8a5a"], ["#4a4f8c", "#f0c6d6", "#f2c14e"]],
  money: [["#6fae7a", "#3f7d4a", "#e9f2dc"], ["#d98aa0", "#a84d68", "#f8e3ea"], ["#8fa9d6", "#4a679c", "#e6edf8"]],
  book: [["#8a3b2b", "#f7f0dc"], ["#2b4f7d", "#f7f3e6"], ["#3c6a3a", "#f5efdc"], ["#6b3f73", "#f7f0e6"]],
  button: [["#f2f0ea", "#d9d5ca", "#2b2b2b"], ["#fbfbfb", "#cfd3d8", "#c0392b"], ["#efe7d4", "#cbbf9f", "#2b2b2b"]],
  gamchha: [["#c0392b", "#f6efe0", "#2f7a3d"], ["#2f7a3d", "#f6efe0", "#c0392b"], ["#2f63b5", "#f6efe0", "#e1a23b"], ["#d16a2b", "#f6efe0", "#3a3f8c"]],
  lungi: [["#2f4f8c", "#9fb8e0", "#ffffff"], ["#3c7a4a", "#a8d4b0", "#ffffff"], ["#7a2f3c", "#d9a0a8", "#f2e2b8"], ["#3a3a3a", "#9a9a9a", "#d9c27a"]],
  saree: [["#c0392b", "#f2c14e", "#fbe9d6"], ["#2f7a5a", "#e8c35a", "#e9f4ee"], ["#7d3c98", "#f2c14e", "#f2e6f6"], ["#f6efe0", "#c0392b", "#ffffff"]],
  shirt: [["#5b8fd1", "#3d6aa3"], ["#f2f2ee", "#b9bcc2"], ["#d97a5a", "#a8553a"], ["#6fae7a", "#4a8457"]],
  basin: [["#c9ced3", "#8f979e", "#9fd0e8"], ["#2f8a8f", "#1f6266", "#a8dbe8"], ["#d2577a", "#9e3b58", "#a8dbe8"]],
  paper: [["#fbfbf6", "#d9d9cf"], ["#f6e7a6", "#d8c47a"], ["#d6ecf6", "#a9cbdc"], ["#f8d6e0", "#d9a6b6"]],
  slate: [["#2f3b36", "#b98a5a"], ["#36393f", "#c69a6a"]],
};

/** The family of a prop: seeded by the shot seed and the prop id (a forced `variant` wins). */
export function familyOf(kind: FpPropKind, seed: number, id: string, variant?: number): Family {
  const def = PROP_DEFS[kind];
  const pal = PALETTES[kind] ?? [["#c9b79c", "#8a7a62", "#ffffff"]];
  const r = rand(seed, `fp.${id}.${kind}`);
  const v = Number.isFinite(variant) ? Math.abs(Math.round(variant as number)) % def.families : Math.floor(r * def.families) % def.families;
  const c = pal[Math.floor(rand(seed, `fp.${id}.pal`) * pal.length) % pal.length];
  // k: a small continuous variation (a fatter body, a longer spout), so two cups of one family are not twins
  return { v, c, k: rand(seed, `fp.${id}.k`) };
}

// ───────────── where things stand ─────────────
/** the back edge of the table (the far horizon of the FP view) */
export const TABLE_Y = 430;

/** The table is seen from above at an angle: things further up the frame are further away, so smaller. */
export function persp(y: number): number {
  const v = Number.isFinite(y) ? y : 1200;
  // first person is close: a cup at arm's length is about half a hand wide, so props are drawn large
  return Math.max(0.8, Math.min(1.9, (0.7 + ((v - TABLE_Y) / (FP_H - TABLE_Y)) * 0.75) * 1.4));
}

/** Default spots, by order, for props the director placed nowhere: a centre stage and the table's corners. */
const SLOTS: P[] = [
  { x: 540, y: 1260 }, { x: 250, y: 1150 }, { x: 830, y: 1150 }, { x: 330, y: 1500 }, { x: 760, y: 1520 },
  { x: 540, y: 980 }, { x: 180, y: 1450 }, { x: 900, y: 1450 },
];

/** Where a prop stands and its size (lenient: anything off the frame is pulled back in). */
export function placeOf(spec: FpPropSpec, index: number): { x: number; y: number; scale: number } {
  const def = PROP_DEFS[spec.kind];
  if (def.wall) {
    // the door is the frame; a switchboard sits on the wall at hand height
    const x = Number.isFinite(spec.x) ? (spec.x as number) : spec.kind === "door" ? 500 : 560;
    const y = Number.isFinite(spec.y) ? (spec.y as number) : spec.kind === "door" ? 1900 : 1000;
    return { x, y, scale: Number.isFinite(spec.scale) ? Math.max(0.3, Math.min(2.5, spec.scale as number)) : spec.kind === "door" ? 1 : 1.25 };
  }
  // a lungi is worn: seen from above it fills the bottom of the frame, its waist edge where the hands work
  if (spec.kind === "lungi") return { x: 540, y: FP_H - 40, scale: Number.isFinite(spec.scale) ? (spec.scale as number) : 1.15 };
  const slot = SLOTS[Math.max(0, index) % SLOTS.length];
  const x = Number.isFinite(spec.x) ? Math.max(60, Math.min(FP_W - 60, spec.x as number)) : slot.x;
  const y = Number.isFinite(spec.y) ? Math.max(TABLE_Y + 40, Math.min(FP_H + 80, spec.y as number)) : slot.y;
  const scale = (Number.isFinite(spec.scale) ? Math.max(0.3, Math.min(2.5, spec.scale as number)) : 1) * persp(y);
  return { x, y, scale };
}

/** A socket by name on a prop; `id.socket` names are split by the caller. Unknown names fall back to the hold socket. */
export function socketOf(kind: FpPropKind, name?: string): FpSocket {
  const def = PROP_DEFS[kind];
  return (name && def.sockets[name]) || def.sockets[def.hold] || { x: 0, y: -def.h / 2, grip: "relaxed" };
}
