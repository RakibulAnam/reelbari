import type { Thing, ThingPart } from "../schema";
import { mix as mixHex } from "../stage2d/draw";
import { propFor } from "./plan";
import { planToThing } from "./thing";

/**
 * WHAT IS ON A SURFACE: a photo, a painting, a child's drawing, a map, chalk marks, writing, a stain, a sewn-on patch,
 * the picture on a TV. A picture is said as data (what is in it, who, where) and made here into ordinary parts of a
 * thing, so each style draws it with its own hand, flat or in the round, and the story's own people are in it as they
 * look on the stage: their skin, hair, beard, spectacles and clothes. Pure; never throws on odd input.
 */
export const PICTURE_KINDS = ["photo", "painting", "drawing", "map", "worldmap", "chalk", "writing", "stain", "screen", "patch", "prints"] as const;
export type PictureKind = (typeof PICTURE_KINDS)[number];
/** how somebody of the story looks, as far as a small picture needs it */
export type PicLook = { skin: string; hair: string; hairStyle: string; top: string; bottom: string; long?: boolean; glasses?: boolean; beard?: string; hat?: string; hatColor?: string; /** an animal's ears */ ears?: string; tall?: number };
export type PicItem = {
  /** what it is: "person" or a word (palm tree, pond, door, bench, boat, sun, house, bag…) */
  what: string;
  /** a person of the story, by id */ who?: string;
  /** their looks, put in from the cast */ look?: PicLook;
  /** 0..1 across, 0..1 down (its foot), its height as a share of the picture's */
  x?: number; y?: number; size?: number; color?: string;
  young?: boolean; old?: boolean; female?: boolean; /** what they hold */ holds?: string; holdsColor?: string; pose?: "stand" | "sit" | "wave";
};
export type PictureSpec = { kind: PictureKind; items: PicItem[]; text?: string; paper?: string; color?: string; faded?: boolean; frame?: string | null; indoors?: { wall?: string; floor?: string }; /** what is on the back of the sheet */ back?: string; wrapped?: string };

type P = ThingPart;
export const pt = (shape: string, x: number, y: number, w: number, h: number, color: string, more: Partial<P> = {}): P => ({ shape, role: "detail", x, y, w, h, rot: 0, color, opacity: 1, ...more }) as P;
const hex = (c: string | undefined, d: string) => (typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c) ? c : d);
/** how deep a flat piece is where things have a body: thin, a sheet and not a slab */
const FLAT = { thick: 1.6 };
const flat = (shape: string, x: number, y: number, w: number, h: number, c: string, more: Partial<P> = {}) => pt(shape, x, y, w, h, c, { ...FLAT, ...more });

