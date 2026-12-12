import type { ReactNode } from "react";

/**
 * Shared shell for the home page's marketing sections.
 *
 * Every block renders as a real <section> landmark so assistive tech and the
 * navbar's active-section tracking can find it by `id`. `scroll-mt-20` keeps
 * native hash jumps (e.g. the FAQ → contact link) clear of the fixed navbar
 * (`h-16`).
 *
 * `divider` paints a soft, edge-faded hairline along the top seam. It is left
 * off for sections that draw their own border (e.g. testimonials) so lines
 * never double up.
 */
export function LandingSection({
  id,
  label,
  divider = false,
  className = "",
  children,
}: {
  id: string;
  label: string;
  divider?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-label={label}
      className={[
        "relative scroll-mt-20",
        divider &&
          "before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px before:content-[''] before:bg-gradient-to-r before:from-transparent before:via-border/70 before:to-transparent",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </section>
  );
}