import { NextResponse } from "next/server";
import { readJson } from "@/lib/body";
import { isDemo } from "@/lib/demo";
import { demoCheckout } from "@/lib/demo/payments";
import { handleRouteError, HttpError, requireUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { createUddoktaCheckout } from "@/lib/payments/uddoktapay";
import { CREDIT_PACKS, isPackId } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/** Creates a pending payment and returns the URL to send the user to (UddoktaPay or local mock). */
export async function POST(req: Request) {
  if (isDemo()) return demoCheckout(req);
  try {
    const user = await requireUser();
    const body = (await readJson(req, 16 * 1024)) as { packId?: unknown } | null;
    if (!isPackId(body?.packId)) throw new HttpError(400, "Unknown credit pack");
    const pack = CREDIT_PACKS[body.packId];
    const mode = env.paymentMode();

    const admin = createAdminClient();
    const { data: payment, error } = await admin
      .from("payments")
      .insert({
        user_id: user.id,
        pack_id: pack.id,
        amount_bdt: pack.priceBdt,
        credits: pack.credits,
        provider: mode === "live" ? "uddoktapay" : "mock",
        invoice_id: mode === "mock" ? `mock_${crypto.randomUUID()}` : null,
      })
      .select("id")
      .single();
    if (error || !payment) throw new Error(error?.message ?? "Could not create payment");

    if (mode === "mock") {
      return NextResponse.json({ url: `/payment/mock?payment_id=${payment.id}`, mode });
    }

    const fullName = (user.user_metadata?.full_name as string | undefined) ?? user.email?.split("@")[0] ?? "Customer";
    const url = await createUddoktaCheckout({
      fullName,
      email: user.email ?? "customer@example.com",
      amount: pack.priceBdt,
      paymentId: payment.id,
      userId: user.id,
      packId: pack.id,
    });
    return NextResponse.json({ url, mode });
  } catch (err) {
    return handleRouteError(err);
  }
}