/** a small person, their foot at (x, y), `H` tall */
export function mini(l: PicLook, x: number, y: number, H: number, o: Pick<PicItem, "young" | "pose" | "holds" | "holdsColor"> = {}): P[] {
  const sit = o.pose === "sit", heads = o.young ? 2.9 : 3.7, U = H / heads, hy = y - H + U / 2, body = y - H + U * 0.92, leg = o.young ? H * 0.24 : H * 0.3, waist = y - leg, w = U * (o.young ? 0.8 : 0.92), out: P[] = [];
  // hair that falls behind, or a bun, before the head
  if (/long|braid|pony/.test(l.hairStyle)) out.push(flat("round", x, hy + U * 0.34, U * 1.02, U * 1.3, l.hair, { round: 0.6 })); else if (/bun/.test(l.hairStyle)) out.push(flat("ellipse", x, hy - U * 0.58, U * 0.52, U * 0.46, l.hair));
  if (l.ears) { const pointy = /point|tri/.test(l.ears); for (const s of [-1, 1]) out.push(flat(pointy ? "triangle" : "ellipse", x + s * U * 0.36, hy - U * 0.46, U * 0.36, U * 0.44, l.skin, { rot: s * 16 })); }
  if (l.long) out.push(flat("trapezoid", x, (body + y) / 2 + U * 0.1, w * 1.6, y - body, l.bottom, { taper: 0.55, round: 0.15 }));
  else for (const s of [-1, 1]) out.push(flat("round", x + s * w * 0.26 + (sit ? s * w * 0.06 : 0), y - leg / 2, w * 0.36, leg * 1.08, l.bottom, { round: 0.4 }));
  const arm = (s: number, up: boolean) => flat("round", x + s * w * (up ? 0.72 : 0.6), up ? body + U * 0.02 : (body + waist) / 2, w * 0.26, (waist - body) * (up ? 0.95 : 0.98), l.top, { round: 0.9, rot: s * (up ? 38 : -14) });
  out.push(arm(-1, false), arm(1, o.pose === "wave"));
  out.push(flat("round", x, (body + waist) / 2 + U * 0.05, w, waist - body + U * 0.12, l.top, { round: 0.45 }));
  out.push(flat("ellipse", x, hy, U * 0.88, U, l.skin));
  if (l.beard) out.push(flat("dome", x, hy + U * 0.34, U * 0.7, U * 0.4, l.beard, { rot: 180 }));
  if (l.hat) out.push(flat("dome", x, hy - U * 0.36, U * 0.94, U * 0.42, hex(l.hatColor, "#f4efe2")));
  else if (!/bald|none/.test(l.hairStyle)) out.push(flat("dome", x, hy - U * 0.27, U * 0.98, U * 0.52, l.hair)); else if (l.hairStyle !== "none") for (const s of [-1, 1]) out.push(flat("ellipse", x + s * U * 0.42, hy - U * 0.02, U * 0.2, U * 0.36, l.hair));
  for (const s of [-1, 1]) out.push(flat("ellipse", x + s * U * 0.19, hy + U * 0.03, U * 0.13, U * 0.16, "#1f1612"));
  if (l.glasses) for (const s of [-1, 1]) out.push(pt("ring", x + s * U * 0.2, hy + U * 0.03, U * 0.36, U * 0.34, "#23222b", { thick: Math.max(0.5, U * 0.05) }));
  out.push(pt("arc", x, hy + U * 0.26, U * 0.3, U * 0.09, "#7a2f22", { thick: Math.max(0.6, U * 0.07) }));
  if (o.holds) out.push(...item({ what: o.holds, color: o.holdsColor }, x + w * 0.72, waist + U * 0.55, U * 0.85, false));
  return out;
}

