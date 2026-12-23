import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { env } from "@/lib/env";
import { canonicalTemplate, LAUNCH_TEMPLATES, TEMPLATE_INFO } from "@/remotion/schema";
import { TemplatePlayer } from "./template-player";

export const dynamic = "force-dynamic";

export default async function TemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tid = canonicalTemplate(id);
  if (!(LAUNCH_TEMPLATES as readonly string[]).includes(tid)) notFound();
  if (tid !== id) redirect(`/templates/${tid}`); // an old link to a retired style
  const info = TEMPLATE_INFO[tid];
  return (
    <div className="mx-auto grid max-w-[1080px] items-center gap-12 px-5 py-16 md:grid-cols-[1fr_380px]">
      <div>
        <Link href="/#rows" className="text-[15px] text-primary hover:underline underline-offset-4">
          All templates
        </Link>
        <h1 className="mt-4 text-[clamp(44px,6vw,80px)] font-extrabold leading-[0.95] text-ink">{info.nameBn}</h1>
        <p className="mt-2 inline-block rounded-full border-[3px] border-ink bg-marigold px-3 py-0.5 text-[16px] font-bold text-ink">{info.name}</p>
        <p className="mt-6 max-w-[34rem] text-[19px] leading-snug">{info.description}</p>
        <p className="mt-3 max-w-[34rem] text-[17px] text-muted-foreground">Good for {info.bestFor.toLowerCase()}.</p>
        <p className="mt-6 max-w-[34rem] text-[15px] text-muted-foreground">
          This is the real engine running in your browser. Press play, scrub, and watch it render live.
        </p>
        <Link href={`/studio/new?template=${tid}`} className={buttonVariants({ size: "lg", variant: "ink", className: "mt-8" })}>
          Make one like this
        </Link>
      </div>
      <TemplatePlayer id={tid} appName={env.appName()} />
    </div>
  );
}
