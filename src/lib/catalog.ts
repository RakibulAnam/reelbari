import { SAMPLE_TIMELINES } from "@/remotion/samples";
import { computeTimelineMeta } from "@/remotion/meta";
import { LOOKS } from "@/remotion/looks";
import { FORMAT_STYLES, LAUNCH_TEMPLATES, TEMPLATE_INFO, type TemplateId } from "@/remotion/schema";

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

export const CATALOG: CatalogItem[] = LAUNCH_TEMPLATES.map((id) => {
  const sample = SAMPLE_TIMELINES[id];
  const meta = computeTimelineMeta(sample, null);
  return {
    id,
    ...TEMPLATE_INFO[id],
    ...LOOKS[id].shelf,
    sampleSeconds: Math.round(meta.durationInFrames / meta.fps),
    sampleTitle: sample.title,
  };
});

export const byId = (id: TemplateId) => CATALOG.find((c) => c.id === id)!;

export const SHELVES: { title: string; ids: TemplateId[]; wide?: boolean }[] = [
  { title: "চরিত্র দিয়ে গল্প", ids: LAUNCH_TEMPLATES.filter((id) => LOOKS[id].suits.story) },
  { title: "তথ্য আর ব্যাখ্যা", ids: [...FORMAT_STYLES.explainer] },
  { title: "সবগুলো আর্ট স্টাইল", ids: [...LAUNCH_TEMPLATES] },
];

/** Billboard rotation order. */
export const FEATURED: TemplateId[] = [...LAUNCH_TEMPLATES];

/** "Make with this": open the new-reel form with this template picked, via sign-in when needed. */
export function makeWithHref(startHref: string, id: TemplateId) {
  void startHref;
  return `/studio/new?template=${id}`;
}
