import type { P3 } from "../recipe/math";
import { hash32 } from "../stage/seed";
import { carry, getsAbout, mine, shaken, wayOf, type Ev, type Way, held } from "./onfoot";
import { STANDS, type Carried } from "./support";
import type { Arena, Play1, WorldBlock, WorldNow } from "./types";

/**
 * GAMES IN METRES. A game is its shape: an area with lines, things that stand on it, sides, a ball or none, and what
 * counts as winning. The known ones are rows of numbers; one nobody knows is read from the words into the same shape
 * (lib side: sports/contest.ts) and played by the same code. Nothing here knows a sport by its name.
 *
 * `arena` is written as the shot sees it: origin where the deed is done, the target away from us (-z). A post held by somebody of
 * the cast is written "striker:rafi". `play` are the moments of ONE contest; a contest that runs over several shots has some of
 * them in each. The flight of the ball is made from the points where it is touched, so foot, glove and net are where the ball is.
 */
export type Role = string;
export type Touch1 = { sec: number; at: P3; who?: string; via: Play1["via"] | "net" | "ground" | "target"; result?: string };
export type PlayerNow = { id: string; role: Role; who?: string; side?: string; at: P3; yaw: number; h: number; by: "feet" | "none" | "back"; free: Carried; act: "ready" | "watch" | "run" | "strike" | "dive" | "cheer" | "slump" | "down" | "sit"; /** what is in the hands, from the grip to its tip */ tool?: { what: string; a: P3; b: P3; /** the hand that draws the string of a bow */ c?: P3 }; /** how far along a stride, 0..1 */ step: number; /** the stage has this one again */ freed?: boolean };
export type GameNow = {
  ball?: { at: P3; r: number; what: string; turn: number; held?: string; /** an arrow points where it is going */ dir?: P3 };
  /** something gave way: the net where the ball went in, a wicket, a stack; `ago` seconds */
  hit?: { at: P3; k: number; ago: number; what: string };
  players: PlayerNow[]; touches: Touch1[]; result?: string; ago: number;
  /** where a race begins in this scene (z): the start line, the edge of the pool */
  edge?: number;
};
const TAU = Math.PI * 2, RAD = Math.PI / 180;
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a: number, b: number, u: number) => a + (b - a) * u, soft = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a || 1e-9)); return u * u * (3 - 2 * u); };
const mix3 = (a: P3, b: P3, u: number): P3 => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)], add = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const flat = (a: P3, b: P3) => Math.hypot(b[0] - a[0], b[2] - a[2]), toward = (a: P3, b: P3): P3 => { const d = flat(a, b) || 1; return [(b[0] - a[0]) / d, 0, (b[2] - a[2]) / d]; }, yawOf = (d: P3) => (Math.atan2(d[0], d[2]) * 180) / Math.PI;
/** a value through keys [t, v], soft at each */
const keyed = (k: readonly (readonly [number, number])[], t: number): number => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return mix(k[i - 1][1], k[i][1], soft(k[i - 1][0], k[i][0], t)); return k[k.length - 1][1]; };

// ───────────── the rows ─────────────
export type Ball = NonNullable<Arena["ball"]>;
/**
 * A game as numbers. Lines and uprights: x from the middle, z from the target's end towards the players. `from`: how far off the
 * target the deed is done; `others`: who else is near it, [role, side, x, z] seen from the deed; `run`: metres of run-up.
 * `speed` of the ball in m/s, as a film shows it (a hard shot takes half a second to arrive, or nobody sees it).
 */
export type Game = { id: string; area: [number, number]; lines: Arena["lines"]; uprights: Arena["uprights"]; ball?: Ball; goal: Arena["goal"]; via: Play1["via"]; from: number; keeper?: string; others?: [string, "a" | "b", number, number][]; run?: number; speed: number; peak: number; tool?: string; serve?: Play1["via"] };
const L = (...at: number[]) => ({ d: "line" as const, at }), Rc = (...at: number[]) => ({ d: "rect" as const, at }), C = (...at: number[]) => ({ d: "circle" as const, at }), Ar = (...at: number[]) => ({ d: "arc" as const, at }), Ln = (n: number, ...at: number[]) => ({ d: "lane" as const, at, n });
const ROUND = (what: string, r: number, bounce: number, drag = 0.3, curve = 0): Ball => ({ what, r, bounce, drag, ...(curve ? { curve } : {}) });
const TEAM: Game["others"] = [["mate", "a", -3.4, -1.6], ["back", "b", 2.9, -3.6], ["back", "b", -1.9, -5.2], ["mate", "a", 4.6, -0.4]];
/** sizes: the rules of FIFA, MCC, FIBA, ITF, BWF, FIVB, FIH, World Athletics, World Aquatics, IBA and the kabaddi federations */
export const GAMES: Record<string, Game> = {
  football: { id: "football", area: [68, 105], lines: [Rc(-34, 0, 34, 105), Rc(-20.16, 0, 20.16, 16.5), Rc(-9.16, 0, 9.16, 5.5), C(0, 11, 0.11), Ar(0, 11, 9.15, 37, 143), L(-34, 52.5, 34, 52.5), C(0, 52.5, 9.15)], uprights: [{ what: "goal", at: [0, 0], h: 2.44, w: 7.32 }], ball: ROUND("football", 0.11, 0.65, 0.3, 0.5), goal: "into", via: "foot", from: 11, keeper: "keeper", others: TEAM, run: 2.6, speed: 17, peak: 0.5 },
  hockey: { id: "hockey", area: [55, 91.4], lines: [Rc(-27.5, 0, 27.5, 91.4), Ar(-1.83, 0, 14.63, 90, 180), Ar(1.83, 0, 14.63, 0, 90), L(-1.83, 14.63, 1.83, 14.63), C(0, 6.4, 0.08)], uprights: [{ what: "goal", at: [0, 0], h: 2.14, w: 3.66 }], ball: ROUND("ball", 0.037, 0.4), goal: "into", via: "bat", from: 9, keeper: "keeper", others: TEAM, run: 1.4, speed: 18, peak: 0.2, tool: "hockey_stick" },
  handball: { id: "handball", area: [20, 40], lines: [Rc(-10, 0, 10, 40), Ar(0, 0, 6, 0, 180), L(-10, 20, 10, 20)], uprights: [{ what: "goal", at: [0, 0], h: 2, w: 3 }], ball: ROUND("ball", 0.093, 0.7), goal: "into", via: "hand", from: 7, keeper: "keeper", run: 2, speed: 16, peak: 0.2 },
  basketball: { id: "basketball", area: [15, 28], lines: [Rc(-7.5, 0, 7.5, 28), Rc(-2.45, 0, 2.45, 5.8), Ar(0, 5.8, 1.8, 0, 180), Ar(0, 1.575, 6.75, 12, 168), L(-7.5, 14, 7.5, 14), C(0, 14, 1.8)], uprights: [{ what: "hoop", at: [0, 1.575], h: 3.05, w: 0.45 }], ball: ROUND("basketball", 0.12, 0.75), goal: "into", via: "hand", from: 5.2, others: [["back", "b", 0.9, -1.7], ["mate", "a", -2.7, -1.9], ["back", "b", -1.9, -3]], speed: 6.2, peak: 1.35 },
  cricket: { id: "cricket", area: [130, 130], lines: [Rc(-1.525, 1.22, 1.525, 21.34), L(-1.83, 2.44, 1.83, 2.44), L(-1.32, 1.22, 1.32, 1.22), L(-1.83, 20.12, 1.83, 20.12), L(-1.32, 21.34, 1.32, 21.34), C(0, 11.28, 65)], uprights: [{ what: "stumps", at: [0, 1.22], h: 0.711, w: 0.2286 }, { what: "stumps", at: [0, 21.34], h: 0.711, w: 0.2286 }], ball: ROUND("cricket_ball", 0.036, 0.55, 0.2), goal: "past", via: "bat", serve: "hand", from: 20.1, others: [["bowler", "b", -0.5, -17.3], ["fielder", "b", 6.5, -14], ["fielder", "b", -7, -21], ["runner", "a", 1.7, -18.2]], speed: 21, peak: 9, tool: "bat" },
  baseball: { id: "baseball", area: [27.43, 27.43], lines: [L(0, 0, 19.4, 19.4), L(0, 0, -19.4, 19.4)], uprights: [], ball: ROUND("ball", 0.037, 0.5, 0.2), goal: "past", via: "bat", serve: "hand", from: 18.4, others: [["bowler", "b", 0, -18.4], ["fielder", "b", 7, -20], ["fielder", "b", -8, -19]], speed: 23, peak: 9, tool: "round_bat" },
  tennis: { id: "tennis", area: [10.97, 23.77], lines: [Rc(-5.485, 0, 5.485, 23.77), Rc(-4.115, 0, 4.115, 23.77), Rc(-4.115, 5.485, 4.115, 18.285), L(0, 5.485, 0, 18.285)], uprights: [{ what: "net", at: [0, 11.885], h: 0.99, w: 12.8 }], ball: ROUND("tennis_ball", 0.033, 0.72), goal: "over", via: "racket", from: 8.6, speed: 12.5, peak: 0.55, tool: "racket" },
  badminton: { id: "badminton", area: [6.1, 13.4], lines: [Rc(-3.05, 0, 3.05, 13.4), Rc(-2.59, 0.76, 2.59, 12.64), L(-3.05, 4.72, 3.05, 4.72), L(-3.05, 8.68, 3.05, 8.68), L(0, 0, 0, 4.72), L(0, 8.68, 0, 13.4)], uprights: [{ what: "net", at: [0, 6.7], h: 1.55, w: 6.1 }], ball: ROUND("shuttle", 0.04, 0, 1.6), goal: "over", via: "racket", from: 3.6, speed: 7.5, peak: 1.5, tool: "racket" },
  volleyball: { id: "volleyball", area: [9, 18], lines: [Rc(-4.5, 0, 4.5, 18), L(-4.5, 6, 4.5, 6), L(-4.5, 12, 4.5, 12)], uprights: [{ what: "net", at: [0, 9], h: 2.43, w: 9.5 }], ball: ROUND("volleyball", 0.105, 0.4), goal: "over", via: "hand", from: 4, others: [["mate", "a", -1.8, -1], ["mate", "a", 2, 0.4], ["back", "b", -0.75, -5.45], ["back", "b", 2, -8]], speed: 7.5, peak: 1.5 },
  table_tennis: { id: "table_tennis", area: [1.525, 2.74], lines: [], uprights: [{ what: "table", at: [0, 1.37], h: 0.76, w: 1.525 }], ball: ROUND("ball", 0.02, 0.8), goal: "over", via: "racket", from: 1.75, speed: 5.2, peak: 0.22, tool: "paddle" },
  kabaddi: { id: "kabaddi", area: [10, 13], lines: [Rc(-5, 0, 5, 13), L(-4, 0, -4, 13), L(4, 0, 4, 13), L(-5, 6.5, 5, 6.5), L(-4, 2.75, 4, 2.75), L(-4, 1.75, 4, 1.75), L(-4, 10.25, 4, 10.25)], uprights: [], goal: "touch", via: "hand", from: 5.2, others: [["back", "b", -2.4, -2.5], ["back", "b", -1.3, -3.4], ["back", "b", 0.3, -3.9], ["back", "b", 1.8, -3.5], ["back", "b", 2.8, -2.6]], run: 1.8, speed: 4, peak: 0 },
  boxing: { id: "boxing", area: [6.1, 6.1], lines: [], uprights: [{ what: "ring", at: [0, 3.05], h: 1.3, w: 6.1 }], goal: "down", via: "hand", from: 3.05, speed: 9, peak: 0 },
  wrestling: { id: "wrestling", area: [9, 9], lines: [C(0, 4.5, 4.5), C(0, 4.5, 3.5)], uprights: [], goal: "down", via: "body", from: 4.5, speed: 5, peak: 0 },
  running: { id: "running", area: [9.76, 100], lines: [Ln(8, -4.88, 0, 4.88, 100), L(-4.88, 0, 4.88, 0)], uprights: [{ what: "tape", at: [0, 0], h: 1.1, w: 9.76 }], goal: "first", via: "body", from: 0, speed: 7.5, peak: 0 },
  swimming: { id: "swimming", area: [25, 50], lines: [Ln(8, -10, 0, 10, 50)], uprights: [], goal: "first", via: "body", from: 0, speed: 1.9, peak: 0, tool: "water" },
};

