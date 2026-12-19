import { matchProp, normWords, propDef, propFor, tintFromWords } from "../prop";
import type { PropOpts, PropPlan } from "../prop/types";
import { ALL_PACKS } from "./registry";
import type { Pack, PackProp } from "./types";

/**
 * Pack props (MASTER §3.1 column "props"): each is a catalogue prop seen through a pack (a papyrus scroll is the
 * letter builder in papyrus colour; a petromax is the hurricane builder, lit). The prop catalogue (prop/catalog.ts)
 * keeps its lookup table private, so pack props are resolved HERE and drawn by the catalogue's own builders through
 * `propFor`: they vary by seed, take states and era swaps exactly like any catalogue prop.
 *
 *   packPropFor("papyrus", { packs: ["ancient_egypt"], seed: 3 })   → the letter builder, tinted, named "papyrus scroll"
 *   packPropFor("tea cup", { packs: ["garment_factory"] })          → the catalogue's own tea cup (packs never shadow it)
 *
 * Matching order: (1) a pack prop's id; (2) words of a pack prop in the ACTIVE packs; (3) the catalogue; (4) words of
 * any pack prop, but only when the catalogue found nothing (so a pack can fill a gap, never steal a word). Never throws.
 */
type Entry = { word: string; prop: PackProp; pack: Pack };
let INDEX: Entry[] | undefined;
function index(): Entry[] {
  if (INDEX) return INDEX;
  const out: Entry[] = [];
  for (const pack of ALL_PACKS) for (const p of pack.props) for (const w of new Set([p.id.replace(/_/g, " "), p.name.en, p.name.bn, ...p.aka].map(normWords).filter(Boolean))) out.push({ word: w, prop: p, pack });
  out.sort((a, b) => b.word.length - a.word.length);
  return (INDEX = out);
}
const isLatin = (s: string) => /^[\x00-\x7f]+$/.test(s);
const has = (t: string, w: string) => (isLatin(w) ? new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}\\p{N}])`, "u").test(t) : t.includes(w));

/** Every pack prop by id. */
export function packPropOf(id: unknown): { prop: PackProp; pack: Pack } | undefined {
  if (typeof id !== "string") return undefined;
  const k = id.trim().toLowerCase();
  for (const pack of ALL_PACKS) { const p = pack.props.find((x) => x.id === k); if (p) return { prop: p, pack }; }
  return undefined;
}

/** Which pack prop some words name, among `packs` (all packs when undefined). */
export function matchPackProp(raw: unknown, packs?: readonly string[]): { prop: PackProp; pack: Pack } | undefined {
  const t = normWords(raw);
  if (!t) return undefined;
  const byId = packPropOf(t.replace(/\s+/g, "_"));
  if (byId && (!packs || packs.includes(byId.pack.id))) return byId;
  for (const e of index()) {
    if (packs && !packs.includes(e.pack.id)) continue;
    if (e.word.length < 2) continue;
    if (e.word === t || has(t, e.word)) return { prop: e.prop, pack: e.pack };
  }
  return undefined;
}

export type PackPropOpts = PropOpts & {
  /** the packs active in this reel or shot (their props win words over the catalogue's) */
  packs?: readonly string[];
};

/**
 * A PropPlan for words or an id, with pack props in play. Returns the catalogue's own plan when no pack prop applies.
 * A pack prop's plan carries its own id, names and description, the base it was built from in `params.packBase`, and
 * its pack in the tags (`pack:<id>`) and notes, so a reviewer can trace it.
 */
export function packPropFor(what: unknown, opts: PackPropOpts = {}): PropPlan {
  const o = opts && typeof opts === "object" ? opts : {};
  const packs = Array.isArray(o.packs) ? o.packs.filter((x): x is string => typeof x === "string") : undefined;
  let hit: { prop: PackProp; pack: Pack } | undefined;
  try {
    hit = packPropOf(typeof what === "string" ? what.trim().toLowerCase().replace(/\s+/g, "_") : undefined);
    if (!hit && packs?.length) hit = matchPackProp(what, packs);
    if (!hit) {
      const m = matchProp(what);
      if (m.how === "none") hit = matchPackProp(what);
    }
  } catch { hit = undefined; }
  if (!hit || !propDef(hit.prop.base)) return propFor(what, o);
  const { prop, pack } = hit;
  // the words' own state and colour still count ("a broken red lantern"), the pack's defaults fill the gaps
  // (the base is drawn by its id, so the phrase's other words can never pick a different catalogue prop)
  const text = typeof what === "string" ? what : "";
  const tint = o.tint ?? tintFromWords(text) ?? prop.tint;
  const base = propFor(prop.base, {
    ...o,
    ...(tint ? { tint } : {}),
    ...(o.text === undefined && prop.text ? { text: prop.text } : {}),
    state: o.state ?? [prop.state ?? "", text].filter(Boolean),
  });
  const notes = base.notes.filter((n) => !/nothing in the catalogue is called/.test(n));
  notes.push(`prop: ${prop.name.en} from the ${pack.name.en} pack, drawn by the ${base.id} builder${pack.review.status === "pending" ? " (reviewer sign-off pending)" : ""}`);
  return {
    ...base, id: prop.id, name: prop.name, says: prop.says, matched: base.matched === "swap" ? "swap" : "name",
    params: { ...base.params, packBase: base.id, pack: pack.id }, signature: `${prop.id}:${base.signature.split(":")[1] ?? base.signature}`,
    tags: [...new Set([...base.tags, `pack:${pack.id}`])], notes,
  };
}

/** The pack props as short lines for a prompt, by pack. */
export function packPropMenu(packs?: readonly string[]): string[] {
  return ALL_PACKS.filter((p) => !packs || packs.includes(p.id)).flatMap((pack) => pack.props.map((p) => `${p.id} — ${p.name.en} / ${p.name.bn} (${pack.id})`));
}
