import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatBdt(amount: number) {
  return `৳${amount.toLocaleString("en-IN")}`;
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && err && "message" in err) return String((err as { message: unknown }).message);
  return String(err);
}

const DATE_FMT = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });
const DAY_FMT = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" });

/** Same output on server and client (fixed locale + Dhaka time), so no hydration mismatches. */
export function formatDateTime(iso: string) {
  return DATE_FMT.format(new Date(iso));
}
export function formatDay(iso: string) {
  return DAY_FMT.format(new Date(iso));
}