/**
 * A game as the shot sees it: origin at the deed. `cast`: who of the cast holds which post ("striker", "keeper", "bowler", a lane "r1");
 * `n`: how many run or swim. Everybody else is somebody without a name.
 */
export function arenaOf(g: Game, cast: Record<Role, string> = {}, o: { from?: number; alone?: boolean; n?: number } = {}): Arena {
  const D = o.from ?? g.from, at = (r: Role) => (cast[r] ? `${r}:${cast[r]}` : r), sh = (l: Arena["lines"][number]): Arena["lines"][number] => { const z = (v: number) => +(v - D).toFixed(3), a = l.at; return l.d === "circle" || l.d === "arc" ? { ...l, at: [a[0], z(a[1]), ...a.slice(2)] } : { ...l, at: [a[0], z(a[1]), a[2], z(a[3])] }; };
  // the side that comes at us in a net game has the same half on the other side of the net; a race runs towards us, over the line
  const over = g.goal === "over", net = g.uprights.find((u) => u.what === "net" || u.what === "table"), D2 = over && net ? net.at[1] : 0, shift = over ? D2 + D : D;
  const lines = g.lines.map((l) => (over ? { ...l, at: l.d === "circle" || l.d === "arc" ? [l.at[0], l.at[1] - shift, ...l.at.slice(2)] : [l.at[0], l.at[1] - shift, l.at[2], l.at[3] - shift] } : g.goal === "first" ? { ...l, at: [l.at[0], -l.at[1] - 1.2, l.at[2], -l.at[3] - 1.2] } : sh(l)));
  const uprights = g.uprights.map((u) => ({ ...u, at: [u.at[0], g.goal === "first" ? -1.2 : +(u.at[1] - shift).toFixed(3)] as [number, number] }));
  const posts: Arena["posts"] = [], put = (role: Role, side: string, x: number, z: number, faces: string, keeps?: Arena["posts"][number]["keeps"]) => posts.push({ role: at(role), side, at: [x, z], faces, ...(keeps ? { keeps } : {}) });
  if (g.goal === "first") { const lane = g.lines.find((l) => l.d === "lane")!, n = clamp(o.n ?? 4, 2, 6), w = (lane.at[2] - lane.at[0]) / (lane.n ?? 8); for (let i = 0; i < n; i++) put(`r${i + 1}`, i ? "b" : "a", (Math.ceil(i / 2) * (i % 2 ? -1 : 1) + 0.5) * w, -1.2, "goal", "lane"); }
  else if (g.goal === "down") { /* boxers keep out of reach and step in for a blow; wrestlers hold each other */ const gap = g.via === "body" ? 0.46 : 0.76; put("striker", "a", -gap, 0, "keeper"); put("keeper", "b", gap, 0, "striker"); }
  else if (g.goal === "over") { /* (at a table nobody walks after the ball: the table is in the way) */ const zone = g.tool === "paddle" ? undefined : "zone" as const; put("striker", "a", -0.35, 0.5, "ball", zone); put("keeper", "b", 0.5, -2 * D - (g.via === "racket" && D > 3 ? 0.6 : 0.2), "ball", zone); }
  else if (g.goal === "past") put("striker", "a", -0.62, 0.05, "ball");
  else if (g.goal === "touch") put("striker", "a", 0, 0.4, "ball");
  else { put("striker", "a", 0, g.via === "foot" ? 0.42 : 0.3, "goal"); if (g.keeper) put(g.keeper === "keeper" ? "keeper" : g.keeper, "b", 0, -D + 0.45, "ball", "line"); }
  if (!o.alone) for (const [role, side, x, z] of g.others ?? []) put(posts.some((p) => p.role.split(":")[0] === role) ? `${role}${posts.length}` : role, side, x, z, "ball", role === "runner" || role === "bowler" ? undefined : "zone");
  return { area: g.area, lines, uprights, sides: [{ id: "a", faces: 180, colour: 0 }, { id: "b", faces: 0, colour: 1 }], posts, ...(g.ball ? { ball: g.ball } : {}), goal: g.goal };
}
export const splitRole = (role: string): { role: Role; who?: string } => { const i = role.indexOf(":"); return i < 0 ? { role } : { role: role.slice(0, i), who: role.slice(i + 1) }; };

// ───────────── the flight ─────────────
/** height on the way from y0 to y1 with its top at h */
export function arcY(y0: number, y1: number, h: number, u: number): number { const A = Math.max(1e-6, h - y0), B = Math.max(1e-6, h - y1), v = 2 * A + 2 * Math.sqrt(A * B), a = (v * v) / (2 * A); return y0 + v * u - (a * u * u) / 2; }
/** a ball that falls, bounces and comes to rest */
export function dropY(y0: number, vy: number, e: number, r: number, t: number, g = 9.8): number {
  let y = Math.max(r, y0), v = vy, left = t;
  for (let i = 0; i < 7; i++) { const T = (v + Math.sqrt(v * v + 2 * g * Math.max(0, y - r))) / g; if (left <= T) return Math.max(r, y + v * left - (g * left * left) / 2); left -= T; v = Math.abs(v - g * T) * e; y = r; if (v < 0.35) return r; }
  return r;
}
type Leg = { t0: number; t1: number; a: P3; b: P3; h: number; /** share of the way at which it touches the ground */ bounce?: number; curve: number; drag: number; u0: number };
function onLeg(l: Leg, sec: number, r: number): P3 {
  const u = l.u0 + (1 - l.u0) * clamp((sec - l.t0) / Math.max(1e-6, l.t1 - l.t0)), k = l.drag * 0.5, s = k > 0.01 ? (1 - Math.exp(-k * u)) / (1 - Math.exp(-k)) : u, d = toward(l.a, l.b), side = l.curve * Math.sin(Math.PI * s) * 0.6;
  let y: number; if (l.bounce) { const q = l.bounce; y = s < q ? arcY(l.a[1], r, Math.max(l.h, l.a[1] + 0.01), s / q) : arcY(r, l.b[1], Math.max(l.b[1], r) + 0.06 + 0.1 * l.b[1], (s - q) / (1 - q)); } else y = arcY(l.a[1], l.b[1], Math.max(l.h, l.a[1] + 0.005, l.b[1] + 0.005), s);
  return [mix(l.a[0], l.b[0], s) - d[2] * side, y, mix(l.a[2], l.b[2], s) + d[0] * side];
}

export type GameMoment = { sec: number; dur: number; seed?: number; height?: (who: string) => number };
type Post = { id: string; role: Role; who?: string; side?: string; at: P3; faces?: string; keeps?: string; h: number };
type Story = { posts: Post[]; evs: Ev[]; legs: Leg[]; touches: Touch1[]; end?: { sec: number; at: P3; dir: P3; ev: Ev; v: number }; target?: Arena["uprights"][number]; r: number; strike?: Ev; goal?: P3; /** players get about in it (onfoot.ts) */ about?: boolean; /** the ball is on the ring from this second */ rim?: number };
const stories = new WeakMap<object, Map<string, Story>>();
const isWin = (r?: string) => !!r && /^(?:goal|in|six|four|point|touch|win|down|score|hit)$/.test(r);

