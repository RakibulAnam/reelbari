import { BUILT_PARTS } from "./built";
import { FRAME_PARTS } from "./framers";
import { GROUND_PARTS } from "./ground";
import type { PartDef } from "./kit";
import { DRESS_PARTS, FURN_PARTS } from "./props";
import { ROOM_PARTS } from "./room";
import { FAR_PARTS, SKY_PARTS } from "./sky";
import { eachThing } from "../things";
import { thingPart } from "./things";
import { VEG_PARTS } from "./veg";

export * from "./kit";
/** Every art part of the place system, by id (02 §7.2–7.3 classes A–L). */
export const PART_LIST: PartDef[] = [...SKY_PARTS, ...FAR_PARTS, ...BUILT_PARTS, ...GROUND_PARTS, ...ROOM_PARTS, ...VEG_PARTS, ...FURN_PARTS, ...DRESS_PARTS, ...FRAME_PARTS].map((p) => ({ ...p, says: p.name.en }));
export const PARTS: Record<string, PartDef> = Object.fromEntries(PART_LIST.map((p) => [p.id, p]));
eachThing((id) => { const p = thingPart(id); PART_LIST.push((PARTS[id] = { ...p, says: p.name.en })); });
/** a part by id (undefined for an unknown id: the planner leaves it out with a note) */
export const partOf = (id: unknown): PartDef | undefined => (typeof id === "string" ? PARTS[id] : undefined);
