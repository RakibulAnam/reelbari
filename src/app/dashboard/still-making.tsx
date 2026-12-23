"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** While a reel is being made the list looks again by itself, so "being made" goes away when it is ready. */
export function StillMaking() {
  const router = useRouter();
  useEffect(() => {
    const i = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 6000);
    return () => clearInterval(i);
  }, [router]);
  return null;
}
