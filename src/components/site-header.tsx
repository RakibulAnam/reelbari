import Link from "next/link";
import { env } from "@/lib/env";
import { getCurrentSession } from "@/lib/session";
import { LogoMark } from "@/remotion/brand/LogoMark";
import { HeaderShell } from "./stream/header-shell";

const navLink = "text-[16px] font-semibold text-background/85 transition-colors hover:text-marigold";

export async function SiteHeader() {
  const session = await getCurrentSession();
  const profile = session?.profile;
  return (
    <HeaderShell>
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-3 whitespace-nowrap px-4 sm:gap-4 sm:px-10">
        <div className="flex items-center gap-8">
          <Link href="/" className="group flex items-center gap-2 text-[20px] font-extrabold sm:text-[22px] tracking-[-0.01em] text-background" aria-label={`${env.appName()} home`}>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-marigold transition-transform group-hover:-rotate-6">
              <LogoMark size={30} title="" />
            </span>
            <span className="leading-none">
              {env.appName()}
              <span className="ml-1.5 hidden text-[15px] font-bold text-marigold sm:inline">রিলবাড়ি</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-6 md:flex">
            <Link href="/#rows" className={navLink}>Art styles</Link>
            <Link href="/#how" className={navLink}>How it works</Link>
            <Link href="/pricing" className={navLink}>Pricing</Link>
          </nav>
        </div>
        <nav className="flex items-center gap-4 sm:gap-5">
          {session ? (
            <>
              <Link href="/dashboard" className={navLink}>
                {profile ? `${profile.credits} ${profile.credits === 1 ? "credit" : "credits"}` : "My videos"}
              </Link>
              <form action="/auth/signout" method="post" className="hidden sm:block">
                <button className={navLink}>Sign out</button>
              </form>
            </>
          ) : (
            <Link href="/login" className={`${navLink} max-[359px]:hidden`}>Sign in</Link>
          )}
          <Link
            href="/studio/new"
            className="press inline-flex h-10 items-center rounded-xl border-[3px] border-background bg-pink px-3.5 text-[15px] font-bold text-white sm:px-4"
          >
            Make a reel
          </Link>
        </nav>
      </div>
    </HeaderShell>
  );
}
