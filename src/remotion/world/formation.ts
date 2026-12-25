import type { Pose } from "../crowd/cards";
import { BODY, BODY_TYPES, POOLS, poolPick, type BodyType, type Outfit } from "../crowd/pools";
import type { P3 } from "../recipe/math";
import { hash32 } from "../stage/seed";
import { arrive } from "./force";
import { heightAt } from "./surface";
import type { Force, Formation, WorldSurface } from "./types";

/**
 * MANY PEOPLE AS ONE FORMATION, metres. `n` may say a thousand; what is drawn is the nearest few as bodies, some more as
 * cards, and everybody else as rows of heads, one shape a row. Who gets which is fixed by the place they stand in, never by the
 * frame, so nobody changes from one to the other while we look.
 * A reaction runs through them like a wave from where it began (force.ts `arrive`), nobody at exactly the same moment; and the one
 * who does not join in (`odd`) stands where he is seen.
 */
export type MemberAt = { i: number; at: P3; yaw: number; act: string; pose: Pose; /** seconds since he began this act */ since: number; frame: number; hop: number; rot: number; body: BodyType; outfit: Outfit; vars: Record<string, string>; ring: "real" | "card"; odd?: true; back: boolean; h: number; /** drawn as if further off: how much smaller */ size?: number };
/** one row of people too many to draw: from x0 to x1, heads `step` apart, `up` 0..1 arms in the air */
export type Band = { row: number; x0: number; x1: number; y: number; z: number; step: number; up: (x: number) => number; seated: boolean; vars: Record<string, string>; size?: number };
export type FormationNow = { members: MemberAt[]; bands: Band[]; /** the treads they stand on: tiers */ steps: { y: number; z: number; x0: number; x1: number; rise: number }[]; drawn: number; n: number; solemn: boolean };
export type FormationMoment = { sec: number; dur: number; seed?: number; crowd: { real: number; cards: number }; /** where somebody or something is, metres */ at?: (id: string) => P3 | null | undefined; ground?: WorldSurface; /** people of the cast: nobody stands on them or before their face */ cast?: readonly P3[]; backdrop?: string };
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), rnd = (i: number, s: number) => (hash32(`${s}:${i}`) % 9973) / 9973;

