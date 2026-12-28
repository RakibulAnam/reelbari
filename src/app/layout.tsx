import { STYLE_CHOICE } from "@/remotion/looks/ready";
import type { Metadata } from "next";
import Link from "next/link";
import { DemoBadge } from "@/components/demo-badge";
import { LangProvider } from "@/components/lang";
import { SiteHeader } from "@/components/site-header";
import { env } from "@/lib/env";
import { getCurrentSession } from "@/lib/session";
import { getSay } from "@/lib/ui/server";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getSay();
  return {
    title: t(`${env.appName()} রিলবাড়ি: আপনার গল্প থেকে কার্টুন রিল`, `${env.appName()}: cartoon reels from your own story`),
    description: t("স্ক্রিপ্ট দিন বা শুধু গল্পের ধরন বেছে নিন। বাংলা কণ্ঠ আর ক্যাপশনসহ রিল তৈরি হবে Facebook, TikTok আর YouTube-এর জন্য।", "Paste a script or just pick a kind of story, and get a tall cartoon video with voices and captions for Reels, TikTok and Shorts."),
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [session, { t, n, lang }] = await Promise.all([getCurrentSession(), getSay()]);
  const link = "inline-flex min-h-9 items-center hover:text-pink";
  return (
    <html lang={lang}>
      <body className="flex min-h-screen flex-col">
        <LangProvider lang={lang}>
          <SiteHeader />
          <main className="w-full flex-1 pt-16">{children}</main>
          <footer className="mx-auto w-full max-w-[1400px] px-5 pb-8 pt-16 sm:px-10">
            <div className="flex flex-col gap-3 border-t-4 border-ink pt-5 text-[15px] font-semibold text-ink sm:flex-row sm:items-center sm:justify-between">
              <p>© {n(new Date().getFullYear())} {t("রিলবাড়ি, ঢাকা", `${env.appName()}, made in Dhaka`)}</p>
              <nav className="flex flex-wrap items-center gap-x-5 gap-y-1">
                {STYLE_CHOICE ? <Link href="/#rows" className={link}>{t("আর্ট স্টাইল", "Art styles")}</Link> : <Link href="/#how" className={link}>{t("কীভাবে হয়", "How it works")}</Link>}
                <Link href="/pricing" className={link}>{t("দাম", "Pricing")}</Link>
                <Link href="/privacy" className={link}>{t("গোপনীয়তা", "Privacy")}</Link>
                {session ? (
                  <>
                    <Link href="/dashboard" className={link}>{t("আমার রিল", "My reels")}</Link>
                    <form action="/auth/signout" method="post"><button className={`${link} cursor-pointer`}>{t("বের হন", "Sign out")}</button></form>
                  </>
                ) : <Link href="/login" className={link}>{t("সাইন ইন", "Sign in")}</Link>}
              </nav>
            </div>
            <DemoBadge />
          </footer>
        </LangProvider>
      </body>
    </html>
  );
}
