import { PricingTable } from "@/components/pricing-cards";
import { isDemo } from "@/lib/demo";
import { env } from "@/lib/env";
import { getCurrentSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const session = await getCurrentSession();
  return (
    <div className="mx-auto max-w-[1080px] px-5 pt-20">
      <h1 className="text-[clamp(40px,5.6vw,72px)] font-semibold leading-[1.03] tracking-[-0.035em]">Pay per video, in taka.</h1>
      <p className="mt-5 max-w-[36rem] text-[19px] text-muted-foreground">
        Pay once with bKash, Nagad or Rocket. One credit is one finished video. Previews and edits are always free, and credits never expire.
      </p>
      {isDemo() ? (
        <p className="mt-6 max-w-[36rem] rounded-xl border-[3px] border-ink bg-marigold px-4 py-3 text-[15px] font-semibold text-ink">
          Demo mode: checkout is simulated end to end. Pick a pack to try the bKash, Nagad or Rocket flow; nothing is charged.
        </p>
      ) : env.paymentMode() === "mock" ? (
        <p className="mt-6 max-w-[36rem] rounded-xl border-[3px] border-ink bg-marigold px-4 py-3 text-[15px] font-semibold text-ink">
          Test mode is on. Payments are simulated. Set PAYMENT_MODE=live and UDDOKTAPAY_API_KEY to take real payments.
        </p>
      ) : null}
      <PricingTable signedIn={Boolean(session)} />
    </div>
  );
}
