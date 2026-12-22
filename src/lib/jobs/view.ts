import type { Job } from "./store";

/** What the page is told about a job. Pure, so the page and the server share it. */
export type JobView = { kind: "make" | "voice"; status: Job["status"]; step: string; progress: number; error: string | null; refunded: boolean; /** waiting: when it goes on (ISO) */ until: string | null };
export const jobView = (j: Job): JobView => ({ kind: j.kind, status: j.status, step: j.step, progress: Number(j.progress),
  // only a message written for the user: provider and database details stay on the server
  error: j.status === "failed" && (j.data?.code ?? 500) < 500 ? j.error : null, refunded: !!j.data?.refunded, until: j.status === "waiting" ? j.run_after : null });
