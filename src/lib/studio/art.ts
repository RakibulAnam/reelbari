import { z } from "zod";
import type { SceneTimeline, TemplateId } from "../../remotion/schema";
import { ask, pick, str, type Caller, type Source } from "./ask";
import type { Brief, Look } from "./brief";
import { MAX_PIECES, palettesFor, surfacesFor } from "./palettes";
import { STAFF } from "./staff";
import { reelPackOf } from "./kit6";

/**
 * The Art Director: picks the reel's palette by name and how full its sets are. Code turns the name into
 * colours (palettes.ts): no model writes a hex, each place gets one dominant hue, and every person a clothes
 * colour nobody else has.
 */
const STYLE_NOTE: Record<TemplateId, string> = {
  toonWorld: "flat cut-out people in a lit 3D world",
  flatCartoon: "a flat 90s TV cartoon with dark outlines",
  notebookDoodle: "ballpoint and highlighter on a notebook page",
  stickman: "stick figures on a grey diagram; colour is only an accent",
};
export const ArtSchema = z.object({ why: str(240), palette: str(24), warmth: str(8), density: str(8) });
export type ArtChoice = { why: string; palette: string; warmth: Look["warmth"]; density: Look["density"] };

export function artSystem(style: TemplateId): string {
  const list = palettesFor(style);
  return `${STAFF.art.opening}
You choose the ONE palette the whole reel is painted in, so every scene looks like the same film and fits the story's mood. You also say how full the sets are.
You do NOT decide: any colour code, who wears what, what is in a set, camera.

Art style: ${STYLE_NOTE[style] ?? STYLE_NOTE.flatCartoon}.
palette, one of:
${list.map((p) => `- ${p.id}: ${p.note}`).join("\n")}
warmth: warm | neutral | cool (the feeling of the rooms).
density: sparse | normal. Choose sparse unless the story needs busy places; a phone screen is small and full sets look cramped.

Example story: "A boy hides his exam result from his mother at night." Tone: tense comedy.
Example answer: {"why":"A night-time secret at home: a cool, quiet look makes the boy's panic funnier.","palette":"${list[Math.min(2, list.length - 1)].id}","warmth":"cool","density":"sparse"}

Return ONLY JSON: { "why", "palette", "warmth", "density" }`;
}

export const artFallback = (style: TemplateId): ArtChoice => ({ why: "the style's house look", palette: palettesFor(style)[0].id, warmth: "neutral", density: "sparse" });

export async function chooseLook(call: Caller | null, t: SceneTimeline, seed: Brief, deadline?: number): Promise<{ art: ArtChoice; source: Source }> {
  const list = palettesFor(t.template);
  // Phases 6–7: a reel set in a pack's world (a 1920s city, a tea garden, an Edo village) is told the pack's own colours
  const reel = reelPackOf(t, seed);
  const packLine = reel.pack ? `\nSet in: ${reel.pack.name.en} (${reel.pack.era}); its colours: ${reel.pack.palette.swatches.slice(0, 6).join(", ")}. Choose the palette nearest them.` : "";
  const { value, source } = await ask(call, "art", {
    system: artSystem(t.template),
    user: `Story: ${seed.logline}\nTone: ${seed.tone || "light"}\nGenre: ${seed.genre.join(", ") || "not said"}\nWhere and when: ${seed.places.map((p) => `${p.name} (${p.time})`).join("; ")}\nFirst line: ${t.scenes[0]?.voiceover ?? ""}\nLast line: ${t.scenes[t.scenes.length - 1]?.voiceover ?? ""}${packLine}\n\nChoose. Return the JSON now.`,
    schema: ArtSchema,
    // a palette that is not on the list is the answer that cannot be used
    repair: (raw): ArtChoice | null => (list.some((p) => p.id === (raw.palette ?? "").toLowerCase()) ? { why: raw.why ?? "", palette: raw.palette!.toLowerCase(), warmth: pick(["warm", "neutral", "cool"] as const, raw.warmth, "neutral"), density: pick(["sparse", "normal"] as const, raw.density, "sparse") } : null),
    fallback: () => artFallback(t.template),
    maxTokens: STAFF.art.maxTokens, temperature: STAFF.art.temperature, timeoutMs: STAFF.art.timeoutMs, deadline, label: "art director",
  });
  return { art: value, source };
}

/** The Art Director's choice as colours, for the places the Supervisor found. */
export function resolveLook(brief: Brief, art: ArtChoice): Look {
  const list = palettesFor(brief.style);
  const pal = list.find((p) => p.id === art.palette) ?? list[0];
  const max = MAX_PIECES[brief.style] ?? 4;
  return {
    palette: pal.id, why: art.why, warmth: art.warmth, density: art.density,
    // the art style's ceiling; a sparse reel keeps one fewer where there is room to
    maxPieces: art.density === "sparse" ? Math.max(3, max - 1) : max,
    clothes: pal.clothes, bottoms: pal.bottoms, accent: pal.accent,
    places: surfacesFor(pal, brief.places, art.warmth).map(({ wall, floor }) => ({ wall, floor })),
  };
}
