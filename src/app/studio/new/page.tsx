import { Suspense } from "react";
import { isDemo } from "@/lib/demo";
import { env } from "@/lib/env";
import { getCurrentSession } from "@/lib/session";
import { NewVideoForm } from "./new-video-form";

export const dynamic = "force-dynamic";

export default async function NewVideoPage({ searchParams }: { searchParams: Promise<{ template?: string }> }) {
  const { template } = await searchParams;
  const session = await getCurrentSession();
  const profile = session?.profile ?? null;
  return (
    <div className="mx-auto max-w-[1080px] px-5 pb-16 pt-6">
      <Suspense>
      <NewVideoForm
        onTrial={!profile || profile.credits === 0}
        llmConfigured={Boolean(env.llm().apiKey) || isDemo()}
        initialTemplate={template}
        signedIn={Boolean(session)}
        demo={isDemo()}
        spent={!!profile && profile.credits === 0 && profile.free_trial_used}
      />
      </Suspense>
    </div>
  );
}
