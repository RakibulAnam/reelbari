import type { ShotFrame } from "../../shotframe";
import { FLOOR, H, W } from "../../catalog";
import type { FaceBox } from "../../screenfit";
import { film } from "./ink";

/**
 * What the whole film is doing in one frame: the beat of the band, the mood the world is in, who runs and which way, the gag and
 * its take. The stage asks this style for a page before it draws anything (ArtStyle.page): there it is worked out once, and
 * the sky, the houses, the people and the film itself all go by it. Everything is px of the 1080 x 1920 picture. Pure.
 */
export type Mood = /** the band plays */ "glad" | /** something is wrong */ "worry" | /** a chase, a fight, water that comes */ "danger" | /** night, and something in it */ "fear" | /** a sad scene */ "grief" | /** a real disaster: nothing here has a face */ "real";
export type Lay = "stage" | "drum" | "seesaw" | "ladder" | "hole" | "plate" | "boots" | "balloon" | "bow" | "band";
export type Pic = { t: number; d: number; id: string; lay: Lay; turn?: number; gag?: { what: string; who?: string; at: Partial<Record<"set" | "again" | "freeze" | "hit" | "look", number>> }; up?: string; hole?: [number, number, number]; wall?: { does: string; plain?: true } };
export type Hose = { beat: { T: number; perBar: number; from: number; lead: number }; bounce: number; faces?: true; pics: Pic[]; is?: string; stage?: string; grave?: 1; real?: 1; open?: 1; end?: 1; /** a chase is over: who has whom by the wrist, from when on (0..1 of the scene) */ caught?: { who: string; by: string; t: number }; /** the many jump for joy from here on, 0..1 */ joy?: number };
export type Show = {
  /** the frame of the shot and of the reel, and frames in the shot */ f: number; g: number; dur: number;
  T: number; /** which beat of the reel, and how far through it */ n: number; u: number; /** 0..1: how much everything dances */ bounce: number;
  mood: Mood; is: string; /** things may have faces */ alive: boolean; inside: boolean; night: boolean;
  own: Hose | null; pic: Pic | null; /** frames since this picture began, and how many it has */ age: number; long: number;
  /** frames since the hit of the gag (below 0: before it), and whether the world holds its breath */ hit: number; still: boolean;
  /** the gag goes in threes: which of its three steps it is at (-1: none yet), and frames since that began */ step: number; since: number;
  /** a street of a town goes by under them, on foot */ paved: boolean; /** many are glad at once */ joy: boolean; /** two or more laugh together */ glee: boolean; /** somebody speaks in this shot */ talks: boolean; /** a hand that has to get to somebody far off: rubber stretches */ link: { who: string; by: string; k: number } | null; /** who sits on whose shoulders */ bear: { who: string; by: string[]; k: number } | null; /** who is drawn beside their place, px of the picture, and the top of the highest head when somebody is carried */ moved: Record<string, [number, number]>; crown?: number; /** who weeps, for whatever reason */ weeps: string | null; /** who holds whom, and how far the hold has come, 0..1 */ caught: { who: string; by: string; k: number } | null;
  faces: FaceBox[]; /** who matters now */ lead: { x: number; y: number; r: number } | null; /** the lowest foot of anybody, px */ feet: number;
  /** the line where the land ends, px */ line: number; /** which way the world runs under them, px a frame */ run: number;
  /** from the coordinates of a far or near row of the place to the picture */ x: (x: number, layer: string) => number; /** how large such a row is drawn */ k: (layer: string) => number;
  seed: number;
};
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180;
const REST: Show = { f: 0, g: 0, dur: 90, T: 15, n: 0, u: 0, bounce: 1, mood: "glad", is: "none", alive: true, inside: false, night: false, own: null, pic: null, age: 0, long: 90, hit: -999, still: false, step: -1, since: 0, paved: false, joy: false, glee: false, talks: false, link: null, bear: null, moved: {}, weeps: null, caught: null, faces: [], lead: null, feet: 1500, line: FLOOR, run: 0, x: (x) => x, k: () => 1, seed: 1 };
let now: Show = REST; const last: Show[] = [];
/** the frame that is being drawn; `g`: its frame in the reel (two shots meet at a cut, and each is drawn whole) */
export const show = (g?: number): Show => (g === undefined || now.g === g ? now : last.find((q) => q.g === g) ?? { ...now, g, n: Math.floor(g / now.T), u: (g / now.T) % 1 });

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export function readOwn(v: unknown): Hose {
  const o = (v ?? {}) as Partial<Hose>, b = o.beat; return { ...o, beat: b && num(b.T) && b.T > 3 ? b : { T: 15, perBar: 4, from: 0, lead: 0 }, bounce: num(o.bounce) ? clamp(o.bounce) : 1, pics: Array.isArray(o.pics) ? o.pics.filter((p) => p && num(p.t) && num(p.d) && typeof p.lay === "string") : [], ...(v ? {} : { faces: true as const }) };
}
const HOT = /^(?:chase|fight)$/, TENSE = /^(?:nervous|shock|scared|angry|sad|tired)$/, BRIGHT = /^(?:happy|love|excited|proud)$/;
export function put(sf: ShotFrame, dur: number, own: Hose | null): Show {
  const { pl } = sf, f = Math.round(pl.shotT * dur), g = pl.g, T = own?.beat.T ?? 15, inside = sf.p2.place ? !sf.p2.place.outdoor : pl.plan.place !== "outdoor", is = own?.is ?? "none";
  const pic = own?.pics.findLast((q) => Math.ceil(q.t * dur - 1e-6) <= f) ?? null, from = pic ? Math.max(0, Math.ceil(pic.t * dur - 1e-6)) : 0, long = Math.max(1, (pic ? Math.round(pic.d * dur) : dur)), age = f - from;
  // the gag's beats are those of the reel: the first one in the picture is where it is set up
  const g0 = g - age, lead0 = Math.ceil(g0 / T) * T - g0, gag = pic?.gag, on = (k: number | undefined) => (k === undefined ? 1e6 : lead0 + k * T), hit = gag ? age - on(gag.at.hit) : -999, still = !!gag && gag.at.freeze !== undefined && age >= on(gag.at.freeze) && hit < 0;
  // (somebody uneasy and nobody glad is enough: no sun beams over that)
  const tense = pl.actors.filter((a) => TENSE.test(String(a.mood))).length, bright = pl.actors.some((a) => BRIGHT.test(String(a.mood))), mood: Mood = own?.real ? "real" : own?.grave ? "grief" : is === "flood" ? (own?.stage === "after" ? "worry" : "danger") : HOT.test(is) ? (own?.stage === "after" ? "worry" : "danger") : is === "fear" || pl.blackout > 0.4 ? "fear" : tense > 0 && (!bright || tense >= pl.actors.length / 2) ? "worry" : "glad";
  const seen = sf.faces.filter((q) => q.x > -q.r * 0.6 && q.x < W + q.r * 0.6 && q.y > -q.r && q.y < H), sp = pl.speaker?.who, who = (gag?.who && seen.find((q) => q.who === gag.who)) || seen.find((q) => q.who === sp) || seen[0] || null;
  const cam = sf.solved?.cam, lens = cam?.kind === "lens" ? cam : null, far = 40, sub = lens ? Math.hypot(lens.eye[0], lens.eye[2] + 30) : 30, mid = Math.max(14, sub + 12);
  const kOf = (l: string) => (lens ? ((lens.f / 3000) * 30 * (l === "far" || l === "sky" ? 0.9 : 1)) / (l === "far" || l === "sky" ? far : l === "mid" ? mid : Math.max(8, sub)) : cam?.kind === "crop" ? cam.s : 1);
  const xOf = (x: number, l: string) => (lens ? W / 2 - lens.yaw * RAD * lens.f - (lens.eye[0] * lens.f) / (l === "far" || l === "sky" ? far : l === "mid" ? mid : Math.max(8, sub)) + (x - W / 2) * kOf(l) : cam?.kind === "crop" ? x * cam.s + cam.tx : x);
  const line = lens ? lens.cy - Math.tan(clamp(lens.pitch, -80, 80) * RAD) * lens.f + (lens.f * lens.eye[1]) / Math.max(95, lens.eye[1] * 14) : cam?.kind === "crop" ? FLOOR * cam.s + cam.ty : FLOOR, feet = Math.max(0, ...pl.actors.map((a) => { const q = seen.find((z) => z.who === a.who); return q ? q.y + q.r * 5.4 : 0; }));
  const run = sf.p2.travel && sf.p2.travelNow ? (sf.p2.travel.dir ?? 1) * clamp(sf.p2.travelNow.speed / 30, 0, 46) : 0;
  const marks = gag ? [gag.at.set, gag.at.again, gag.at.hit].map(on) : [], step = marks.reduce((k, m, i) => (age >= m ? i : k), -1), since = step < 0 ? 0 : age - marks[step];
  const tr = sf.p2.travel, sec = f / 30, load = pl.shot.binds?.find((b) => b.kind === "carry_person" && b.on && pl.shotT >= b.t), by = load ? [load.who].flat().filter((w): w is string => typeof w === "string" && w !== load.on) : [];
  const far1 = pl.shot.steps?.find((q) => /^(?:grip|hold|pull|catch)$/.test(q.do) && /\.(?:hand|arm|wrist)$/.test(String(q.target)) && !String(q.target).startsWith("self") && pl.shotT >= q.t && pl.shotT < q.t + q.d), linkK = far1 ? Math.min(1, ((pl.shotT - far1.t) * dur) / 5, ((far1.t + far1.d - pl.shotT) * dur) / 4) : 0;
  const more = { step, talks: !!sp, glee: pl.actors.filter((a) => /laugh/i.test(String(a.act?.name))).length > 1, link: far1 ? { who: String(far1.target).split(".")[0], by: far1.who, k: clamp(linkK) } : null, since, paved: !inside && !!tr && tr.carrier === "feet" && tr.through.length > 0 && tr.through.every((q) => q === "city"), joy: (own?.joy !== undefined && pl.shotT >= own.joy) || pl.actors.filter((a) => /cheer|celebr|clap|handsUp|dance|jump/i.test(String(a.act?.name))).length > 1, bear: load && by.length > 1 ? { who: String(load.on), by, k: clamp((sec - load.t * (dur / 30)) / 0.9) } : null, weeps: pl.shot.steps?.find((q) => q.do === "wipe")?.who ?? null, caught: own?.caught && pl.shotT >= own.caught.t ? { ...own.caught, k: clamp((f - own.caught.t * dur) / 8) } : null };
  const moved = away(seen, more.bear, more.weeps), men = by.map((w) => seen.find((q) => q.who === w)).filter((q): q is FaceBox => !!q), top = men.length > 1 ? Math.min(...men.map((q) => q.y - q.r * 6.2)) : undefined;
  now = { ...more, moved, ...(top !== undefined ? { crown: Math.max(300, top) } : {}), f, g, dur, T, n: Math.floor(g / T), u: (g / T) % 1, bounce: (own?.bounce ?? 1) * (mood === "fear" ? 0.15 : mood === "worry" ? 0.5 : mood === "grief" || mood === "real" ? 0.12 : 1), mood, is, alive: mood !== "real" && (own?.faces ?? false) === true, inside, night: pl.dark, own, pic, age, long, hit, still, faces: seen, lead: who, feet, line: Number.isFinite(line) ? line : FLOOR, run, x: xOf, k: kOf, seed: Math.abs(pl.seed | 0) };
  film(mood === "grief" || mood === "real" ? "silver" : mood === "fear" ? "cold" : "warm"); last.unshift(now); if (last.length > 12) last.pop(); return now;
}
/** whoever is carried sits high between the big heads of those who carry, not behind them; whoever weeps is not hidden behind anybody's head */
function away(l: FaceBox[], b: Show["bear"], weeps: string | null): Show["moved"] {
  const out: Show["moved"] = {}, of = (w: string) => l.find((f) => f.who === w);
  if (b) { const by = b.by.map(of).filter((f): f is FaceBox => !!f), me = of(b.who); if (me && by.length) { const x = by.reduce((q, f) => q + f.x, 0) / by.length, top = Math.min(...by.map((f) => f.y)), r = by[0].r, near = clamp((top + r * 3 - me.y) / (r * 3)), u = near * near * (3 - 2 * near); out[b.who] = [(x - me.x) * u, Math.min(0, top - r * 0.9 - (me.y + me.r * 3.1)) * u]; } }
  const w = weeps ? of(weeps) : undefined; if (w) { const o = l.filter((f) => f !== w && f.who !== b?.who && Math.abs(f.y - w.y) < w.r * 2).sort((p, q) => Math.abs(p.x - w.x) - Math.abs(q.x - w.x))[0]; if (o) { const side = w.x >= o.x ? 1 : -1, need = (o.r + w.r) * 1.25 - Math.abs(w.x - o.x), room = side > 0 ? W - w.r * 1.25 - w.x : w.x - w.r * 1.25; if (need > 0 && room > 0) out[w.who] = [side * Math.min(need, room, w.r * 1.6), 0]; } }
  return out;
}
/** 0 high .. 1 down: the beat as everything dances it; `off` beats late */
export const pulse = (off = 0, s: Show = now): number => { if (s.still) return 0; const v = (s.g / s.T + off) % 1, q = 0.5 - 0.5 * Math.cos(v * Math.PI * 2); return q * q * (3 - 2 * q); };
/** left, right, left: one swing to two beats, -1..1 */
export const swing = (off = 0, s: Show = now): number => (s.still ? 0 : Math.sin(((s.g / s.T + off) / 2) * Math.PI * 2));
/** a take: down like a spring in four frames, up too far, and home. -1 squashed .. 1 stretched */
export const take = (age: number): number => (age < 0 || age > 26 ? 0 : age < 4 ? -Math.sin((age / 4) * Math.PI * 0.5) : age < 7 ? -1 + ((age - 4) / 3) * 2 : Math.exp(-(age - 7) / 6.5) * Math.cos((age - 7) / 2.6));
/** the three goes of a gag: a little, more, and all of it. 0..1, up in three frames; the last one hangs in the air before it falls back like a spring */
export const kick = (s: Show = now): number => { if (s.step < 0) return 0; const a = s.since, hold = s.step === 2 ? 9 : 3, amp = [0.28, 0.55, 1][s.step]; return amp * (a < 3 ? (a + 1) / 4 : a < 3 + hold ? 1 : Math.exp(-(a - 3 - hold) / 5) * Math.cos((a - 3 - hold) / 2.2)); };
/** the world is a drum: how far below its top the ground lies here, px, and how far a house on it leans out, degrees */
export const drop = (x: number): number => 0.00021 * (x - W / 2) ** 2;
export const fan = (x: number): number => clamp((x - W / 2) * 0.0135, -11, 11);
