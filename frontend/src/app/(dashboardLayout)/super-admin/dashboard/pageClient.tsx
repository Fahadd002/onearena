"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { Users, UserCheck, LayoutGrid, TrendingUp, CreditCard, Clock, CheckCircle2, XCircle } from "lucide-react";
import type { ApexOptions } from "apexcharts";
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import KpiCard from "@/components/dashboard/tailadmin/MetricCard";
import { DashboardAreaChart } from "@/components/dashboard/DashboardAreaChart";
import { Badge } from "@/components/ui/badge";
import type { DashboardAnalyticsData } from "@/components/dashboard/DashboardAnalytics";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

type PlatformOverview = {
  users: number;
  owners: number;
  turfs: number;
  activeTurfs: number;
  inactiveTurfs: number;
  activeSubscriptions: number;
  inactiveSubscriptions: number;
  freeTrialSubscriptions: number;
  expiredSubscriptions: number;
  cancelledSubscriptions: number;
  expiringSubscriptions: number;
  pendingPayments: number;
  collectedRevenue: number;
};

type SubscriptionLogRow = {
  id: string;
  createdAt: string;
  invoice?: { totalPaid?: string } | null;
};

type OwnerSubscriptionRow = {
  id: string;
  status: string;
  user?: {
    name?: string | null;
    email?: string | null;
    phoneNumber?: string | null;
    companyName?: string | null;
    contactNumber?: string | null;
  } | null;
  plan?: { name?: string | null } | null;
};