/** where the ball is when this one touches it: before the foot, on the bat, in the gloves. `aim`: the way they play it */
function reachOf(p: Post, via: Play1["via"], aim: P3, r: number, serve = false): P3 {
  const h = p.h, right: P3 = [-aim[2], 0, aim[0]], f = (a: number, y: number, s = 0): P3 => [p.at[0] + aim[0] * a * h + right[0] * s * h, p.at[1] + y, p.at[2] + aim[2] * a * h + right[2] * s * h];
  return via === "foot" ? f(0.25, r) : via === "head" ? f(0.08, 1.02 * h + r) : via === "bat" ? f(0.36, 0.3 * h, 0.06) : via === "racket" ? f(0.3, serve ? 1.3 * h : 0.64 * h, 0.34) : via === "body" ? f(0.2, 0.6 * h) : f(0.24, 1.14 * h, 0.06);
}
const missed = (e: Pick<Play1, "phase" | "via" | "result">): boolean => e.phase === "contact" && e.via === "bat" && /miss/.test(e.result ?? "");
/** all of a shot's contest that does not change from frame to frame */
function storyOf(arena: Arena, play: readonly Play1[], c: GameMoment): Story {
  const H = (w?: string) => (w ? c.height?.(w) : undefined) ?? 1.72, key = `${c.dur.toFixed(3)}|${arena.posts.map((p) => (p.h ?? H(splitRole(p.role).who)).toFixed(3)).join()}`; let had = stories.get(play); if (!had) stories.set(play, (had = new Map())); const hit = had.get(key); if (hit) return hit;
  const posts: Post[] = arena.posts.map((p) => { const { role, who } = splitRole(p.role); return { id: who ?? role, role, who, side: p.side, at: [p.at[0], 0, p.at[1]] as P3, faces: p.faces, keeps: p.keeps, h: p.h ?? H(who) }; });
  const find = (id?: string) => posts.find((p) => p.id === id || p.role === id), r = arena.ball?.r ?? 0.05, evs: Ev[] = play.map((e) => ({ ...e, sec: e.t * c.dur, ...(e.d !== undefined ? { dur: e.d * c.dur } : {}) })).sort((a, b) => a.sec - b.sec);
  const target = arena.uprights.find((u) => /goal|hoop|stumps|basket|ring|hole|stack|pins|target|tape/.test(u.what)) ?? arena.uprights[0], legs: Leg[] = [], touches: Touch1[] = [], net = arena.uprights.find((u) => u.what === "net" || u.what === "table");
  const goal: P3 | undefined = target ? [target.at[0], target.what === "goal" ? target.h * 0.55 : target.h * (target.what === "stumps" ? 0.7 : 1), target.at[1]] : undefined, center: P3 = [0, 0, 0];
  const lead = (e?: Ev) => (e ? find(e.who) : undefined), hits = evs.filter((e) => e.phase === "serve" || e.phase === "contact" || e.phase === "travel" || e.phase === "take"), end = evs.find((e) => e.phase === "result"), about = getsAbout(evs), rim = evs.find((e) => e.phase === "rim");
  /** a player where they are at that second */ const then = (p: Post | undefined, sec: number): Post | undefined => (p && about ? { ...p, at: wayOf(p, evs, sec).at } : p);
  // a point for every touch first, from the way it is played; then the ways between them
  const spot = (e: Ev): P3 | undefined => (Array.isArray(e.to) ? (e.to as P3) : typeof e.to === "string" ? (then(find(e.to), hits[hits.indexOf(e) + 1]?.sec ?? e.sec + 0.6)?.at ?? (e.to === "goal" || e.to === target?.what ? goal : undefined)) : undefined);
  const pts = hits.map((e, i) => { const p = then(lead(e), e.sec), next = hits[i + 1], to = spot(e) ?? lead(next)?.at ?? goal ?? center, prev = lead(hits[i - 1]); if (!p) return add(center, [0, r, 0]); if (e.phase === "take") { const q = lead(hits[i - 1]); return e.via === "foot" ? reachOf(p, "foot", toward(p.at, goal ?? to), r) : add(add(p.at, toward(p.at, q?.at ?? to), 0.24 * p.h), [0, 0.78 * p.h, 0]); } const way = toward(p.at, e.phase === "contact" && arena.goal === "past" ? (prev ?? find("bowler"))?.at ?? to : to), on: P3 = arena.tool === "bow" ? add(add(p.at, [0, 0.81 * p.h, 0]), way, 0.36 * p.h) : arena.goal === "touch" && typeof e.to === "string" && find(e.to) ? /* (a hand on the chest, not in the air) */ add(add(find(e.to)!.at, [0, 0.7 * find(e.to)!.h, 0]), way, -0.13 * find(e.to)!.h) : reachOf(p, e.via, way, r, e.phase === "serve"); /* (a stroke that misses: the ball goes by between bat and body) */ return missed(e) ? add(on, [-way[2], 0, way[0]], 0.24 * p.h) : on; });
  let v = 8, dir: P3 = [0, 0, -1], last: P3 = pts[pts.length - 1] ?? goal ?? center;
  if (arena.ball) hits.forEach((e, i) => {
    if (e.phase === "take") { last = pts[i]; return; } const a = pts[i], next = hits[i + 1], stop0 = rim ?? end, stop = stop0 && (!next || stop0.sec <= next.sec) ? stop0 : undefined, aimed = rim && stop === rim && goal ? add(goal, [0, r, 0]) : spot(e);
    // where it goes: into the next one's hands or onto their bat, or to the point it was played at
    const b: P3 = next && !stop ? pts[i + 1] : aimed ? (Array.isArray(e.to) || !find(e.to as string) ? aimed : reachOf(find(e.to as string)!, "hand", toward(aimed, a), r)) : goal ?? add(a, [0, 0, -12]);
    const dist = Math.max(0.4, flat(a, b)), own = dist / speedOf(arena, e, dist), t1 = next && !stop ? next.sec : stop ? Math.max(stop.sec, e.sec + 0.12) : e.sec + own;
    let h = Math.max(a[1], b[1]) + (e.peak ?? dist * 0.02); const bounces = (next || stop) && arena.ball!.bounce > 0.3 && ((arena.goal === "over" && (e.via === "racket") && dist > 1.5) || (arena.goal === "past" && e.phase === "serve"));
    const leg: Leg = { t0: e.sec, t1, a, b, h, curve: arena.ball!.curve && e.phase !== "serve" ? arena.ball!.curve * (dist > 8 ? 1 : 0.2) * (b[0] < 0 ? 1 : -1) : 0, drag: arena.ball!.drag, u0: e.phase === "travel" ? 0.3 : 0, ...(bounces ? { bounce: arena.goal === "over" ? 0.78 : 0.72 } : {}) };
    // over the net means over the net
    if (net && arena.goal === "over" && (a[2] - net.at[1]) * (b[2] - net.at[1]) < 0) for (let n = 0; n < 30; n++) { const un = (net.at[1] - a[2]) / (b[2] - a[2]), top = net.what === "table" ? net.h + 0.153 : net.h; let y = 1e9; for (let q = 0; q <= 40; q++) { const s = onLeg({ ...leg, t0: 0, t1: 1, u0: 0 }, q / 40, r); if (Math.abs((s[2] - a[2]) / (b[2] - a[2]) - un) < 0.03) y = Math.min(y, s[1]); } if (y > top + r + 0.12) break; h += 0.12; leg.h = h; }
    legs.push(leg); if (e.phase !== "travel") { const p = lead(e), way = p && missed(e) ? toward(p.at, find("bowler")?.at ?? b) : undefined; touches.push({ sec: e.sec, at: way ? add(a, [-way[2], 0, way[0]], -0.24 * p!.h) : a, who: p?.id, via: e.via }); }
    if (leg.bounce) touches.push({ sec: whenAt(leg, leg.bounce), at: onLeg(leg, whenAt(leg, leg.bounce), r), via: "ground" });
    v = dist / Math.max(0.1, t1 - e.sec); dir = toward(a, b); last = b;
  });
  else hits.forEach((e) => { const p = then(lead(e), e.sec), q = then(find(e.to as string), e.sec); if (p && e.phase !== "travel") { const at = q ? touchedAt(p, q, e.via, e.part, /miss/.test(e.result ?? "")) : p.at; touches.push({ sec: e.sec, at, who: p.id, via: e.via }); last = at; } });
  const strike = [...hits].reverse().find((e) => e.phase === "contact" || e.phase === "travel") ?? hits[hits.length - 1], who = lead(end);
  if (end) touches.push({ sec: end.sec, at: last, who: who?.id, via: who && /saved|caught|blocked/.test(end.result ?? "") ? "hand" : isWin(end.result) && target ? "target" : "ground", result: end.result });
  const out: Story = { posts, evs, legs, touches, target, r, strike, goal, ...(about ? { about } : {}), ...(rim && goal ? { rim: rim.sec } : {}), ...(end ? { end: { sec: end.sec, at: rim && goal ? goal : last, dir, ev: end, v } } : {}) }; if (had.size > 12) had.clear(); had.set(key, out); return out;
}
/** the hand of one on the body of the other: shoulder to shoulder height, on the near side */
const LANDS: Record<string, number> = { head: 0.9, chest: 0.74, belly: 0.6, leg: 0.3 };
function touchedAt(p: Post, q: Post, via: Play1["via"], part?: Play1["part"], misses = false): P3 { const d = toward(q.at, p.at); if (misses) return add(q.at, [d[0] * 0.3, q.h * 0.93, d[2] * 0.3]); if (part) return add(q.at, [d[0] * (part === "head" ? 0.17 : 0.21), q.h * LANDS[part], d[2] * (part === "head" ? 0.17 : 0.21)]); return via === "foot" ? add(q.at, [d[0] * 0.12, q.h * 0.55, d[2] * 0.12]) : add(q.at, [d[0] * 0.21, q.h * 0.86, d[2] * 0.21]); }
const whenAt = (l: Leg, s: number): number => { const k = l.drag * 0.5, u = k > 0.01 ? -Math.log(1 - s * (1 - Math.exp(-k))) / k : s; return l.t0 + ((u - l.u0) / (1 - l.u0)) * (l.t1 - l.t0); };
/** m/s of a ball that nobody has given a time to arrive */
export const speedOf = (arena: Arena, e: Pick<Play1, "via" | "phase">, dist: number): number => { const b = arena.ball; if (!b) return 5; const g = Object.values(GAMES).find((q) => q.ball?.what === b.what && q.goal === arena.goal); return clamp(g?.speed ?? (e.via === "hand" ? 8 : e.via === "foot" ? 14 : 12), 3, Math.max(4, dist / 0.45)); };

/** the ball's own way once the contest is decided: into the net, through the ring, away from the gloves, along the ground */
function afterwards(s: Story, arena: Arena, sec: number): { at: P3; held?: string; hit?: GameNow["hit"] } {
  const { at, dir, ev, v } = s.end!, t = sec - s.end!.sec, e = arena.ball?.bounce ?? 0.5, res = ev.result ?? "", u = s.target, slow = (vv: number, tau: number) => vv * tau * (1 - Math.exp(-t / tau));
  if (/caught|held/.test(res) && ev.who) return { at, held: ev.who };
  // (an arrow stays in the target; a ring drops round the peg; what is only thrown at it falls down before it)
  if (/goal|^in$|hit/.test(res) && u && (u.what === "target" || u.what === "peg")) { if (arena.ball?.what === "arrow") return { at, hit: { at, k: Math.exp(-t * 7) * Math.sin(t * 60), ago: t, what: u.what } }; if (u.what === "peg" && arena.ball?.what === "ring") { const y0 = u.h * 0.56; return { at: [mix(at[0], u.at[0], clamp(t / 0.12)), Math.max(y0 + 0.02, at[1] - 4.9 * t * t), mix(at[2], u.at[1], clamp(t / 0.12))], hit: { at, k: 0, ago: t, what: "ring" } }; } return { at: [at[0] - dir[0] * slow(0.9, 0.5), dropY(at[1], 0.4, e, s.r, t), at[2] - dir[2] * slow(0.9, 0.5)], hit: { at, k: clamp(t / 0.5), ago: t, what: u.what } }; }
  if (/goal|^in$|score/.test(res) && u) {
    if (/goal/.test(u.what)) {
      // the net hangs back from the bar; it gives where the ball meets it, and lets it drop
      const deep = Math.min(2, u.h * 0.8), back = mix(deep, deep * 0.45, clamp(at[1] / u.h)), way = back / Math.max(4, v), t2 = t - way, x = at[0] + dir[0] * back;
      if (t2 < 0) return { at: [x + dir[0] * (t2 * v), at[1], u.at[1] - back * clamp(t / way)] };
      const push = 0.42 * (t2 / 0.13) * Math.exp(1 - t2 / 0.13), y = dropY(at[1], 0, 0.3, s.r, Math.max(0, t2 - 0.12)), z = u.at[1] - back - push + s.r + clamp((t2 - 0.12) * 0.5, 0, 0.5) * 0.7;
      return { at: [x, y, z], hit: { at: [x, at[1], u.at[1] - back], k: push, ago: t2, what: "net" } };
    }
    const cloth = 0.12, y = t < cloth ? at[1] - (t / cloth) * 0.42 : dropY(at[1] - 0.42, -2.2, e, s.r, t - cloth); return { at: [at[0] + dir[0] * slow(0.5, 0.8), u.what === "hole" ? Math.max(-0.2, at[1] - t * 2) : y, at[2] + dir[2] * slow(0.5, 0.8)], hit: { at, k: Math.exp(-t * 4) * Math.sin(t * 16), ago: t, what: "cloth" } };
  }
  if (/bowled|^hit$/.test(res)) return { at: [at[0] + slow(1.4, 0.5), dropY(at[1], 0.8, 0.4, s.r, t), at[2] + dir[2] * slow(2.2, 0.4)], hit: { at, k: clamp(t / 0.5), ago: t, what: u?.what ?? "stack" } };
  if (/saved|blocked|post/.test(res)) { const side = at[0] < 0 ? -1 : 1; return { at: [at[0] + side * slow(4.4, 0.55), dropY(at[1], 2.4, e, s.r, t), at[2] - dir[2] * slow(2.4, 0.5)], ...(/post/.test(res) ? { hit: { at, k: Math.exp(-t * 6), ago: t, what: "post" } } : {}) }; }
  // past everybody: it goes on as it came
  return { at: [at[0] + dir[0] * slow(v * 0.7, 0.8), dropY(at[1], res === "six" ? -1 : 0, e, s.r, t), at[2] + dir[2] * slow(v * 0.7, 0.8)] };
}

// ───────────── the bodies ─────────────
const pose = (o: Partial<Carried>): Carried => ({ ...STANDS, ...o });
/** where a limb would end by its angles alone, so that a reach can begin and end without a jump */
function limbEnd(p: P3, yaw: number, h: number, root: number, seg: number, a: readonly [number, number], side: number, wide: number): P3 { const f: P3 = [Math.sin(yaw * RAD), 0, Math.cos(yaw * RAD)], r: P3 = [-f[2], 0, f[0]], s = (q: number) => [Math.sin(q * RAD) * seg * h, -Math.cos(q * RAD) * seg * h]; const [x1, y1] = s(a[0]), [x2, y2] = s(a[1]); return add(add([p[0], p[1] + root * h + y1 + y2, p[2]], f, x1 + x2), r, side * wide * h); }
const runs = (cyc: number, k = 1): Partial<Carried> => { const s = Math.sin(cyc * TAU), leg = (q: number): [number, number] => [34 * k * q + 6, 34 * k * q + 6 - (q < 0.2 ? 26 + 44 * k * Math.max(0, 0.6 - q) : 8)], arm = (q: number): [number, number] => [38 * k * q, 38 * k * q + 74]; return { legN: leg(s), legF: leg(-s), armN: arm(-s), armF: arm(s), pitch: 10 * k, plant: false }; };

/**
 * Nobody changes from one thing to the next between two frames: away from the moments of touch a body is the mean of itself over the
 * last quarter of a second. At the touch itself it is exactly what it does, or the ball would be there without the foot.
 */
