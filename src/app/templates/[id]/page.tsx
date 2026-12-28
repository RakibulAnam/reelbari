import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { env } from "@/lib/env";
import { getSay } from "@/lib/ui/server";
import { styleName, styleText } from "@/lib/ui/styles";
import { STYLE_CHOICE } from "@/remotion/looks/ready";
import { canonicalTemplate, LAUNCH_TEMPLATES } from "@/remotion/schema";
import { TemplatePlayer } from "./template-player";

export const dynamic = "force-dynamic";

export default async function TemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tid = canonicalTemplate(id);
  if (!(LAUNCH_TEMPLATES as readonly string[]).includes(tid)) notFound();
  if (tid !== id) redirect(`/templates/${tid}`); // an old link to a retired style
  const { t, lang } = await getSay(), info = styleText(tid, lang);
  return (
    <div className="mx-auto grid max-w-[1080px] items-center gap-10 px-5 py-10 sm:py-16 md:grid-cols-[1fr_380px]">
      <div>
        <Link href={STYLE_CHOICE ? "/#rows" : "/"} className="text-[15px] text-primary hover:underline underline-offset-4">
          {STYLE_CHOICE ? t("সব আর্ট স্টাইল", "All art styles") : t("প্রথম পাতা", "Home")}
        </Link>
        <h1 className="mt-4 text-[clamp(38px,5.4vw,70px)] font-extrabold leading-[1.2] text-ink">{styleName(tid, lang)}</h1>
        <p className="mt-4 max-w-[34rem] text-[19px] leading-snug">{info.description}</p>
        <p className="mt-3 max-w-[34rem] text-[17px] text-muted-foreground">{t("জমে ভালো: ", "Best for: ")}{info.bestFor}</p>
        <p className="mt-6 max-w-[34rem] text-[15px] text-muted-foreground">
          {t("রিলটা চালিয়ে দেখুন। আপনার রিলের গল্প আর চরিত্র হবে আপনার নিজের।", "Play the reel to see it move. Yours gets its own story and characters.")}
        </p>
        <Link href={`/studio/new?template=${tid}`} className={buttonVariants({ size: "lg", variant: "ink", className: "mt-8" })}>
          {t("এই স্টাইলে বানান", "Make one in this style")}
        </Link>
      </div>
      <TemplatePlayer id={tid} appName={env.appName()} />
    </div>
  );
}
