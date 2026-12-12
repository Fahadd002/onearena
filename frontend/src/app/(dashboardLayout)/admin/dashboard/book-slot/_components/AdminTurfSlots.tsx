"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ymd, type Bucket } from "@/lib/slotsUtils";
import { useIsMounted } from "@/hooks/useIsMounted";
import { visibleSlotsOf, isOpenSlot, type SlotStatusFilter } from "@/lib/turfs/slotHelpers";
import { SlotCard } from "@/components/turfs/SlotCard";
import type { Turf } from "@/types/turf.type";

interface CartSlot {
  id: string;
  turfId: string;
  turfName: string;
  startMinute: number;
  endMinute: number;
  price: number;
  date: string;
}

interface Props {
  turf: Turf;
  date: Date;
  bucket: Bucket;
  cart: CartSlot[];
  toggle: (slot: CartSlot) => void;
  /** Hide the turf-name header when the caller already renders a group heading. */
  showHeader?: boolean;
  /** Narrow the rendered slots to a single status; "all" keeps every status. */
  status?: SlotStatusFilter;
}

export function AdminTurfSlots({ turf, date, bucket, cart, toggle, showHeader = true, status = "all" }: Props) {
  const slotsScrollRef = useRef<HTMLDivElement>(null);
  const mounted = useIsMounted();
  const [edges, setEdges] = useState({ left: false, right: false });

  const slots = visibleSlotsOf(turf, date, bucket, mounted, status);
  if (!slots.length) return null;

  const syncEdges = useCallback(() => {
    const el = slotsScrollRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const left = el.scrollLeft > 4;
    const right = max > 4 && el.scrollLeft < max - 4;
    setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
  }, []);

  useEffect(() => {
    syncEdges();
  }, [syncEdges, slots.length]);

  useEffect(() => {
    const el = slotsScrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(syncEdges);
    ro.observe(el);
    return () => ro.disconnect();
  }, [syncEdges]);

  const scrollSlots = (dir: "left" | "right") =>
    slotsScrollRef.current?.scrollBy({ left: dir === "left" ? -240 : 240, behavior: "smooth" });

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
        {showHeader && (
          <div className="flex items-center justify-between border-b border-border bg-muted/30 px-3 py-2">
            <p className="text-sm font-semibold text-foreground">{turf.name}</p>
          </div>
        )}
      <div className="relative">
        <div ref={slotsScrollRef} onScroll={syncEdges} className="no-scrollbar flex snap-x snap-proximity items-stretch gap-1.5 overflow-x-auto scroll-smooth px-3 py-2">
          {slots.map((s, idx) => {
            const open = isOpenSlot(s);
            const picked = cart.some((c) => c.id === s.id);

            return (
              <SlotCard
                key={s.id}
                slot={s}
                picked={picked}
                compact
                style={{ animationDelay: `${idx * 30}ms` }}
                onToggle={() => {
                  if (!open) return;
                  toggle({ id: s.id, startMinute: s.startMinute, endMinute: s.endMinute, price: Number(s.price), turfId: turf.id, turfName: turf.name, date: ymd(date) });
                }}
              />
            );
          })}
        </div>
        <div className="absolute inset-y-0 left-0 z-[1] flex items-center justify-between w-full px-2 pointer-events-none">
          {edges.left && (
            <button type="button" aria-label="Scroll slots left" onClick={() => scrollSlots("left")} className="pointer-events-auto z-[1] flex size-7 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm">
              <ChevronLeft className="size-4 stroke-[2.5]" />
            </button>
          )}
          {edges.right && (
            <button type="button" aria-label="Scroll slots right" onClick={() => scrollSlots("right")} className="pointer-events-auto z-[1] ml-auto flex size-7 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm">
              <ChevronRight className="size-4 stroke-[2.5]" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
