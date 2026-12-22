"use client";
import { Download, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";
import { timeLeft, VIDEO_KEEP_HOURS, visibleRender } from "@/lib/render/expiry";

export type RenderInfo = { id: string; status: string; progress: number; video_url: string | null; watermark: boolean; error: string | null; created_at: string; expires_at?: string | null };

/** Shows one export and polls until it finishes. */
export function RenderStatus({ initial, title }: { initial: RenderInfo; title: string }) {
  const [raw, setRender] = useState(initial);
  // the clock is read after the page has loaded, so the server's and the browser's first drawing agree
  const [now, setNow] = useState<number | null>(null);
  const render = now === null ? raw : visibleRender(raw, now);
  const active = render.status === "queued" || render.status === "rendering" || render.status === "uploading";

  useEffect(() => {
    if (!active) return;
    const t = setInterval(async () => {
      const res = await fetch(`/api/render/${render.id}`, { cache: "no-store" });
      if (res.ok) setRender(((await res.json()) as { render: RenderInfo }).render);
    }, 2500);
    return () => clearInterval(t);
  }, [active, render.id]);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [raw]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-border bg-card px-5 py-4">
      <div>
        <div className="font-semibold">{title}</div>
        <div className="text-xs text-muted-foreground">{formatDateTime(render.created_at)}</div>
      </div>
      <div className="flex items-center gap-3">
        {render.watermark ? <Badge variant="muted">Watermarked</Badge> : null}
        {active ? (
          <span className="flex items-center gap-2 text-sm text-primary">
            <Loader2 className="h-4 w-4 animate-spin" /> {render.status === "queued" ? "Waiting to start" : render.status === "uploading" ? "Saving" : "Making your video"} {Math.round(Number(render.progress) * 100)}%
          </span>
        ) : render.status === "done" && render.video_url ? (
          <>
            {render.expires_at && now !== null ? <span className="text-sm font-semibold text-ink">{timeLeft(render.expires_at, now)}</span> : null}
            <a href={render.video_url} target="_blank" rel="noreferrer" download className={buttonVariants({ size: "sm" })}>
              <Download className="h-4 w-4" /> Download MP4
            </a>
          </>
        ) : render.status === "expired" ? (
          <Badge variant="muted">Expired: deleted after {VIDEO_KEEP_HOURS} hours</Badge>
        ) : render.status === "device" ? (
          // made on the customer's own phone or computer: the reel page goes on with it
          <Badge variant="muted">Being made on your device. Open the reel to continue.</Badge>
        ) : (
          <Badge variant="destructive" title={render.error ?? undefined}>
            Failed. Your credit was refunded.
          </Badge>
        )}
      </div>
    </div>
  );
}
