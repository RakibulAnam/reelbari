import { ERA_YEARS } from "../kit/era";
import { hash32 } from "../stage/seed";
import { BUILDERS } from "./build";
import { ERA_GROUPS, PROPS, propDef } from "./catalog";
import { box, floorShadow } from "./geom";
import { allowState, applyStates, readState, stateFromWords } from "./states";
import type { Built, Prim, PropDef, PropOpts, PropPlan, PropSocket, PropState } from "./types";
import { Vary } from "./vary";

/**
 * `propFor` — words (English or Bangla) or an id, plus a seed, an art style, an era and a state, to a PropPlan.
 * Pure and lenient: the same arguments always give the same plan, and nothing it is given makes it throw (an unknown
 * word gives a plain parcel with a note).
 *
 * How words are understood: an id or an exact name first; then the longest known name inside the phrase ("a broken
 * red umbrella" is an umbrella); generic words that changed with time ("phone", "light", "computer") pick the
 * object the era had. State words ("open", "ভাঙা", "old") and colour words ("red", "লাল") in the phrase become
 * the state and the tint, unless the options say otherwise. Religious objects are matched only when named.
 *
 * Era swaps (MASTER §3.1): a prop asked for outside its years is swapped for what stood in its place (a mobile
 * phone in 1971 becomes a landline, a ceiling fan in 1900 a hand fan), with a note saying so.
 */
const STYLE_IDS = ["flatCartoon", "stickman", "notebookDoodle", "toonWorld"] as const;
const readStyle = (s: unknown): PropPlan["style"] => {
  if (typeof s !== "string") return "flatCartoon";
  const k = s.trim().toLowerCase();
  if (k === "stickman" || k === "stick") return "stickman";
  if (k === "notebookdoodle" || k === "doodle" || k === "notebook") return "notebookDoodle";
  if (k === "toonworld" || k === "toon" || k === "3d") return "toonWorld";
  return (STYLE_IDS as readonly string[]).includes(s) ? (s as PropPlan["style"]) : "flatCartoon";
};

