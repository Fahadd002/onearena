"use client";

import dynamic from "next/dynamic";
import type { ApexOptions } from "apexcharts";
import { ScrollArea } from "@/components/ui/scroll-area";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function BarChartOne() {
  const options: ApexOptions = {
    colors: ["#465FFF"],
    chart: {
      fontFamily: "inherit",
      type: "bar",
      height: 200,
      toolbar: { show: false },
    },
    plotOptions: {
      bar: {
        horizontal: false,
        columnWidth: "38%",
        borderRadius: 8,
        borderRadiusApplication: "around",
        dataLabels: { position: "top" },
      },
    },
    dataLabels: { enabled: false },
    stroke: { show: false },
    xaxis: {
      categories: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: { style: { colors: "#94A3B8" } },
    },
    legend: { show: false },
    yaxis: { labels: { style: { colors: "#94A3B8" } } },
    grid: { borderColor: "rgba(148,163,184,0.2)", strokeDashArray: 4 },
    fill: { opacity: 1 },
    tooltip: { y: { formatter: (val: number) => `${val}` } },
  };

  const series = [{ name: "Sales", data: [230, 310, 270, 390, 210, 170, 260, 270, 150, 80, 180, 120] }];

  return (
    <ScrollArea className="max-w-full">
      <div className="min-w-[650px] xl:min-w-full">
        <ReactApexChart options={options} series={series} type="bar" height={200} />
      </div>
    </ScrollArea>
  );
}
