import { FLOOR } from "../stage/catalog";
import type { Register, Intensity } from "../stage/types";
import { PatchBuilder, clamp, digits, fin, ident, ids, r3, say, type Lang, type ShotPatch } from "../combat/patch";
import { cappedLevel } from "../combat/plan";

/**
 * The SPORTS KIT's shared half (MASTER 11 §3, item 37): teams, the broadcast layer (score bug, raid or race timer,
 * the big call as a sound word), crowds that cheer on the moments that matter, and where things are on the stage.
 *
 * Every team is generic (rule 14): two colours and a name a director makes up ("লাল দল", "Blue"), never a real
 * club, league or national side's marks. Players are the reel's own cast ids. A sport is a contact sport only as
 * far as the tone allows (sports contact is slapstick-level, 1): tackles and holds go through grapple.ts and the
 * contract's grappleRefused, so children play by the children's rule (same-age tackles in sport at 1 only).
 *
 * The broadcast layer uses the overlay system's own items (overlay/spec.ts fromItem): the score bug is a `score` HUD
 * whose number is a stepped `ui.<id>` curve, so it bumps on the frame the point is won; a raid or race clock is a
 * `timer` HUD. Both sit in the top-right corner, so a planner shows one at a time (the clock while play runs, the
 * score after). The big call ("গোল!", "ছক্কা!", "OUT!") is a sound word in the comic layer at the centre of the
 * picture, with its contact on the bus (contact.ts fx).
 */

export type Team = { name: string; players: string[]; colour?: string };
export type SportCtx = {
  len?: number; fps?: number;
  seed?: number | string;
  lang?: Lang;
  /** an id other shots may link to (replays link to it) */
  shotId?: string;
  tone?: { register?: Register; intensity?: Intensity; cap?: { people?: Intensity } };
  /** who is a child (contact by the children's rule) */
  minors?: string[];
  teams?: { a?: Partial<Team>; b?: Partial<Team> };
  /** the score before this shot: [team a, team b] */
  score?: [number, number];
  /** a crowd for the moment: its pool ("village", "school", "city"...) and size; false for none */
  crowd?: { pool?: string; count?: number; region?: string } | false;
  /** the umpire or referee, when the cast has one */
  official?: string;
};

export const STAGE = {
  /** the ground line of the front spots, the back row and the far edge (stage px) */
  front: FLOOR + 370, back: FLOOR + 222, mid: FLOOR + 300,
  left: 170, centre: 540, right: 910, backLeft: 305, backRight: 675, farLeft: 120, farRight: 860,
} as const;
/** how high a standing adult's hand is over its feet at a front spot (stage px; DIM in rig.tsx × spot scale) */
export const HAND = 300 * 1.25, CHEST = 330 * 1.25;

export const lenOf = (c: SportCtx) => Math.max(20, Math.round(fin(c.len, 120)));
/** a team, filled in with generic names and the players the ctx gave */
export function teamOf(c: SportCtx, side: "a" | "b"): Team {
  const t = c.teams?.[side] ?? {};
  const name = typeof t.name === "string" && t.name.trim() ? t.name.trim().slice(0, 18) : side === "a" ? say(c.lang, "লাল দল", "Reds") : say(c.lang, "নীল দল", "Blues");
  return { name, players: ids(t.players, 8), ...(typeof t.colour === "string" ? { colour: t.colour } : {}) };
}
/** the most contact this sport may show here (sport contact is slapstick at most, never more) */
export function contactLevel(c: SportCtx, who: string[]): Intensity {
  const kids = who.some((w) => c.minors?.includes(w));
  // the contract's grappleRefused says why a child may not be held by an adult (§1.7.3); the level itself is the
  // tone's, with sport contact never above slapstick
  void kids;
  return cappedLevel(1, c.tone ?? { register: "comic", intensity: 1, cap: { people: 1 } });
}
export const minorsOf = (c: SportCtx) => new Set(Array.isArray(c.minors) ? c.minors.filter((m) => typeof m === "string") : []);

/** the broadcast layer of a shot, built on a PatchBuilder */
export class Broadcast {
  constructor(public b: PatchBuilder, public c: SportCtx) {}
  /** the score bug: team `side`'s score, stepping from `from` to `to` at shot time `at` (no step when equal) */
  score(side: "a" | "b", from: number, to: number, at: number, t0 = 0) {
    const team = teamOf(this.c, side), id = `score_${side}`;
    const other = this.c.score ? this.c.score[side === "a" ? 1 : 0] : undefined;
    // the other side's score is part of the label, so one bug carries the match ("লাল দল · নীল ৯")
    const label = other !== undefined ? `${team.name} · ${teamOf(this.c, side === "a" ? "b" : "a").name.split(" ")[0]} ${digits(other, this.c.lang)}` : team.name;
    this.b.overlay({ id, kind: "icon", icon: "score", layer: "overlay", text: label.slice(0, 24), data: `max=${Math.max(1, Math.round(to))}`, t: r3(t0), d: r3(1 - t0) });
    if (from !== to) this.b.curve({ target: `ui.${id}`, param: "value", step: true, keys: [{ t: 0, v: from }, { t: r3(at), v: to }] });
    return this;
  }
  /** a clock while play runs (a 30 s raid, a race): counts down when `max` is the limit */
  timer(t0: number, t1: number, max: number, countdown: boolean, label?: string) {
    this.b.overlay({ id: "clock", kind: "icon", icon: "timer", layer: "overlay", data: `${countdown ? "countdown " : ""}max=${Math.round(max)}`, t: r3(t0), d: r3(Math.max(0.05, t1 - t0)), ...(label ? { text: label } : {}) });
    return this;
  }
  /** the big call: a sound word at the centre of the picture (comic layer), on the bus as a bang */
  call(t: number, bn: string, en: string) { this.b.fx(t, say(this.c.lang, bn, en), "room"); return this; }
  /** the crowd around the field: idle, then a cheer on each moment (and a groan is simply idle again) */
  crowd(cheers: number[], opts: { pool?: string; region?: string; count?: number; formation?: "rows" | "ring" | "line" | "cluster" } = {}) {
    if (this.c.crowd === false) return this;
    const cfg = typeof this.c.crowd === "object" ? this.c.crowd : {};
    const keys: { t: number; state: "idle" | "cheer" }[] = [{ t: 0, state: "idle" }];
    for (const t of [...new Set(cheers.map(r3))].sort((a, b) => a - b)) {
      if (keys[keys.length - 1].state !== "cheer") keys.push({ t: r3(t), state: "cheer" });
      keys.push({ t: r3(Math.min(1, t + 0.22)), state: "idle" });
    }
    this.b.crowd({ id: "fans", kind: "people", pool: ident(cfg.pool ?? opts.pool) ?? "village", count: Math.round(clamp(fin(cfg.count ?? opts.count, 18), 4, 60)), region: cfg.region ?? opts.region ?? "far", formation: opts.formation ?? "rows", keys: keys.filter((k, i, a) => i === 0 || k.t > a[i - 1].t) });
    return this;
  }
}

/** shot time of a frame */
export const at = (f: number, len: number) => r3(f / Math.max(1, len));
export type SportPlan = ShotPatch & { sport: string; kind: string; events: { t: number; what: string; who?: string }[] };
