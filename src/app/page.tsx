import Link from "next/link";
import { PricingTable } from "@/components/pricing-cards";
import { Billboard } from "@/components/stream/billboard";
import { HowItsMade } from "@/components/stream/how-its-made";
import { Row } from "@/components/stream/row";
import { CATALOG } from "@/lib/catalog";
import { getCurrentSession } from "@/lib/session";
import { getSay } from "@/lib/ui/server";
import { STYLE_CHOICE } from "@/remotion/looks/ready";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [session, { t }] = await Promise.all([getCurrentSession(), getSay()]);
  const start = "/studio/new", h2 = "text-[clamp(32px,4.4vw,56px)] font-extrabold leading-[1.2] text-ink";
  return (
    <>
      <Billboard items={CATALOG} startHref={start} />

      {STYLE_CHOICE ? (
        <div id="rows" className="scroll-mt-20 pt-14">
          <Row title={t("আর্ট স্টাইল", "Art styles")} items={CATALOG} startHref={start} />
        </div>
      ) : null}

      <HowItsMade />

      <section className="mx-auto max-w-[1400px] px-5 pt-20 sm:px-10">
        <h2 className={h2}>{t("টাকায় দাম, রিল হিসাবে", "Priced in taka, by the reel")}</h2>
        <p className="mt-2 max-w-[36rem] text-[18px] font-medium text-ink">
          {t("প্রথম রিল ফ্রি। এরপর bKash, Nagad বা Rocket দিয়ে একবার ক্রেডিট কিনুন, যখন খুশি ব্যবহার করুন।", "Your first reel is free. After that, buy credits once with bKash, Nagad or Rocket and use them whenever you like.")}
        </p>
        <PricingTable signedIn={Boolean(session)} />
      </section>

      <section className="mx-auto mt-20 max-w-[1400px] px-5 sm:px-10">
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-[32px] border-4 border-ink bg-leaf px-6 py-9 shadow-[8px_8px_0_#1a1033] sm:px-14 sm:py-12">
          <div>
            <h2 className={h2}>{t("তাহলে শুরু করা যাক!", "Shall we start?")}</h2>
            <p className="mt-1 text-[18px] font-medium text-ink">{t("স্ক্রিপ্ট থাকলে দিন, না থাকলে গল্প আমরা দেব।", "Bring a script, or let us bring the story.")}</p>
          </div>
          <Link href={start} className="press inline-flex min-h-14 items-center rounded-2xl border-4 border-ink bg-marigold px-7 text-[20px] font-extrabold text-ink">
            {t("প্রথম রিল ফ্রি বানান", "Make your first reel free")}
          </Link>
        </div>
      </section>
    </>
  );
}
