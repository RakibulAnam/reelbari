import { COSTUME_BY_ID } from "../character/look/costume";
import { ERA_FAMILY, ERA_YEARS } from "../kit/era";
import { ALL_PACKS } from "./registry";

/**
 * The half of installPacks (install.ts) the studio needs to dress people from a pack: the packs' costume rows in the
 * look kit's lookup table and the two eras the era ladder lacks. It carries no drawing code (install.ts also
 * registers the packs' art parts, which pull in the place renderers), so a server process can call it. Idempotent;
 * like install.ts it only adds ids that did not exist, and never touches the list the general picker draws from,
 * so castLook dresses everyone else exactly as before. Never throws.
 */
let done = false;
const PACK_ERAS: Record<string, { from: number; to: number }> = { joseon: { from: 1392, to: 1897 }, ottoman_safavid: { from: 1450, to: 1750 } };
const PACK_ERA_FAMILY: Record<string, string> = { ottoman_safavid: "abbasid_court" };

export function installPackLooks(): void {
  if (done) return;
  done = true;
  try {
    for (const pack of ALL_PACKS) for (const c of pack.costumes) if (!COSTUME_BY_ID[c.id]) COSTUME_BY_ID[c.id] = c;
    for (const [k, v] of Object.entries(PACK_ERAS)) if (!(k in ERA_YEARS)) ERA_YEARS[k] = v;
    for (const [k, v] of Object.entries(PACK_ERA_FAMILY)) if (!(k in ERA_FAMILY)) ERA_FAMILY[k] = v;
  } catch { /* a pack row that cannot be added leaves that person dressed by the look kit alone */ }
}
