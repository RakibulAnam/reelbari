import Link from "next/link";

export const metadata = { title: "Terms of Service — Reelbari" };

export default function Page() {
  return (
    <div className="mx-auto max-w-[680px] px-5 py-16">
      <h1 className="text-[44px] font-extrabold leading-tight">Terms of Service</h1>
      <p className="mt-4 text-[17px] text-muted-foreground">[YOUR TERMS OF SERVICE GOES HERE] This page will be published before launch.</p>
      <Link href="/" className="mt-6 inline-block font-bold text-pink">Back to Reelbari</Link>
    </div>
  );
}
