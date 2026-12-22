"use client";
import { Check, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Steps } from "@/components/studio/steps";
import { buttonVariants } from "@/components/ui/button";
import type { JobView } from "@/lib/jobs/view";

/** Asks how the reel's background work is until it is over. */
export async function pollJob(projectId: string, onJob: (j: JobView) => void, signal: AbortSignal): Promise<{ job: JobView | null; timeline?: unknown; warning?: string }> {
  for (let missed = 0; ; ) {
    signal.throwIfAborted();
    let wait = 2000;
    try {
      const r = await fetch(`/api/projects/${projectId}/job`, { cache: "no-store", signal });
      if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { final: r.status < 500 });
      const d = (await r.json()) as { job: JobView | null; timeline?: unknown; warning?: string };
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

/** The reel is being made from its script: what is happening, on a page that may be closed. */
export function Making({ projectId, title, initial }: { projectId: string; title: string; initial: JobView }) {
  const router = useRouter();
  const [job, setJob] = useState(initial);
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
  const steps: [string, boolean, boolean][] = [["স্ক্রিপ্ট পাকা হয়েছে", true, false], ["চরিত্র, দৃশ্য আর ক্যামেরা তৈরি হচ্ছে", false, true], ["কণ্ঠ রেকর্ড", false, false]];
  return (
    <div className="mx-auto max-w-[760px] px-5 pb-20 pt-6">
      <div className="mt-4"><Steps current={3} /></div>
      <h1 className="mt-8 text-[clamp(28px,3.6vw,44px)] font-semibold leading-[1.12] tracking-[-0.02em]">{title}</h1>
      <section lang="bn" data-making={job.status} role="status" aria-live="polite" className="mt-6 rounded-[24px] border-[3px] border-ink bg-card p-6 shadow-[6px_6px_0_#1a1033]">
        {failed ? (
          <>
            <h2 className="text-[22px] font-bold">রিলটি বানানো যায়নি</h2>
            <p className="mt-2 text-[17px]">{job.refunded ? "আপনার ক্রেডিট ফেরত দেওয়া হয়েছে। " : ""}স্ক্রিপ্ট আগের মতোই আছে, আবার চেষ্টা করতে পারেন।</p>
            {job.error ? <p className="mt-2 text-[15px] text-muted-foreground" lang="en">{job.error}</p> : null}
            <Link href={`/studio/${projectId}/script`} className={buttonVariants({ className: "mt-5" })}>স্ক্রিপ্টে ফিরে যান</Link>
          </>
        ) : (
          <>
            <h2 className="text-[22px] font-bold">আপনার রিল তৈরি হচ্ছে</h2>
            <ul className="mt-4 space-y-3 text-[17px]">
              {steps.map(([text, done, now]) => (
                <li key={text} className={`flex items-center gap-3 ${done || now ? "font-bold" : "text-muted-foreground"}`}>
                  {done ? <Check className="h-5 w-5" /> : now ? <Loader2 className="h-5 w-5 animate-spin" /> : <span className="h-5 w-5 rounded-full border-[3px] border-ink/30" />} {text}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-[16px] text-muted-foreground">সাধারণত ১ থেকে ৩ মিনিট লাগে। চাইলে পাতাটি বন্ধ করতে পারেন, কাজ চলতে থাকবে।</p>
          </>
        )}
      </section>
    </div>
  );
}
