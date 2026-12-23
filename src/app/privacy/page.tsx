import Link from "next/link";
import { env } from "@/lib/env";
import { getSay } from "@/lib/ui/server";
import { VIDEO_KEEP_HOURS } from "@/lib/render/expiry";
import { bn } from "@/lib/render/device/plan";
import { KEEP_HOURS } from "@/lib/versions";

export const generateMetadata = async () => ({ title: (await getSay()).t("গোপনীয়তা: রিলবাড়ি", "Privacy: Reelbari") });

type Row = [what: string, detail: string, until: string];

/** What the app really stores and who receives what. Change it together with the code it describes. */
const BN: Row[] = [
  ["অ্যাকাউন্ট", "ইমেইল, নাম, প্ল্যান আর ক্রেডিট। Google দিয়ে ঢুকলে Google আপনার নাম ও ইমেইল আমাদের দেয়।", "অ্যাকাউন্ট থাকা পর্যন্ত"],
  ["আইডিয়া, স্ক্রিপ্ট আর রিল", "আপনি যা লেখেন, তা থেকে তৈরি স্ক্রিপ্ট, আর রিলের দৃশ্যের তথ্য।", "আপনি রিলটি মুছে ফেলা পর্যন্ত"],
  ["কণ্ঠ আর শব্দ", "রিলের জন্য বানানো কণ্ঠের ফাইল। এগুলো কৃত্রিম কণ্ঠ, আপনার গলা রেকর্ড করা হয় না। শব্দ ও মিউজিকের ফাইল আপনার অন্য রিলেও ব্যবহার হয়।", "কণ্ঠ: রিল মুছে ফেলা পর্যন্ত। শব্দ ও মিউজিক: অ্যাকাউন্ট থাকা পর্যন্ত"],
  ["ভিডিও ফাইল", "ভিডিও আপনার ফোন বা কম্পিউটারে তৈরি হয়। একটি কপি আমাদের কাছে থাকে, যাতে আবার ডাউনলোড করতে পারেন। কপির লিংক যার কাছে থাকবে সে ভিডিওটি দেখতে পারবে।", `${bn(VIDEO_KEEP_HOURS)} ঘণ্টা, তারপর মুছে যায়`],
  ["পেমেন্ট", "প্যাক, টাকার পরিমাণ, পেমেন্টের মাধ্যম আর লেনদেন নম্বর। আপনার কার্ড বা ওয়ালেটের পিন আমরা দেখি না।", "হিসাবের জন্য, অ্যাকাউন্ট থাকা পর্যন্ত"],
  ["ব্যবহারের হিসাব", "কবে কতবার স্ক্রিপ্ট, রিল বা কণ্ঠ বানিয়েছেন, শুধু সংখ্যা ও সময়। দৈনিক সীমা মানার জন্য।", "অ্যাকাউন্ট থাকা পর্যন্ত"],
];
const EN: Row[] = [
  ["Account", "Your email, name, plan and credits. If you sign in with Google, Google gives us your name and email.", "As long as you have the account"],
  ["Ideas, scripts and reels", "What you write, the script made from it, and the reel's scene data.", "Until you delete the reel"],
  ["Voices and sounds", "The voice files made for your reel. They are synthetic voices; your own voice is never recorded. Sound and music files are reused in your other reels.", "Voices: until you delete the reel. Sounds and music: as long as you have the account"],
  ["The video file", "The video is made on your own phone or computer. We keep one copy so you can download it again. Anyone who has the copy's link can watch it.", `${VIDEO_KEEP_HOURS} hours, then it is deleted`],
  ["Payments", "The pack, the amount, the payment method and the transaction number. We never see your card details or wallet PIN.", "For our accounts, as long as you have the account"],
  ["Usage counts", "When you made scripts, reels or voices: only the count and the time, to keep the daily limits.", "As long as you have the account"],
];

function Table({ rows, head }: { rows: Row[]; head: Row }) {
  return (
    <dl className="mt-5 space-y-3">
      {rows.map(([what, detail, until]) => (
        <div key={what} className="rounded-[16px] border-[3px] border-ink bg-card p-4">
          <dt className="text-[18px] font-bold">{what}</dt>
          <dd className="mt-1 text-[16px]">{detail}</dd>
          <dd className="mt-2 text-[15px] text-muted-foreground"><b>{head[2]}:</b> {until}</dd>
        </div>
      ))}
    </dl>
  );
}
const H = ({ children }: { children: React.ReactNode }) => <h2 className="mt-10 text-[26px] font-bold leading-snug">{children}</h2>;
const List = ({ children }: { children: React.ReactNode }) => <ul className="mt-3 list-disc space-y-2 pl-5 text-[16px]">{children}</ul>;