const some = (re: RegExp, s: string) => re.test(s.toLowerCase());
/** one thing of a picture, its foot at (x, y), `h` tall. A word nobody listed is the prop library's own drawing, small. */
export function item(q: PicItem, x: number, y: number, h: number, crayon: boolean): P[] {
  const s = q.what.toLowerCase(), c = (d: string) => hex(q.color, d), line = crayon ? { ...FLAT } : FLAT;
  if (some(/palm|coconut|তাল|নারকেল|খেজুর/, s)) return [flat("round", x, y - h * 0.36, h * 0.1, h * 0.74, "#8a5a34", { round: 0.5, rot: 4 }), ...[-72, -30, 12, 54, 96].map((r, i) => { const a = ((r - 102) * Math.PI) / 180; return flat("lens", x + h * 0.03 + Math.cos(a) * h * 0.2, y - h * 0.75 + Math.sin(a) * h * 0.15, h * 0.44, h * 0.15, i % 2 ? "#3f8f4a" : "#57a95a", { rot: r - 102 }); }), flat("ellipse", x + h * 0.05, y - h * 0.68, h * 0.1, h * 0.1, "#b5702f")];
  if (some(/pond|lake|পুকুর|দিঘি|pool/, s)) return [flat("ellipse", x, y - h * 0.24, h * 1.7, h * 0.5, c("#4aa8e0"), line), pt("arc", x - h * 0.3, y - h * 0.26, h * 0.36, h * 0.07, "#d8f0fb", { thick: Math.max(0.8, h * 0.04) }), pt("arc", x + h * 0.32, y - h * 0.18, h * 0.36, h * 0.07, "#d8f0fb", { thick: Math.max(0.8, h * 0.04) })];
  if (some(/river|নদী|sea\b|সাগর/, s)) return [flat("rect", 50, y - h * 0.2, 60, h * 0.4, c("#4aa8e0")), pt("arc", x, y - h * 0.22, h * 0.6, h * 0.07, "#d8f0fb", { thick: Math.max(0.8, h * 0.04) })];
  if (some(/door|দরজা/, s)) return [flat("rect", x, y - h / 2, h * 0.52, h, mixHex(c("#c8382c"), "#241410", 0.45)), flat("rect", x, y - h * 0.48, h * 0.42, h * 0.92, c("#c8382c")), flat("ellipse", x + h * 0.14, y - h * 0.46, h * 0.07, h * 0.07, "#f2c64a")];
  if (some(/house|home|hut|ঘর|বাড়ি|বাড়ি|কুঁড়ে/, s)) return [flat("rect", x, y - h * 0.3, h * 0.9, h * 0.6, c("#e8c48a")), flat("triangle", x, y - h * 0.76, h * 1.16, h * 0.42, "#c8382c"), flat("rect", x, y - h * 0.2, h * 0.2, h * 0.4, "#7a4a28")];
  if (some(/\bsun\b|সূর্য/, s)) return [flat("star", x, y - h / 2, h, h, "#f7b52c"), flat("ellipse", x, y - h / 2, h * 0.62, h * 0.62, "#ffd84a")];
  if (some(/moon|চাঁদ/, s)) return [flat("moon", x, y - h / 2, h * 0.7, h, "#fff0b8")];
  if (some(/cloud|মেঘ/, s)) return [flat("ellipse", x - h * 0.3, y - h * 0.4, h * 0.8, h * 0.6, "#ffffff"), flat("ellipse", x + h * 0.3, y - h * 0.5, h * 0.9, h * 0.8, "#ffffff")];
  if (some(/hill|mountain|পাহাড়|পাহাড়/, s)) return [flat("triangle", x, y - h / 2, h * 1.7, h, c("#6f9a78"), { round: 0.3 }), flat("triangle", x + h * 0.7, y - h * 0.36, h * 1.2, h * 0.72, "#87ae86", { round: 0.3 })];
  if (some(/tree|গাছ/, s)) return [flat("round", x, y - h * 0.22, h * 0.13, h * 0.46, "#8a5a34", { round: 0.3 }), flat("blob", x, y - h * 0.66, h * 0.72, h * 0.7, c("#4f9a55"))];
  if (some(/flower|ফুল/, s)) return [flat("rect", x, y - h * 0.3, h * 0.06, h * 0.6, "#4f9a55"), ...[0, 72, 144, 216, 288].map((r) => { const a = (r * Math.PI) / 180; return flat("ellipse", x + Math.sin(a) * h * 0.16, y - h * 0.72 - Math.cos(a) * h * 0.16, h * 0.22, h * 0.22, c("#e2557a")); }), flat("ellipse", x, y - h * 0.72, h * 0.18, h * 0.18, "#f2c64a")];
  if (some(/boat|নৌকা/, s)) return [flat("trapezoid", x, y - h * 0.14, h * 1.3, h * 0.28, c("#7c5233"), { rot: 180, taper: 0.6 }), flat("rect", x, y - h * 0.55, h * 0.05, h * 0.6, "#5c3a20"), flat("triangle", x + h * 0.2, y - h * 0.6, h * 0.42, h * 0.5, "#f1e6c8")];
  if (some(/fish|মাছ|ইলিশ/, s)) return [flat("triangle", x - h * 0.72, y - h / 2, h * 0.62, h * 0.52, c("#f2c02c"), { rot: 90 }), flat("lens", x + h * 0.08, y - h / 2, h * 1.5, h * 0.8, c("#f2c02c")), flat("triangle", x + h * 0.02, y - h * 0.8, h * 0.4, h * 0.24, mixHex(c("#f2c02c"), "#a85a10", 0.35)), flat("ellipse", x + h * 0.52, y - h * 0.58, h * 0.14, h * 0.14, "#1f1612"), pt("arc", x + h * 0.18, y - h * 0.48, h * 0.1, h * 0.36, mixHex(c("#f2c02c"), "#a85a10", 0.5), { rot: 90, thick: Math.max(0.6, h * 0.05) })];
  if (some(/bird|পাখি/, s)) return [flat("ellipse", x, y - h * 0.4, h * 0.9, h * 0.6, c("#3f7fbf")), flat("ellipse", x + h * 0.4, y - h * 0.72, h * 0.44, h * 0.42, c("#3f7fbf")), flat("triangle", x + h * 0.7, y - h * 0.7, h * 0.18, h * 0.24, "#f2a02c", { rot: 90 }), flat("ellipse", x + h * 0.46, y - h * 0.76, h * 0.09, h * 0.09, "#1f1612")];
  if (some(/bench|বেঞ্চ/, s)) return [flat("rect", x, y - h * 0.86, h * 2.1, h * 0.26, c("#a9713f")), flat("rect", x, y - h * 0.5, h * 2.1, h * 0.2, mixHex(c("#a9713f"), "#ffffff", 0.14)), ...[-1, 1].map((k) => flat("rect", x + k * h * 0.86, y - h * 0.22, h * 0.14, h * 0.46, "#7a4a28"))];
  if (some(/chair|sofa|চেয়ার|সোফা/, s)) return [flat("round", x, y - h * 0.62, h * 1.0, h * 0.76, c("#a8443c"), { round: 0.3 }), flat("round", x, y - h * 0.28, h * 1.2, h * 0.36, mixHex(c("#a8443c"), "#ffffff", 0.16), { round: 0.4 })];
  if (some(/table|টেবিল/, s)) return [flat("rect", x, y - h * 0.9, h * 1.7, h * 0.18, c("#a9713f")), ...[-1, 1].map((k) => flat("rect", x + k * h * 0.66, y - h * 0.4, h * 0.13, h * 0.82, "#7a4a28"))];
  if (some(/\bbed\b|খাট|বিছানা/, s)) return [flat("rect", x, y - h * 0.3, h * 2.2, h * 0.34, "#7a4a28"), flat("round", x, y - h * 0.56, h * 2.1, h * 0.34, c("#4d7fb0"), { round: 0.4 }), flat("round", x - h * 0.74, y - h * 0.78, h * 0.6, h * 0.26, "#f4efe2", { round: 0.6 })];
  if (some(/window|জানালা/, s)) return [flat("rect", x, y - h / 2, h * 0.84, h, "#7a4a28"), flat("rect", x, y - h / 2, h * 0.66, h * 0.82, c("#9fd0ea")), flat("rect", x, y - h / 2, h * 0.07, h * 0.84, "#7a4a28")];
  if (some(/\btv\b|television|টিভি/, s)) return [flat("round", x, y - h / 2, h * 1.6, h, "#23242f", { round: 0.12 }), flat("rect", x, y - h / 2, h * 1.36, h * 0.78, c("#8fe3ff"))];
  if (some(/bag|ব্যাগ/, s)) return [pt("ring", x, y - h * 0.86, h * 0.44, h * 0.4, mixHex(c("#3f6fb5"), "#101020", 0.4), { thick: Math.max(0.6, h * 0.08) }), flat("round", x, y - h * 0.38, h * 0.98, h * 0.76, c("#3f6fb5"), { round: 0.3 }), flat("rect", x, y - h * 0.56, h * 0.98, h * 0.08, mixHex(c("#3f6fb5"), "#101020", 0.35))];
  if (some(/heart|হৃদয়/, s)) return [flat("heart", x, y - h / 2, h, h, c("#d8334a"))];
  if (some(/star|তারা/, s)) return [flat("star", x, y - h / 2, h, h, c("#f2c64a"))];
  if (some(/flag|পতাকা/, s)) return [flat("rect", x - h * 0.42, y - h / 2, h * 0.06, h, "#7a4a28"), flat("rect", x + h * 0.02, y - h * 0.74, h * 0.82, h * 0.5, "#0f7a4a"), flat("ellipse", x - h * 0.04, y - h * 0.74, h * 0.3, h * 0.3, "#d8263a")];
  // whatever else the words name, as the prop library draws it
  try { const plan = propFor(q.what, { seed: 7 }); if (plan.matched !== "fallback") { const parts = planToThing(plan).parts, k = h / 100; return parts.slice(0, 9).map((p) => ({ ...p, clip: undefined, x: x + (p.x - 50) * k, y: y + (p.y - 100) * k, w: p.w * k, h: p.h * k, ...(p.thick ? { thick: p.thick * k } : {}), ...(q.color && p.role === "body" ? { color: q.color } : {}) })); } } catch { /* no such prop */ }
  return [flat("ellipse", x, y - h / 2, h * 0.8, h, c("#c98a4a")), flat("ellipse", x - h * 0.1, y - h * 0.62, h * 0.3, h * 0.24, mixHex(c("#c98a4a"), "#ffffff", 0.35))];
}
/** nobody the story knows: a face of the right age */
const ANYONE = (q: PicItem): PicLook => ({ skin: "#b97a50", hair: q.old ? "#d8d4cc" : "#1f1612", hairStyle: q.female ? (q.old ? "bun" : "long") : "short", top: hex(q.color, q.female ? "#b8443c" : "#e9e2cf"), bottom: hex(q.color, q.female ? "#b8443c" : "#4a5f8a"), long: q.female && !q.young });

