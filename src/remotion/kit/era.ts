import type { KitRecord } from "./record";
import { TIMELESS } from "./timeless";

/**
 * The era ladder (MASTER §3.1) and the world era packs (11 §1.0), as year ranges, plus the era filter.
 *
 * The catalogue stores years; the director writes an era key. The filter maps the key to years and keeps a part when
 *  - it is generic (`timeless`): generic parts pass every filter;
 *  - it is tagged with that era, or with one of the same family (`mughal_court` belongs to `sultanate_mughal`);
 *  - its years overlap the era's years. Ranges include both ends, so a year on a boundary admits both packs
 *    (Partition, 1947, is both `colonial` and `pak`).
 * An era with no years (`folk_timeless`, `post_apocalypse`, or a key nobody has catalogued yet) admits only parts
 * tagged with it and timeless parts: a dated thing (a phone, a TV) never wanders into a folk tale.
 */
export type EraRange = { from: number; to: number };

const NOW = 2100; // "to the present and a little after": still-current things run to here
export const ERA_YEARS: Record<string, EraRange | null> = {
  // the Bangla ladder (MASTER §3.1)
  folk_timeless: null,
  ancient: { from: -3000, to: 1200 },
  sultanate_mughal: { from: 1200, to: 1857 },
  colonial: { from: 1757, to: 1947 },
  pak: { from: 1947, to: 1970 },
  war71: { from: 1971, to: 1971 },
  nostalgia: { from: 1972, to: 1999 },
  y2k: { from: 2000, to: 2009 },
  now: { from: 2010, to: NOW },
  future: { from: 2040, to: 9999 },
  // the world packs (11 §1.0)
  prehistoric: { from: -40000, to: -4000 },
  ancient_egypt: { from: -3100, to: -30 },
  mesopotamia: { from: -3500, to: -539 },
  classical_greece: { from: -800, to: -146 },
  rome: { from: -500, to: 476 },
  ancient_india: { from: -3300, to: 550 },
  ancient_china: { from: -1600, to: 1644 },
  medieval_europe: { from: 900, to: 1450 },
  viking: { from: 793, to: 1066 },
  feudal_japan: { from: 1185, to: 1868 },
  abbasid_court: { from: 750, to: 1258 },
  mughal_court: { from: 1526, to: 1857 },
  age_of_sail: { from: 1600, to: 1850 },
  wild_west: { from: 1860, to: 1900 },
  victorian: { from: 1837, to: 1901 },
  jazz_noir: { from: 1920, to: 1949 },
  world_wars: { from: 1914, to: 1945 },
  us_1950s: { from: 1950, to: 1962 },
  retro_80s: { from: 1980, to: 1989 },
  retro_90s: { from: 1990, to: 1999 },
  cyberpunk: { from: 2070, to: 9999 },
  space_opera: { from: 2200, to: 9999 },
  post_apocalypse: null,
};
/** Eras that share parts: a child pack uses its parent's parts and the parent uses the child's. */
export const ERA_FAMILY: Record<string, string> = {
  mughal_court: "sultanate_mughal", retro_80s: "nostalgia", retro_90s: "nostalgia", cyberpunk: "future", space_opera: "future",
};
const familyOf = (e: string) => ERA_FAMILY[e] ?? e;

/** What the filter is asked about: an era key, a year, or both (a 1978 memory inside `nostalgia`). */
export type EraAsk = string | { era?: string; year?: number };

function rangeOf(ask: EraAsk): { era?: string; range?: EraRange } {
  const o = typeof ask === "string" ? { era: ask } : ask && typeof ask === "object" ? ask : {};
  const era = typeof o.era === "string" ? o.era.trim().toLowerCase() : undefined;
  const yr = typeof o.year === "number" && Number.isFinite(o.year) ? Math.round(o.year) : undefined;
  // a year is the sharper question: it wins over the era's whole span
  if (yr !== undefined) return { era, range: { from: yr, to: yr } };
  const r = era ? ERA_YEARS[era] : undefined;
  return { era, range: r ?? undefined };
}

/** A record's own years, open ends filled in (to: null or missing = still around). */
function yearsOf(r: KitRecord): EraRange | undefined {
  if (!r.years) return undefined;
  return { from: r.years.from ?? -Infinity, to: r.years.to == null ? Infinity : r.years.to };
}

/** True when the record may appear in that era. Never throws: a junk ask is treated as "no era" (everything fits). */
export function eraFits(r: KitRecord, ask: EraAsk | undefined | null): boolean {
  if (ask == null) return true;
  const { era, range } = rangeOf(ask);
  if (!era && !range) return true;
  // the shot itself is timeless: any part fits, there is nothing to clash with
  if (era === TIMELESS && !range) return true;
  if (r.eras.includes(TIMELESS) && !r.years) return true;
  if (era && r.eras.some((e) => e === era || familyOf(e) === familyOf(era))) return true;
  const own = yearsOf(r);
  if (own && range) return own.from <= range.to && range.from <= own.to;
  // tagged with era keys only, none of them this one: ask each tagged era's years
  if (range) return r.eras.some((e) => { const er = ERA_YEARS[e]; return !!er && er.from <= range.to && range.from <= er.to; });
  return false;
}

/** Keeps the records that fit EVERY era asked (a part reused across all shots) or ANY of them. */
export function eraFilter(records: KitRecord[], asks: EraAsk[], mode: "all" | "any" = "all"): KitRecord[] {
  const list = asks.filter((a) => a != null);
  if (!list.length) return records;
  return records.filter((r) => (mode === "all" ? list.every((a) => eraFits(r, a)) : list.some((a) => eraFits(r, a))));
}
