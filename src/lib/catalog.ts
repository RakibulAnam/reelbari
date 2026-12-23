import { SAMPLE_TIMELINES } from "@/remotion/samples";
import { computeTimelineMeta } from "@/remotion/meta";
import { LOOKS } from "@/remotion/looks";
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

/** "Make with this": open the new-reel form with this template picked, via sign-in when needed. */
export function makeWithHref(startHref: string, id: TemplateId) {
  void startHref;
  return `/studio/new?template=${id}`;
}