type SubscriptionListResponse = {
  data: OwnerSubscriptionRow[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

function formatMonth(date: Date) {
  return date.toLocaleString("en-US", { month: "short" });
}

function subscriptionState(status: string): "subscribed" | "free_trial" | "unsubscribed" {
  if (status === "FREE_TRIAL") return "free_trial";
  if (status === "ACTIVE" || status === "EXPIRING") return "subscribed";
  return "unsubscribed";
}

export default function SuperAdminDashboardPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["platform-overview"],
    queryFn: async () =>
      (await httpClient.get<PlatformOverview>(API_ENDPOINTS.marketplace.adminDashboard)).data,
  });

  const analytics = useQuery({
    queryKey: ["super-admin-dashboard-analytics"],
    queryFn: async () =>
      (await httpClient.get<DashboardAnalyticsData>(API_ENDPOINTS.marketplace.superAdminDashboardAnalytics)).data,
  });

  const logs = useQuery({
    queryKey: ["super-admin-dashboard-subscription-logs"],
    queryFn: async () => {
      const res = await httpClient.get<SubscriptionLogRow[]>(API_ENDPOINTS.subscription.subscriptionLogs, {
        params: { page: "1", limit: "100" },
      });
      return res.data ?? [];
    },
  });

  const subscriptions = useQuery({
    queryKey: ["super-admin-dashboard-owner-subscriptions"],
    queryFn: async () =>
      (await httpClient.get<SubscriptionListResponse>(API_ENDPOINTS.subscription.allSubscription, {
        params: { page: "1", limit: "100" },
      })).data,
  });

  const thisMonthBookings = analytics.data
    ? analytics.data.bookings[analytics.data.bookings.length - 1] ?? 0
    : null;

  const monthly = useMemo(() => {
    const now = new Date();
    const months = Array.from({ length: 12 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (11 - index), 1);
      return { label: formatMonth(date), year: date.getFullYear(), month: date.getMonth(), amount: 0, count: 0 };
    });

    for (const log of logs.data ?? []) {
      const createdAt = new Date(log.createdAt);
      if (Number.isNaN(createdAt.getTime())) continue;
      const bucket = months.find((m) => m.year === createdAt.getFullYear() && m.month === createdAt.getMonth());
      if (!bucket) continue;
      bucket.count += 1;
      bucket.amount += Number(log.invoice?.totalPaid ?? 0);
    }

    return {
      categories: months.map((m) => m.label),
      amounts: months.map((m) => Number(m.amount.toFixed(2))),
      counts: months.map((m) => m.count),
    };
  }, [logs.data]);

  const totalPaid12m = monthly.amounts.reduce((sum, v) => sum + v, 0);
  const owners = subscriptions.data?.data ?? [];
  const subscribedOwners = owners.filter((o) => subscriptionState(o.status) === "subscribed");
  const freeTrialOwners = owners.filter((o) => subscriptionState(o.status) === "free_trial");
  const unsubscribedOwners = owners.filter((o) => subscriptionState(o.status) === "unsubscribed");

  const donutOptions: ApexOptions = {
    chart: { type: "donut", fontFamily: "Outfit, sans-serif" },
    labels: ["Subscribed", "Free Trial", "Unsubscribed"],
    colors: ["#12B76A", "#465FFF", "#F97066"],
    legend: { show: false },
    dataLabels: { enabled: false },
    stroke: { width: 4, colors: ["#ffffff"] },
    plotOptions: {
      pie: {
        donut: {
          size: "72%",
          labels: {
            show: true,
            name: { show: true, offsetY: 18, color: "#6B7280", fontSize: "12px" },
            value: { show: true, offsetY: -16, color: "#111827", fontSize: "22px", fontWeight: 600 },
            total: {
              show: true,
              label: "Owners",
              color: "#6B7280",
              fontSize: "12px",
              formatter: () => String(owners.length),
            },
          },
        },
      },
    },
    tooltip: { y: { formatter: (val: number) => `${val} owners` } },
  };

  return (
    <div className="space-y-5 px-1 lg:px-4">
      {isError ? <p className="text-sm text-destructive">Failed to load dashboard overview.</p> : null}

      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard tone="blue" icon={Users} label="Users" value={data?.users ?? "—"} loading={isLoading} />
        <KpiCard tone="violet" icon={UserCheck} label="Owners" value={data?.owners ?? "—"} loading={isLoading} />
        <KpiCard tone="green" icon={LayoutGrid} label="Turfs" value={data?.turfs ?? "—"} loading={isLoading} />
        <KpiCard tone="amber" icon={TrendingUp} label="This month booking" value={thisMonthBookings ?? "—"} loading={analytics.isLoading} subtext="Bookings" />
        <KpiCard tone="green" icon={CheckCircle2} label="Subscribed owners" value={data?.activeSubscriptions ?? "—"} loading={isLoading} subtext="Active" />
        <KpiCard tone="blue" icon={Clock} label="Free trial owners" value={data?.freeTrialSubscriptions ?? "—"} loading={isLoading} subtext="Active trial" />
        <KpiCard tone="slate" icon={XCircle} label="Unsubscribed owners" value={data?.inactiveSubscriptions ?? "—"} loading={isLoading} subtext="Inactive" />
        <KpiCard tone="rose" icon={CreditCard} label="Pending payments" value={data?.pendingPayments ?? "—"} loading={isLoading} subtext="Invoices" />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">Subscription transactions</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Total <span className="font-semibold text-gray-800 dark:text-white/90">৳ {totalPaid12m.toLocaleString()}</span>
          </p>
        </div>
        <DashboardAreaChart
          categories={monthly.categories}
          series={[{ name: "Collected (৳)", data: monthly.amounts }]}
          colors={["#12B76A"]}
          height={280}
        />
      </div>

      <div className="grid gap-4 grid-cols-12">
        <div className="col-span-12 xl:col-span-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
          <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Owners subscription status</h3>
          <div className="mx-auto mt-2 max-w-[260px]">
            <ReactApexChart
              options={donutOptions}
              series={[subscribedOwners.length, freeTrialOwners.length, unsubscribedOwners.length]}
              type="donut"
              height={260}
            />
          </div>
          <div className="mt-2 space-y-2">
            <div className="flex items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /><span className="text-gray-600 dark:text-gray-300">Subscribed</span></div>
              <span className="font-medium text-gray-800 dark:text-white/90">{subscribedOwners.length}</span>
            </div>
            <div className="flex items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#465FFF]" /><span className="text-gray-600 dark:text-gray-300">Free Trial</span></div>
              <span className="font-medium text-gray-800 dark:text-white/90">{freeTrialOwners.length}</span>
            </div>
            <div className="flex items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#F97066]" /><span className="text-gray-600 dark:text-gray-300">Unsubscribed</span></div>
              <span className="font-medium text-gray-800 dark:text-white/90">{unsubscribedOwners.length}</span>
            </div>
          </div>
        </div>

        <div className="col-span-12 xl:col-span-8 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Owner details</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Total <span className="font-semibold text-gray-800 dark:text-white/90">{(subscriptions.data?.meta?.total ?? owners.length).toLocaleString()}</span>
            </p>
          </div>

          <div className="mt-4 space-y-3 max-h-[360px] overflow-auto pr-1">
            {subscriptions.isLoading ? (
              <p className="text-sm text-muted-foreground">Loading...</p>
            ) : owners.length ? (
              owners.map((row) => {
                const state = subscriptionState(row.status);
                const name = row.user?.name || "—";
                const company = row.user?.companyName || "—";
                const phone = row.user?.contactNumber || row.user?.phoneNumber || "—";
                return (
                  <div key={row.id} className="flex items-center gap-3 rounded-xl border border-gray-100 px-3 py-2 dark:border-gray-800">
                    <div className="min-w-0 flex-1 flex items-center gap-2 text-sm">
                      <span className="truncate font-medium text-gray-800 dark:text-white/90">{name}</span>
                      <span className="hidden sm:inline text-gray-300 dark:text-gray-600">·</span>
                      <span className="truncate text-gray-500 dark:text-gray-400">{company}</span>
                      <span className="hidden sm:inline text-gray-300 dark:text-gray-600">·</span>
                      <span className="shrink-0 text-gray-500 dark:text-gray-400">{phone}</span>
                    </div>
                    <span className="shrink-0 text-xs text-gray-500 dark:text-gray-400">{row.plan?.name || "—"}</span>
                    {state === "subscribed" ? (
                      <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-gradient-to-r from-primary to-primary-glow px-2.5 text-[10px] font-semibold text-primary-foreground shadow-sm shadow-primary/20">
                        Subscribed
                      </span>
                    ) : state === "free_trial" ? (
                      <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-blue-500/10 px-2.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                        Free Trial
                      </span>
                    ) : (
                      <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-gray-100 px-2.5 text-[10px] font-semibold text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                        Unsubscribed
                      </span>
                    )}
                  </div>
                );
              })
            ) : (
              <p className="text-sm text-muted-foreground">No owners found.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
