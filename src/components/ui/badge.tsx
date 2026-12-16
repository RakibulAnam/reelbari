import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded-full border-2 border-ink px-2.5 py-0.5 text-[12px] font-bold", {
  variants: {
    variant: {
      default: "bg-pink text-white",
      secondary: "bg-sky text-ink",
      accent: "bg-marigold text-ink",
      muted: "bg-card text-ink",
      destructive: "bg-destructive text-white",
    },
  },
  defaultVariants: { variant: "default" },
});

export function Badge({ className, variant, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