function playerNow(p: Post, s: Story, arena: Arena, c: GameMoment, ballAt: (sec: number) => P3 | null): PlayerNow {
  const real = whoNow(p, s, arena, c, ballAt), off = Math.min(9, ...s.touches.filter((t) => t.who === p.id).map((t) => Math.abs(c.sec - t.sec))), span = 0.28 * clamp((off - 0.06) / 0.34); if (span < 0.003) return real;
  // (only what he did before is mixed in: a runner's own steps stay whole)
  const N = 9, all: PlayerNow[] = []; for (let i = 1; i <= N; i++) all.push(whoNow(p, s, arena, { ...c, sec: Math.max(0, c.sec - (span * i) / N) }, ballAt));
  // where he is: the mean of the way he came, and what is in his hands with him
  const same = [real, ...all].filter((q) => q.by === real.by), by = add([0, 1, 2].map((i) => same.reduce((a, q) => a + q.at[i], 0) / same.length) as P3, real.at, -1), shift = (q: P3): P3 => add(q, by), pair = (q?: [P3?, P3?] | P3[]) => q?.map((v) => v && shift(v)) as never, R = real.free.reach, now: PlayerNow = Math.hypot(...by) < 1e-4 ? real : { ...real, at: shift(real.at), free: { ...real.free, ...(R ? { reach: { ...(R.hand ? { hand: pair(R.hand as P3[]) } : {}), ...(R.foot ? { foot: pair(R.foot as P3[]) } : {}) } } : {}) }, ...(real.tool ? { tool: { ...real.tool, a: shift(real.tool.a), b: shift(real.tool.b) } } : {}) };
  const had: PlayerNow[] = []; for (const q of all) { if (q.by === now.by && (q.act !== now.act || Math.abs(((q.yaw - now.yaw + 540) % 360) - 180) > 25)) had.push(q); } if (!had.length) return now;
  const n = had.length, k = soft(0, 1, n / (N + 1)), mean = (f: (q: PlayerNow) => number) => mix(f(now), had.reduce((a, q) => a + f(q), 0) / n, k), two = (j: "armN" | "armF" | "legN" | "legF"): [number, number] => [mean((q) => q.free[j][0]), mean((q) => q.free[j][1])], yaw = now.yaw + mean((q) => ((((q.yaw - now.yaw) % 360) + 540) % 360) - 180);
  return { ...now, yaw, free: { ...now.free, yaw, pitch: mean((q) => q.free.pitch), roll: mean((q) => q.free.roll), head: mean((q) => q.free.head), armN: two("armN"), armF: two("armF"), legN: two("legN"), legF: two("legF") } };
}
/** whom the ball goes to next, when it is a pass */
const passTo = (p: Post, s: Story): Post | undefined => { const e = s.evs.find((x) => /^(?:ready|contact)$/.test(x.phase) && !!x.to && mine(p, x)); return e && !s.evs.some((x) => x.phase === "move" && mine(p, x)) ? s.posts.find((q) => q.id === e.to || q.role === e.to) : undefined; };
/** which way somebody looks who has the ball: at what they play for, or at whoever they talk to */
const looksTo = (p: Post, s: Story): number => { const o = p.faces?.startsWith("talk:") ? s.posts.find((q) => q.id === p.faces!.slice(5)) : undefined; return o ? Math.sign(o.at[0] - p.at[0]) * 52 : p.faces === "camera" ? 0 : passTo(p, s) ? yawOf(toward(p.at, passTo(p, s)!.at)) : s.goal ? yawOf(toward(p.at, s.goal)) : 180; };
/** who has the ball in their hands or at their feet at this second */
function holderAt(s: Story, arena: Arena, sec: number): Post | undefined {
  if (!arena.ball || (s.end && sec >= s.end.sec) || (s.rim !== undefined && sec >= s.rim)) return undefined; const find = (e?: Ev) => (e ? s.posts.find((p) => p.id === e.who || p.role === e.who) : undefined), l = s.evs.filter((e) => /^(?:serve|contact|travel|take)$/.test(e.phase)), was = l.filter((e) => e.sec <= sec).at(-1);
  if (was) return was.phase === "take" ? find(was) : undefined; if (s.evs.some((e) => e.phase === "after")) return undefined; return l[0]?.phase === "take" || l[0]?.via === "head" ? undefined : find(l[0]) ?? /* (nothing is played yet: whoever is said to stand ready with it) */ find(s.evs.find((e) => e.phase === "ready" && !!e.who)) ?? s.posts.find((p) => p.role === "striker");
}
/** the ball with whoever has it, and how they carry it */
function carried(p: Post, s: Story, arena: Arena, sec: number) {
  const w: Way = wayOf(p, s.evs, sec), own = s.evs.filter((e) => e.phase === "move" && mine(p, e)), last = own[own.length - 1], bounces = !!last && arena.ball!.bounce > 0.7 && sec > own[0].sec - 0.7 && sec < last.sec + (last.dur ?? 1) + 0.12, foot = arena.goal === "into" && s.evs.some((e) => e.via === "foot");
  return { w, ...carry({ ...p, at: [w.at[0], 0, w.at[2]] }, w, sec, looksTo({ ...p, at: w.at }, s), s.r, { foot, still: !bounces, shows: p.faces === "camera" }) };
}
/** somebody at a second, wherever the game has taken them */
function whoNow(p: Post, s: Story, arena: Arena, c: GameMoment, ballAt: (sec: number) => P3 | null): PlayerNow {
  if (!s.about) return playerOf(p, s, arena, c, ballAt); const posts = s.posts.map((q) => ({ ...q, at: wayOf(q, s.evs, c.sec).at })), here = posts[s.posts.indexOf(p)] ?? p; return playerOf(here, { ...s, posts }, arena, c, ballAt, p);
}
function playerOf(p: Post, s: Story, arena: Arena, c: GameMoment, ballAt: (sec: number) => P3 | null, /** where they began */ from0?: Post): PlayerNow {
  const sec = c.sec, seed = (hash32(p.id) % 97) / 97, h = p.h, res = s.end?.ev.result, since = s.end ? sec - s.end.sec : -1, evs = s.evs.filter((e) => (e.who === p.id || e.who === p.role) && /^(?:serve|contact|travel|result)$/.test(e.phase)), over = s.evs.find((e) => e.phase === "after"), done = since > 0.28 || (!!over && sec >= over.sec), winner = isWin(res ?? over?.result) ? "a" : (res ?? over?.result) ? "b" : undefined;
  // his eyes follow a little late; the body turns to what the eyes follow
  const seen = ballAt(Math.max(0, sec - 0.2)) ?? s.posts.find((q) => q.id === (p.role === "striker" ? s.evs.find((e) => typeof e.to === "string")?.to : "striker") || (p.role !== "striker" && q.role === "striker"))?.at ?? [0, 1, 0], other = p.faces?.startsWith("talk:") ? s.posts.find((q) => q.id === p.faces!.slice(5)) : undefined, faces = other ? /* half to each other, half to us */ Math.sign(other.at[0] - p.at[0]) * 52 : p.faces === "camera" ? 0 : p.faces === "goal" && s.goal ? yawOf(toward(p.at, s.goal)) : yawOf(toward(p.at, seen as P3));
  const base = (over1: Partial<PlayerNow>): PlayerNow => ({ id: p.id, role: p.role, who: p.who, side: p.side, at: p.at, yaw: faces, h, by: "feet", free: pose({ yaw: faces }), act: "watch", step: 0, ...over1 });
  const out = (at: P3, yaw: number, act: PlayerNow["act"], f: Partial<Carried>, more: Partial<PlayerNow> = {}): PlayerNow => base({ at, yaw, act, free: pose({ ...f, yaw }), ...more });
  const bob = Math.sin(sec * 5.2 + seed * TAU), ready = (at: P3, yaw: number): PlayerNow => arena.goal === "down" && arena.sides && s.about ? /* (fists at the chin, one foot before the other, never quite still) */ out(at, yaw, "ready", { pitch: 7 + bob, armN: [40 + 3 * bob, 168], armF: [28 - 3 * bob, 160], legN: [24 + 3 * bob, -8], legF: [-12 + 2 * bob, -34], head: 6 }) : out(at, yaw, "ready", { pitch: 15, armN: [34 + 3 * bob, 96], armF: [28 - 3 * bob, 90], legN: [30 + 3 * bob, -16], legF: [16 + 3 * bob, -32], head: 8 });
  // ── a race: everybody in their lane, over the line one after the other
  if (arena.goal === "first") {
    const mine = s.end && (s.end.ev.who === p.id || s.end.ev.who === p.role), i = s.posts.indexOf(p), at1 = s.end?.sec ?? c.dur * (over ? 0 : 1.05), wet = !arena.uprights.length, v = wet ? 1.7 : 6.6, late = mine || (!s.end && !i) ? 0 : 0.28 + 0.24 * ((i * 7) % 5) / 2, t = sec - at1 - late, go = s.evs.find((e) => e.phase === "serve" || e.phase === "contact" || e.phase === "travel"), t0 = go && go.phase !== "travel" ? go.sec : -99, T0 = Math.min(at1 - 1, Math.max(t0, -3)), /* (no farther off than the place is deep) */ all = Math.min(LAP(wet), (at1 - T0) * v), u = clamp((sec - T0) / (at1 + late - T0)), z = p.at[2] + (t < 0 ? -all * (1 - u - 0.12 * (Math.exp(-u * 9) - 1) * (1 - u)) : v * 0.55 * (1 - Math.exp(-t / 0.55)));
    /* (they stand and wait; down on their marks only when it is about to begin) */ if (sec < t0 - 1.8 || (t0 >= c.dur * 0.99 && sec < t0)) return out([p.at[0], 0, p.at[2] - all], 0, "watch", { head: 4 });
    if (sec < t0) return out([p.at[0], 0, p.at[2] - all], 0, "ready", { pitch: 52, armN: [38, 46], armF: [40, 48], legN: [96, -18], legF: [38, -44], head: 24 });
    if (wet && t > 0.15) return out([p.at[0], -0.3 * h + 0.02 * bob, p.at[2]], 0, mine || (!!over && !i) ? "cheer" : "slump", mine || (!!over && !i) ? { armN: [158, 170], armF: [40, 60], head: 12, plant: false } : { armN: [34, 60], armF: [30, 50], head: -4, plant: false }, { by: "none" });
    /* (off the edge in an arc, hands first) */ if (wet && sec - t0 < 0.75) { const q = (sec - t0) / 0.75; return out([p.at[0], 0.5 * Math.sin(Math.PI * q) * (1 - q * 0.4) + 0.25 * (1 - q) - 0.1 * q, z], 0, "dive", { pitch: 40 + 62 * q, armN: [172, 176], armF: [168, 172], legN: [6, 0], legF: [-4, -8], head: 10, plant: false }, { by: "none" }); }
    if (wet) return out([p.at[0], -0.03, z], 0, "run", { pitch: 84, head: 30, plant: false, armN: [((sec * 330 + seed * 360) % 360) - 90, ((sec * 330 + seed * 360) % 360) - 90 + 30], armF: [((sec * 330 + 180 + seed * 360) % 360) - 90, ((sec * 330 + 180 + seed * 360) % 360) - 60], legN: [12 * Math.sin(sec * 14), 6 * Math.sin(sec * 14) - 6], legF: [-12 * Math.sin(sec * 14), -6 * Math.sin(sec * 14) - 6] }, { by: "none" });
    const cyc = z / 2.3 + seed, sp = clamp(1 - Math.max(0, t) / 1.1); if (sp > 0.25) { const r = runs(cyc, 0.5 + 0.6 * sp); return out([p.at[0], 0.05 * Math.abs(Math.sin(cyc * TAU)), z], 0, "run", mine && t > -0.1 ? { ...r, armN: [148, 164], armF: [146, 160], pitch: 2, head: 14 } : r, { step: ((cyc % 1) + 1) % 1 }); } return mine || (!!over && !i) ? glad(out, p, [p.at[0], 0, z], 0, sec, seed) : out([p.at[0], 0, z], 0, "slump", { pitch: 44, armN: [38, 14], armF: [34, 12], legN: [28, -6], legF: [22, -12], head: 4 });
  }
  /** whoever is about to let go of a small ball has it in the hand, standing and running */
  const inHand = (at: P3, yaw: number, arm: [number, number]): Partial<Carried> => (p.role === "bowler" && s.evs.some((e) => e.phase === "serve" && e.via === "hand" && mine(p, e) && sec < e.sec) ? { reach: { hand: [limbEnd(at, yaw, p.h, 0.82, 0.17, arm, 1, 0.1), null] } } : {});
  // ── on foot: struck, ducking, down; with the ball; or only on the way somewhere
  const way0 = from0 ? wayOf(from0, s.evs, sec) : undefined, moved = !!from0 && s.evs.some((e) => e.phase === "move" && mine(p, e)), soonest = Math.min(9, ...evs.filter((e) => e.phase === "contact" || e.phase === "serve").map((e) => (sec < e.sec ? e.sec - sec : sec - e.sec < 0.62 ? 0 : 9)));
  if (from0) { const q = shaken(p, s.evs, sec, (id) => s.posts.find((x) => x.id === id || x.role === id)?.at); if (q && (q.by === "none" || soonest > 0.16)) return out(q.at, q.yaw ?? faces, q.act, q.free, { by: q.by }); }
  { const has = arena.ball && !p.role.startsWith("bowler") && arena.goal !== "past" && arena.goal !== "over" ? holderAt(s, arena, sec) : undefined; if (has && has.id === p.id && (from0 || (soonest > 0.5 && s.r > 0.08 && arena.goal === "into" && !s.evs.some((e) => e.via === "foot"))) && soonest > 0.14) { const q = carried(from0 ?? p, s, arena, sec); return out(p.at, q.yaw, q.act, q.free, { step: ((q.w.gone / 1.7) % 1 + 1) % 1 }); } }
  if (way0 && way0.up > 0.02 && p.role.startsWith("block")) return out(p.at, faces, "ready", { pitch: 4, head: 14, armN: [170, 176], armF: [166, 174], legN: [8, -30], legF: [-6, -44], plant: false }, { by: "none" });
  if (way0 && way0.v > 0.25 && soonest > 0.3) { const guard = arena.goal === "down", r0 = runs(way0.gone / (guard ? 1.1 : 1.8), clamp(way0.v / 4, 0.3, 0.95)); return out(p.at, guard || !way0.dir ? faces : yawOf(way0.dir), "run", guard ? { ...r0, armN: [44, 130], armF: [38, 124], pitch: 8 } : { ...r0, ...(r0.armN ? inHand(p.at, way0.dir ? yawOf(way0.dir) : faces, r0.armN) : {}) }, { step: ((way0.gone / 1.8) % 1 + 1) % 1 }); }
  // ── what this one does with hand, foot or bat, round the moment it is done
  const strike = evs.filter((e) => e.phase === "serve" || e.phase === "contact").map((e) => ({ e, t: sec - e.sec })).sort((a, b) => Math.abs(a.t) - Math.abs(b.t))[0], touch = strike && s.touches.find((q) => q.who === p.id && Math.abs(q.sec - strike.e.sec) < 1e-6);
  // the opening stance of whoever is about to do it: behind the ball, a run-up away
  const first = s.evs.find((e) => (e.who === p.id || e.who === p.role) && (e.phase === "contact" || e.phase === "serve")), runUp = p.role === "striker" && arena.goal === "into" && first?.via !== "hand" && arena.ball && !moved ? 2.4 : p.role === "bowler" ? (moved ? 0 : 3.4) : arena.goal === "touch" && p.role === "striker" ? 0.9 : 0, only = !first && p.role === "striker" && s.evs.every((e) => e.phase === "ready") && arena.goal === "into" ? (arena.ball?.what === "football" && !moved ? 2.4 : 0) : 0;
  const bowler = arena.goal === "past" && p.role === "striker" ? s.posts.find((q) => q.role === "bowler") : undefined, aim = bowler ? toward(p.at, bowler.at) : touch ? toward(p.at, arena.ball ? (s.legs.find((l) => l.t0 === strike!.e.sec)?.b ?? s.goal ?? touch.at) : touch.at) : s.goal ? toward(p.at, s.goal) : ([0, 0, -1] as P3), T = 1.05, back = (t: number) => (runUp ? runUp * (1 - soft(-T, -0.16, t)) : 0);
  // (a kicker comes at the ball from the side of the other foot: so it is also seen, not hidden by them)
  const slant = p.role === "striker" && arena.goal === "into" && arena.ball?.what === "football" && (first ? first.via !== "hand" : !!only) ? 0.5 : 0, swung = (by: number): P3 => [aim[0] * Math.cos(by) - aim[2] * Math.sin(by), 0, aim[2] * Math.cos(by) + aim[0] * Math.sin(by)], from = swung(slant);
  if (only || (strike && !touch)) return out(add(p.at, from, -only), yawOf(from), "watch", { armN: [10, 24], armF: [8, 22], legN: [6, 2], legF: [-6, -9], pitch: 3 });
  if (strike && touch && strike.t < 0.62) {
    const t = arena.goal === "down" ? held(strike.t) : strike.t, via = strike.e.via, B = touch.at, away = back(t), yaw0 = yawOf(swung(slant * Math.min(1, away / 0.9))), at = add(p.at, from, -away), going = runUp > 0 && t > -T && t < -0.24, w = Math.max(0, 1 - Math.abs(t) / 0.1), k = w * w * (3 - 2 * w), cyc = away / 1.9;
    if (t < -T && (runUp || p.role === "bowler")) return out(at, yaw0, "ready", { armN: [12, 30], armF: [10, 28], legN: [8, 2], legF: [-8, -12], pitch: 6, head: -6, ...inHand(at, yaw0, [12, 30]) });
    const bowls: [number, number] = [keyed([[-T, 30], [-0.5, 60], [-0.24, -70]], t), keyed([[-T, 100], [-0.5, 90], [-0.24, -60]], t)];
    if (going && arena.goal !== "touch") return out([at[0], 0.03 * Math.abs(Math.sin(cyc * TAU)), at[2]], yaw0, "run", { ...runs(cyc, 0.8), ...(p.role === "bowler" ? { armN: bowls, ...inHand(at, yaw0, bowls) } : {}) }, { step: ((cyc % 1) + 1) % 1 });
    if (via === "foot") {
      const legN: [number, number] = [keyed([[-0.4, 4], [-0.18, -46], [0, 26], [0.16, 78], [0.6, 4]], t), keyed([[-0.4, -6], [-0.18, -112], [0, 12], [0.16, 74], [0.6, -4]], t)], K = add(B, aim, -s.r), own = limbEnd(at, yaw0, h, 0.5, 0.235, legN, -1, 0.05);
      return out(at, yaw0, "strike", { pitch: keyed([[-0.4, 8], [-0.18, 4], [0, -10], [0.2, -4], [0.6, 4]], t), legN, legF: [keyed([[-0.4, -14], [0, 8], [0.6, -4]], t), keyed([[-0.4, -22], [0, -10], [0.6, -8]], t)], armN: [keyed([[-0.4, 10], [0, -52], [0.6, 10]], t), keyed([[-0.4, 30], [0, -30], [0.6, 24]], t)], armF: [keyed([[-0.4, 10], [0, 78], [0.6, 10]], t), keyed([[-0.4, 30], [0, 98], [0.6, 24]], t)], head: -10, plant: true, ...(k > 0 ? { reach: { foot: [mix3(own, K, k), null] } } : {}) });
    }
    if (via === "bat" && arena.goal === "down") {
      // a blade or a stick: from over the shoulder down on to the other, as one piece with the arm. It lands with its upper third
      const a = keyed([[-0.5, 78], [-0.2, 148], [0, /block/.test(strike.e.result ?? "") ? 38 : 14], [0.22, /block/.test(strike.e.result ?? "") ? 34 : -26], [0.62, 62]], t) * RAD, D: P3 = [aim[0] * Math.cos(a), Math.sin(a), aim[2] * Math.cos(a)], stopped = /block/.test(strike.e.result ?? ""), miss = /miss/.test(strike.e.result ?? ""), step = keyed([[-0.5, 0], [0, 1], [0.25, 0.7], [0.62, 0]], t) * clamp(flat(p.at, B) - 1.05, 0, 0.5) * (miss ? 0.4 : stopped ? 0.35 : 1), P = add(at, aim, step), rest = add(add(P, [0, 0.64 * h, 0]), aim, 0.24 * h), top = add(add(P, [0, 0.98 * h, 0]), aim, 0.08 * h), hit = add(add(P, [0, stopped ? 0.72 * h : clamp(B[1] - 0.12, 0.5 * h, 0.8 * h), 0]), aim, (stopped ? 0.3 : 0.42) * h), G = t < 0 ? (t < -0.2 ? mix3(rest, top, soft(-0.5, -0.2, t)) : mix3(top, hit, soft(-0.2, 0, t))) : mix3(hit, rest, soft(0.2, 0.62, t));
      return out(P, yaw0 + 22 * soft(-0.2, 0.1, t) - 12, "strike", { pitch: keyed([[-0.5, 2], [-0.2, -8], [0, 14], [0.62, 4]], t), legN: [16 + 26 * step, -8], legF: [-14 - 20 * step, -30], armN: [80, 100], armF: [54, 118], head: 2, plant: true, reach: { hand: [G, null] } }, { tool: { what: toolOf(arena) || "stick", a: add(G, D, -0.12), b: add(G, D, 0.86) } });
    }
    if (via === "bat" || via === "racket") {
      // the tool is swung as one piece with the hands: its sweet spot is where the ball is when they meet
      const bat = via === "bat", long = bat ? 0.86 : 0.66, sweet = bat ? 0.68 : 0.52, lift = strike.e.phase === "serve", side: P3 = [-aim[2], 0, aim[0]], a = keyed(bat ? [[-0.5, -128], [-0.26, -150], [0, -14], [0.2, 96], [0.62, 128]] : lift ? [[-0.5, -60], [-0.2, -150], [0, 172], [0.25, 60], [0.62, 20]] : [[-0.5, -100], [-0.26, -110], [0, 0], [0.22, 95], [0.62, 60]], t) * RAD;
      const d: P3 = bat ? [aim[0] * Math.sin(a), -Math.cos(a), aim[2] * Math.sin(a)] : lift ? [aim[0] * Math.sin(-a) * 0.5, Math.abs(Math.cos(a)), aim[2] * Math.sin(-a) * 0.5] : [side[0] * Math.cos(a) + aim[0] * Math.sin(a), 0.12, side[2] * Math.cos(a) + aim[2] * Math.sin(a)], len = Math.hypot(...d), D: P3 = [d[0] / len, d[1] / len, d[2] / len], a0 = (bat ? -14 : lift ? 172 : 0) * RAD, d0: P3 = bat ? [aim[0] * Math.sin(a0), -Math.cos(a0), aim[2] * Math.sin(a0)] : lift ? [aim[0] * Math.sin(-a0) * 0.5, Math.abs(Math.cos(a0)), aim[2] * Math.sin(-a0) * 0.5] : [side[0], 0.12, side[2]], l0 = Math.hypot(...d0);
      const G0 = add(B, d0, -sweet / l0), rest: P3 = add(add(p.at, [0, (bat ? 0.66 : 0.7) * h, 0]), aim, (t < 0 ? 0.02 : 0.24) * h), G = mix3(rest, G0, soft(0.42, 0, Math.abs(t))), off = bat ? add(G, D, 0.11) : null;
      const stance = bat ? yaw0 - 45 + 40 * soft(-0.12, 0.3, t) : yaw0 - 38 + 40 * soft(-0.15, 0.2, t);
      return out(p.at, stance, "strike", { pitch: bat ? 14 : 8, legN: [16, -6], legF: [-14, -24], armN: [70, 96], armF: [60, 90], head: -4, plant: true, reach: { hand: off ? [off, G] : [G, null] } }, { tool: { what: toolOf(arena) || "stick", a: add(G, D, -0.06), b: add(G, D, long) } });
    }
    if (via === "head") return out([p.at[0], Math.max(p.at[1], 0.42 * h * Math.max(0, 1 - (t / 0.34) ** 2) * 0.35), p.at[2]], yaw0, "strike", { pitch: keyed([[-0.3, -14], [0, 6], [0.3, 12]], t), armN: [40, 80], armF: [40, 80], legN: [-6, -60], legF: [-14, -74], plant: false }, { by: "feet" });
    // a hand: a throw, a bowl, a serve, a blow, a touch
    const blow = !arena.ball, reachesOut = blow ? soft(-0.2, 0, t) * (1 - soft(0.04, 0.3, t)) : k, armN: [number, number] = blow ? [keyed([[-0.3, 36], [-0.14, 4], [0, 84], [0.4, 40]], t), keyed([[-0.3, 118], [-0.14, 112], [0, 88], [0.4, 108]], t)] : p.role === "bowler" ? [keyed([[-0.24, -70], [0, 172], [0.2, 60], [0.6, 20]], t), keyed([[-0.24, -60], [0, 176], [0.2, 50], [0.6, 40]], t)] : [keyed([[-0.5, 60], [-0.2, 128], [0, 158], [0.25, 110], [0.6, 20]], t), keyed([[-0.5, 140], [-0.2, 196], [0, 168], [0.25, 96], [0.6, 40]], t)];
    const lunge = blow ? keyed([...(arena.goal === "touch" ? ([[-1.05, 0], [-0.4, 0.62]] as [number, number][]) : ([[-0.5, 0]] as [number, number][])), [0, 1], [0.25, arena.goal === "touch" ? 0.96 : 0.4], [0.62, arena.goal === "touch" ? 0.9 : 0]], t) : 0, room = Math.max(0, flat(p.at, B) - (arena.goal === "down" ? 0.5 : 0.4) * h), /* a boxer turns the shoulder in with the blow */ yaw1 = arena.goal === "down" && blow ? yaw0 + 38 * lunge : yaw0, P = add(at, aim, room * lunge * (arena.goal === "down" && /miss/.test(strike!.e.result ?? "") ? 0.55 : 1)), own = limbEnd(P, yaw1, h, 0.82, 0.17, armN, /* (their right hand: the ball is in it all the way) */ p.role === "bowler" ? 1 : -1, 0.1), K: P3 = blow ? B : add(B, aim, -s.r);
    return out(P, yaw1, "strike", { pitch: blow ? (arena.goal === "touch" ? 6 + 16 * lunge : strike!.e.result === "throw" ? keyed([[-0.4, 4], [0, 24], [0.34, 64], [0.62, 18]], t) : -3) : keyed([[-0.5, -4], [-0.2, -10], [0, 6], [0.3, 18], [0.6, 6]], t), armN, armF: blow ? (strike!.e.result === "throw" ? [74, 92] : [44, 120]) : arena.goal === "into" && t < 0.02 ? [armN[0] - 10, armN[1] - 6] : [70 - 50 * soft(-0.2, 0.2, t), 90 - 50 * soft(-0.2, 0.2, t)], legN: [blow ? 34 * lunge + 6 : 14, blow ? 6 - 18 * lunge : 2], legF: [blow ? -26 * lunge - 6 : -14, blow ? -30 * lunge - 14 : -26], plant: p.at[1] < 0.03, head: 6, ...(blow && arena.goal === "touch" && t < -0.3 && t > -1.05 ? (({ legN, legF }) => ({ legN, legF, plant: false }))(runs((room * lunge) / 1.5) as Carried) : {}), reach: { hand: [mix3(own, K, reachesOut), null] } });
  }
  // ── the one it comes to: gloves behind the ball, or just short of it
  const stop = s.end && p.role === "keeper" && arena.ball && arena.goal === "into" ? s.end : undefined;
  if (stop && sec > stop.sec - 0.62 && s.strike) {
    const t = sec - stop.sec, saved = /saved|caught|blocked/.test(res ?? ""), wrong = /goal|^in$/.test(res ?? "") ? 0.42 : 0, B: P3 = [stop.at[0] - Math.sign(stop.at[0] || 1) * wrong, Math.max(0.14, stop.at[1] - wrong * 0.5), saved ? stop.at[2] - 0.0 : p.at[2]], side = B[0] >= p.at[0] ? 1 : -1, far = Math.abs(B[0] - p.at[0]), rho = far < 0.45 ? 0 : clamp(18 + far * 26, 0, 78), axis: P3 = [Math.sin(rho * RAD) * side, Math.cos(rho * RAD), 0], hip = add(B, axis, -0.7 * h), stand: P3 = [p.at[0], 0.44 * h, p.at[2]], u = soft(-0.5, 0, t), goal1: P3 = [hip[0], Math.max(0.16 * h, hip[1]), B[2] - 0.02], down: P3 = [goal1[0] + side * 0.28 * (1 - Math.exp(-Math.max(0, t) * 4)), mix(goal1[1], 0.12 * h, soft(0, 0.36, t)), goal1[2]], at = t < 0 ? add(mix3(stand, goal1, u), [0, 0.1 * Math.sin(Math.PI * u) * (rho ? 1 : 0), 0]) : rho ? down : goal1, k = soft(-0.34, 0, t) * (rho && !/caught/.test(res ?? "") ? 1 - soft(0.02, 0.3, t) : 1);
    const upto = add(at, axis, 0.7 * h), held = /caught/.test(res ?? "") && t > 0 ? upto : B, hands: P3 = mix3(upto, held, k), wide: P3 = [0, 0.09, 0], lies = rho ? soft(-0.4, -0.05, t) : 0;
    return out(at, 0, "dive", { roll: -side * rho * lies, pitch: 0, armN: [150, 168], armF: [150, 168], legN: [18 * lies + 8, -20 * lies - 4], legF: [-10 * lies, -44 * lies - 6], plant: false, head: 4, reach: { hand: [add(hands, wide, -1), add(hands, wide)] } }, { by: "none" });
  }
  // ── somebody struck goes down; the one who did it stands over them
  if (arena.goal === "down" && s.end && since > -0.02 && (s.end.ev.to === p.id || s.end.ev.to === p.role)) { const u = soft(0, 0.62, since), d = toward(s.posts.find((q) => q.id !== p.id && /striker|keeper/.test(q.role))?.at ?? add(p.at, [-1, 0, 0]), p.at), hipY = mix(0.5 * h, 0.09 * h, u * u); return out(add([p.at[0], hipY, p.at[2]], d, 0.62 * u * h), yawOf([-d[0], 0, -d[2]]), "down", { pitch: -88 * u, armN: [30 + 50 * u, 40 + 40 * u], armF: [20 + 70 * u, 30 + 60 * u], legN: [16 * u, -8 * u], legF: [6, -4], plant: false }, { by: "none" }); }
  // caught in a raid: the others close in on him
  const raid = s.touches.find((q) => arena.goal === "touch" && q.via === "hand");
  if (arena.goal === "touch" && p.role !== "striker" && res && /caught/.test(res) && s.end && since > -0.5) { const to = s.posts.find((q) => q.role === "striker")!.at, near1 = raid ? add(to, toward(to, raid.at), 0.9 * Math.max(0, flat(to, raid.at) - 0.4 * h)) : to, d = toward(p.at, near1), go = Math.max(0, flat(p.at, near1) - 0.62) * soft(-0.5, 0.3, since), at = add(p.at, d, go); return out(at, yawOf(d), since > 0.3 ? "strike" : "run", since > 0.3 ? { pitch: 26, armN: [80, 88], armF: [76, 86], legN: [26, -14], legF: [-18, -40], plant: true } : runs(go / 1.8), { step: (go / 1.8) % 1 }); }
  if (arena.goal === "touch" && p.role === "striker" && raid && sec > raid.sec + 0.62) {
    const t = sec - raid.sec - 0.62, way = toward(p.at, raid.at), from = add(p.at, way, 0.9 * Math.max(0, flat(p.at, raid.at) - 0.4 * h)), to = res ? add(p.at, [0, 0, 1], 1.6) : /* (not home yet: a few steps back from them, low, the hands out) */ add(from, toward(from, p.at), Math.min(1.1, flat(from, p.at))), all = flat(from, to), gone = Math.min(all, 4.2 * (t - 0.18 * (1 - Math.exp(-t / 0.18)))), at = add(from, toward(from, to), gone);
    if (res && /caught/.test(res)) return out(from, yawOf(way), "slump", { pitch: 40, armN: [30, 40], armF: [30, 40], legN: [50, -40], legF: [20, -60], plant: true }); return gone < all ? out(at, yawOf(toward(from, to)), "run", runs(gone / 1.9), { step: (gone / 1.9) % 1 }) : res ? glad(out, p, to, 0, sec, seed) : out(to, yawOf(way), "ready", { pitch: 20, head: 10, armN: [52 + 5 * Math.sin(sec * 5), 74], armF: [44 - 5 * Math.sin(sec * 5), 70], legN: [34, -18], legF: [-20, -46], plant: true });
  }
  // ── the one it falls to takes it with both hands
  const takes = s.end && !/striker|keeper/.test(p.role) && /caught/.test(res ?? "") && arena.ball && (s.end.ev.who === p.id || s.end.ev.who === p.role) ? s.end : undefined;
  if (takes && sec > takes.sec - 0.7) { const k = soft(-0.34, 0, sec - takes.sec), way = toward(takes.at, [p.at[0] - takes.dir[0] * 9, 0, p.at[2] - takes.dir[2] * 9]), yaw = yawOf(way), low: P3 = add([p.at[0], 0.72 * h, p.at[2]], way, 0.22 * h), B = mix3(low, takes.at, k), r1: P3 = [way[2] * 0.06, 0, -way[0] * 0.06]; return out(p.at, yaw, "ready", { pitch: 4, head: 14 * (1 - k), armN: [70, 130], armF: [70, 130], legN: [14, -6], legF: [-8, -20], reach: { hand: [add(B, r1, -1), add(B, r1)] } }); }
  // where he stands in his zone: he goes with the ball, a step or two, and stays there when it is over
  const drift = (t: number): P3 => { const t1 = s.end ? Math.min(t, s.end.sec + 0.2) : t, b = ballAt(t1); if (!b) return p.at; if (p.keeps === "line") return [p.at[0] + clamp(b[0] * 0.3, -0.8, 0.8), 0, p.at[2]]; return p.keeps === "zone" ? add(p.at, toward(p.at, b), 0.16 * clamp(flat(p.at, b), 0, 7) * soft(0, 1.2, t1 - (s.strike?.sec ?? 0) + 0.4)) : p.at; };
  // ── decided: one side is glad, the other is not
  if (done && winner) { const t0 = sec - (s.end?.sec ?? 0), at = drift(sec); if (p.side === winner && !(other && sec > 1.3)) return glad(out, p, at, 0, sec, seed);
    // (the first moment is the bitter one; after it, or in a picture of its own later on, they stand and look at whoever won)
    if (!s.end || t0 > 1.7) return out(at, faces, "watch", { pitch: 2, head: s.end ? -8 : 0, armN: [6, 14], armF: [2, 10], legN: [3, 0], legF: [-3, -4], plant: true }, { step: t0 }); return out(at, faces, "slump", { pitch: 14, head: -26, armN: /* (both hands on the head look like a cheer from far off: one) */ seed > 0.5 && p.who ? [96, 232] : [18, 34], armF: [14, 30], legN: [4, 0], legF: [-4, -8], plant: true }, { step: t0 }); }
  // ── the picture opens after the hit: the bat has come to rest over the shoulder, the eyes are on the ball
  if (p.role === "striker" && s.evs[0]?.phase === "travel" && toolOf(arena) === "bat" && !done) { const f: P3 = [Math.sin(faces * RAD), 0, Math.cos(faces * RAD)], r: P3 = [-f[2], 0, f[0]], G = add(add(add(p.at, [0, 0.74 * h, 0]), f, 0.2 * h), r, 0.13 * h), D: P3 = [r[0] * 0.5 - f[0] * 0.55, 0.67, r[2] * 0.5 - f[2] * 0.55]; return out(p.at, faces, "strike", { pitch: -4, head: 12, legN: [14, -2], legF: [-12, -20], armN: [70, 120], armF: [60, 110], plant: true, reach: { hand: [G, add(G, D, 0.1)] } }, { tool: { what: "bat", a: add(G, D, -0.06), b: add(G, D, 0.86) } }); }
  // ── everybody else keeps his post, goes with the ball and is on his toes
  const at = drift(sec), was = sec > 0.1 ? drift(sec - 0.1) : at, vel = flat(was, at) / 0.1, g = flat(p.at, at);
  const tool = p.role === "striker" && toolOf(arena) && arena.ball && /bat|racket|paddle|stick/.test(toolOf(arena)) ? toolOf(arena) : p.role === "keeper" && arena.goal === "over" ? toolOf(arena) : "";
  if (vel > 0.5) return out(at, faces, "run", runs(g / 1.4 + seed, clamp(vel / 3, 0.35, 0.9)), { step: ((g / 1.4 + seed) % 1 + 1) % 1 });
  const q = ready(at, faces); if (!tool) return q; /* (a bat is held before the body, where they face: side on, not towards the bowler) */ const fy = (tool === "bat" ? faces - 60 : faces) * RAD, f: P3 = [Math.sin(fy), 0, Math.cos(fy)], G = add(add(at, [0, (tool === "bat" ? 0.62 : 0.6) * h, 0]), f, (tool === "bat" ? 0.24 : 0.2) * h), /* (up behind the hands, as they wait for the ball: held down it is hidden by the legs) */ tip = tool === "bat" ? add(G, [f[0] * 0.34 - Math.sin(faces * RAD) * 0.3, 0.68, f[2] * 0.34 - Math.cos(faces * RAD) * 0.3]) : add(G, [f[0] * 0.3, 0.52, f[2] * 0.3]); return { ...q, free: { ...q.free, ...(tool === "bat" ? { yaw: faces - 60 } : {}), reach: { hand: [G, add(G, [0, 0.1, 0])] } }, yaw: tool === "bat" ? faces - 60 : faces, tool: { what: tool, a: G, b: tip } };
}
/** With a bow: side on to the target, the bow in the arm that points there, the string drawn to the cheek before the shot and let go with it. */
function archer(q: PlayerNow, s: Story, sec: number): PlayerNow {
  const own = s.evs.filter((e) => (e.phase === "contact" || e.phase === "ready") && (e.who === q.id || e.who === q.role)), shot = own.find((e) => e.phase === "contact" && e.sec > sec - 0.9) ?? own.at(-1), T = s.goal; if (!T || !shot && !s.evs.some((e) => e.phase === "after")) return q; const t = shot?.phase === "contact" ? sec - shot.sec : -9, low = shot ? soft(0.7, 1.2, t) : 1;
  const d = toward(q.at, T), yaw = yawOf(d) - 62, h = q.h, drawn = s.evs.find((e) => e.phase === "ready" && e.result === "draw"), pulled = drawn ? (drawn.t <= 0 ? 1 : soft(0, 0.8, sec - drawn.sec)) : 0, draw = t > 0 ? 0 : Math.max(pulled, shot?.phase === "contact" ? soft(-1.25, -0.45, t) : 0.25), up = 1 - low, G = add(add(q.at, [0, mix(0.5, 0.81, up) * h, 0]), d, mix(0.16, 0.4, up) * h), N = add(add(q.at, [0, mix(0.5, 0.81, up) * h, 0]), d, mix(0.3, -0.03, draw) * h), L0 = 0.42 * h, tilt = (1 - up) * 0.5;
  return { ...q, yaw, act: "strike", by: "feet", free: { ...q.free, yaw, pitch: 0, roll: 0, head: 0, legN: [12, 8], legF: [-12, -14], plant: true, reach: { ...q.free.reach, hand: [G, t > 0.05 && t < 0.7 ? add(q.at, [-d[0] * 0.2 * h, 0.84 * h, -d[2] * 0.2 * h]) : up > 0.5 ? N : null] } }, tool: { what: "bow", a: add(G, [d[0] * tilt * 0.4, -L0, d[2] * tilt * 0.4]), b: add(G, [-d[0] * tilt * 0.4, L0, -d[2] * tilt * 0.4]), ...(t <= 0 && up > 0.5 ? { c: N } : {}) } };
}
/** At one end of a rope: heels in, leaning back against the others; when it is decided one side is dragged over and the other falls back. */
function puller(q: PlayerNow, s: Story, sec: number): PlayerNow {
  const res = s.evs.find((e) => e.phase === "result"), t = res ? sec - res.sec : -1, k = soft(0, 1.1, t), won = !!res && q.side === res.result, left = q.side === "a" ? -1 : 1, to = res ? (res.result === "a" ? -1 : 1) : 0, heave = Math.sin(sec * 3.1) * 0.05 + Math.sin(sec * 1.3) * 0.05, x = q.at[0] + heave * (1 - k) + to * 0.85 * k, h = q.h, yaw = left < 0 ? 78 : -78, beat = 0.5 + 0.5 * Math.sin(sec * 3.1 * 2 + left), y = ROPE_Y, fell = !won && k > 0.85;
  const at: P3 = [x, 0, q.at[2]], G = (u: number): P3 => [x - left * u * h, y, 1.05], first = s.posts.filter((p) => p.who).map((p) => p.at[0]), l = Math.min(...first), r = Math.max(...first), shift = heave * (1 - k) + to * 0.85 * k; void fell;
  return { ...q, at, yaw, act: "strike", by: "feet", free: { ...q.free, yaw, roll: 0, pitch: won || k < 0.05 ? -20 - 7 * beat - 6 * k : mix(-22, 34, k), head: won ? 8 : -6, legN: [34 - 4 * beat, 22], legF: [won || k < 0.3 ? 12 : -26, won || k < 0.3 ? -16 : -50], plant: true, reach: { hand: [G(0.34), G(0.16)] } }, ...(q.at[0] === l ? { tool: { what: "rope", a: [l - 0.75 + shift, y - 0.06, 1.05] as P3, b: [r + 0.75 + shift, y - 0.06, 1.05] as P3 } } : {}) };
}
const ROPE_Y = 0.92;
/** two with blades or sticks have them in the hand as long as they stand: up before them, ready, or lowered when it is decided; whoever goes down has lost theirs */
function armed(q: PlayerNow, a: Arena, sec: number, s: Story): PlayerNow {
  if (a.tool === "bow") return archer(q, s, sec); if (a.tool === "rope") return puller(q, s, sec);
  if (!a.tool || a.goal !== "down" || q.tool || !q.who || q.act === "down" || q.act === "sit" || q.by === "none") return q; const y = q.yaw * RAD, f: P3 = [Math.sin(y), 0, Math.cos(y)], side: P3 = [-f[2], 0, f[0]], up = q.act === "cheer", low = q.act === "slump" || q.act === "watch", bob = 0.02 * Math.sin(sec * 4 + q.h * 9), G = add(add(add(q.at, [0, (up ? 1.12 : low ? 0.42 : 0.64) * q.h + bob, 0]), f, (up ? 0.04 : 0.26) * q.h), side, 0.12 * q.h), D: P3 = up ? [f[0] * 0.2, 0.98, f[2] * 0.2] : low ? [f[0] * 0.75, -0.42, f[2] * 0.75] : [f[0] * 0.62, 0.78, f[2] * 0.62];
  return { ...q, free: { ...q.free, reach: { ...q.free.reach, hand: [G, q.free.reach?.hand?.[1] ?? null] } }, tool: { what: a.tool, a: add(G, D, -0.12), b: add(G, D, 0.86) } };
}
function glad(out: (at: P3, yaw: number, act: PlayerNow["act"], f: Partial<Carried>) => PlayerNow, p: Post, at: P3, yaw: number, sec: number, seed: number): PlayerNow { const j = Math.abs(Math.sin(sec * 4.4 + seed * TAU)), way = (seed - 0.5) * 24; void p; return out([at[0], 0.16 * j, at[2]], yaw + way, "cheer", { armN: [158 + 10 * j, 172], armF: [152 + 14 * j, 166], legN: [12 * j + 4, -34 * j], legF: [4, -40 * j - 4], pitch: -4, head: 16, plant: false }); }
const toolOf = (a: Arena): string => a.tool ?? Object.values(GAMES).find((g) => g.goal === a.goal && g.ball?.what === a.ball?.what && g.tool)?.tool ?? "";

