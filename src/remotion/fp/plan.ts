import { handFrame, handShape, handToWorld, readHandKind, type HandKind } from "../character/hands";
import { hash32 } from "../stage/seed";
import { expandCloth } from "./cloth";
import { readLook } from "./look";
import { PROP_DEFS, familyOf, placeOf, readPropKind, socketOf, type Family, type PropDef } from "./props";
import { FP_H, FP_VERBS, FP_W, type FpCard, type FpCutaway, type FpKey, type FpLook, type FpPropKind, type FpResult, type FpScene, type FpSide, type FpVerb, type P } from "./types";

/**
 * The first-person PLANNER and SOLVER (A13). `planFp(scene)` reads a scene leniently into a plan with every time in
 * seconds and every hand assigned; `fpFrame(plan, sec)` says where both hands are, what shape they make, where every
 * prop is and what state it is in at one moment. Both are pure, so the checks run without a browser and a frame
 * never depends on the frames before it (Remotion renders frames in any order).
 *
 * How a key plays: REACH (the hand travels from where it was; if the verb needs a tool it first goes to the tool and
 * takes it), ACT (the verb's own motion, driven by the sockets of the props it uses) and, for a tool that is not
 * used again next, BACK (the tool is laid down where it came from). Between keys a hand holds still; after a long
 * gap or the last key an empty hand drops out of frame to rest.
 */

// ───────────── verbs ─────────────
/** Who does what in a verb: the main hand, and what the other hand does (null = free). */
type VerbDef = {
  /** the other hand is busy too (steadies, holds the thing being worked) */
  both: boolean;
  /** the tool the main hand carries (the key's `with`); kinds it may be, the first found is the default */
  tool?: FpPropKind[];
  /** the off hand carries the `on` prop (a phone to swipe, a potato to peel) */
  offCarries?: boolean;
  /** the main hand carries the `on` prop (pick up) */
  mainCarries?: boolean;
  /** kinds the `on` prop may be, the first found is the default */
  on?: FpPropKind[];
  /** a default length (seconds) when the key gives none */
  dur: number;
  /** repeats (knocks, chops, strokes) when the key gives no `n` */
  n?: number;
  /** sound names (the sound kit's foley names) and when in the act they land (0..1 of each repeat) */
  sfx?: string;
  says: string;
};

export const VERBS: Record<FpVerb, VerbDef> = {
  pick_up: { both: false, mainCarries: true, on: ["cup", "tea_glass", "phone", "book", "pen", "money", "spoon"], dur: 1.2, sfx: "pickup", says: "reach, close round the hold socket, lift" },
  put_down: { both: false, mainCarries: true, dur: 1, sfx: "set_down", says: "carry to a spot and let go" },
  pour: { both: false, tool: ["kettle", "jug", "hari", "tea_glass", "spoon"], on: ["cup", "tea_glass", "hari"], dur: 2.4, sfx: "pour", says: "tilt a vessel over another, a stream fills it" },
  stir: { both: false, tool: ["spoon"], on: ["hari", "cup", "tea_glass"], dur: 2, n: 3, sfx: "stir", says: "a spoon circles inside a pot" },
  cut: { both: true, tool: ["knife"], on: ["potato"], dur: 2.4, n: 4, sfx: "chop", says: "the off hand claws the vegetable, the knife chops slices off" },
  write: { both: true, tool: ["pen"], on: ["notebook", "slate", "book"], dur: 2.6, sfx: "pen_scratch", says: "the off hand steadies the page, the pen writes the text" },
  type: { both: true, on: ["laptop"], dur: 2, n: 10, sfx: "keys", says: "both hands tap the keyboard, lines appear on the screen" },
  swipe: { both: true, offCarries: true, on: ["phone"], dur: 2.2, n: 2, sfx: "swipe", says: "the off hand holds the phone up, the index swipes the screen" },
  open_door: { both: false, on: ["door"], dur: 2, sfx: "door_creak", says: "turn the handle down, the door swings away" },
  open_box: { both: true, on: ["box", "trunk"], dur: 1.8, sfx: "lid", says: "both hands lift the lid back" },
  knock: { both: false, on: ["door"], dur: 1.4, n: 3, sfx: "knock", says: "a fist raps the door" },
  wave: { both: false, dur: 1.6, says: "an open hand waves" },
  point: { both: false, dur: 1.2, says: "the index points at a thing" },
  count_money: { both: true, on: ["money"], dur: 2.4, n: 5, sfx: "note_flick", says: "the off hand holds the notes, the thumb flicks them off one by one" },
  tie: { both: true, on: ["gamchha", "lungi", "saree", "shirt"], dur: 2.4, n: 2, sfx: "rustle", says: "both ends meet, loop round each other, pull tight" },
  fold: { both: true, on: ["shirt", "gamchha", "paper", "saree", "lungi"], dur: 1.6, sfx: "rustle", says: "lift the near edge and lay it over the far one" },
  wash: { both: true, on: ["basin"], dur: 2.2, n: 3, sfx: "splash", says: "both hands rub in the water" },
  peel: { both: true, tool: ["peeler", "knife"], offCarries: true, on: ["potato"], dur: 2.6, n: 3, sfx: "peel", says: "the off hand turns the potato, the peeler strips it" },
  press: { both: false, on: ["button", "phone", "laptop"], dur: 1, sfx: "click", says: "the index presses a button; it lights" },
  turn_page: { both: true, on: ["book", "notebook"], dur: 1.4, sfx: "page", says: "the off hand rests on the left page, the right lifts a page over" },
  wipe: { both: false, tool: ["gamchha"], on: ["board", "slate", "box", "trunk"], dur: 2.2, n: 3, sfx: "wipe", says: "a bunched cloth wipes a surface clean (the smear beat)" },
};

const ALIAS: Record<string, FpVerb> = {
  pickup: "pick_up", take: "pick_up", grab: "pick_up", lift: "pick_up", hold: "pick_up", putdown: "put_down", place: "put_down", drop: "put_down", set: "put_down",
  fill: "pour", mix: "stir", chop: "cut", slice: "cut", scribble: "write", sign: "write", keyboard: "type", scroll: "swipe", open: "open_door",
  unbox: "open_box", rap: "knock", hello: "wave", bye: "wave", show: "point", count: "count_money", knot: "tie", tie_tie: "tie", wrap: "tie", fold_clothes: "fold",
  rinse: "wash", scrub: "wash", flip: "turn_page", page: "turn_page", push: "press", click: "press", tap: "press", clean: "wipe", rub: "wipe", smear: "wipe",
  "ঢালা": "pour", "নাড়া": "stir", "কাটা": "cut", "লেখা": "write", "ধোয়া": "wash", "মোছা": "wipe", "ভাঁজ": "fold", "গিঁট": "tie",
};
export function readVerb(raw: unknown): FpVerb | null {
  const w = typeof raw === "string" ? raw.trim().toLowerCase().replace(/[\s-]+/g, "_") : "";
  if ((FP_VERBS as readonly string[]).includes(w)) return w as FpVerb;
  return ALIAS[w] ?? ALIAS[w.replace(/_/g, "")] ?? null;
}

