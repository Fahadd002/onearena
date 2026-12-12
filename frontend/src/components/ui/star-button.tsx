"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import StarBorder from "@/components/ui/StarBorder";

export interface StarButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Animated white star border overlay. Defaults to true; set false to opt out. */
  star?: boolean;
}

/**
 * A native <button> with the animated star border overlay.
 * The overlay measures the button's own corner radius (matchRadius), so it
 * follows rounded-md / rounded-full / etc. exactly.
 */
export const StarButton = React.forwardRef<HTMLButtonElement, StarButtonProps>(
  ({ className, star = true, children, ...props }, ref) => (
    <button ref={ref} className={cn("relative", className)} {...props}>
      {star && (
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
      )}
      {children}
    </button>
  ),
);
StarButton.displayName = "StarButton";

export default StarButton;