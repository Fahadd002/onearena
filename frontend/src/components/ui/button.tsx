import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import StarBorder from "@/components/ui/StarBorder";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        outline:
          "border border-gray-300 bg-transparent text-gray-900 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-100 dark:hover:bg-gray-800",
        secondary: "bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80",
        ghost: "border border-transparent hover:bg-accent text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        hero: "bg-gradient-to-r from-primary to-primary-glow text-primary-foreground font-semibold shadow-glow hover:brightness-110",
        accent: "bg-accent text-accent-foreground font-semibold hover:brightness-110",
        glass:
          "surface-panel text-foreground hover:border-primary/60 hover:text-primary transition-[color,border-color]",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-11 rounded-lg px-7 text-[15px]",
        xl: "h-13 rounded-xl px-9 text-base tracking-wide",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** Animated white-gold star border overlay. Defaults to true; set false to opt out. */
  star?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, star = true, children, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    /* Slot expects a single child, so the overlay can't be injected there. */
    const showStar = star && !asChild;
    return (
      <Comp
        className={cn(buttonVariants({ variant, size }), showStar && "relative", className)}
        ref={ref}
        {...props}
      >
        {showStar ? (
          <>
            <StarBorder
              as="span"
              aria-hidden
              color="#ffffff"
              trailColor="#ffffff"
              theme="dark"
              duration={4}
              thickness={0.75}
              glow={0.6}
              trailLength={0.3}
              stars={1}
              sparkle={false}
              hover="lap"
              clickPulse
              matchRadius
              backgroundColor="transparent"
              borderColor="transparent"
              className="!absolute inset-0 z-10 !block !rounded-[inherit] !p-0"
            />
            {children}
          </>
        ) : (
          children
        )}
      </Comp>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };