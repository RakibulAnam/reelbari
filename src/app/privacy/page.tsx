import Link from "next/link";

export const metadata = { title: "Privacy Policy — Reelbari" };

export default function Page() {
  return (
    <div className="mx-auto max-w-[680px] px-5 py-16">
      <h1 className="text-[44px] font-extrabold leading-tight">Privacy Policy</h1>
      <p className="mt-4 text-[17px] text-muted-foreground">[YOUR PRIVACY POLICY GOES HERE] This page will be published before launch.</p>
      <Link href="/" className="mt-6 inline-block font-bold text-pink">Back to Reelbari</Link>
    </div>
  );
}
