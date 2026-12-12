"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Loader2,
  Check,
  ArrowRight,
  ArrowLeft,
  BarChart3,
  UserPlus,
  Sparkles,
  Clock3,
  FileText,
  CreditCard,
  ChevronRight,
  ShieldCheck,
  Receipt,
  BadgePercent,
  CalendarDays,
  Info,
  Pencil,
  Lock,
  Tag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/premium/Badge";
import { TablePagination } from "@/components/common/TablePagination";
import { usePagination } from "@/hooks/usePagination";
import { API_ENDPOINTS, getBrowserApiBaseUrl } from "@/lib/api/config";
import { ApiResponse } from "@/types/api.type";
import { getSubscriptionCheckoutErrorMessage } from "@/lib/api/errorHandler";
import { httpClient } from "@/lib/axios/httpClient";
import { toast } from "sonner";
import { formatDate as formatDisplayDate } from "@/lib/time-utils";
import SubscriptionCheckoutSheet from "@/components/subscription/SubscriptionCheckoutSheet";
import {
  getCurrentSubscriptionClient,
  getSubscriptionPlansClient,
  fetchSubscriptionOfferClient,
  fetchSubscriptionCouponActiveClient,
} from "../../../(commonProtectedLayout)/owner-profile/_client-api";
import { getSubscriptionHistoryClient } from "./_client-api";
import {
  SubscriptionPlan,
  OwnerSubscription,
  CouponValidation,
  SubscriptionOffer,
} from "../../../(commonProtectedLayout)/owner-profile/_types";

type BillingPeriod = "MONTHLY" | "QUARTERLY" | "HALF_YEARLY" | "YEARLY";

interface SubscriptionLog {
  id: string;
  action: string;
  status: string;
  period: BillingPeriod;
  startDate: string;
  endDate: string;
  createdAt: string;
  purchasedPlan?: { name: string } | null;
  invoice?: {
    id: string;
    invoiceNumber: string;
    totalAmount: string;
    paidAmount: string;
    status: string;
    isFullPaid: boolean;
  } | null;
}

const planThemes = [
  {
    textClass: "text-[#6824d6]",
    gradientClass: "from-violet-50 via-white to-purple-50",
    borderClass: "border-[#6824d6]",
    badgeBg: "bg-[#6824d6]/10 text-[#6824d6]",
    icon: BarChart3,
  },
  {
    textClass: "text-[#fe3258]",
    gradientClass: "from-rose-50 via-white to-pink-50",
    borderClass: "border-[#fe3258]",
    badgeBg: "bg-[#fe3258]/10 text-[#fe3258]",
    icon: UserPlus,
  },
  {
    textClass: "text-[#4ccda7]",
    gradientClass: "from-emerald-50 via-white to-teal-50",
    borderClass: "border-[#4ccda7]",
    badgeBg: "bg-[#4ccda7]/10 text-[#0d8261]",
    icon: Sparkles,
  },
];

function formatDate(dateString: string) {
  return formatDisplayDate(dateString, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateShort(value?: string | null) {
  const formattedDate = formatDisplayDate(value, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return formattedDate === "—" ? "-" : formattedDate;
}

function formatAmount(value: string | number) {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
  }).format(Number(value));
}

function daysRemaining(endDate?: string | null) {
  if (!endDate) return 0;
  return Math.max(
    0,
    Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000)
  );
}

const statusVariant: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
  ACTIVE: "default",
  EXPIRING: "outline",
  EXPIRED: "destructive",
  CANCELLED: "destructive",
  FREE_TRIAL: "secondary",
};

const periodLabels = {
  MONTHLY: "Monthly",
  QUARTERLY: "Quarterly",
  HALF_YEARLY: "Half-Yearly",
  YEARLY: "Yearly",
};

const periodSubLabels: Record<BillingPeriod, string> = {
  MONTHLY: "Billed every month",
  QUARTERLY: "3 months upfront",
  HALF_YEARLY: "6 months upfront",
  YEARLY: "Best value · 12 months",
};

