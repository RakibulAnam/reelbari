import { NextResponse } from "next/server";
import { readJson } from "@/lib/body";
import { isDemo } from "@/lib/demo";
import { demoCompletePayment } from "@/lib/demo/payments";
import { handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/** Local-testing only: simulates a successful bKash/Nagad payment. Disabled when PAYMENT_MODE=live. */
export async function POST(req: Request) {
  if (isDemo()) return demoCompletePayment(req);
  try {
    if (env.paymentMode() !== "mock") throw new HttpError(404, "Not found");
    const user = await requireUser();
    const body = (await readJson(req, 16 * 1024)) as { paymentId?: unknown; method?: unknown } | null;
    if (typeof body?.paymentId !== "string") throw new HttpError(400, "paymentId required");
    const method = typeof body.method === "string" ? body.method.slice(0, 20) : "bkash";

    const admin = createAdminClient();
    const { data: payment } = await admin.from("payments").select("id,user_id,provider").eq("id", body.paymentId).single();
    if (!payment || payment.user_id !== user.id || payment.provider !== "mock") throw new HttpError(404, "Payment not found");

    const { data, error } = await admin.rpc("complete_payment", {
      p_payment_id: payment.id,
      p_transaction_id: `MOCK${Date.now()}`,
      p_payment_method: method,
      p_raw: { mock: true, method },
    });
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, firstTime: data });
  } catch (err) {
    return handleRouteError(err);
  }
}
