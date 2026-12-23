"use client";
import dynamic from "next/dynamic";
import { SAMPLE_TIMELINES } from "@/remotion/samples";
import type { TemplateId } from "@/remotion/schema";

const VideoPreview = dynamic(() => import("@/components/video-preview").then((m) => m.VideoPreview), {
  ssr: false,
  // the poster behind it shows through until the player is here
  loading: () => <div className="aspect-[9/16] w-full" />,
});

export function TemplatePlayer({ id, appName }: { id: TemplateId; appName: string }) {
  return (
    <div className="mx-auto w-full max-w-[340px] rotate-[1.5deg] rounded-[32px] border-4 border-ink bg-ink p-2 shadow-[10px_10px_0_#e5007e] md:max-w-none">
      <div className="rounded-[16px] bg-cover bg-center" style={{ backgroundImage: `url(/showcase/${id}-9x16.jpg)` }}>
        <VideoPreview timeline={SAMPLE_TIMELINES[id]} watermark={false} appName={appName} />
      </div>
    </div>
  );
}
