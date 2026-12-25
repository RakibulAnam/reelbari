import type { Purpose } from "../../../remotion/stage/cam";
import type { DirectorProfile, Moment } from "../../looks/direction/types";
import type { SceneMust } from "../../story/types";
import type { Facts, Look } from "./facts";
import { isEmpty } from "./setups";

/**
 * What the story record says must be seen (story/types.ts SceneMust), as the planner's own moments. With these at hand
 * nobody here reads the script's words again: the record says who does it, what with, and when the contact is.
 *
 * Example: { scene: 5, t0: .2, t1: .4, at: .29, who: ["asha", "bert"], things: ["lamp"], what: "asha give lamp", strict: true }
 *   -> a picture of both and the lamp from .45 s before the contact until .6 s after it
 */
export type Musts = readonly (readonly SceneMust[])[];
/** seconds before the contact at which its picture begins, and how long the result stands */
export const BEFORE = 0.5, HOLD = 0.62;
/** two contacts nearer than this are one picture: nobody can read two in less */
const ONE = 1.05;

/** what kind of picture a deed asks for: by the record's own word for it, which stands second in `what` */
const KIND: Record<string, Purpose> = {
  give: "thing", take: "thing", put: "thing", open: "thing", close: "thing", write: "thing", read: "thing", wear: "thing", takeoff: "thing", cut: "thing", cook: "thing",
  hug: "contact", pull: "contact", push: "contact", catch: "contact", hit: "contact", kick: "contact", bump: "contact", fall: "contact", slip: "contact", lift: "contact", carry: "contact", throw: "contact", drop: "contact", jump: "contact", shoot: "contact",
  laugh: "turn", cry: "turn", shout: "turn", nod: "turn", wipe: "turn", hide: "deed", feels: "turn", look: "look", search: "look", point: "look",
};
export const kindOf = (m: Pick<SceneMust, "what">): Purpose => { for (const w of m.what.toLowerCase().split(/\s+/)) if (KIND[w]) return KIND[w]; return "deed"; };

export type MustWin = { a: number; b: number; purpose: Purpose; who?: string; to?: string; thing?: string; must: boolean; frame?: string[]; cue?: Moment["cue"]; rank: number };
const uniq = (l: (string | undefined)[]): string[] => [...new Set(l.filter((x): x is string => !!x))];
const timeOf = (m: SceneMust): number => m.at ?? (m.t0 + m.t1) / 2;

const AT = / is at /;
/** the things and pieces a scene's pictures have in them besides the people, when there is room: what lies there, what somebody is at */
export const namedIn = (musts: readonly SceneMust[] | undefined): string[] => uniq((musts ?? []).filter((m) => !m.strict && !m.says && (AT.test(m.what) || / lies$/.test(m.what))).flatMap((m) => m.things ?? [])).slice(0, 3);
/** the cue of a deed: its place among the acts of the shot's clock (the actions first, then the cues of the record: plan.ts clockOf) */
function cueOf(m: SceneMust, f: Facts): Moment["cue"] {
  const cues = f.shot.cues ?? [], n = cues.findIndex((c) => (c.deed !== undefined && c.deed === m.deed) || Math.abs(c.t - timeOf(m)) < 0.004);
  return n < 0 ? undefined : { act: (f.shot.actions?.length ?? 0) + n };
}

