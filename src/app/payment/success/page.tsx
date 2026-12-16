import { CheckCircle2, Clock, XCircle } from "lucide-react";
import Link from "next/link";
import { isDemo } from "@/lib/demo";
import { read } from "@/lib/demo/store";
import { fulfillUddoktaInvoice } from "@/lib/payments/fulfill";
import { CREDIT_PACKS, isPackId } from "@/lib/plans";
import { getCurrentSession } from "@/lib/session";
import { errorMessage, formatBdt } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Payment result. Live: UddoktaPay redirects with ?invoice_id and we verify server-side. Demo/mock: ?payment_id. */
export default async function PaymentSuccess({ searchParams }: { searchParams: Promise<{ invoice_id?: string; payment_id?: string }> }) {
  const { invoice_id, payment_id } = await searchParams;
  const session = await getCurrentSession();

  let state: "completed" | "already" | "pending" | "failed" | "error" = "error";
  let detail = "Missing payment reference.";
  let receipt: { pack: string; credits: number; amount: number; method: string | null; tx: string | null } | null = null;

  if (payment_id && isDemo() && session) {
    const pay = read((db) => db.payments.find((p) => p.id === payment_id && p.user_id === session.user.id) ?? null);
    if (pay && pay.status === "completed" && isPackId(pay.pack_id)) {
      state = "completed";
      receipt = { pack: CREDIT_PACKS[pay.pack_id].name, credits: pay.credits, amount: pay.amount_bdt, method: pay.payment_method, tx: pay.transaction_id };
    } else {
      state = pay ? "pending" : "error";
      detail = "We couldn't find that payment.";
    }
  } else if (payment_id) {
    state = "completed";
  } else if (invoice_id) {
    try {
      state = (await fulfillUddoktaInvoice(invoice_id)).status;
      detail = "";
    } catch (err) {
      detail = errorMessage(err);
    }
  }
  const ok = state === "completed" || state === "already";
  const balance = session?.profile?.credits;

  return (
    <div className="mx-auto max-w-[520px] px-4 py-14 text-center sm:py-20">
      <div className="rounded-[28px] border-4 border-ink bg-card p-7 shadow-[8px_8px_0_#1a1033]">
        {ok ? <CheckCircle2 className="mx-auto h-16 w-16 text-leaf" /> : state === "pending" ? <Clock className="mx-auto h-16 w-16 text-marigold" /> : <XCircle className="mx-auto h-16 w-16 text-rose" />}
        <h1 className="mt-4 text-[clamp(30px,5vw,40px)] font-extrabold leading-tight">
          {ok ? "পেমেন্ট সফল!" : state === "pending" ? "Payment pending" : "Payment could not be verified"}
        </h1>
        <p className="mt-2 text-[17px] text-muted-foreground">
          {ok
            ? `Your credits are ready${typeof balance === "number" ? `: you now have ${balance}` : ""}. New reels download without a watermark.`
            : state === "pending"
              ? "Your payment is being processed. Credits appear as soon as it is confirmed."
              : detail || "If money was deducted, contact support with your transaction ID."}
        </p>
        {receipt ? (
          <dl className="mx-auto mt-6 grid max-w-[340px] grid-cols-2 gap-y-2 rounded-2xl border-[3px] border-ink bg-background p-4 text-left text-[15px]">
            <dt className="text-muted-foreground">Pack</dt>
            <dd className="text-right font-bold">{receipt.pack}</dd>
            <dt className="text-muted-foreground">Reels added</dt>
            <dd className="text-right font-bold">+{receipt.credits}</dd>
            <dt className="text-muted-foreground">Paid</dt>
            <dd className="text-right font-bold">{formatBdt(receipt.amount)}</dd>
            <dt className="text-muted-foreground">Method</dt>
            <dd className="text-right font-bold capitalize">{receipt.method}</dd>
            <dt className="text-muted-foreground">Transaction</dt>
            <dd className="truncate text-right font-mono text-[13px] font-bold">{receipt.tx}</dd>
          </dl>
        ) : null}
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/studio/new" className="press inline-flex h-12 items-center rounded-2xl border-[3px] border-ink bg-ink px-6 text-[17px] font-extrabold text-marigold shadow-[5px_5px_0_#e5007e]">
            Make a reel
          </Link>
          <Link href="/dashboard" className="press inline-flex h-12 items-center rounded-2xl border-[3px] border-ink bg-background px-6 text-[17px] font-bold text-ink">
            See your reels
          </Link>
        </div>
      </div>
    </div>
  );
}
