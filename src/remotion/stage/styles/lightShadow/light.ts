import type { ShotFrame } from "../../shotframe";
import { FLOOR, H, W } from "../../catalog";
import { lightAt, type LightNow, type LightPlan, type Shade } from "../../lightplan";
import { lensKit } from "../figure/late";
import { LAMPS, burn, lampNamed, type Lamp } from "./lamp";

/**
 * The light of one frame. The stage asks this style for a page of its own before it draws anything (ArtStyle.page): that is
 * where the light is worked out, once, and everything drawn afterwards (the cloth, the floor, the edges of the people, their
 * long shadows, the dark round it all) goes by the same lamp. All numbers are px of the 1080 x 1920 picture.
 */
export type Shine = LightNow & {
  /** a night without its moon: no disc, a dark sky */ moonless?: true;
  lamp: Lamp;
  /** the light that matters now: the lamp, or what goes past with a light of its own */ lx: number; ly: number; /** the lamp itself, where it hangs */ hx: number; hy: number; /** something goes past with its lights on, 0..1 */ pass: number;
  /** the middle of the light behind the people: between the lamp and whoever matters now, the speaker most */ gx: number; gy: number; gr: number;
  mask: NonNullable<LightPlan["mask"]>; inside: boolean; sec: number; at: number;
  /** the line where the wall or the sky ends */ foot: number;
  /** the box of the people whose heads have to stand before light */ box: { x0: number; y0: number; x1: number; y1: number };
  shades: (Shade & { u: number })[]; speaker?: string;
  /** from the picture to the coordinates `page` is drawn in; null when not known */ back: string | null;
  /** what the light is doing now, by the name the plan has for it */ doing: Set<string>;
  seed: number;
  /** from the picture to the coordinates of the ground's own layer */ bed: string | null;
  /** who stands where, for what is drawn under everybody */ stand: { who: string; x: number; y: number; face: number; tall: number }[]; /** who is drawn first in this picture (people.tsx) */ first?: string; /** one name for this picture, for the shapes that are drawn twice */ key: string;
};
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, u: number) => a + (b - a) * u, f1 = (v: number) => v.toFixed(1), f4 = (v: number) => v.toFixed(4);
/**
 * The stage also asks for other frames of a scene while it looks for a place for a bubble. So the last few answers are kept, and
 * whoever draws says which frame it is: of two pictures at a cut, each is drawn whole before the other one begins, so the newest answer is the right one.
 */
let now: Shine | null = null, count = 0;
const last: { g: number; s: Shine }[] = [], byPlan = new WeakMap<object, Shine>();
const take = (s: Shine | null | undefined): Shine | null => { if (s) { now = s; burn(s.lamp); } return now; };
/** the light of the picture that is being drawn; `g`: its frame in the reel */
export const shine = (g?: number): Shine | null => (g === undefined ? now : take(last.find((q) => q.g === g)?.s));
/** the same by the shot's own light plan, as the stage hands it back */
export const shineOf = (own: unknown): Shine | null => (own && typeof own === "object" ? take(byPlan.get(own)) : now);

/** no plan: a lamp that stands a little to one side and comes slowly nearer */
const PLAIN = (lamp: string, seed: number): LightPlan => ({ lamp, x: seed % 2 ? 0.28 : 0.72, y: 0.22, r: 0.65, k: 0.92, moves: [{ t: 0.05, d: 0.9, kind: "approach", y: 0.3 }] });

