import { blob, ellD, ellipse, f, flame, line, mix, poly, shade, type Pt } from "./geom";
import type { Hint, Prim, PropState, StateKey } from "./types";
import { rand } from "../stage/seed";

/**
 * STATES as parameters (05 §10b: "about 14 state primitives cover >95 % of the state needs"). A builder handles
 * the states that change its shape (a lid opens, a fill level drops, a hood folds); this file lays the states every
 * prop shares over any plan: old and worn, new, dirty, wet, broken, burning, steaming, spilled, wrapped, glowing.
 * Overlays are seeded from the plan's seed, so a crack runs the same way every frame and every render.
 *
 * Also here: reading a state from loose input (an object, "open, broken", Bangla words) without ever throwing.
 */

// ───────────── reading ─────────────
const WORDS: [RegExp, Partial<PropState>][] = [
  [/\b(open|opened|unlocked)\b|খোলা/i, { open: 1 }],
  [/\b(closed|shut|locked)\b|বন্ধ/i, { open: 0 }],
  [/\b(switched on|turned on|running|moving|playing|ringing|spinning)\b|চালু|চলন্ত|চলছে/i, { on: true }],
  [/\b(switched off|turned off|dead|stopped)\b/i, { on: false }],
  [/\b(full|filled|loaded)\b|ভরা|ভর্তি/i, { fill: 1 }],
  [/\bempty\b|খালি/i, { fill: 0 }],
  [/\bhalf\b|অর্ধেক|আধা/i, { fill: 0.5 }],
  [/\b(broken|cracked|smashed|shattered)\b|ভাঙা|ভাঙ্গা|ফাটা/i, { broken: true }],
  [/\b(burning|on fire|ablaze|flaming)\b|জ্বলন্ত|আগুন/i, { burning: true }],
  [/\b(wet|soaked|dripping|drenched)\b|ভেজা|ভিজে/i, { wet: true }],
  [/\b(dirty|muddy|stained|filthy)\b|নোংরা|ময়লা|কাদা/i, { dirty: true }],
  [/\b(old|worn|rusty|rusted|ancient|faded|shabby)\b|পুরনো|পুরোনো|পুরাতন|জং/i, { wear: 0.85 }],
  [/\b(new|brand new|shiny|fresh)\b|নতুন|ঝকঝকে/i, { wear: 0 }],
  [/\b(unlit|blown out|put out)\b|নেভানো|নিভে/i, { lit: false }],
  [/\b(lit|lighted|glowing lamp|alight)\b|জ্বালানো|জ্বলছে/i, { lit: true }],
  [/\b(steaming|hot)\b|গরম|ধোঁয়া ওঠা/i, { steaming: true }],
  [/\b(spilled|spilt|tipped over|knocked over|overturned)\b|উল্টে|পড়ে গেছে|ছলকে/i, { spilled: true }],
  [/\b(folded|rolled up)\b|ভাঁজ|গোটানো/i, { folded: true }],
  [/\b(eaten|half eaten|leftover)\b|এঁটো|খাওয়া/i, { eaten: true }],
  [/\b(wrapped|gift wrapped)\b|মোড়ানো|মোড়া/i, { wrapped: true }],
  [/\b(magic|magical|glowing|enchanted)\b|জাদু|জাদুর/i, { glowing: true }],
];
/** bare words only an explicit state list may use ("on", "off"), never a name ("a cup on the table") */
const BARE: [RegExp, Partial<PropState>][] = [[/^\s*on\s*$/i, { on: true }], [/^\s*off\s*$/i, { on: false }], [/^\s*lit\s*$/i, { lit: true }]];

