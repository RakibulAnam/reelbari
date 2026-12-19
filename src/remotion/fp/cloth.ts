import { CLOTH_ACTIONS } from "../stage/types";
import type { FpKey, FpPropKind, FpPropSpec, FpScene } from "./types";

/**
 * `cloth_action` in first person (A19, 12 §4.5): soft things in hands are not animated frame by frame. Every action
 * is THREE beats: a start pose, a COVER beat that hides the hard middle, and the result state. This file turns a
 * cloth action into the hand keys and the cover beat for the FP planner; the layer draws the cover.
 *
 * Cover beats (the cheap 2D set):
 *  - `smear`: the hands move fast and the cloth jumps between drawn states behind a smear frame (a blurred ghost
 *    and speed lines) — folding a shirt, wiping a board with a gamchha;
 *  - `loop`: a short repeating cycle (6–12 frames, stepped on twos) of the hands working round each other — tying a
 *    knot, pleating a saree, wringing a gamchha;
 *  - `cutaway`: cut away to a caption ("a moment later") and come back on the result — anything past 2 s, and the
 *    actions there is no FP prop for yet (hang, knead, tear).
 * `morph`, `occlude`, `sprite_seq` and `baked_seq` are 3D or baked covers; in 2D they fall back to smear, cutaway
 * or loop, and the plan notes it.
 *
 * Respect (MASTER rule, 12 §4.5 rule 4): dressing actions (sari_wrap, tie_tie, pleat) only for an adult POV, never
 * undressing; the FP camera only ever sees hands and cloth.
 */

export const FP_CLOTH_ACTIONS = [...CLOTH_ACTIONS, "wipe", "pleat"] as const;
export type FpClothActionId = (typeof FP_CLOTH_ACTIONS)[number];
export type FpCover = "smear" | "loop" | "cutaway";

export type FpClothAction = {
  action: FpClothActionId;
  /** the cloth prop's id (added to the table when absent) */
  on?: string;
  /** shot fractions, as every key */
  t: number; d: number;
  cover: FpCover;
  loopFrames: number;
  /** the cloth state it lands on (folded, knotted, pleated, clean …) */
  result: string;
};

type Recipe = { verb: FpKey["verb"]; cloth: FpPropKind; cover: FpCover; result: string; with?: FpPropKind; dressing?: boolean };
/** what each cloth action does in first person: the verb the hands play, on which cloth, and its default cover */
const RECIPES: Record<FpClothActionId, Recipe> = {
  fold: { verb: "fold", cloth: "shirt", cover: "smear", result: "folded" },
  roll: { verb: "fold", cloth: "gamchha", cover: "loop", result: "rolled" },
  knot: { verb: "tie", cloth: "gamchha", cover: "loop", result: "knotted" },
  tie_tie: { verb: "tie", cloth: "lungi", cover: "loop", result: "tied", dressing: true },
  sari_wrap: { verb: "tie", cloth: "saree", cover: "loop", result: "pleated", dressing: true },
  pleat: { verb: "tie", cloth: "saree", cover: "loop", result: "pleated", dressing: true },
  wring: { verb: "tie", cloth: "gamchha", cover: "loop", result: "wrung" },
  wipe: { verb: "wipe", cloth: "gamchha", cover: "smear", result: "clean", with: "gamchha" },
  // no FP prop for these yet (a clothes line, dough, a tearing cloth): cut away and come back on the result
  hang: { verb: "fold", cloth: "gamchha", cover: "cutaway", result: "on_line" },
  knead: { verb: "wash", cloth: "gamchha", cover: "cutaway", result: "kneaded" },
  tear: { verb: "fold", cloth: "gamchha", cover: "cutaway", result: "torn" },
};

