export type PlanId = "free" | "starter" | "creator" | "agency";
export type PackId = Exclude<PlanId, "free">;

export const CREDIT_PACKS: Record<PackId, { id: PackId; name: string; nameBn: string; priceBdt: number; credits: number; perks: string[]; highlight?: boolean; badge?: string }> = {
  starter: {
    id: "starter",
    name: "Starter",
    nameBn: "স্টার্টার",
    priceBdt: 249,
    credits: 10,
    perks: ["10 HD reels (1080p)", "No watermark", "All art styles", "Bangla and English voices"],
  },
  creator: {
    id: "creator",
    name: "Creator",
    nameBn: "ক্রিয়েটর",
    priceBdt: 599,
    credits: 30,
    perks: ["30 HD reels (1080p)", "No watermark", "Acted voices for every character", "Priority rendering"],
    highlight: true,
    // 599 / 30 ≈ ৳19.97 per reel vs 249 / 10 = ৳24.90 on Starter: 19.8% less per reel.
    badge: "Most Popular — Save 20%",
  },
  agency: {
    id: "agency",
    name: "Agency",
    nameBn: "এজেন্সি",
    priceBdt: 1299,
    credits: 75,
    perks: ["75 HD reels (1080p)", "No watermark", "Acted voices for every character", "Best price per reel (about ৳17)"],
  },
};

export const FREE_TRIAL = { videos: 1, maxSeconds: 15, watermark: true };

/** Free reels the whole app gives away in one Dhaka day: each one costs real AI money (FREE_REELS_PER_DAY; 0 = none). */
export function freeReelsPerDay(raw: string | undefined = process.env.FREE_REELS_PER_DAY): number {
  const n = Number(raw);
  return raw?.trim() && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 50;
}
export const FREE_DAY_FULL = "Today's free reels have all been taken. Your script is saved: come back tomorrow, or buy a credit pack to make it now.";
/** The start of the current day in Bangladesh (UTC+6, no summer time), when the day's free reels start again. */
export function dhakaDayStart(now = Date.now()): number {
  const off = 6 * 3600_000, day = 86_400_000;
  return Math.floor((now + off) / day) * day - off;
}

export function isPackId(v: unknown): v is PackId {
  return v === "starter" || v === "creator" || v === "agency";
}

export function isProPlan(plan: PlanId) {
  return plan !== "free";
}
