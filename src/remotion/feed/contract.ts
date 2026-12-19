import { PANEL_LAYOUTS, type CamKey, type Panels, type Shot } from "../stage/types";

/**
 * Feeds, show-in-show, CCTV grids and comic panels (MASTER item 31, ability A3): what a shot may ask for, read
 * leniently from the shot as the director (or a hand) wrote it. Nothing here throws: an unknown value falls back
 * to a default or is left out with a note, a list over its budget is cut. A shot with none of these fields gets
 * `null`, so every older reel draws exactly as before.
 *
 * The fields (all optional, on a shot):
 *  - `feeds` (also `feed`, or A3's `screens: [{ piece, feed }]`): a picture-in-picture of another rendered shot on
 *    a screen: the TV on the wall showing the news, a phone showing a video, a classroom projector, a cinema screen.
 *  - `show`: the shot IS a broadcast: talk show, news, game show or cooking show graphics over the shot's own picture.
 *  - `cctv` (also `grid`): the whole frame is a security console of 2x2 or 3x3 camera tiles.
 *  - `comic`: the whole frame is a comic page of 2 to 6 panels, each a mini shot with its own camera, shown in order.
 *  - `panels` (A-4, already cleaned by stage/contract.ts): a split screen of 2-3 places, each with its own era and grade.
 */

// ───────────── the vocabulary ─────────────
/** what the screen is: it decides the bezel, the light and where it sits when it is not on a set piece */
export const FEED_VIEWS = ["tv", "phone", "laptop", "monitor", "tablet", "projector", "cinema", "cctv", "billboard"] as const;
export type FeedView = (typeof FEED_VIEWS)[number];
/** a feed plays a shot, a show (a shot with broadcast graphics) or a CCTV grid */
export const FEED_KINDS = ["shot", "show", "grid"] as const;
export const SHOW_FORMATS = ["news", "talk", "game", "cooking"] as const;
export type ShowFormat = (typeof SHOW_FORMATS)[number];
/** live: the inner clock runs with the outer one; offset: so many seconds ahead or behind; loop; still: one held frame */
export const FEED_SYNCS = ["live", "offset", "loop", "still"] as const;
/** a feed or panel may be drawn in another 2D art style than the reel's (a cartoon on the TV of a doodle reel) */
export const LAYER_STYLES: Record<string, string> = { flat: "flatCartoon", flatcartoon: "flatCartoon", cartoon: "flatCartoon", doodle: "notebookDoodle", notebook: "notebookDoodle", notebookdoodle: "notebookDoodle", stick: "stickman", stickman: "stickman" };
const CAM_SIZES = ["wide", "medium", "close", "two", "insert"] as const;
const CAM_ANGLES = ["eye", "low", "high", "side"] as const;

/**
 * Per shot budgets (T8). Inner pictures are whole stage renders, so few play live: T8 allows 2 live feeds on a 2D
 * stage, and a page of panels or a CCTV grid keeps at most 4 tiles live (the rest are held stills, drawn once).
 * Feeds never nest: an inner shot's own feeds, panels or shows are not drawn.
 */
export const FEED_BUDGET = { feeds: 2, liveFeeds: 2, livePanels: 4, panels: 6, tiles: 9, lowerThirds: 6, steps: 6, options: 4, scores: 4, ticker: 140, text: 60, caption: 70 } as const;

