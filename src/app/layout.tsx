import type { Metadata } from "next";
import Link from "next/link";
import { DemoBadge } from "@/components/demo-badge";
import { SiteHeader } from "@/components/site-header";
import { env } from "@/lib/env";
import { getCurrentSession } from "@/lib/session";
import "./globals.css";

export const metadata: Metadata = {
  title: `${env.appName()} (রিলবাড়ি) — Bangla reels from one line of text`,
  description: "Type a topic in Bangla or English and get a 1080p 3D video with voiceover and captions for Reels, TikTok and YouTube.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getCurrentSession();
  return (
    <html lang="bn">
      <body className="min-h-screen">
        <SiteHeader />
        <DemoBadge />
        <main className="pt-16">{children}</main>
        <footer className="mx-auto max-w-[1400px] px-5 pb-10 pt-20 sm:px-10">
          <div className="flex flex-col gap-3 border-t-4 border-ink pt-6 text-[15px] font-semibold text-ink sm:flex-row sm:items-center sm:justify-between">
            <p>
              © {new Date().getFullYear()} {env.appName()} · রিলবাড়ি. Made in Dhaka.
            </p>
            <nav className="flex gap-5">
              <Link href="/#rows" className="hover:text-pink">Art styles</Link>
              <Link href="/pricing" className="hover:text-pink">Pricing</Link>
              {session ? <Link href="/dashboard" className="hover:text-pink">My videos</Link> : <Link href="/login" className="hover:text-pink">Sign in</Link>}
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
