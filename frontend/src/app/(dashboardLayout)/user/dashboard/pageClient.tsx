"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { CalendarDays, CircleCheck, Clock, TrendingUp, BookCheck, MapPin } from "lucide-react";
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import { formatDate as formatDisplayDate } from "@/lib/time-utils";
import KpiCard from "@/components/dashboard/tailadmin/MetricCard";
import { Badge } from "@/components/premium/Badge";
import { DashboardAnalytics, type DashboardAnalyticsData } from "@/components/dashboard/DashboardAnalytics";

type Booking = {
  id: string;
  bookingNumber: string;
  slot: {
    slotDate: string;
    startMinute: number;
    endMinute: number;
    turf: { id: string; name: string };
  };
  totalAmount: string | number;
  status: "PREBOOKED" | "CONFIRMED" | "KICKED_OFF" | "COMPLETED" | "CANCELLED" | "EXPIRED";
};

type UserOverview = {
  upcomingBookings: number;
  totalBookings: number;
  confirmedBookings: number;
  nextUpcomingBooking: Booking | null;
  recentBookings: Booking[];
};

function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const period = h < 12 ? "AM" : "PM";
  const displayHour = h % 12 === 0 ? 12 : h % 12;
  return `${displayHour}:${m.toString().padStart(2, "0")} ${period}`;
}

function formatDate(dateStr: string): string {
  return formatDisplayDate(dateStr, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

const bookingStatusColors: Record<Booking["status"], "success" | "warning" | "destructive" | "outline"> = {
  PREBOOKED: "warning",
  CONFIRMED: "success",
  KICKED_OFF: "success",
  COMPLETED: "success",
  CANCELLED: "destructive",
  EXPIRED: "outline",
};

export default function UserDashboardPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["user-overview"],
    queryFn: async () =>
      (await httpClient.get<UserOverview>(API_ENDPOINTS.marketplace.userDashboard)).data,
  });
  const analytics = useQuery({
    queryKey: ["user-dashboard-analytics"],
    queryFn: async () =>
      (await httpClient.get<DashboardAnalyticsData>(API_ENDPOINTS.marketplace.userDashboardAnalytics)).data,
  });

  const series = analytics.data;
  const thisMonthBookings = series ? series.bookings[series.bookings.length - 1] ?? 0 : null;

  const nextUpcoming = data?.nextUpcomingBooking ?? null;

  return (
    <div className="space-y-5 px-1 lg:px-4">
      <DashboardAnalytics
        data={analytics.data}
        isLoading={analytics.isLoading}
        isError={analytics.isError}
        metrics={
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              tone="blue"
              icon={CalendarDays}
              label="Upcoming bookings"
              value={data?.upcomingBookings ?? "—"}
              loading={isLoading}
              subtext={nextUpcoming ? `Next: ${formatDate(nextUpcoming.slot.slotDate)}` : "No upcoming booking"}
            />
            <KpiCard tone="violet" icon={BookCheck} label="Total bookings" value={data?.totalBookings ?? "—"} loading={isLoading} />
            <KpiCard tone="green" icon={CircleCheck} label="Confirmed bookings" value={data?.confirmedBookings ?? "—"} loading={isLoading} />
            <KpiCard tone="amber" icon={TrendingUp} label="This month" value={thisMonthBookings ?? "—"} loading={analytics.isLoading} subtext="Bookings" />
          </div>
        }
      />

      {nextUpcoming ? (
        <div className="rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50 to-white p-4 dark:border-blue-900/40 dark:from-blue-950/30 dark:to-white/[0.03]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-700/70 dark:text-blue-300/70">Next upcoming booking</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                <MapPin className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-semibold text-gray-800 dark:text-white/90">{nextUpcoming.slot?.turf?.name}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {formatDate(nextUpcoming.slot?.slotDate)} · {formatTime(nextUpcoming.slot?.startMinute)} - {formatTime(nextUpcoming.slot?.endMinute)}
                </p>
              </div>
            </div>
            <Badge variant={bookingStatusColors[nextUpcoming.status]} size="sm">
              {nextUpcoming.status.replace(/_/g, " ")}
            </Badge>
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <div className="space-y-3">
          <div className="h-6 w-40 animate-pulse rounded bg-muted" />
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-8 text-center">
          <p className="text-destructive">Your activity could not be loaded.</p>
        </div>
      ) : data?.recentBookings?.length ? (
        <div className="space-y-3">
          <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">Recent bookings</h2>
          <div className="grid gap-3">
            {data.recentBookings.map((booking) => (
              <div
                key={booking.id}
                className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 dark:border-gray-800 dark:bg-white/[0.03]"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Clock className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <p className="min-w-0 truncate font-semibold text-gray-800 dark:text-white/90">{booking.slot?.turf?.name}</p>
                  <span className="inline-flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400">
                    <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                    {formatDate(booking.slot?.slotDate)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400">
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    {formatTime(booking.slot?.startMinute)} - {formatTime(booking.slot?.endMinute)}
                  </span>
                </div>
                <Badge variant={bookingStatusColors[booking.status]} size="sm" className="shrink-0">
                  {booking.status.replace(/_/g, " ")}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-gray-200 bg-white py-12 text-center dark:border-gray-800 dark:bg-white/[0.03]">
          <CalendarDays className="mx-auto h-12 w-12 text-muted-foreground/30" />
          <h3 className="mt-3 text-lg font-semibold">No bookings yet</h3>
          <p className="mt-2 text-sm text-muted-foreground">Find a turf to get your first match on the calendar.</p>
          <Link href="/#turfs" className="mt-4 inline-block">
            <Badge variant="primary" size="lg">Browse turfs</Badge>
          </Link>
        </div>
      )}
    </div>
  );
}