// ───────────── the shapes ─────────────
/** what plays inside: a shot of this reel, an inline sub-shot, or a set (its first shot), each with an optional camera */
export type FeedSrc = {
  /** a shot of the reel (0-based index) */
  index?: number;
  /** a sub-shot written inline (set, cam, actors, setKeys) */
  inline?: Shot;
  /** a place: the reel's first shot in that set, or the empty set */
  set?: number;
  /** a camera over whatever plays: framed on `on` at `size` and `angle` */
  on?: string; size?: CamKey["size"]; angle?: CamKey["angle"];
  /** a 2D art style for this picture alone (a template id) */
  style?: string;
};
export type FeedSync = { mode: (typeof FEED_SYNCS)[number]; offset: number; at: number };
export type LowerThird = { t: number; name: string; role?: string; d?: number };
export type ShowPlan = {
  format: ShowFormat;
  title?: string;
  live: boolean;
  /** name straps, in time order (0..1 of the shot) */
  lowerThirds: LowerThird[];
  /** news: the headline box and the crawl along the bottom */
  headline?: string; ticker?: string;
  /** talk: the evening's topic */
  topic?: string;
  /** game: a question with up to four options; `answer` is revealed at `reveal` */
  question?: { t: number; text: string; options: string[]; answer?: number; reveal?: number };
  scores?: { name: string; score: number }[];
  /** cooking: the steps, shown one after another */
  steps?: string[];
};
export type GridTile = { src: FeedSrc; label: string; static?: number; motion?: [number, number]; live?: boolean };
export type GridPlan = {
  cols: 2 | 3; tiles: GridTile[];
  /** the timestamp: a date as written and the clock in seconds after midnight at the shot's start */
  date: string; clock: number;
  title?: string;
  /** frames per second the cameras record at: the picture steps, as cheap cameras do */
  fps: number;
};
export type FeedItem = {
  kind: (typeof FEED_KINDS)[number];
  view: FeedView;
  /** a set piece of this shot to show it on (a tv, a blackboard as the projector screen); else it sits in the frame */
  on?: string;
  /** a box in the frame (shares of the frame, 0..1) when not on a piece */
  box?: { x: number; y: number; w: number; h: number };
  src: FeedSrc;
  sync: FeedSync;
  /** part of the shot it shows for (0..1) */
  t0: number; t1: number;
  show?: ShowPlan;
  grid?: GridPlan;
  /** where the band of a tall inner picture is cut for a wide screen (0 top .. 1 bottom); undefined: by its camera */
  focus?: number;
  /** the signal is lost at this point of the shot (0..1) */
  static?: number;
  /** the camera pushes into the screen over the shot (0 none .. 1 the screen fills the frame) */
  push?: number;
};
export type ComicPanel = { src: FeedSrc; caption?: string; say?: string; sfx?: string; at?: number; focus?: number };
export type ComicPlan = { panels: ComicPanel[]; gutter: number; slant: boolean; reveal: "sequence" | "all"; title?: string; paper?: string };
export type SplitItem = { src: FeedSrc; filter?: string; label?: string };
export type SplitPlan = { layout: Panels["layout"]; items: SplitItem[]; merge?: Panels["merge"] };
export type FeedPlan = { feeds: FeedItem[]; show?: ShowPlan; grid?: GridPlan; comic?: ComicPlan; split?: SplitPlan };

/** what a reader is told about the reel, so a reference can be checked (all optional: unknown means trust it) */
export type FeedCtx = { shotCount?: number; shotIds?: readonly (string | undefined)[]; setCount?: number; who?: ReadonlySet<string>; index?: number };

// ───────────── small readers ─────────────
type O = Record<string, unknown>;
const obj = (v: unknown): O | undefined => (v && typeof v === "object" && !Array.isArray(v) ? (v as O) : undefined);
const num = (v: unknown): number | undefined => { const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : undefined; };
const clampN = (v: unknown, a: number, b: number, d: number) => { const n = num(v); return n === undefined ? d : Math.max(a, Math.min(b, n)); };
const t01 = (v: unknown, d = 0) => clampN(v, 0, 1, d);
const bool = (v: unknown): boolean | undefined => (typeof v === "boolean" ? v : v === "true" || v === "yes" ? true : v === "false" || v === "no" ? false : undefined);
const objs = (v: unknown): O[] => (Array.isArray(v) ? v : v && typeof v === "object" ? [v] : []).map(obj).filter((x): x is O => !!x);
const ident = (v: unknown, max = 40): string | undefined => { if (typeof v !== "string") return undefined; const s = v.trim().toLowerCase().replace(/\s+/g, "_").slice(0, max); return /^[a-z0-9_.@:-]+$/.test(s) ? s : undefined; };
function pick<T extends string>(all: readonly T[], v: unknown): T | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return (all as readonly string[]).includes(s) ? (s as T) : undefined;
}
/**
 * Words for the screen, cut by whole letters: a Bangla conjunct or a vowel sign is never split from its consonant
 * (Intl.Segmenter where the runtime has it, code points otherwise).
 */
export function words(v: unknown, max: number): string | undefined {
  if (typeof v !== "string" && typeof v !== "number") return undefined;
  const s = String(v).replace(/\s+/g, " ").trim();
  if (!s) return undefined;
  let parts: string[];
  try {
    const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment: (s: string) => Iterable<{ segment: string }> } }).Segmenter;
    parts = Seg ? Array.from(new Seg(undefined, { granularity: "grapheme" }).segment(s), (x) => x.segment) : Array.from(s);
  } catch { parts = Array.from(s); }
  return parts.length > max ? parts.slice(0, max).join("").trim() : s;
}

