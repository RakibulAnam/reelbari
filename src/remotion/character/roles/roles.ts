import type { Character } from "../../schema";
import { POSES, type Pose } from "../../stage/rig";
import { hash32, rand } from "../../stage/seed";
import { gripFor, gripHands, gripPose, readProp, type Grip, type Socket } from "../hands/grips";
import type { HandKind } from "../hands/shapes";
import { applyMotion, MOTIONS, motionAt, motionEvents, type Motion, type MotionEvent } from "./motion";
import { COSTUME_SLOTS, ROLE_BY_ID, ROLES, type CostumeSlot, type RespectFlag, type Role, type RoleHold } from "./table";

/**
 * Roles at work: find a role by any name, make a seeded instance of it for one cast member, check it against the
 * respect rules, and play it frame by frame (stance + idle loop, or the signature action when the story asks).
 * Everything is pure and lenient: an unknown role is null (the caller keeps the plain archetype), a bad seed or
 * time is treated as 0, nothing throws.
 */

const norm = (s: string) => s.trim().toLowerCase().replace(/[\s_-]+/g, " ");
const INDEX: Map<string, Role> = (() => {
  const m = new Map<string, Role>();
  for (const r of ROLES) for (const n of [r.id, r.name.en, r.name.bn, ...r.aliases]) { const k = norm(n); if (k && !m.has(k)) m.set(k, r); }
  return m;
})();

/** Any name of a role (id, English, Bangla, alias, or a phrase containing one) to the role, or null. */
export function readRole(raw: unknown): Role | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const k = norm(raw).slice(0, 80);
  const hit = INDEX.get(k) ?? ROLE_BY_ID[k.replace(/ /g, "_")];
  if (hit) return hit;
  // "the old tea seller at the corner": the longest role name found inside the phrase
  let best: Role | null = null, len = 0;
  for (const [name, r] of INDEX) if (name.length > len && name.length >= 3 && (` ${k} `).includes(` ${name} `)) { best = r; len = name.length; }
  return best;
}

export type RoleInstance = {
  role: Role;
  seed: number;
  /** one costume part per slot the role dresses */
  costume: Partial<Record<CostumeSlot, string>>;
  /** colours and menu picks for today's Character (dressCharacter) */
  menu: { top: string; bottom: string; hair?: string; extras: string[]; topColor: string; bottomColor: string; outer: string | null };
  holds: Grip[];
  idle: Motion;
  action: Motion;
  /** where the idle loop starts, so two of the same role never breathe in step (seconds) */
  offset: number;
  /** idle speed, 0.9..1.1 */
  tempo: number;
  weight: number;
  gender: "male" | "female";
  age: "young" | "adult" | "old";
};

const pick = <T,>(list: readonly T[] | undefined, seed: number, salt: string): T | undefined => (list && list.length ? list[Math.floor(rand(seed, salt) * list.length) % list.length] : undefined);

/**
 * One concrete, seeded instance of a role. `who` keys the variation per cast member (two hawkers in one reel get
 * different lungis, loads and idle timing); `prefer` keeps a gender or age the story already fixed.
 */
export function castRole(roleOrName: Role | string | null | undefined, seed: number, who = "", prefer: { gender?: string; age?: string } = {}): RoleInstance | null {
  const role = typeof roleOrName === "string" ? readRole(roleOrName) : roleOrName ?? null;
  if (!role) return null;
  const s = (Number.isFinite(seed) ? seed >>> 0 : 0) ^ hash32(`${role.id}:${who}`);
  const costume: Partial<Record<CostumeSlot, string>> = {};
  for (const slot of COSTUME_SLOTS) { const v = pick(role.costume[slot], s, `c.${slot}`); if (v) costume[slot] = v; }
  const holdSet: RoleHold[] = role.alt?.length && rand(s, "alt") < role.alt.length / (role.alt.length + 1) ? pick(role.alt, s, "altset") ?? role.holds : role.holds;
  const gender = role.genders.includes(prefer.gender as "male") ? (prefer.gender as "male" | "female") : pick(role.genders, s, "g") ?? "male";
  const age = role.ages.includes(prefer.age as "adult") ? (prefer.age as "young" | "adult" | "old") : pick(role.ages, s, "a") ?? "adult";
  const w = role.weight ?? [-0.5, 0.5];
  const m = role.menu;
  // a saree is only for the women of a role that offers both (a teacher in a taant saree, a nurse in a white one)
  const tops = m.top.filter((t) => gender === "female" || (t !== "saree" && t !== "kameez")).filter((t) => gender === "male" ? true : t !== "panjabi" || m.top.length === 1);
  const top = pick(tops.length ? tops : m.top, s, "mt") ?? "shirt";
  return {
    role, seed: s, costume,
    menu: { top, bottom: pick(m.bottom, s, "mb") ?? "pants", hair: pick(m.hair, s, "mh"), extras: (m.extras ?? []).filter((x, i) => (m.keep?.includes(x) || rand(s, `mx${i}`) < 0.6) && !(gender === "female" && /beard|moustache/.test(x))), topColor: pick(m.topColor, s, "tc") ?? "#3f6fb5", bottomColor: pick(m.bottomColor, s, "bc") ?? "#3b3f52", outer: pick(m.outer, s, "oc") ?? null },
    holds: holdSet.map((h) => gripFor(h.prop, { holds: holdSet }, h.socket)),
    idle: MOTIONS[pick(role.idle, s, "idle") ?? "breathe"] ?? MOTIONS.breathe,
    action: MOTIONS[role.actions[0]] ?? MOTIONS.breathe,
    offset: rand(s, "off") * 4, tempo: 0.9 + rand(s, "tempo") * 0.2,
    weight: w[0] + (w[1] - w[0]) * rand(s, "w"), gender, age,
  };
}