/** the box the picture itself fills, on the 100 x 100 canvas */
type Box = { x: number; y: number; w: number; h: number };
function scene(spec: PictureSpec, b: Box): P[] {
  const crayon = spec.kind === "drawing" || spec.kind === "map", out: P[] = [], fade = (c: string) => (spec.faded ? mixHex(c, "#d9c7a0", 0.28) : c), X = (u: number) => b.x + u * b.w, Y = (v: number) => b.y + v * b.h, people = spec.items.filter((q) => q.what === "person" || q.who), rest = spec.items.filter((q) => !(q.what === "person" || q.who));
  if (crayon) { /* (bare paper: a child draws on the sheet, not on a sky) */ }
  else if (spec.indoors) out.push(flat("rect", X(0.5), Y(0.5), b.w, b.h, hex(spec.indoors.wall, "#d9b98a")), flat("rect", X(0.5), Y(0.86), b.w, b.h * 0.28, hex(spec.indoors.floor, "#8a5a3c")));
  else out.push(flat("rect", X(0.5), Y(0.5), b.w, b.h, spec.kind === "photo" ? "#cfd8c8" : "#a8d3e8"), flat("rect", X(0.5), Y(0.84), b.w, b.h * 0.32, spec.kind === "photo" ? "#a8a878" : "#7fb36a"));
  const placed = rest.map((q, i) => ({ q, x: q.x ?? (rest.length === 1 ? (people.length ? 0.24 : 0.5) : 0.18 + (0.64 * i) / (rest.length - 1)), y: q.y ?? (/\bsun\b|moon|cloud|bird|সূর্য|চাঁদ|মেঘ|পাখি/.test(q.what) ? 0.3 : 0.86), s: q.size ?? (/palm|tree|house|তাল|গাছ|বাড়ি/.test(q.what) ? 0.62 : /door|দরজা/.test(q.what) ? 0.46 : /pond|পুকুর/.test(q.what) ? 0.34 : 0.28) }));
  for (const p of placed) out.push(...item(p.q, X(p.x), Y(p.y), b.h * p.s, crayon));
  people.forEach((q, i) => { const tall = (spec.kind === "photo" && people.length < 3 && !q.size ? 1.2 : 1) * (q.young ? 0.66 : 0.76) * (q.size ? q.size / 0.76 : people.length > 3 ? 0.8 : 1), at = q.x ?? (people.length === 1 ? 0.5 : 0.28 + (0.44 * i) / (people.length - 1)); out.push(...mini(q.look ?? ANYONE(q), X(at), Y(q.y ?? 0.95), b.h * tall, q)); });
  return out.map((p) => ({ ...p, color: fade(p.color) }));
}
/** the lands of the world, roughly: enough to be known for a map at a glance */
function world(b: Box, faded: boolean): P[] {
  const X = (u: number) => b.x + u * b.w, Y = (v: number) => b.y + v * b.h, f = (c: string) => (faded ? mixHex(c, "#cbbf9a", 0.42) : c), L = (s: string, x: number, y: number, w: number, h: number, c: string, more: Partial<P> = {}) => flat(s, X(x), Y(y), w * b.w, h * b.h, f(c), more);
  return [flat("rect", X(0.5), Y(0.5), b.w, b.h, faded ? "#a9c6c4" : "#6fb5d8"), ...[0.25, 0.5, 0.75].map((v) => flat("rect", X(0.5), Y(v), b.w, 0.7, mixHex(f("#6fb5d8"), "#ffffff", 0.35))), ...[0.25, 0.5, 0.75].map((u) => flat("rect", X(u), Y(0.5), 0.7, b.h, mixHex(f("#6fb5d8"), "#ffffff", 0.35))),
    L("ellipse", 0.36, 0.13, 0.1, 0.13, "#f1ede0"), L("trapezoid", 0.19, 0.27, 0.26, 0.24, "#e0a03c", { rot: 180, taper: 0.42, round: 0.5 }), L("triangle", 0.235, 0.45, 0.07, 0.16, "#e0a03c", { rot: 160, round: 0.4 }), L("drop", 0.315, 0.68, 0.13, 0.36, "#6fae58", { rot: 178 }),
    L("blob", 0.5, 0.25, 0.13, 0.17, "#c86a8a"), L("round", 0.515, 0.48, 0.14, 0.2, "#d8b23c", { round: 0.7 }), L("triangle", 0.545, 0.66, 0.11, 0.28, "#d8b23c", { rot: 180, round: 0.4 }), L("ellipse", 0.62, 0.7, 0.025, 0.1, "#d8b23c", { rot: 14 }),
    L("round", 0.73, 0.25, 0.4, 0.24, "#8fb85a", { round: 0.8 }), L("ellipse", 0.79, 0.37, 0.18, 0.16, "#d9694a"), L("triangle", 0.695, 0.45, 0.075, 0.17, "#e58a3c", { rot: 180, round: 0.3 }), L("ellipse", 0.735, 0.415, 0.02, 0.035, "#0f7a4a"), L("ellipse", 0.83, 0.55, 0.12, 0.05, "#6fae58", { rot: 12 }), L("ellipse", 0.93, 0.36, 0.025, 0.11, "#c86a8a", { rot: 24 }),
    L("round", 0.875, 0.72, 0.14, 0.16, "#c98a5a", { round: 0.8 }), L("round", 0.5, 0.955, 0.8, 0.06, "#f1ede0", { round: 1 })];
}
/** lines of at most 14 letters, words kept whole where they can be */
export function lines(text: string, most = 5): string[] { const out: string[] = []; for (const w of text.trim().split(/\s+/)) { const last = out[out.length - 1]; if (last !== undefined && [...`${last} ${w}`].length <= 14) out[out.length - 1] = `${last} ${w}`; else out.push([...w].slice(0, 14).join("")); } return out.slice(0, most); }
/** a hand's writing nobody has to read: lines of loops, the last one short */
const scrawl = (b: Box, color: string): P[] => [0, 1, 2, 3].flatMap((r) => { const y = b.y + b.h * (0.16 + r * 0.24), n = r === 3 ? 4 : 7; return Array.from({ length: n }, (_, i) => pt("line", b.x + b.w * (0.09 + i * 0.137), y + ((i * 5 + r * 3) % 3) - 1, b.w * (0.07 + ((i + r) % 3) * 0.02), 2, color, { thick: 2.2, rot: ((i * 7 + r * 5) % 5) * 7 - 14 })); });
const writing = (text: string, b: Box, color: string): P[] => { const l = lines(text), h = Math.min(b.h / Math.max(1, l.length), b.h * 0.42); return l.map((t, i) => pt("text", b.x + b.w / 2, b.y + b.h / 2 + (i - (l.length - 1) / 2) * h, b.w * 0.94, h * 0.72, color, { text: t })); };

