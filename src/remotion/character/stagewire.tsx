import React from "react";
import type { Character } from "../schema";
import { readFigure, type BodyMotion, type Figure } from "./body/types";
import { dimsOf, solveFig } from "./body/proportions";
import { HandArt, handFrame } from "./hands/draw";
import { PROP_GRIPS, gripFor, gripHands, placeProp, readProp, type Grip, type Placed } from "./hands/grips";
import { handShape, readHandStyle, type HandKind, type HandStyle } from "./hands/shapes";
import { PROP_ART, RoleProp } from "./roles/props";
import { castRole, checkRoleUse, readRole, roleFrame, withAction, type RoleInstance } from "./roles/roles";
import { characterNow, dressPose, prepareStates, PossessionEyes, StateMarks, ageBody, baseYearsOf, type CharacterNow, type StatesPrep } from "./states";
import type { ToneLike } from "./states/limits";
import { solve, type Pose, type Solved } from "../stage/rig";
import { fromHsl, hsl, parse } from "../stage/restyle";
import type { ActorNow } from "../stage/play";
import type { Staging } from "../stage/types";
import type { LinkNow } from "../stage/bind";

/**
 * Phase 3 on the 2D stage (MASTER §6 items 23–25): what a person is doing beyond the stage's own blocking, worked
 * out per actor per frame and handed back as a pose and a few layers the stage draws in the actor's own space:
 *
 *  - a ROLE from the cast record (`cast[].role`: tea seller, rickshaw puller, Baul …) idles in its own loop, plays
 *    its signature action when a key says `do`, and holds its props in the right sockets with shaped hands;
 *  - a prop the director put in a hand that the rig has no drawing for (`hold: "umbrella"`) is held by the grip table;
 *  - PERSISTENT STATES (wet, muddy, bandaged, tired, holding …) carry from shot to shot and mark the body;
 *  - POSSESSION posture, glowing eyes and no blinking; AGEING across a shot, with a short poof at a stage change.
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
  /** the art style id and the size it draws heads */
  template: string;
  headK: number;
  tone?: ToneLike | null;
  minors: Set<string>;
  seed: number;
  /** the global frame the shot starts on (nothing swings from before it) */
  from: number;
  /** the story's designed things: one held is drawn by the stage itself, so the grip table draws no second copy */
  things?: ReadonlySet<string>;
};
export type Phase3Actor = {
  pose: Pose;
  /** false while a spirit is in (no blinking) */
  blink?: boolean;
  /** 0..1: the body hidden behind an ageing poof */
  hide: number;
  /** a size multiplier from ageing (bodies drawn from the old menu; a composed body changes its age band instead) */
  scaleK: number;
  /** the composed body as drawn this frame (aged into another band), when the actor has one */
  figure?: Figure;
  motion?: BodyMotion;
  /** drawn before the body (a prop in the far hand), and after it (props, shaped hands, state marks, eyes) */
  behind: React.ReactNode;
  front: React.ReactNode;
  /** the rig's own held item is replaced by a grip in the near hand */
  holdsNear: boolean;
  /** the role's prop for the near hand, its grip at (0, 0): for a style that has bodies of its own (stage/styles/figure.tsx) */
  held?: { near?: React.ReactNode };
};

const HAND_K: Record<HandStyle, number> = { flat: 1.25, doodle: 1.1, stick: 1.1 };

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