type Slot = { x: number; z: number; row: number; y: number; order: number };
const GRID: Record<Formation["shape"], { dx: number; dz: number; rise: number; loose: number }> = { rows: { dx: 0.95, dz: 1.15, rise: 0, loose: 0 }, column: { dx: 0.85, dz: 1.1, rise: 0, loose: 0 }, tiers: { dx: 0.62, dz: 0.85, rise: 0.42, loose: 0.06 }, wedge: { dx: 1, dz: 1.1, rise: 0, loose: 0 }, queue: { dx: 0.72, dz: 1, rise: 0, loose: 0.05 }, ring: { dx: 0.7, dz: 0.7, rise: 0, loose: 0.05 }, scatter: { dx: 0.8, dz: 0.75, rise: 0, loose: 0.26 }, stream: { dx: 1.15, dz: 0.95, rise: 0, loose: 0.3 }, school: { dx: 1, dz: 1, rise: 0, loose: 0.3 } };
const RISE_AT = 0.45;
/** all places of a formation that are looked at one by one, the best seen first; the rows go on beyond them */
type Plan = { slots: Slot[]; rows: { z: number; y: number; x0: number; x1: number; cols: number; dx: number; left: number }[]; grid: (typeof GRID)[Formation["shape"]] };
const plans = new WeakMap<object, Map<string, Plan>>();
function planOf(f: Formation, seed: number): Plan {
  let m = plans.get(f); if (!m) plans.set(f, (m = new Map())); const k = String(seed), had = m.get(k); if (had) return had;
  const g = GRID[f.shape], [xa, za, xb, zb] = f.area, x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), z0 = Math.min(za, zb), z1 = Math.max(za, zb), W = Math.max(0.6, x1 - x0), D = Math.max(0, z1 - z0), cx = (x0 + x1) / 2, slots: Slot[] = [], rows: Plan["rows"] = [], n = Math.max(1, Math.round(f.n));
  if (f.shape === "ring") {
    // rings round the middle, open towards us, so that what they stand round is seen
    let left = Math.min(n, 400), R = Math.max(1.2, Math.min(W, Math.max(D, W * 0.6)) / 2 - 0.2); const cz = (z0 + z1) / 2; for (let row = 0; left > 0 && row < 8; row++, R += 0.85) { const open = 100, fit = Math.max(3, Math.floor((((360 - open) / 360) * Math.PI * 2 * R) / g.dx)), q = Math.min(left, fit); for (let i = 0; i < q; i++) { const a = ((90 + open / 2 + ((360 - open) * (i + 0.5)) / q) * Math.PI) / 180; slots.push({ x: cx + Math.cos(a) * R, z: cz + Math.sin(a) * R * 0.8, row, y: 0, order: row * 10 + Math.abs(i - q / 2) * 0.05 }); } left -= q; }
  } else if (f.shape === "queue") for (let i = 0; i < Math.min(n, 60); i++) slots.push({ x: x1 - 0.3 - i * g.dx, z: z1 - (D > 0.5 ? Math.min(D, i * 0.12) : 0), row: 0, y: 0, order: i });
  else {
    const most = f.shape === "column" ? Math.min(4, Math.floor(W / g.dx) + 1) : Math.floor(W / g.dx) + 1, few = f.shape === "scatter" ? Math.ceil(Math.sqrt(n * 1.7)) : f.shape === "rows" && n <= 48 ? Math.ceil(Math.sqrt(n * 0.8)) : most, cols = clamp(Math.min(most, few, n), 1, 400), fits = Math.max(1, Math.floor(D / g.dz) + 1), need = f.shape === "wedge" ? Math.ceil((Math.sqrt(8 * n + 1) - 1) / 2) : Math.ceil(n / cols), deep = Math.min(need, Math.max(fits, f.shape === "tiers" ? 4 : 2), 14), dz = deep > 1 ? Math.min(g.dz * 1.25, Math.max(g.dz * 0.75, D / (deep - 1))) : g.dz; let left = n;
    for (let row = 0; row < deep && left > 0; row++) {
      const q = Math.min(left, f.shape === "wedge" ? row + 1 : cols), dx = f.shape === "wedge" || f.shape === "column" || q < cols || cols < most ? g.dx * (f.shape === "rows" ? 1.1 : 1) : W / cols, z = z1 - row * dz, y = f.shape === "tiers" ? RISE_AT + row * g.rise : 0, half = ((q - 1) * dx) / 2, shift = f.shape === "scatter" || f.shape === "tiers" ? (row % 2 ? 0.25 : -0.25) * dx : 0;
      rows.push({ z, y, x0: cx - half + shift, x1: cx + half + shift, cols: q, dx, left: Math.max(0, n - cols * deep) }); left -= q;
      // of a wide row only the middle is ever looked at one by one
      const mid = (q - 1) / 2, near = Math.min(mid, 24); for (let i = Math.ceil(mid - near); i <= Math.floor(mid + near); i++) { const id = row * 1000 + i; slots.push({ x: cx - half + shift + i * dx + (rnd(id, seed) - 0.5) * 2 * g.loose, z: z + (rnd(id, seed + 7) - 0.5) * 2 * g.loose * (f.shape === "tiers" ? 0.3 : 1), row, y, order: Math.abs(i - mid) * dx + row * (f.shape === "tiers" ? 1.15 : 1.5) }); }
    }
  }
  slots.sort((a, b) => a.order - b.order || a.x - b.x); const out = { slots, rows, grid: g }; if (m.size > 6) m.clear(); m.set(k, out); return out;
}

