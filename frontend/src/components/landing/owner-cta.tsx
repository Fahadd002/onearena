"use client";

import { motion } from "motion/react";
import { ArrowRight, Building2, CalendarClock, CreditCard, CheckCircle2, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

import { ShinyButton } from "@/components/ui/shiny-button";
import { ShinyOverlay } from "@/components/ui/ShinyText";

const highlights = [
  {
    icon: Building2,
    step: "01",
    label: "Register your venue",
    body: "Create your turf owner profile and submit venue details.",
  },
  {
    icon: CalendarClock,
    step: "02",
    label: "Set availability & pricing",
    body: "Add slots, peak hours, and your booking rates.",
  },
  {
    icon: CreditCard,
    step: "03",
    label: "Start receiving bookings",
    body: "Go live and get bookings with secure payments.",
  },
];

export function OwnerCta() {
  const router = useRouter();
  const { session } = useAuth();

  const handleGetStarted = () => {
    if (session?.user && session.user.role === "ADMIN") {
      router.push("/admin/dashboard");
    } else {
      router.push("/signup");
    }
  };

  return (
    <section className="relative overflow-hidden py-12 sm:py-16">
      {/* Ambient glow blobs */}
      <div className="pointer-events-none absolute -left-40 top-0 size-[500px] rounded-full bg-primary/15 blur-[120px]" />
      <div className="pointer-events-none absolute -right-40 bottom-0 size-[500px] rounded-full bg-accent/15 blur-[120px]" />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/[0.04] via-background to-accent/[0.06] shadow-xl shadow-primary/10"
        >
          {/* Grid pattern */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.04]"
            style={{
              backgroundImage:
                "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
              backgroundSize: "48px 48px",
              maskImage: "radial-gradient(ellipse at center, black 40%, transparent 80%)",
              WebkitMaskImage: "radial-gradient(ellipse at center, black 40%, transparent 80%)",
            }}
          />

          {/* Corner glow */}
          <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-primary/15 blur-3xl" />
          <div className="pointer-events-none absolute -left-24 -bottom-24 size-72 rounded-full bg-accent/15 blur-3xl" />

        

          <div className="relative grid gap-10 p-6 sm:p-10 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:gap-12">
            {/* LEFT: copy + CTA */}
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium uppercase tracking-[0.18em] text-primary">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" />
                  <span className="relative inline-flex size-2 rounded-full bg-primary" />
                </span>
                Become a turf owner
              </div>

              <h2 className="mt-5 text-3xl font-bold uppercase tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                <ShinyOverlay text="Grow your turf business with TrufBook">
                  Grow your turf business{" "}
                  <span className="text-gradient-pitch">with TrufBook</span>
                </ShinyOverlay>
              </h2>

              <p className="mt-4 max-w-lg text-base leading-relaxed text-muted-foreground">
                Register as a turf owner, add your venue details, pricing, and availability —
                and start taking bookings on TrufBook within minutes.
              </p>

              {/* CTA row */}
              {!session?.user && (
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <ShinyButton
                    label={
                      <>
                        <motion.span
                          animate={{ x: [-6, 6] }}
                          transition={{ duration: 1, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
                          className="mr-1 inline-flex align-middle"
                        >
                          <ArrowRight className="size-4" />
                        </motion.span>
                        Register your turf
                      </>
                    }
                    onClick={handleGetStarted}
                    className="!h-9 !min-h-0 !px-5 !py-0 !text-sm !font-semibold !uppercase !tracking-wider [box-shadow:none]! [--gleam-inset:transparent]!"
                    fillColor="var(--primary)"
                    labelColor="var(--primary-foreground)"
                    accentColor="var(--primary-glow)"
                    accentSoftColor="var(--primary-glow)"
                    cornerRadius={8}
                  />
                </div>
              )}
            </div>

            {/* RIGHT: step cards */}
            <div className="relative z-10">
              <ul className="relative grid gap-3">
                {/* Vertical connector line */}
                <div className="pointer-events-none absolute left-[27px] top-6 bottom-6 w-px bg-gradient-to-b from-primary/40 via-border to-transparent" />

                {highlights.map((item, index) => (
                  <motion.li
                    key={item.label}
                    initial={{ opacity: 0, x: 40 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, margin: "-60px" }}
                    transition={{ duration: 0.5, delay: 0.15 + index * 0.12, ease: [0.22, 1, 0.36, 1] }}
                    className="group relative flex items-start gap-3 rounded-xl border border-border/70 bg-card/80 p-4 backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-card hover:shadow-lg hover:shadow-primary/10"
                  >
                    <div className="relative grid size-10 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-primary to-emerald-600 text-white shadow-lg shadow-primary/30 transition-transform duration-300 group-hover:scale-105">
                      <item.icon className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-display text-sm font-semibold text-foreground">
                          {item.label}
                        </p>
                        <span className="font-mono text-[10px] tabular-nums text-muted-foreground/50">
                          {item.step}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {item.body}
                      </p>
                    </div>
                    <CheckCircle2 className="mt-1 size-4 shrink-0 text-primary/0 transition-colors duration-300 group-hover:text-primary" />
                  </motion.li>
                ))}
              </ul>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}