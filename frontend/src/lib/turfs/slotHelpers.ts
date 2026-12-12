import {
  isSameDay,
  inBucket,
  isPastSlot,
  isSlotBookable,
  slotStatusKey,
  type Bucket,
  type TimeTone,
} from "@/lib/slotsUtils";
import type { Turf, TurfSlot } from "@/types/turf.type";

/** Slot status the admin book-slot filter can narrow the list down to. */
export type SlotStatusFilter = "all" | "AVAILABLE" | "WAITLIST" | "BOOKED";

/**
 * Slots a row shows for the chosen date and time bucket; a row with none is not rendered.
 *
 * Shared by `TurfRow` (public marketplace) and `AdminTurfSlots` (admin book-slot)
 * so both surfaces filter slots identically. Change it here once. The optional
 * `status` narrows the result to a single backend slot status ("all" keeps every
 * status); the public marketplace uses it for the Available filter.
 */
export function visibleSlotsOf(
  turf: Turf,
  date: Date,
  bucket: Bucket,
  mounted: boolean,
  status: SlotStatusFilter = "all",
) {
  return (turf.slots ?? [])
    // `active` is absent from some slot payloads, so only reject an explicit false
    .filter(
      (s) =>
        s.slotDate &&
        isSameDay(s.slotDate, date) &&
        s.active !== false &&
        inBucket(s.startMinute, bucket) &&
        // never show slots whose start time has already passed today
        (!mounted || !isPastSlot(date, s.startMinute)),
    )
    // optional status narrowing
    .filter((s) => status === "all" || slotStatusKey(s) === status)
    .sort((a, b) => a.startMinute - b.startMinute);
}

/** Time-of-day tone → text colour, shared by every slot chip. */
export const TONE_STYLES: Record<TimeTone, { text: string }> = {
  morning: { text: "text-amber-600 dark:text-amber-400" },
  noon: { text: "text-sky-600 dark:text-sky-400" },
  afternoon: { text: "text-orange-600 dark:text-orange-400" },
  evening: { text: "text-violet-600 dark:text-violet-400" },
  night: { text: "text-indigo-600 dark:text-indigo-400" },
};

/* Slot availability, straight from the backend `SlotSatus` enum:
   AVAILABLE is bookable, WAITLIST is held by an unfinished booking, BOOKED is
   taken. `text` colours the plain status label and its dot inside each chip. */
const SLOT_STATUS: Record<string, { label: string; text: string }> = {
  AVAILABLE: {
    label: "Available",
    text: "text-foreground dark:text-success-400",
  },
  WAITLIST: {
    label: "Waitlist",
    text: "text-amber-600 dark:text-amber-400",
  },
  BOOKED: {
    label: "Booked",
    text: "text-destructive",
  },
};

/* A slot with no status at all must never read as "Available". */
const UNKNOWN_STATUS = {
  label: "Unavailable",
  text: "text-muted-foreground",
};

/** Resolved status label + colour for a slot, with a safe fallback. */
export const slotStatusOf = (s: TurfSlot) => SLOT_STATUS[slotStatusKey(s)] ?? UNKNOWN_STATUS;

/** A slot is bookable only when its status is AVAILABLE. */
export const isOpenSlot = isSlotBookable;