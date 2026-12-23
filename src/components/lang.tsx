"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useMemo } from "react";
import { sayError } from "@/lib/ui/errors";
import { LANG_COOKIE, sayIn, type Say } from "@/lib/ui/lang";
import type { Language } from "@/remotion/schema";

const Ctx = createContext<Language>("bn");
/** Hands the language the server read from the cookie to every part of the page that runs in the browser. */
export function LangProvider({ lang, children }: { lang: Language; children: React.ReactNode }) {
  return <Ctx.Provider value={lang}>{children}</Ctx.Provider>;
}

/** The visitor's language: `t(bn, en)` for text, `n` for digits, `err` for a message that came from the server. */
export function useSay(): Say & { err: (message: unknown, otherwise?: string) => string } {
  const lang = useContext(Ctx);
  return useMemo(() => { const s = sayIn(lang); return { ...s, err: (m, otherwise) => sayError(m instanceof Error ? m.message : m, lang, otherwise) }; }, [lang]);
}

/** The one language switch, in the header. What is typed on the page stays: only the words around it change. */
export function LangSwitch({ className }: { className?: string }) {
  const { bn } = useSay(), router = useRouter();
  const other: Language = bn ? "en" : "bn";
  return (
    <button type="button" lang={other} className={className} aria-label={bn ? "Switch the site to English" : "সাইটের ভাষা বাংলা করুন"}
      onClick={() => { document.cookie = `${LANG_COOKIE}=${other}; path=/; max-age=31536000; samesite=lax`; router.refresh(); }}>
      {bn ? "EN" : "বাং"}
    </button>
  );
}
