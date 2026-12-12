"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { DashboardAreaChart } from "./DashboardAreaChart";
import MonthlyChart from "./tailadmin/MonthlyChart";
import StatusGauge from "./tailadmin/StatusGauge";
import RecentTurfPerformance from "./tailadmin/RecentTurfPerformance";

export type DashboardAnalyticsData = {
  months: string[];
  bookings: number[];
  revenue: number[];
  bookingStatus: { confirmed: number; prebooked: number; cancelled: number };
  recentBookings: {
    id: string;
    bookingNumber: string;
    customerName: string;
    turfName: string;
    amount: number;
    status: string;
    createdAt: string;
  }[];
};

type Props = {
  data: DashboardAnalyticsData | null | undefined;
  isLoading: boolean;
  isError: boolean;
  showCollections?: boolean;
  showRecent?: boolean;
  bookingsHref?: string;
  metrics?: React.ReactNode;
};

export function DashboardAnalytics({
  data,
  isLoading,
  isError,
  showCollections = false,
  metrics,
}: Props) {
  const [metric, setMetric] = useState<"bookings" | "collections">("bookings");

  if (!data) {
    return (
      <div className="space-y-4">
        {metrics}
        <Card className="surface-elevated">
          <CardContent
            className={`py-14 text-center text-sm ${isError ? "text-destructive" : "text-muted-foreground"}`}
          >
            {isError
              ? "Unable to load analytics. Please try again."
              : isLoading
                ? "Loading analytics..."
                : "Analytics are unavailable."}
          </CardContent>
        </Card>
      </div>
    );
  }

  const showingCollections = showCollections && metric === "collections";
  const totalBookings = data.bookings.reduce((sum, count) => sum + count, 0);

  return (
    <div className="grid grid-cols-12 gap-4 md:gap-5">
      {metrics ? <div className="col-span-12">{metrics}</div> : null}

      <div className="col-span-12 xl:col-span-7">
        <MonthlyChart months={data.months} bookings={data.bookings} total={totalBookings} />
      </div>
      <div className="col-span-12 xl:col-span-5">
        <StatusGauge {...data.bookingStatus} />
      </div>

      <div className="col-span-12 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">
            {showingCollections ? "Collections" : "Booking activity"}
          </h2>
          {showCollections ? (
            <div className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-white p-0.5 shadow-sm dark:border-primary/30 dark:bg-gray-900">
              <button
                type="button"
                aria-pressed={metric === "bookings"}
                className={`inline-flex h-8 items-center justify-center rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                  metric === "bookings"
                    ? "bg-gradient-to-r from-primary to-primary-glow text-primary-foreground shadow-md shadow-primary/20 hover:brightness-110"
                    : "text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
                }`}
                onClick={() => setMetric("bookings")}
              >
                Bookings
              </button>
              <button
                type="button"
                aria-pressed={metric === "collections"}
                className={`inline-flex h-8 items-center justify-center rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                  metric === "collections"
                    ? "bg-gradient-to-r from-primary to-primary-glow text-primary-foreground shadow-md shadow-primary/20 hover:brightness-110"
                    : "text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
                }`}
                onClick={() => setMetric("collections")}
              >
                Collections
              </button>
            </div>
          ) : null}
        </div>
        <DashboardAreaChart
          categories={data.months}
          series={[
            {
              name: showingCollections ? "Collected (৳)" : "Bookings",
              data: showingCollections ? data.revenue : data.bookings,
            },
          ]}
          colors={showingCollections ? ["#12B76A"] : ["#465FFF"]}
          height={280}
        />
      </div>

      {data.recentBookings.length ? (
        <div className="col-span-12 xl:col-span-6">
          <RecentTurfPerformance bookings={data.recentBookings} />
        </div>
      ) : null}
    </div>
  );
}