/** what an act looks like standing and sitting; `solemn`: nobody cheers where one prays or mourns */
const POSE: [RegExp, Pose, Pose][] = [
  [/seated_cheer|cheer|celebrat|jump|hooray|throw/, "cheer", "site_cheer"], [/clap|applau/, "clap", "site_cheer"], [/march|drill/, "march", "sit_edge"], [/salut/, "salute", "sit_edge"], [/wave|phone|light|sway_arms|dance|fist/, "wave", "site_cheer"], [/flee|panic|run|scatter|scared|gasp/, "panic", "sit_edge"], [/walk|stream|gather|ascend|follow/, "walk", "sit_edge"], [/kneel|bow|pray|sujud/, "kneel", "kneel"], [/sit_ground|squat/, "sit_ground", "sit_ground"], [/^sit|seated|write|exam|listen_sit/, "sit_edge", "sit_edge"], [/slump|mourn|cry|sad|head/, "slump", "sit_edge"], [/ready|guard|alert/, "ready", "sit_edge"],
];
const FRAME: Partial<Record<Pose, [number, number]>> = { cheer: [3, 5], clap: [2, 7], march: [4, 7.2], wave: [2, 2.4], panic: [4, 9], walk: [4, 6.4], idle: [2, 0.5], ready: [2, 2.6], sit_edge: [2, 0.4], site_cheer: [2, 4.4], sit_ground: [2, 0.4] };
/** people who are dressed alike: what they are called, their cut and their colours */
const ALIKE: [RegExp, Outfit, Record<string, string>][] = [
  [/army|soldier|troop|militar|cadet|guard|regiment|সেনা|সৈন্য/i, { top: "shirt", bottom: "trousers", head: "short", extra: "none" }, { "--top": "#6f7d4c", "--bot": "#5d6a40", "--acc": "#3e4630", "--hair": "#46502f" }], [/police|পুলিশ/i, { top: "shirt", bottom: "trousers", head: "short", extra: "none" }, { "--top": "#7f9cc4", "--bot": "#27324f", "--acc": "#27324f", "--hair": "#1f2740" }],
  [/robot/i, { top: "shirt", bottom: "trousers", head: "bald", extra: "none" }, { "--top": "#a9b7c4", "--bot": "#7f8d9c", "--acc": "#e0a13c", "--skin": "#c8d3dc", "--hair": "#7f8d9c" }], [/nurse|doctor|ডাক্তার|নার্স/i, { top: "panjabi", bottom: "trousers", head: "short", extra: "none" }, { "--top": "#f1f5f7", "--bot": "#8fb3c4", "--acc": "#8fb3c4" }],
];
const DARK = (h: string): string => `#${[1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * 0.55).toString(16).padStart(2, "0")).join("")}`;