export default async function Page() {
  const { bn: inBangla, t } = await getSay();
  const mail = process.env.SUPPORT_EMAIL?.trim(), app = env.appName();
  return (
    <div className="mx-auto max-w-[760px] px-5 py-14">
      {inBangla ? <article lang="bn">
        <h1 className="text-[clamp(34px,6vw,48px)] font-extrabold leading-tight">গোপনীয়তা</h1>
        <p className="mt-3 text-[17px] text-muted-foreground">{app} কী রাখে, কত দিন রাখে, আর কার কাছে কী যায়।</p>
        <H>আমরা কী রাখি, কত দিন</H>
        <Table rows={BN} head={["কী", "বিস্তারিত", "কত দিন"]} />
        <H>আপনার ডিভাইসে যা থাকে</H>
        <p className="mt-3 text-[16px]">লগইন ধরে রাখার কুকি, আর ভিডিও তৈরির সময় তার অংশগুলো, যাতে পাতা বন্ধ হলেও কাজ আবার চলতে পারে। অংশগুলো {bn(24)} ঘণ্টার পর আর ব্যবহার হয় না, এবং পরের বার ভিডিও বানানোর সময় মুছে যায়।</p>
        <H>কার কাছে কী যায়</H>
        <List>
          <li><b>Remotion:</b> ভিডিও তৈরি হয় Remotion-এর সফটওয়্যারে। আপনার ব্রাউজারে ভিডিও তৈরি হলে সেটি Remotion-কে একটি ব্যবহারের খবর পাঠায়: আমাদের সাইটের ঠিকানা, আপনার ইন্টারনেট ঠিকানা (IP), আর কাজটি সফল হয়েছে কি না। আপনার নাম, স্ক্রিপ্ট বা ভিডিও পাঠায় না।</li>
          <li><b>AI সেবা (OpenRouter ও Google Gemini):</b> আপনার লেখা আইডিয়া বা স্ক্রিপ্ট, যাতে রিল লেখা ও সাজানো যায়। আপনার নাম বা ইমেইল নয়।</li>
          <li><b>কণ্ঠের সেবা (Google Gemini, দরকারে Microsoft Edge):</b> রিলের সংলাপ।</li>
          <li><b>Supabase:</b> অ্যাকাউন্ট, রিল আর ফাইল এখানে জমা থাকে।</li>
          <li><b>UddoktaPay:</b> পেমেন্টের সময় আপনার নাম, ইমেইল আর টাকার পরিমাণ।</li>
        </List>
        <p className="mt-3 text-[16px]">স্ক্রিপ্টে নিজের বা অন্যের ব্যক্তিগত তথ্য, যেমন ফোন নম্বর বা ঠিকানা, লিখবেন না।</p>
        <H>মুছে ফেলা</H>
        <p className="mt-3 text-[16px]">রিল মুছলে তার স্ক্রিপ্ট, তথ্য আর কণ্ঠের ফাইল মুছে যায়; ভিডিওর কপি {bn(VIDEO_KEEP_HOURS)} ঘণ্টার মধ্যে। একটি রিলের বাড়তি সংস্করণ {bn(KEEP_HOURS)} ঘণ্টা পর মুছে যায়।{mail ? <> পুরো অ্যাকাউন্ট মুছতে লিখুন: <a className="font-bold text-pink" href={`mailto:${mail}`}>{mail}</a>।</> : null}</p>
      </article> : <article lang="en">
        <h1 className="text-[clamp(34px,6vw,48px)] font-extrabold leading-tight">Privacy</h1>
        <p className="mt-3 text-[17px] text-muted-foreground">What {app} keeps, for how long, and who receives what.</p>
        <H>What we store, and for how long</H>
        <Table rows={EN} head={["What", "Detail", "Kept"]} />
        <H>What stays on your device</H>
        <p className="mt-3 text-[16px]">The cookie that keeps you signed in, and the pieces of a video while it is being made, so the work can go on if the page closes. The pieces are not used after 24 hours and are removed the next time you make a video.</p>
        <H>Who receives what</H>
        <List>
          <li><b>Remotion:</b> videos are made with Remotion&apos;s software. When your browser makes a video, it sends Remotion a usage event: our site&apos;s address, your internet (IP) address, and whether it succeeded. It does not send your name, script or video.</li>
          <li><b>AI services (OpenRouter and Google Gemini):</b> the idea or script you write, so the reel can be written and staged. Not your name or email.</li>
          <li><b>Voice services (Google Gemini, and Microsoft Edge when needed):</b> the reel&apos;s spoken lines.</li>
          <li><b>Supabase:</b> stores the accounts, reels and files.</li>
          <li><b>UddoktaPay:</b> your name, email and the amount, when you pay.</li>
        </List>
        <p className="mt-3 text-[16px]">Please do not write private details in a script, such as phone numbers or addresses, yours or anybody else&apos;s.</p>
        <H>Deleting</H>
        <p className="mt-3 text-[16px]">Deleting a reel deletes its script, its data and its voice files; the copy of the video goes within {VIDEO_KEEP_HOURS} hours. Extra versions of a reel are deleted after {KEEP_HOURS} hours.{mail ? <> To delete your whole account, write to <a className="font-bold text-pink" href={`mailto:${mail}`}>{mail}</a>.</> : null}</p>
      </article>}
      <Link href="/" className="mt-10 inline-block font-bold text-pink">{t("প্রথম পাতায় ফিরুন", "Back to the first page")}</Link>
    </div>
  );
}
