import { notFound, redirect } from "next/navigation";
import { env } from "@/lib/env";
import { loadProject } from "@/lib/projects";
import { getCurrentSession } from "@/lib/session";
import { ReelView } from "./reel-view";

export const dynamic = "force-dynamic";

export default async function ReelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getCurrentSession();
  if (!session) redirect(`/login?next=/studio/${id}`);
  const project = await loadProject(id, session.user.id);
  if (!project) notFound();
  if (project.stage === "script") redirect(`/studio/${id}/script`);
  const profile = session.profile;
  return (
    <ReelView
      projectId={project.id}
      initialTimeline={project.timeline}
      initialReel={project.reel}
      appName={env.appName()}
      account={{
        plan: profile?.plan ?? "free",
        credits: profile?.credits ?? 0,
        trialAvailable: profile ? !profile.free_trial_used : true,
      }}
    />
  );
}
