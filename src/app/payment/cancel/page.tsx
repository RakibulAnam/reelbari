import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function PaymentCancel() {
  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center">
      <h1 className="text-[40px] font-semibold leading-tight tracking-[-0.03em]">Payment cancelled</h1>
      <p className="mt-2 text-muted-foreground">No money was taken. You can try again any time.</p>
      <Link href="/pricing" className={buttonVariants({ className: "mt-6" })}>
        Back to pricing
      </Link>
    </div>
  );
}
