"use client";

import { useTheme } from "@/context/ThemeContext";
import type { ApexOptions } from "apexcharts";
import dynamic from "next/dynamic";

const ReactApexChart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
});

type Props = {
  confirmed: number;
  prebooked: number;
  cancelled: number;
};

export default function StatusGauge({ confirmed, prebooked, cancelled }: Props) {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const total = confirmed + prebooked + cancelled;
  const confirmedPct = total ? Math.round((confirmed / total) * 100) : 0;
  const series = [confirmedPct];

  const options: ApexOptions = {
    colors: ["#465FFF"],
    chart: {
      fontFamily: "Outfit, sans-serif",
      type: "radialBar",
      height: 260,
      sparkline: { enabled: true },
    },
    plotOptions: {
      radialBar: {
        startAngle: -90,
        endAngle: 90,
        hollow: { size: "72%" },
        track: {
          background: isDark ? "#1E2640" : "#E5E7EB",
          strokeWidth: "100%",
          margin: 5,
        },
        dataLabels: {
          name: { show: false },
          value: {
            fontSize: "30px",
            fontWeight: "600",
            offsetY: -28,
            color: isDark ? "#FFFFFF" : "#1D2939",
            formatter: (val: number) => `${Math.round(val)}%`,
          },
        },
      },
    },
    fill: {
      type: "gradient",
      gradient: {
        shade: "light",
        type: "horizontal",
        shadeIntensity: 0.5,
        gradientToColors: ["#465FFF"],
        inverseColors: false,
        opacityFrom: 1,
        opacityTo: 1,
        stops: [0, 100],
        colorStops: [
          { offset: 0, color: "#9CB9FF", opacity: 1 },
          { offset: 100, color: "#465FFF", opacity: 1 },
        ],
      },
    },
    stroke: { lineCap: "round" },
    labels: ["Confirmed"],
  };

  const stats: Array<{ label: string; value: number; color: string }> = [
    { label: "Confirmed", value: confirmed, color: "bg-[#465FFF]" },
    { label: "Prebooked", value: prebooked, color: "bg-[#9CB9FF]" },
    { label: "Cancelled", value: cancelled, color: "bg-[#D0D5DD] dark:bg-gray-600" },
  ];

  return (
    <div className="flex h-full flex-col rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="px-5 pt-5 sm:px-6 sm:pt-6">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">
            Booking status
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Total <span className="font-semibold text-gray-800 dark:text-white/90">{total.toLocaleString()}</span>
          </p>
        </div>

        <div className="relative mx-auto mt-2 max-w-[260px]">
          <ReactApexChart options={options} series={series} type="radialBar" height={260} />
        </div>
        <p className="mx-auto -mt-2 max-w-[260px] text-center text-sm text-gray-500 dark:text-gray-400">
          {total
            ? `${confirmed.toLocaleString()} of ${total.toLocaleString()} bookings confirmed`
            : "No bookings yet"}
        </p>
      </div>

      <div className="mt-auto grid grid-cols-3 gap-2 border-t border-gray-100 px-5 py-4 dark:border-gray-800 sm:px-6">
        {stats.map((item) => (
          <div key={item.label} className="text-center">
            <div className="mb-1 flex items-center justify-center gap-1.5">
              <span className={`inline-block h-2 w-2 rounded-full ${item.color}`} />
              <p className="text-xs text-gray-500 dark:text-gray-400">{item.label}</p>
            </div>
            <p className="text-base font-semibold text-gray-800 dark:text-white/90">
              {item.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
