import { PROPS } from "../prop/catalog";
import { propFor } from "../prop/plan";
import { LOOKS } from "../looks";
import { ENGINE_LICENCE, STYLE_IDS, readRecord, type KitRecord } from "./record";
import { KitRegistry } from "./registry";

/**
 * Catalogue records for the prop system (src/remotion/prop): one `prop` record per catalogue entry (`vehicle` for the
 * small vehicles), with its family, names in English and Bangla, words, years, sockets, states and grip. They live in
 * their own registry, `propKit()`, like the place records, so the engine registry (`kit()`, whose count check:kit
 * pins to the engine's own lists) is unchanged.
 *
 * Style claims are honest: every prop draws in the three 2D styles (Flat Cartoon as built, Stickman and Notebook
 * Doodle through their pens); Toon World has no 3D prop builder yet, so a P0 prop reports that gap through
 * recordProblems and check:props lists it as the known 3D gap.
 */
const STYLES_2D = STYLE_IDS.filter((s) => !LOOKS[s].threeD);
/** the sockets each prop exposes, as the kit names them (grip, seat_1, top...) — read from a plan of seed 0 */
export function propRecords(notes: string[] = [], socketsOf?: (id: string) => string[]): KitRecord[] {
  const out: KitRecord[] = [];
  for (const p of PROPS) {
    const sockets = socketsOf ? socketsOf(p.id) : p.hold ? ["grip"] : [];
    const rec = readRecord({
      id: `${p.family === "vehicle" ? "vehicle" : "prop"}.${p.id}`, kind: p.family === "vehicle" ? "vehicle" : "prop", ref: p.id,
      name: p.name, aliases: p.aka.slice(0, 20), family: p.family, tags: [...p.tags, p.family, ...(p.namedOnly ? ["named_only"] : [])],
      ...(p.years ? { years: { from: p.years.from, to: p.years.to ?? null } } : {}),
      culture: { regions: p.tags.includes("bangla") ? ["bd", "in-wb"] : ["global"] },
      footprint: p.foot === "body" ? "body" : p.foot,
      ...(p.cm ? { size: { m: p.cm.map((c) => c / 100) } } : {}),
      sockets, states: p.states, params: [...p.states.filter((s) => ["open", "fill", "wear"].includes(s)), "seed", "tint"],
      styles: STYLES_2D, licence: ENGINE_LICENCE("prop/catalog.ts"), priority: p.priority ?? "P0", says: p.says,
      ...(p.swap ? { substitutes: [`${PROPS.find((q) => q.id === p.swap)?.family === "vehicle" ? "vehicle" : "prop"}.${p.swap}`] } : {}),
    }, notes);
    if (rec) out.push(rec);
  }
  return out;
}

let shared: KitRegistry | undefined;
/** the prop catalogue, queryable like the engine kit (by era, culture, tags, words, kind prop/vehicle) */
export function propKit(): KitRegistry {
  return (shared ??= new KitRegistry(propRecords([], (id) => Object.keys(propFor(id).sockets))));
}