const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** One cloth action read leniently (the contract's `ClothAction` fits, so does `{ id, cover_beat, loop_frames }`). */
export function readClothAction(raw: unknown, notes: string[] = []): FpClothAction | null {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
  if (!r) return null;
  const w = String(r.action ?? r.id ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const action = (FP_CLOTH_ACTIONS as readonly string[]).includes(w) ? (w as FpClothActionId) : w === "smear" ? "wipe" : w === "loop" ? "knot" : null;
  if (!action) { notes.push(`cloth action "${w}" is not in the kit; left out`); return null; }
  const rc = RECIPES[action];
  const asked = String(r.cover ?? r.cover_beat ?? "").toLowerCase();
  let cover: FpCover = asked === "smear" || asked === "loop" || asked === "cutaway" ? asked : rc.cover;
  if (asked === "morph") { cover = "smear"; notes.push(`${action}: a morph cover is 3D; 2D smears`); }
  if (asked === "occlude") { cover = "cutaway"; notes.push(`${action}: occlude has no occluder in FP; cut away instead`); }
  if (asked === "sprite_seq" || asked === "baked_seq") { cover = "loop"; notes.push(`${action}: no baked frames yet; a drawn loop instead`); }
  if (rc.cover === "cutaway") cover = "cutaway";
  return {
    action, on: typeof r.on === "string" && r.on.trim() ? r.on.trim().slice(0, 32) : undefined,
    t: clamp(fin(r.t ?? r.at, 0.1), 0, 1), d: clamp(fin(r.d, 0.6), 0.05, 1), cover,
    loopFrames: Math.round(clamp(fin(r.loopFrames ?? r.loop_frames, 8), 6, 12)),
    result: typeof (r.result ?? r.result_state) === "string" ? String(r.result ?? r.result_state).slice(0, 16) : rc.result,
  };
}

/** The three beats of an action, as shot fractions: start pose, cover, result. */
export function clothBeats(a: Pick<FpClothAction, "t" | "d">): { start: [number, number]; cover: [number, number]; result: [number, number] } {
  const t0 = a.t, t1 = Math.min(1, a.t + a.d);
  const c0 = t0 + (t1 - t0) * 0.28, c1 = t0 + (t1 - t0) * 0.8;
  return { start: [t0, c0], cover: [c0, c1], result: [c1, t1] };
}

const MOMENT_LATER = { bn: "কিছুক্ষণ পরে…", en: "A moment later…" };

/**
 * A scene's cloth actions expanded into hand keys, cover beats and any cloth prop the table lacks. Pure; never
 * throws. `pov` is the POV character (for the adults-only dressing rule). The scene's own keys come first; cloth
 * keys are added after them in time order by the planner.
 */
export function expandCloth(scene: Partial<FpScene>, pov?: { age?: unknown } | null): { props: FpPropSpec[]; keys: FpKey[]; covers: { t0: number; t1: number; kind: FpCover; loopFrames?: number; text?: string }[]; notes: string[] } {
  const notes: string[] = [];
  const props: FpPropSpec[] = [];
  const keys: FpKey[] = [];
  const covers: { t0: number; t1: number; kind: FpCover; loopFrames?: number; text?: string }[] = [];
  const sec = clamp(fin(scene.sec, 4), 0.5, 120);
  const have = (Array.isArray(scene.props) ? scene.props : []) as FpPropSpec[];
  const child = String(pov?.age ?? "").toLowerCase() === "child";
  for (const raw of (Array.isArray(scene.cloth) ? scene.cloth : []).slice(0, 2)) {
    const a = readClothAction(raw, notes);
    if (!a) continue;
    const rc = RECIPES[a.action];
    if (rc.dressing && child) { notes.push(`${a.action} is dressing; never on a child's POV — left out`); continue; }
    // the cloth: the one named, else one of the recipe's kind already on the table, else a new one
    let cloth = have.concat(props).find((p) => p.id === a.on) ?? have.concat(props).find((p) => p.kind === rc.cloth);
    if (!cloth) { cloth = { id: a.on ?? rc.cloth, kind: rc.cloth }; props.push(cloth); }
    const beats = clothBeats(a);
    // a cover longer than 2 s is a cutaway (12 §4.5 rule 1)
    const cover: FpCover = (beats.cover[1] - beats.cover[0]) * sec > 2 && a.cover !== "loop" ? "cutaway" : a.cover;
    if (cover !== a.cover) notes.push(`${a.action}: the cover is over 2 s, so it cuts away`);
    if (rc.verb === "wipe") {
      // wipe a surface: the cloth is the tool, the board (or slate) is what is wiped
      const surface = have.concat(props).find((p) => p.kind === "board" || p.kind === "slate") ?? (() => { const b: FpPropSpec = { id: "board", kind: "board" }; props.push(b); return b; })();
      keys.push({ t: a.t, d: a.d, verb: "wipe", hand: "R", on: surface.id, with: cloth.id, n: 3 });
    } else {
      keys.push({ t: a.t, d: a.d, verb: rc.verb, hand: "both", on: cloth.id, n: cover === "loop" ? Math.max(2, Math.round(((beats.cover[1] - beats.cover[0]) * sec * 30) / (a.loopFrames * 2))) : 1 });
    }
    covers.push({ t0: beats.cover[0], t1: beats.cover[1], kind: cover, loopFrames: a.loopFrames, text: cover === "cutaway" ? MOMENT_LATER[scene.lang === "en" ? "en" : "bn"] : undefined });
  }
  return { props, keys, covers, notes };
}
