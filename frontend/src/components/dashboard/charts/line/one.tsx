"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import type { ApexOptions } from "apexcharts";
import { ScrollArea } from "@/components/ui/scroll-area";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

const series = [
  {
    name: "Sales",
    data: [8000, 13000, 7000, 6500, 3500, 7500, 6000, 18500, 12000, 4000, 9500, 7500],
  },
];

const categories = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function LineChartOne() {
  const options: ApexOptions = useMemo(
    () => ({
      legend: { show: false },
      colors: ["#465FFF"],
      chart: { fontFamily: "inherit", height: 310, type: "area", toolbar: { show: false } },
      stroke: { curve: "smooth", width: 2 },
      fill: {
        type: "gradient",
        gradient: { opacityFrom: 0.55, opacityTo: 0 },
      },
      markers: { size: 0, hover: { size: 5 } },
      grid: { borderColor: "rgba(148,163,184,0.2)", strokeDashArray: 4 },
      dataLabels: { enabled: false },
      tooltip: { shared: true, intersect: false },
      xaxis: {
        type: "category",
        categories,
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: { style: { fontSize: "12px", colors: "#94A3B8" } },
      },
      yaxis: {
        labels: {
          formatter: (val: number) => (val === 0 ? "0" : `${(val / 1000).toFixed(0)}K`),
          style: { fontSize: "12px", colors: "#94A3B8" },
        },
      },
    }),
    [],
  );

  return (
    <ScrollArea className="max-w-full">
      <div className="min-w-[1000px] xl:min-w-full">
        <ReactApexChart options={options} series={series} type="area" height={310} />
      </div>
    </ScrollArea>
  );
}
