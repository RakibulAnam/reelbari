"use client";
import { ArrowLeft, Loader2, Lock, Smartphone } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSay } from "@/components/lang";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { cn, formatBdt } from "@/lib/utils";

const METHODS = [
  { id: "bkash", label: "bKash", color: "#e2136e" },
  { id: "nagad", label: "Nagad", color: "#f6921e" },
  { id: "rocket", label: "Rocket", color: "#8c3494" },
] as const;

type Step = "method" | "number" | "processing";

/** A three-step test checkout: pick a wallet, enter the number, confirm. Nothing is charged. */
export function MockPay({
  paymentId,
  done,
  packName,
  amount,
  credits,
}: {
  paymentId: string;
  done: boolean;
  packName: string;
  amount: number;
  credits: number;
}) {
  const router = useRouter(), { t, n, err } = useSay();
  const [step, setStep] = useState<Step>("method");
  const [method, setMethod] = useState<(typeof METHODS)[number] | null>(null);
  const [wallet, setWallet] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!method) return;
    setError(null);
    setStep("processing");
    const res = await fetch("/api/payment/mock-complete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ paymentId, method: method.id, wallet }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(err(data.error, t("পেমেন্ট হলো না। আবার চেষ্টা করুন।", "The payment failed. Try again.")));
      setStep("number");
      return;
    }
    router.push(`/payment/success?payment_id=${paymentId}`);
    router.refresh();
  }

  return (
    <div className="overflow-hidden rounded-[28px] border-4 border-ink bg-card shadow-[8px_8px_0_#1a1033]">
      {/* order summary */}
      <div className="border-b-4 border-ink bg-marigold px-6 py-5">
        <p className="flex items-center gap-1.5 text-[13px] font-bold text-ink">
          <Lock className="h-3.5 w-3.5" /> {t("পরীক্ষামূলক পেমেন্ট, টাকা কাটবে না", "Test payment, nothing is charged")}
        </p>
        <div className="mt-2 flex items-end justify-between gap-3">
          <div>
            <p className="text-[22px] font-extrabold leading-tight text-ink">{t(`${packName} প্যাক`, `${packName} pack`)}</p>
            <p className="text-[15px] font-semibold text-ink">{t(`${n(credits)}টি রিল`, `${credits} reels`)}</p>
          </div>
          <p className="text-[36px] font-extrabold leading-none text-ink">{n(formatBdt(amount))}</p>
        </div>
      </div>

      <div className="p-6">
        {done ? (
          <div className="text-center">
            <p className="text-[18px] font-bold">{t("এই পেমেন্ট হয়ে গেছে।", "This payment is already complete.")}</p>
            <Link href="/dashboard" className="press mt-4 inline-flex h-11 items-center rounded-2xl border-[3px] border-ink bg-marigold px-5 font-bold text-ink">
              {t("আমার রিল", "My reels")}
            </Link>
          </div>
        ) : step === "method" ? (
          <>
            <p className="text-[18px] font-extrabold">{t("কীভাবে দেবেন?", "How do you want to pay?")}</p>
            <div className="mt-4 space-y-3">
              {METHODS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    setMethod(m);
                    setStep("number");
                  }}
                  className="press flex w-full items-center gap-3 rounded-2xl border-[3px] border-ink bg-card px-4 py-3 text-left"
                >
                  <span className="grid h-10 w-10 place-items-center rounded-xl text-[15px] font-extrabold text-white" style={{ background: m.color }}>
                    {m.label[0]}
                  </span>
                  <span className="text-[18px] font-bold">{m.label}</span>
                  <span className="ml-auto text-[14px] font-semibold text-muted-foreground">{t("মোবাইল ওয়ালেট", "Mobile wallet")}</span>
                </button>
              ))}
            </div>
            <Link href="/payment/cancel" className="mt-5 block text-center text-[15px] font-bold text-muted-foreground hover:text-pink">
              {t("বাতিল করে ফিরে যান", "Cancel and go back")}
            </Link>
          </>
        ) : (
          <form onSubmit={pay}>
            <button type="button" onClick={() => setStep("method")} disabled={step === "processing"} className="flex items-center gap-1 text-[15px] font-bold text-muted-foreground hover:text-pink">
              <ArrowLeft className="h-4 w-4" /> {t("অন্য মাধ্যম", "Change method")}
            </button>
            <div className="mt-3 flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl text-[15px] font-extrabold text-white" style={{ background: method?.color }}>
                {method?.label[0]}
              </span>
              <p className="text-[20px] font-extrabold">{t(`${method?.label} দিয়ে দিন`, `Pay with ${method?.label}`)}</p>
            </div>
            <div className="mt-5 space-y-1.5">
              <Label htmlFor="wallet">{t(`আপনার ${method?.label} নম্বর`, `Your ${method?.label} number`)}</Label>
              <Input
                id="wallet"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="01XXXXXXXXX"
                value={wallet}
                onChange={(e) => setWallet(e.target.value.replace(/[^\d]/g, "").slice(0, 11))}
                disabled={step === "processing"}
              />
              <p className="text-[13px] text-muted-foreground">{t("০১ দিয়ে শুরু যেকোনো ১১ সংখ্যা দিলেই হবে। টাকা কাটবে না।", "Any 11-digit number starting with 01 works. You will not be charged.")}</p>
            </div>
            {error ? <p className="mt-3 rounded-xl border-2 border-ink bg-rose/15 px-3 py-2 text-[15px] font-semibold">{error}</p> : null}
            <Button type="submit" size="lg" className="mt-5 w-full" disabled={step === "processing" || wallet.length < 11}>
              {step === "processing" ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" /> {t("নিশ্চিত করা হচ্ছে…", "Confirming…")}
                </>
              ) : (
                t(`${n(formatBdt(amount))} দিন`, `Pay ${formatBdt(amount)}`)
              )}
            </Button>
            <p className={cn("mt-3 flex items-center justify-center gap-1.5 text-[13px] text-muted-foreground", step !== "processing" && "invisible")}>
              <Smartphone className="h-3.5 w-3.5" /> {t(`${method?.label} থেকে উত্তরের অপেক্ষা`, `Waiting for ${method?.label} to confirm`)}
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
