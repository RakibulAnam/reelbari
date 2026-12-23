"use client";
import dynamic from "next/dynamic";
import { SAMPLE_TIMELINES } from "@/remotion/samples";
import type { TemplateId } from "@/remotion/schema";

const VideoPreview = dynamic(() => import("@/components/video-preview").then((m) => m.VideoPreview), {
  ssr: false,
  loading: () => <div className="aspect-[9/16] w-full animate-pulse rounded-[16px] bg-background/20" />,
});

export function TemplatePlayer({ id, appName }: { id: TemplateId; appName: string }) {
  return (
    <div className="mx-auto w-full max-w-[340px] rotate-[1.5deg] rounded-[32px] border-4 border-ink bg-ink p-2 shadow-[10px_10px_0_#e5007e] md:max-w-none">
      <VideoPreview timeline={SAMPLE_TIMELINES[id]} watermark={false} appName={appName} />
    </div>
  );
}
