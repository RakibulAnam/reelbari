"use client";
import { RotateCcw } from "lucide-react";
import Link from "next/link";
import { useSay } from "@/components/lang";
import { Button, buttonVariants } from "@/components/ui/button";

/** A page that broke while it was being shown: nothing the user made is lost, and there are two ways on. */
export default function PageError({ error, reset }: { error: Error; reset: () => void }) {
  const { t } = useSay();
  // a part of the page that did not arrive (a bad connection, or a new version of the site) needs the whole page again
  return (
    <div role="alert" className="mx-auto max-w-[560px] px-5 py-20">
      <h1 className="text-[clamp(30px,5vw,44px)] font-extrabold leading-[1.25]">{t("পাতাটা খোলা গেল না", "This page could not be opened")}</h1>
      <p className="mt-2 text-[18px] text-muted-foreground">{t("আপনার স্ক্রিপ্ট আর রিল জমা আছে। আবার চেষ্টা করুন।", "Your scripts and reels are saved. Please try again.")}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={() => (/chunk/i.test(`${error.name} ${error.message}`) ? location.reload() : reset())}><RotateCcw className="h-4 w-4" /> {t("আবার চেষ্টা করুন", "Try again")}</Button>
        <Link href="/dashboard" className={buttonVariants({ variant: "secondary" })}>{t("আমার রিল", "My reels")}</Link>
      </div>
    </div>
  );
}
