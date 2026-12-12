"use client";

import type { CSSProperties } from "react";
import { Check, Flame, Lock } from "lucide-react";

import { timeLabel, timeOfDay, slotStatusKey, formatPrice } from "@/lib/slotsUtils";
import { TONE_STYLES, slotStatusOf, isOpenSlot } from "@/lib/turfs/slotHelpers";
import type { TurfSlot } from "@/types/turf.type";

interface Props {
  slot: TurfSlot;
  /** Whether this slot is currently in the cart. */
  picked: boolean;
  /** Called when the card is clicked (the parent decides select vs toggle). */
  onToggle: () => void;
  /** Compact sizing for dense toolbars (admin); default is the responsive size. */
  compact?: boolean;
  style?: CSSProperties;
}

/**
 * The single slot card shared by the public `TurfRow` and the admin
 * `AdminTurfSlots`. Booked / waitlist / picked / open colours are defined once
 * here so both surfaces look identical.
 */
export function SlotCard({ slot: s, picked, onToggle, compact = false, style }: Props) {
  const open = isOpenSlot(s);
  const status = slotStatusOf(s);
  const statusKey = slotStatusKey(s);
  const tod = timeOfDay(s.startMinute);
  const tone = TONE_STYLES[tod.tone];

  const sizeClass = compact
    ? "min-h-[58px] w-[92px]"
    : "min-h-[62px] w-[96px] lg:min-h-0 lg:w-[124px] lg:gap-2 lg:rounded-md lg:p-2.5";

  /* Unified status colours — identical on both surfaces. */
  const stateClass = picked
    ? "border-primary bg-primary text-primary-foreground"
    : statusKey === "BOOKED"
      ? "cursor-not-allowed border-destructive/40 bg-destructive/10"
      : statusKey === "WAITLIST"
        ? "cursor-not-allowed border-amber-400/50 bg-amber-400/10"
        : !open
          ? "cursor-not-allowed border-border/30 bg-muted/20 opacity-60"
          : "border-border/70 bg-card hover:-translate-y-1 hover:border-primary/50";

  return (
    <button
      type="button"
      disabled={!open}
      onClick={onToggle}
      aria-pressed={picked}
      aria-label={`${timeLabel(s.startMinute)} to ${timeLabel(s.endMinute)}: ${status.label}${picked ? ", selected" : ""}, ৳ ${formatPrice(s.price)}`}
      style={style}
      className={`group/slot relative flex shrink-0 snap-start flex-col justify-between gap-0.5 overflow-hidden rounded-[5px] border p-1.5 text-left transition-all duration-200 active:scale-[0.97] ${sizeClass} ${stateClass}`}
    >
      {picked && (
        <span className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
          <Check className="size-2.5 text-primary-foreground" strokeWidth={3} />
        </span>
      )}

      {/* Time-of-day (🌙 Night for 12AM–6AM) */}
      <div className="flex items-center gap-1">
        <span className="text-[10px] leading-none">{tod.icon}</span>
        <span className={`text-[9px] font-bold uppercase tracking-wider ${picked ? "text-primary-foreground/80" : tone.text}`}>
          {tod.label}
        </span>
      </div>

      {/* Start → End — struck through when the slot is not bookable */}
      <div className={`leading-tight ${open ? "" : "text-muted-foreground/70 decoration-muted-foreground/40 line-through"}`}>
        <p className={`text-[10px] font-extrabold tabular-nums ${picked ? "text-primary-foreground" : open ? "text-foreground" : "text-muted-foreground"}`}>
          {timeLabel(s.startMinute)}
        </p>
        <p className={`text-[8px] font-bold tabular-nums ${picked ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
          → {timeLabel(s.endMinute)}
        </p>
      </div>

      {/* Availability + price (+ peak / lock) */}
      <div className="flex items-end justify-between gap-1">
        <div className="min-w-0">
          <span className={`inline-flex w-fit max-w-full items-center gap-1 whitespace-nowrap text-[9px] font-bold uppercase leading-none tracking-wide ${picked ? "text-primary-foreground/80" : status.text}`}>
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
            {status.label}
          </span>
          <p className={`mt-0.5 flex items-baseline gap-0.5 text-[11px] font-[950] tabular-nums ${picked ? "text-primary-foreground" : open ? "text-primary" : "text-muted-foreground"}`}>
            <span className="text-[13px] font-[950] leading-none">৳</span>
            {formatPrice(s.price)}
          </p>
        </div>

        {open && s.isPeakTime && (
          <span className={`flex shrink-0 items-center gap-0.5 text-[8px] font-semibold ${picked ? "text-primary-foreground/80" : tone.text}`}>
            <Flame className="size-2.5" />
            Peak
          </span>
        )}

        {!open && (
          <div className="flex size-4 shrink-0 items-center justify-center rounded-full bg-muted/60">
            <Lock className="size-2 text-muted-foreground/70" />
          </div>
        )}
      </div>

      {/* Hover shine */}
      {open && !picked && (
        <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent transition-transform duration-700 group-hover/slot:translate-x-full" />
      )}
    </button>
  );
}