/** The whole game at one moment, or null: this shot has none. The same (block, moment) always gives the same answer. */
/** Several tries in one shot: a "ready" after a result begins the next one. What a try is told by is only its own; where everybody has got to in the meantime stays. */
const tries = new WeakMap<object, { from: number; play: readonly Play1[] }[]>();
function tryOf(play: readonly Play1[], c: GameMoment): readonly Play1[] {
  let l = tries.get(play); if (!l) { const cuts = play.filter((e, i) => e.phase === "ready" && play.slice(0, i).some((q) => q.phase === "result")).map((e) => e.t), body = /^(?:move|duck|fall|rise|free)$/; l = cuts.length ? [0, ...cuts].map((from, i, a) => ({ from, play: play.filter((e) => body.test(e.phase) || (e.t >= from && e.t < (a[i + 1] ?? 9))) })) : [{ from: 0, play }]; tries.set(play, l); }
  return (l.filter((x) => x.from * c.dur <= c.sec).at(-1) ?? l[0]).play;
}
export const tryAt = (play: readonly Play1[], sec: number, dur: number) => tryOf(play, { sec, dur });
export function gameAt(w: Pick<WorldBlock, "arena" | "play">, c: GameMoment): GameNow | null {
  const { arena } = w; if (!arena) return null; const s = storyOf(arena, tryOf(w.play ?? NONE, c), c), first = s.legs[0], find = (id?: string) => s.posts.find((p) => p.id === id || p.role === id);
  const lies = (sec: number): { at: P3; held?: string } => {
    // before anybody has touched it: on its spot, or in the hands of whoever begins
    const by = s.evs.find((e) => e.phase === "serve" || e.phase === "contact"), p = find(by?.who) ?? find("striker"), via = by?.via ?? (arena.ball!.what === "football" ? "foot" : "hand"); if (!p) return { at: [0, s.r, 0] };
    if (via === "foot" || (via === "bat" && by?.phase !== "contact")) return { at: first?.a ?? reachOf(p, "foot", s.goal ? toward(p.at, s.goal) : [0, 0, -1], s.r) };
    const back = p.role === "bowler" && by ? 3.4 * (1 - soft(-1.05, -0.16, sec - by.sec)) : 0, aim: P3 = first ? toward(first.a, first.b) : [0, 0, -1], up = by ? soft(-0.5, 0, sec - by.sec) : 0, low: P3 = add(add(p.at, [0, 0.62 * p.h, 0]), aim, 0.2 * p.h - back); return { at: first ? mix3(low, first.a, up) : low, held: p.id };
  };
  /** round the ring it goes, slower and slower, stands still on the edge, and tips in */
  const onRing = (sec: number): P3 => { const T = Math.max(0.3, (s.end?.sec ?? c.dur * 1.15) - s.rim!), u = clamp((sec - s.rim!) / T), R = (s.target?.w ?? 0.45) / 2, turns = Math.max(1, Math.min(2.6, T / 0.75)), a = turns * TAU * (1 - (1 - clamp(u / 0.76)) ** 1.7) + 0.6, tip = soft(0.9, 1, u); return [s.goal![0] + Math.sin(a) * R * (1 - tip), s.goal![1] + s.r * (1 - 0.6 * tip), s.goal![2] + Math.cos(a) * R * (1 - tip)]; };
  const ball = (sec: number): { at: P3; held?: string; hit?: GameNow["hit"] } | null => {
    if (!arena.ball) return null; if (s.rim !== undefined && sec >= s.rim && (!s.end || sec < s.end.sec)) return { at: onRing(sec) };
    const has = arena.goal !== "past" && arena.goal !== "over" && arena.goal !== "touch" ? holderAt(s, arena, sec) : undefined; if (has && (s.about || (s.r > 0.08 && !s.evs.some((e) => e.via === "foot")))) { const q = carried(has, s, arena, sec), l = s.legs.find((x) => x.t0 > sec), k = l && l.t0 - sec < 0.16 ? soft(-0.16, 0, sec - l.t0) : 0; return { at: k ? mix3(q.ball, l!.a, k) : q.ball, held: has.id }; }
    if (s.end && sec >= s.end.sec && (first || s.rim !== undefined || s.end.ev.t <= 0)) return afterwards(s, arena, sec); const over = s.evs.find((e) => e.phase === "after"); if (over && !first && !s.end) { const won = isWin(over.result); return { at: won && s.target && s.goal ? [s.goal[0] + 1.1, s.r, s.goal[2] - (s.target.what === "goal" ? 1 : -0.8)] : [2.4, s.r, -4] }; }
    if (!first || sec < first.t0) return lies(sec); const l = [...s.legs].reverse().find((q) => q.t0 <= sec)!; if (sec <= l.t1) return { at: onLeg(l, sec, s.r) }; const d = toward(l.a, l.b), v = flat(l.a, l.b) / Math.max(0.1, l.t1 - l.t0), t = sec - l.t1; return { at: [l.b[0] + d[0] * v * 0.6 * (1 - Math.exp(-t / 0.6)), dropY(l.b[1], 0, arena.ball.bounce, s.r, t), l.b[2] + d[2] * v * 0.6 * (1 - Math.exp(-t / 0.6))] };
  };
  const now = ball(c.sec), players = s.posts.map((p): PlayerNow => { const q = armed(playerNow(p, s, arena, c, (t) => ball(t)?.at ?? null), arena, c.sec, s); const own = s.evs.filter((e) => (e.phase === "free" || e.phase === "join") && mine(p, e)), last = own.filter((e) => e.sec <= c.sec).at(-1); return (last ? last.phase === "free" : own[0]?.phase === "join") ? { ...q, freed: true, /* (what the game put into their hand goes with it) */ tool: undefined } : q; }), run = s.legs.reduce((q, l) => q + flat(l.a, l.b) * clamp((c.sec - l.t0) / Math.max(0.05, l.t1 - l.t0)), 0);
  // whoever holds it has it in the hand he really has
  /* (an arrow lies on the bow until it is let go) */ const nock = arena.tool === "bow" ? players.find((p) => p.tool?.c && !p.freed) : undefined; if (now && nock && s.goal) { const d = toward(nock.at, s.goal); return { ball: { at: add(nock.tool!.c!, d, 0.66), r: s.r, what: arena.ball!.what, turn: 0, held: nock.id, dir: d }, players, touches: s.touches, ago: -1 }; }
  const held = now?.held ? players.find((p) => p.id === now.held || p.role === now.held) : undefined, hand = held?.free.reach?.hand?.[0], ours = !!held && !s.end && holderAt(s, arena, c.sec)?.id === held.id && (s.about || s.r > 0.08), base = ours ? s.posts.find((p) => p.id === held!.id) : undefined, lag = base ? add(held!.at, s.about ? wayOf(base, s.evs, c.sec).at : base.at, -1) : undefined;
  // (a body goes on a little behind where it is sent, and the ball with it)
  return { ...(now ? { ball: { at: lag ? add(now.at, lag) : now.held && hand && (!first || c.sec > first.t0 || held?.role === "bowler") ? hand : now.at, r: s.r, what: arena.ball!.what, turn: (run / Math.max(0.03, s.r)) * 0.25, ...(arena.ball!.what === "arrow" && s.goal ? { dir: arrowDir(s, players) } : {}), ...(now.held ? { held: now.held } : {}) } } : {}), ...(now?.hit ? { hit: now.hit } : {}), players, touches: s.touches, ...(s.end ? { result: s.end.ev.result } : {}), ago: s.end ? c.sec - s.end.sec : -1, ...(arena.goal === "first" ? { edge: raceEdge(arena, s.evs, s.end?.sec, c.dur) } : {}) };
}
const arrowDir = (s: Story, l: PlayerNow[]): P3 => { const p = l.find((q) => q.tool) ?? l.find((q) => q.role === "striker") ?? l[0]; return p ? toward(p.at, s.goal!) : [1, 0, 0]; };
const NONE: readonly Play1[] = [];

