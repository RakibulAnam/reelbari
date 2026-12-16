"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthPanel } from "@/components/auth/auth-panel";
import { ReelStub } from "@/components/auth/reel-stub";

/** Standalone sign-in, same "Reel ticket" look as the sheet in the make-a-reel flow. */
export function LoginTicket({ demo }: { demo: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const raw = params.get("next") ?? "/dashboard";
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/dashboard";
  return (
    <div className="flex w-full max-w-[820px] flex-col overflow-hidden rounded-[28px] border-4 border-ink bg-card shadow-[10px_10px_0_#1a1033] sm:flex-row">
      <ReelStub summary={{ templateId: "flatCartoon", topic: "আপনার প্রথম রিল ফ্রি", templateName: "Toon World, cartoon skits, doodles and stickmen" }} />
      <div className="flex-1 p-5 sm:p-8">
        {params.get("error") ? (
          <p className="mb-4 rounded-xl border-2 border-ink bg-rose/15 px-3 py-2 text-[15px] font-semibold">That sign-in link has expired. Try again.</p>
        ) : null}
        <AuthPanel
          demo={demo}
          resumePath={next}
          heading="স্বাগতম!"
          subheading="Sign in or create an account. Your first 15-second reel is free."
          primaryCta="Create my account"
          onAuthed={() => {
            router.push(next === "/dashboard" ? "/dashboard" : next);
            router.refresh();
          }}
        />
      </div>
    </div>
  );
}