// ───────────── the plan ─────────────
export type PlacedProp = {
  id: string; kind: FpPropKind; def: PropDef; fam: Family;
  x: number; y: number; scale: number;
  from: number; until: number;
  state0: PropState;
};
export type PropState = {
  level: number; liquid: string; open: number; page: number; turn: number; slices: number; peel: number;
  ink: number; text: string; fold: number; knot: number; wiped: number; scroll: number; count: number;
  on: number; wet: number; pressed: number; handle: number; lines: number;
  /** a spill or chalk dust a wipe cleans off (0 clean .. 1 dirty) */
  dirty: number;
};
export type PlannedKey = FpKey & {
  i: number; t0: number; t1: number; ta: number; tb: number;
  main: FpSide; off: FpSide | null;
  /** prop ids (or null): what it acts on, the tool, where it goes */
  onId: string | null; onSock?: string; toolId: string | null; toId: string | null;
  /** the main hand fetches the tool during REACH / lays it down during BACK */
  grab: boolean; back: boolean;
  n: number;
  /** a cover beat over this key (cloth): the solver quantises motion on a loop, the layer smears or cuts away */
  loopFrames?: number;
};
export type Cover = { t0: number; t1: number; kind: "smear" | "loop" | "cutaway"; loopFrames?: number; text?: string };
export type FpPlan = {
  sec: number; seed: number; lang: "bn" | "en"; surface: NonNullable<FpScene["surface"]>; look: FpLook;
  props: PlacedProp[]; keys: PlannedKey[];
  cards: FpCard[]; results: FpResult[]; cutaways: FpCutaway[]; covers: Cover[];
  sfx: { t: number; name: string }[];
  notes: string[];
};

const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const t01 = (v: unknown, d: number) => clamp(fin(v, d), 0, 1);