export function stateFromWords(text: unknown, bare = false): PropState {
  if (typeof text !== "string" || !text.trim()) return {};
  const out: PropState = {};
  for (const [re, s] of WORDS) if (re.test(text)) Object.assign(out, s);
  if (bare) for (const part of text.split(/[,;|]/)) for (const [re, s] of BARE) if (re.test(part)) Object.assign(out, s);
  return out;
}
const num01 = (v: unknown): number | undefined => { const n = typeof v === "string" ? parseFloat(v) : v; return typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : undefined; };
const bool = (v: unknown): boolean | undefined => (v === true || v === "true" || v === 1 || v === "yes" ? true : v === false || v === "false" || v === 0 || v === "no" ? false : undefined);

/** A state from anything: an object (unknown keys dropped), a string of words, or a list of words. */
export function readState(raw: unknown): PropState {
  if (typeof raw === "string") return stateFromWords(raw, true);
  if (Array.isArray(raw)) return stateFromWords(raw.filter((x) => typeof x === "string").join(", "), true);
  if (!raw || typeof raw !== "object") return {};
  const o = raw as Record<string, unknown>, out: PropState = {};
  for (const k of ["open", "fill", "wear"] as const) { const v = o[k] === true ? 1 : o[k] === false ? 0 : num01(o[k]); if (v !== undefined) out[k] = v; }
  for (const k of ["on", "lit", "broken", "burning", "wet", "dirty", "steaming", "spilled", "folded", "eaten", "wrapped", "glowing"] as const) { const v = bool(o[k]); if (v !== undefined) out[k] = v; }
  // a few friendly synonyms
  if (out.wear === undefined && bool(o.old)) out.wear = 0.85;
  if (out.wear === undefined && bool(o.new)) out.wear = 0;
  if (out.open === undefined && bool(o.closed)) out.open = 0;
  if (out.fill === undefined && bool(o.empty)) out.fill = 0;
  if (out.fill === undefined && bool(o.full)) out.fill = 1;
  if (out.on === undefined && bool(o.moving)) out.on = true;
  return out;
}
/** Keeps only the states this prop can show; the rest become notes. */
export function allowState(s: PropState, allowed: readonly StateKey[], id: string, notes: string[]): PropState {
  const out: PropState = {};
  for (const [k, v] of Object.entries(s) as [StateKey, unknown][]) {
    if (v === undefined) continue;
    if (allowed.includes(k)) (out as Record<string, unknown>)[k] = v;
    else notes.push(`prop ${id}: state "${k}" does not apply and was ignored`);
  }
  return out;
}

// ───────────── overlays ─────────────
type Box = { x0: number; y0: number; x1: number; y1: number };
const BODY_ROLES = new Set(["body", "wood", "metal", "cloth", "paper", "glass", "screen", "blade"]);
const boxOf = (h: Hint): Box => ({ x0: h.cx - h.w / 2, y0: h.cy - h.h / 2, x1: h.cx + h.w / 2, y1: h.cy + h.h / 2 });
/** the main body: the biggest body mark (its outline clips stains and cracks) */
export function mainBody(prims: Prim[]): Prim | undefined {
  let best: Prim | undefined, area = 0;
  for (const p of prims) if (p.fill && p.hint && p.d && BODY_ROLES.has(p.role ?? "body") && !p.glow && (p.op ?? 1) > 0.6) { const a = p.hint.w * p.hint.h; if (a > area) { area = a; best = p; } }
  return best;
}
const isPaint = (p: Prim) => !!p.fill && !p.glow && p.role !== "shadow" && p.role !== "glow" && p.role !== "flame" && p.role !== "text" && p.fill.startsWith("#");

export type Overlaid = { prims: Prim[]; under: Prim[]; tilt: number };