export default function AdminMySubscriptionPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const historyPagination = usePagination(10);
  const { setTotal: setHistoryTotal } = historyPagination;

  const [drawerPlan, setDrawerPlan] = useState<SubscriptionPlan | null>(null);

  const { data: subscriptionData, isLoading: subscriptionLoading, isError: subscriptionError, refetch: refetchSubscription } = useQuery({
    queryKey: ["admin-current-subscription"],
    queryFn: async () => {
      const res = await getCurrentSubscriptionClient();
      if (!res.success) throw new Error(res.message);
      return (res as ApiResponse<OwnerSubscription | null>).data ?? null;
    },
    refetchInterval: (query) =>
      query.state.data?.hasPendingSubscriptionPayment ? 30000 : false,
  });

  const { data: plansData, isLoading: plansLoading, isError: plansError, refetch: refetchPlans } = useQuery({
    queryKey: ["subscription-plans"],
    queryFn: async () => {
      const res = await getSubscriptionPlansClient();
      if (!res.success) throw new Error(res.message);
      return (res as ApiResponse<SubscriptionPlan[]>).data ?? [];
    },
    staleTime: 60000,
  });

  const { data: historyData, isLoading: historyLoading, isError: historyError, refetch: refetchHistory } = useQuery({
    queryKey: ["admin-subscription-history"],
    queryFn: async () => {
      const res = await getSubscriptionHistoryClient();
      if (!res.success) throw new Error(res.message);
      return (res as ApiResponse<SubscriptionLog[]>).data ?? [];
    },
  });

  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get("payment");
    if (!result) return;
    url.searchParams.delete("payment");
    window.history.replaceState(window.history.state, "", url.toString());
    if (result === "success") toast.success("Payment verified. Your subscription is active or scheduled.");
    else if (result === "pending") toast.info("Payment is being verified. Check your subscription again shortly.");
    else if (result === "fail") toast.error("Payment failed. Wait for confirmation before trying again.");
    else if (result === "cancel") toast.info("Payment cancelled. Wait for confirmation before trying again.");
    void queryClient.invalidateQueries({ queryKey: ["admin-current-subscription"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-subscription-history"] });
  }, [queryClient]);

  useEffect(() => {
    if (!subscriptionLoading && !subscriptionError && !subscriptionData) {
      router.push("/admin/dashboard");
    }
  }, [subscriptionData, subscriptionLoading, subscriptionError, router]);

  const isLoading = subscriptionLoading || plansLoading || historyLoading;

  const currentTier = subscriptionData?.plan?.tierLevel ?? 0;
  const advanceSubscription = useMemo(() => {
    if (!subscriptionData || !historyData) return undefined;
    return historyData.find(
      (log) => log.status === "ACTIVE" && log.invoice?.isFullPaid &&
        new Date(log.startDate).getTime() > new Date(subscriptionData.startDate).getTime() &&
        new Date(log.endDate).getTime() <= new Date(subscriptionData.endDate).getTime()
    );
  }, [subscriptionData, historyData]);

  // Upgrade only: higher tier than current
  const upgradePlans = useMemo(
    () =>
      (plansData || [])
        .filter((plan) => plan.active && plan.tierLevel > currentTier)
        .sort((a, b) => a.tierLevel - b.tierLevel),
    [plansData, currentTier]
  );

  const history = historyData ?? [];
  useEffect(() => {
    setHistoryTotal(history.length);
  }, [history.length, setHistoryTotal]);
  const historyPage = history.slice(
    (historyPagination.page - 1) * historyPagination.pageSize,
    historyPagination.page * historyPagination.pageSize,
  );

  const disabled = Boolean(advanceSubscription) || historyError;
  const currentPlanEndDate = advanceSubscription
    ? new Date(new Date(advanceSubscription.startDate).getTime() - 86400000).toISOString()
    : subscriptionData?.endDate;

  const openDrawer = (plan: SubscriptionPlan) => {
    if (disabled) return;
    setDrawerPlan(plan);
  };

  const closeDrawer = () => {
    setDrawerPlan(null);
  };

  if (isLoading) {
    return (
      <section className="dashboard-section flex min-h-[420px] items-center justify-center">
        <Loader2 className="size-8 animate-spin text-primary" />
      </section>
    );
  }

  if (subscriptionError) {
    return (
      <section className="dashboard-section space-y-3" role="alert">
        <p className="text-destructive">Could not load your subscription.</p>
        <Button variant="outline" onClick={() => void refetchSubscription()}>Retry</Button>
      </section>
    );
  }

  if (!subscriptionData) {
    return (
      <section className="dashboard-section flex min-h-[420px] items-center justify-center">
        <p className="text-muted-foreground">No subscription found.</p>
      </section>
    );
  }

  return (
    <section className="dashboard-section space-y-2 sm:space-y-3">
      <div className="flex items-center gap-1.5 sm:gap-2 justify-between">
        <div>
          <h1 className="text-base font-semibold">My Subscription</h1>
        </div>
      </div>

      {subscriptionData.status === "EXPIRED" && (
        <Alert className="border-amber-500/30 bg-amber-500/10 rounded-xl border">
          <AlertCircle className="h-5 w-5 text-amber-600" />
          <AlertTitle>Subscription expired</AlertTitle>
          <AlertDescription>
            Renew your plan or choose an upgrade. Access will resume after payment confirmation.
          </AlertDescription>
        </Alert>
      )}

      {plansError && (
        <Alert variant="destructive">
          <AlertCircle className="h-5 w-5" />
          <AlertTitle>Could not load subscription plans</AlertTitle>
          <AlertDescription>
            <Button variant="outline" size="sm" onClick={() => void refetchPlans()}>Retry</Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Advance subscription lock */}
      {advanceSubscription && (
        <Alert className="border-amber-500/30 bg-amber-500/10 rounded-xl border">
          <AlertCircle className="h-5 w-5 text-amber-600" />
          <AlertTitle className="text-amber-900 dark:text-amber-200 font-bold text-sm">
            Advance Subscription Scheduled
          </AlertTitle>
          <AlertDescription className="text-amber-800 dark:text-amber-300 text-xs mt-0.5">
            <p>
              You already have an advance subscription queued after your current
              plan. No further changes can be made until it activates.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
              <div>
                <span className="block font-medium">Scheduled plan</span>
                <span className="font-semibold">{advanceSubscription.purchasedPlan?.name ?? "Plan unavailable"}</span>
              </div>
              <div>
                <span className="block font-medium">Billing cycle</span>
                <span className="font-semibold">{periodLabels[advanceSubscription.period]}</span>
              </div>
              <div>
                <span className="block font-medium">Start date</span>
                <span className="font-semibold">{formatDateShort(advanceSubscription.startDate)}</span>
              </div>
              <div>
                <span className="block font-medium">End date</span>
                <span className="font-semibold">{formatDateShort(advanceSubscription.endDate)}</span>
              </div>
              {advanceSubscription.invoice && (
                <div>
                  <span className="block font-medium">Plan price</span>
                  <span className="font-semibold">{formatAmount(advanceSubscription.invoice.totalAmount)}</span>
                </div>
              )}
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Current Plan Card */}
      <Card className="surface-card overflow-hidden">
        <CardContent className="p-0">
          <div className="flex items-center justify-between min-w-max gap-6 sm:gap-8 p-3 sm:p-4">
            <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
              <p className="font-bold text-slate-900 dark:text-white text-sm sm:text-base truncate">
                {subscriptionData.plan.name}
              </p>
              <span className="text-[10px] text-slate-600 dark:text-slate-400 ml-1">
                • {subscriptionData.plan.maxTurfs} Turf(s)
              </span>
            </div>
            <div className="flex items-center gap-6 sm:gap-8 shrink-0 whitespace-nowrap">
              <div className="text-center sm:text-left">
                <Badge
                  variant="secondary"
                  className="h-8 text-[10px] uppercase tracking-wider font-bold bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400 border border-violet-200 dark:border-violet-800"
                >
                  {subscriptionData.status}
                </Badge>
              </div>
              <div className="text-center sm:text-left">
                <p className="text-slate-900 dark:text-slate-100 font-semibold text-xs sm:text-sm">
                  Plan end date - {formatDate(currentPlanEndDate ?? subscriptionData.endDate)}
                </p>
              </div>
              <div className="text-center sm:text-left">
                <p className="text-violet-600 dark:text-violet-400 font-semibold text-xs sm:text-sm">
                  {daysRemaining(currentPlanEndDate)} days remaining
                </p>
              </div>
              <Button
                onClick={() => {
                  const plan = plansData?.find((item) => item.id === subscriptionData.plan.id);
                  if (plan) openDrawer(plan);
                }}
                disabled={disabled || !plansData?.some((plan) => plan.id === subscriptionData.plan.id)}
                variant="hero"
                size="sm"
                className="h-8 text-xs shadow-md shadow-primary/20 transition-transform hover:-translate-y-0.5 whitespace-nowrap"
              >
                {disabled
                  ? "Locked"
                  : subscriptionData.status === "EXPIRED"
                    ? "Renew"
                    : "Extend"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Upgrade Plans */}
      <Card className="surface-card overflow-hidden">
        <CardContent className="p-0">
          <div className="space-y-3 sm:space-y-4 p-3 sm:p-4">
            <CardTitle className="flex items-center gap-2 text-sm mb-3 sm:mb-4">
              <ArrowRight className="size-4 text-primary" />
              Upgrade Plan
            </CardTitle>
            {plansLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-[20rem] w-full rounded-2xl" />
                ))}
              </div>
            ) : plansError ? null : upgradePlans.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                <div className="rounded-full bg-emerald-500/10 p-3">
                  <Sparkles className="size-6 text-emerald-600 dark:text-emerald-400" />
                </div>
                <p className="text-sm font-semibold text-foreground">
                  You're on the highest tier
                </p>
                <p className="text-xs text-muted-foreground max-w-xs">
                  No upgrade plans are available right now. You already have access to
                  everything in your current plan.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                {upgradePlans.map((plan, index) => {
                  const theme = planThemes[index % planThemes.length];
                  const IconComponent = theme.icon;
                  const monthlyPrice =
                    plan.prices.find((p) => p.period === "MONTHLY")?.price ?? 0;

                  return (
                    <Card
                      key={plan.id}
                      className={`cursor-pointer h-full border border-border/60 bg-background/50 rounded-xl p-3 sm:p-4 transition-all hover:border-primary/50 hover:bg-primary/5 hover:-translate-y-0.5 hover:shadow-md ${disabled
                        ? "opacity-60 cursor-not-allowed filter grayscale-[20%] hover:border-none hover:bg-transparent hover:shadow-none"
                        : ""
                        }`}
                      onClick={() => openDrawer(plan)}
                    >
                      <div className="mb-3 sm:mb-4 flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <div
                            className={`p-2 sm:p-2.5 rounded-lg ${theme.badgeBg}`}
                          >
                            <IconComponent className="w-5 h-5 sm:w-6 sm:h-6" />
                          </div>
                          <span
                            className={`font-bold text-base sm:text-lg ${theme.textClass}`}
                          >
                            {plan.name}
                          </span>
                        </div>
                      </div>
                      <p className="text-[10px] text-muted-foreground mb-3 sm:mb-4">
                        Up to {plan.maxTurfs}{" "}
                        {plan.maxTurfs === 1 ? "Turf" : "Turfs"} &middot;{" "}
                        {plan.features.length} features
                      </p>
                      <div
                        className={`mb-3 sm:mb-4 inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border border-current/10 ${theme.badgeBg}`}
                      >
                        <span className="text-[9px] sm:text-[10px] font-medium opacity-80">
                          From
                        </span>
                        <span className="text-lg sm:text-xl font-extrabold text-foreground">
                          ৳{monthlyPrice.toLocaleString()}
                        </span>
                        <span className="text-[9px] sm:text-[10px] font-semibold opacity-75">
                          /mo
                        </span>
                      </div>
                      <ul className="mb-4 max-h-[140px] overflow-y-auto pr-1 space-y-1">
                        {plan.features.map((f, i) => (
                          <li
                            key={i}
                            className="flex items-center gap-1.5 truncate"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-border shrink-0" />
                            <span className="text-[10px] truncate">
                              {f.name}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <Button
                        onClick={(e) => {
                          e.stopPropagation();
                          openDrawer(plan);
                        }}
                        disabled={disabled}
                        variant="hero"
                        size="sm"
                        className="w-full h-8 text-xs shadow-md shadow-primary/20 transition-transform hover:-translate-y-0.5"
                      >
                        {disabled ? "Locked" : "Upgrade"}
                      </Button>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Subscription History */}
      <Card className="surface-card overflow-hidden">
        <CardContent className="p-0">
          <div className="space-y-3 sm:space-y-4 p-3 sm:p-4">
            <CardTitle className="flex items-center gap-2 text-sm mb-3 sm:mb-4">
              <Clock3 className="size-4 text-primary" />
              Subscription History
            </CardTitle>
            {historyError ? (
              <div className="space-y-2 py-6 text-center" role="alert">
                <p className="text-sm text-destructive">Could not load subscription history.</p>
                <Button variant="outline" size="sm" onClick={() => void refetchHistory()}>Retry</Button>
              </div>
            ) : history.length === 0 ? (
              <p className="py-6 text-center text-[11px] text-muted-foreground">
                No activity yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border/70">
                      <th className="px-1 py-1 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Action
                      </th>
                      <th className="px-1 py-1 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Plan
                      </th>
                      <th className="px-1 py-1 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Period
                      </th>
                      <th className="px-1 py-1 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Amount
                      </th>
                      <th className="px-1 py-1 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Date
                      </th>
                      <th className="px-1 py-1 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Status
                      </th>
                      <th className="px-1 py-1 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Invoice
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyPage.map((log) => (
                      <tr
                        key={log.id}
                        className="border-b border-border/40 last:border-0 transition-colors hover:bg-secondary/20"
                      >
                        <td className="px-1 py-1 text-sm text-foreground">
                          <p className="font-medium">{log.action}</p>
                        </td>
                        <td className="px-1 py-1 text-sm text-foreground">
                          {log.purchasedPlan?.name ?? "—"}
                        </td>
                        <td className="px-1 py-1 text-sm text-foreground">
                          <p className="text-muted-foreground">
                            {formatDateShort(log.startDate)} to{" "}
                            {formatDateShort(log.endDate)}
                          </p>
                        </td>
                        <td className="px-1 py-1 text-sm text-foreground">
                          {log.invoice ? (
                            <p className="font-medium">
                              {formatAmount(log.invoice.totalAmount)}
                            </p>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-1 py-1 text-sm text-foreground">
                          <p className="text-muted-foreground">
                            {formatDateShort(log.createdAt)}
                          </p>
                        </td>
                        <td className="px-1 py-1 text-sm text-right">
                          <Badge
                            variant={
                              statusVariant[log.status] ?? "secondary"
                            }
                          >
                            {log.id === advanceSubscription?.id ? "SCHEDULED" : log.status}
                          </Badge>
                        </td>
                        <td className="px-1 py-1 text-right">
                          {log.invoice ? (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2.5 text-xs"
                              aria-label={`Preview invoice ${log.invoice.invoiceNumber}`}
                              onClick={() => {
                                if (!log.invoice) return;
                                const endpoint = API_ENDPOINTS.subscription.subscriptionInvoiceDownload.replace(":id", encodeURIComponent(log.invoice.id));
                                window.open(`${getBrowserApiBaseUrl()}${endpoint}`, "_blank", "noopener,noreferrer");
                              }}
                            >
                              <FileText className="mr-1 size-3.5" /> PDF
                            </Button>
                          ) : <span className="text-muted-foreground">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <TablePagination
                  page={historyPagination.page}
                  totalPages={historyPagination.totalPages}
                  total={historyPagination.total}
                  pageSize={historyPagination.pageSize}
                  onPageChange={historyPagination.setPage}
                  onPageSizeChange={historyPagination.setPageSize}
                />
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ─────────── REDESIGNED PAYMENT DRAWER ─────────── */}
      <SubscriptionCheckoutSheet
        plan={drawerPlan}
        open={Boolean(drawerPlan)}
        onClose={closeDrawer}
        returnTo="dashboard"
        invalidateKey="admin-current-subscription"
      />
    </section>
  );
}

/* ───────── Helper component for step indicator ───────── */
function StepDot({
  active,
  done,
  n,
  label,
}: {
  active: boolean;
  done: boolean;
  n: number;
  label: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span
        className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black transition-colors ${
          done
            ? "bg-violet-600 text-white"
            : active
              ? "bg-violet-600 text-white ring-4 ring-violet-600/15"
              : "bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
        }`}
      >
        {done ? <Check className="h-3 w-3 stroke-[3]" /> : n}
      </span>
      <span
        className={`text-[11px] font-bold ${
          active || done
            ? "text-slate-900 dark:text-white"
            : "text-slate-400 dark:text-slate-500"
        }`}
      >
        {label}
      </span>
    </div>
  );
}