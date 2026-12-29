import type { Language } from "@/remotion/schema";
import { bnDigits as n } from "./lang";

/**
 * The server says what went wrong in English (one text per reason, also in its logs and checks). This is the same
 * list in Bangla, for a visitor who reads the app in Bangla. A text that is not here gets a plain Bangla line, never a
 * half-English page; add the new one here when a route gets a new message. Pure.
 */
type Row = [RegExp, string | ((m: RegExpMatchArray) => string)];
const BN: Row[] = [
  // signing in
  [/^Please sign in first|^Sign in first/, "আগে সাইন ইন করুন।"],
  [/^An account with this email already exists/, "এই ইমেইলে অ্যাকাউন্ট আছে। নতুন না খুলে সাইন ইন করুন।"],
  [/email and password don't match|Invalid login credentials/, "ইমেইল আর পাসওয়ার্ড মিলছে না। আবার দেখুন, অথবা নতুন অ্যাকাউন্ট খুলুন।"],
  [/^Enter a valid email|invalid format/i, "সঠিক ইমেইল লিখুন।"],
  [/at least 6 characters/i, "পাসওয়ার্ডে অন্তত ৬টি অক্ষর দিন।"],
  [/^Enter your email first/, "আগে আপনার ইমেইল লিখুন।"],
  [/^Profile not found/, "আপনার অ্যাকাউন্টের তথ্য পাওয়া যায়নি। বের হয়ে আবার সাইন ইন করুন।"],
  // what the user wrote (src/lib/guard.ts, src/lib/drafting.ts)
  [/^Write your idea/, "আপনার আইডিয়া বা স্ক্রিপ্ট লিখুন।"],
  [/^Tell us a little more/, "আরেকটু লিখুন: গল্পটা বা বিষয়টা কী, কয়েকটা শব্দে।"],
  [/^This looks like symbols or numbers/, "এখানে শুধু চিহ্ন বা সংখ্যা দেখছি। ভিডিওতে কী হবে, কথায় লিখুন।"],
  [/^We could not read this as words/, "লেখাটা পড়া যাচ্ছে না। বাংলা বা ইংরেজিতে লিখুন ভিডিওতে কী হবে।"],
  [/^The same words repeat/, "একই শব্দ বারবার এসেছে। ভিডিওতে কী ঘটবে, লিখুন।"],
  [/^We can't make a video about this/, "এই বিষয়ে আমরা ভিডিও বানাতে পারি না। অন্য গল্প বা বিষয় লিখুন।"],
  [/^We could not make a video from this/, "এটা থেকে ভিডিও বানানো গেল না। কোন গল্প বা বিষয় চান, লিখুন।"],
  [/^The AI writer could not work out/, "এই লেখা থেকে গল্পটা বোঝা গেল না। অন্যভাবে লিখে দেখুন।"],
  [/^We found no spoken lines/, "এই লেখায় বলার বা দেখার মতো কিছু পাইনি। কে কী বলবে, অথবা গল্পটা কী নিয়ে, লিখুন।"],
  [/^We could not read this change/, "এই বদলটা রাখা গেল না। পেজটা রিলোড করে আবার চেষ্টা করুন।"],
  [/^This script cannot be changed line by line/, "এই গল্পটা লাইন ধরে বদলানো যায় না। কী বদলাবে, নিচে লিখুন।"],
  [/^This film is about (\d+) seconds and this reel can be (\d+)/, (m) => `গল্পটা এখন প্রায় ${n(m[1])} সেকেন্ডের, এই রিলে ধরে ${n(m[2])} সেকেন্ড। আগে কিছু বাদ দিন।`],
  [/^More than 6 people speak/, "এই স্ক্রিপ্টে ৬ জনের বেশি কথা বলে। এক রিলে সর্বোচ্চ ৬ জন: কিছু লাইন বর্ণনাকারীকে বা অন্য কাউকে দিন।"],
  [/^Your script takes about (\d+) seconds to say, and this reel can be (\d+) seconds\. (Shorten it, or)?/, (m) => `স্ক্রিপ্টটা বলতে প্রায় ${n(m[1])} সেকেন্ড লাগে, এই রিল হতে পারে ${n(m[2])} সেকেন্ড। ${m[3] ? "ছোট করুন, অথবা বক্সের নিচে দেখানো লাইনগুলো বাদ দিতে রাজি হোন।" : "একটু ছোট করুন।"}`],
  [/^The writer could not make this change/, "এই বদলটা করা গেল না। অন্যভাবে লিখে দেখুন।"],
  [/^We can't make this change/, "এই বদলটা করা যাবে না। অন্য কিছু বলুন।"],
  [/^The AI writer is not answering/, "এই মুহূর্তে লেখক সাড়া দিচ্ছে না। এক মিনিট পর আবার চেষ্টা করুন।"],
  [/^Very many people are writing/, "এখন অনেকে একসাথে লিখছেন। কয়েক মিনিট পর আবার চেষ্টা করুন।"],
  [/^We could not read your choice/, "আপনার পছন্দটা পড়া গেল না। পেজটা রিলোড করে আবার চেষ্টা করুন।"],
  [/^We could not get (a|another) story/, "গল্প আনা গেল না। আবার চেষ্টা করুন।"],
  [/^You have looked at many stories/, "আজ অনেকগুলো গল্প দেখেছেন। একটা থেকে রিল বানান, অথবা একটু পরে আসুন।"],
  // the script
  [/^You have used all (\d+) rewrites/, (m) => `এই স্ক্রিপ্টের ${n(m[1])} বার নতুন করে লেখার সুযোগ শেষ।`],
  [/^This script is already a reel/, "এই স্ক্রিপ্ট থেকে রিল হয়ে গেছে।"],
  [/^This script (has )?changed (while|since)/, "এর মধ্যে স্ক্রিপ্টটা বদলেছে। পেজটা রিলোড করে নতুনটা পড়ুন। কোনো ক্রেডিট বা সুযোগ খরচ হয়নি।"],
  [/^This is a starter draft/, "এটা শুধু একটা নমুনা খসড়া, কারণ লেখক সাড়া দেয়নি। আগে “আবার লিখুন” চাপুন, তারপর রিল বানান। এতে সুযোগ খরচ হবে না।"],
  [/^You have written (\d+) scripts/, (m) => `২৪ ঘণ্টায় ${n(m[1])}টি স্ক্রিপ্ট লিখেছেন। কাল আবার আসুন, অথবা কোনো খসড়া থেকে রিল বানান।`],
  [/^The free plan includes (\d+) scripts/, (m) => `ফ্রি অ্যাকাউন্টে দিনে ${n(m[1])}টি স্ক্রিপ্ট লেখা যায়। কাল আবার আসুন, অথবা ক্রেডিট কিনে চালিয়ে যান।`],
  [/^We could not check your daily allowance/, "আপনার আজকের হিসাব দেখা গেল না। এক মিনিট পর আবার চেষ্টা করুন।"],
  // making the reel
  [/^You have no credits left/, "আপনার ফ্রি রিলটি নেওয়া হয়ে গেছে আর কোনো ক্রেডিট নেই। আরও রিল বানাতে ক্রেডিট কিনুন।"],
  [/^Today's free reels have all been taken/, "আজকের সব ফ্রি রিল শেষ। স্ক্রিপ্ট জমা আছে: কাল আসুন, অথবা ক্রেডিট কিনে এখনই বানান।"],
  [/^Making a reel failed several times/, "আজ কয়েকবার রিল বানানো যায়নি। কোনো ক্রেডিট কাটা হয়নি। কাল আবার চেষ্টা করুন।"],
  [/^This reel was made with an earlier version/, "এই রিলটা রিলবাড়ির আগের সংস্করণে বানানো, তাই এখানে আর খোলা যায় না। আপনার গল্প ঠিকই আছে: ওটা দিয়ে নতুন রিল বানান।"],
  [/^Make the reel first|^This is still a script/, "এটা এখনও স্ক্রিপ্ট। আগে রিল বানান।"],
  [/^This reel is being made right now/, "রিলটি এখন তৈরি হচ্ছে। শেষ হলে মুছতে পারবেন।"],
  [/^Pro voices require/, "এই কণ্ঠের জন্য ক্রেডিট প্যাক লাগবে।"],
  [/^You have recorded voices many times/, "আজ অনেকবার কণ্ঠ রেকর্ড করেছেন। কাল আবার চেষ্টা করুন।"],
  [/^Today's voice limit is used up/, "আজকের কণ্ঠ রেকর্ডের সীমা শেষ। রিল জমা আছে, নতুন দিন শুরু হলে কণ্ঠ রেকর্ড হবে।"],
  [/^The voices are still being recorded/, "কণ্ঠ এখনও রেকর্ড হচ্ছে। এক মিনিট পর রিলটি আবার খুলুন।"],
  [/^(\d+) lines? could not be voiced/, (m) => `${n(m[1])}টি লাইনের কণ্ঠ রেকর্ড করা যায়নি। সেগুলো শুধু লেখায় দেখা যাবে। পরে রিলটি আবার খুললে কণ্ঠ দেওয়ার চেষ্টা হবে।`],
  // changes and versions
  [/^Say what should change/, "কী বদলাতে চান, কয়েকটা শব্দে লিখুন।"],
  [/^A reel can be made again (\d+) times/, (m) => `একটা রিল ${n(m[1])} বার নতুন করে বানানো যায়। দুটোই ব্যবহার হয়ে গেছে।`],
  [/^The voices of this reel are still/, "এই রিলের কণ্ঠ এখনও রেকর্ড হচ্ছে। শেষ হলে বদলাতে বলুন।"],
  [/^That version is no longer here/, "এই সংস্করণটি আর নেই।"],
  // downloads
  [/^You already have reels rendering/, "আপনার আগের ভিডিও এখনও তৈরি হচ্ছে। একটা শেষ হলে আবার চেষ্টা করুন।"],
  [/^You have exported many reels/, "২৪ ঘণ্টায় অনেক ভিডিও নামিয়েছেন। কাল আবার চেষ্টা করুন।"],
  [/^This video was deleted (\d+) hours/, (m) => `ভিডিওটি বানানোর ${n(m[1])} ঘণ্টা পর মুছে গেছে। স্ক্রিপ্ট এখনও আছে।`],
  [/^Reels are made on your own device/, "রিল আপনার নিজের ডিভাইসে তৈরি হয়। নতুন Chrome আছে এমন ফোন বা কম্পিউটারে রিলটি খুলুন।"],
  [/^(Project|Render) not found|^Not found/, "এটা পাওয়া যায়নি। হয়তো মুছে ফেলা হয়েছে।"],
  // paying
  [/^Enter an 11-digit mobile/, "০১ দিয়ে শুরু ১১ সংখ্যার মোবাইল নম্বর লিখুন।"],
  [/^Payment not found|find that payment/, "এই পেমেন্টটি পাওয়া যায়নি।"],
  // the connection
  [/^(Failed to fetch|Load failed|NetworkError)/i, "ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না। সংযোগ দেখে আবার চেষ্টা করুন।"],
];

const PLAIN = { bn: "কাজটা হলো না। একটু পরে আবার চেষ্টা করুন।", en: "That did not work. Please try again in a moment." };

/** `otherwise`: what to say when the text is unknown (in the visitor's language already). */
export function sayError(message: unknown, lang: Language, otherwise?: string): string {
  const m = typeof message === "string" ? message.trim() : "";
  if (lang === "en") return /^(Failed to fetch|Load failed|NetworkError)/i.test(m) ? "No internet connection. Check it and try again." : m || otherwise || PLAIN.en;
  // already Bangla (the device's own messages, the AI's question)
  if (/[ঀ-৿]/.test(m) && !/^[A-Za-z]/.test(m)) return m;
  for (const [re, bn] of BN) { const hit = m.match(re); if (hit) return typeof bn === "string" ? bn : bn(hit); }
  return otherwise ?? PLAIN.bn;
}

/** The director's remarks on a draft (src/lib/director/direct.ts, repair.ts) in Bangla; null for one with no Bangla text. */
const NOTES: Row[] = [
  [/^Section (\d+) \("(.+)"\) does not say what is seen/, (m) => `${n(m[1])} নম্বর অংশে (“${m[2]}”) কী দেখা যাবে তা লেখা নেই।`],
  [/^A line in "(.+)" runs about (\d+) seconds/, (m) => `“${m[1]}” অংশের একটা লাইন প্রায় ${n(m[2])} সেকেন্ডের। ছোট লাইন বেশি জমে।`],
  [/^A line in "(.+)" has numbers/, (m) => `“${m[1]}” অংশের একটা লাইনে সংখ্যা অঙ্কে লেখা। কথায় লিখলে কণ্ঠ ভালো শোনায়।`],
  [/^Nothing physically happens/, "স্ক্রিপ্টে কেউ কিছু করছে না, শুধু কথা। কে কী করে, লিখতে বলুন।"],
  [/^The first line is (\d+) words/, (m) => `প্রথম লাইনে ${n(m[1])}টি শব্দ। ১৬টির কম হলে দর্শক তাড়াতাড়ি আটকায়।`],
  [/^One scene is not a story/, "একটা দৃশ্যে গল্প হয় না: শুরু আর শেষ দুটোই লাগবে।"],
  [/^Scene (\d+)'s line runs about (\d+) seconds/, (m) => `${n(m[1])} নম্বর দৃশ্যের লাইনটা প্রায় ${n(m[2])} সেকেন্ডের। ভাগ করলে ছবি বেশি বদলাবে।`],
  [/^Scene (\d+)'s headline is longer/, (m) => `${n(m[1])} নম্বর দৃশ্যের শিরোনাম ৮ শব্দের বেশি।`],
  [/^Scene (\d+)'s line has numbers/, (m) => `${n(m[1])} নম্বর দৃশ্যের লাইনে সংখ্যা অঙ্কে লেখা। কথায় লিখলে কণ্ঠ ভালো শোনায়।`],
  [/^Scene (\d+) has no action/, (m) => `${n(m[1])} নম্বর দৃশ্যে কেউ কিছু করছে না।`],
  [/^About (\d+) seconds is too short/, (m) => `প্রায় ${n(m[1])} সেকেন্ডে গল্প বলা কঠিন।`],
  [/^About (\d+) seconds is long/, (m) => `প্রায় ${n(m[1])} সেকেন্ড একটা রিলের জন্য লম্বা।`],
];
export function sayNote(note: string, lang: Language): string | null {
  if (lang === "en") return note;
  for (const [re, bn] of NOTES) { const hit = note.match(re); if (hit) return typeof bn === "string" ? bn : bn(hit); }
  return null;
}
