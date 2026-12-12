"use client";

type RecentBooking = {
  id: string;
  turfName: string;
  amount: number;
  status: string;
};

type Props = {
  bookings: RecentBooking[];
};

export default function RecentTurfPerformance({ bookings }: Props) {
  const byTurf = new Map<string, { name: string; bookings: number; amount: number }>();

  for (const booking of bookings) {
    const name = booking.turfName || "Unknown turf";
    const current = byTurf.get(name) ?? { name, bookings: 0, amount: 0 };
    current.bookings += 1;
    current.amount += Number(booking.amount || 0);
    byTurf.set(name, current);
  }

  const rows = Array.from(byTurf.values())
    .sort((a, b) => b.bookings - a.bookings || b.amount - a.amount)
    .slice(0, 5);
  const max = Math.max(1, ...rows.map((r) => r.bookings));

  return (
    <div className="h-full rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
      <div>
        <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Top turfs (recent)</h3>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Based on the latest fetched bookings</p>
      </div>

      {rows.length ? (
        <div className="mt-5 space-y-4">
          {rows.map((row) => {
            const pct = Math.round((row.bookings / max) * 100);
            return (
              <div key={row.name} className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-50 to-indigo-100 text-xs font-semibold text-blue-700 dark:from-blue-500/15 dark:to-indigo-500/15 dark:text-blue-300">
                  {row.name.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center justify-between gap-3">
                    <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">{row.name}</p>
                    <span className="shrink-0 text-xs text-gray-500 dark:text-gray-400">
                      {row.bookings} booking{row.bookings === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-gray-100 dark:bg-gray-800">
                    <div
                      className="h-2 rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
                <div className="w-20 shrink-0 text-right text-xs font-medium text-gray-600 dark:text-gray-300">
                  ৳ {row.amount.toLocaleString()}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-6 text-sm text-muted-foreground">No recent booking data.</p>
      )}
    </div>
  );
}
