import "server-only";
import { env } from "../env";

/**
 * UddoktaPay (bKash / Nagad / Rocket / Upay) — https://uddoktapay.readme.io
 *  - POST {base}/api/checkout-v2      → { status, message, payment_url }
 *  - POST {base}/api/verify-payment   → { status: "COMPLETED" | "PENDING" | "ERROR", invoice_id, amount, metadata, ... }
 *  - Webhook: POST to webhook_url with header RT-UDDOKTAPAY-API-KEY = your API key.
 */

export type UddoktaVerifyResponse = {
  full_name?: string;
  email?: string;
  amount?: string;
  fee?: string;
  charged_amount?: string;
  invoice_id: string;
  metadata?: Record<string, string>;
  payment_method?: string;
  sender_number?: string;
  transaction_id?: string;
  date?: string;
  status: "COMPLETED" | "PENDING" | "ERROR" | string;
};

function headers(apiKey: string) {
  return {
    "RT-UDDOKTAPAY-API-KEY": apiKey,
    accept: "application/json",
    "content-type": "application/json",
  };
}

export async function createUddoktaCheckout(params: {
  fullName: string;
  email: string;
  amount: number;
  paymentId: string;
  userId: string;
  packId: string;
}): Promise<string> {
  const { apiKey, baseUrl } = env.uddoktapay();
  if (!apiKey) throw new Error("UDDOKTAPAY_API_KEY is not configured");
  const appUrl = env.appUrl();
  const res = await fetch(`${baseUrl}/api/checkout-v2`, {
    method: "POST",
    headers: headers(apiKey),
    body: JSON.stringify({
      full_name: params.fullName,
      email: params.email,
      amount: String(params.amount),
      metadata: { payment_id: params.paymentId, user_id: params.userId, pack_id: params.packId },
      redirect_url: `${appUrl}/payment/success`,
      cancel_url: `${appUrl}/payment/cancel`,
      webhook_url: `${appUrl}/api/webhooks/payment`,
      return_type: "GET",
    }),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as { status?: boolean; message?: string; payment_url?: string };
  if (!res.ok || !data.status || !data.payment_url) {
    throw new Error(`UddoktaPay checkout failed: ${data.message ?? res.statusText}`);
  }
  return data.payment_url;
}

export async function verifyUddoktaPayment(invoiceId: string): Promise<UddoktaVerifyResponse> {
  const { apiKey, baseUrl } = env.uddoktapay();
  if (!apiKey) throw new Error("UDDOKTAPAY_API_KEY is not configured");
  const res = await fetch(`${baseUrl}/api/verify-payment`, {
    method: "POST",
    headers: headers(apiKey),
    body: JSON.stringify({ invoice_id: invoiceId }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`UddoktaPay verify failed: HTTP ${res.status}`);
  return (await res.json()) as UddoktaVerifyResponse;
}

/** Constant-time comparison of the webhook header against our API key. */
export function isValidWebhookKey(headerValue: string | null): boolean {
  const { apiKey } = env.uddoktapay();
  if (!apiKey || !headerValue) return false;
  const a = Buffer.from(headerValue);
  const b = Buffer.from(apiKey);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
