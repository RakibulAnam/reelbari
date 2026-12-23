"use client";
import { Check, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSay } from "@/components/lang";
import { Steps } from "@/components/studio/steps";
import { buttonVariants } from "@/components/ui/button";
import type { JobView } from "@/lib/jobs/view";
import type { VersionsView } from "@/lib/versions";

/** Asks how the reel's background work is until it is over. */
export async function pollJob(projectId: string, onJob: (j: JobView) => void, signal: AbortSignal): Promise<{ job: JobView | null; timeline?: unknown; warning?: string; reel?: VersionsView; version?: number }> {
  for (let missed = 0; ; ) {
    signal.throwIfAborted();
    let wait = 2000;
    try {
      const r = await fetch(`/api/projects/${projectId}/job`, { cache: "no-store", signal });
      if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { final: r.status < 500 });
      const d = (await r.json()) as { job: JobView | null; timeline?: unknown; warning?: string; reel?: VersionsView; version?: number };
      missed = 0;
      if (!d.job || d.job.status === "done" || d.job.status === "failed") return d;
      onJob(d.job);
      if (d.job.status === "waiting") wait = 60_000;
    } catch (e) {
      // a lost connection or a server that restarts: the work goes on, so the page keeps asking
      if (signal.aborted || (e as { final?: boolean }).final) throw e;
      wait = Math.min(15_000, 2000 * ++missed);
    }
    await new Promise((ok) => setTimeout(ok, wait));
  }
}

/** How far the work is, in three steps the user understands. The first make and "make it again" look the same. */
export function JobSteps({ job }: { job: JobView }) {
  const { t, n } = useSay();
  const at = job.step === "voice" ? 2 : job.step === "write" || job.step === "stage" || job.kind === "make" ? 1 : 0;
  const pct = job.step === "voice" && job.progress > 0 && job.progress < 1 ? ` ${n(Math.round(job.progress * 100))}%` : "";
  const steps = [
    job.kind === "make" ? t("স্ক্রিপ্ট পাকা হয়েছে", "The script is final") : t("কী বদলাতে হবে বোঝা হচ্ছে", "Working out what to change"),
    job.step === "write" ? t("লাইনগুলো নতুন করে লেখা হচ্ছে", "Writing the lines again") : t("চরিত্র, দৃশ্য আর ক্যামেরা সাজানো হচ্ছে", "Setting the characters, scenes and camera"),
    job.step === "voice" && job.progress >= 1 ? t("শব্দ আর মিউজিক বসানো হচ্ছে", "Adding the sounds and music") : `${t("কণ্ঠ রেকর্ড", "Recording the voices")}${pct}`,
  ];
  return (
    <ul className="mt-4 space-y-3 text-[17px]">
      {steps.map((text, i) => (
        <li key={i} className={`flex items-center gap-3 ${i <= at ? "font-bold" : "text-muted-foreground"}`}>
          {i < at ? <Check className="h-5 w-5 shrink-0 text-leaf" strokeWidth={3} aria-hidden /> : i === at ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-pink" aria-hidden /> : <span className="h-5 w-5 shrink-0 rounded-full border-[3px] border-ink/30" aria-hidden />} {text}
        </li>
      ))}
    </ul>
  );
}

/** The reel is being made from its script: what is happening, on a page that may be closed. */
export function Making({ projectId, title, initial }: { projectId: string; title: string; initial: JobView }) {
  const router = useRouter();
  const [job, setJob] = useState(initial), { t, err } = useSay();
  useEffect(() => {
    if (job.status === "failed") return;
    // the header still shows the credits from before the charge
    router.refresh();
    const ctl = new AbortController();
    void pollJob(projectId, (j) => { setJob(j); if (j.step === "voice") router.refresh(); }, ctl.signal)
      .then((d) => { if (d.job?.status === "failed" && d.job.step !== "voice") setJob(d.job); else router.refresh(); })
      .catch(() => undefined);
    return () => ctl.abort();
    // polls once per opening of the page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, router]);

  const failed = job.status === "failed";
  return (
    <div className="mx-auto max-w-[760px] px-5 pb-10 pt-6">
      <Steps current={2} />
      <h1 className="mt-7 text-[clamp(28px,3.6vw,42px)] font-bold leading-[1.25]">{title}</h1>
      <section data-making={job.status} role="status" aria-live="polite" className="mt-6 rounded-[24px] border-[3px] border-ink bg-card p-5 shadow-[6px_6px_0_#1a1033] sm:p-7">
        {failed ? (
          <>
            <h2 className="text-[23px] font-bold">{t("রিলটি বানানো যায়নি", "The reel could not be made")}</h2>
            <p className="mt-2 text-[17px]">{job.refunded ? t("যা নেওয়া হয়েছিল তা ফেরত দেওয়া হয়েছে। ", "What it cost was given back. ") : ""}{t("স্ক্রিপ্ট আগের মতোই আছে, আবার চেষ্টা করতে পারেন।", "Your script is as it was, and you can try again.")}</p>
            {job.error ? <p className="mt-2 text-[16px] text-muted-foreground">{err(job.error)}</p> : null}
            <Link href={`/studio/${projectId}/script`} className={buttonVariants({ className: "mt-5" })}>{t("স্ক্রিপ্টে ফিরে যান", "Back to the script")}</Link>
          </>
        ) : (
          <>
            <h2 className="text-[23px] font-bold">{t("আপনার রিল তৈরি হচ্ছে", "Your reel is being made")}</h2>
            <JobSteps job={job} />
            <p className="mt-5 text-[16px] text-muted-foreground">{t("সাধারণত ১ থেকে ৩ মিনিট লাগে। পেজটা বন্ধ করলেও কাজ চলবে: পরে “আমার রিল” থেকে খুলুন।", "It usually takes 1 to 3 minutes. You can close this page and the work goes on: open it later from “My reels”.")}</p>
          </>
        )}
      </section>
    </div>
  );
}
