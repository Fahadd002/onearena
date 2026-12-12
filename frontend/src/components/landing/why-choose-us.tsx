"use client";

import { useEffect, useRef } from "react";
import { animate, stagger } from "motion/react";
import { ArrowUpRight, Clock, Lock, Percent, RefreshCcw, ShieldCheck, Users } from "lucide-react";

import { ShinyOverlay } from "@/components/ui/ShinyText";

const reasons = [
  {
    icon: Lock,
    title: "No double bookings",
    body: "Every slot is reserved inside a database transaction, so two teams can never claim the same hour.",
    gradient: "from-emerald-500 to-teal-500",
    glow: "shadow-emerald-500/20",
    ring: "group-hover:ring-emerald-500/30",
  },
  {
    icon: Percent,
    title: "Transparent pricing",
    body: "Hourly price, advance and remaining balance are shown before you pay, and stored with the booking.",
    gradient: "from-amber-500 to-orange-500",
    glow: "shadow-amber-500/20",
    ring: "group-hover:ring-amber-500/30",
  },
  {
    icon: RefreshCcw,
    title: "Fair cancellations",
    body: "Refunds follow a published policy tied to how far ahead you cancel — not to the venue's mood.",
    gradient: "from-sky-500 to-blue-500",
    glow: "shadow-sky-500/20",
    ring: "group-hover:ring-sky-500/30",
  },
  {
    icon: ShieldCheck,
    title: "Verified owners",
    body: "Every venue is reviewed and approved by the TrufBook team before it can accept bookings.",
    gradient: "from-violet-500 to-purple-500",
    glow: "shadow-violet-500/20",
    ring: "group-hover:ring-violet-500/30",
  },
  {
    icon: Clock,
    title: "Held for 15 minutes",
    body: "Your slot is secured while you complete payment, then released automatically if checkout is abandoned.",
    gradient: "from-rose-500 to-pink-500",
    glow: "shadow-rose-500/20",
    ring: "group-hover:ring-rose-500/30",
  },
  {
    icon: Users,
    title: "Built for regulars",
    body: "Favourites, booking history and reminders keep weekly squads running without group-chat chaos.",
    gradient: "from-indigo-500 to-blue-500",
    glow: "shadow-indigo-500/20",
    ring: "group-hover:ring-indigo-500/30",
  },
];

export function WhyChooseUs() {
  const gridRef = useRef<HTMLDivElement>(null);
  const playedRef = useRef(false);

  useEffect(() => {
    const node = gridRef.current;
    if (!node || playedRef.current) return;

    // Matches the demo: opacity 0 → 1, y 50 → 0, staggered by 0.42s
    const items = node.querySelectorAll<HTMLElement>("[data-stagger-item]");
    const delay = stagger(0.42);

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !playedRef.current) {
            playedRef.current = true;
            animate(
              items,
              { opacity: 1, y: [50, 0] },
              { delay, duration: 0.6, ease: [0.22, 1, 0.36, 1] },
            );
            observer.disconnect();
          }
        });
      },
      { rootMargin: "-100px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="relative overflow-hidden py-16 sm:py-20">
      {/* Ambient backdrop */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-primary/5 to-transparent" />
      <div className="pointer-events-none absolute left-1/2 top-0 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-primary/10 blur-[120px]" />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6">
        {/* Header */}
        <div className="mx-auto mb-12 max-w-3xl text-center sm:mb-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium uppercase tracking-[0.2em] text-primary">
            <span className="size-1.5 rounded-full bg-primary" />
            Why Choose Us
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight whitespace-nowrap text-foreground uppercase sm:text-4xl lg:text-5xl">
            <ShinyOverlay text="Built like a real marketplace">
              Built like a <span className="text-gradient-pitch">real marketplace</span>
            </ShinyOverlay>
          </h2>
          <p className="mt-4 text-base text-muted-foreground sm:text-lg">
            Six reasons players and owners trust us for every match
          </p>
        </div>

        {/* Cards grid */}
        <div ref={gridRef} className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {reasons.map((reason, index) => {
            const Icon = reason.icon;
            return (
              <div
                key={reason.title}
                data-stagger-item
                style={{ opacity: 0, transform: "translateY(50px)" }}
                className="group relative"
              >
                {/* Card */}
                <div
                  className={`relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/60 bg-card/70 p-6 backdrop-blur-sm transition-all duration-500 group-hover:-translate-y-1 group-hover:border-transparent group-hover:shadow-2xl ${reason.glow} group-hover:ring-1 ${reason.ring}`}
                >
                  {/* Top gradient hairline */}
                  <div
                    className={`absolute inset-x-0 top-0 h-px bg-gradient-to-r ${reason.gradient} opacity-0 transition-opacity duration-500 group-hover:opacity-100`}
                  />

                  {/* Corner accent glow */}
                  <div
                    className={`pointer-events-none absolute -right-16 -top-16 size-40 rounded-full bg-gradient-to-br ${reason.gradient} opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-20`}
                  />

                  {/* Header row: icon + index */}
                  <div className="relative flex items-start justify-between">
                    <div
                      className={`relative grid size-12 place-items-center rounded-xl bg-gradient-to-br ${reason.gradient} text-white shadow-lg transition-transform duration-500 group-hover:scale-105 group-hover:-rotate-3`}
                    >
                      <Icon className="size-5" strokeWidth={2.25} />
                      <div
                        className={`absolute inset-0 -z-10 rounded-xl bg-gradient-to-br ${reason.gradient} opacity-40 blur-md`}
                      />
                    </div>
                    <span className="font-mono text-xs tabular-nums text-muted-foreground/50">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>

                  {/* Title */}
                  <h3 className="relative mt-5 font-display text-lg font-semibold tracking-tight text-foreground">
                    {reason.title}
                  </h3>

                  {/* Body */}
                  <p className="relative mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                    {reason.body}
                  </p>

                  {/* Divider */}
                  <div className="relative mt-5 h-px w-full overflow-hidden rounded-full bg-border/60">
                    <div
                      className={`h-full w-0 bg-gradient-to-r ${reason.gradient} transition-all duration-500 group-hover:w-full`}
                    />
                  </div>

                  {/* Footer CTA */}
                  <div className="relative mt-4 flex items-center justify-between">
                    <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground/60">
                      Learn more
                    </span>
                    <span
                      className={`grid size-7 -translate-x-2 place-items-center rounded-full bg-gradient-to-br ${reason.gradient} text-white opacity-0 transition-all duration-500 group-hover:translate-x-0 group-hover:opacity-100`}
                    >
                      <ArrowUpRight className="size-3.5" strokeWidth={2.5} />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}