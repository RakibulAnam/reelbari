import { notFound, redirect } from "next/navigation";
import { env } from "@/lib/env";
import { loadProject } from "@/lib/projects";
import { getCurrentSession } from "@/lib/session";
import { latestJob } from "@/lib/jobs/store";
import { jobView } from "@/lib/jobs/view";
import { serverRenders } from "@/lib/render/concurrency";
import { Making } from "./making";
import { ReelView } from "./reel-view";

export const dynamic = "force-dynamic";

export default async function ReelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getCurrentSession();
  if (!session) redirect(`/login?next=/studio/${id}`);
  const project = await loadProject(id, session.user.id);
  if (!project) notFound();
  if (project.stage === "script") {
    // the reel is being made from this script right now, or that has just failed
    const job = await latestJob(session.user.id, id).catch(() => null);
    const recent = job && job.kind === "make" && job.status !== "done" && (job.status !== "failed" || Date.now() - Date.parse(job.updated_at) < 3600_000);
    if (!recent) redirect(`/studio/${id}/script`);
    return <Making key={job.id} projectId={project.id} title={project.title} initial={jobView(job)} />;
  }
  const profile = session.profile;
  return (
    <ReelView
      projectId={project.id}
      initialTimeline={project.timeline}
      initialReel={project.reel}
      appName={env.appName()}
      serverRenders={serverRenders()}
      account={{
        plan: profile?.plan ?? "free",
        credits: profile?.credits ?? 0,
        trialAvailable: profile ? !profile.free_trial_used : true,
      }}
    />
  );
}