// ───────────── words ─────────────
/** lower case, punctuation to spaces; Bangla letters and signs kept */
export const normWords = (s: unknown): string => (typeof s === "string" ? s.toLowerCase().replace(/[_\-]+/g, " ").replace(/[^\p{L}\p{M}\p{N}\s']/gu, " ").replace(/\s+/g, " ").trim() : "");
const isLatin = (s: string) => /^[\x00-\x7f]+$/.test(s);

type Entry = { word: string; id?: string; group?: string };
let INDEX: Entry[] | undefined;
function index(): Entry[] {
  if (INDEX) return INDEX;
  const out: Entry[] = [];
  for (const p of PROPS) for (const w of new Set([p.id.replace(/_/g, " "), p.name.en, p.name.bn, ...p.aka].map(normWords).filter(Boolean))) out.push({ word: w, id: p.id });
  for (const g of Object.keys(ERA_GROUPS)) out.push({ word: normWords(g), group: g });
  // longest first, so "tea glass" beats "glass" and "mobile phone" beats "phone"
  out.sort((a, b) => b.word.length - a.word.length);
  return (INDEX = out);
}
const has = (text: string, word: string) => (isLatin(word) ? new RegExp(`(^|[^\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}\\p{N}])`, "u").test(text) : text.includes(word));

export type PropMatch = { id: string | null; group?: string; how: "id" | "name" | "word" | "group" | "none" };

/** What a phrase names: an id, a prop by its name, a generic word for an era group, or nothing. */
export function matchProp(raw: unknown): PropMatch {
  const t = normWords(raw);
  if (!t) return { id: null, how: "none" };
  const asId = t.replace(/\s+/g, "_");
  if (propDef(asId)) return { id: asId, how: "id" };
  const idx = index();
  const exact = idx.find((e) => e.word === t);
  if (exact) return exact.group ? { id: null, group: exact.group, how: "group" } : { id: exact.id!, how: "name" };
  for (const e of idx) {
    if (e.word.length < 2 || !has(t, e.word)) continue;
    if (e.group) return { id: null, group: e.group, how: "group" };
    return { id: e.id!, how: "word" };
  }
  return { id: null, how: "none" };
}

// ───────────── colours ─────────────
const COLOURS: [RegExp, string][] = [
  [/\bred\b|লাল/i, "#d8383a"], [/\bblue\b|নীল/i, "#2f6fb8"], [/\bgreen\b|সবুজ/i, "#3aa060"], [/\byellow\b|হলুদ/i, "#f2c230"],
  [/\bblack\b|কালো/i, "#2b2b33"], [/\bwhite\b|সাদা/i, "#f4f1ea"], [/\bpink\b|গোলাপি/i, "#e05a9a"], [/\borange\b|কমলা/i, "#f08a2a"],
  [/\bpurple\b|বেগুনি/i, "#7a5ac8"], [/\bbrown\b|বাদামি|খয়েরি/i, "#8a5a2b"], [/\bgold(en)?\b|সোনালি|সোনার/i, "#d4a63a"],
  [/\bsilver\b|রুপালি|রুপার/i, "#c9ccd4"], [/\bgr[ae]y\b|ধূসর/i, "#8a8d96"],
];
export function tintFromWords(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  for (const [re, c] of COLOURS) if (re.test(raw)) return c;
  return undefined;
}
const HEX = /^#[0-9a-f]{6}$/i;
/** material words ("মাটির কলসি", "a brass kolshi") fix a builder's seeded material choice where it has one */
const MATERIALS: [RegExp, string][] = [
  [/\bclay\b|\bmatir\b|মাটির/i, "clay"], [/\bbrass\b|পিতলের|পিতল/i, "brass"], [/\bsteel\b|স্টিলের/i, "steel"],
  [/\bplastic\b|প্লাস্টিকের/i, "plastic"], [/\balumin(i)?um\b|অ্যালুমিনিয়ামের|সিলভারের/i, "alu"], [/\bglass\b|কাচের/i, "glass"], [/\btin\b|টিনের/i, "tin"],
];
export function materialFromWords(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  for (const [re, m] of MATERIALS) if (re.test(raw)) return m;
  return undefined;
}

// ───────────── era ─────────────
/** A year for the era asked: a year as given, an era key's middle (still-current eras: a few years into them). */
export function yearOf(era: PropOpts["era"]): number | undefined {
  if (typeof era === "number" && Number.isFinite(era)) return Math.round(era);
  const o = typeof era === "string" ? { era } : era && typeof era === "object" ? era : undefined;
  if (!o) return undefined;
  if (typeof o.year === "number" && Number.isFinite(o.year)) return Math.round(o.year);
  const key = typeof o.era === "string" ? o.era.trim().toLowerCase() : "";
  if (/^\d{3,4}s?$/.test(key)) return parseInt(key, 10);
  const r = ERA_YEARS[key];
  if (!r) return undefined;
  if (r.to >= 2100) return Math.max(r.from + 10, Math.min(r.from + 30, 2020));
  return Math.round((r.from + r.to) / 2);
}
const fits = (d: PropDef, y: number | undefined) => y === undefined || ((d.years?.from ?? -1e9) <= y && y <= (d.years?.to ?? 1e9));

// ───────────── the plan ─────────────
const FALLBACK: PropDef = { id: "parcel", name: { en: "parcel", bn: "পার্সেল" }, aka: [], family: "container", kind: "delivery_box", foot: "hand", hold: "tray", states: ["open", "wet", "broken", "dirty", "burning", "wear"], tags: ["fallback"], says: "a plain parcel (stand-in)" };
const SOCK_HOLD_DEFAULT = (b: Built) => ({ x: 0, y: -b.h * 0.4 });

/** a tiny stand-in drawing when a builder fails (it never should; the plan must still draw) */
const plainBox = (): Built => ({ prims: box(0, 0, 80, 60, 30, "#c8a070"), w: 100, h: 80, sockets: { grip: { x: 0, y: -30 } } });

function stableJson(o: Record<string, unknown>): string {
  return JSON.stringify(Object.keys(o).sort().reduce<Record<string, unknown>>((a, k) => ((a[k] = o[k]), a), {}));
}

/**
 * The plan for one prop. `what` is words (EN/BN) or an id. Never throws.
 *   propFor("চায়ের কাপ", { seed: 7, style: "notebookDoodle" })
 *   propFor("mobile phone", { era: "war71" })   → a landline, with a note
 *   propFor("umbrella", { state: "closed, wet" })
 */
export function propFor(what: unknown, opts: PropOpts = {}): PropPlan {
  const notes: string[] = [];
  const o = opts && typeof opts === "object" ? opts : {};
  const seed = typeof o.seed === "number" && Number.isFinite(o.seed) ? Math.floor(Math.abs(o.seed)) >>> 0 : typeof o.seed === "string" ? hash32(o.seed) : 0;
  const style = readStyle(o.style);
  let year: number | undefined;
  try { year = yearOf(o.era); } catch { year = undefined; }
  const text = typeof what === "string" ? what : typeof what === "number" ? String(what) : "";
  if (style === "toonWorld") notes.push("prop: Toon World has no 3D prop builder yet; the 2D Flat Cartoon drawing is used");

  // 1. what it is
  const m = matchProp(text);
  let def: PropDef | undefined = m.id ? propDef(m.id) : undefined;
  let matched: PropPlan["matched"] = m.how === "id" ? "id" : m.how === "name" ? "name" : m.how === "word" ? "word" : "fallback";
  let asked: string | undefined;
  if (!def && m.group) {
    const y = year ?? 2020, list = ERA_GROUPS[m.group] ?? [];
    def = list.map(propDef).find((d): d is PropDef => !!d && fits(d, y)) ?? propDef(list[list.length - 1] ?? "");
    matched = "word";
  }
  if (!def) { def = FALLBACK; matched = "fallback"; if (text.trim()) notes.push(`prop: nothing in the catalogue is called "${text.trim().slice(0, 40)}"; a plain parcel stands in`); }
  // 2. the era: swap what did not exist then (a chain of swaps, at most four)
  if (year !== undefined && def !== FALLBACK && !fits(def, year)) {
    let d: PropDef | undefined = def;
    const seen = new Set<string>();
    while (d && !fits(d, year) && d.swap && !seen.has(d.id) && seen.size < 4) { seen.add(d.id); d = propDef(d.swap); }
    if (d && d.id !== def.id && fits(d, year)) { notes.push(`prop: ${def.name.en} did not exist in ${year}; drew a ${d.name.en} instead`); asked = def.id; def = d; matched = "swap"; }
    else notes.push(`prop: ${def.name.en} is out of its time in ${year} and nothing stands in for it; drawn anyway`);
  }

  // 3. state: the options' state wins over words in the phrase
  const fromText = stateFromWords(text);
  const given = readState(o.state);
  const asked0: PropState = { ...fromText, ...given };
  // "burning" said of a lamp or a candle means lit ("জ্বলন্ত মোমবাতি"), not on fire
  if (asked0.burning && !def.states.includes("burning") && def.states.includes("lit")) { delete asked0.burning; asked0.lit = true; }
  let state: PropState = allowState(asked0, def.states, def.id, notes);
  if (state.eaten && state.fill === undefined) state = { ...state, fill: 0.3 };
  const tint = typeof o.tint === "string" && HEX.test(o.tint) ? o.tint.toLowerCase() : tintFromWords(text);

  // 4. draw
  const mat = materialFromWords(text);
  const v = new Vary(seed, def.id, tint, { ...(mat ? { mat } : {}), ...(def.p ?? {}) });
  let built: Built;
  try { built = (BUILDERS[def.kind] ?? plainBox)(v, { s: state, year, text: typeof o.text === "string" && o.text.trim() ? o.text.trim().slice(0, 40) : undefined }); }
  catch (e) { notes.push(`prop: ${def.id} could not be drawn (${(e as Error).message}); a box stands in`); built = plainBox(); }
  if (!built || !Array.isArray(built.prims) || !(built.w > 0) || !(built.h > 0)) built = plainBox();

  // 5. marks shown only in some states
  const lit = state.lit ?? def.family === "light";
  const on = state.on ?? true;
  const open = (state.open ?? 0) > 0.5;
  const shown = (p: Prim) => !p.when || (p.when === "lit" ? lit : p.when === "unlit" ? !lit : p.when === "on" ? on : p.when === "off" ? !on : p.when === "open" ? open : !open);
  const prims = built.prims.filter((p) => p && typeof p.d === "string" && shown(p));

  // 6. the shared states over it, and its shadow
  const sockets: Record<string, PropSocket> = {};
  for (const [k, sk] of Object.entries(built.sockets ?? {})) if (sk && Number.isFinite(sk.x) && Number.isFinite(sk.y)) sockets[k] = sk;
  if (def.hold && !sockets.grip) sockets.grip = SOCK_HOLD_DEFAULT(built);
  const ov = applyStates(prims, state, { seed, id: def.id, w: built.w, h: built.h, foot: def.foot, inside: sockets.inside ?? sockets.mouth });
  const under = [...(def.foot === "ground" || def.foot === "table" ? [floorShadow(built.w)] : []), ...ov.under];

  const params = v.params;
  const signature = `${def.id}:${hash32(stableJson({ ...params, ...Object.fromEntries(Object.entries(state).map(([k, x]) => [`s.${k}`, x])) })).toString(36)}`;
  return {
    id: def.id, name: def.name, family: def.family, kind: def.kind, seed, style, ...(year !== undefined ? { year } : {}),
    state, params, signature, w: built.w, h: built.h, tilt: ov.tilt, foot: def.foot, hold: def.hold ?? null, sockets,
    prims: ov.prims, under, matched, ...(asked ? { asked } : {}), notes, says: def.says, tags: def.tags,
  };
}

/**
 * Where a socket lands on the stage for a prop drawn at (x, y) with `scale` and `flip` (the same numbers PropDraw
 * takes). Undefined when the prop has no such socket.
 */
export function propSocket(plan: PropPlan, name: string, at: { x?: number; y?: number; scale?: number; flip?: boolean } = {}): { x: number; y: number; axis: number } | undefined {
  const s = plan?.sockets?.[name];
  if (!s) return undefined;
  const k = Number.isFinite(at.scale) ? at.scale! : 1, fl = at.flip ? -1 : 1;
  return { x: (at.x ?? 0) + s.x * k * fl, y: (at.y ?? 0) + s.y * k, axis: (s.axis ?? 0) * fl };
}

/** The catalogue as short lines for a prompt (the director sees names and what each is for, not the drawings). */
export function propMenu(filter?: { family?: string; tag?: string; year?: number }, limit = 200): string[] {
  return PROPS.filter((p) => !p.namedOnly && (!filter?.family || p.family === filter.family) && (!filter?.tag || p.tags.includes(filter.tag)) && fits(p, filter?.year))
    .slice(0, limit).map((p) => `${p.id} — ${p.name.en} / ${p.name.bn}${p.states.length ? ` (${p.states.slice(0, 6).join(", ")})` : ""}`);
}
