"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import type { ApexOptions } from "apexcharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

type Props = {
  title: string;
  subtitle?: string;
  labels: string[];
  series: number[];
  colors?: string[];
  height?: number;
};

export function DashboardDonutChart({
  title,
  subtitle,
  labels,
  series,
  colors = ["#22C55E", "#F59E0B", "#EF4444"],
  height = 320,
}: Props) {
  const options: ApexOptions = useMemo(
    () => ({
      chart: { type: "donut", fontFamily: "inherit" },
      labels,
      colors,
      legend: { position: "bottom", labels: { colors: "#94A3B8" } },
      dataLabels: { enabled: false },
      stroke: { width: 0 },
      plotOptions: {
        pie: {
          donut: {
            size: "72%",
            labels: {
              show: true,
              total: {
                show: true,
                label: "Total",
                color: "#94A3B8",
                formatter: (w) => {
                  const total = (w.globals.seriesTotals as number[]).reduce((a, b) => a + b, 0);
                  return String(total);
                },
              },
            },
          },
        },
      },
      tooltip: { y: { formatter: (value: number) => String(value) } },
    }),
    [colors, labels],
  );

  return (
    <Card className="surface-elevated">
      <CardHeader className="pb-0">
        <CardTitle className="text-lg">{title}</CardTitle>
        {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
      </CardHeader>
      <CardContent className="pt-4">
        <ReactApexChart options={options} series={series} type="donut" height={height} />
      </CardContent>
    </Card>
  );
}
