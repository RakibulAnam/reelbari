import { mapLooks } from "@/remotion/looks";
import type { TemplateId } from "@/remotion/schema";

/**
 * Ready ideas per art style, for people who want a reel but have no idea yet. Picking one fills the
 * text box; the AI still analyses it like anything the user writes. Ideas only: no scripts, names or looks.
 * Each style's are in its own file (src/remotion/looks/<id>.ts).
 */
export type Starter = { bn: string; en: string };
export const STARTERS: Record<TemplateId, Starter[]> = mapLooks((l) => l.starters);