/** Switch an instance to another of its role's actions (or any motion of the library) by name; unknown keeps it. */
export function withAction(inst: RoleInstance, name: string): RoleInstance {
  const id = name.trim().toLowerCase().replace(/[\s-]+/g, "_");
  const m = MOTIONS[id];
  return m ? { ...inst, action: m } : inst;
}

// ───────────── respect ─────────────
export type RoleUse = { tone?: string; minor?: boolean; comic?: boolean; era?: number; reviewed?: string[] };
export type RoleCheck = { ok: boolean; role: Role | null; notes: string[]; flags: RespectFlag[]; wide: boolean };
const COMIC_TONES = new Set(["comic", "slapstick", "spooky_comic", "parody", "roast"]);

/**
 * The respect rules a role carries, applied to one use of it. Repairs by the cheapest change:
 *  - a minor in an adult-only role plays a student instead (rule 22: no child workers, police or doctors);
 *  - spiritual and religious roles in a comic beat are kept but flagged "never the joke" (rules 8, 47): the
 *    critic must not let the comedy land on them;
 *  - rituals are shown wide (rules 2, 5); uniforms get no insignia (rule 12); offices stay fictional (rules 12, 26);
 *  - a role that needs a reviewed community pack is refused without one (rule 49);
 *  - an era-locked role outside its years is refused (no muktijoddha in a 2020 office comedy).
 */
export function checkRoleUse(roleOrName: Role | string | null | undefined, use: RoleUse = {}): RoleCheck {
  let role = typeof roleOrName === "string" ? readRole(roleOrName) : roleOrName ?? null;
  const notes: string[] = [];
  if (!role) return { ok: false, role: null, notes: ["unknown role: keep the plain archetype"], flags: [], wide: false };
  const flags = role.respect ?? [];
  if (use.minor && !role.minorOk) {
    notes.push(`rule 22: a minor cannot play "${role.id}"; played as a school student`);
    role = ROLE_BY_ID.student;
  }
  const f = role.respect ?? [];
  const comic = !!use.comic || (use.tone ? COMIC_TONES.has(use.tone) : false);
  if (comic && (f.includes("never_comic") || f.includes("spiritual") || f.includes("religious"))) notes.push(`rules 8, 47: "${role.id}" is never the joke; the comedy must land elsewhere`);
  if (f.includes("wide_ritual")) notes.push("rules 2, 5: the ritual is framed wide");
  if (f.includes("no_insignia")) notes.push("rule 12: generic uniform, no real insignia");
  if (f.includes("fictional_office")) notes.push("rules 12, 26: a fictional office; no real person, party or symbol");
  if (f.includes("community_pack") && !(use.reviewed ?? []).includes(role.id)) {
    return { ok: false, role, notes: [...notes, `rule 49: "${role.id}" needs a reviewed community pack; refused`], flags: f, wide: false };
  }
  if (f.includes("era_locked") && Number.isFinite(use.era) && role.years) {
    const { from = -Infinity, to = Infinity } = role.years;
    if (use.era! < from || use.era! > (to ?? Infinity)) return { ok: false, role, notes: [...notes, `"${role.id}" belongs to ${from}–${to ?? "now"}, not ${use.era}`], flags: f, wide: false };
  }
  if (f.includes("review")) notes.push("rule 40: review-gated before publishing");
  void flags;
  return { ok: true, role, notes, flags: f, wide: f.includes("wide_ritual") };
}

// ───────────── playing a role ─────────────
export type RoleFrame = {
  pose: Pose;
  hands: [HandKind | null, HandKind | null];
  /** what is held where this frame (motion holds override the role's own) */
  holds: Grip[];
  prop: Record<string, number>;
  talk: number | null;
  /** events fired in [sec - 1/fps, sec) */
  events: (MotionEvent & { sec: number })[];
  mode: "idle" | "action";
  /** the action asks to be framed wide */
  wide: boolean;
};

/** the stance pose of a role: a rig pose plus its own lean and head */
export function stancePose(role: Role): Pose {
  const p = POSES[role.stance.pose] ?? POSES.stand;
  return { ...p, lean: p.lean + (role.stance.lean ?? 0), head: p.head + (role.stance.head ?? 0) };
}

