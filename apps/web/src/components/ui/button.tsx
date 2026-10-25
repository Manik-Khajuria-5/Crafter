import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition outline-none select-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98] [&_svg]:size-4 [&_svg]:shrink-0 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        brand: "bg-linear-to-b from-[#ee5c38] to-[#db4a24] font-semibold text-brand-foreground shadow-sm shadow-brand/25 hover:brightness-105 disabled:bg-muted disabled:from-transparent disabled:to-transparent disabled:text-muted-foreground disabled:opacity-100 disabled:shadow-none",
        outline: "border border-border bg-card shadow-xs hover:bg-muted",
        ghost: "text-muted-foreground hover:bg-muted hover:text-foreground",
        destructive: "bg-destructive text-white hover:bg-destructive/90 dark:text-black",
      },
      size: { default: "h-9 px-4", sm: "h-8 px-3", icon: "size-8" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
