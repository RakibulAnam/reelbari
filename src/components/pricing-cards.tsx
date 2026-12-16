import { CREDIT_PACKS, FREE_TRIAL } from "@/lib/plans";
import { formatBdt } from "@/lib/utils";
import { BuyButton } from "./buy-button";

const COLORS = ["#ffffff", "#3aa7ff", "#ffc21a", "#e5007e"];

/** Sticker price cards. */
export function PricingTable({ signedIn }: { signedIn: boolean }) {
  const packs = Object.values(CREDIT_PACKS);
  return (
    <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      <Card
        color={COLORS[0]}
        name="Free"
        price="৳0"
        detail={`${FREE_TRIAL.videos} reel up to ${FREE_TRIAL.maxSeconds} seconds`}
        perVideo="With a small watermark"
        perks={["3 script rewrites per reel", "Free Bangla and English voices", "1080p MP4"]}
      >
        <a href="/studio/new" className="press flex h-11 items-center justify-center rounded-2xl border-[3px] border-ink bg-background font-bold text-ink">
          Start free
        </a>
      </Card>
      {packs.map((pack, i) => (
        <Card
          key={pack.id}
          color={COLORS[i + 1]}
          dark={i === 2}
          name={pack.name}
          note={pack.badge}
          price={formatBdt(pack.priceBdt)}
          detail={`${pack.credits} reels`}
          perVideo={`${formatBdt(Math.round(pack.priceBdt / pack.credits))} per reel`}
          perks={pack.perks.filter((p) => !p.toLowerCase().includes("hd reels"))}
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
      <p className="mt-3 text-[52px] font-extrabold leading-none tabular-nums">{price}</p>
      <p className="mt-2 text-[17px] font-bold">{detail}</p>
      <p className="text-[14px] font-medium opacity-80">{perVideo}</p>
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
