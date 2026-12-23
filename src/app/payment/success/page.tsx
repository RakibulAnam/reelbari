import { CheckCircle2, Clock, XCircle } from "lucide-react";
import Link from "next/link";
import { isDemo } from "@/lib/demo";
import { read } from "@/lib/demo/store";
import { fulfillUddoktaInvoice } from "@/lib/payments/fulfill";
import { CREDIT_PACKS, isPackId } from "@/lib/plans";
import { getCurrentSession } from "@/lib/session";
import { sayError } from "@/lib/ui/errors";
import { getSay } from "@/lib/ui/server";
import { errorMessage, formatBdt } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Payment result. Live: UddoktaPay redirects with ?invoice_id and we verify server-side. Demo/mock: ?payment_id. */
export default async function PaymentSuccess({ searchParams }: { searchParams: Promise<{ invoice_id?: string; payment_id?: string }> }) {
  const { invoice_id, payment_id } = await searchParams;
  const [session, { t, n, lang }] = await Promise.all([getCurrentSession(), getSay()]);

  let state: "completed" | "already" | "pending" | "failed" | "error" = "error";
  let detail = "Payment not found.";
  let receipt: { pack: string; credits: number; amount: number; method: string | null; tx: string | null } | null = null;

  if (payment_id && isDemo() && session) {
    const pay = read((db) => db.payments.find((p) => p.id === payment_id && p.user_id === session.user.id) ?? null);
    if (pay && pay.status === "completed" && isPackId(pay.pack_id)) {
      state = "completed";
      receipt = { pack: t(CREDIT_PACKS[pay.pack_id].nameBn, CREDIT_PACKS[pay.pack_id].name), credits: pay.credits, amount: pay.amount_bdt, method: pay.payment_method, tx: pay.transaction_id };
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
      detail = sayError(errorMessage(err), "en");
    }
  }
  const ok = state === "completed" || state === "already";
  const balance = session?.profile?.credits;

  return (
    <div className="mx-auto max-w-[520px] px-4 py-14 text-center sm:py-20">
      <div className="rounded-[28px] border-4 border-ink bg-card p-7 shadow-[8px_8px_0_#1a1033]">
        {ok ? <CheckCircle2 className="mx-auto h-16 w-16 text-leaf" /> : state === "pending" ? <Clock className="mx-auto h-16 w-16 text-marigold" /> : <XCircle className="mx-auto h-16 w-16 text-rose" />}
        <h1 className="mt-4 text-[clamp(30px,5vw,40px)] font-extrabold leading-tight">
          {ok ? t("পেমেন্ট সফল!", "Payment received") : state === "pending" ? t("পেমেন্ট যাচাই হচ্ছে", "Payment pending") : t("পেমেন্ট নিশ্চিত করা যায়নি", "The payment could not be confirmed")}
        </h1>
        <p className="mt-2 text-[17px] text-muted-foreground">
          {ok
            ? t(`ক্রেডিট যোগ হয়েছে${typeof balance === "number" ? `, এখন আছে ${n(balance)}টি` : ""}। নতুন রিলে ওয়াটারমার্ক থাকবে না।`, `Your credits are ready${typeof balance === "number" ? `: you now have ${balance}` : ""}. New reels have no watermark.`)
            : state === "pending"
              ? t("নিশ্চিত হলেই ক্রেডিট যোগ হবে। একটু পরে পেজটা রিলোড করুন।", "Credits appear as soon as it is confirmed. Reload this page in a moment.")
              : `${detail ? `${sayError(detail, lang, "")} ` : ""}${t("টাকা কেটে থাকলে লেনদেন নম্বরটা রেখে দিন।", "If money was taken, keep your transaction number.")}`}
        </p>
        {receipt ? (
          <dl className="mx-auto mt-6 grid max-w-[340px] grid-cols-2 gap-y-2 rounded-2xl border-[3px] border-ink bg-background p-4 text-left text-[15px]">
            <dt className="text-muted-foreground">{t("প্যাক", "Pack")}</dt>
            <dd className="text-right font-bold">{receipt.pack}</dd>
            <dt className="text-muted-foreground">{t("যোগ হলো", "Reels added")}</dt>
            <dd className="text-right font-bold">+{n(receipt.credits)}</dd>
            <dt className="text-muted-foreground">{t("দিয়েছেন", "Paid")}</dt>
            <dd className="text-right font-bold">{n(formatBdt(receipt.amount))}</dd>
            <dt className="text-muted-foreground">{t("মাধ্যম", "Method")}</dt>
            <dd className="text-right font-bold capitalize">{receipt.method}</dd>
            <dt className="text-muted-foreground">{t("লেনদেন নম্বর", "Transaction")}</dt>
            <dd className="truncate text-right font-mono text-[13px] font-bold">{receipt.tx}</dd>
          </dl>
        ) : null}
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/studio/new" className="press inline-flex h-12 items-center rounded-2xl border-[3px] border-ink bg-ink px-6 text-[17px] font-extrabold text-marigold shadow-[5px_5px_0_#e5007e]">
            {t("রিল বানান", "Make a reel")}
          </Link>
          <Link href="/dashboard" className="press inline-flex h-12 items-center rounded-2xl border-[3px] border-ink bg-background px-6 text-[17px] font-bold text-ink">
            {t("আমার রিল", "My reels")}
          </Link>
        </div>
      </div>
    </div>
  );
}
