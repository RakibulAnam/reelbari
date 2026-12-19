import "server-only";
import { NextResponse } from "next/server";
import { readJson } from "../body";
import { CREDIT_PACKS, isPackId } from "../plans";
import { wait } from "./index";
import { newId, now, tx } from "./store";
import { err, guard, me } from "./http";

/**
 * The demo's mock checkout and wallet payment. Kept apart from ./api.ts so the checkout and payment routes do not load
 * the AI pipeline (llm.ts and everything it reaches) just to record a pending payment.
 */
export const demoCheckout = guard(async (req: Request) => {
  const u = await me();
  const body = (await readJson(req, 512 * 1024)) as { packId?: unknown } | null;
  if (!isPackId(body?.packId)) return err(400, "Unknown credit pack");
  const pack = CREDIT_PACKS[body.packId];
  await wait(600);
  const id = newId();
  tx((db) => {
    db.payments.push({
      id,
      user_id: u.id,
      pack_id: pack.id,
      amount_bdt: pack.priceBdt,
      credits: pack.credits,
      status: "pending",
      payment_method: null,
      wallet_last4: null,
      transaction_id: null,
      created_at: now(),
      completed_at: null,
    });
  });
  return NextResponse.json({ url: `/payment/mock?payment_id=${id}`, mode: "demo" });
});

const RANK = ["free", "starter", "creator", "agency"];

export const demoCompletePayment = guard(async (req: Request) => {
  const u = await me();
  const body = (await readJson(req, 512 * 1024)) as { paymentId?: unknown; method?: unknown; wallet?: unknown } | null;
  if (typeof body?.paymentId !== "string") return err(400, "paymentId required");
  const method = typeof body.method === "string" ? body.method.slice(0, 20) : "bkash";
  const wallet = typeof body.wallet === "string" ? body.wallet.replace(/\D/g, "") : "";
  if (!/^01[3-9]\d{8}$/.test(wallet)) return err(400, "Enter an 11-digit mobile wallet number starting with 01.");
  await wait(1800); // "Waiting for the wallet to confirm"
  const result = tx((db) => {
    const pay = db.payments.find((p) => p.id === body.paymentId && p.user_id === u.id);
    if (!pay) return { error: "Payment not found" };
    if (pay.status === "completed") return { already: true };
    pay.status = "completed";
    pay.payment_method = method;
    pay.wallet_last4 = wallet.slice(-4);
    pay.transaction_id = `DEMO${Date.now().toString(36).toUpperCase()}`;
    pay.completed_at = now();
    const p = db.profiles.find((x) => x.id === u.id)!;
    p.credits += pay.credits;
    if (RANK.indexOf(pay.pack_id) > RANK.indexOf(p.plan)) p.plan = pay.pack_id;
    db.ledger.push({ user_id: u.id, delta: pay.credits, reason: "purchase", ref_id: pay.id, created_at: now() });
    return { ok: true };
  });
  if ("error" in result) return err(404, result.error ?? "Payment not found");
  return NextResponse.json({ ok: true, paymentId: body.paymentId });
});
