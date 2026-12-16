import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl font-bold disabled:pointer-events-none disabled:opacity-45 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground border-[3px] border-ink shadow-[4px_4px_0_#1a1033]",
        secondary: "bg-card text-foreground border-[3px] border-ink shadow-[4px_4px_0_#1a1033]",
        outline: "bg-transparent text-foreground border-[3px] border-ink",
        ghost: "text-foreground hover:bg-muted",
        link: "text-primary underline-offset-4 hover:underline px-0",
        destructive: "bg-destructive text-white border-[3px] border-ink",
        ink: "bg-ink text-marigold border-[3px] border-ink shadow-[4px_4px_0_#e5007e]",
      },
      size: {
        default: "h-11 px-5 text-[16px]",
        sm: "h-9 px-3.5 text-[14px] rounded-xl",
        lg: "h-14 px-7 text-[19px]",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, ...props }, ref) => (
  <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
));
Button.displayName = "Button";