// ───────────── what plays inside ─────────────
/** an inline sub-shot, kept to what a picture needs: its set, camera, people and set keys (nothing nests) */
export function readInlineShot(r: O, ctx: FeedCtx): Shot {
  const setN = num(r.set);
  const set = setN === undefined ? 0 : Math.max(0, Math.min(Math.max(0, (ctx.setCount ?? 99) - 1), Math.round(setN)));
  const cam = objs(r.cam ?? r.camera).slice(0, 6).map((k): CamKey => ({ t: t01(k.t ?? k.at), size: pick(CAM_SIZES, k.size ?? k.shot) ?? "wide", ...(typeof k.on === "string" ? { on: k.on.toLowerCase() } : {}), ...(pick(CAM_ANGLES, k.angle) ? { angle: pick(CAM_ANGLES, k.angle) } : {}), ...(bool(k.cut) ? { cut: true } : {}), ...(num(k.push) !== undefined ? { push: clampN(k.push, -0.5, 1, 0) } : {}) }));
  const actors: Shot["actors"] = {};
  const ra = obj(r.actors);
  if (ra) {
    for (const [who, ks] of Object.entries(ra).slice(0, 8)) {
      const keys = objs(ks).slice(0, 8).map((k) => {
        // only the plain acting fields: where, how, mood, facing, what is held, the look, a walk, an emote
        const out: Record<string, unknown> = { t: t01(k.t ?? k.at) };
        for (const f of ["at", "pose", "mood", "hold", "emote"] as const) if (typeof k[f] === "string") out[f] = k[f];
        if (k.face === 1 || k.face === -1) out.face = k.face;
        if (typeof k.walk === "boolean") out.walk = k.walk;
        if (Array.isArray(k.look) && k.look.length === 2 && k.look.every((x) => typeof x === "number" && Number.isFinite(x))) out.look = k.look;
        return out;
      });
      if (keys.length) actors[who.toLowerCase()] = keys as never;
    }
  }
  const setKeys = objs(r.setKeys ?? r.set_keys).slice(0, 6).filter((k) => typeof k.piece === "string").map((k) => ({ t: t01(k.t), piece: String(k.piece), ...(num(k.on) !== undefined ? { on: t01(k.on) } : {}), ...(num(k.open) !== undefined ? { open: t01(k.open) } : {}) }));
  const weather = typeof r.weather === "string" ? r.weather : undefined;
  return { set, cam: cam.length ? cam : [{ t: 0, size: "wide" }], ...(Object.keys(actors).length ? { actors } : {}), ...(setKeys.length ? { setKeys } : {}), ...(weather ? { weather: weather as Shot["weather"] } : {}), say: null };
}

/** a shot reference: an index, an id, "scene 3" (1-based), or an inline sub-shot */
function shotRef(v: unknown, ctx: FeedCtx, notes: string[]): Pick<FeedSrc, "index" | "inline"> | undefined {
  const count = ctx.shotCount ?? Infinity;
  const n = num(v);
  if (n !== undefined && typeof v === "number") {
    const i = Math.round(n);
    if (i >= 0 && i < count) return { index: i };
    notes.push(`feed shot ${i} is not in the reel; left out`);
    return undefined;
  }
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    const scene = /^(?:scene|shot|#)\s*(\d+)$/.exec(s);
    if (scene) { const i = Number(scene[1]) - 1; if (i >= 0 && i < count) return { index: i }; }
    else if (/^\d+$/.test(s)) { const i = Number(s); if (i >= 0 && i < count) return { index: i }; }
    const byId = ctx.shotIds ? ctx.shotIds.findIndex((x) => x === s.replace(/[^a-z0-9_]+/g, "_")) : -1;
    if (byId >= 0) return { index: byId };
    notes.push(`feed shot "${s}" is not a shot of the reel; left out`);
    return undefined;
  }
  const o = obj(v);
  if (o && (o.cam || o.camera || o.actors || o.set !== undefined)) return { inline: readInlineShot(o, ctx) };
  return undefined;
}