export const BASE_STATE: PropState = { level: 0, liquid: "#9fc9dc", open: 0, page: 0, turn: 0, slices: 0, peel: 0, ink: 0, text: "", fold: 0, knot: 0, wiped: 0, scroll: 0, count: 0, on: 0, wet: 0, pressed: 0, handle: 0, lines: 0, dirty: 0 };
/** liquid colours by name */
export const LIQUIDS: Record<string, string> = { water: "#9fc9dc", tea: "#8a4a1f", milk: "#f4efe4", milk_tea: "#c08a5a", leaves: "#4a2a14", lassi: "#f2ead2", juice: "#f2a33a", dal: "#e0b440" };
const liquidOf = (v: unknown, d: string) => (typeof v === "string" ? LIQUIDS[v] ?? (/^#[0-9a-f]{6}$/i.test(v) ? v : d) : d);

function readState(raw: unknown, kind: FpPropKind): PropState {
  const s = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const st: PropState = { ...BASE_STATE };
  for (const k of ["level", "open", "page", "turn", "slices", "peel", "ink", "fold", "knot", "wiped", "scroll", "count", "on", "wet", "pressed", "handle", "lines", "dirty"] as const) {
    if (typeof s[k] === "number" && Number.isFinite(s[k])) st[k] = clamp(s[k] as number, 0, 99);
  }
  // a kettle or jug with nothing said is full of what it is for; a cup starts empty
  if (s.level === undefined && (kind === "kettle" || kind === "jug")) st.level = 0.8;
  // a spoon the scene loads (tea leaves, sugar) starts full
  if (s.level === undefined && kind === "spoon" && s.liquid !== undefined) st.level = 1;
  st.liquid = liquidOf(s.liquid, kind === "jug" ? LIQUIDS.milk : kind === "spoon" ? LIQUIDS.leaves : LIQUIDS.water);
  if (typeof s.text === "string") st.text = s.text.slice(0, 40);
  return st;
}

/**
 * A scene (as the director, a recipe or the cloth planner wrote it) into a plan. Never throws: unknown verbs and
 * props are dropped with a note, missing props a verb needs are added at a free spot, keys are clamped into the
 * shot and a hand is never asked to do two things at once (the later key waits).
 */
export function planFp(scene: Partial<FpScene> | null | undefined): FpPlan {
  const sc0 = scene && typeof scene === "object" ? scene : {};
  // cloth actions become ordinary keys and cover beats first (cloth.ts), so the rest of the planner sees one list
  const ex = Array.isArray(sc0.cloth) && sc0.cloth.length ? expandCloth(sc0, { age: sc0.povAge }) : null;
  const sc: Partial<FpScene> = ex
    ? { ...sc0, props: [...(Array.isArray(sc0.props) ? sc0.props : []), ...ex.props], keys: [...(Array.isArray(sc0.keys) ? sc0.keys : []), ...ex.keys], covers: [...(Array.isArray(sc0.covers) ? sc0.covers : []), ...ex.covers] }
    : sc0;
  const sec = clamp(fin(sc.sec, 4), 0.5, 120);
  const seed = fin(sc.seed, 1) >>> 0;
  const notes: string[] = ex ? [...ex.notes] : [];
  const surface = (["table", "floor", "door", "lap"] as const).includes(sc.surface as never) ? (sc.surface as FpPlan["surface"]) : "table";
  const props: PlacedProp[] = [];
  const seen = new Set<string>();
  const addProp = (raw: unknown): PlacedProp | null => {
    const p = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
    const kind = readPropKind(p.kind);
    if (!kind) { notes.push(`a prop of unknown kind "${String(p.kind)}" was left out`); return null; }
    let id = typeof p.id === "string" && p.id.trim() ? p.id.trim().slice(0, 32) : kind;
    while (seen.has(id)) id = `${id}_`;
    seen.add(id);
    const spec = { ...(p as object), id, kind } as Parameters<typeof placeOf>[0];
    const at = placeOf(spec, props.length);
    const placed: PlacedProp = {
      id, kind, def: PROP_DEFS[kind], fam: familyOf(kind, seed, id, typeof p.variant === "number" ? p.variant : undefined),
      ...at, from: t01(p.from, 0) * sec, until: t01(p.until, 1) * sec, state0: readState(p.state, kind),
    };
    props.push(placed);
    return placed;
  };
  for (const raw of Array.isArray(sc.props) ? sc.props.slice(0, 16) : []) addProp(raw);

  const findProp = (ref: unknown, kinds?: FpPropKind[]): { prop: PlacedProp | null; sock?: string } => {
    if (typeof ref === "string" && ref.trim()) {
      const [id, sock] = ref.trim().split(".", 2);
      const full = props.find((p) => p.id === ref.trim());
      if (full) return { prop: full };
      const hit = props.find((p) => p.id === id);
      if (hit) return { prop: hit, sock: sock && hit.def.sockets[sock] ? sock : sock && hit.def.sockets[`${sock}`] ? sock : undefined };
      const byKind = readPropKind(id);
      const k = byKind ? props.find((p) => p.kind === byKind) : undefined;
      if (k) return { prop: k, sock };
    }
    if (kinds) for (const kd of kinds) { const k = props.find((p) => p.kind === kd); if (k) return { prop: k }; }
    return { prop: null };
  };

  // keys: read, default, sort, and give each a main and an off hand
  const raws = (Array.isArray(sc.keys) ? sc.keys : []).slice(0, 40).map((k, i) => ({ k: (k && typeof k === "object" ? k : {}) as Record<string, unknown>, i }));
  const keys: PlannedKey[] = [];
  const busy: Record<FpSide, number> = { L: 0, R: 0 };
  const sorted = raws.map(({ k, i }) => ({ k, i, t: t01(k.t ?? k.at, 0) })).sort((a, b) => a.t - b.t || a.i - b.i);
  for (const { k, i, t } of sorted) {
    const verb = readVerb(k.verb);
    if (!verb) { notes.push(`key ${i}: unknown verb "${String(k.verb)}" left out`); continue; }
    const vd = VERBS[verb];
    const hand = k.hand === "L" || k.hand === "l" || k.hand === "left" ? "L" : k.hand === "both" ? "both" : "R";
    const main: FpSide = hand === "L" ? "L" : "R";
    const off: FpSide | null = vd.both || hand === "both" ? (main === "R" ? "L" : "R") : null;
    let { prop: on, sock } = findProp(k.on, vd.on);
    if (!on && vd.on && verb !== "point") {
      on = addProp({ kind: vd.on[0], id: vd.on[0] });
      if (on) notes.push(`key ${i}: ${verb} needed a ${on.kind}; one was put on the table`);
    }
    let tool: PlacedProp | null = null;
    if (vd.tool) {
      tool = findProp(k.with, vd.tool).prop;
      if (tool && on && tool.id === on.id) tool = props.find((p) => p !== on && vd.tool!.includes(p.kind)) ?? null;
      if (!tool) { tool = addProp({ kind: vd.tool[0], id: vd.tool[0] }); if (tool) notes.push(`key ${i}: ${verb} needed a ${tool.kind}; one was put on the table`); }
    }
    const to = verb === "put_down" ? findProp(k.to).prop : verb === "pour" ? on : null;
    // pour: `on` is where it goes in; a pour whose `on` is the vessel itself is read the other way round
    let t0 = t * sec;
    let d = clamp(fin(k.d, vd.dur / sec), 0.02, 1) * sec;
    // a hand that is still busy makes the key wait, and the key is clipped to the shot
    const start = Math.max(t0, busy[main], off ? busy[off] : 0);
    if (start > t0 + 1e-6) notes.push(`key ${i} (${verb}) waits ${(start - t0).toFixed(2)} s for a busy hand`);
    t0 = start;
    if (t0 >= sec - 0.1) { notes.push(`key ${i} (${verb}) did not fit in the shot`); continue; }
    d = Math.min(d, sec - t0);
    const reach = clamp(d * 0.3, 0.15, 0.6);
    const n = Math.round(clamp(fin(k.n, vd.n ?? 1), 1, 12));
    const pk: PlannedKey = {
      t: t0 / sec, d: d / sec, verb, hand, on: typeof k.on === "string" ? k.on : undefined, with: typeof k.with === "string" ? k.with : undefined,
      to: typeof k.to === "string" ? k.to : undefined, text: typeof k.text === "string" ? k.text.slice(0, 40) : undefined,
      i, t0, t1: t0 + d, ta: t0 + reach, tb: t0 + d, main, off, onId: on?.id ?? null, onSock: sock, toolId: tool?.id ?? null, toId: to?.id ?? null,
      grab: !!tool, back: !!tool, n,
    };
    keys.push(pk);
    busy[main] = pk.t1;
    if (off) busy[off] = pk.t1;
  }
  // a surface that is wiped starts dirty unless the scene said how dirty
  for (const k of keys) if (k.verb === "wipe" && k.onId) { const o = props.find((p) => p.id === k.onId); if (o && !o.state0.dirty) o.state0.dirty = 1; }
  // a tool used again straight away by the same hand is kept in it: no laying down, no fetching
  for (let j = 0; j < keys.length; j++) {
    const k = keys[j];
    if (!k.toolId) continue;
    const next = keys.slice(j + 1).find((o) => o.main === k.main || o.off === k.main);
    if (next && next.toolId === k.toolId && next.main === k.main && next.t0 - k.t1 < 0.8) { k.back = false; next.grab = false; }
    const prev = keys.slice(0, j).reverse().find((o) => o.main === k.main || o.off === k.main);
    if (prev && prev.toolId === k.toolId && prev.main === k.main && !prev.back) k.grab = false;
  }
  for (const k of keys) if (k.back) k.tb = k.t1 - clamp((k.t1 - k.t0) * 0.2, 0.12, 0.45);

  // tutorial furniture and cover beats, in seconds
  const span = <T extends { t0: number; t1: number }>(list: unknown, map: (o: Record<string, unknown>) => Omit<T, "t0" | "t1"> | null): T[] =>
    (Array.isArray(list) ? list : []).slice(0, 24).flatMap((o) => {
      const r = o && typeof o === "object" ? (o as Record<string, unknown>) : null;
      if (!r) return [];
      const m = map(r);
      if (!m) return [];
      const a = t01(r.t0, 0) * sec, b = t01(r.t1, 0) * sec;
      return b > a ? [{ ...m, t0: a, t1: b } as T] : [];
    });
  const cards = span<FpCard>(sc.cards, (r) => ({ n: Math.round(fin(r.n, 1)), of: Math.round(fin(r.of, 1)), text: String(r.text ?? "").slice(0, 60) }));
  const results = span<FpResult>(sc.results, (r) => ({ on: String(r.on ?? ""), text: String(r.text ?? "").slice(0, 40) }));
  const cutaways = span<FpCutaway>(sc.cutaways, (r) => ({ text: String(r.text ?? "").slice(0, 60) }));
  const covers = span<Cover>(sc.covers, (r) => {
    const kind = r.kind === "loop" || r.kind === "cutaway" || r.kind === "smear" ? r.kind : null;
    if (!kind) return null;
    return { kind, loopFrames: Math.round(clamp(fin(r.loopFrames, 8), 6, 12)), text: typeof r.text === "string" ? r.text.slice(0, 60) : undefined };
  });
  for (const c of covers) if (c.kind === "loop") for (const k of keys) if (k.t0 < c.t1 && k.t1 > c.t0) k.loopFrames = c.loopFrames;

  const sfx: FpPlan["sfx"] = [];
  for (const k of keys) {
    const name = VERBS[k.verb].sfx;
    if (!name) continue;
    if (k.n > 1) for (let r = 0; r < k.n; r++) sfx.push({ t: k.ta + ((r + 0.5) / k.n) * (k.tb - k.ta), name });
    else sfx.push({ t: k.verb === "pick_up" || k.verb === "press" ? k.ta + (k.tb - k.ta) * 0.4 : k.ta, name });
  }
  return { sec, seed, lang: sc.lang === "en" ? "en" : "bn", surface, look: readLook(sc.look), props, keys, cards, results, cutaways, covers, sfx: sfx.sort((a, b) => a.t - b.t), notes };
}

// ───────────── the solver ─────────────
export type HandPose = {
  /** where the anchor (the grip point, or the fingertip for a pointing verb) is, frame px */
  g: P;
  anchor: "grip" | "tip";
  kind: HandKind; curl: number;
  /** extra wrist turn off the forearm line, degrees */
  roll: number;
  /** a hand moved towards or away from the camera (bigger when lifted close) */
  zoom: number;
  /** the held tool's angle and size multiplier */
  toolRot: number; toolZoom: number;
  /** the shape waves by itself (wave, beckon) */
  wiggle: boolean;
};
export type HandNow = HandPose & { side: FpSide; visible: boolean; holding: string | null; smear: number };
export type PropNow = { id: string; kind: FpPropKind; fam: Family; def: PropDef; x: number; y: number; scale: number; rot: number; flip: boolean; state: PropState; visible: boolean; heldBy: FpSide | null; holdSock: string | null };
export type Stream = { from: P; to: P; color: string; width: number; bits: boolean };
export type FpFrame = {
  sec: number;
  hands: Record<FpSide, HandNow>;
  props: PropNow[];
  streams: Stream[];
  card: FpCard | null; result: FpResult | null; cutaway: { text: string } | null;
  cover: Cover | null;
  /** an FP head bob and the result shot's push-in */
  cam: { zoom: number; cx: number; cy: number; bx: number; by: number };
  /** the main hand's active key (for the layer's extras: the counter, the written text) */
  active: PlannedKey[];
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpP = (a: P, b: P, t: number): P => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
const ease = (t: number) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const rot = (p: P, deg: number): P => { const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return { x: p.x * c - p.y * s, y: p.x * s + p.y * c }; };
const add = (a: P, b: P): P => ({ x: a.x + b.x, y: a.y + b.y });
const mul = (a: P, k: number): P => ({ x: a.x * k, y: a.y * k });

/** The pose a hand rests in, out of the way below the frame (a little of the knuckles shows only when moving). */
export function restPose(side: FpSide): HandPose {
  return { g: { x: side === "R" ? 860 : 220, y: FP_H + 240 }, anchor: "grip", kind: "relaxed", curl: 0, roll: 0, zoom: 1, toolRot: 0, toolZoom: 1, wiggle: false };
}
const pose = (g: P, kind: string, more: Partial<HandPose> = {}): HandPose => ({ g, anchor: "grip", kind: readHandKind(kind), curl: 0, roll: 0, zoom: 1, toolRot: 0, toolZoom: 1, wiggle: false, ...more });

/** A prop's socket in the frame (its free place, not where a hand has carried it). */
function sockAt(p: PlacedProp, name: string | undefined, state?: PropState, flip = false): P {
  const s = socketOf(p.kind, name);
  let local: P = { x: flip ? -s.x : s.x, y: s.y };
  // sockets that move with the prop's state: a door handle swings with the door, a lid rises
  if (p.kind === "door" && state) local = { x: lerp(-330, local.x, Math.cos((state.open * 72 * Math.PI) / 180)), y: local.y };
  if ((p.kind === "box" || p.kind === "trunk") && state && name?.startsWith("lid")) local = { x: local.x * (1 - 0.1 * state.open), y: local.y - 150 * state.open };
  return add({ x: p.x, y: p.y }, mul(local, p.scale));
}

/** The pose of the main hand on a tool lying where it rests (taking it, laying it back). */
function toolRestPose(tool: PlacedProp, side: FpSide): HandPose {
  const s = socketOf(tool.kind, tool.def.hold);
  const r = tool.def.rest ?? 0;
  const g = add({ x: tool.x, y: tool.y }, mul(rot({ x: side === "L" ? -s.x : s.x, y: s.y }, side === "L" ? -r : r), tool.scale));
  return pose(g, s.grip, { toolRot: r, roll: (s.lean ?? 0) * (side === "L" ? -1 : 1) });
}

/** Where the main hand must be for a held tool's working point (spout, tip, bowl) to sit at `at`, given its angle. */
function holdFor(tool: PlacedProp, work: P, at: P, angle: number, sgn = 1, zoom = 1): P {
  const h = socketOf(tool.kind, tool.def.hold);
  // a tool in the left hand is drawn mirrored, so its local x runs the other way
  return add(at, mul(rot({ x: (h.x - work.x) * sgn, y: h.y - work.y }, angle), tool.scale * zoom));
}

/** half the drawn width of a cloth or paper in a fold state (where the hands take its near corners) */
function clothHalf(kind: FpPropKind, fold: number): number {
  const f = Math.max(0, Math.min(6, Math.floor(fin(fold, 0))));
  if (kind === "shirt") return [215, 120, 120, 80][Math.min(3, f)];
  if (kind === "paper") return [170, 170, 170, 175, 120, 120, 170][f];
  if (kind === "gamchha") return f > 2 ? 100 : 180;
  if (kind === "saree") return 230;
  return PROP_DEFS[kind].w * 0.42;
}

/** A repeat's progress: which repeat (0..n-1) and how far through it (0..1). */
const rep = (p: number, n: number) => { const x = clamp(p, 0, 0.9999) * n; return { i: Math.floor(x), u: x - Math.floor(x) }; };
/** 0 → 1 → 0 over a repeat (a chop, a knock) */
const tri = (u: number) => (u < 0.5 ? u * 2 : 2 - u * 2);

type Ctx = { k: PlannedKey; on: PlacedProp | null; tool: PlacedProp | null; to: PlacedProp | null; st: (id: string | null) => PropState };

/**
 * The verb's own motion: the main and the off hand's pose at `p` (0..1) through the ACT. Driven by the props'
 * sockets, so a cup moved across the table is still poured into, and every pose is finite whatever the input.
 */
function actPoses(c: Ctx, p: number): { main: HandPose; off: HandPose | null } {
  const { k, on, tool } = c;
  const L = k.main === "L";
  const sgn = L ? -1 : 1;
  const centre: P = { x: 540, y: 1150 };
  const onSock = (name?: string) => (on ? sockAt(on, name ?? k.onSock, c.st(on.id)) : centre);
  switch (k.verb) {
    case "pick_up": {
      const s = on ? socketOf(on.kind, k.onSock ?? on.def.hold) : { grip: "grip_cylinder", lean: 0 };
      const at = onSock(k.onSock ?? on?.def.hold);
      const e = ease(p);
      return { main: pose({ x: lerp(at.x, lerp(at.x, 540, 0.25), e), y: at.y - 260 * e }, s.grip, { zoom: 1 + 0.12 * e, roll: (s.lean ?? 0) * sgn, toolRot: lerp(on?.def.rest ?? 0, 0, e) }), off: null };
    }
    case "put_down": {
      const target = c.to ? sockAt(c.to, c.to.kind === "board" ? "top" : undefined) : on ? { x: on.x, y: on.y } : centre;
      const s = on ? socketOf(on.kind, on.def.hold) : { x: 0, y: 0, grip: "grip_cylinder", lean: 0 };
      const sc = on ? on.scale : 1;
      const g = { x: target.x + s.x * sc * sgn, y: target.y + s.y * sc };
      const e = ease(p);
      return { main: pose({ x: g.x, y: g.y - 200 * (1 - e) }, s.grip, { zoom: 1 + 0.12 * (1 - e), roll: (s.lean ?? 0) * sgn }), off: null };
    }
    case "pour": {
      if (!tool) return { main: pose(onSock("rim"), "point", { anchor: "tip" }), off: null };
      const rim = on ? sockAt(on, on.kind === "hari" ? "rim" : "rim") : centre;
      const up = 0.18, down = 0.82;
      const tilt = (p < up ? ease(p / up) : p > down ? 1 - ease((p - down) / (1 - down)) : 1) * (tool.kind === "spoon" ? 85 : 62);
      const angle = -tilt * sgn + (tool.kind === "spoon" ? 0 : 0);
      const spout = tool.def.spout ?? { x: 0, y: -tool.def.h };
      const at = { x: rim.x + 10 * sgn, y: rim.y - (tool.kind === "spoon" ? 40 : 90) * (on ? on.scale : 1) };
      const g = holdFor(tool, spout, at, angle, sgn);
      const hs = socketOf(tool.kind, tool.def.hold);
      return { main: pose(g, hs.grip, { toolRot: angle, roll: (hs.lean ?? 0) * sgn + angle * 0.5 }), off: null };
    }
    case "stir": {
      const inside = on ? sockAt(on, "inside") : centre;
      const sc = on ? on.scale : 1;
      const a = p * Math.PI * 2 * k.n;
      const bowl = { x: inside.x + Math.cos(a) * 46 * sc, y: inside.y + 8 * sc + Math.sin(a) * 14 * sc };
      const angle = (14 + Math.cos(a) * 6) * sgn;
      const g = tool ? holdFor(tool, { x: 0, y: -10 }, bowl, angle, sgn) : bowl;
      return { main: pose(g, "grip_cylinder", { toolRot: angle, roll: 8 * sgn }), off: null };
    }
    case "cut": {
      const sc = on ? on.scale : 1;
      const base = on ? { x: on.x, y: on.y } : centre;
      const w = (on?.def.w ?? 140) * sc;
      const { i, u } = rep(p, k.n);
      const lift = tri(u);
      // the knife works from the far end towards the claw; slices fall away to the right
      const x = base.x + w * 0.38 * sgn - ((i + ease(Math.min(1, u * 2))) / (k.n + 1)) * w * 0.7 * sgn;
      const edge = { x, y: base.y - 30 * sc - lift * 80 * sc };
      const angle = 90 * sgn - 8 * sgn * lift;
      const g = tool ? holdFor(tool, { x: -60, y: 0 }, edge, angle, sgn) : edge;
      const claw = { x: x - 120 * sc * sgn, y: base.y - 40 * sc };
      return { main: pose(g, "grip_cylinder", { toolRot: angle, roll: 0 }), off: pose(claw, "claw", { roll: -20 * sgn, zoom: 0.95 }) };
    }
    case "write": {
      const page = onSock("page");
      const sc = on ? on.scale : 1;
      const lines = 2, lw = 300 * sc;
      const { i, u } = rep(p, lines);
      const tip = { x: page.x - lw * 0.45 + u * lw, y: page.y + i * 70 * sc + Math.sin(p * 90) * 7 * sc };
      const angle = 28 * sgn;
      const g = tool ? holdFor(tool, { x: 0, y: 0 }, tip, angle, sgn) : tip;
      const edge = onSock("edge");
      return { main: pose(g, "writing", { toolRot: angle, roll: 14 * sgn }), off: pose(edge, "grip_flat", { roll: -18 * sgn, zoom: 0.95 }) };
    }
    case "type": {
      const kl = onSock("keysL"), kr = onSock("keysR");
      const tapR = Math.max(0, Math.sin(p * Math.PI * 2 * k.n)) ** 3, tapL = Math.max(0, Math.sin(p * Math.PI * 2 * k.n + 2)) ** 3;
      return {
        main: pose({ x: (L ? kl : kr).x + Math.sin(p * 13) * 14, y: (L ? kl : kr).y + tapR * 10 }, "relaxed", { curl: 0.15 + tapR * 0.3, roll: -10 * sgn }),
        off: pose({ x: (L ? kr : kl).x + Math.sin(p * 11 + 1) * 14, y: (L ? kr : kl).y + tapL * 10 }, "relaxed", { curl: 0.15 + tapL * 0.3, roll: 10 * sgn }),
      };
    }
    case "swipe": {
      // the phone comes up close in the off hand; the main index swipes up its screen
      const held: P = { x: 470, y: 1180 };
      const sc = on ? on.scale * 1.5 : 1.5;
      const { u } = rep(p, k.n);
      const stroke = u < 0.6 ? ease(u / 0.6) : 1 - ease((u - 0.6) / 0.4);
      const touching = u < 0.6;
      const screen = { x: held.x, y: held.y - 90 * sc };
      const tip = { x: screen.x + 18, y: screen.y + 90 * sc - stroke * 170 * sc };
      return {
        main: pose({ x: tip.x + (touching ? 0 : 30), y: tip.y }, "point", { anchor: "tip", roll: -24 * sgn, zoom: touching ? 1 : 1.05 }),
        // the palm is behind the phone (drawn under it), so only the hand's edges show round the case
        off: pose(held, "grip_flat", { toolRot: -6 * sgn, toolZoom: 1.5, roll: -8 * sgn }),
      };
    }
    case "open_door": {
      const turn = ease(p / 0.3);
      const h = onSock("handle");
      return { main: pose({ x: h.x, y: h.y + turn * 26 }, "grip_cylinder", { roll: 25 * turn * sgn + 85 * sgn, zoom: 1 - 0.25 * ease((p - 0.3) / 0.7) }), off: null };
    }
    case "knock": {
      const panel = onSock("panel");
      const { u } = rep(p, k.n);
      const hit = 1 - tri(u);
      return { main: pose({ x: panel.x, y: panel.y + 160 }, "fist", { roll: 70 * sgn, zoom: 1.08 - 0.14 * hit }), off: null };
    }
    case "open_box": {
      const a = onSock("lid.r"), b = onSock("lid.l");
      // the fingers point in over the lid from each side, the way a heavy lid is lifted
      return { main: pose(L ? b : a, "grip_flat", { roll: -62 * sgn }), off: pose(L ? a : b, "grip_flat", { roll: 62 * sgn }) };
    }
    case "wave": {
      return { main: pose({ x: 540 + 150 * sgn, y: 1050 }, "wave", { wiggle: true, roll: 0, zoom: 1.05 }), off: null };
    }
    case "point": {
      const at = on ? onSock() : { x: 540, y: 900 };
      const pulse = Math.sin(p * Math.PI * 4) * 12;
      return { main: pose({ x: at.x + 40 * sgn, y: at.y + 60 + pulse }, "point", { anchor: "tip", roll: 0 }), off: null };
    }
    case "count_money": {
      const stack = onSock("stack"), top = onSock("top");
      const { u } = rep(p, k.n);
      const flick = u < 0.55 ? ease(u / 0.55) : 1 - ease((u - 0.55) / 0.45);
      return {
        main: pose({ x: top.x + flick * 150 * sgn, y: top.y - flick * 30 }, "pinch", { roll: -30 * sgn + flick * 20 * sgn }),
        off: pose(stack, "grip_flat", { roll: -12 * sgn }),
      };
    }
    case "tie": {
      const l = on ? sockAt(on, on.kind === "lungi" || on.kind === "saree" ? "edge.l" : "corner.l") : { x: 360, y: 1300 };
      const r = on ? sockAt(on, on.kind === "lungi" || on.kind === "saree" ? "edge.r" : "corner.r") : { x: 720, y: 1300 };
      const mid = { x: (l.x + r.x) / 2, y: Math.min(l.y, r.y) - 60 };
      const meet = ease(p / 0.3), apart = ease((p - 0.78) / 0.22);
      const loop = clamp((p - 0.3) / 0.48, 0, 1);
      const a = loop * Math.PI * 2 * k.n;
      const orbit = loop > 0 && loop < 1 ? { x: Math.cos(a) * 50, y: Math.sin(a) * 30 } : { x: 0, y: 0 };
      const R0 = lerpP(L ? l : r, { x: mid.x + 45 * sgn, y: mid.y }, meet);
      const L0 = lerpP(L ? r : l, { x: mid.x - 45 * sgn, y: mid.y }, meet);
      return {
        main: pose(add(add(R0, orbit), { x: 160 * apart * sgn, y: 20 * apart }), "fist", { roll: -40 * sgn }),
        off: pose(add(add(L0, mul(orbit, -1)), { x: -160 * apart * sgn, y: 20 * apart }), "fist", { roll: 40 * sgn }),
      };
    }
    case "fold": {
      if (on?.kind === "lungi") {
        // a lungi is wrapped across: the main hand carries its edge over to the other side, the off hand holds
        const er = sockAt(on, L ? "edge.l" : "edge.r"), el = sockAt(on, L ? "edge.r" : "edge.l");
        const e = ease(p);
        return { main: pose({ x: lerp(er.x, 540 - 120 * sgn, e), y: er.y - Math.sin(e * Math.PI) * 70 }, "grip_cylinder", { roll: -30 * sgn }), off: pose(el, "grip_cylinder", { roll: 30 * sgn }) };
      }
      // the near corners of the cloth as it is drawn NOW (a shirt with its sleeves in is narrower)
      const half = on ? clothHalf(on.kind, c.st(on.id).fold) * on.scale : 180;
      const base = on ? sockAt(on, "corner.l" in on.def.sockets ? "corner.l" : "edge.l") : { x: 360, y: 1400 };
      // a spread shirt is taken by its sleeves (folded in first), anything else by its near corners
      const yy = on?.kind === "shirt" && Math.floor(c.st(on.id).fold) === 0 ? on.y - 235 * on.scale : base.y;
      const l = { x: (on ? on.x : 540) - half, y: yy }, r = { x: (on ? on.x : 540) + half, y: yy };
      const h = (on ? on.def.h * on.scale : 300) * 0.5;
      const e = ease(p);
      const lift = Math.sin(e * Math.PI) * 90;
      const dy = -h * e * (on?.kind === "paper" ? 0.8 : 1);
      return {
        main: pose({ x: (L ? l : r).x - 20 * e * sgn, y: (L ? l : r).y + dy - lift }, "pinch", { zoom: 1 + 0.15 * Math.sin(e * Math.PI), roll: 10 * sgn }),
        off: pose({ x: (L ? r : l).x + 20 * e * sgn, y: (L ? r : l).y + dy - lift }, "pinch", { zoom: 1 + 0.15 * Math.sin(e * Math.PI), roll: -10 * sgn }),
      };
    }
    case "wash": {
      const ins = onSock("inside");
      const a = p * Math.PI * 2 * k.n;
      return {
        main: pose({ x: ins.x + 70 * sgn + Math.cos(a) * 40, y: ins.y + 10 + Math.sin(a) * 18 }, "relaxed", { roll: -30 * sgn, curl: 0.1 }),
        off: pose({ x: ins.x - 70 * sgn - Math.cos(a) * 40, y: ins.y + 10 - Math.sin(a) * 18 }, "relaxed", { roll: 30 * sgn, curl: 0.1 }),
      };
    }
    case "peel": {
      const held: P = { x: 540 - 70 * sgn, y: 1180 };
      const sc = on ? on.scale * 1.4 : 1.4;
      const { u } = rep(p, k.n);
      const blade = { x: held.x + 30 * sgn, y: held.y - 95 * sc + ease(u) * 90 * sc };
      const angle = 110 * sgn;
      const g = tool ? holdFor(tool, { x: -80, y: -20 }, blade, angle, sgn) : blade;
      return { main: pose(g, "grip_cylinder", { toolRot: angle, roll: 20 * sgn }), off: pose(held, "spherical", { toolZoom: 1.4, roll: -20 * sgn, toolRot: Math.sin(p * Math.PI * 2 * k.n) * 8 }) };
    }
    case "press": {
      const b = on ? onSock(k.onSock ?? on.def.hold) : centre;
      const push = p > 0.35 && p < 0.7 ? Math.sin(((p - 0.35) / 0.35) * Math.PI) : 0;
      return { main: pose({ x: b.x, y: b.y + 6 * push }, "point", { anchor: "tip", roll: 0, zoom: 1 - 0.06 * push }), off: null };
    }
    case "turn_page": {
      const corner = onSock("corner"), left = onSock("left");
      const sc = on ? on.scale : 1;
      const e = ease(p);
      const spine = on ? on.x : 540;
      const x = spine + (corner.x - spine) * Math.cos(e * Math.PI);
      const g = { x, y: corner.y - Math.sin(e * Math.PI) * 200 * sc };
      return { main: pose(g, "pinch", { roll: lerp(-20, 30, e) * sgn, zoom: 1 + 0.1 * Math.sin(e * Math.PI) }), off: pose(on?.kind === "notebook" ? onSock("edge") : left, "grip_flat", { roll: -15 * sgn }) };
    }
    case "wipe": {
      const area = on ? { x: on.x, y: on.y - on.def.h * on.scale * 0.5 } : centre;
      const w = (on ? on.def.w * on.scale : 400) * 0.36;
      const { i, u } = rep(p, k.n);
      const dir = i % 2 ? -1 : 1;
      const x = area.x + (ease(u) * 2 - 1) * w * dir;
      const at = { x, y: area.y + (i - (k.n - 1) / 2) * 40 };
      return { main: pose(at, "fist", { roll: -30 * sgn, toolRot: 0, toolZoom: 0.9 }), off: null };
    }
  }
  return { main: restPose(k.main), off: null };
}

function blend(a: HandPose, b: HandPose, t: number): HandPose {
  const e = ease(t);
  return {
    g: lerpP(a.g, b.g, e), anchor: e < 0.5 ? a.anchor : b.anchor, kind: e < 0.55 ? (a.kind === b.kind ? a.kind : "relaxed") : b.kind,
    curl: lerp(a.curl, b.curl, e), roll: lerp(a.roll, b.roll, e), zoom: lerp(a.zoom, b.zoom, e), toolRot: lerp(a.toolRot, b.toolRot, e), toolZoom: lerp(a.toolZoom, b.toolZoom, e),
    wiggle: e < 0.5 ? a.wiggle : b.wiggle,
  };
}

/** Each prop's state after every key up to `sec` has done its work (keys in order, a running key part way). */
function statesAt(plan: FpPlan, sec: number): Map<string, PropState> {
  const out = new Map<string, PropState>();
  for (const p of plan.props) out.set(p.id, { ...p.state0 });
  for (const k of plan.keys) {
    if (k.t0 > sec) break;
    const p = clamp((sec - k.ta) / Math.max(0.01, k.tb - k.ta), 0, 1);
    const on = k.onId ? out.get(k.onId) : undefined;
    const tool = k.toolId ? out.get(k.toolId) : undefined;
    switch (k.verb) {
      case "pour": {
        if (!on || !tool) break;
        // the stream runs between the tilt's ends; what is poured leaves the vessel and mixes into what is there
        const flow = clamp((p - 0.18) / 0.64, 0, 1);
        const spoon = plan.props.find((x) => x.id === k.toolId)?.kind === "spoon";
        const before = on.level;
        const give = spoon ? 0.03 * flow : Math.max(0, Math.min(tool.level, 0.92 - before)) * 0.75 * flow;
        on.level = clamp(before + give, 0, 1);
        // a spoonful empties as it tips; a vessel loses what it gave
        tool.level = spoon ? clamp(tool.level - flow, 0, 1) : clamp(tool.level - give, 0, 1);
        on.liquid = before <= 0.01 && !spoon ? tool.liquid : mixLiquid(on.liquid, tool.liquid, spoon ? 0.5 * flow : give / Math.max(0.01, before + give));
        break;
      }
      case "stir": if (on) on.wet = p; break;
      case "cut": if (on) on.slices += Math.floor(clamp(p, 0, 1) * k.n + 1e-6); break;
      case "write": if (on) { on.ink = p; on.text = k.text ?? on.text ?? ""; } break;
      case "type": if (on) on.lines = Math.max(on.lines, p * 4); break;
      case "swipe": if (on) on.scroll += p * k.n; break;
      case "open_door": if (on) { on.handle = Math.sin(clamp(p / 0.3, 0, 1) * Math.PI / 2) * (p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4); on.open = ease((p - 0.25) / 0.75); } break;
      case "open_box": if (on) on.open = ease(p); break;
      case "knock": break;
      case "count_money": if (on) on.count += Math.floor(clamp(p, 0, 1) * k.n + 1e-6); break;
      case "tie": if (on) on.knot = ease((p - 0.3) / 0.5); break;
      case "fold": if (on) on.fold = Math.floor(on.fold) + (p >= 1 ? 1 : ease(p)); break;
      case "wash": if (on) on.wet = p; break;
      case "peel": if (on) on.peel = Math.max(on.peel, p); break;
      case "press": if (on) { if (p >= 0.5) on.on = on.on >= 0.5 ? 0 : 1; on.pressed = p > 0.35 && p < 0.7 ? 1 : 0; } break;
      case "turn_page": if (on) { on.turn = p < 1 ? ease(p) : 0; on.page += p >= 1 ? 1 : 0; } break;
      case "wipe": if (on) on.wiped = Math.max(on.wiped, p); break;
    }
  }
  return out;
}
function mixLiquid(a: string, b: string, t: number): string {
  const pa = /^#([0-9a-f]{6})$/i.exec(a), pb = /^#([0-9a-f]{6})$/i.exec(b);
  if (!pa || !pb) return b || a;
  const A = parseInt(pa[1], 16), B = parseInt(pb[1], 16), k = clamp(t, 0, 1);
  const ch = (s: number) => Math.round((((A >> s) & 255) * (1 - k)) + (((B >> s) & 255) * k));
  return `#${[16, 8, 0].map((s) => ch(s).toString(16).padStart(2, "0")).join("")}`;
}

/** Which prop a hand carries at `sec`, and by which socket. */
function carried(plan: FpPlan, side: FpSide, sec: number): { id: string; sock: string } | null {
  let held: { id: string; sock: string } | null = null;
  for (const k of plan.keys) {
    if (k.t0 > sec) break;
    const vd = VERBS[k.verb];
    const inMain = k.main === side, inOff = k.off === side;
    if (!inMain && !inOff) continue;
    const done = sec >= k.t1;
    if (inMain && vd.mainCarries && k.onId) {
      const p = plan.props.find((x) => x.id === k.onId);
      if (k.verb === "pick_up" && sec >= k.ta) held = { id: k.onId, sock: k.onSock ?? p?.def.hold ?? "" };
      if (k.verb === "put_down") held = done ? null : { id: k.onId, sock: p?.def.hold ?? "" };
    }
    if (inMain && k.toolId) {
      const tool = plan.props.find((x) => x.id === k.toolId);
      const from = k.grab ? (k.t0 + k.ta) / 2 : k.t0;
      if (sec >= from && (!done || !k.back)) held = { id: k.toolId, sock: tool?.def.hold ?? "" };
      if (done && k.back && held?.id === k.toolId) held = null;
    }
    if (inOff && vd.offCarries && k.onId) {
      const p = plan.props.find((x) => x.id === k.onId);
      if (sec >= (k.t0 + k.ta) / 2 && !done) held = { id: k.onId, sock: p?.def.hold ?? "" };
      if (done && held?.id === k.onId) held = null;
    }
  }
  return held;
}

/** A pose for the off hand carrying the `on` prop to where the verb wants it, fetched from where it lies. */
function propRestPose(p: PlacedProp, side: FpSide): HandPose {
  const s = socketOf(p.kind, p.def.hold);
  return pose(add({ x: p.x, y: p.y }, mul({ x: side === "L" ? -s.x : s.x, y: s.y }, p.scale)), s.grip, { roll: (s.lean ?? 0) * (side === "L" ? -1 : 1) });
}

/** One hand's pose at `sec`, from the keys that use it. */
function handPoseAt(plan: FpPlan, side: FpSide, sec: number, st: (id: string | null) => PropState): HandPose {
  const ks = plan.keys.filter((k) => k.main === side || k.off === side);
  const ctxOf = (k: PlannedKey): Ctx => ({
    k, on: plan.props.find((p) => p.id === k.onId) ?? null, tool: plan.props.find((p) => p.id === k.toolId) ?? null, to: plan.props.find((p) => p.id === k.toId) ?? null, st,
  });
  const actAt = (k: PlannedKey, p: number): HandPose => {
    const a = actPoses(ctxOf(k), p);
    return k.main === side ? a.main : a.off ?? restPose(side);
  };
  const endOf = (k: PlannedKey): HandPose => {
    if (k.main === side && k.toolId && k.back) { const t = plan.props.find((p) => p.id === k.toolId); if (t) return { ...toolRestPose(t, side), kind: "relaxed" }; }
    if (k.off === side && VERBS[k.verb].offCarries && k.onId) { const t = plan.props.find((p) => p.id === k.onId); if (t) return { ...propRestPose(t, side), kind: "relaxed" }; }
    return actAt(k, 1);
  };
  const holdsAfter = (k: PlannedKey) => carried(plan, side, k.t1 + 1e-4) !== null;
  let prev: PlannedKey | null = null;
  for (const k of ks) {
    if (k.t0 > sec) {
      // between keys: hold, or drop out of frame during a long gap with an empty hand, and come back for the next
      if (!prev) return restPose(side);
      const gap = k.t0 - prev.t1;
      if (gap > 1.1 && !holdsAfter(prev)) return blend(endOf(prev), restPose(side), clamp((sec - prev.t1 - 0.2) / 0.5, 0, 1));
      return endOf(prev);
    }
    if (sec < k.t1) {
      const from = !prev ? restPose(side) : (k.t0 - prev.t1 > 1.1 && !holdsAfter(prev)) ? restPose(side) : endOf(prev);
      const start = actAt(k, 0);
      let tq = sec;
      // a loop cover animates on a short repeating cycle (6–12 frames): the motion is stepped on twos
      if (k.loopFrames) tq = k.ta + Math.floor((sec - k.ta) * 15) / 15;
      if (tq < k.ta) {
        const u = (tq - k.t0) / Math.max(0.01, k.ta - k.t0);
        const fetch = k.main === side && k.toolId && k.grab ? plan.props.find((p) => p.id === k.toolId) : k.off === side && VERBS[k.verb].offCarries && k.onId ? plan.props.find((p) => p.id === k.onId) : null;
        if (fetch) {
          const at = k.main === side ? toolRestPose(fetch, side) : propRestPose(fetch, side);
          return u < 0.5 ? blend(from, at, u * 2) : blend(at, start, (u - 0.5) * 2);
        }
        return blend(from, start, u);
      }
      if (tq < k.tb) return actAt(k, (tq - k.ta) / Math.max(0.01, k.tb - k.ta));
      return blend(actAt(k, 1), endOf(k), (tq - k.tb) / Math.max(0.01, k.t1 - k.tb));
    }
    prev = k;
  }
  if (!prev) return restPose(side);
  if (holdsAfter(prev)) return endOf(prev);
  return blend(endOf(prev), restPose(side), clamp((sec - prev.t1 - 0.35) / 0.5, 0, 1));
}

/** Everything at one moment. Pure and lenient: any `sec` gives a finite frame. */
export function fpFrame(plan: FpPlan, secIn: number): FpFrame {
  const sec = clamp(fin(secIn, 0), 0, plan.sec);
  const states = statesAt(plan, sec);
  const st = (id: string | null) => (id && states.get(id)) || BASE_STATE;
  const hands = {} as Record<FpSide, HandNow>;
  const active = plan.keys.filter((k) => k.t0 <= sec && sec < k.t1);
  const cover = plan.covers.find((c) => sec >= c.t0 && sec < c.t1) ?? null;
  for (const side of ["L", "R"] as FpSide[]) {
    const ps = handPoseAt(plan, side, sec, st);
    // speed of the hand: a smear beat stretches a fast hand
    const ps2 = handPoseAt(plan, side, Math.max(0, sec - 1 / 30), st);
    const v = Math.hypot(ps.g.x - ps2.g.x, ps.g.y - ps2.g.y) * 30;
    const holding = carried(plan, side, sec);
    hands[side] = { ...ps, side, visible: ps.g.y < FP_H + 200, holding: holding?.id ?? null, smear: cover?.kind === "smear" ? clamp(v / 1600, 0, 1) : 0 };
  }
  // props: free ones where they stand (or where they were put down), held ones in their hand
  const moved = new Map<string, P>();
  for (const k of plan.keys) {
    if (k.verb !== "put_down" || !k.onId || sec < k.t1) continue;
    const target = plan.props.find((p) => p.id === k.toId);
    const o = plan.props.find((p) => p.id === k.onId);
    if (o) moved.set(k.onId, target ? sockAt(target, target.kind === "board" ? "top" : undefined) : { x: o.x, y: o.y });
  }
  const props: PropNow[] = plan.props.map((p) => {
    const m = moved.get(p.id);
    const base: PropNow = { id: p.id, kind: p.kind, fam: p.fam, def: p.def, x: m?.x ?? p.x, y: m?.y ?? p.y, scale: p.scale, rot: p.def.rest ?? 0, flip: false, state: st(p.id), visible: sec >= p.from && sec <= p.until, heldBy: null, holdSock: null };
    for (const side of ["R", "L"] as FpSide[]) {
      const h = hands[side];
      if (h.holding !== p.id) continue;
      const sockName = carried(plan, side, sec)?.sock ?? p.def.hold;
      const s = socketOf(p.kind, sockName);
      const flip = side === "L";
      const scale = p.scale * h.toolZoom * h.zoom;
      const off = rot({ x: flip ? -s.x : s.x, y: s.y }, h.toolRot);
      const g = gripPoint(h, side, plan.look);
      return { ...base, x: g.x - off.x * scale, y: g.y - off.y * scale, rot: h.toolRot, flip, scale, heldBy: side, holdSock: sockName, visible: true };
    }
    return base;
  });
  // streams: a pour shows a stream from the spout while the vessel is tilted past ~30°
  const streams: Stream[] = [];
  for (const k of active) {
    if (k.verb !== "pour" || !k.toolId || !k.onId) continue;
    const tool = props.find((p) => p.id === k.toolId), into = props.find((p) => p.id === k.onId);
    if (!tool || !into || !tool.heldBy || Math.abs(tool.rot) < 30) continue;
    const sp = tool.def.spout ?? { x: 0, y: -tool.def.h };
    const from = add({ x: tool.x, y: tool.y }, mul(rot({ x: tool.flip ? -sp.x : sp.x, y: sp.y }, tool.rot), tool.scale));
    const rim = sockAt(plan.props.find((p) => p.id === into.id)!, "inside");
    const spoon = tool.kind === "spoon";
    streams.push({ from, to: { x: rim.x, y: rim.y - into.state.level * 30 * into.scale }, color: spoon ? LIQUIDS.leaves : tool.state.liquid, width: spoon ? 26 : 16 * tool.scale, bits: spoon });
  }
  const card = plan.cards.find((c) => sec >= c.t0 && sec < c.t1) ?? null;
  const result = plan.results.find((c) => sec >= c.t0 && sec <= c.t1 + 1e-6) ?? null;
  const cut = plan.cutaways.find((c) => sec >= c.t0 && sec < c.t1) ?? (cover?.kind === "cutaway" ? { t0: cover.t0, t1: cover.t1, text: cover.text ?? "" } : null);
  // the camera: a slow FP breath, and a push-in on the result
  let cam = { zoom: 1, cx: 540, cy: 1150, bx: Math.sin(sec * 1.7) * 5, by: Math.sin(sec * 2.3 + 1) * 7 };
  if (result) {
    const r = props.find((p) => p.id === result.on) ?? props[0];
    const e = ease((sec - result.t0) / Math.max(0.2, Math.min(0.8, result.t1 - result.t0)));
    if (r) cam = { ...cam, zoom: 1 + 0.35 * e, cx: lerp(540, r.x, e), cy: lerp(1150, r.y - r.def.h * r.scale * 0.5, e) };
  }
  return { sec, hands, props, streams, card, result, cutaway: cut ? { text: cut.text } : null, cover, cam, active };
}

// ───────────── arms: where the shoulder, elbow and wrist are ─────────────
export type Arm = { side: FpSide; shoulder: P; elbow: P; wrist: P; fore: number; scale: number };
const SHOULDER: Record<FpSide, P> = { R: { x: 1040, y: FP_H + 520 }, L: { x: 40, y: FP_H + 520 } };
const deg = (r: number) => (r * 180) / Math.PI;

/** The hand's drawn size: bigger near the camera (low in the frame), smaller reaching far up the table. */
export function handScale(y: number, look: FpLook, zoom = 1): number {
  const s = 5.4 + clamp((fin(y, 1300) - 700) / 1200, 0, 1) * 2.4;
  return s * (look.child ? 0.82 : 1) * clamp(fin(zoom, 1), 0.5, 1.6);
}

/**
 * Two-bone arm to a hand pose: the shoulder is off the bottom corner, the elbow bends outwards, and the wrist sits
 * where the hand's anchor (grip or fingertip) lands on the pose's point. Solved in right-hand space; a left arm is
 * the mirror. Never throws; a target out of reach straightens the arm.
 */
export function armOf(h: HandPose, side: FpSide, look: FpLook): Arm {
  const mir = (p: P): P => (side === "L" ? { x: FP_W - p.x, y: p.y } : p);
  const S = SHOULDER.R;
  const target = mir({ x: fin(h.g.x, 540), y: fin(h.g.y, 1500) });
  const scale = handScale(target.y, look, h.zoom);
  const geo = handShape(h.kind, "flat", { curl: h.curl });
  const anchor = h.anchor === "tip" && geo.tip ? geo.tip : geo.grip;
  const L1 = 640 * (look.child ? 0.85 : 1), L2 = 700 * (look.child ? 0.85 : 1);
  let fore = 180 + deg(Math.atan2(target.x - S.x, -(target.y - S.y))) * 0.6;
  let wrist = target, elbow = S;
  for (let it = 0; it < 3; it++) {
    const fr = handFrame({ x: 0, y: 0 }, fore, scale);
    // handFrame puts the wrist 8 units back from `at`; undo that so `wrist` is the frame's own origin
    const a = handToWorld(fr, anchor);
    wrist = { x: target.x - a.x, y: target.y - a.y };
    const dx = wrist.x - S.x, dy = wrist.y - S.y, d = Math.max(1, Math.hypot(dx, dy));
    if (d >= L1 + L2 - 1) elbow = { x: S.x + (dx * L1) / (L1 + L2), y: S.y + (dy * L1) / (L1 + L2) };
    else {
      const a1 = (L1 * L1 - L2 * L2 + d * d) / (2 * d), hgt = Math.sqrt(Math.max(0, L1 * L1 - a1 * a1));
      const bx = S.x + (dx * a1) / d, by = S.y + (dy * a1) / d;
      const n = { x: -dy / d, y: dx / d };
      const e1 = { x: bx + n.x * hgt, y: by + n.y * hgt }, e2 = { x: bx - n.x * hgt, y: by - n.y * hgt };
      elbow = e1.x > e2.x ? e1 : e2;
    }
    // a pose's roll is in the frame's sense (clockwise +); in the mirrored space of a left arm it turns the other way
    fore = deg(Math.atan2(wrist.x - elbow.x, wrist.y - elbow.y)) + (side === "L" ? -h.roll : h.roll);
  }
  const fr = handFrame({ x: 0, y: 0 }, fore, scale);
  const a = handToWorld(fr, anchor);
  wrist = { x: target.x - a.x, y: target.y - a.y };
  // the frame origin handFrame would use for a hand drawn at `wrist`: handFrame(at) sits the wrist 8u back up the arm
  const out: Arm = { side, shoulder: mir(S), elbow: mir(elbow), wrist: mir(wrist), fore: side === "L" ? -fore : fore, scale };
  return Number.isFinite(out.wrist.x + out.wrist.y + out.elbow.x + out.elbow.y + out.fore) ? out : { side, shoulder: mir(S), elbow: mir(S), wrist: mir({ x: 860, y: FP_H + 300 }), fore: 180, scale };
}

/** Where a hand's grip point is in the frame (what a held prop hangs on). */
export function gripPoint(h: HandPose, side: FpSide, look: FpLook): P {
  const arm = armOf(h, side, look);
  const geo = handShape(h.kind, "flat", { curl: h.curl });
  const fr = handFrame({ x: 0, y: 0 }, side === "L" ? -arm.fore : arm.fore, arm.scale);
  const a = handToWorld(fr, geo.grip);
  const w = side === "L" ? { x: FP_W - arm.wrist.x, y: arm.wrist.y } : arm.wrist;
  const g = { x: w.x + a.x, y: w.y + a.y };
  return side === "L" ? { x: FP_W - g.x, y: g.y } : g;
}

/** The plan's sound cues in the sound kit's terms (seconds from the shot start, a foley name). */
export const fpSounds = (plan: FpPlan) => plan.sfx.slice();

/** a stable fingerprint of a plan, for checks and caches */
export const planKey = (plan: FpPlan) => hash32(JSON.stringify({ k: plan.keys.map((k) => [k.verb, k.t0.toFixed(3), k.main, k.onId, k.toolId]), p: plan.props.map((p) => [p.id, p.kind, p.fam.v]) }));
