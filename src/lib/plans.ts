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

export function isPackId(v: unknown): v is PackId {
  return v === "starter" || v === "creator" || v === "agency";
}

export function isProPlan(plan: PlanId) {
  return plan !== "free";
}