/** the stickman draws a person and all they hold in their own colour, kept readable on the page (as stick.tsx does) */
function stickInk(c: string | null | undefined): string {
  const rgb = parse(c ?? "#3f6fb5") ?? [63, 111, 181];
  const [h, sat] = hsl(rgb as [number, number, number]);
  return fromHsl(h, Math.max(0.55, Math.min(0.9, sat + 0.2)), 0.4);
}
function shadeSkin(hex: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16), f = (v: number) => Math.round(v * 0.88).toString(16).padStart(2, "0");
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`;
}
const ageBand = (y: number): Figure["age"] => (y < 12 ? "child" : y < 18 ? "teen" : y < 62 ? "adult" : "old");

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
    let hands: [HandKind | null, HandKind | null] = [null, null];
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
      if (free) { p = rf.pose; hands = rf.hands; }
      holds = rf.holds;
      propState = rf.prop;
    }
    // the director's own hold wins the near hand; a state's held thing (an umbrella carried all day) too
    const busy = (g: Grip) => g.socket === "hand.r" || g.socket === "both";
    if (heldGrip) { holds = [...holds.filter((g) => !busy(g)), heldGrip]; }
    else if (typeof a.held === "string" && a.held) holds = holds.filter((g) => !busy(g));
    if (stateGrip && !holds.some((g) => g.prop === stateGrip.prop)) holds = [...holds.filter((g) => g.socket !== stateGrip.socket), stateGrip];
    if (inBind) holds = [];
    if (riding) { holds = holds.filter((g) => !busy(g) && g.socket !== "hand.l"); hands = [a.ride!.keepNear ? hands[0] : "grip_cylinder", "grip_cylinder"]; }
    for (const g of holds) { const gh = gripHands(g); hands = [hands[0] ?? gh[0], hands[1] ?? gh[1]]; }
    // the states' pose (tired, limp), possession's posture; the stage's own age look already bends the back
    if (!inBind) p = dressPose(p, { ...now, age: null }, sec, a.stride?.phase, c.seed);

    // ── ageing: a composed body changes band; an old-menu body changes size; a stage change hides behind a poof ──
    let figure: Figure | undefined = a.fig;
    let scaleK = 1, hide = 0;
    if (now.age) {
      hide = now.age.hide ? 1 : 0;
      if (a.fig) { const band = ageBand(now.age.years); if (band !== a.fig.age) figure = { ...a.fig, age: band }; }
      else { const base = ageBody(baseYearsOf(char as never)).height; scaleK = base > 0 ? Math.max(0.4, Math.min(1.6, now.age.body.height / base)) : 1; }
    }
    // ── where things are on this body this frame ──
    const fig = figure ?? (char ? readFigure((char as { figure?: unknown }).figure) ?? undefined : undefined);
    const s = (fig ? solveFig(p, dimsOf(fig)) : solve(p)) as unknown as Solved;
    const hs = readHandStyle(c.template);
    const k = HAND_K[hs] * (fig ? dimsOf(fig).headK : 1);
    const ink = hs === "stick" ? stickInk(fig ? (fig.upper.kind === "blouse" ? fig.lower.color : fig.upper.color) : char?.topColor) : undefined;
    const skin = hs === "stick" ? "#ffffff" : fig?.skin ?? char?.skin ?? "#d9a77e";
    const placed = holds.map((g) => ({ g, p: placeProp(g, s as never, p, { hs: c.headK, handScale: k }) }));
    const prop = (g: Grip, q: Placed) => {
      const tilt = g.prop === "kettle" ? (propState.tilt ?? 0) * 55 : 0;
      return <g key={g.prop + g.socket} transform={`translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) rotate(${(q.rot + tilt).toFixed(1)}) scale(${q.scale})`}><RoleProp id={g.prop} style={hs} state={propState} ink={ink} /></g>;
    };
    // the tea stream from the kettle's spout to the glass while pouring
    let stream: React.ReactNode = null;
    const kettle = placed.find((x) => x.g.prop === "kettle"), glass = placed.find((x) => x.g.prop === "tea_glass" || x.g.prop === "cup");
    if (kettle && glass && (propState.pour ?? 0) > 0.05 && PROP_ART.kettle?.tip) {
      const tip = PROP_ART.kettle.tip, r = ((kettle.p.rot + (propState.tilt ?? 0) * 55) * Math.PI) / 180;
      const sx = kettle.p.x + tip[0] * Math.cos(r) - tip[1] * Math.sin(r), sy = kettle.p.y + tip[0] * Math.sin(r) + tip[1] * Math.cos(r);
      stream = <path d={`M${sx.toFixed(1)} ${sy.toFixed(1)} Q${(sx + 6).toFixed(1)} ${((sy + glass.p.y) / 2).toFixed(1)} ${glass.p.x.toFixed(1)} ${(glass.p.y - 14).toFixed(1)}`} fill="none" stroke={hs === "stick" ? ink : "#b9744a"} strokeWidth={5 * (propState.pour ?? 0)} strokeLinecap="round" opacity={0.9} />;
    }
    const [hN, hF] = hands;
    const frN = handFrame(s.haN, p.armN[1], k), frF = handFrame(s.haF, p.armF[1], k);
    const handArt = (kind: HandKind | null, fr: ReturnType<typeof handFrame>, layer: "back" | "front", far = false) => (kind ? <HandArt key={`${far ? "f" : "n"}${layer}`} geo={handShape(kind, hs, { sec })} frame={fr} skin={far && hs === "flat" ? shadeSkin(skin) : skin} ink={ink} layer={layer} /> : null);
    const behindP = placed.filter((x) => x.p.behind), inNear = placed.filter((x) => x.p.hand === "N" || x.p.hand === "both"), over = placed.filter((x) => x.p.hand === null), farFront = placed.filter((x) => x.p.hand === "F" && !x.p.behind);
    const headScale = c.headK * (fig ? dimsOf(fig).headK : 1);
    const front = (
      <g>
        {handArt(hF, frF, "back", true)}
        {farFront.map((x) => prop(x.g, x.p))}
        {handArt(hF, frF, "front", true)}
        {over.map((x) => prop(x.g, x.p))}
        {handArt(hN, frN, "back")}
        {inNear.map((x) => prop(x.g, x.p))}
        {stream}
        {handArt(hN, frN, "front")}
        {hasStates ? <StateMarks s={s} states={now.states} frame={c.frame} who={who} headScale={headScale} /> : null}
        {now.possession ? <PossessionEyes s={s} p={now.possession} frame={c.frame} headScale={headScale} /> : null}
      </g>
    );
    const motion = motionOf(a, c.from);
    return {
      pose: p, ...(now.possession && !now.possession.blink ? { blink: false } : {}), hide, scaleK, ...(figure && figure !== a.fig ? { figure } : {}), ...(motion ? { motion } : {}),
      behind: behindP.length ? <g>{behindP.map((x) => prop(x.g, x.p))}</g> : null, front, holdsNear: !!heldGrip,
      ...((q) => (q && !heldGrip ? { held: { near: <g transform={`scale(${q.p.scale})`}><RoleProp id={q.g.prop} style={hs} state={propState} ink={ink} /></g> } } : {}))(inNear[0]),
    };
  } catch { return null; }
}

/**
 * How a composed body is moving, for what swings on it (hair, orna, anchal), for actors Phase 3 has nothing else
 * for: only a walking body has anything to say.
 */
export function motionOf(a: ActorNow, from: number): BodyMotion | undefined {
  if (!a.fig) return undefined;
  return a.stride ? { vx: a.stride.vx / Math.max(0.2, a.scale), gait: a.stride.gait, phase: a.stride.phase, from } : { from };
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
export function liftComposed(actors: ActorNow[], links: LinkNow | null | undefined): ActorNow[] {
  if (!links || !Object.keys(links.bodies ?? {}).length) return actors;
  let changed = false;
  const out = actors.map((a) => {
    const b = links.bodies[a.who];
    // only a body carried or ridden (an arm round somebody, or a head on a shoulder, stands on its own feet)
    if (!a.fig || !b?.on || !(b.w > 0.5) || !CARRIED.test(String((b as { by?: unknown }).by ?? ""))) return a;
    const k = dimsOf(a.fig).legK;
    if (!(k > 0) || Math.abs(k - 1) < 0.01) return a;
    changed = true;
    return { ...a, pose: { ...a.pose, hip: a.pose.hip / k } };
  });
  return changed ? out : actors;
}
