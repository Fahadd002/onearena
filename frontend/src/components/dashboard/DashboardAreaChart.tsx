"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import type { ApexOptions } from "apexcharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

type Series = {
  name: string;
  data: number[];
};

type Props = {
  title?: string;
  subtitle?: string;
  categories: string[];
  series: Series[];
  colors?: string[];
  height?: number;
};

export function DashboardAreaChart({
  title,
  subtitle,
  categories,
  series,
  colors = ["#465FFF", "#22C55E"],
  height = 320,
}: Props) {
  const options: ApexOptions = useMemo(
    () => ({
      chart: {
        type: "area",
        fontFamily: "inherit",
        toolbar: { show: false },
        zoom: { enabled: false },
      },
      colors,
      dataLabels: { enabled: false },
      stroke: { curve: "smooth", width: 2 },
      fill: {
        type: "gradient",
        gradient: {
          shadeIntensity: 1,
          opacityFrom: 0.35,
          opacityTo: 0.02,
          stops: [0, 100],
        },
      },
      grid: { borderColor: "rgba(148,163,184,0.2)", strokeDashArray: 4 },
      xaxis: {
        categories,
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: { style: { colors: "#94A3B8", fontSize: "12px" } },
      },
      yaxis: {
        labels: { style: { colors: "#94A3B8", fontSize: "12px" } },
      },
      legend: {
        position: "top",
        horizontalAlign: "right",
        labels: { colors: "#94A3B8" },
      },
      tooltip: { shared: true, intersect: false },
      markers: { size: 0, hover: { size: 4 } },
    }),
    [categories, colors],
  );

  const hasHeader = Boolean(title || subtitle);

  return (
    <Card className="surface-elevated">
      {hasHeader ? (
        <CardHeader className="pb-0">
          {title ? <CardTitle className="text-lg">{title}</CardTitle> : null}
          {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
        </CardHeader>
      ) : null}
      <CardContent className={hasHeader ? "pt-4" : "pt-6"}>
        <ReactApexChart options={options} series={series} type="area" height={height} />
      </CardContent>
    </Card>
  );
}
