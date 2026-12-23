import "server-only";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { HttpError } from "../auth";
import { expiresAt, visibleRender } from "../render/expiry";
import { timelineOf } from "../versions";
import type { DeviceRepo, DeviceRender } from "../render/device/server";
import { now, read, tx, type DemoRender } from "./store";

/** The demo's side of videos made on the customer's device: the same rules as the database (start_render, fail_device_render). */
const file = (id: string) => path.join(process.cwd(), "public", "demo", "renders", `${id}.mp4`);

export function deviceView(r: DemoRender) {
  const d = r.device!, done = !!d.done_at && existsSync(file(r.id));
  const status = d.failed ? "failed" : done ? "done" : "device";
  return visibleRender({ id: r.id, project_id: r.project_id, status, progress: done ? 1 : d.progress, video_url: done ? `/demo/renders/${r.id}.mp4` : null, watermark: r.watermark, charge_type: r.charge_type, refunded: !!d.failed, error: d.error ?? null, created_at: r.created_at, updated_at: d.done_at ?? r.created_at, expires_at: done ? expiresAt(d.done_at!) : null });
}
const patch = (id: string, p: Partial<NonNullable<DemoRender["device"]>>) => tx((db) => { const r = db.renders.find((x) => x.id === id); if (r?.device) Object.assign(r.device, p); });

export const demoRepo: DeviceRepo = {
  async load(userId, id) {
    const got = read((db) => { const r = db.renders.find((x) => x.id === id && x.user_id === userId); return r ? { r, p: db.projects.find((x) => x.id === r.project_id) } : null; });
    if (!got?.p) return null;
    const view = got.r.device ? deviceView(got.r) : null;
    return { id, projectId: got.r.project_id, status: view?.status ?? "queued", videoUrl: view?.video_url ?? null, watermark: got.r.watermark, trial: got.r.charge_type === "trial", timeline: timelineOf(got.p, got.r.version) } satisfies DeviceRender;
  },
  async progress(_u, id, p) { patch(id, { progress: p }); },
  async uploadTo(_u, id) { return { url: `/api/render/${id}/file`, headers: { "content-type": "video/mp4" } }; },
  async head(_u, id) {
    const h = await fs.open(file(id), "r").catch(() => null);
    if (!h) return null;
    try { const b = Buffer.alloc(12); await h.read(b, 0, 12, 0); return { size: (await h.stat()).size, head: b }; } finally { await h.close(); }
  },
  async done(_u, id) { patch(id, { done_at: now(), progress: 1, error: null }); },
  async fail(userId, id, error, last, tries) {
    const FREE = 2, since = Date.now() - 30 * 86_400_000;
    const at = tx((db) => { const r = db.renders.find((x) => x.id === id && x.user_id === userId); if (!r?.device) return null; r.device.tries++; r.device.progress = 0; r.device.error = error; return { tries: r.device.tries, project: r.project_id, trial: r.charge_type === "trial" }; });
    if (!at || !last || at.tries < tries) return "retry";
    // a free reel stays for another device; a credit comes back twice in 30 days, by the ledger (fail_device_render)
    if (at.trial || read((db) => db.ledger.filter((x) => x.user_id === userId && x.reason === "device_refund" && Date.parse(x.created_at) > since).length) >= FREE) return "held";
    // a version that was already made keeps the charge, like refund_render
    if (read((db) => db.renders.some((x) => x.project_id === at.project && x.device?.done_at))) return "held";
    if (!(await (await import("./api")).refundDemoReel(userId, at.project, "device_refund"))) return "held";
    tx((db) => { for (const r of db.renders) if (r.project_id === at.project && r.device && !r.device.done_at) r.device.failed = r.id === id || undefined, r.device.error = error; });
    return "refunded";
  },
};

/** The demo has no storage: the file is sent to our own server (the live app uploads straight to storage). */
export async function demoTakeFile(id: string, body: ReadableStream<Uint8Array> | null, maxBytes: number): Promise<void> {
  if (!body) throw new HttpError(400, "The file is missing.");
  const part = `${file(id)}.part`;
  await fs.mkdir(path.dirname(part), { recursive: true });
  const h = await fs.open(part, "w");
  let n = 0;
  try { for await (const chunk of body as unknown as AsyncIterable<Uint8Array>) { n += chunk.length; if (n > maxBytes) throw new HttpError(413, "The video is too large."); await h.write(chunk); } }
  catch (e) { await h.close(); await fs.rm(part, { force: true }); throw e; }
  await h.close();
  await fs.rename(part, file(id));
}
