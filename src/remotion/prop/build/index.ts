import { DEVICES, LIGHTS, PAPER } from "./devices";
import { FURNITURE } from "./furniture";
import { INSTRUMENTS, MEDICAL, NATURE, RELIGIOUS, TOOLS, TOYS, WEAPONS_COMIC, WEARABLES } from "./tools";
import { VEHICLES } from "./vehicles";
import { FOOD, VESSELS, type Builder, type Ctx } from "./vessels";
import { WORLD } from "./world";

/** Every builder by kind: the families' drawers in one table (plan.ts looks a prop's `kind` up here). */
export const BUILDERS: Record<string, Builder> = {
  ...VESSELS, ...FOOD, ...FURNITURE, ...INSTRUMENTS, ...TOOLS, ...WEAPONS_COMIC, ...TOYS, ...NATURE, ...RELIGIOUS, ...MEDICAL, ...WEARABLES,
  ...DEVICES, ...LIGHTS, ...PAPER, ...VEHICLES, ...WORLD,
};
export type { Builder, Ctx };
