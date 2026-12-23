import { CREDIT_PACKS, FREE_TRIAL } from "@/lib/plans";
import { getSay } from "@/lib/ui/server";
import { formatBdt } from "@/lib/utils";
import { BuyButton } from "./buy-button";

const COLORS = ["#ffffff", "#3aa7ff", "#ffc21a", "#e5007e"];

/** What a pack gives, in Bangla. A perk that is not in this list has nothing behind it in the app and is not shown. */
const PERKS: Record<string, string> = {
  "No watermark": "ওয়াটারমার্ক থাকবে না", "All art styles": "সাতটা আর্ট স্টাইলই", "Bangla and English voices": "বাংলা আর ইংরেজি কণ্ঠ",
  "Acted voices for every character": "প্রত্যেক চরিত্রের অভিনয় করা কণ্ঠ", "Best price per reel (about ৳17)": "রিলপ্রতি সবচেয়ে কম দাম (প্রায় ৳১৭)",
};

/** Sticker price cards. */
export async function PricingTable({ signedIn }: { signedIn: boolean }) {
  const { t, n } = await getSay();
  const packs = Object.values(CREDIT_PACKS);
  return (
    <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      <Card
        color={COLORS[0]}
        name={t("ফ্রি", "Free")}
        price={n("৳0")}
        detail={t(`${n(FREE_TRIAL.videos)}টি রিল, প্রায় ${n(FREE_TRIAL.maxSeconds)} সেকেন্ড`, `${FREE_TRIAL.videos} reel, about ${FREE_TRIAL.maxSeconds} seconds`)}
        perVideo={t("ছোট একটা ওয়াটারমার্ক থাকবে", "With a small watermark")}
        perks={[t("সাতটা আর্ট স্টাইলই", "All seven art styles"), t("বাংলা আর ইংরেজি কণ্ঠ", "Bangla and English voices"), t("স্ক্রিপ্ট ৩ বার নতুন করে লেখা যায়", "3 script rewrites")]}
      >
        <a href="/studio/new" className="press flex h-12 items-center justify-center rounded-2xl border-[3px] border-ink bg-background text-[17px] font-bold text-ink">
          {t("ফ্রি শুরু করুন", "Start free")}
        </a>
      </Card>
      {packs.map((pack, i) => (
        <Card
          key={pack.id}
          color={COLORS[i + 1]}
          dark={i === 2}
          name={t(pack.nameBn, pack.name)}
          note={pack.badge ? t("২০% সাশ্রয়", "Save 20%") : undefined}
          price={n(formatBdt(pack.priceBdt))}
          detail={t(`${n(pack.credits)}টি রিল`, `${pack.credits} reels`)}
          perVideo={t(`রিলপ্রতি প্রায় ${n(formatBdt(Math.round(pack.priceBdt / pack.credits)))}`, `about ${formatBdt(Math.round(pack.priceBdt / pack.credits))} per reel`)}
          perks={pack.perks.filter((p) => PERKS[p]).map((p) => t(PERKS[p], p))}
        >
          <BuyButton packId={pack.id} signedIn={signedIn} highlight={pack.highlight} />
        </Card>
      ))}
    </div>
  );
}

function Card({
  color,
  dark,
  name,
  note,
  price,
  detail,
  perVideo,
  perks,
  children,
}: {
  color: string;
  dark?: boolean;
  name: string;
  note?: string;
  price: string;
  detail: string;
  perVideo: string;
  perks: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex flex-col rounded-[26px] border-4 border-ink p-6 shadow-[8px_8px_0_#1a1033]" style={{ background: color, color: dark ? "#ffffff" : "#1a1033" }}>
      {note ? <span className="absolute -top-4 right-5 rotate-[3deg] rounded-full border-[3px] border-ink bg-marigold px-3 py-0.5 text-[14px] font-extrabold text-ink">{note}</span> : null}
      <h3 className="text-[22px] font-extrabold">{name}</h3>
      <p className="mt-3 text-[48px] font-extrabold leading-[1.1] tabular-nums">{price}</p>
      <p className="mt-2 text-[17px] font-bold">{detail}</p>
      <p className="text-[15px] font-medium">{perVideo}</p>
      <ul className="mt-5 space-y-1.5 text-[15px] font-medium">
        {perks.map((p) => (
          <li key={p} className="flex gap-2">
            <span aria-hidden>✓</span>
            {p}
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-6">{children}</div>
    </div>
  );
}
