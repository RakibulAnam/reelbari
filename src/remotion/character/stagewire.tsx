import React from "react";
import type { Character } from "../schema";
import { dimsOf } from "./body/proportions";
import { PROP_GRIPS, gripFor, readProp, type Grip } from "./hands/grips";
import { readHandStyle } from "./hands/shapes";
import { PROP_ART, RoleProp } from "./roles/props";
import { castRole, checkRoleUse, readRole, roleFrame, withAction, type RoleInstance } from "./roles/roles";
import { minorsOf } from "../stage/contract";
import { bodyMarks, characterNow, dressPose, prepareStates, ageBody, baseYearsOf, type CharacterNow, type StatesPrep } from "./states";
import type { ToneLike } from "./states/limits";
import type { Pose } from "../stage/rig";
import type { ActorNow } from "../stage/play";
import type { Staging } from "../stage/types";
import type { LinkNow } from "../stage/bind";

/**
 * Phase 3 on the 2D stage (MASTER §6 items 23–25): what a person is doing beyond the stage's own blocking, worked
 * out per actor per frame and handed back as a pose, and what the near hand holds:
 *
 *  - a ROLE from the cast record (`cast[].role`: tea seller, rickshaw puller, Baul …) idles in its own loop, plays
 *    its signature action when a key says `do`, and holds its prop;
 *  - a prop the director put in a hand that the rig has no drawing for (`hold: "umbrella"`) is planned by the grip table;
 *  - PERSISTENT STATES (wet, muddy, bandaged, tired, holding …) carry from shot to shot and change how the body moves;
 *  - POSSESSION posture and no blinking; AGEING across a shot, with a short poof at a stage change.
 *
 * Every part is gated on its own data: an actor with no role, no states, no possession and no age key gets `null`,
 * and the stage draws it exactly as before. Nothing here throws: any failure gives `null` for that actor.
 */

export type Phase3Ctx = {
  staging: Staging | null | undefined;
  chars: readonly Character[];
  shot: number;
  /** frames into the shot, the shot's length, frames per second */
  frame: number;
  dur: number;
  fps: number;
  /** the art style id */
  template: string;
  tone?: ToneLike | null;
  minors: Set<string>;
  seed: number;
  /** the story's designed things: one held is drawn by the stage itself, so the grip table draws no second copy */
  things?: ReadonlySet<string>;
};
export type Phase3Actor = {
  pose: Pose;
  /** false while a spirit is in (no blinking) */
  blink?: boolean;
  /** 0..1: the body hidden behind an ageing poof */
  hide: number;
  /** a size multiplier from ageing */
  scaleK: number;
  /** the role's prop for the near hand, its grip at (0, 0) */
  held?: { near?: React.ReactNode };
};

// ───────────── roles: one seeded instance per cast member, memoised per staging ─────────────
const roleMemo = new WeakMap<object, Map<string, RoleInstance | null>>();
function roleOf(c: Phase3Ctx, who: string, char: Character | undefined): RoleInstance | null {
  const st = c.staging;
  if (!st || typeof st !== "object") return null;
  let m = roleMemo.get(st);
  if (!m) { m = new Map(); roleMemo.set(st, m); }
  if (m.has(who)) return m.get(who)!;
  let inst: RoleInstance | null = null;
  try {
    const rec = (Array.isArray(st.cast) ? st.cast : []).find((x) => x && typeof x.id === "string" && x.id.toLowerCase() === who);
    const role = rec?.role ? readRole(rec.role) : null;
    if (role) {
      // the respect rules once more at render time: a child plays a student, a religious seeker is never the joke
      const chk = checkRoleUse(role, { minor: c.minors.has(who) || rec?.minor === true, tone: st.tone?.preset });
      if (chk.role) inst = castRole(chk.role, c.seed, who, { gender: char?.gender, age: char?.age === "old" ? "old" : char?.age === "child" ? "young" : "adult" });
    }
  } catch { inst = null; }
  m.set(who, inst);
  return inst;
}

/** the newest value of a raw key field on an actor's keys in this shot, up to shot time t, with its time */
/** Whether anybody but `who` holds `prop` (by its grip-table name) at time t of this shot. */
function heldByOther(staging: Staging | null | undefined, shot: number, who: string, t: number, prop: string): boolean {
  const actors = (staging?.shots?.[shot] as { actors?: Record<string, { t?: number; hold?: unknown }[]> } | undefined)?.actors ?? {};
  for (const [other, keys] of Object.entries(actors)) {
    if (other === who || !Array.isArray(keys)) continue;
    let hold: unknown = undefined;
    for (const k of keys) if ((k.t ?? 0) <= t + 1e-6 && k.hold !== undefined) hold = k.hold;
    if (typeof hold === "string" && hold && readProp(hold) === prop) return true;
  }
  return false;
}

