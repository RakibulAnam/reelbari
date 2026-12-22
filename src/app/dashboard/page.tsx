import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentSession } from "@/lib/session";
import { formatDay } from "@/lib/utils";
import { isDemo } from "@/lib/demo";
import { renderView } from "@/lib/demo/api";
import { read } from "@/lib/demo/store";
import { VIDEO_KEEP_HOURS, visibleRender } from "@/lib/render/expiry";
import { createClient } from "@/lib/supabase/server";
import { canonicalTemplate, TEMPLATE_INFO, type TemplateId } from "@/remotion/schema";
import { RenderStatus } from "./render-status";

export const dynamic = "force-dynamic";

type ProjectRow = { id: string; title: string; template: TemplateId; aspect_ratio: string; language: string; updated_at: string; stage: "script" | "approved" };
type RenderRow = { id: string; project_id: string; status: string; progress: number; video_url: string | null; watermark: boolean; error: string | null; created_at: string; expires_at?: string | null };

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
    supabase.from("renders").select("id,project_id,status,progress,video_url,watermark,error,created_at,expires_at").order("created_at", { ascending: false }).limit(20),
  ]);
  return { projects: ((projects as ProjectRow[] | null) ?? []).map((p) => ({ ...p, template: canonicalTemplate(p.template) })), renders: ((renders as RenderRow[] | null) ?? []).map((r) => visibleRender(r)) };
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ paid?: string; welcome?: string }> }) {
  const session = await getCurrentSession();
  if (!session) redirect("/login?next=/dashboard");
  const { paid, welcome } = await searchParams;
  const { projects, renders } = await loadData(session.user.id);
  const firstName = String(session.user.user_metadata?.full_name ?? "").split(" ")[0];
  const profile = session.profile;
  const titles = new Map(projects.map((p) => [p.id, p.title]));

  return (
    <div className="mx-auto max-w-[1080px] px-4 pt-10 sm:px-5 sm:pt-16">
      {welcome ? (
        <div className="mb-10 flex flex-wrap items-center justify-between gap-5 rounded-[28px] border-4 border-ink bg-marigold p-6 shadow-[8px_8px_0_#1a1033] sm:p-8">
          <div>
            <p className="text-[clamp(30px,4vw,44px)] font-extrabold leading-none text-ink">স্বাগতম{firstName ? `, ${firstName}` : ""}!</p>
            <p className="mt-2 max-w-[34rem] text-[17px] font-medium text-ink">
              Your first 15-second reel is on us. Pick an art style, write one line, and you will have a reel to download in about a minute.
            </p>
          </div>
          <Link href="/studio/new" className="press inline-flex h-14 items-center rounded-2xl border-[3px] border-ink bg-ink px-7 text-[19px] font-extrabold text-marigold shadow-[6px_6px_0_#e5007e]">
            Make my free reel
          </Link>
        </div>
      ) : null}
      {paid ? <p className="mb-8 rounded-xl border-[3px] border-ink bg-leaf px-4 py-3 text-[15px] font-semibold text-ink">Payment received. Your credits are ready.</p> : null}
      {!profile ? (
        <p className="mb-8 rounded-xl bg-destructive/10 px-4 py-3 text-[15px] text-destructive">
          Your account has no profile yet. Run supabase/schema.sql in your Supabase project, then reload.
        </p>
      ) : null}

      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-[clamp(36px,4.6vw,56px)] font-semibold leading-[1.05] tracking-[-0.03em]">Your videos</h1>
          <p className="mt-3 text-[19px] text-muted-foreground">
            {profile?.credits ?? 0} {profile?.credits === 1 ? "credit" : "credits"} left
            {profile && !profile.free_trial_used && profile.credits === 0 ? ", plus one free 15-second video." : "."}{" "}
            <Link href="/pricing" className="text-primary hover:underline underline-offset-4">
              Buy credits
            </Link>
          </p>
        </div>
        <Link href="/studio/new" className={buttonVariants({ size: "lg" })}>
          Make a video
        </Link>
      </div>

      <section className="mt-14">
        {projects.length > 0 ? (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-4">
            {projects.map((p) => (
              <li key={p.id}>
                <Link href={p.stage === "script" ? `/studio/${p.id}/script` : `/studio/${p.id}`} className="group relative block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/showcase/${p.template}-9x16.jpg`}
                    alt=""
                    className={`w-full rounded-[18px] bg-screen object-cover ring-1 ring-white/10 transition-opacity group-hover:opacity-90 ${p.aspect_ratio === "9:16" ? "aspect-[9/16]" : "aspect-video"}`}
                  />
                  {p.stage === "script" ? (
                    <span className="absolute left-3 top-3 rounded-full border-2 border-ink bg-marigold px-2.5 py-0.5 text-[12px] font-bold text-ink">Script draft</span>
                  ) : null}
                  <p className="mt-3 truncate text-[17px] font-medium">{p.title}</p>
                  <p className="text-[13px] text-muted-foreground">
                    {TEMPLATE_INFO[p.template]?.name ?? p.template}, edited {formatDay(p.updated_at)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-[20px] border border-dashed border-border px-6 py-16 text-center">
            <p className="text-[19px] font-medium">No videos yet</p>
            <p className="mt-1 text-[15px] text-muted-foreground">Write one line about anything and the first video is free.</p>
            <Link href="/studio/new" className={buttonVariants({ className: "mt-6" })}>
              Make your first video
            </Link>
          </div>
        )}
      </section>

      {renders.length > 0 ? (
        <section className="mt-20">
          <h2 className="text-[28px] font-semibold tracking-[-0.02em]">Downloads</h2>
          <p className="mt-2 text-[15px] text-muted-foreground">Each video file is deleted {VIDEO_KEEP_HOURS} hours after it is made. Your scripts stay.</p>
          <div className="mt-5 space-y-2">
            {renders.map((r) => (
              <RenderStatus key={r.id} initial={r} title={titles.get(r.project_id) ?? "Video"} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
