import { STYLE_CHOICE } from "@/remotion/looks/ready";
import Link from "next/link";
import { LangSwitch } from "@/components/lang";
import { env } from "@/lib/env";
import { getCurrentSession } from "@/lib/session";
import { getSay } from "@/lib/ui/server";
import { LogoMark } from "@/remotion/brand/LogoMark";
import { HeaderShell } from "./stream/header-shell";

const navLink = "inline-flex min-h-10 items-center text-[16px] font-semibold text-background/90 transition-colors hover:text-marigold";

export async function SiteHeader() {
  const [session, { t, n }] = await Promise.all([getCurrentSession(), getSay()]);
  const profile = session?.profile;
  return (
    <HeaderShell>
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-2 whitespace-nowrap px-4 sm:gap-4 sm:px-10">
        <div className="flex items-center gap-8">
          <Link href="/" className="group flex items-center gap-2 text-[20px] font-extrabold text-background sm:text-[23px]" aria-label={t("রিলবাড়ি, প্রথম পাতা", `${env.appName()} home`)}>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-marigold transition-transform group-hover:-rotate-6">
              <LogoMark size={30} title="" />
            </span>
            <span className="max-[389px]:hidden">{t("রিলবাড়ি", env.appName())}</span>
          </Link>
          <nav className="hidden items-center gap-6 md:flex">
            {STYLE_CHOICE ? <Link href="/#rows" className={navLink}>{t("আর্ট স্টাইল", "Art styles")}</Link> : null}
            <Link href="/#how" className={navLink}>{t("কীভাবে হয়", "How it works")}</Link>
            <Link href="/pricing" className={navLink}>{t("দাম", "Pricing")}</Link>
          </nav>
        </div>
        <nav className="flex items-center gap-3.5 sm:gap-5">
          <LangSwitch className="grid h-9 min-w-9 cursor-pointer place-items-center rounded-lg border-2 border-background/40 px-1.5 text-[14px] font-bold text-background/90 hover:border-marigold hover:text-marigold" />
          {session ? (
            <Link href="/dashboard" className={navLink}>
              {t("আমার রিল", "My reels")}
              {profile && profile.credits > 0 ? <span className="ml-1.5 rounded-full bg-background/15 px-2 text-[14px] tabular-nums" title={t(`${n(profile.credits)} ক্রেডিট বাকি`, `${profile.credits} credits left`)}>{n(profile.credits)}<span className="sr-only"> {t("ক্রেডিট", "credits")}</span></span> : null}
            </Link>
          ) : (
            <Link href="/login" className={navLink}>{t("সাইন ইন", "Sign in")}</Link>
          )}
          <Link
            href="/studio/new"
            className="press inline-flex h-10 items-center rounded-xl border-[3px] border-background bg-pink px-3 text-[15px] font-bold text-white sm:px-4"
          >
            {t("রিল বানান", "Make a reel")}
          </Link>
        </nav>
      </div>
    </HeaderShell>
  );
}
