import { mix } from "../place/light";
import { partOf } from "../place/parts";
import type { BasePalette, LayerName, PartUse, PlacePlan, PlanLayer } from "../place/types";
import { DEPTH } from "../place/types";
import { hash32, rand } from "../stage/seed";
import type { OverlaySlot, RegionOverlay } from "./types";

/**
 * Region overlays (MASTER §3.2; 01 §3.1): data that bends ANY place towards a Bangla region without a new recipe.
 * A village yard in Sylhet sits under tea hills; the same yard on the coast has jhau and coconut and a storm mast;
 * on a northern char it is sand and kash; in Rajshahi it stands among mango orchards.
 *
 * An overlay changes a finished PlacePlan (pure, deterministic, keyed on the plan's own seed):
 *   - `far`: generic far strips (treeline, field horizon) become the region's own;
 *   - `add`: a few seeded parts per layer (outdoors by default);
 *   - `tint`: the palette leans towards the region's colours (red Sylhet earth, Rajshahi's dusty summer);
 *   - `people`, `dialect`: hints for the casting and voice systems (dialect is never the joke, rule 9).
 * Interiors get only the palette lean and a note: a room does not move to the hills.
 *
 * Respect: the Chattogram hills overlay is LANDSCAPE ONLY. Hill Tracts peoples (Chakma, Marma, Tripura, Mro, Bawm
 * and others) are never drawn through it: MASTER moved them to reviewed community packs (rules 10, 48, 49).
 */
import { F, GENERIC_FAR, REGIONS, REGION_IDS, regionOf, matchRegion } from "./regiondata";
export { REGIONS, REGION_IDS, regionOf, matchRegion };

const span = (v: number | [number, number] | undefined, r: number, d: number) => (v === undefined ? d : typeof v === "number" ? v : v[0] + (v[1] - v[0]) * r);
/** the overlay's own slots run with the plan's seed (a small cousin of plan.ts runSlots: no gaps, no era swaps beyond the part's years) */
function runOverlay(slots: OverlaySlot[], plan: PlacePlan, seed: number, notes: string[]): Partial<Record<LayerName, PartUse[]>> {
  const out: Partial<Record<LayerName, PartUse[]>> = {};
  slots.forEach((sl, si) => {
    if ((sl.outdoorOnly ?? true) && !plan.outdoor) return;
    const k0 = `rg.${si}`;
    if (sl.p !== undefined && rand(seed, `${k0}.p`) >= sl.p) return;
    const [a, b] = sl.n ?? [1, 1];
    const n = a + Math.floor(rand(seed, `${k0}.n`) * (b - a + 1));
    const [x0, x1] = sl.x ?? [0.5, 0.5];
    for (let k = 0; k < n; k++) {
      const kk = `${k0}.${k}`;
      const id = sl.from[Math.min(sl.from.length - 1, Math.floor(rand(seed, `${kk}.part`) * sl.from.length))];
      const def = partOf(id);
      if (!def) { notes.push(`region: unknown part "${id}" left out`); continue; }
      const y0 = plan.mods.year;
      if ((def.years?.from !== undefined && y0 < def.years.from) || (def.years?.to !== undefined && y0 > def.years.to)) continue;
      if (def.culture && !def.culture.includes(plan.mods.culture)) continue;
      const r = rand(seed, `${kk}.x`);
      let x: number;
      if (sl.edges) { const side = k % 2; const lo = side ? Math.max(x0, 0.74) : x0, hi = side ? x1 : Math.min(x1, 0.26); x = (lo + (hi - lo) * r) * 1080; }
      else x = (x0 === x1 ? x0 : x0 + ((k + 0.5 + (r - 0.5) * 0.8) / n) * (x1 - x0)) * 1080;
      const flip = !!sl.flip && rand(seed, `${kk}.f`) < 0.5;
      (out[sl.layer] ??= []).push({ part: def.id, x: Math.round(x * 10) / 10, y: Math.round(span(sl.y, rand(seed, `${kk}.y`), F) * 10) / 10, s: Math.round(span(sl.s, rand(seed, `${kk}.s`), 1) * 1000) / 1000, ...(flip ? { flip } : {}), v: rand(seed, `${kk}.v`), ...(def.strip ? { w: sl.w ?? 1080 } : {}), ...(sl.o ? { o: { ...sl.o } } : {}) });
    }
  });
  return out;
}

/**
 * A place plan bent towards a region. Pure: the same plan and region always give the same result; the plan's own
 * layout is untouched (an overlay only swaps far strips, adds a few parts and leans the palette). An unknown region
 * returns the plan unchanged with a note. Never throws.
 */
export function withRegion(plan: PlacePlan, region: unknown): PlacePlan {
  try {
    const r = typeof region === "object" && region && "id" in (region as object) ? (region as RegionOverlay) : regionOf(region) ?? matchRegion(region);
    if (!plan || !Array.isArray(plan.layers)) return plan;
    if (!r) return { ...plan, notes: [...(plan.notes ?? []), `region: "${String(region).slice(0, 40)}" is not a known region; the place is unchanged`] };
    const notes = [...plan.notes];
    const seed = hash32(`${plan.seed >>> 0}|region|${r.id}`);
    // 1. palette lean (indoors too: the light and the earth of a region show through a window and a floor)
    const pal: BasePalette = { ...plan.pal, plaster: [...plan.pal.plaster], cloth: [...plan.pal.cloth], sign: [...plan.pal.sign] };
    const k = r.tintK ?? 0.3;
    for (const [key, hex] of Object.entries(r.tint ?? {})) {
      const cur = (pal as Record<string, unknown>)[key];
      if (typeof cur === "string" && typeof hex === "string") (pal as Record<string, unknown>)[key] = mix(cur, hex, k);
    }
    if (!plan.outdoor) {
      notes.push(`region ${r.id}: an interior keeps its room; only the palette leans to the region`);
      return { ...plan, pal, notes, region: r.id } as PlacePlan & { region: string };
    }
    // 2. far strips: generic ones become the region's
    const layers: PlanLayer[] = plan.layers.map((l) => ({ ...l, items: l.items.map((u, i) => {
      if (l.name !== "far" || !r.far?.length || !GENERIC_FAR.has(u.part)) return u;
      const id = r.far[Math.min(r.far.length - 1, Math.floor(rand(seed, `far.${i}`) * r.far.length))];
      return partOf(id) ? { ...u, part: id } : u;
    }) }));
    // 3. added parts, behind the plan's own in the same layer (they dress, never cover the action)
    const extra = runOverlay(r.add, plan, seed, notes);
    for (const [name, items] of Object.entries(extra) as [LayerName, PartUse[]][]) {
      if (!items.length) continue;
      const at = layers.find((l) => l.name === name);
      if (at) at.items = [...items, ...at.items];
      else layers.push({ name, depth: DEPTH[name], items });
    }
    const ORDER: LayerName[] = ["sky", "far", "mid", "ground", "near", "framers"];
    layers.sort((a, b) => ORDER.indexOf(a.name) - ORDER.indexOf(b.name));
    return { ...plan, pal, layers, notes, region: r.id } as PlacePlan & { region: string };
  } catch (e) {
    return { ...plan, notes: [...(plan?.notes ?? []), `region: could not apply (${(e as Error).message}); the place is unchanged`] };
  }
}
