"use client";
import { RotateCcw } from "lucide-react";
import { useSay } from "@/components/lang";

/** The demo's own line in the footer: everything is simulated. The reset empties the whole demo, so it asks first. */
export function DemoNote() {
  const { t } = useSay();
  return (
    <form action="/api/demo/reset" method="post" className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px] text-muted-foreground"
      onSubmit={(e) => { if (!window.confirm(t("সব ডেমো অ্যাকাউন্ট আর রিল মুছে যাবে। মুছবেন?", "This deletes every demo account and reel. Delete them?"))) e.preventDefault(); }}>
      <span>{t("ডেমো চলছে: সত্যিকারের টাকা কাটা হয় না।", "Demo mode: no real money is charged.")}</span>
      <button className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border-2 border-ink/40 px-3 font-semibold text-ink hover:border-ink">
        <RotateCcw className="h-3.5 w-3.5" /> {t("ডেমো মুছে শুরু করুন", "Reset the demo")}
      </button>
    </form>
  );
}
