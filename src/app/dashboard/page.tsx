import { Loader2 } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentSession } from "@/lib/session";
import { busyReels, type JobKind } from "@/lib/jobs/store";
import { sayDay } from "@/lib/ui/lang";
import { getSay } from "@/lib/ui/server";
import { styleName } from "@/lib/ui/styles";
import { isDemo } from "@/lib/demo";
import { renderView } from "@/lib/demo/api";
import { read } from "@/lib/demo/store";
import { VIDEO_KEEP_HOURS, visibleRender } from "@/lib/render/expiry";
import { createClient } from "@/lib/supabase/server";
import { canonicalTemplate, type TemplateId } from "@/remotion/schema";
import { DeleteReel } from "./delete-reel";
import { RenderStatus } from "./render-status";
import { StillMaking } from "./still-making";

export const dynamic = "force-dynamic";

type ProjectRow = { id: string; title: string; template: TemplateId; aspect_ratio: string; language: string; updated_at: string; stage: "script" | "approved" };
type RenderRow = { id: string; project_id: string; status: string; progress: number; video_url: string | null; watermark: boolean; error: string | null; created_at: string; expires_at?: string | null; charge_type?: string | null; refunded?: boolean };

async function loadData(userId: string): Promise<{ projects: ProjectRow[]; renders: RenderRow[] }> {
  if (isDemo()) {
    return read((db) => ({
      projects: db.projects
        .filter((p) => p.user_id === userId)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
        .map((p) => ({ id: p.id, title: p.title, template: canonicalTemplate(p.template), aspect_ratio: p.aspect_ratio, language: p.language, updated_at: p.updated_at, stage: p.stage ?? "approved" })),
      renders: db.renders
        .filter((r) => r.user_id === userId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map(renderView),
    }));
  }
  const supabase = await createClient();
  const [{ data: projects }, { data: renders }] = await Promise.all([
    supabase.from("projects").select("id,title,template,aspect_ratio,language,updated_at,stage").order("updated_at", { ascending: false }).limit(50),
    supabase.from("renders").select("id,project_id,status,progress,video_url,watermark,error,created_at,expires_at,charge_type,refunded").order("created_at", { ascending: false }).limit(20),
  ]);
  return { projects: ((projects as ProjectRow[] | null) ?? []).map((p) => ({ ...p, template: canonicalTemplate(p.template) })), renders: ((renders as RenderRow[] | null) ?? []).map((r) => visibleRender(r)) };
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ paid?: string; welcome?: string }> }) {
  const session = await getCurrentSession();
  if (!session) redirect("/login?next=/dashboard");
  const { paid, welcome } = await searchParams;
  const [{ projects, renders }, { t, n, lang }, busy] = await Promise.all([loadData(session.user.id), getSay(), busyReels(session.user.id).catch(() => new Map<string, JobKind>())]);
  const firstName = String(session.user.user_metadata?.full_name ?? "").split(" ")[0];
  const profile = session.profile;
  const titles = new Map(projects.map((p) => [p.id, p.title]));

  const free = !!profile && !profile.free_trial_used && profile.credits === 0;

  return (
    <div className="mx-auto max-w-[1180px] px-4 pt-8 sm:px-5 sm:pt-12">
      {welcome ? <p role="status" className="mb-6 rounded-[18px] border-[3px] border-ink bg-marigold px-5 py-4 text-[18px] font-bold text-ink">{t(`স্বাগতম${firstName ? `, ${firstName}` : ""}! প্রথম রিলটা আমাদের পক্ষ থেকে।`, `Welcome${firstName ? `, ${firstName}` : ""}! Your first reel is on us.`)}</p> : null}
      {paid ? <p role="status" className="mb-6 rounded-[18px] border-[3px] border-ink bg-leaf px-5 py-4 text-[17px] font-bold text-ink">{t("পেমেন্ট পেয়েছি। ক্রেডিট যোগ হয়েছে।", "Payment received. Your credits are ready.")}</p> : null}
      {!profile ? <p role="alert" className="mb-6 rounded-[18px] border-2 border-destructive bg-card px-5 py-4 text-[16px] font-semibold text-destructive">{t("আপনার অ্যাকাউন্টের তথ্য পাওয়া যাচ্ছে না। বের হয়ে আবার সাইন ইন করুন।", "Your account details could not be loaded. Sign out and sign in again.")}</p> : null}

      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-[clamp(32px,4.4vw,50px)] font-extrabold leading-[1.2]">{t("আমার রিল", "My reels")}</h1>
          <p className="mt-1 text-[17px] text-muted-foreground">
            {free ? t("একটা ফ্রি রিল বাকি আছে।", "You have one free reel.") : t(`${n(profile?.credits ?? 0)} ক্রেডিট আছে।`, `You have ${profile?.credits ?? 0} ${profile?.credits === 1 ? "credit" : "credits"}.`)}{" "}
            <Link href="/pricing" className="font-semibold text-pink underline-offset-4 hover:underline">{t("ক্রেডিট কিনুন", "Buy credits")}</Link>
          </p>
        </div>
        {projects.length ? <Link href="/studio/new" className={buttonVariants({ size: "lg" })}>{t("নতুন রিল", "New reel")}</Link> : null}
      </div>

      <section className="mt-8">
        {busy.size ? <StillMaking /> : null}
        {projects.length > 0 ? (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-5">
            {projects.map((p) => {
              const making = busy.get(p.id);
              return (
                <li key={p.id}>
                  <Link href={p.stage === "script" && !making ? `/studio/${p.id}/script` : `/studio/${p.id}`} className="group relative block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/showcase/${p.template}-9x16.jpg`} alt="" className="aspect-[4/5] w-full rounded-[18px] border-[3px] border-ink bg-screen object-cover object-bottom" />
                    {making ? <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full border-2 border-ink bg-card px-2.5 text-[14px] font-bold text-ink"><Loader2 className="h-3.5 w-3.5 animate-spin text-pink" />{t("তৈরি হচ্ছে", "Being made")}</span>
                      : p.stage === "script" ? <span className="absolute left-3 top-3 rounded-full border-2 border-ink bg-marigold px-2.5 text-[14px] font-bold text-ink">{t("শুধু স্ক্রিপ্ট", "Script only")}</span> : null}
                    <span lang={p.language} className="mt-2.5 line-clamp-2 text-[17px] font-bold leading-[1.35] group-hover:text-pink">{p.title}</span>
                  </Link>
                  <div className="flex flex-wrap items-center justify-between gap-x-2">
                    <p className="min-w-0 flex-1 text-[14px] text-muted-foreground">{styleName(p.template, lang)}, {sayDay(p.updated_at, lang)}</p>
                    {making ? null : <DeleteReel id={p.id} title={p.title} />}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="grid items-center gap-7 rounded-[28px] border-[3px] border-ink bg-card p-6 shadow-[6px_6px_0_#1a1033] sm:grid-cols-[1fr_auto] sm:p-9">
            <div>
              <p className="text-[clamp(24px,3vw,32px)] font-extrabold leading-[1.3]">{free ? t("আপনার ফ্রি রিলটা বানান", "Make your free reel") : t("প্রথম রিলটা বানান", "Make your first reel")}</p>
              <p className="mt-2 max-w-[32rem] text-[17px]">{t("স্ক্রিপ্ট থাকলে দিন, না থাকলে শুধু গল্পের ধরন বেছে নিন। আগে স্ক্রিপ্ট পড়বেন, পছন্দ হলে রিল।", "Paste a script, or just pick a kind of story. You read the script first and make the reel if you like it.")}</p>
              <Link href="/studio/new" className={buttonVariants({ size: "lg", className: "mt-5" })}>{t("শুরু করুন", "Start")}</Link>
            </div>
            <div className="flex justify-center gap-3" aria-hidden="true">
              {(["clay", "nakshiKantha", "rubberHose"] as const).map((id) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={id} src={`/showcase/${id}-9x16.jpg`} alt="" className="aspect-[9/16] w-[88px] rounded-[14px] border-[3px] border-ink object-cover sm:w-[112px]" />
              ))}
            </div>
          </div>
        )}
      </section>

      {renders.length > 0 ? (
        <section className="mt-14">
          <h2 className="text-[26px] font-extrabold">{t("ভিডিও ফাইল", "Video files")}</h2>
          <p className="mt-1 text-[16px] text-muted-foreground">{t(`প্রতিটা ভিডিও ${n(VIDEO_KEEP_HOURS)} ঘণ্টা থাকে, তাই নামিয়ে রাখুন। স্ক্রিপ্ট থেকে যায়।`, `Each video is kept for ${VIDEO_KEEP_HOURS} hours, so download it. Your scripts stay.`)}</p>
          <div className="mt-4 space-y-2.5">
            {renders.map((r) => <RenderStatus key={r.id} initial={r} title={titles.get(r.project_id) ?? t("মুছে ফেলা রিল", "A deleted reel")} />)}
          </div>
        </section>
      ) : null}
    </div>
  );
}
