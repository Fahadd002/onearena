"use client";

import { useTheme } from "@/context/ThemeContext";
import type { ApexOptions } from "apexcharts";
import dynamic from "next/dynamic";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

type Props = {
  confirmed: number;
  prebooked: number;
  cancelled: number;
};

export default function BookingStatusDonut({ confirmed, prebooked, cancelled }: Props) {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const total = confirmed + prebooked + cancelled;
  const series = [confirmed, prebooked, cancelled];

  const options: ApexOptions = {
    chart: {
      type: "donut",
      fontFamily: "Outfit, sans-serif",
    },
    labels: ["Confirmed", "Prebooked", "Cancelled"],
    colors: ["#12B76A", "#465FFF", "#F97066"],
    legend: {
      show: false,
    },
    dataLabels: {
      enabled: false,
    },
    stroke: {
      width: 4,
      colors: [isDark ? "#0f172a" : "#ffffff"],
    },
    plotOptions: {
      pie: {
        donut: {
          size: "72%",
          labels: {
            show: true,
            name: {
              show: true,
              offsetY: 18,
              color: isDark ? "#94A3B8" : "#6B7280",
              fontSize: "12px",
            },
            value: {
              show: true,
              offsetY: -16,
              color: isDark ? "#F8FAFC" : "#111827",
              fontSize: "22px",
              fontWeight: 600,
              formatter: (val: string) => Number(val).toLocaleString(),
            },
            total: {
              show: true,
              label: "Total",
              color: isDark ? "#94A3B8" : "#6B7280",
              fontSize: "12px",
              formatter: () => total.toLocaleString(),
            },
          },
        },
      },
    },
    tooltip: {
      y: {
        formatter: (val: number) => `${val.toLocaleString()} bookings`,
      },
    },
  };

  const legend = [
    { label: "Confirmed", value: confirmed, color: "bg-emerald-500" },
    { label: "Prebooked", value: prebooked, color: "bg-[#465FFF]" },
    { label: "Cancelled", value: cancelled, color: "bg-[#F97066]" },
  ];

  return (
    <div className="h-full rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
      <div>
        <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Booking status mix</h3>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Real booking distribution</p>
      </div>

      <div className="mx-auto mt-2 max-w-[260px]">
        <ReactApexChart options={options} series={series} type="donut" height={260} />
      </div>

      <div className="mt-2 space-y-2">
        {legend.map((item) => {
          const pct = total ? Math.round((item.value / total) * 100) : 0;
          return (
            <div key={item.label} className="flex items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${item.color}`} />
                <span className="text-gray-600 dark:text-gray-300">{item.label}</span>
              </div>
              <span className="font-medium text-gray-800 dark:text-white/90">
                {item.value.toLocaleString()} <span className="text-xs font-normal text-gray-500 dark:text-gray-400">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