function lastKey(staging: Staging | null | undefined, shot: number, who: string, t: number, field: string): { v: unknown; t: number } | null {
  const ks = staging?.shots?.[shot]?.actors?.[who];
  if (!Array.isArray(ks)) return null;
  let out: { v: unknown; t: number } | null = null;
  for (const k of ks) { const r = k as unknown as Record<string, unknown>; if (!r || !Number.isFinite(r.t) || (r.t as number) > t) continue; if (r[field] !== undefined && r[field] !== null && r[field] !== "") out = { v: r[field], t: r.t as number }; }
  return out;
}

/** The states module's walk over the staging, once per staging (it memoises itself). */
export const statesPrepOf = (staging: Staging | null | undefined, chars: readonly Character[], minors: Set<string>): StatesPrep => prepareStates(staging, chars as unknown as { id: string }[], minors);

/**
 * Phase 3 for one actor at one frame. `pose` is the pose the stage would draw (after the alive layers and talking
 * hands). Returns null when nothing of Phase 3 applies to this actor.
 */
export function phase3Actor(c: Phase3Ctx, a: ActorNow, pose: Pose, prep: StatesPrep, bound = 0): Phase3Actor | null {
  try {
    if (a.thingPx) return null;
    const who = a.who;
    const char = c.chars.find((x) => x.id === who);
    const shotT = c.dur > 0 ? Math.max(0, Math.min(1, c.frame / c.dur)) : 0;
    const sec = c.frame / (c.fps || 30), shotSec = c.dur / (c.fps || 30);
    const minor = c.minors.has(who);
    // ── states, possession, age ──
    const now: CharacterNow = characterNow(prep, { shot: c.shot, who, t: shotT, sec: shotSec, tone: c.tone, minor, staging: c.staging, seed: c.seed });
    const hasStates = Object.keys(now.states).length > 0;
    // ── a role, a prop in the hand the rig cannot draw, a held state ──
    const inst = roleOf(c, who, char);
    const designed = typeof a.held === "string" && !!c.things?.has(a.held);
    const heldName = typeof a.held === "string" && a.held && !designed && !["phone", "book", "bookUpside", "cup", "money", "bag"].includes(a.held) ? readProp(a.held) : "";
    const heldGrip = heldName && (PROP_GRIPS[heldName] || PROP_ART[heldName]) ? gripFor(heldName, inst?.role) : null;
    // a held state (an umbrella carried all day) is one object: not drawn when this hand already holds it, or when
    // somebody else in the shot has it in hand now (the umbrella handed over is not still floating by its first owner)
    const stateProp = now.states.holding ? readProp(now.states.holding) : "";
    const heldElsewhere = !!stateProp && (readProp(a.held ?? "") === stateProp || heldByOther(c.staging, c.shot, who, shotT, stateProp));
    const stateGrip = now.states.holding && !heldElsewhere ? gripFor(now.states.holding, inst?.role) : null;
    const doKey = lastKey(c.staging, c.shot, who, shotT, "do");
    if (!inst && !heldGrip && !stateGrip && !hasStates && !now.possession && !now.age && now.limits.name === "normal") return null;

    let p = pose;
    let holds: Grip[] = [];
    let propState: Record<string, number> = {};
    // a role plays only where it can: standing or sitting still, not walking, carried or lying down
    // nor while a bind holds the body: a father with his daughter on his shoulders has his hands on her knees, so his
    // role's basket or kettle is put down until the carry ends
    const inBind = bound >= 0.5;
    // a rider's hands and feet belong to the handlebar and pedals (the stage fits them last): the role's idle does not
    // move them, and nothing is held in a hand that grips the bar
    const riding = !!a.ride && !inBind;
    // (nor with something of the story in the hand: nobody wipes his brow with an umbrella)
    const free = !inBind && !riding && !(typeof a.held === "string" && a.held) && !a.walking && !a.lift && Math.abs(pose.lean) < 45;
    if (inst) {
      // `do` names an action from the motion list, or "signature" (true) for the role's own
      const action = doKey ? { start: doKey.t * shotSec } : null;
      const play = doKey && typeof doKey.v === "string" && doKey.v !== "signature" && doKey.v !== "true" ? withAction(inst, doKey.v) : inst;
      const rf = roleFrame(play, sec, { fps: c.fps, action, base: pose });
      // (what the story says the arms do is kept: an umpire's raised finger does not go behind the back because umpires stand like that)
      const told = doKey ? 0 : Math.max(pose.finger ?? 0, Math.min(1, Math.max(0, (Math.max(...[...pose.armN, ...pose.armF].map(Math.abs)) - 46) / 24))), arm = (x: readonly [number, number], y: readonly [number, number]): [number, number] => [x[0] + (y[0] - x[0]) * told, x[1] + (y[1] - x[1]) * told];
      if (free) p = told > 0 ? { ...rf.pose, armN: arm(rf.pose.armN, pose.armN), armF: arm(rf.pose.armF, pose.armF) } : rf.pose;
      holds = rf.holds;
      propState = rf.prop;
    }
    // the director's own hold wins the near hand; a state's held thing (an umbrella carried all day) too
    const busy = (g: Grip) => g.socket === "hand.r" || g.socket === "both";
    if (heldGrip) { holds = [...holds.filter((g) => !busy(g)), heldGrip]; }
    else if (typeof a.held === "string" && a.held) holds = holds.filter((g) => !busy(g));
    if (stateGrip && !holds.some((g) => g.prop === stateGrip.prop)) holds = [...holds.filter((g) => g.socket !== stateGrip.socket), stateGrip];
    if (inBind) holds = [];
    if (riding) { holds = holds.filter((g) => !busy(g) && g.socket !== "hand.l"); }
    // the states' pose (tired, limp), possession's posture; the stage's own age look already bends the back
    if (!inBind) p = dressPose(p, { ...now, age: null }, sec, a.stride?.phase, c.seed);

    // ── ageing: the body changes size; a stage change hides behind a poof ──
    let scaleK = 1, hide = 0;
    if (now.age) {
      hide = now.age.hide ? 1 : 0;
      const base = ageBody(baseYearsOf(char as never)).height;
      if (base > 0) scaleK = Math.max(0.4, Math.min(1.6, now.age.body.height / base));
    }
    // the role's prop, for the near hand of the body that is really drawn (stage/styles/figure/stage.tsx puts it there)
    const near = heldGrip ? undefined : holds.find(busy);
    return { pose: p, ...(now.possession && !now.possession.blink ? { blink: false } : {}), hide, scaleK, ...(near ? { held: { near: <g transform={`scale(${near.scale})`}><RoleProp id={near.prop} style={readHandStyle(c.template)} state={propState} /></g> } } : {}) };
  } catch { return null; }
}

