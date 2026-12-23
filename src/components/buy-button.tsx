"use client";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CREDIT_PACKS, type PackId } from "@/lib/plans";
import { useSay } from "./lang";
import { Button } from "./ui/button";

export function BuyButton({ packId, signedIn, highlight }: { packId: PackId; signedIn: boolean; highlight?: boolean }) {
  const router = useRouter(), { t, err } = useSay();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function buy() {
    if (!signedIn) {
      router.push(`/login?next=/pricing`);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ packId }) });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error);
      window.location.href = data.url;
    } catch (e) {
      setError(err(e, t("পেমেন্টের পাতা খোলা গেল না। আবার চেষ্টা করুন।", "The payment page could not be opened. Try again.")));
      setLoading(false);
    }
  }

  return (
    <div className="w-full space-y-2">
      <Button variant={highlight ? "ink" : "secondary"} onClick={buy} disabled={loading} className="w-full">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {t("কিনুন", "Buy")} <span className="sr-only">{t(CREDIT_PACKS[packId].nameBn, CREDIT_PACKS[packId].name)}</span>
      </Button>
      {error ? <p role="alert" className="rounded-xl border-2 border-ink bg-card px-3 py-2 text-[15px] font-semibold text-destructive">{error}</p> : null}
    </div>
  );
}
