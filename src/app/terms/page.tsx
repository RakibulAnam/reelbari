import Link from "next/link";
import { getSay } from "@/lib/ui/server";

export const generateMetadata = async () => ({ title: (await getSay()).t("শর্তাবলি: রিলবাড়ি", "Terms: Reelbari") });

export default async function Page() {
  const { t } = await getSay();
  return (
    <div className="mx-auto max-w-[680px] px-5 py-14">
      <h1 className="text-[clamp(32px,5vw,44px)] font-extrabold leading-[1.25]">{t("শর্তাবলি", "Terms of Service")}</h1>
      <p className="mt-3 text-[17px] text-muted-foreground">{t("শর্তাবলি এখনও লেখা হয়নি। সবার জন্য চালু হওয়ার আগে এখানে থাকবে।", "The terms are not written yet. They will be here before the public launch.")}</p>
      <Link href="/" className="mt-6 inline-block font-bold text-pink">{t("প্রথম পাতায় ফিরুন", "Back to the home page")}</Link>
    </div>
  );
}