/** Everybody of the frame with what the story has done to their bodies (recipe `state`): the same people when it has done nothing. */
export function withMarks(timeline: { characters?: readonly Character[]; staging?: Staging | null }, actors: ActorNow[], c: { shot: number; t: number; sec: number; tone?: ToneLike | null }): ActorNow[] {
  try {
    const st = timeline.staging, chars = timeline.characters ?? []; if (!st) return actors; const minors = minorsOf(chars, st.cast), prep = statesPrepOf(st, chars, minors); let any = false;
    const out = actors.map((a) => { const keys = st.shots?.[c.shot]?.actors?.[a.who], n = prep.track.shots[c.shot]?.[a.who] || keys?.some((k) => k?.controlledBy) ? characterNow(prep, { shot: c.shot, who: a.who, t: c.t, sec: c.sec, tone: c.tone, minor: minors.has(a.who), staging: st }) : null, marks = n ? bodyMarks(n.states, n.possession?.eye) : []; if (!marks.length) return a; any = true; return { ...a, marks }; });
    return any ? out : actors;
  } catch { return actors; }
}

/** A soft puff that hides a body while it changes age (a blink-and-it's-done cartoon cut). */
export const AgePoof: React.FC<{ x: number; y: number; r: number; frame: number }> = ({ x, y, r, frame }) => {
  const k = 0.9 + 0.1 * Math.sin(frame * 0.7);
  return (
    <g opacity={0.95}>
      {[[-0.5, 0.1, 0.7], [0.45, 0.05, 0.75], [0, -0.35, 0.8], [-0.2, 0.45, 0.6], [0.35, 0.5, 0.55]].map(([dx, dy, rr], i) => (
        <circle key={i} cx={x + dx * r} cy={y + dy * r} r={rr * r * k} fill="#f4f2ee" stroke="#9a98a6" strokeWidth={4} />
      ))}
    </g>
  );
};

/**
 * A body the binds carry (a child on her father's shoulders, on a lap, piggyback) is placed by its hip height in the
 * rig's own lengths. A composed body scales a pose's hip by its leg length (so a child's "stand" stands on the
 * floor), which would sink a carried child into her carrier: its hip is put back to the height the bind asked for.
 * The same array comes back when nothing is carried.
 */
const CARRIED = /shoulder_ride|piggyback|hug_lift|^lift$|cradle_carry|^carry$|fireman_carry|drag|lap/;
export function liftComposed(actors: ActorNow[], links: LinkNow | null | undefined, /** drawn from a recipe: such a body is put at the height the bind asked for as it is (figure/where.ts raised) */ made: (who: string) => boolean = () => false): ActorNow[] {
  if (!links || !Object.keys(links.bodies ?? {}).length) return actors;
  let changed = false;
  const out = actors.map((a) => {
    const b = links.bodies[a.who];
    // only a body carried or ridden (an arm round somebody, or a head on a shoulder, stands on its own feet)
    if (!a.fig || !b?.on || !(b.w > 0.5) || !CARRIED.test(String((b as { by?: unknown }).by ?? ""))) return a;
    if (made(a.who) && (b as { by?: unknown }).by !== "shoulder_ride") return a;
    const k = dimsOf(a.fig).legK;
    if (!(k > 0) || Math.abs(k - 1) < 0.01) return a;
    changed = true;
    return { ...a, pose: { ...a.pose, hip: a.pose.hip / k } };
  });
  return changed ? out : actors;
}
