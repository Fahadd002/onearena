import { Skeleton } from "@/components/ui/skeleton";

/**
 * Loading placeholder for the turf search deck's right column: the control pills
 * (Available / Nearby / categories / Filters / sort), the time buckets and the
 * search + Reset row. Mirrors the real layout so nothing jumps when data loads.
 */
export function TurfSearchDeckSkeleton() {
  return (
    <div
      aria-hidden
      className="flex min-w-0 flex-col gap-1.5 lg:border-l lg:border-border/50 lg:pl-3"
    >
      {/* Controls row: Available, Nearby, All categories, Filters, Newest */}
      <div className="no-scrollbar -mx-1 flex items-center gap-1 overflow-hidden px-1">
        <Skeleton className="h-7 min-w-[4.25rem] rounded-full" />
        <Skeleton className="h-7 min-w-[4.25rem] rounded-full" />
        <Skeleton className="h-7 w-[7rem] rounded-full" />
        <Skeleton className="h-7 min-w-[4.25rem] rounded-full" />
        <Skeleton className="h-7 w-[9rem] rounded-full" />
      </div>

      {/* Time buckets: All day → Night */}
      <div className="flex items-center gap-1 overflow-hidden">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-7 w-16 rounded-full" />
        ))}
      </div>

      {/* Search field + Reset */}
      <div className="flex items-center gap-1.5">
        <Skeleton className="h-8 min-w-0 flex-1 rounded-full" />
        <Skeleton className="h-8 w-20 rounded-full" />
      </div>
    </div>
  );
}