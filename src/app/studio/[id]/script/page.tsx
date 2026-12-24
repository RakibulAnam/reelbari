import { notFound, redirect } from "next/navigation";
import { isActive, latestJob } from "@/lib/jobs/store";
import { loadProject } from "@/lib/projects";
import { MAX_REWRITES } from "@/lib/script";
import { foreseen } from "@/lib/studio/finish";
import { getCurrentSession } from "@/lib/session";
import { ScriptReview } from "./script-review";

export const dynamic = "force-dynamic";

export default async function ScriptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getCurrentSession();
  if (!session) redirect(`/login?next=/studio/${id}/script`);
  const project = await loadProject(id, session.user.id);
  if (!project) notFound();
  // a reel, or one that is being made from this script right now
  if (project.stage === "approved" || isActive(await latestJob(session.user.id, id).catch(() => null))) redirect(`/studio/${id}`);
  return (
    <ScriptReview
      projectId={project.id}
      topic={project.prompt}
      initialTimeline={project.timeline}
      notShown={foreseen(project.timeline)}
      initialRewritesLeft={Math.max(0, MAX_REWRITES - project.rewrites)}
      credits={session.profile?.credits ?? 0}
      trialAvailable={session.profile ? !session.profile.free_trial_used : true}
    />
  );
}