/** what plays: from `shot` (ref or inline), else `set`, with an optional camera (`on`, `size`, `angle`) and `style` */
export function readSrc(r: O | undefined, ctx: FeedCtx, notes: string[]): FeedSrc {
  if (!r) return {};
  const ref = r.shot !== undefined ? shotRef(r.shot, ctx, notes) : r.scene !== undefined ? shotRef(`scene ${String(r.scene)}`, ctx, notes) : r.cam || r.actors ? { inline: readInlineShot(r, ctx) } : undefined;
  const out: FeedSrc = { ...(ref ?? {}) };
  if (!ref) {
    const s = num(r.set);
    if (s !== undefined) {
      const i = Math.round(s);
      if (i >= 0 && i < (ctx.setCount ?? Infinity)) out.set = i;
      else notes.push(`feed set ${i} is not a set of the reel; the first set is used`);
    }
  }
  if (typeof r.on === "string" && r.on.trim()) out.on = r.on.trim().toLowerCase();
  const size = pick(CAM_SIZES, r.size), angle = pick(CAM_ANGLES, r.angle);
  if (size) out.size = size;
  if (angle) out.angle = angle;
  const st = typeof r.style === "string" ? LAYER_STYLES[r.style.toLowerCase().replace(/[^a-z]/g, "")] : undefined;
  if (st) out.style = st;
  return out;
}

function readSync(v: unknown): FeedSync {
  const o = obj(v);
  if (o) return { mode: pick(FEED_SYNCS, o.mode) ?? "live", offset: clampN(o.offset ?? o.s, -600, 600, 0), at: t01(o.at, 0.4) };
  if (typeof v === "string") {
    const m = /^offset\s*:?\s*(-?[\d.]+)/i.exec(v.trim());
    if (m) return { mode: "offset", offset: clampN(m[1], -600, 600, 0), at: 0.4 };
    const still = /^still\s*:?\s*([\d.]+)?/i.exec(v.trim());
    if (still) return { mode: "still", offset: 0, at: t01(still[1], 0.4) };
    return { mode: pick(FEED_SYNCS, v) ?? "live", offset: 0, at: 0.4 };
  }
  return { mode: "live", offset: 0, at: 0.4 };
}

