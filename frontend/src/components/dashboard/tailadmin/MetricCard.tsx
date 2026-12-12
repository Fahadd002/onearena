"use client";

import { cn } from "@/lib/utils";
import React from "react";

type Tone = "blue" | "green" | "amber" | "violet" | "rose" | "slate";

const toneStyles: Record<Tone, { card: string; icon: string; label: string; value: string; sub: string }> = {
  blue: {
    card: "border-blue-100 bg-gradient-to-r from-blue-50 to-white dark:border-blue-900/40 dark:from-blue-950/40 dark:to-white/[0.03]",
    icon: "bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400",
    label: "text-blue-700/70 dark:text-blue-300/70",
    value: "text-gray-900 dark:text-white/95",
    sub: "text-blue-700/60 dark:text-blue-300/60",
  },
  green: {
    card: "border-emerald-100 bg-gradient-to-r from-emerald-50 to-white dark:border-emerald-900/40 dark:from-emerald-950/40 dark:to-white/[0.03]",
    icon: "bg-emerald-600/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
    label: "text-emerald-700/70 dark:text-emerald-300/70",
    value: "text-gray-900 dark:text-white/95",
    sub: "text-emerald-700/60 dark:text-emerald-300/60",
  },
  amber: {
    card: "border-amber-100 bg-gradient-to-r from-amber-50 to-white dark:border-amber-900/40 dark:from-amber-950/40 dark:to-white/[0.03]",
    icon: "bg-amber-500/15 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
    label: "text-amber-700/70 dark:text-amber-300/70",
    value: "text-gray-900 dark:text-white/95",
    sub: "text-amber-700/60 dark:text-amber-300/60",
  },
  violet: {
    card: "border-violet-100 bg-gradient-to-r from-violet-50 to-white dark:border-violet-900/40 dark:from-violet-950/40 dark:to-white/[0.03]",
    icon: "bg-violet-600/10 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400",
    label: "text-violet-700/70 dark:text-violet-300/70",
    value: "text-gray-900 dark:text-white/95",
    sub: "text-violet-700/60 dark:text-violet-300/60",
  },
  rose: {
    card: "border-rose-100 bg-gradient-to-r from-rose-50 to-white dark:border-rose-900/40 dark:from-rose-950/40 dark:to-white/[0.03]",
    icon: "bg-rose-600/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
    label: "text-rose-700/70 dark:text-rose-300/70",
    value: "text-gray-900 dark:text-white/95",
    sub: "text-rose-700/60 dark:text-rose-300/60",
  },
  slate: {
    card: "border-gray-200 bg-gradient-to-r from-gray-50 to-white dark:border-gray-800 dark:from-gray-900/60 dark:to-white/[0.03]",
    icon: "bg-gray-900/5 text-gray-700 dark:bg-white/10 dark:text-white/80",
    label: "text-gray-500 dark:text-gray-400",
    value: "text-gray-900 dark:text-white/95",
    sub: "text-gray-500 dark:text-gray-400",
  },
};

export interface MetricCardProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  loading?: boolean;
  subtext?: string;
  tone?: Tone;
  className?: string;
  children?: React.ReactNode;
}

export default function MetricCard({
  icon: Icon,
  label,
  value,
  loading = false,
  subtext,
  tone = "slate",
  className,
  children,
}: MetricCardProps) {
  const t = toneStyles[tone];

  return (
    <div className={cn("rounded-2xl border px-4 py-3 shadow-sm", t.card, className)}>
      <div className="flex items-center gap-3">
        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl [&>svg]:size-[18px]", t.icon)}>
          <Icon />
        </div>
        <div className="min-w-0 flex-1">
          <p className={cn("truncate text-[12px] font-medium", t.label)}>{label}</p>
          {subtext ? <p className={cn("truncate text-[10px]", t.sub)}>{subtext}</p> : null}
        </div>
        {loading ? (
          <div className="h-6 w-12 animate-pulse rounded bg-muted" />
        ) : (
          <div className={cn("shrink-0 text-xl font-semibold tracking-tight", t.value)}>{value}</div>
        )}
      </div>
      {children}
    </div>
  );
}
