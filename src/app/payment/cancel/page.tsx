import Link from "next/link";
import { getSay } from "@/lib/ui/server";
import { buttonVariants } from "@/components/ui/button";

export default async function PaymentCancel() {
  const { t } = await getSay();
  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center">
      <h1 className="text-[36px] font-extrabold leading-[1.25]">{t("পেমেন্ট বাতিল হয়েছে", "Payment cancelled")}</h1>
      <p className="mt-2 text-muted-foreground">{t("কোনো টাকা কাটা হয়নি। যখন খুশি আবার চেষ্টা করতে পারেন।", "No money was taken. You can try again any time.")}</p>
      <Link href="/pricing" className={buttonVariants({ className: "mt-6" })}>
        {t("দামের পাতায় ফিরুন", "Back to pricing")}
      </Link>
    </div>
  );
}