/** The musts of one scene as windows in seconds. Strict ones never overlap: too near to each other they are one picture of all of them. */
export function mustWins(musts: readonly SceneMust[], f: Facts): MustWin[] {
  const here = (w: string) => f.here.includes(w), out: MustWin[] = [];
  const deeds = musts.filter((m) => !m.says && !AT.test(m.what) && m.who.some(here)).sort((a, b) => timeOf(a) - timeOf(b)), hard = deeds.filter((m) => m.strict);
  type Row = { m: SceneMust; first: number; last: number; who: string[]; things: string[] }; const rows: Row[] = [];
  for (const m of hard) {
    // (whatever drives up is seen when it is there, not when it sets off somewhere outside the picture)
    const comes = f.machines.find((q) => q.stops !== undefined && m.things?.includes(q.id))?.stops, at = Math.max(timeOf(m), Math.min(comes ?? 0, 1 - 0.7 / f.sec)) * f.sec, who = m.who.filter(here), p = rows.at(-1);
    if (p && at - p.last < ONE && uniq([...p.who, ...who]).length <= 5) { p.last = at; p.who = uniq([...p.who, ...who]); p.things = uniq([...p.things, ...(m.things ?? [])]); } else rows.push({ m, first: at, last: at, who, things: [...(m.things ?? [])] });
  }
  rows.forEach((r, k) => {
    const next = rows[k + 1], a = Math.max(k ? out.at(-1)!.b : 0, r.first - BEFORE), b = Math.min(f.sec, next ? Math.min(r.last + 1.1, next.first - BEFORE) : r.last + 1.1), cue = cueOf(r.m, f), thing = r.things[0];
    out.push({ a, b: Math.max(b, Math.min(f.sec, r.last + 0.55)), purpose: kindOf(r.m), who: r.who[0], ...(r.who[1] ? { to: r.who[1] } : {}), ...(thing ? { thing } : {}), must: true, frame: uniq([...r.who, ...(Object.values(f.holds).includes(thing) || f.machines.some((q) => q.id === thing) || /* (what lies there is as much what is told as what is held) */ f.shot.lays?.some((l) => l.thing === thing && !!l.at) ? [thing] : [])]), ...(cue ? { cue } : {}), rank: 9 });
  });
  for (const m of deeds) if (!m.strict) { const at = timeOf(m) * f.sec, who = m.who.filter(here); out.push({ a: at - BEFORE, b: at + 1.2, purpose: kindOf(m), who: who[0], ...(who[1] ? { to: who[1] } : {}), ...(m.things?.[0] ? { thing: m.things[0] } : {}), must: true, rank: 4 }); }
  return out;
}
/** who the scene is about at a second of it: whoever does the nearest deed */
export function doerAt(musts: readonly SceneMust[] | undefined, f: Facts, s: number): string | undefined {
  let best: string | undefined, d = Infinity; for (const m of musts ?? []) { const w = m.who.find((x) => f.here.includes(x)); if (!w || m.says) continue; const e = Math.abs(timeOf(m) * f.sec - s); if (e < d) { d = e; best = w; } }
  return best;
}

/** the most of a line that its speaker may be out of the picture */
const AWAY = 0.32;
/** Whoever speaks is seen for the greater part of the line: a listener or a thing gives its time back until that is so. */
export function speakersSeen(l: readonly Moment[], musts: Musts, facts: readonly Facts[]): Moment[] {
  const out = l.map((m) => ({ ...m }));
  musts.forEach((ms, i) => {
    for (const q of ms) {
      const say = q.says ? q.who[0] : undefined, f = facts[i]; if (!say || !f?.here.includes(say)) continue;
      const over = (m: Moment) => (m.scene === i ? Math.max(0, Math.min(m.t1, q.t1) - Math.max(m.t0, q.t0)) : 0), away = (m: Moment) => (m.frame?.length && m.must ? !m.frame.includes(say) : m.who !== say || !!m.by && !["person", "note", "border", "drawing", "panel", "reaction"].includes(m.by) || m.by === "reaction" && m.who !== say);
      for (let n = 0; n < 12; n++) {
        const gone = out.filter((m) => over(m) > 0 && away(m)); if (gone.reduce((a, m) => a + over(m), 0) <= AWAY * (q.t1 - q.t0)) break;
        const soft = gone.filter((m) => !(m.must && m.frame?.length)).sort((a, b) => over(b) - over(a))[0], m = soft ?? gone[0];
        if (soft) { if (m.who && m.who !== say) m.to = m.who; m.who = say; m.by = "person"; if (m.purpose !== "hook" && m.purpose !== "close-out" && m.purpose !== "turn") m.purpose = "talk"; } else m.frame = uniq([...(m.frame ?? []), say]);
      }
    }
  });
  return out;
}

