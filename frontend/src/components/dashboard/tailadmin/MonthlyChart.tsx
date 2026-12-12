"use client";

import { useTheme } from "@/context/ThemeContext";
import type { ApexOptions } from "apexcharts";
import dynamic from "next/dynamic";

const ReactApexChart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
});

type Props = {
  months: string[];
  bookings: number[];
  total?: number;
};

export default function MonthlyChart({ months, bookings, total }: Props) {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const max = Math.max(0, ...bookings);
  const yMax = max <= 4 ? 4 : Math.ceil(max * 1.2);

  const options: ApexOptions = {
    colors: ["#465FFF"],
    chart: {
      fontFamily: "Outfit, sans-serif",
      type: "bar",
      height: 210,
      toolbar: { show: false },
    },
    plotOptions: {
      bar: {
        horizontal: false,
        columnWidth: "42%",
        borderRadius: 6,
        borderRadiusApplication: "end",
      },
    },
    dataLabels: { enabled: false },
    stroke: { show: false },
    xaxis: {
      categories: months,
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: {
        style: {
          colors: isDark ? "#94A3B8" : "#6B7280",
          fontFamily: "Outfit, sans-serif",
          fontSize: "11px",
        },
      },
    },
    legend: { show: false },
    yaxis: {
      min: 0,
      max: yMax,
      tickAmount: 4,
      labels: {
        style: {
          colors: isDark ? "#94A3B8" : "#6B7280",
          fontFamily: "Outfit, sans-serif",
          fontSize: "11px",
        },
        formatter: (val: number) => `${Math.round(val)}`,
      },
    },
    grid: {
      borderColor: isDark ? "#1E2640" : "#F3F4F6",
      strokeDashArray: 4,
      padding: { left: 4, right: 0, top: -10 },
      yaxis: { lines: { show: true } },
      xaxis: { lines: { show: false } },
    },
    fill: {
      type: "gradient",
      gradient: {
        type: "vertical",
        shadeIntensity: 1,
        opacityFrom: 1,
        opacityTo: 1,
        stops: [0, 100],
        colorStops: [
          { offset: 0, color: "#7592FF", opacity: 1 },
          { offset: 100, color: "#465FFF", opacity: 1 },
        ],
      },
    },
    tooltip: {
      y: {
        formatter: (val: number) => `${val} booking${val === 1 ? "" : "s"}`,
      },
    },
  };

  const series = [{ name: "Bookings", data: bookings }];

  return (
    <div className="h-full overflow-hidden rounded-2xl border border-gray-200 bg-white px-5 pt-5 pb-4 dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">
          Monthly bookings
        </h3>
        {typeof total === "number" ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Total <span className="font-semibold text-gray-800 dark:text-white/90">{total.toLocaleString()}</span>
          </p>
        ) : null}
      </div>

      <div className="mt-2 max-w-full overflow-x-auto">
        <div className="min-w-[360px] xl:min-w-full">
          <ReactApexChart options={options} series={series} type="bar" height={210} />
        </div>
      </div>
    </div>
  );
}
