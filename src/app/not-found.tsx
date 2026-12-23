import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { getSay } from "@/lib/ui/server";

export default async function NotFound() {
  const { t } = await getSay();
  return (
    <div className="mx-auto max-w-[560px] px-5 py-20">
      <h1 className="text-[clamp(30px,5vw,44px)] font-extrabold leading-[1.25]">{t("এখানে কিছু নেই", "There is nothing here")}</h1>
      <p className="mt-2 text-[18px] text-muted-foreground">{t("লিংকটা ভুল হতে পারে, অথবা রিলটা মুছে ফেলা হয়েছে, কিংবা অন্য অ্যাকাউন্টের।", "The link may be wrong, or the reel was deleted or belongs to another account.")}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/dashboard" className={buttonVariants()}>{t("আমার রিল", "My reels")}</Link>
        <Link href="/studio/new" className={buttonVariants({ variant: "secondary" })}>{t("নতুন রিল বানান", "Make a new reel")}</Link>
      </div>
    </div>
  );
}
