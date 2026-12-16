"use client";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Ink bar; gains a marigold underline once the page scrolls. */
export function HeaderShell({ children }: { children: React.ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={cn("fixed inset-x-0 top-0 z-50 bg-ink text-background transition-shadow", scrolled && "shadow-[0_4px_0_#ffc21a]")}>{children}</header>
  );
}
