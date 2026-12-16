import { SAMPLE_TIMELINES } from "@/remotion/samples";
import { computeTimelineMeta } from "@/remotion/meta";
import { LAUNCH_TEMPLATES, TEMPLATE_INFO, type TemplateId } from "@/remotion/schema";

/** The landing page treats templates like titles in a streaming catalogue. */
export type CatalogItem = {
  id: TemplateId;
  name: string;
  nameBn: string;
  description: string;
  bestFor: string;
  color: string;
  tags: string[];
  sampleSeconds: number;
  sampleTitle: string;
};

const LOOK: Partial<Record<TemplateId, { color: string; tags: string[] }>> = {
  toonWorld: { color: "#1fa37a", tags: ["2D people", "3D world", "Any story"] },
  flatCartoon: { color: "#ffb627", tags: ["2D cartoon", "Clean paint", "Skits"] },
  notebookDoodle: { color: "#3aa7ff", tags: ["Ballpoint", "Highlighter", "Paper"] },
  stickman: { color: "#1d1b1a", tags: ["Stick figures", "Minimal", "Stories"] },
};

export const CATALOG: CatalogItem[] = LAUNCH_TEMPLATES.map((id) => {
  const sample = SAMPLE_TIMELINES[id];
  const meta = computeTimelineMeta(sample, null);
  return {
    id,
    ...TEMPLATE_INFO[id],
    ...(LOOK[id] ?? { color: "#ffc21a", tags: [] }),
    sampleSeconds: Math.round(meta.durationInFrames / meta.fps),
    sampleTitle: sample.title,
  };
});

export const byId = (id: TemplateId) => CATALOG.find((c) => c.id === id)!;
const launch = new Set<string>(LAUNCH_TEMPLATES);

export const SHELVES: { title: string; ids: TemplateId[]; wide?: boolean }[] = ([
  { title: "চরিত্র দিয়ে গল্প", ids: ["toonWorld", "stickman", "flatCartoon"] },
  { title: "তথ্য আর ব্যাখ্যা", ids: ["notebookDoodle", "stickman", "toonWorld"] },
  { title: "সবগুলো আর্ট স্টাইল", ids: [...LAUNCH_TEMPLATES] },
] as { title: string; ids: TemplateId[]; wide?: boolean }[]).map((s) => ({ ...s, ids: s.ids.filter((id) => launch.has(id)) })); // only styles on offer

/** Billboard rotation order. */
export const FEATURED: TemplateId[] = (["toonWorld", "stickman", "flatCartoon", "notebookDoodle"] as TemplateId[]).filter((id) => launch.has(id));

/** "Make with this": open the new-reel form with this template picked, via sign-in when needed. */
export function makeWithHref(startHref: string, id: TemplateId) {
  void startHref;
  return `/studio/new?template=${id}`;
}
