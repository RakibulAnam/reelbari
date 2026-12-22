import Link from "next/link";
import { PricingTable } from "@/components/pricing-cards";
import { Billboard } from "@/components/stream/billboard";
import { HowItsMade } from "@/components/stream/how-its-made";
import { Row } from "@/components/stream/row";
import { byId, CATALOG, FEATURED, SHELVES } from "@/lib/catalog";
import { getCurrentSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await getCurrentSession();
  const start = "/studio/new";
  return (
    <>
      <Billboard items={FEATURED.map(byId)} startHref={start} />

      <div id="rows" className="scroll-mt-20 pt-14">
        {SHELVES.map((shelf) => (
          <Row key={shelf.title} title={shelf.title} items={shelf.ids.map(byId)} startHref={start} />
        ))}
      </div>

      <HowItsMade />

      <section className="mx-auto max-w-[1400px] px-5 pt-20 sm:px-10">
        <h2 className="text-[clamp(40px,5vw,64px)] font-extrabold leading-[0.95] text-ink">টাকায় দাম, রিল প্রতি</h2>
        <p className="mt-3 max-w-[36rem] text-[19px] font-medium text-ink">
          Your first 30-second reel is free. After that, buy credits once with bKash, Nagad or Rocket and use them whenever you like.
        </p>
        <PricingTable signedIn={Boolean(session)} />
      </section>

      <section className="mx-auto mt-20 max-w-[1400px] px-5 sm:px-10">
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-[32px] border-4 border-ink bg-leaf px-8 py-12 shadow-[10px_10px_0_#1a1033] sm:px-14">
          <div>
            <h2 className="text-[clamp(40px,5vw,64px)] font-extrabold leading-[0.95] text-ink">তাহলে শুরু করা যাক!</h2>
            <p className="mt-2 text-[19px] font-medium text-ink">{CATALOG.length} templates, free Bangla voices, your first reel on us.</p>
          </div>
          <Link href={start} className="press inline-flex h-14 items-center rounded-2xl border-4 border-ink bg-marigold px-7 text-[20px] font-extrabold text-ink">
            Make your first reel free
          </Link>
        </div>
      </section>
    </>
  );
}
