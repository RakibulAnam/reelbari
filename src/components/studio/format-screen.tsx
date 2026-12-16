import { cn } from "@/lib/utils";
import type { AspectRatio } from "@/remotion/schema";

/** Reels only. Older projects may still be stored as 16:9 and keep rendering that way. */
export const formatName = (a: AspectRatio) => (a === "16:9" ? "Wide 16:9" : "Tall 9:16");

/** A true-to-proportion screen: a phone for 9:16, a monitor for 16:9, showing the template's poster. */
export function FormatScreen({ format, poster, active = true, size = "sm" }: { format: AspectRatio; poster: string; active?: boolean; size?: "sm" | "lg" }) {
  const ink = active ? "border-ink" : "border-ink/45";
  const img = cn("h-full w-full object-cover", !active && "opacity-60 grayscale-[40%]");
  if (format === "9:16") {
    return (
      <span className={cn("relative block overflow-hidden border-[3px] bg-screen", ink, size === "lg" ? "h-[260px] w-[146px] rounded-[18px]" : "h-[94px] w-[53px] rounded-[9px]")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={poster} alt="" className={img} />
        <span className={cn("absolute left-1/2 -translate-x-1/2 rounded-full bg-ink", size === "lg" ? "top-[6px] h-[5px] w-8" : "top-[3px] h-[3px] w-3")} />
      </span>
    );
  }
  return (
    <span className={cn("flex w-full flex-col items-center", size === "lg" ? "max-w-[340px]" : "max-w-[150px]")}>
      <span className={cn("relative block aspect-video w-full overflow-hidden border-[3px] bg-screen", ink, size === "lg" ? "rounded-[12px]" : "rounded-[6px]")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={poster} alt="" className={cn(img, "object-[50%_35%]")} />
      </span>
      <span className={cn(active ? "bg-ink" : "bg-ink/45", size === "lg" ? "h-4 w-[5px]" : "h-2 w-[3px]")} />
      <span className={cn("rounded-full", active ? "bg-ink" : "bg-ink/45", size === "lg" ? "h-[5px] w-20" : "h-[3px] w-9")} />
    </span>
  );
}
