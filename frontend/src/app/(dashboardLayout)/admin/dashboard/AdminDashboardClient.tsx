"use client";

import { useQuery } from "@tanstack/react-query";
import { MapPinned, CalendarDays, CircleDollarSign, TrendingUp, Users, Star } from "lucide-react";
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import KpiCard from "@/components/dashboard/tailadmin/MetricCard";
import { DashboardAnalytics, type DashboardAnalyticsData } from "@/components/dashboard/DashboardAnalytics";

type OwnerOverview = {
  turfs: number;
  bookings: number;
  grossRevenue: number;
  netRevenue: number;
  managers: number;
  reviews: number;
};

export default function OwnerDashboardPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["owner-overview"],
    queryFn: async () =>
      (await httpClient.get<OwnerOverview>(API_ENDPOINTS.marketplace.ownerDashboard)).data,
  });
  const analytics = useQuery({
    queryKey: ["owner-dashboard-analytics"],
    queryFn: async () =>
      (await httpClient.get<DashboardAnalyticsData>(API_ENDPOINTS.marketplace.adminDashboardAnalytics)).data,
  });

  const series = analytics.data;
  const totalBookings12m = series ? series.bookings.reduce((sum, count) => sum + count, 0) : null;
  const totalCollected12m = series ? series.revenue.reduce((sum, amount) => sum + amount, 0) : null;
  const thisMonthBookings = series ? series.bookings[series.bookings.length - 1] ?? 0 : null;

  return (
    <div className="space-y-5 px-1 lg:px-4">
      {isError ? <p className="text-sm text-destructive">Failed to load dashboard overview.</p> : null}

      <DashboardAnalytics
        data={analytics.data}
        isLoading={analytics.isLoading}
        isError={analytics.isError}
        showCollections
        metrics={
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard tone="blue" icon={MapPinned} label="Managed turfs" value={data?.turfs ?? "—"} loading={isLoading} />
            <KpiCard tone="violet" icon={CalendarDays} label="Total bookings" value={data?.bookings ?? "—"} loading={isLoading} />
            <KpiCard tone="slate" icon={Users} label="Managers" value={data?.managers ?? "—"} loading={isLoading} />
            <KpiCard tone="green" icon={Star} label="Reviews" value={data?.reviews ?? "—"} loading={isLoading} />
            <KpiCard tone="blue" icon={TrendingUp} label="This month" value={thisMonthBookings ?? "—"} loading={analytics.isLoading} subtext="Bookings" />
            <KpiCard tone="violet" icon={CalendarDays} label="12-month bookings" value={totalBookings12m ?? "—"} loading={analytics.isLoading} subtext="Last 12 months" />
            <KpiCard tone="green" icon={CircleDollarSign} label="12-month collected" value={totalCollected12m !== null ? `৳ ${totalCollected12m.toLocaleString()}` : "—"} loading={analytics.isLoading} subtext="Successful payments" />
            <KpiCard tone="amber" icon={CircleDollarSign} label="Total invoiced" value={data ? `৳ ${Number(data.grossRevenue || 0).toLocaleString()}` : "—"} loading={isLoading} subtext="Paid/partly paid" />
          </div>
        }
      />
    </div>
  );
}
