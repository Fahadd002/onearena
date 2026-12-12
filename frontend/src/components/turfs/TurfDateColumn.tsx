"use client";

import type { DateRange } from "@/lib/turfs/dateRanges";
import { DateMonthFilter } from "./DateMonthFilter";
import { DateStrip } from "./DateStrip";

interface Props {
  today: Date;
  /** Active preset key (Today / Tomorrow / Weekend / All / month tabs). */
  optionKey: string;
  onOption: (key: string) => void;
  /** Days the strip offers. */
  range: DateRange;
  /** Highlighted day; `null` highlights nothing. */
  value: Date | null;
  onDateChange: (d: Date) => void;
}

/**
 * The shared left column of the turf filter deck: preset chips + date strip.
 * Used by both the public marketplace deck (`TurfSearchDeck`) and the admin
 * book-slot deck so the date UI stays identical in one place.
 */
export function TurfDateColumn({ today, optionKey, onOption, range, value, onDateChange }: Props) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <DateMonthFilter today={today} optionKey={optionKey} onOption={onOption} />
      <DateStrip range={range} value={value} onChange={onDateChange} today={today} className="min-w-0" />
    </div>
  );
}