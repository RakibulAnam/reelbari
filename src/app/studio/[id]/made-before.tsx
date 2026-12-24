import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { MADE_BEFORE } from "@/lib/made";
import { sayError } from "@/lib/ui/errors";
import { getSay } from "@/lib/ui/server";

/** In place of the player, for a reel the first drawing engine staged (lib/made.ts). Nothing of the project is touched. */
export async function MadeBefore({ title }: { title: string }) {
  const { t, bn } = await getSay();
  return (
    <div className="mx-auto max-w-[560px] px-5 py-20">
      <h1 className="text-[clamp(26px,4vw,38px)] font-extrabold leading-[1.25]">{title}</h1>
      <p className="mt-3 text-[18px] text-muted-foreground">{sayError(MADE_BEFORE, bn ? "bn" : "en")}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/studio/new" className={buttonVariants()}>{t("নতুন রিল বানান", "Make a new reel")}</Link>
        <Link href="/dashboard" className={buttonVariants({ variant: "secondary" })}>{t("আমার রিল", "My reels")}</Link>
      </div>
    </div>
  );
}
