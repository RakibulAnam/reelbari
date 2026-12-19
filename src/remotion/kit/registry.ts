import { eraAt } from "../stage/eras";
import type { Staging } from "../stage/types";
import { engineRecords } from "./engine";
import { eraFilter, eraFits, type EraAsk } from "./era";
import { NEEDS_CREDIT, PRIORITIES, readRecord, recordProblems, type KitKind, type KitRecord, type StyleId } from "./record";

/**
 * The catalogue registry: every record in one place, and the questions the director asks of it (08 §5.2 "hard
 * filter" and "lexical" layers; the semantic layer and the AI Set Builder fallback come later). A query is a hard
 * filter first (kind, era, culture, style, licence, review status) and a soft rank second (text and tags), and it
 * returns a short list, never the whole catalogue: the LLM should see 5–10 candidates, not 500.
 *
 * STATUS (December 2026): tooling only. The app does not call it yet: the studio's roles pick parts from their own
 * prompts and the stage's catalogues (src/lib/studio, src/remotion/stage/catalog.ts). It is used by the catalogue
 * checks (scripts/check-kit.ts, scripts/check-props.ts) to keep every record valid and licensed. Wiring queryForShot
 * into the Director's prompt (MASTER 08 §5.2) is the planned next step; nothing here ships in the player or the
 * server routes until then.
 */
export type KitQuery = {
  kind?: KitKind | KitKind[];
  /** every one of these tags */
  tags?: string[];
  /** at least one of these tags */
  anyTags?: string[];
  /** one era (key, or {era, year}); with `eras`, the part must fit all of them (mode "all") or one (mode "any") */
  era?: EraAsk;
  eras?: EraAsk[];
  eraMode?: "all" | "any";
  /** a region code ("bd", "in-wb"); "global" parts always pass */
  culture?: string;
  /** only parts this art style can draw */
  style?: StyleId;
  /** words to rank by: matched against names (English, Bangla), aliases, ref, tags and the director line */
  text?: string;
  /** a paid reel: only parts with a commercial right */
  paid?: boolean;
  /** shown in the browser preview: only parts allowed there */
  browser?: boolean;
  /** let unreviewed (draft) culture-pack parts through, for a reviewer's preview */
  allowDraft?: boolean;
  limit?: number;
};

const lc = (s: unknown) => (typeof s === "string" ? s.trim().toLowerCase() : "");
const asList = <T,>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

/** A region matches itself, its sub-regions ("in" admits "in-wb") and its parent ("in-wb" admits "in"). */
function cultureFits(r: KitRecord, c: string): boolean {
  if (!c || c === "global") return true;
  return r.culture.regions.some((g) => g === "global" || g === c || g.startsWith(`${c}-`) || c.startsWith(`${g}-`));
}

/** How well a record answers the words asked (0 = not at all). Names count most, the director line least. */
function textScore(r: KitRecord, text: string): number {
  const words = lc(text).split(/[\s,]+/).filter(Boolean);
  if (!words.length) return 0;
  const names = [r.ref, r.name.en, r.name.bn ?? "", ...r.aliases].map(lc);
  const says = lc(r.says);
  let s = 0;
  for (const w of words) {
    if (names.some((n) => n === w)) s += 4;
    else if (names.some((n) => n.includes(w))) s += 2;
    if (r.tags.includes(w.replace(/-/g, "_"))) s += 2;
    if (says.includes(w)) s += 1;
  }
  return s;
}

export class KitRegistry {
  private byId = new Map<string, KitRecord>();
  private byRef = new Map<string, KitRecord>();

  constructor(records: KitRecord[] = []) {
    for (const r of records) this.add(r);
  }

  private add(r: KitRecord): boolean {
    if (this.byId.has(r.id)) return false;
    this.byId.set(r.id, r);
    this.byRef.set(`${r.kind}:${r.ref}`, r);
    return true;
  }

  get size() { return this.byId.size; }
  all(): KitRecord[] { return [...this.byId.values()]; }
  get(id: string): KitRecord | undefined { return this.byId.get(lc(id)); }
  /** the record a staging means when it writes this key ("piece", "door") */
  ref(kind: KitKind, ref: string): KitRecord | undefined { return this.byRef.get(`${kind}:${ref}`); }

