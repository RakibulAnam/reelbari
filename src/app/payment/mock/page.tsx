import { notFound, redirect } from "next/navigation";
import { isDemo } from "@/lib/demo";
import { read } from "@/lib/demo/store";
import { env } from "@/lib/env";
import { CREDIT_PACKS, isPackId } from "@/lib/plans";
import { getCurrentSession } from "@/lib/session";
import { getSay } from "@/lib/ui/server";
import { createClient } from "@/lib/supabase/server";
import { MockPay } from "./mock-pay";

export const dynamic = "force-dynamic";

type Pay = { id: string; pack_id: string; amount_bdt: number; credits: number; status: string };

/** Stand-in for the hosted bKash / Nagad / Rocket checkout (demo mode, or PAYMENT_MODE=mock). */
export default async function MockPaymentPage({ searchParams }: { searchParams: Promise<{ payment_id?: string }> }) {
  const demo = isDemo();
  if (!demo && env.paymentMode() !== "mock") notFound();
  const session = await getCurrentSession();
  if (!session) redirect("/login?next=/pricing");
  const { payment_id } = await searchParams;
  if (!payment_id) notFound();
  const payment: Pay | null = demo
    ? read((db) => db.payments.find((p) => p.id === payment_id && p.user_id === session.user.id) ?? null)
    : ((await (await createClient()).from("payments").select("id,pack_id,amount_bdt,credits,status").eq("id", payment_id).maybeSingle()).data as Pay | null);
  if (!payment || !isPackId(payment.pack_id)) notFound();
  const { t } = await getSay(), pack = CREDIT_PACKS[payment.pack_id];
  return (
    <div className="mx-auto max-w-[460px] px-4 py-10 sm:py-14">
      <MockPay
        paymentId={payment.id}
        done={payment.status === "completed"}
        packName={t(pack.nameBn, pack.name)}
        amount={Number(payment.amount_bdt)}
        credits={payment.credits}
      />
    </div>
  );
}
