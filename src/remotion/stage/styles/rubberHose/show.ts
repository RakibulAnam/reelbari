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
export type Hose = { beat: { T: number; perBar: number; from: number; lead: number }; bounce: number; faces?: true; pics: Pic[]; is?: string; stage?: string; grave?: 1; real?: 1; open?: 1; end?: 1 };
export type Show = {
  /** the frame of the shot and of the reel, and frames in the shot */ f: number; g: number; dur: number;
  T: number; /** which beat of the reel, and how far through it */ n: number; u: number; /** 0..1: how much everything dances */ bounce: number;
  mood: Mood; is: string; /** things may have faces */ alive: boolean; inside: boolean; night: boolean;
  own: Hose | null; pic: Pic | null; /** frames since this picture began, and how many it has */ age: number; long: number;
  /** frames since the hit of the gag (below 0: before it), and whether the world holds its breath */ hit: number; still: boolean;
  faces: FaceBox[]; /** who matters now */ lead: { x: number; y: number; r: number } | null; /** the lowest foot of anybody, px */ feet: number;
  /** the line where the land ends, px */ line: number; /** which way the world runs under them, px a frame */ run: number;
  /** from the coordinates of a far or near row of the place to the picture */ x: (x: number, layer: string) => number; /** how large such a row is drawn */ k: (layer: string) => number;
  seed: number;
};
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180;
const REST: Show = { f: 0, g: 0, dur: 90, T: 15, n: 0, u: 0, bounce: 1, mood: "glad", is: "none", alive: true, inside: false, night: false, own: null, pic: null, age: 0, long: 90, hit: -999, still: false, faces: [], lead: null, feet: 1500, line: FLOOR, run: 0, x: (x) => x, k: () => 1, seed: 1 };
let now: Show = REST; const last: Show[] = [];
/** the frame that is being drawn; `g`: its frame in the reel (two shots meet at a cut, and each is drawn whole) */
export const show = (g?: number): Show => (g === undefined || now.g === g ? now : last.find((q) => q.g === g) ?? { ...now, g, n: Math.floor(g / now.T), u: (g / now.T) % 1 });

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export function readOwn(v: unknown): Hose {
  const o = (v ?? {}) as Partial<Hose>, b = o.beat; return { ...o, beat: b && num(b.T) && b.T > 3 ? b : { T: 15, perBar: 4, from: 0, lead: 0 }, bounce: num(o.bounce) ? clamp(o.bounce) : 1, pics: Array.isArray(o.pics) ? o.pics.filter((p) => p && num(p.t) && num(p.d) && typeof p.lay === "string") : [], ...(v ? {} : { faces: true as const }) };
}
const HOT = /^(?:chase|fight)$/, TENSE = /^(?:nervous|shock|scared|angry)$/;
export function put(sf: ShotFrame, dur: number, own: Hose | null): Show {
  const { pl } = sf, f = Math.round(pl.shotT * dur), g = pl.g, T = own?.beat.T ?? 15, inside = sf.p2.place ? !sf.p2.place.outdoor : pl.plan.place !== "outdoor", is = own?.is ?? "none";
  const pic = own?.pics.findLast((q) => Math.ceil(q.t * dur - 1e-6) <= f) ?? null, from = pic ? Math.max(0, Math.ceil(pic.t * dur - 1e-6)) : 0, long = Math.max(1, (pic ? Math.round(pic.d * dur) : dur)), age = f - from;
  // the gag's beats are those of the reel: the first one in the picture is where it is set up
  const g0 = g - age, lead0 = Math.ceil(g0 / T) * T - g0, gag = pic?.gag, on = (k: number | undefined) => (k === undefined ? 1e6 : lead0 + k * T), hit = gag ? age - on(gag.at.hit) : -999, still = !!gag && gag.at.freeze !== undefined && age >= on(gag.at.freeze) && hit < 0;
  const tense = pl.actors.filter((a) => TENSE.test(String(a.mood))).length, mood: Mood = own?.real ? "real" : own?.grave ? "grief" : is === "flood" ? (own?.stage === "after" ? "worry" : "danger") : HOT.test(is) ? (own?.stage === "after" ? "worry" : "danger") : is === "fear" || pl.blackout > 0.4 ? "fear" : tense > 0 && tense >= pl.actors.length / 2 ? "worry" : "glad";
  const seen = sf.faces.filter((q) => q.x > -q.r * 0.6 && q.x < W + q.r * 0.6 && q.y > -q.r && q.y < H), sp = pl.speaker?.who, who = (gag?.who && seen.find((q) => q.who === gag.who)) || seen.find((q) => q.who === sp) || seen[0] || null;
  const cam = sf.solved?.cam, lens = cam?.kind === "lens" ? cam : null, far = 40, sub = lens ? Math.hypot(lens.eye[0], lens.eye[2] + 30) : 30, mid = Math.max(14, sub + 12);
  const kOf = (l: string) => (lens ? ((lens.f / 3000) * 30 * (l === "far" || l === "sky" ? 0.9 : 1)) / (l === "far" || l === "sky" ? far : l === "mid" ? mid : Math.max(8, sub)) : cam?.kind === "crop" ? cam.s : 1);
  const xOf = (x: number, l: string) => (lens ? W / 2 - lens.yaw * RAD * lens.f - (lens.eye[0] * lens.f) / (l === "far" || l === "sky" ? far : l === "mid" ? mid : Math.max(8, sub)) + (x - W / 2) * kOf(l) : cam?.kind === "crop" ? x * cam.s + cam.tx : x);
  const line = lens ? lens.cy - Math.tan(clamp(lens.pitch, -80, 80) * RAD) * lens.f + (lens.f * lens.eye[1]) / Math.max(95, lens.eye[1] * 14) : cam?.kind === "crop" ? FLOOR * cam.s + cam.ty : FLOOR, feet = Math.max(0, ...pl.actors.map((a) => { const q = seen.find((z) => z.who === a.who); return q ? q.y + q.r * 5.4 : 0; }));
  const run = sf.p2.travel && sf.p2.travelNow ? (sf.p2.travel.dir ?? 1) * clamp(sf.p2.travelNow.speed / 30, 0, 46) : 0;
  now = { f, g, dur, T, n: Math.floor(g / T), u: (g / T) % 1, bounce: (own?.bounce ?? 1) * (mood === "fear" ? 0.15 : mood === "worry" ? 0.5 : mood === "grief" || mood === "real" ? 0.12 : 1), mood, is, alive: mood !== "real" && (own?.faces ?? false) === true, inside, night: pl.dark, own, pic, age, long, hit, still, faces: seen, lead: who, feet, line: Number.isFinite(line) ? line : FLOOR, run, x: xOf, k: kOf, seed: Math.abs(pl.seed | 0) };
  film(mood === "grief" || mood === "real" ? "silver" : mood === "fear" ? "cold" : "warm"); last.unshift(now); if (last.length > 12) last.pop(); return now;
}
/** 0 high .. 1 down: the beat as everything dances it; `off` beats late */
export const pulse = (off = 0, s: Show = now): number => { if (s.still) return 0; const v = (s.g / s.T + off) % 1, q = 0.5 - 0.5 * Math.cos(v * Math.PI * 2); return q * q * (3 - 2 * q); };
/** left, right, left: one swing to two beats, -1..1 */
export const swing = (off = 0, s: Show = now): number => (s.still ? 0 : Math.sin(((s.g / s.T + off) / 2) * Math.PI * 2));
/** a take: down like a spring in four frames, up too far, and home. -1 squashed .. 1 stretched */
export const take = (age: number): number => (age < 0 || age > 26 ? 0 : age < 4 ? -Math.sin((age / 4) * Math.PI * 0.5) : age < 7 ? -1 + ((age - 4) / 3) * 2 : Math.exp(-(age - 7) / 6.5) * Math.cos((age - 7) / 2.6));
/** the world is a drum: how far below its top the ground lies here, px, and how far a house on it leans out, degrees */
export const drop = (x: number): number => 0.00021 * (x - W / 2) ** 2;
export const fan = (x: number): number => clamp((x - W / 2) * 0.0135, -11, 11);