  /**
   * Adds records from outside (a `meta.json`, a culture pack). Each is read leniently; a duplicate id is refused
   * (the first record wins, so an engine part cannot be silently replaced). Returns how many were added.
   */
  register(raws: unknown[] | unknown, notes: string[] = []): number {
    let n = 0;
    for (const raw of Array.isArray(raws) ? raws : [raws]) {
      const r = readRecord(raw, notes);
      if (!r) continue;
      if (this.add(r)) n++;
      else notes.push(`kit: ${r.id} is already registered; the new record was left out`);
    }
    return n;
  }

  /** The hard filter, then the rank. Never throws: a junk query field is ignored. */
  query(q: KitQuery = {}): KitRecord[] {
    const kinds = new Set(asList(q.kind));
    const all = asList(q.tags).map(lc).filter(Boolean);
    const any = asList(q.anyTags).map(lc).filter(Boolean);
    const culture = lc(q.culture);
    let out = this.all().filter((r) => {
      if (kinds.size && !kinds.has(r.kind)) return false;
      if (all.some((t) => !r.tags.includes(t))) return false;
      if (any.length && !any.some((t) => r.tags.includes(t))) return false;
      if (q.era != null && !eraFits(r, q.era)) return false;
      if (culture && !cultureFits(r, culture)) return false;
      if (q.style && !r.styles.includes(q.style)) return false;
      if (q.paid && !r.licence.commercial) return false;
      if (q.browser && !r.licence.browser_ok) return false;
      // a revoked pack never reaches a reel; a draft only when a reviewer asks for it
      if (r.culture.status === "revoked") return false;
      if (r.culture.status === "draft" && !q.allowDraft) return false;
      return true;
    });
    if (Array.isArray(q.eras) && q.eras.length) out = eraFilter(out, q.eras, q.eraMode === "any" ? "any" : "all");
    if (q.text && lc(q.text)) {
      const scored = out.map((r) => ({ r, s: textScore(r, q.text!) })).filter((x) => x.s > 0);
      scored.sort((a, b) => b.s - a.s || PRIORITIES.indexOf(a.r.priority) - PRIORITIES.indexOf(b.r.priority) || a.r.id.localeCompare(b.r.id));
      out = scored.map((x) => x.r);
    }
    const lim = typeof q.limit === "number" && q.limit > 0 ? Math.floor(q.limit) : undefined;
    return lim ? out.slice(0, lim) : out;
  }

  /**
   * The query as lines for a prompt: what to write, and what it can do. Short on purpose (08 §5.2: a shortlist of
   * 5–10 described candidates).
   */
  shortlist(q: KitQuery = {}, n = 10): string[] {
    return this.query({ ...q, limit: q.limit ?? n }).map((r) => {
      const spots = Object.keys(r.spots);
      const extra = [spots.length ? `spots: ${spots.join(", ")}` : "", r.params.length ? `can: ${r.params.join(", ")}` : ""].filter(Boolean).join("; ");
      return `${r.ref} — ${r.says}${extra ? ` (${extra})` : ""}`;
    });
  }

  /** The credit lines a reel using these parts must show (CC BY and anything else with an attribution). */
  credits(ids: string[]): string[] {
    const lines = ids.map((id) => this.get(id)).filter((r): r is KitRecord => !!r && (NEEDS_CREDIT.has(r.licence.licence) || !!r.licence.attribution) && !!r.licence.attribution);
    return [...new Set(lines.map((r) => r.licence.attribution!))];
  }

  /** Every CI problem in the catalogue (08 §5.4), one line each. */
  problems(): string[] {
    return this.all().flatMap(recordProblems);
  }
}

/** The catalogue as the engine ships it: every code-drawn part, read once. */
let shared: KitRegistry | undefined;
export function kit(): KitRegistry {
  if (!shared) shared = new KitRegistry(engineRecords());
  return shared;
}

/**
 * The era question for one shot of a staging (MASTER §1.7.1: the filter runs per shot). Reads the era track with
 * the stage's own `eraAt`, so a 1978 memory shot inside a `now` reel asks for 1978. With no track the shot is
 * timeless and every part fits.
 */
export function shotEra(staging: Pick<Staging, "eras"> | null | undefined, index: number): EraAsk {
  const now = eraAt(staging?.eras, index, 0);
  return now.year !== undefined ? { era: now.era, year: now.year } : now.era;
}

/** A query for one shot: the shot's era is added to whatever else was asked. */
export function queryForShot(staging: Pick<Staging, "eras"> | null | undefined, index: number, q: KitQuery = {}, reg: KitRegistry = kit()): KitRecord[] {
  return reg.query({ ...q, era: shotEra(staging, index) });
}
