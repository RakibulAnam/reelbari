/** The words of the story record and of what the film shows are the project's own (src/lib/story/types.ts); only a bench story is a type of the bench. */
import type { Fact } from "../../../src/lib/story/types";
export { DO, FEEL, POSE, REL, WORLD } from "../../../src/lib/story/types";
export type { Do, Fact, Fault, Feel, Is, Look, Pose, Rel, Seen, SeenBody, SeenDeed, World } from "../../../src/lib/story/types";

/**
 * A fact is one thing a viewer WITHOUT sound could see, written from the text alone. `a|b` = either is right.
 * is, holds, wears, lies, world, feel, count, not: true at the END of sentence s. deed, says: happens DURING it.
 */
export type Named = { what?: string; /** names the script, the cast list and the props may use for it, as a pattern */ aka: string };
export type Story = { id: string; lang: "bn" | "en"; kind: string[]; tags: string[]; style: string; /** what the user typed, letter by letter */ text: string;
  /** the text cut by hand; each one stands in `text` word for word, in this order */ sentences: string[];
  cast: Record<string, Named>; things: Record<string, Named>; facts: Fact[] };
