"use client";

type Props = {
  confirmed: number;
  prebooked: number;
  cancelled: number;
};

export default function BookingBreakdown({ confirmed, prebooked, cancelled }: Props) {
  const total = confirmed + prebooked + cancelled;
  const rows: Array<{ label: string; value: number; color: string; track: string }> = [
    { label: "Confirmed", value: confirmed, color: "bg-emerald-500", track: "bg-emerald-100 dark:bg-emerald-500/15" },
    { label: "Prebooked", value: prebooked, color: "bg-blue-500", track: "bg-blue-100 dark:bg-blue-500/15" },
    { label: "Cancelled", value: cancelled, color: "bg-rose-400", track: "bg-rose-100 dark:bg-rose-500/15" },
  ];

  return (
    <div className="h-full rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Booking breakdown</h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Status distribution from real bookings</p>
        </div>
        <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
          {total.toLocaleString()} total
        </span>
      </div>

      <div className="mt-5 space-y-4">
        {rows.map((row) => {
          const pct = total ? Math.round((row.value / total) * 100) : 0;
          return (
            <div key={row.label}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                <span className="font-medium text-gray-700 dark:text-gray-200">{row.label}</span>
                <span className="text-gray-500 dark:text-gray-400">
                  {row.value.toLocaleString()} <span className="text-xs">({pct}%)</span>
                </span>
              </div>
              <div className={`h-2.5 w-full rounded-full ${row.track}`}>
                <div className={`h-2.5 rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3 border-t border-gray-100 pt-4 dark:border-gray-800">
        <div>
          <p className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400">Confirmation rate</p>
          <p className="mt-1 text-lg font-semibold text-gray-800 dark:text-white/90">{total ? Math.round((confirmed / total) * 100) : 0}%</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400">Cancellation rate</p>
          <p className="mt-1 text-lg font-semibold text-gray-800 dark:text-white/90">{total ? Math.round((cancelled / total) * 100) : 0}%</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400">Prebooked</p>
          <p className="mt-1 text-lg font-semibold text-gray-800 dark:text-white/90">{total ? Math.round((prebooked / total) * 100) : 0}%</p>
        </div>
      </div>
    </div>
  );
}
