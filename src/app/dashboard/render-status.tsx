"use client";
import { Download, Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSay } from "@/components/lang";
import { buttonVariants } from "@/components/ui/button";
import { expiresIn, VIDEO_KEEP_HOURS, visibleRender } from "@/lib/render/expiry";
import { sayTime } from "@/lib/ui/lang";

export type RenderInfo = { id: string; project_id?: string; status: string; progress: number; video_url: string | null; watermark: boolean; error: string | null; created_at: string; expires_at?: string | null; /** what this video was paid with, and whether that was given back */ charge_type?: string | null; refunded?: boolean };

/** Shows one export and polls until it finishes. */
export function RenderStatus({ initial, title }: { initial: RenderInfo; title: string }) {
  const { t, n, lang } = useSay();
  const [raw, setRender] = useState(initial);
  // the clock is read after the page has loaded, so the server's and the browser's first drawing agree
  const [now, setNow] = useState<number | null>(null);
  const render = now === null ? raw : visibleRender(raw, now);
  const active = render.status === "queued" || render.status === "rendering" || render.status === "uploading";

  useEffect(() => {
    if (!active) return;
    const i = setInterval(async () => {
      const res = await fetch(`/api/render/${render.id}`, { cache: "no-store" }).catch(() => null);
      if (res?.ok) setRender(((await res.json()) as { render: RenderInfo }).render);
    }, 2500);
    return () => clearInterval(i);
  }, [active, render.id]);

  useEffect(() => {
    setNow(Date.now());
    const i = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(i);
  }, [raw]);

  const left = render.expires_at && now !== null ? expiresIn(render.expires_at, now) : null;
  const open = render.project_id ? <Link href={`/studio/${render.project_id}`} className={buttonVariants({ size: "sm", variant: "secondary" })}>{t("রিল খুলুন", "Open the reel")}</Link> : null;
  // the credit is named only when it really came back; most failures cost nothing in the first place
  const failed = render.refunded
    ? render.charge_type === "trial" ? t("ভিডিও বানানো যায়নি। আপনার ফ্রি রিলটি ফেরত পেয়েছেন।", "The video could not be made. You have your free reel back.") : t("ভিডিও বানানো যায়নি। ক্রেডিট ফেরত দেওয়া হয়েছে।", "The video could not be made. Your credit was returned.")
    : t("ভিডিও বানানো যায়নি। আবার চেষ্টা করতে নতুন ক্রেডিট লাগবে না।", "The video could not be made. Trying again takes no new credit.");

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 rounded-[16px] border-2 border-ink/15 bg-card px-4 py-3.5 sm:px-5" data-render={render.status}>
      <div className="min-w-0 flex-1 basis-[200px]">
        <p className="truncate text-[17px] font-bold">{title}</p>
        <p className="text-[14px] text-muted-foreground">{sayTime(render.created_at, lang)}{render.watermark ? t(", ওয়াটারমার্ক আছে", ", with a watermark") : ""}</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[15px]">
        {active ? (
          <span className="flex items-center gap-2 font-semibold text-ink">
            <Loader2 className="h-4 w-4 animate-spin text-pink" /> {render.status === "queued" ? t("শুরুর অপেক্ষায়", "Waiting to start") : render.status === "uploading" ? t("সেভ হচ্ছে", "Saving") : t("ভিডিও তৈরি হচ্ছে", "Making your video")} {n(Math.round(Number(render.progress) * 100))}%
          </span>
        ) : render.status === "done" && render.video_url ? (
          <>
            {left ? <span className="font-semibold text-ink">{left.unit === "soon" ? t("এক মিনিটের কম বাকি", "Less than a minute left") : left.unit === "hour" ? t(`আর ${n(left.n)} ঘণ্টা থাকবে`, `${left.n} ${left.n === 1 ? "hour" : "hours"} left`) : t(`আর ${n(left.n)} মিনিট থাকবে`, `${left.n} ${left.n === 1 ? "minute" : "minutes"} left`)}</span> : null}
            <a href={render.video_url} target="_blank" rel="noreferrer" download className={buttonVariants({ size: "sm" })}>
              <Download className="h-4 w-4" /> {t("ডাউনলোড", "Download")}
            </a>
          </>
        ) : render.status === "expired" ? (
          <span className="text-muted-foreground">{t(`${n(VIDEO_KEEP_HOURS)} ঘণ্টা পর মুছে গেছে`, `Deleted after ${VIDEO_KEEP_HOURS} hours`)}</span>
        ) : render.status === "device" ? (
          // made on the customer's own phone or computer: the reel page goes on with it
          <><span className="text-ink">{t("অসমাপ্ত: আপনার ডিভাইসে তৈরি হচ্ছিল", "Not finished: it was being made on your device")}</span>{open}</>
        ) : (
          <><span className="font-semibold text-destructive">{failed}</span>{open}</>
        )}
      </div>
    </div>
  );
}