export function light(sf: ShotFrame, dur: number, fps: number, own: unknown): Shine {
  const { pl, faces } = sf, sec = dur / fps, inside = sf.p2.place ? !sf.p2.place.outdoor : pl.plan.place !== "outdoor", seed = Math.abs(pl.seed | 0), night = pl.dark, word = (own as LightPlan | null)?.lamp, plan = (own as LightPlan | null) ?? PLAIN(night ? (inside ? "oil" : "moon") : inside ? "oil" : "day", seed);
  const hour = pl.timeOfDay ?? sf.p2.place?.mods.hour, dawn = word === "ember" && !night && typeof hour === "number" && hour < 11 && hour > 3, l = lightAt(plan, pl.shotT, seed, sec), at = pl.shotT * sec, pass = plan.moves.find((m) => m.kind === "pass" && pl.shotT >= m.t && pl.shotT < m.t + m.d), h = pass ? lightAt({ ...plan, moves: plan.moves.filter((m) => m !== pass) }, pl.shotT, seed, sec) : l;
  // a flame is never still, and no lamp stands quite still either
  const flame = /^(?:oil|den|ember)$/.test(plan.lamp) ? 0.012 : 0, x = l.x + Math.sin(at * 0.9 + seed) * 0.012 + Math.sin(at * 7.3) * flame * 0.3, y = l.y + Math.sin(at * 0.7 + seed * 2) * 0.008, lx = x * W, ly = y * H;
  const lamp = dawn ? LAMPS.dawn : lampNamed(plan.lamp === "oil" && night && inside ? "den" : plan.lamp) ?? LAMPS.oil, seen = faces.filter((f) => f.x > -f.r && f.x < W + f.r && f.y > -f.r && f.y < H), sp = pl.speaker?.who;
  let sx = 0, sy = 0, n = 0; for (const f of seen) { const w = f.who === sp ? 3 : 1; sx += f.x * w; sy += f.y * w; n += w; }
  const box = seen.length ? { x0: Math.min(...seen.map((f) => f.x - f.r * 2.6)), y0: Math.min(...seen.map((f) => f.y - f.r * 2.4)), x1: Math.max(...seen.map((f) => f.x + f.r * 2.6)), y1: Math.max(...seen.map((f) => f.y + f.r * 9)) } : { x0: 300, y0: 480, x1: 780, y1: 1200 };
  const mx = n ? sx / n : W / 2, my = n ? sy / n : 760, gx = mix(clamp(pass ? h.x * W : lx, -100, W + 100), mx, 0.5), gy = mix(clamp(pass ? h.y * H : ly, 0, 1300), my, 0.55), gr = Math.max(560, h.r * H * 1.12, Math.hypot(box.x1 - box.x0, box.y1 - box.y0) * 0.5);
  const doing = new Set(plan.moves.filter((m) => pl.shotT >= m.t && pl.shotT < m.t + m.d).map((m) => m.kind as string));
  const out: Shine = { ...l, ...(pass ? { r: h.r, k: Math.max(h.k, 0.9) } : {}), x, y, lamp, lx, ly, hx: x * W + (h.x - l.x) * W, hy: y * H + (h.y - l.y) * H, pass: pass ? Math.sin(Math.PI * clamp((pl.shotT - pass.t) / pass.d)) : 0, gx, gy, gr, mask: plan.mask ?? "none", inside, ...(sf.p2.place?.mods.air === "moonless" && !inside ? { moonless: true } : {}), sec, at, ...frameOf(sf), box, speaker: pl.talking ? sp : undefined, doing, seed, key: `ls${(count = (count + 1) % 100000)}`, stand: pl.actors.map((a) => ({ who: a.who, x: a.x, y: a.y, face: a.face, tall: a.at ? Math.max(60, -a.at.box.t) : 600 })), shades: (plan.shades ?? []).filter((q) => pl.shotT >= q.t && pl.shotT < q.t + q.d).map((q) => ({ ...q, u: clamp((pl.shotT - q.t) / Math.max(0.01, q.d)) })) };
last.unshift({ g: pl.g, s: out }); if (last.length > 24) last.pop(); if (own && typeof own === "object") byPlan.set(own, out); take(out); return out;
}
/** where the ground begins in this picture, and the way back from the picture to the coordinates of a page (lens2d.tsx cardSet and shellSet put it there) */
function frameOf(sf: ShotFrame): { foot: number; back: string | null; bed: string | null } {
  const cam = sf.solved?.cam; if (!cam) return { foot: FLOOR, back: null, bed: null };
  try {
    if (cam.kind === "crop") return { foot: FLOOR * cam.s + cam.ty, back: `scale(${f4(1 / cam.s)}) translate(${f1(-cam.tx)} ${f1(-cam.ty)})`, bed: null };
    const kit = lensKit(), m = (/matrix\(([^)]+)\)/.exec(kit.planeOf(cam, W / 2, FLOOR, kit.WALL_D, { cards: true }))?.[1] ?? "").split(" ").map(Number); if (m.length < 6 || !m.every(Number.isFinite)) return { foot: FLOOR, back: null, bed: null };
    const [k, , , , e, f] = m, wall = f + k * FLOOR; if (!sf.p2.place) { const q = k * 1.5, tx = e + k * (W / 2 - 1.5 * W / 2), ty = f + k * (FLOOR - 1.5 * FLOOR); return { foot: wall, back: `scale(${f4(1 / q)}) translate(${f1(-tx)} ${f1(-ty)})`, bed: null }; }
    const out = sf.p2.place.outdoor, base = Math.min(kit.horizonOf(cam) + (cam.f * cam.eye[1]) / Math.max(95, cam.eye[1] * 14), wall), top = Math.max(1, base / FLOOR);
    const gy = out ? base : wall, gk = Math.max(k, (H + 60 - gy) / (H + 60 - FLOOR)), kk = Math.max(1, k), bx = W / 2 + clamp(e + k * (W / 2) - W / 2, -(kk * 900 - W / 2), kk * 900 - W / 2);
    return { foot: gy, bed: `translate(${W / 2} ${FLOOR}) scale(${f4(1 / kk)} ${f4(1 / gk)}) translate(${f1(-bx)} ${f1(-gy)})`, back: `translate(${W / 2} 0) scale(${f4(1 / top)}) translate(${-W / 2} ${f1(-(base - FLOOR * top))})` };
  } catch { return { foot: FLOOR, back: null, bed: null }; }
}
