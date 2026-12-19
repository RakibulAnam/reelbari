import { NextResponse } from "next/server";
import { readJson } from "@/lib/body";
import { HttpError } from "@/lib/auth";
import { fulfillUddoktaInvoice } from "@/lib/payments/fulfill";
import { isValidWebhookKey } from "@/lib/payments/uddoktapay";
import { errorMessage } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * UddoktaPay IPN. Authenticated by the RT-UDDOKTAPAY-API-KEY header, and the invoice is
 * re-verified server-to-server before any credits are granted (idempotent).
 */
export async function POST(req: Request) {
  if (!isValidWebhookKey(req.headers.get("rt-uddoktapay-api-key"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // an oversized body is a 413 (a 4xx, so the provider does not retry it forever)
  const raw = await readJson(req, 16 * 1024).catch((e: unknown) => (e instanceof HttpError ? e : null));
  if (raw instanceof HttpError) return NextResponse.json({ error: raw.message }, { status: raw.status });
  const body = raw as { invoice_id?: unknown } | null;
  const invoiceId = typeof body?.invoice_id === "string" ? body.invoice_id : null;
  if (!invoiceId) return NextResponse.json({ error: "invoice_id missing" }, { status: 400 });

  try {
    const result = await fulfillUddoktaInvoice(invoiceId);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[webhook] fulfillment failed", err);
    // 500 makes UddoktaPay retry later.
    return NextResponse.json({ error: process.env.NODE_ENV === "production" ? "Fulfillment failed" : errorMessage(err) }, { status: 500 });
  }
}