/** the parts of a picture, and how it stands on its canvas (its own foot at y 100) */
export function pictureParts(spec: PictureSpec): { parts: P[]; wide: number; tall: number } {
  const ink = hex(spec.color, spec.kind === "chalk" ? "#f7f4ea" : "#2a2530"), body = { role: "body" as const };
  switch (spec.kind) {
    case "chalk": {
      // a child's height, year after year: one short stroke over the other, each a little higher and further on, with its tick
      if (spec.text) return { parts: writing(spec.text, { x: 6, y: 20, w: 88, h: 74 }, ink), wide: 92, tall: 80 };
      const n = 8; return { parts: Array.from({ length: n }, (_, i) => { const y = 95 - i * 12, x = 34 + i * 4.6, w = 30 + ((i * 7) % 9); return [pt("line", x, y, w, 3, ink, { thick: 3.4, rot: (i % 2 ? 3 : -3), ...(i ? {} : body) }), pt("line", x - w * 0.16, y + 2.4, w * 0.6, 2, ink, { thick: 1.6, opacity: 0.7, rot: (i % 2 ? 5 : -4) }), pt("line", x + w * 0.5, y, 2.6, 6.5, ink, { thick: 2.4, rot: 8 })]; }).flat(), wide: 70, tall: 96 };
    }
    case "writing": return { parts: [...(spec.paper ? [flat("rect", 50, 64, 94, 68, spec.paper, body)] : []), ...(spec.text ? writing(spec.text, { x: 6, y: 32, w: 88, h: 64 }, ink) : scrawl({ x: 6, y: 32, w: 88, h: 64 }, ink))], wide: 94, tall: 68 };
    case "stain": { const c = hex(spec.color, "#7a4a24"); return { parts: [flat("blob", 48, 62, 66, 56, c, { ...body, opacity: 0.8 }), flat("blob", 46, 60, 48, 38, mixHex(c, "#1a0e06", 0.22), { opacity: 0.8 }), flat("ellipse", 86, 42, 12, 10, c, { opacity: 0.8 }), flat("ellipse", 80, 88, 9, 8, c, { opacity: 0.8 }), flat("ellipse", 12, 84, 10, 8, c, { opacity: 0.8 })], wide: 84, tall: 60 }; }
    // a pair of shoes stood here: the sole and the heel of each, turned out a little
    case "prints": { const c = hex(spec.color, "#4a3a2c"); return { parts: [-1, 1].flatMap((s) => [flat("ellipse", 50 + s * 21, 84, 27, 16, c, { rot: s * -14, ...(s < 0 ? body : {}) }), flat("ellipse", 50 + s * 16, 95, 15, 8, c, { rot: s * -14 }), pt("line", 50 + s * 22, 82, 18, 2, mixHex(c, "#ffffff", 0.35), { thick: 1.4 }), pt("line", 50 + s * 20, 86.5, 16, 2, mixHex(c, "#ffffff", 0.35), { thick: 1.4 })]), wide: 72, tall: 24 }; }
    case "patch": { const c = hex(spec.color, "#f2ead2"); return { parts: [flat("round", 50, 60, 84, 72, c, { ...body, round: 0.3 }), ...spec.items.slice(0, 2).flatMap((q) => item(q, 50, 84, 48, true))], wide: 84, tall: 72 }; }
    case "worldmap": { const b = { x: 3, y: 34, w: 94, h: 60 }; return { parts: [flat("rect", 50, 64, 98, 66, "#efe4c4", body), ...world(b, !!spec.faded), flat("rect", 50, 31.5, 100, 3.4, "#7a4a28"), flat("rect", 50, 96.5, 100, 3.4, "#7a4a28")], wide: 100, tall: 70 }; }
    case "drawing": case "map": {
      const paper = hex(spec.paper, "#f6efdb"), b = { x: 10, y: 34, w: 80, h: 58 };
      return { parts: [flat("rect", 50, 64, 94, 70, paper, body), pt("line", 50, 64, 0.8, 66, mixHex(paper, "#8a7a50", 0.4), { thick: 0.9 }), pt("line", 50, 64, 90, 0.8, mixHex(paper, "#8a7a50", 0.4), { thick: 0.9 }), ...(spec.kind === "map" && spec.items.length > 1 ? [18, 30, 42, 54, 66].map((x, i) => pt("line", x + 8, 88 - i * 0.6 - (i % 2) * 3, 6, 2, "#c8382c", { thick: 1.8, rot: i % 2 ? 24 : -18 })) : []), ...scene(spec, b), ...(spec.text ? writing(spec.text, { x: 12, y: 32, w: 76, h: 14 }, ink) : [])], wide: 94, tall: 70 };
    }
    case "screen": { const b = { x: 0, y: 42.2, w: 100, h: 57.8 }; return { parts: [flat("rect", 50, 71.1, 100, 57.8, "#23242f", body), ...scene(spec, b)], wide: 100, tall: 58 }; }
    default: {
      const wood = hex(spec.frame ?? undefined, spec.kind === "photo" ? "#5c3a20" : "#a9772f"), b = { x: 8, y: 32, w: 84, h: 60 };
      return { parts: [flat("rect", 50, 62, 98, 74, wood, { ...body, thick: 5 }), flat("rect", 50, 62, 89, 65, spec.kind === "photo" ? "#f1e9d6" : mixHex(wood, "#ffe9b0", 0.4), { thick: 2 }), ...scene(spec, b)], wide: 98, tall: 74 };
    }
  }
}
const WRAP = "#d9cfb4";
/** old newspaper round it, tied with string: torn off when the thing is opened */
const wrapping = (color: string): P[] => { const m = { move: { k: "peel" as const, x: 50, y: 62, by: "open" as const } } as Partial<P>, ink = mixHex(color, "#3a3428", 0.45); return [flat("rect", 50, 62, 100, 77, color, { thick: 5, ...m }), ...[36, 44, 52, 74, 82, 90].flatMap((y, i) => [pt("line", 26, y, 34 - (i % 3) * 5, 1.4, ink, { thick: 1.6, ...m }), pt("line", 74, y, 36 - (i % 2) * 8, 1.4, ink, { thick: 1.6, ...m })]), pt("line", 50, 63, 100, 2, "#a5643a", { thick: 2.6, ...m }), pt("line", 50, 62, 2, 77, "#a5643a", { thick: 2.6, ...m }), flat("ellipse", 45, 60, 9, 6, "#a5643a", { rot: 24, ...m }), flat("ellipse", 55, 60, 9, 6, "#a5643a", { rot: -24, ...m })]; };
/** the parts a thing may have on the way to the page */
export const MOST_PARTS = 72;
/** a picture as a thing: what is on it, its back, and the paper it is wrapped in */
export function pictureThing(th: Thing, spec: PictureSpec): Thing {
  const { parts } = pictureParts(spec), paper = hex(spec.paper, "#f6efdb");
  const back = spec.back !== undefined ? [flat("rect", 50, 64, 94, 70, mixHex(paper, "#c9b98a", 0.16), { move: { k: "show", x: 50, y: 64, by: "side" } } as Partial<P>), ...(spec.back ? writing(spec.back, { x: 10, y: 34, w: 80, h: 58 }, "#3f4f8a") : scrawl({ x: 10, y: 34, w: 80, h: 58 }, "#c8442c")).map((p) => ({ ...p, move: { k: "show" as const, x: 50, y: 64, by: "side" as const } }) as P)] : [];
  const over = spec.wrapped !== undefined ? wrapping(hex(spec.wrapped, WRAP)) : [];
  return { ...th, prop: undefined, repeat: undefined, picture: spec, parts: [...parts.slice(0, MOST_PARTS - back.length - over.length), ...back, ...over] } as Thing;
}
/** what is on something else (a bag's patch, a sticker, a stain on a shirt): the picture's parts laid in a box of it */
export function decal(spec: PictureSpec, at: { x: number; y: number; w: number }): P[] {
  const { parts, wide, tall } = pictureParts(spec), k = at.w / wide, y0 = spec.kind === "patch" ? 60 : 100 - tall / 2, seam = spec.kind === "patch" ? Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return pt("line", 50 + Math.cos(a) * 37, 60 + Math.sin(a) * 31, 7, 2, "#a8442c", { thick: 1.8, rot: (a * 180) / Math.PI + 90 }); }) : [];
  return [...parts, ...seam].map((p) => ({ ...p, role: "detail", x: at.x + (p.x - 50) * k, y: at.y + (p.y - y0) * k, w: Math.max(0.5, p.w * k), h: Math.max(0.5, p.h * k), ...(p.thick ? { thick: Math.max(0.5, p.thick * k) } : {}) }) as P);
}
/** a TV that is on and has nothing of the story to show: a boat on a river under the sun, never an empty glass */
export const TV_SHOW: Thing = pictureThing({ id: "tvshow", what: "what is on TV", height: 0.5, motion: "still", seeThrough: 0, glow: null, voice: "", parts: [] } as unknown as Thing, { kind: "screen", items: [{ what: "hill", x: 0.72, y: 0.7, size: 0.44 }, { what: "sun", x: 0.24, y: 0.4, size: 0.26 }, { what: "river", y: 1 , size: 0.6 }, { what: "boat", x: 0.42, y: 0.88, size: 0.36 }] });