/** the most a race covers in one scene, metres */
const LAP = (wet: boolean): number => (wet ? 8 : 14);
/** a race with no tape to break is swum */
export const isPool = (a: Pick<Arena, "goal" | "uprights">): boolean => a.goal === "first" && !a.uprights.length;
/** the start of a race, as far away as they get in this scene; far off when it began earlier */
function raceEdge(a: Arena, evs: Story["evs"], end: number | undefined, dur: number): number {
  const go = evs.find((e) => e.phase === "serve"); if (!go) return -40; const at1 = end ?? dur * 1.05, T0 = Math.min(at1 - 1, Math.max(go.sec, -3)); return -1.2 - Math.min(LAP(isPool(a)), (at1 - T0) * (a.uprights.length ? 6.6 : 1.7));
}
/** the players of the cast as people the world carries: what stage/carry.ts puts on an actor (WorldNow.supports) */
export function castIn(g: GameNow): WorldNow["supports"] {
  const out: WorldNow["supports"] = {}; for (const p of g.players) if (p.who && !p.freed) out[p.who] = { s: { who: p.who, t: 0, by: p.by === "back" ? "back" : p.by, turn: { pitch: p.free.pitch, roll: p.free.roll, yaw: p.yaw }, move: "still" }, at: p.at, free: p.free }; return out;
}
/** what the picture has to show at this moment, metres: the one who does it, the ball, and the place where it is decided */
/** who a picture of this game is about: somebody it asks for, or whoever of the story has the next touch, or just whoever has it */
const leadOf = (g: GameNow, sec: number, lead?: string): { who?: PlayerNow; next?: Touch1 } => { const next = g.touches.find((t) => t.sec >= sec - 0.4) ?? g.touches[g.touches.length - 1]; return { next, who: g.players.find((p) => p.who && p.who === lead) ?? g.players.find((p) => p.who && p.id === next?.who) ?? g.players.find((p) => p.who && p.role === "striker") ?? g.players.find((p) => p.who) ?? g.players.find((p) => p.id === next?.who) ?? g.players[0] }; };
/** what they play towards: the goal they aim at (whoever keeps it: the one who comes at them), else whoever has the ball before or after them */
function facedBy(arena: Arena, g: GameNow, who: PlayerNow, sec: number): { at: P3; h: number; w: number } | null {
  const goal = arena.goal === "into" ? arena.uprights.find((u) => /goal|hoop|basket|hole|target/.test(u.what)) : undefined; if (goal && who.role === "striker") return { at: [goal.at[0], 0, goal.at[1]], h: goal.h, w: goal.w ?? 1 };
  const other = [...g.touches].sort((a, b) => Math.abs(a.sec - sec) - Math.abs(b.sec - sec)).find((t) => t.who && t.who !== who.id), hit = g.touches.find((t) => t.who === who.id)?.at, foes = g.players.filter((p) => p.side !== who.side && p.role !== "fielder"), man = g.players.find((p) => p.id === other?.who) ?? (hit ? foes.sort((a, b) => flat(a.at, hit) - flat(b.at, hit))[0] : foes[0]); return man ? { at: man.at, h: man.h, w: 0.7 } : null;
}
/** a ball that has been hit is looked after: the picture opens the way it goes, over the shoulder of whoever hit it */
function flownTo(w: Pick<WorldBlock, "arena" | "play">, c: GameMoment, who: PlayerNow): { at: P3; h: number; w: number } | null {
  const p = w.play ?? [], end = p.find((e) => e.phase === "result"); if (w.arena?.goal !== "past" || who.role !== "striker" || p[0]?.phase !== "travel" || c.sec > (end ? end.t * c.dur : c.dur) + 0.3) return null;
  const a = gameAt(w, { ...c, sec: 0.05 })?.ball?.at, b = gameAt(w, { ...c, sec: 0.7 })?.ball?.at; if (!a || !b || flat(a, b) < 3) return null; return { at: add(who.at, toward(a, b), 14), h: 3, w: 0.7 };
}
/** a ball far away is drawn larger than it is, as every cartoon does: seven centimetres at forty metres is three dots of the page */
export const seenR = (b: { at: P3; r: number }): number => Math.max(b.r, 0.0058 * (Math.hypot(b.at[0], b.at[1], b.at[2] - 6) - 13));
/** What must be in a wide picture of a game, metres: whoever acts with what they hold, the ball while it is near them, what they defend, and whoever or whatever they play towards. */
export function gameFrame(w: Pick<WorldBlock, "arena" | "play">, c: GameMoment, lead?: string): P3[] {
  const g = gameAt(w, c); if (!g) return []; const { who } = leadOf(g, c.sec, lead); if (!who) return [];
  // (a six flies forty metres: a ball far off or high up is left to go out of the picture, or whoever hit it would be an ant)
  const near = (p: P3, d: number) => Math.hypot(p[0] - who.at[0], p[2] - who.at[2]) < d && p[1] < 2.6, out: P3[] = [who.at, add(who.at, [0, who.h, 0])]; if (getsAbout(w.play ?? [])) out.push(add(who.at, [0.34, who.h * 0.6, 0]), add(who.at, [-0.34, who.h * 0.6, 0])); if (who.tool) out.push(who.tool.b); if (g.ball && near(g.ball.at, 3)) out.push(g.ball.at);
  for (const t of w.arena!.uprights) if (t.what === "stumps" && near([t.at[0], 0, t.at[1]], 4)) out.push([t.at[0] - (t.w ?? 1) / 2, 0, t.at[1]], [t.at[0] + (t.w ?? 1) / 2, t.h, t.at[1]]);
  // (of a wide goal the middle is enough: its posts may stand at the edge)
  const to = flownTo(w, c, who) ?? facedBy(w.arena!, g, who, c.sec); if (to) out.push([to.at[0] - to.w * 0.3, to.at[1], to.at[2]], [to.at[0] + to.w * 0.3, to.at[1] + to.h, to.at[2]]);
  return out;
}
/**
 * Where a wide picture of a game is taken from. The page is upright and a field is long: seen from the side, two people twenty metres
 * apart are two ants with grass before them. So the lens looks along the play, as far to its side as the page is wide: whoever it is
 * about large and near, the bowler, the goal or the other end small beyond, and the wish of the director's own angle within that.
 */
