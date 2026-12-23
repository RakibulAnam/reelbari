"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthPanel } from "@/components/auth/auth-panel";
import { ReelStub } from "@/components/auth/reel-stub";
import { useSay } from "@/components/lang";
import { safeNext } from "@/lib/safe-next";

/** Standalone sign-in, same "Reel ticket" look as the sheet in the make-a-reel flow. */
export function LoginTicket({ demo }: { demo: boolean }) {
  const router = useRouter(), { t } = useSay();
  const params = useSearchParams();
  const next = safeNext(params.get("next"), "/dashboard");
  return (
    <div className="flex w-full max-w-[820px] flex-col overflow-hidden rounded-[28px] border-4 border-ink bg-card shadow-[10px_10px_0_#1a1033] sm:flex-row">
      <ReelStub summary={{ templateId: "clay", topic: t("আপনার প্রথম রিল ফ্রি", "Your first reel is free"), templateName: t("মাটির পুতুল, ছায়াপুতুল, নকশি কাঁথা আর আরও চারটা স্টাইল", "Clay, shadow puppets, stitched quilts and four more styles") }} />
      <div className="flex-1 p-5 sm:p-8">
        {params.get("error") ? (
          <p className="mb-4 rounded-xl border-2 border-ink bg-rose/15 px-3 py-2 text-[15px] font-semibold">{t("সাইন ইনের লিংকটির মেয়াদ শেষ। নতুন লিংক নিন।", "That sign-in link has expired. Ask for a new one.")}</p>
        ) : null}
        <AuthPanel
          demo={demo}
          resumePath={next}
          heading={t("স্বাগতম!", "Welcome!")}
          subheading={t("সাইন ইন করুন বা নতুন অ্যাকাউন্ট খুলুন। প্রথম রিল ফ্রি।", "Sign in or create an account. Your first reel is free.")}
          onAuthed={() => {
            router.push(next === "/dashboard" ? "/dashboard" : next);
            router.refresh();
          }}
        />
      </div>
    </div>
  );
}
