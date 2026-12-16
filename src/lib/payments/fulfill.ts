import "server-only";
import { createAdminClient } from "../supabase/admin";
import { verifyUddoktaPayment, type UddoktaVerifyResponse } from "./uddoktapay";

type PaymentRow = { id: string; user_id: string; amount_bdt: number; status: string; invoice_id: string | null; provider: string };

/**
 * Re-verifies an invoice with UddoktaPay (never trusts the caller's payload), checks the amount
 * and our payment id, then atomically credits the user via complete_payment(). Idempotent.
 */
export async function fulfillUddoktaInvoice(invoiceId: string): Promise<{ status: "completed" | "already" | "pending" | "failed"; paymentId?: string }> {
  const verified: UddoktaVerifyResponse = await verifyUddoktaPayment(invoiceId);
  const paymentId = verified.metadata?.payment_id;
  if (!paymentId) throw new Error("Invoice has no payment_id metadata");

  const admin = createAdminClient();
  const { data: payment, error } = await admin.from("payments").select("id,user_id,amount_bdt,status,invoice_id,provider").eq("id", paymentId).single<PaymentRow>();
  if (error || !payment) throw new Error("Payment record not found");
  if (payment.status === "completed") return { status: "already", paymentId };

  if (verified.status !== "COMPLETED") {
    if (verified.status === "ERROR") {
      await admin.rpc("fail_payment", { p_payment_id: paymentId, p_raw: verified });
      return { status: "failed", paymentId };
    }
    return { status: "pending", paymentId };
  }

  const paid = Number(verified.amount);
  if (!Number.isFinite(paid) || paid + 0.001 < Number(payment.amount_bdt)) {
    throw new Error(`Amount mismatch: paid ${verified.amount}, expected ${payment.amount_bdt}`);
  }

  if (!payment.invoice_id) await admin.from("payments").update({ invoice_id: invoiceId }).eq("id", paymentId);
  const { data: firstTime, error: rpcError } = await admin.rpc("complete_payment", {
    p_payment_id: paymentId,
    p_transaction_id: verified.transaction_id ?? invoiceId,
    p_payment_method: verified.payment_method ?? "uddoktapay",
    p_raw: verified,
  });
  if (rpcError) throw new Error(rpcError.message);
  return { status: firstTime ? "completed" : "already", paymentId };
}