/** how each director fills the time beside a deed: how many of its pictures go to somebody else who is there, and to whom */
const OTHERS: Record<DirectorProfile["telling"]["withWhom"], { every: number; from: number }> = { victim: { every: 2, from: 0 }, crowd: { every: 2, from: 1 }, watcher: { every: 3, from: 1 }, narrator: { every: 3, from: 0 }, doer: { every: 4, from: 2 } };
/**
 * A scene that goes on is not one picture of everybody: between two deeds some of the time goes to those who only look on.
 * Whom it goes to and how often is the director's (the one who stands by the victim looks at them, the doer's one hardly ever).
 */
export function othersToo(l: readonly Moment[], musts: Musts, facts: readonly Facts[], people: ReadonlySet<string>, p: DirectorProfile): Moment[] {
  const how = OTHERS[p.telling.withWhom]; let n = how.from, turn = how.from; const last = new Map<number, string | undefined>();
  return l.map((m, k) => {
    const f = facts[m.scene], strict = m.must && !!m.frame?.length; if (strict || m.must || f.say || isEmpty(m.by) || f.vehicles.length || f.borne.length || !/^(?:deed|result|look|listen|crowd)$/.test(m.purpose) || (m.t1 - m.t0) * f.sec < 0.9 || !l.some((x, j) => x.scene === m.scene && j !== k && x.must && x.frame?.length)) return m;
    if ((musts[m.scene] ?? []).some((q) => q.t0 < m.t1 && q.t1 > m.t0 && !q.strict)) return m; if (n++ % how.every) return m;
    const others = f.at0.filter((w) => people.has(w) && w !== m.who && w !== last.get(m.scene)); if (!others.length) return m; const who = others[turn++ % others.length]; last.set(m.scene, who);
    return { ...m, purpose: "listen" as const, who, ...(m.who ? { to: m.who } : {}), by: "person" as const };
  });
}

/** seconds a place may stand without its people */
const EMPTY_MOST: Partial<Record<DirectorProfile["id"], number>> = { retro3d: 0.7 };
/**
 * A picture with nobody in it is a breath, not a scene: once in a reel, short, never while somebody speaks or does what has
 * to be seen, and never of a room where somebody sits (their chair would stand there empty).
 */
export function fewEmpty(l: readonly Moment[], musts: Musts, facts: readonly Facts[], looks: (i: number) => readonly Look[], p: DirectorProfile): Moment[] {
  const out = l.map((m) => ({ ...m })), most = EMPTY_MOST[p.id] ?? 1; let had = false;
  out.forEach((m, k) => {
    if (!isEmpty(m.by)) return; const f = facts[m.scene], a = m.t0, b = m.t1, sat = looks(m.scene).some((q) => q.t >= a - 0.1 && q.t <= b + 0.1 && q.seated.length > 0), busy = (musts[m.scene] ?? []).some((q) => q.t0 < b - 0.01 && q.t1 > a + 0.01);
    const next = out[k + 1], prev = out[k - 1], d = (b - a) * f.sec;
    if (had || sat || busy || f.say || f.from + a * f.sec < 3 && p.id === "retro3d") { m.by = "person"; return; }
    if (d > most) { const cut = most / f.sec; if (m.purpose === "close-out" && prev?.scene === m.scene && !(prev.must && prev.frame?.length)) prev.t1 = m.t0 = m.t1 - cut; else if (next?.scene === m.scene && !(next.must && next.frame?.length)) next.t0 = m.t1 = m.t0 + cut; else { m.by = "person"; return; } }
    had = true;
  });
  return out;
}
