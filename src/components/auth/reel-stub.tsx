"use client";
import { useSay } from "@/components/lang";
import type { DraftSummary } from "./auth-sheet";

/** The ticket stub: what the visitor is about to claim. Vertical beside the form on desktop, a strip on phones. */
export function ReelStub({ summary }: { summary: DraftSummary }) {
  const { t } = useSay(), ready = t("আপনার রিল", "Your reel");
  return (
    <>
      <div className="relative flex shrink-0 items-center gap-4 bg-marigold px-5 py-4 pr-14 sm:w-[250px] sm:flex-col sm:items-stretch sm:gap-4 sm:px-6 sm:py-7 sm:pr-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/showcase/${summary.templateId}-9x16.jpg`}
          alt=""
          className="h-24 w-[54px] shrink-0 -rotate-[4deg] rounded-[10px] border-[3px] border-ink object-cover shadow-[4px_4px_0_#e5007e] sm:order-2 sm:h-[250px] sm:w-[140px] sm:self-center sm:rounded-[14px]"
        />
        <span className="hidden self-start rounded-full bg-ink px-3 py-0.5 text-[13px] font-extrabold text-marigold sm:order-1 sm:inline-block">{ready}</span>
        <div className="min-w-0 sm:order-3">
          <span className="inline-block rounded-full bg-ink px-2.5 text-[12px] font-extrabold text-marigold sm:hidden">{ready}</span>
          <p className="mt-1 line-clamp-2 text-[17px] font-extrabold leading-[1.35] text-ink sm:mt-0 sm:text-[19px]">{summary.topic}</p>
          <p className="mt-0.5 text-[13px] font-semibold text-ink sm:text-[14px]">{summary.meta ?? summary.templateName}</p>
        </div>
      </div>
      {/* perforation: horizontal on phones, vertical with punched notches on desktop */}
      <div className="relative shrink-0 border-t-4 border-dashed border-ink sm:border-l-4 sm:border-t-0" aria-hidden>
        <span className="absolute -top-4 left-1/2 hidden h-7 w-7 -translate-x-1/2 rounded-full bg-[#5c5370] sm:-left-4 sm:block sm:translate-x-0" />
        <span className="absolute -bottom-4 hidden h-7 w-7 rounded-full bg-[#5c5370] sm:-left-4 sm:block" />
      </div>
    </>
  );
}
