"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Shield, MapPinned, TrendingUp, Star } from "lucide-react";
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import { flatMap } from "@/lib/compat";
import KpiCard from "@/components/dashboard/tailadmin/MetricCard";
import { Card, CardContent } from "@/components/ui/card";
import { DashboardAnalytics, type DashboardAnalyticsData } from "@/components/dashboard/DashboardAnalytics";
type ManagerOverview = {
  assignedTurfs: Array<{
    id: string;
    name: string;
    permissions: string[];
  }>;
  activeBookings: number;
  totalBookings: number;
  reviews: number;
};

export default function ManagerDashboardPage() {

  const { data, isLoading, isError } = useQuery({
    queryKey: ["manager-overview"],
    queryFn: async () =>
      (await httpClient.get<ManagerOverview>(API_ENDPOINTS.marketplace.managerDashboard)).data,
  });

  const canManageBookings =
    data?.assignedTurfs.some((turf) => turf.permissions.includes("BOOKING_MANAGE")) ?? false;

  const analytics = useQuery({
    queryKey: ["manager-dashboard-analytics"],
    queryFn: async () =>
      (await httpClient.get<DashboardAnalyticsData>(API_ENDPOINTS.marketplace.managerDashboardAnalytics)).data,
    enabled: canManageBookings,
  });

  const series = analytics.data;
  const thisMonthBookings = series ? series.bookings[series.bookings.length - 1] ?? 0 : null;
  const assignedCount = data?.assignedTurfs?.length ?? 0;
  const permissionCount = flatMap(data?.assignedTurfs ?? [], (t) => t.permissions).length ?? 0;

  const metricCards = (
    <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard tone="blue" icon={MapPinned} label="Assigned turfs" value={assignedCount} loading={isLoading} />
      <KpiCard tone="violet" icon={CalendarDays} label="Total bookings" value={data?.totalBookings ?? "—"} loading={isLoading} subtext="Managed scope" />
      <KpiCard tone="green" icon={CalendarDays} label="Active paid bookings" value={data?.activeBookings ?? "—"} loading={isLoading} subtext="Paid or partly paid" />
      <KpiCard tone="amber" icon={Star} label="Reviews" value={data?.reviews ?? "—"} loading={isLoading} subtext="On assigned turfs" />
      <KpiCard tone="slate" icon={Shield} label="Permissions" value={permissionCount} loading={isLoading} />
      {canManageBookings ? (
        <KpiCard tone="blue" icon={TrendingUp} label="This month" value={thisMonthBookings ?? "—"} loading={analytics.isLoading} subtext="Bookings" />
      ) : null}
    </div>
  );

  return (
    <div className="space-y-5 px-1 lg:px-4">
      {isError ? <p className="text-sm text-destructive">Failed to load dashboard overview.</p> : null}

      {canManageBookings ? (
        <DashboardAnalytics
          data={analytics.data}
          isLoading={analytics.isLoading}
          isError={analytics.isError}
          showCollections
          metrics={metricCards}
        />
      ) : (
        <div className="space-y-4">
          {metricCards}
          {!isLoading && !isError ? (
            <Card className="surface-elevated">
              <CardContent className="py-6 text-sm text-muted-foreground">
                Booking analytics are available for turfs where you have booking-management permission.
              </CardContent>
            </Card>
          ) : null}
        </div>
      )}
    </div>
  );
}
