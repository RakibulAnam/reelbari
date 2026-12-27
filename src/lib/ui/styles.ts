import { TEMPLATE_INFO, type Language, type TemplateId } from "@/remotion/schema";

/** The art styles as the visitor reads about them: the English is in each look's own file, the Bangla is here. */
const BN: Record<TemplateId, { description: string; bestFor: string }> = {
  toon: { description: "উজ্জ্বল রঙের টুডি কার্টুন: গল্প থেকে আঁকা মানুষ আর পশুপাখি, বড় বড় চোখ, মজার মুখভঙ্গি আর প্রতি লাইনে নতুন ছবি।", bestFor: "মজার গল্প, গ্রামের গল্প, শিক্ষার গল্প, বাচ্চাদের গল্প" },
  clay: { description: "মাটির পুতুলের মতো মানুষ, পশুপাখি আর জায়গা: গায়ে আঙুলের ছাপ, স্টুডিওর নরম আলো, স্টপ-মোশন ছবির মতো থেমে থেমে নড়া।", bestFor: "হাসি, পরিবার, খাবার, পশুপাখি" },
  lightShadow: { description: "পর্দার আড়ালে একটা বাতি, সামনে ছায়াপুতুল: সোনালি নকশা কাটা কালো শরীর, রঙিন কাপড় আর স্তরে স্তরে কাগজের দৃশ্য।", bestFor: "রূপকথা, ভয়, প্রেম" },
  nakshiKantha: { description: "পুরো ছবিটাই সেলাই করা: কাঁথাফোঁড়, রঙিন সুতার ভরাট আর লোকজ পাড়। মানুষ আর গ্রাম যেন নানির পুরোনো কাঁথা থেকে উঠে এসেছে।", bestFor: "রূপকথা, ভালোবাসা, গ্রাম, উৎসব" },
  rubberHose: { description: "১৯৩০ সালের কার্টুনের মতো: পাইপের মতো নরম হাত-পা, বড় বড় চোখ, তালে তালে দুলতে থাকা সবাই, পেছনে জলরঙের জগৎ।", bestFor: "হুড়োহুড়ি, পশুপাখি, গান, মজার ভূত" },
  halftoneComic: { description: "ছাপা কমিক জ্যান্ত হয়ে উঠেছে: মোটা কালির দাগ, ফোঁটা ফোঁটা ছায়া, চড়া রং, গতির রেখা আর বড় হরফের শব্দ।", bestFor: "অ্যাকশন, রহস্য, কল্পবিজ্ঞান, তথ্য" },
  retro3d: { description: "পুরোনো দিনের ভিডিও গেম: কোনাচে শরীর, আঁকা মুখ, কুয়াশা, রাতের একটা হলুদ বাতি আর কথার জন্য মেসেজ বক্স।", bestFor: "ভয়, ইন্টারনেটের রসিকতা, পুরোনো দিনের স্মৃতি" },
  notebookDoodle: { description: "খাতার পেছনের পাতায় বলপেনে আঁকা মানুষ: দাগ পেরিয়ে যাওয়া মার্কারের রং, কাটাকুটি ছায়া, আর রুলটানা পাতাই তাদের দুনিয়া।", bestFor: "মজার আর মন ভালো করা গল্প, ব্যাখ্যা, পড়ার টিপস" },
};
export const styleName = (id: TemplateId, lang: Language) => (lang === "bn" ? TEMPLATE_INFO[id].nameBn : TEMPLATE_INFO[id].name);
export const styleText = (id: TemplateId, lang: Language) => (lang === "bn" ? BN[id] : { description: TEMPLATE_INFO[id].description, bestFor: TEMPLATE_INFO[id].bestFor });