export function gameView(w: Pick<WorldBlock, "arena" | "play">, c: GameMoment, wish: { yaw: number; pitch: number; share: number; fov: number }, lead?: string): { yaw: number; pitch: number; share: number; fov: number; at: [number, number] } | null {
  // (a raid is looked at from where it starts)
  if (w.arena?.goal === "touch") c = { ...c, sec: 0 };
  // a race comes towards the lens, so more than one of them is seen; a pool is looked into from above, never from under its edge
  if (w.arena?.goal === "first") { const wet = isPool(w.arena); return { yaw: clamp(wish.yaw, -32, 32), pitch: clamp(wish.pitch, wet ? 14 : 5, 26), share: clamp(wish.share, 0.36, wet ? 0.52 : 0.46), fov: clamp(wish.fov, 30, 50), at: [0.5, wet ? 0.55 : 0.48] }; }
  const g = w.arena ? gameAt(w, c) : null, who = g ? leadOf(g, c.sec, lead).who : undefined, away = g && who ? flownTo(w, c, who) : null, to = away ?? (g && who ? facedBy(w.arena!, g, who, c.sec) : null); if (!who || !to) return null;
  const D = flat(who.at, to.at), d = toward(who.at, to.at), along = yawOf([-d[0], 0, -d[2]]), turn = (a: number) => ((((a % 360) + 540) % 360) - 180);
  // two who fight are looked at from the side of both: along the line between them one hides the other, and the blow with them
  if (D < 2.2) { const r = turn(wish.yaw - along), side = (r < 0 ? -1 : 1) * clamp(Math.abs(r), 62, 118); return w.arena!.goal !== "down" || w.arena!.tool === "rope" || Math.abs(side - r) < 1 || D < 0.3 ? null : { yaw: turn(along + side), pitch: wish.pitch, share: clamp(wish.share, 0.3, 0.48), fov: wish.fov, at: [0.5, 0.42] }; }
  // a long lens looks flat, a wide one makes ants of the far end
  const share = clamp(Math.max(wish.share, 0.4), 0, 0.48), fov = clamp(wish.fov, 34, 50), /* (a child is not gone nearer to than a grown-up, or the others are giants at the edge) */ z0 = Math.max(who.h, 1.5) / (share * 2 * Math.tan((fov * Math.PI) / 360)), page = 2 * Math.tan((fov * Math.PI) / 360) * (1080 / 1920);
  // every angle on both sides of the line is tried: all that matters close together on the page, nobody straight behind whoever is near, and then as near as can be to the angle that was asked for
  const rel = turn(wish.yaw - along), want = Math.abs(rel) > 90 ? (rel < 0 ? -180 : 180) - rel : rel, pts = gameFrame(w, c, lead), dist = z0 + 0.4;
  const x = (p: P3, v: number) => { const y = ((along + v) * Math.PI) / 180, q: P3 = [p[0] - who.at[0], 0, p[2] - who.at[2]]; return (q[0] * Math.cos(y) - q[2] * Math.sin(y)) / Math.max(0.8, dist - q[0] * Math.sin(y) - q[2] * Math.cos(y)) / page; };
  // (nobody of the story stands behind another of them)
  const named = g!.players.filter((p) => p.who && p.id !== who.id && flat(p.at, to.at) > 0.3);
  let best = 20, least = Infinity; for (let v = -60; v <= 60; v += 2) { const l = pts.map((p) => x(p, v)), spread = Math.max(...l, 0.13) - Math.min(...l, -0.13), gap = Math.abs(x(to.at, v)), bad = Math.max(0, spread - 0.62) * 9 + Math.max(0, 0.24 - gap) * 7 + named.reduce((n, p) => n + Math.max(0, 0.24 - Math.abs(x(p.at, v))) * 6, 0) + Math.abs(v - want) / 90; if (bad < least) { least = bad; best = v; } }
  // they stand low on the page and to the side the other end is not on: what lies between is what one looks at
  return { yaw: turn(along + best), pitch: away ? 1 : clamp(wish.pitch, 3, 13), share, fov, at: [clamp(0.5 - x(to.at, best) * 0.45, 0.3, 0.7), 0.43] };
}
/** how far back the furthest line or thing of a game is, metres: a place sets its stands and houses behind that */
export const depthOfGame = (a: Arena): number => Math.max(a.goal === "first" ? LAP(isPool(a)) + 5 : 0, ...a.uprights.map((u) => -u.at[1]), ...a.posts.map((p) => -p.at[1]), ...a.lines.flatMap((l) => (l.d === "circle" || l.d === "arc" ? [-l.at[1] + l.at[2]] : [-l.at[1], -(l.at[3] ?? 0)])).filter((v) => v < 26));