/**
 * The role at `sec` seconds into the shot. Idle loops by default; `action` plays the signature (or the instance's
 * chosen) action from `action.start` seconds, for `action.dur` (default one cycle, or forever for a loop), easing
 * in and out over 0.25 s from the idle so nothing snaps.
 */
export function roleFrame(inst: RoleInstance, sec: number, opts: { fps?: number; action?: { start: number; dur?: number } | null; base?: Pose } = {}): RoleFrame {
  const t = Number.isFinite(sec) ? Math.max(0, sec) : 0, fps = opts.fps && opts.fps > 0 ? opts.fps : 30;
  // the arms a held thing needs (a basket steadied on the head, an ektara held out) become part of the stance
  const stance = inst.holds.reduce((p, g) => gripPose(g, p), opts.base ?? stancePose(inst.role));
  const idleT = (t + inst.offset) * inst.tempo;
  const idle = motionAt(inst.idle, idleT);
  let pose = applyMotion(stance, idle);
  let hands = idle.hands ?? [null, null];
  let prop = { ...idle.prop }, talk = idle.talk;
  const moved = new Map<string, Socket>();
  for (const h of inst.idle.holds ?? []) moved.set(readProp(h.prop), h.socket);
  let events = motionEvents(inst.idle, idleT - inst.tempo / fps, idleT).map((e) => ({ ...e, sec: t }));
  let mode: RoleFrame["mode"] = "idle";
  const a = opts.action;
  if (a && Number.isFinite(a.start)) {
    const m = inst.action, local = t - a.start;
    // a seated motion (pedalling) plays only on a seat: on the floor the body keeps its stance and its idle
    const seated = (opts.base ?? stance).hip < 120;
    const dur = a.dur !== undefined && Number.isFinite(a.dur) ? a.dur : m.loop ? Infinity : m.sec;
    if (local >= 0 && local <= dur + 0.25 && (m.base !== "sit" || seated || !opts.base)) {
      const fadeIn = Math.min(1, local / 0.25), fadeOut = dur === Infinity ? 1 : Math.min(1, Math.max(0, (dur + 0.25 - local) / 0.25));
      const w = Math.min(fadeIn, fadeOut);
      const af = motionAt(m, Math.min(local, dur));
      pose = applyMotion(pose, af, w);
      if (w > 0.5) {
        mode = "action";
        if (af.hands) hands = af.hands;
        prop = { ...prop, ...af.prop };
        if (af.talk !== null) talk = af.talk;
        // the action decides what is in the hands now: the idle's borrowed props go back
        moved.clear();
        for (const h of m.holds ?? []) moved.set(readProp(h.prop), h.socket);
      }
      events = [...events, ...motionEvents(m, local - 1 / fps, local).map((e) => ({ ...e, sec: t }))];
    }
  }
  // holds: the role's own, moved by the motion; a motion may also bring a prop the role does not carry (chalk)
  const own = inst.holds.map((g) => (moved.has(g.prop) ? gripFor(g.prop, null, moved.get(g.prop)) : g));
  const extra = [...moved.entries()].filter(([p]) => !own.some((g) => g.prop === p)).map(([p, sock]) => gripFor(p, null, sock));
  // two things in one hand: the later (the motion's) wins
  const bySock = new Map<string, Grip>();
  for (const g of [...own, ...extra]) {
    const keys = g.socket === "both" ? ["hand.r", "hand.l"] : [g.socket];
    for (const k of keys) { const prev = bySock.get(k); if (prev && prev !== g) for (const [kk, v] of bySock) if (v === prev) bySock.delete(kk); bySock.set(k, g); }
  }
  const holds = [...new Set(bySock.values())];
  // a hand the motion leaves free takes the shape its grip needs
  for (const g of holds) { const gh = gripHands(g); hands = [hands[0] ?? gh[0], hands[1] ?? gh[1]]; }
  return { pose, hands, holds, prop, talk, events, mode, wide: mode === "action" && !!inst.action.wide };
}

/**
 * Dress a plain Character (today's menu: top, bottom, colours) as the role instance. Used where the new body
 * builder is not wired yet; a designed look (look2) is left alone, since the casting designer already dressed it.
 */
export function dressCharacter(c: Character, inst: RoleInstance): Character {
  if (c.look2) return c;
  const m = inst.menu;
  return {
    ...c,
    top: m.top as Character["top"], bottom: m.bottom as Character["bottom"], topColor: m.topColor, bottomColor: m.bottomColor,
    ...(m.hair ? { hair: m.hair as Character["hair"] } : {}),
    outer: m.outer ?? c.outer ?? null,
    extras: [...new Set([...(c.extras ?? []), ...m.extras])].slice(0, 4) as Character["extras"],
    build: inst.weight > 0.45 ? "stout" : inst.weight < -0.45 ? "slim" : c.build ?? "average",
  };
}

/** One line per role for the director's menu: "tea_seller (চা-ওয়ালা মামা): pours tea from a height…". */
export function roleMenu(group?: "bangla" | "world"): string {
  return ROLES.filter((r) => !group || r.group === group).map((r) => `${r.id} (${r.name.bn}): ${r.says}`).join("\n");
}