/** Everybody of one formation now. The same (formation, moment) always gives the same people. */
export function formationAt(f: Formation, c: FormationMoment): FormationNow {
  const seed = ((c.seed ?? 1) + hash32(f.id)) >>> 0, plan = planOf(f, seed), pick = poolPick(f.of, c.backdrop), pool = POOLS[pick.pool], alike = ALIKE.find(([r]) => r.test(f.of)), solemn = !!pool.solemn, [xa, za, xb, zb] = f.area, mid: P3 = [(xa + xb) / 2, 0, (za + zb) / 2], max = c.crowd.real + c.crowd.cards;
  const seats = f.shape === "tiers", sits0 = seats && /audience|class|cinema|exam|student|viewer/.test(f.of), order = [...f.does].sort((a, b) => a.t - b.t), sync = f.shape === "rows" || f.shape === "column", spot = (id?: string): P3 | null => (!id ? null : id === "left" ? [Math.min(xa, xb) - 1, 0, mid[2]] : id === "right" ? [Math.max(xa, xb) + 1, 0, mid[2]] : id === "front" ? [mid[0], 0, Math.max(za, zb) + 1] : id === "back" ? [mid[0], 0, Math.min(za, zb) - 1] : c.at?.(id) ?? null);
  // the reaction as a front of its own that runs through the rows
  const waves = order.map((d) => { const from = spot(d.from); return { act: d.act, at: d.t * c.dur, f: from ? ({ id: "r", t: d.t * c.dur, d: 1e6, kind: "sound", from, shape: "point", speed: 13, size: 1e5, power: 1 } as Force) : null }; });
  const actOf = (p: P3, i: number): { act: string; since: number } => { let act = sits0 ? "sit" : "idle", since = c.sec; const late = sync ? 0 : (rnd(i, seed + 3) * 0.3) * (0.5 + f.vary * 0.25); for (const w of waves) { const t = (w.f ? arrive(w.f, p) : w.at) + (w.at > 0 ? late : 0); if (c.sec >= t) { act = w.act; since = c.sec - t; } } return { act, since }; };
  const look = (p: P3): number => { if (typeof f.faces === "number") return f.faces; if (f.faces === "camera") return 0; if (f.faces === "away") return 180; const t = spot(f.faces) ?? (f.faces === "centre" || f.faces === "center" ? mid : null); return t ? (Math.atan2(t[0] - p[0], t[2] - p[2]) * 180) / Math.PI : 0; };
  // a way through the middle, or room for one person of the cast
  const gapAt = f.gap ? spot(f.gap) ?? (/aisle|centre|center|middle|lane/.test(f.gap) ? ([mid[0], 0, Infinity] as P3) : null) : null, clear = (p: P3): boolean => { if (gapAt && Math.abs(p[0] - gapAt[0]) < 0.8 && (gapAt[2] === Infinity || p[2] > gapAt[2] - 0.5)) return false; for (const q of c.cast ?? []) { if (Math.hypot(p[0] - q[0], p[2] - q[2]) < 0.75) return false; if (p[2] > q[2] && p[2] - q[2] < 6 && Math.abs(p[0] - q[0]) < 0.62) return false; } return true; };
  const chosen: Slot[] = []; for (const s of plan.slots) { if (chosen.length >= Math.min(max, f.n)) break; if (clear([s.x, 0, s.z])) chosen.push(s); }
  const near = [...chosen].map((s, i) => ({ s, i })).sort((a, b) => b.s.z - a.s.z || a.s.order - b.s.order), rank = new Map(near.map((q, r) => [q.i, r])), members = chosen.map((s, i): MemberAt => {
    const odd = f.odd?.find((o) => Math.round(o.i) % chosen.length === i), here: P3 = [s.x, s.y, s.z], now = odd ? { act: odd.act, since: c.sec } : actOf(here, i), body: BodyType = alike ? (["slim", "tall", "broad", "slim"] as const)[i % 4] : pickBody(pool.mix, rnd(i, seed + 11), f.vary), outfit = alike ? alike[1] : pool.wear[body][f.vary > 1 && rnd(i, seed + 13) > 0.5 ? 1 : 0], P = pool.palette, c1 = (l: string[], q: number) => l[Math.floor(rnd(i, seed + q) * l.length) % l.length];
    const vars: Record<string, string> = { "--top": c1(P.top, 17), "--bot": c1(P.bottom, 19), "--acc": c1(P.acc, 23), "--skin": c1(P.skin, 29), "--hair": body === "elder" ? "#cfcfd2" : c1(P.hair, 31), ...(alike ? alike[2] : {}) }; vars["--htop"] = vars["--top"]; vars["--hbot"] = vars["--bot"]; vars["--hacc"] = vars["--acc"]; vars["--sil"] = DARK(vars["--top"]); vars["--sild"] = vars["--top"];
    let act = now.act; if (solemn && /cheer|clap|dance|jump|wave/.test(act)) act = "idle"; const sits = sits0 || /^(?:sit|seated)/.test(act), hit = POSE.find(([r]) => r.test(act)), pose: Pose = hit ? (sits ? hit[2] : hit[1]) : sits ? "sit_edge" : "idle", ph = sync ? 0 : rnd(i, seed + 37), [n, rate] = FRAME[pose] ?? [1, 1], wild = /cheer|jump|celebrat/.test(act) && !sits;
    // whoever goes, goes: a stream passes through the picture and comes in again, a march comes on
    let x = s.x, z = s.z; const yaw = look(here), v = /flee|panic/.test(act) ? 3.6 : f.shape === "stream" || /walk|march|run/.test(act) ? 1.15 : 0; if (v) { const side = Math.sin((yaw * Math.PI) / 180), on = Math.cos((yaw * Math.PI) / 180); if (/flee|panic/.test(act)) x += Math.sign(s.x - mid[0] || 1) * v * now.since; else if (Math.abs(side) > 0.5) { const w = Math.max(4, Math.abs(xb - xa)) + 2, x0 = Math.min(xa, xb) - 1; x = x0 + (((x - x0 + side * v * c.sec) % w) + w) % w; } else z += on * 0.45 * (c.sec - c.dur / 2); }
    return { i, at: [x, s.y + (c.ground && c.ground.kind !== "wall" && c.ground.kind !== "rope" ? heightAt(c.ground, x, z, c.sec) : 0) + (seats && sits ? 0.45 : 0), z], yaw, act, pose, since: now.since, frame: Math.floor(c.sec * rate + ph * n) % n, hop: wild ? 0.17 * Math.abs(Math.sin(c.sec * 5.4 + ph * 6.28)) * clamp(now.since * 4) : 0, rot: /sway|dance/.test(act) ? 5 * Math.sin(c.sec * 2.6 + (sync ? 0 : s.x * 0.5)) : 0, body, outfit, vars, ring: rank.get(i)! < c.crowd.real ? "real" : "card", ...(odd ? { odd: true as const } : {}), back: !!pick.back || Math.abs(((yaw + 540) % 360) - 180) > 100, h: (BODY[body].h / 100) * 1.7 };
  });
  // who is left is a row of heads on either side of those who are drawn, and whole rows behind them
  const bands: Band[] = []; if (chosen.length < f.n) plan.rows.forEach((r, row) => {
    const mine = chosen.filter((s) => s.row === row), lo = Math.min(...mine.map((s) => s.x)), hi = Math.max(...mine.map((s) => s.x)), up = (x: number) => { const a = actOf([x, r.y, r.z], row * 1000 + Math.round(x)); return !solemn && /cheer|wave|clap|jump|phone/.test(a.act) ? clamp(a.since * 4) * (0.6 + 0.4 * Math.sin(c.sec * 6 + x * 2.1)) : 0; }, v = { "--top": pool.palette.top[(row * 3) % pool.palette.top.length], ...(alike ? alike[2] : {}) }, one = (x0: number, x1: number) => { if (x1 - x0 > 0.3) bands.push({ row, x0, x1, y: r.y, z: r.z, step: r.dx, up, seated: sits0, vars: v }); };
    if (!mine.length) one(r.x0, r.x1); else { one(r.x0, lo - r.dx * 0.6); one(hi + r.dx * 0.6, r.x1); }
  });
  return { members, bands, steps: seats ? plan.rows.map((r) => ({ y: r.y, z: r.z + 0.4, x0: r.x0 - 0.5, x1: r.x1 + 0.5, rise: plan.grid.rise })) : [], drawn: chosen.length, n: f.n, solemn };
}
function pickBody(mix: number[], u: number, vary: 1 | 2 | 3): BodyType { if (vary === 1) return "slim"; const all = mix.reduce((a, b) => a + b, 0); let q = u * all; for (let i = 0; i < mix.length; i++) { q -= mix[i]; if (q <= 0) return BODY_TYPES[i]; } return "slim"; }
/** how many of several formations one picture may draw one by one: the first one gets most of them */
export function shares(n: number, crowd: { real: number; cards: number }): { real: number; cards: number }[] { if (n < 2) return [crowd]; const w = Array.from({ length: n }, (_, i) => (i ? 1 : 2)), sum = w.reduce((a, b) => a + b, 0); return w.map((k) => ({ real: Math.floor((crowd.real * k) / sum), cards: Math.floor((crowd.cards * k) / sum) })); }