// ───────────── shows ─────────────
/** a show-in-show: the format and its graphics; a bare string is the format */
export function readShow(v: unknown, notes: string[]): ShowPlan | undefined {
  const o = obj(v) ?? (typeof v === "string" ? { format: v } : undefined);
  if (!o) return undefined;
  const raw = typeof o.format === "string" ? o.format : typeof o.kind === "string" ? o.kind : undefined;
  const alias: Record<string, ShowFormat> = { talk_show: "talk", talkshow: "talk", chat: "talk", interview: "talk", newsroom: "news", bulletin: "news", quiz: "game", game_show: "game", gameshow: "game", cook: "cooking", cookery: "cooking", recipe: "cooking", kitchen: "cooking" };
  const key = (raw ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const format = pick(SHOW_FORMATS, key) ?? alias[key];
  if (!format) { if (raw) notes.push(`show "${raw}" is not a format (news, talk, game, cooking); left out`); return undefined; }
  const lowerThirds = objs(o.lowerThirds ?? o.lower_thirds ?? o.straps ?? o.names).slice(0, FEED_BUDGET.lowerThirds).map((x): LowerThird | undefined => {
    const name = words(x.name ?? x.text, 32);
    if (!name) return undefined;
    const role = words(x.role ?? x.title, 40), d = num(x.d);
    return { t: t01(x.t ?? x.at), name, ...(role ? { role } : {}), ...(d !== undefined ? { d: Math.max(0.1, Math.min(1, d)) } : {}) };
  }).filter((x): x is LowerThird => !!x).sort((a, b) => a.t - b.t);
  const out: ShowPlan = { format, live: bool(o.live) ?? (format === "news" || format === "talk"), lowerThirds };
  const title = words(o.title ?? o.name, 28); if (title) out.title = title;
  const headline = words(o.headline, FEED_BUDGET.text); if (headline) out.headline = headline;
  const ticker = words(Array.isArray(o.ticker) ? o.ticker.filter((x) => typeof x === "string").join("  •  ") : o.ticker, FEED_BUDGET.ticker); if (ticker) out.ticker = ticker;
  const topic = words(o.topic, FEED_BUDGET.text); if (topic) out.topic = topic;
  const q = obj(o.question);
  if (q) {
    const text = words(q.text ?? q.q, FEED_BUDGET.text);
    const options = (Array.isArray(q.options) ? q.options : []).slice(0, FEED_BUDGET.options).map((x) => words(x, 24)).filter((x): x is string => !!x);
    if (text) {
      const ans = num(q.answer);
      out.question = { t: t01(q.t ?? q.at, 0.1), text, options, ...(ans !== undefined && ans >= 0 && ans < options.length ? { answer: Math.round(ans), reveal: t01(q.reveal, 0.75) } : {}) };
    }
  }
  const scores = objs(o.scores).slice(0, FEED_BUDGET.scores).map((x) => ({ name: words(x.name, 16) ?? "", score: Math.round(clampN(x.score, -99999, 99999, 0)) })).filter((x) => x.name);
  if (scores.length) out.scores = scores;
  const steps = (Array.isArray(o.steps) ? o.steps : []).slice(0, FEED_BUDGET.steps).map((x) => words(x, 40)).filter((x): x is string => !!x);
  if (steps.length) out.steps = steps;
  return out;
}

// ───────────── CCTV ─────────────
/** a CCTV grid: 2x2 or 3x3 tiles (cut to the grid), each a camera on a shot or a set */
export function readGrid(v: unknown, ctx: FeedCtx, notes: string[]): GridPlan | undefined {
  const o = obj(v) ?? (Array.isArray(v) ? { tiles: v } : undefined);
  if (!o) return undefined;
  const raw = objs(o.tiles ?? o.cams ?? o.cameras ?? o.feeds).slice(0, FEED_BUDGET.tiles);
  if (!raw.length) { notes.push("a CCTV grid needs at least one tile; left out"); return undefined; }
  const colsN = num(o.cols ?? o.grid);
  const cols: 2 | 3 = colsN === 3 || (colsN === undefined && raw.length > 4) ? 3 : 2;
  const tiles = raw.slice(0, cols * cols).map((t, i): GridTile => {
    const label = words(t.label ?? t.name, 18) ?? `CAM ${String(i + 1).padStart(2, "0")}`;
    const st = num(t.static ?? t.lost);
    const mo = Array.isArray(t.motion) ? t.motion.map(num) : num(t.motion) !== undefined ? [num(t.motion), undefined] : undefined;
    const motion: [number, number] | undefined = mo && mo[0] !== undefined ? [t01(mo[0]), t01(mo[1] ?? Math.min(1, (mo[0] ?? 0) + 0.4))] : undefined;
    const src = readSrc(t, ctx, notes);
    // a security camera looks down from a corner unless told otherwise
    if (!src.angle) src.angle = "high";
    return { src, label, ...(st !== undefined ? { static: t01(st) } : {}), ...(motion ? { motion } : {}), ...(bool(t.live) ? { live: true } : {}) };
  });
  const clockS = (() => {
    const c = o.clock ?? o.time;
    if (typeof c === "string") { const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(c.trim()); if (m) return (Number(m[1]) % 24) * 3600 + Math.min(59, Number(m[2])) * 60 + Math.min(59, Number(m[3] ?? 0)); }
    const n = num(c); return n !== undefined ? Math.max(0, Math.min(86399, Math.round(n))) : 23 * 3600 + 41 * 60 + 7;
  })();
  const date = typeof o.date === "string" && /^[\d./-]{6,10}$/.test(o.date.trim()) ? o.date.trim() : "2026-12-17";
  const title = words(o.title, 28);
  return { cols, tiles, date, clock: clockS, fps: Math.round(clampN(o.fps, 4, 30, 10)), ...(title ? { title } : {}) };
}

// ───────────── comic panels ─────────────
/** a comic page: 2 to 6 panels, each a mini shot with its own camera, revealed in order */
export function readComic(v: unknown, ctx: FeedCtx, notes: string[]): ComicPlan | undefined {
  const o = obj(v) ?? (Array.isArray(v) ? { panels: v } : undefined);
  if (!o) return undefined;
  const panels = objs(o.panels ?? o.items).slice(0, FEED_BUDGET.panels).map((p): ComicPanel => {
    const caption = words(p.caption ?? p.narration, FEED_BUDGET.caption), say = words(p.say ?? p.balloon ?? p.line, FEED_BUDGET.caption), sfx = words(p.sfx ?? p.sound, 14);
    const at = num(p.at ?? p.t), focus = num(p.focus);
    return { src: readSrc(p, ctx, notes), ...(caption ? { caption } : {}), ...(say ? { say } : {}), ...(sfx ? { sfx } : {}), ...(at !== undefined ? { at: t01(at) } : {}), ...(focus !== undefined ? { focus: t01(focus) } : {}) };
  });
  if (panels.length < 2) { notes.push("a comic page needs at least two panels; left out"); return undefined; }
  if (objs(o.panels ?? o.items).length > FEED_BUDGET.panels) notes.push(`a comic page shows at most ${FEED_BUDGET.panels} panels; the rest were cut`);
  const title = words(o.title, 32);
  const paper = typeof o.paper === "string" && /^#[0-9a-f]{3,8}$/i.test(o.paper) ? o.paper : undefined;
  return { panels, gutter: Math.round(clampN(o.gutter, 8, 60, 22)), slant: bool(o.slant) ?? panels.length >= 3, reveal: o.reveal === "all" ? "all" : "sequence", ...(title ? { title } : {}), ...(paper ? { paper } : {}) };
}

// ───────────── A-4 split panels (as cleaned by stage/contract.ts) ─────────────
/** a grade as a CSS filter: an old year fades to sepia, a named grade has its own look */
export function gradeFilter(grade?: string, year?: number): string | undefined {
  const g = (grade ?? "").toLowerCase();
  if (g === "bw" || g === "mono" || g === "noir") return "grayscale(1) contrast(1.12)";
  if (g === "sepia" || g === "old") return "sepia(0.75) contrast(0.95) brightness(1.03)";
  if (g === "faded" || g === "vhs") return "saturate(0.6) contrast(0.9) brightness(1.06)";
  if (g === "warm") return "sepia(0.25) saturate(1.15)";
  if (g === "cold" || g === "cool") return "hue-rotate(-12deg) saturate(0.85)";
  if (g === "vivid") return "saturate(1.35) contrast(1.05)";
  if (year !== undefined) {
    if (year < 1950) return "sepia(0.8) contrast(0.92)";
    if (year < 1975) return "sepia(0.7) saturate(0.6) contrast(0.95)";
    if (year < 2000) return "sepia(0.25) saturate(0.7) contrast(0.93) brightness(1.04)";
  }
  return undefined;
}
export function readSplit(v: unknown, ctx: FeedCtx, notes: string[]): SplitPlan | undefined {
  const o = obj(v);
  if (!o) return undefined;
  const items = objs(o.items).slice(0, 3).map((it): SplitItem => {
    const src = readSrc(it, ctx, notes);
    if (src.set === undefined && src.index === undefined && !src.inline) src.set = 0;
    const yr = num(it.year), filter = gradeFilter(typeof it.grade === "string" ? it.grade : undefined, yr);
    const label = yr !== undefined ? String(Math.round(yr)) : words(it.label ?? it.era, 18);
    return { src, ...(filter ? { filter } : {}), ...(label ? { label } : {}) };
  });
  if (items.length < 2) return undefined;
  const layout = pick(PANEL_LAYOUTS, o.layout) ?? (items.length === 3 ? "grid3" : "split_h");
  const m = obj(o.merge);
  return { layout, items, ...(m ? { merge: { t: t01(m.t ?? m.at, 0.75), style: pick(["dissolve", "slide", "wipe"] as const, m.style) ?? "dissolve" } } : {}) };
}

// ───────────── feeds ─────────────
function readFeed(r: O, ctx: FeedCtx, notes: string[], piece?: string): FeedItem | undefined {
  const f = obj(r.feed) ?? r;
  const show = f.show !== undefined ? readShow(f.show, notes) : undefined;
  const grid = f.grid !== undefined || f.cctv !== undefined ? readGrid(f.grid ?? f.cctv, ctx, notes) : undefined;
  const kind = pick(FEED_KINDS, f.kind) ?? (grid ? "grid" : show ? "show" : "shot");
  if (kind === "grid" && !grid) { notes.push("a grid feed needs tiles; left out"); return undefined; }
  if (kind === "show" && !show) { notes.push("a show feed needs a format; left out"); return undefined; }
  const viewRaw = f.view ?? f.device ?? r.view ?? r.device;
  const view = pick(FEED_VIEWS, viewRaw) ?? (viewRaw === "television" ? "tv" : viewRaw === "mobile" ? "phone" : viewRaw === "screen" ? "cinema" : kind === "grid" ? "cctv" : "tv");
  const src = readSrc(f, ctx, notes);
  // nothing named to play: a show plays this very shot's set, anything else the first set
  if (src.index === undefined && !src.inline && src.set === undefined && kind !== "grid") src.set = 0;
  // the screen's piece: `piece` (A3's screens), or an `on` that names no one in the cast (a feed "on" the tv);
  // an `on` that names a person is the inner camera's subject
  const onRaw = typeof f.on === "string" ? f.on.trim().toLowerCase() : undefined;
  const onIsPiece = !!onRaw && !(ctx.who?.has(onRaw) ?? false);
  if (onIsPiece && src.on === onRaw) delete src.on;
  const on = ident(piece ?? r.piece ?? f.piece ?? r.on_piece ?? r.screen ?? (onIsPiece ? onRaw : undefined), 24);
  const b = obj(f.box ?? r.box);
  const box = b ? { x: t01(b.x), y: t01(b.y), w: clampN(b.w, 0.05, 1, 0.8), h: clampN(b.h, 0.05, 1, 0.3) } : undefined;
  const t0 = t01(f.t0 ?? f.from ?? r.t ?? r.from, 0), t1 = t01(f.t1 ?? f.to ?? r.to, 1);
  const focus = num(f.focus), st = num(f.static ?? f.lost), push = num(f.push ?? r.push);
  return {
    kind, view, src, sync: readSync(f.sync), t0: Math.min(t0, t1), t1: Math.max(t0, t1, Math.min(1, t0 + 0.05)),
    ...(on ? { on } : {}), ...(box ? { box } : {}), ...(show ? { show } : {}), ...(grid ? { grid } : {}),
    ...(focus !== undefined ? { focus: t01(focus) } : {}), ...(st !== undefined ? { static: t01(st) } : {}), ...(push !== undefined ? { push: t01(push) } : {}),
  };
}

/** the shot fields this file reads (the raw spellings a director may use) */
export const FEED_SHOT_KEYS = ["feeds", "feed", "screens", "show", "cctv", "grid", "comic", "panels"] as const;

/**
 * Everything feed-like on one shot, or `null` when it asks for none (every older shot). Notes say what was dropped.
 * Never throws: a broken field is left out with a note.
 */
export function readFeedPlan(shotRaw: unknown, ctx: FeedCtx = {}): { plan: FeedPlan | null; notes: string[] } {
  const notes: string[] = [];
  const r = obj(shotRaw);
  if (!r || !FEED_SHOT_KEYS.some((k) => r[k] !== undefined && r[k] !== null)) return { plan: null, notes };
  try {
    const plan: FeedPlan = { feeds: [] };
    const raws: { r: O; piece?: string }[] = [
      ...objs(r.feeds).map((x) => ({ r: x })),
      ...objs(r.feed).map((x) => ({ r: x })),
      ...objs(r.screens).map((x) => ({ r: x, piece: typeof x.piece === "string" ? x.piece : undefined })),
    ];
    for (const x of raws) {
      if (plan.feeds.length >= FEED_BUDGET.feeds) { notes.push(`a shot shows at most ${FEED_BUDGET.feeds} feeds; the rest were cut`); break; }
      const f = readFeed(x.r, ctx, notes, x.piece);
      if (f) plan.feeds.push(f);
    }
    if (r.show !== undefined && r.show !== null) { const s = readShow(r.show, notes); if (s) plan.show = s; }
    const g = r.cctv ?? r.grid;
    if (g !== undefined && g !== null) { const gp = readGrid(g, ctx, notes); if (gp) plan.grid = gp; }
    if (r.comic !== undefined && r.comic !== null) { const c = readComic(r.comic, ctx, notes); if (c) plan.comic = c; }
    if (r.panels !== undefined && r.panels !== null) { const sp = readSplit(r.panels, ctx, notes); if (sp) plan.split = sp; }
    // one picture fills the frame: a comic page, else a CCTV console, else a split screen
    if (plan.comic && (plan.grid || plan.split)) { notes.push("a comic page fills the frame; the grid or split screen was left out"); delete plan.grid; delete plan.split; }
    if (plan.grid && plan.split) { notes.push("a CCTV grid fills the frame; the split screen was left out"); delete plan.split; }
    const any = plan.feeds.length || plan.show || plan.grid || plan.comic || plan.split;
    return { plan: any ? plan : null, notes: notes.map((n) => (ctx.index !== undefined ? `scene ${ctx.index + 1}: ${n}` : n)) };
  } catch (e) {
    notes.push(`feeds could not be read (${e instanceof Error ? e.message : "unknown"}); left out`);
    return { plan: null, notes };
  }
}
