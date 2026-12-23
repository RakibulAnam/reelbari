import type { Language } from "@/remotion/schema";

/**
 * The language of the app itself (menus, buttons, messages), which the visitor picks in the header and a cookie
 * remembers. Bangla until they pick. A reel's own language is a separate choice, made on the form: somebody who reads
 * the app in Bangla may make an English reel. Pure: the server and the browser share it.
 */
export const LANG_COOKIE = "rb_lang";
export const readLang = (v: string | null | undefined): Language => (v === "en" ? "en" : "bn");

const DIGITS = "০১২৩৪৫৬৭৮৯";
export const bnDigits = (s: string | number) => String(s).replace(/\d/g, (d) => DIGITS[Number(d)]);

export type Say = {
  lang: Language; bn: boolean;
  /** the text in the visitor's language */
  t: (bn: string, en: string) => string;
  /** a number in the visitor's digits */
  n: (x: number | string) => string;
};
export const sayIn = (lang: Language): Say => ({ lang, bn: lang === "bn", t: (bn, en) => (lang === "bn" ? bn : en), n: (x) => (lang === "bn" ? bnDigits(x) : String(x)) });

/** Dhaka time and a fixed locale, so the server's and the browser's first drawing agree. */
export const sayDay = (iso: string, lang: Language) => new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", timeZone: "Asia/Dhaka" }).format(new Date(iso));
/** Bangla names the part of the day where English says AM or PM: "২৪ ডিসে, দুপুর ১২:৩১". */
const PART = (h: number) => (h < 4 ? "রাত" : h < 6 ? "ভোর" : h < 12 ? "সকাল" : h < 15 ? "দুপুর" : h < 18 ? "বিকেল" : h < 20 ? "সন্ধ্যা" : "রাত");
export const sayTime = (iso: string, lang: Language) => {
  if (lang === "en") return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Dhaka" }).format(new Date(iso));
  const [h, m] = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Dhaka" }).format(new Date(iso)).split(":").map(Number);
  return `${sayDay(iso, lang)}, ${PART(h)} ${bnDigits(h % 12 || 12)}:${bnDigits(String(m).padStart(2, "0"))}`;
};
