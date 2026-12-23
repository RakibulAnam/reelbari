import { PricingTable } from "@/components/pricing-cards";
import { isDemo } from "@/lib/demo";
import { env } from "@/lib/env";
import { getCurrentSession } from "@/lib/session";
import { getSay } from "@/lib/ui/server";

export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const [session, { t }] = await Promise.all([getCurrentSession(), getSay()]);
  return (
    <div className="mx-auto max-w-[1180px] px-5 pt-12 sm:pt-16">
      <h1 className="text-[clamp(34px,4.8vw,60px)] font-extrabold leading-[1.2]">{t("রিল হিসাবে দাম, টাকায়", "Pay by the reel, in taka")}</h1>
      <p className="mt-2 max-w-[38rem] text-[18px] text-muted-foreground">
        {t("bKash, Nagad বা Rocket দিয়ে একবার দিন, মাসে মাসে কাটা হয় না। ১ ক্রেডিটে ১টি রিল, পরে দুবার বদলানোর সুযোগসহ। ক্রেডিটের মেয়াদ শেষ হয় না।", "Pay once with bKash, Nagad or Rocket, with nothing charged monthly. One credit is one reel, with two rounds of changes. Credits never expire.")}
      </p>
      {isDemo() ? (
        <p className="mt-6 max-w-[36rem] rounded-xl border-[3px] border-ink bg-marigold px-4 py-3 text-[15px] font-semibold text-ink">
          {t("ডেমো চলছে: পেমেন্টের পুরো ধাপ দেখে নিতে পারেন, কোনো টাকা কাটবে না।", "Demo mode: you can try the whole payment, and nothing is charged.")}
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