export function applyStates(prims: Prim[], s: PropState, o: { seed: number; id: string; w: number; h: number; foot: string; inside?: { x: number; y: number; w?: number } }): Overlaid {
  const r = (k: string) => rand(o.seed, `${o.id}.st.${k}`);
  let out = prims.slice();
  const under: Prim[] = [], over: Prim[] = [];
  let tilt = 0;
  const body = mainBody(out);
  const bb: Box = body?.hint ? boxOf(body.hint) : { x0: -o.w / 2, y0: -o.h, x1: o.w / 2, y1: 0 };
  const bw = bb.x1 - bb.x0, bh = bb.y1 - bb.y0, clip = body?.d;
  const spot = (k: string, col: string, size: number, op = 0.85): Prim => {
    const cx = bb.x0 + bw * (0.15 + 0.7 * r(`${k}x`)), cy = bb.y0 + bh * (0.15 + 0.7 * r(`${k}y`)), s2 = size * (0.6 + 0.8 * r(`${k}s`));
    const pts: Pt[] = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2, rr = s2 * (0.6 + 0.5 * r(`${k}p${i}`)); return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8]; });
    return { ...blob(pts, col, { role: "fx", ink: 0, op }), ...(clip ? { clip } : {}) };
  };

  // old and worn: faded paint, chips and rust spots, scratches; new: a glint
  if (s.wear !== undefined && s.wear > 0.35) {
    const k = s.wear;
    out = out.map((p) => (isPaint(p) && p.role !== "content" && p.role !== "liquid" ? { ...p, fill: mix(p.fill!, "#9a8a70", 0.28 * k) } : p));
    for (let i = 0; i < 3 + Math.round(k * 3); i++) over.push(spot(`w${i}`, i % 2 ? "#8a5a3a" : "#6a6050", Math.max(3, Math.min(bw, bh) * 0.07)));
    over.push({ ...line([[bb.x0 + bw * 0.2, bb.y0 + bh * 0.3], [bb.x0 + bw * 0.38, bb.y0 + bh * 0.42]], "#5a5040", Math.max(1.5, bw * 0.01)), role: "fx", ...(clip ? { clip } : {}) });
  } else if (s.wear !== undefined && s.wear < 0.1) {
    const cx = bb.x0 + bw * 0.25, cy = bb.y0 + bh * 0.25, g = Math.max(8, Math.min(bw, bh) * 0.2);
    over.push({ d: `M${f(cx)} ${f(cy - g)}L${f(cx + g * 0.25)} ${f(cy - g * 0.25)}L${f(cx + g)} ${f(cy)}L${f(cx + g * 0.25)} ${f(cy + g * 0.25)}L${f(cx)} ${f(cy + g)}L${f(cx - g * 0.25)} ${f(cy + g * 0.25)}L${f(cx - g)} ${f(cy)}L${f(cx - g * 0.25)} ${f(cy - g * 0.25)}Z`, fill: "#ffffff", role: "fx", ink: 0.4, fx: { k: "blink", cx, cy, speed: 4 } });
  }
  // dirty: blotches of mud and grime, splashes near the bottom
  if (s.dirty) {
    for (let i = 0; i < 5; i++) over.push(spot(`d${i}`, i % 2 ? "#7a5a3a" : "#5a5040", Math.max(4, Math.min(bw, bh) * 0.1), 0.8));
    for (let i = 0; i < 4; i++) over.push(ellipse(bb.x0 + bw * (0.1 + 0.25 * i + 0.1 * r(`ms${i}`)), bb.y1 - 3 - r(`my${i}`) * bh * 0.12, Math.max(2.5, bw * 0.025), Math.max(2, bw * 0.018), "#6a4a2a", { role: "fx", ink: 0 }));
  }
  // wet: darker, a shine streak, drips from the bottom edge and a puddle under a standing thing
  if (s.wet) {
    out = out.map((p) => (isPaint(p) ? { ...p, fill: shade(p.fill!, -0.12) } : p));
    over.push({ ...line([[bb.x0 + bw * 0.18, bb.y0 + bh * 0.2], [bb.x0 + bw * 0.14, bb.y0 + bh * 0.6]], "#ffffff", Math.max(2, bw * 0.03)), role: "fx", op: 0.85, ...(clip ? { clip } : {}) });
    for (let i = 0; i < 3; i++) {
      const x = bb.x0 + bw * (0.2 + 0.3 * i + 0.08 * r(`dr${i}`)), y = bb.y1 + 2 + r(`dy${i}`) * 8, s2 = Math.max(3, Math.min(10, bw * 0.04));
      over.push({ d: `M${f(x)} ${f(y - s2 * 1.6)}C${f(x + s2 * 0.4)} ${f(y - s2 * 0.6)} ${f(x + s2)} ${f(y - s2 * 0.2)} ${f(x + s2 * 0.8)} ${f(y + s2 * 0.4)}A${f(s2 * 0.8)} ${f(s2 * 0.8)} 0 0 1 ${f(x - s2 * 0.8)} ${f(y + s2 * 0.4)}C${f(x - s2)} ${f(y - s2 * 0.2)} ${f(x - s2 * 0.4)} ${f(y - s2 * 0.6)} ${f(x)} ${f(y - s2 * 1.6)}Z`, fill: "#8fc8f0", role: "fx", ink: 0.5, fx: { k: "drift", cx: x, cy: y, speed: -0.6, phase: i } });
    }
    if (o.foot === "ground" || o.foot === "table") under.push({ d: ellD(0, -1, Math.max(20, o.w * 0.5), Math.max(4, o.w * 0.05)), fill: "#9ac8e8", role: "fx", ink: 0.4 });
  }
  // broken: a crack across the body, a chip off it, shards on the floor, a lean
  if (s.broken) {
    const n = 5, pts: Pt[] = [];
    for (let i = 0; i <= n; i++) pts.push([bb.x0 + bw * (0.2 + 0.6 * r(`cx${i % 2}`) * 0.4 + (i / n) * 0.35), bb.y0 + (bh * i) / n + (i % 2 ? 1 : -1) * bh * 0.04]);
    over.push({ ...line(pts, "#1d1b2e", Math.max(2, Math.min(5, bw * 0.02))), role: "fx", ...(clip ? { clip } : {}) });
    const glass = out.some((p) => p.role === "glass" || p.role === "screen");
    if (glass) { const c: Pt = [bb.x0 + bw * 0.55, bb.y0 + bh * 0.4]; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + r("ga"); over.push({ ...line([c, [c[0] + Math.cos(a) * bw * 0.3, c[1] + Math.sin(a) * bh * 0.3]], "#ffffff", 1.6), role: "fx", ...(clip ? { clip } : {}) }); } }
    const sx = bw * 0.55 + 10, sz = Math.max(5, Math.min(18, Math.min(bw, bh) * 0.15));
    under.push(poly([[sx, -1], [sx + sz, -2], [sx + sz * 0.4, -sz * 0.8]], body?.fill ?? "#c9ccd4", { role: "fx", ink: 0.7 }), poly([[-sx, -1], [-sx - sz * 0.7, -1], [-sx - sz * 0.2, -sz * 0.6]], body?.fill ?? "#c9ccd4", { role: "fx", ink: 0.7 }));
    tilt = (r("tilt") < 0.5 ? -1 : 1) * (3 + r("tk") * 5);
  }
  // burning: flames along the top edge, char, smoke
  if (s.burning) {
    for (let i = 0; i < 3; i++) over.push(spot(`ch${i}`, "#2a2420", Math.max(5, Math.min(bw, bh) * 0.12), 0.9));
    const n = Math.max(2, Math.min(5, Math.round(bw / 40)));
    for (let i = 0; i < n; i++) { const x = bb.x0 + bw * ((i + 0.5) / n), s2 = Math.max(20, Math.min(90, bh * 0.6)) * (0.7 + 0.5 * r(`fl${i}`)); over.push(...flame(x, bb.y0 + bh * 0.25, s2, { phase: i * 1.7 })); }
    for (let i = 0; i < 2; i++) over.push({ d: ellD(bb.x0 + bw * (0.35 + i * 0.3), bb.y0 - bh * 0.35 - i * 20, Math.max(10, bw * 0.12), Math.max(8, bw * 0.09)), fill: "#6a6a70", op: 0.8, role: "smoke", ink: 0.4, fx: { k: "drift", cx: 0, cy: bb.y0, speed: 1.2, phase: i * 3 } });
  }
  // steaming: three wisps rising from the opening (or the top)
  if (s.steaming && !s.spilled) {
    const at = o.inside ?? { x: (bb.x0 + bb.x1) / 2, y: bb.y0 };
    const sw = Math.max(10, Math.min(40, (o.inside?.w ?? bw) * 0.4));
    for (let i = 0; i < 3; i++) { const x = at.x + (i - 1) * sw * 0.5; over.push({ d: `M${f(x)} ${f(at.y - 4)}q${f(sw * 0.3)} ${f(-sw * 0.5)} 0 ${f(-sw)}t0 ${f(-sw)}`, stroke: "#e8eef4", sw: Math.max(2.5, sw * 0.14), role: "steam", op: 0.85, fx: { k: "drift", cx: x, cy: at.y, speed: 0.8, phase: i * 2.1 } }); }
  }
  // spilled: on its side, with what was in it in a pool on the floor
  if (s.spilled) {
    tilt = 90;
    const liquid = prims.find((p) => p.role === "liquid" || p.role === "content")?.fill ?? "#bfe2f2";
    under.push({ d: `M${f(o.h * 0.3)} -2Q${f(o.h * 0.8)} -10 ${f(o.h * 1.3)} -4Q${f(o.h * 1.4)} 4 ${f(o.h * 0.9)} 4Q${f(o.h * 0.5)} 6 ${f(o.h * 0.3)} -2Z`, fill: liquid, role: "fx", ink: 0.5 });
  }
  // wrapped: paper over the body and a ribbon
  if (s.wrapped) {
    const wrapD = `M${f(bb.x0 - 3)} ${f(bb.y0 - 3)}H${f(bb.x1 + 3)}V${f(bb.y1)}H${f(bb.x0 - 3)}Z`;
    const paper = ["#e8343a", "#2f6fb8", "#e05a9a", "#3aa060"][Math.floor(r("wp") * 4)];
    over.push({ d: wrapD, fill: paper, role: "paper", hint: { shape: "rect", cx: (bb.x0 + bb.x1) / 2, cy: (bb.y0 + bb.y1) / 2, w: bw + 6, h: bh + 3 } }, { d: `M${f((bb.x0 + bb.x1) / 2)} ${f(bb.y0 - 3)}V${f(bb.y1)}M${f(bb.x0 - 3)} ${f((bb.y0 + bb.y1) / 2)}H${f(bb.x1 + 3)}`, stroke: "#f2c230", sw: Math.max(4, bw * 0.06), role: "detail" });
  }
  // glowing: a halo and sparkles
  if (s.glowing) {
    const cx = (bb.x0 + bb.x1) / 2, cy = (bb.y0 + bb.y1) / 2, R = Math.max(bw, bh) * 0.75;
    under.push({ d: ellD(cx, cy, R, R), fill: "#fff4a0", op: 0.25, role: "glow", glow: true, ink: 0 });
    for (let i = 0; i < 4; i++) { const a = r(`sp${i}`) * Math.PI * 2, x = cx + Math.cos(a) * R * 0.8, y = cy + Math.sin(a) * R * 0.8; over.push({ d: `M${f(x)} ${f(y - 8)}L${f(x + 2)} ${f(y - 2)}L${f(x + 8)} ${f(y)}L${f(x + 2)} ${f(y + 2)}L${f(x)} ${f(y + 8)}L${f(x - 2)} ${f(y + 2)}L${f(x - 8)} ${f(y)}L${f(x - 2)} ${f(y - 2)}Z`, fill: "#fff4a0", role: "glow", glow: true, ink: 0.4, fx: { k: "blink", cx: x, cy: y, speed: 5, phase: i } }); }
  }
  return { prims: [...out, ...over], under, tilt };
}
