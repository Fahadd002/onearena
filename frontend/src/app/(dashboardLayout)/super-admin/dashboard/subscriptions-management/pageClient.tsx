"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, Fragment } from "react";
import {
  Save,
  Pencil,
  ArrowUpDown,
  Layers,
  X,
  Info,
  FileText,
  Sparkles,
} from "lucide-react";
import { formatDate as formatDisplayDate } from "@/lib/time-utils";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Badge } from "@/components/premium/Badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
  TableHead,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { motion } from "framer-motion";
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import { useSearch } from "@/context/SearchContext";
import { useSort } from "@/hooks/useSort";
import { usePagination } from "@/hooks/usePagination";
import { TablePagination } from "@/components/common/TablePagination";
import { TableEmptyState } from "@/components/common/TableStates";
import {
  AdminSubscription,
  AdminOfferApplication,
  SubscriptionStatus,
  updateSubscriptionAction,
} from "./_actions";
import { toast } from "sonner";

const statuses: SubscriptionStatus[] = [
  "FREE_TRIAL",
  "ACTIVE",
  "EXPIRING",
  "EXPIRED",
  "CANCELLED",
  "INACTIVE",
];

/** ─────────────────────────────────────────────────────────────
 *  Reusable flowing ripple for icon buttons
 *  Single scale + opacity animation = one smooth continuous wave
 *  ───────────────────────────────────────────────────────────── */
function IconRipple() {
  return (
    <motion.span
      className="absolute inset-0 block rounded-full bg-amber-400 pointer-events-none"
      initial={{ scale: 1, opacity: 0.45 }}
      animate={{ scale: 2, opacity: 0 }}
      transition={{
        duration: 1.6,
        repeat: Infinity,
        repeatDelay: 0.4,
        ease: "easeOut",
      }}
    />
  );
}

/** Cycle Badge Styling */
function getCycleBadge(period?: string | null) {
  if (!period) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <Badge variant="secondary" className="h-6 px-2 text-[10px] uppercase tracking-wider font-medium">
      {period}
    </Badge>
  );
}

/** Status Badge Styling */
function getStatusBadge(status: SubscriptionStatus) {
  switch (status) {
    case "ACTIVE":
      return (
        <Badge className="h-6 px-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
          Active
        </Badge>
      );
    case "FREE_TRIAL":
      return (
        <Badge className="h-6 px-2 bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20">
          Free Trial
        </Badge>
      );
    case "INACTIVE":
      return (
        <Badge className="h-6 px-2 bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20">
          Inactive
        </Badge>
      );
    case "EXPIRING":
      return (
        <Badge className="h-6 px-2 bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">
          Expiring
        </Badge>
      );
    case "EXPIRED":
      return (
        <Badge className="h-6 px-2 bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20">
          Expired
        </Badge>
      );
    case "CANCELLED":
      return (
        <Badge variant="outline" className="h-6 px-2 text-muted-foreground">
          Cancelled
        </Badge>
      );
    default:
      return <Badge variant="outline" className="h-6 px-2">{status}</Badge>;
  }
}

/** Format ISO dates to "dd-MMM-yyyy" */
function formatDateDisplay(dateStr?: string | null): string {
  return formatDisplayDate(dateStr, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getTodayDateValue(): string {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(
    today.getDate(),
  ).padStart(2, "0")}`;
}

/** Invoice Badge Styling */
function getInvoiceBadge(invoice: AdminSubscription["invoice"]) {
  if (!invoice) return <span className="text-xs text-muted-foreground">—</span>;
  if (invoice.status === "PAID") {
    return (
      <Badge className="h-6 px-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[10px] font-medium">
        Paid
      </Badge>
    );
  }
  if (invoice.status === "PARTIALLY_PAID") {
    return (
      <Badge className="h-6 px-2 bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 text-[10px] font-medium">
        Partial
      </Badge>
    );
  }
  if (invoice.status === "DRAFT") {
    return (
      <Badge className="h-6 px-2 bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 text-[10px] font-medium">
        Draft
      </Badge>
    );
  }
  return (
    <Badge className="h-6 px-2 bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20 text-[10px] font-medium">
      Unpaid
    </Badge>
  );
}

function humanize(value: string) {
  return value.toLowerCase().split("_").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

function offerDetailLabel(offer: AdminOfferApplication) {
  switch (offer.benefitType) {
    case "DISCOUNT":
      return `${offer.discountType ? humanize(offer.discountType) : ""} ${offer.discountValue ?? ""}`.trim() +
        (Number(offer.discountAmount) > 0 ? ` · -৳${Number(offer.discountAmount).toLocaleString()}` : "");
    case "FREE_SUBSCRIPTION":
      return `${offer.freeSubscriptionMonths ?? 0} free month(s)`;
    case "GIFT":
      return `${offer.giftName ?? "Gift"}${offer.giftQuantity ? ` × ${offer.giftQuantity}` : ""}`;
    case "FREE_BOOKING":
      return `${offer.freeSlotQuantity ?? 0} free slot(s)`;
    default:
      return humanize(offer.benefitType);
  }
}

export default function OwnerSubscriptionsPage() {
  const queryClient = useQueryClient();
  const { registerHandler, unregisterHandler, setPlaceholder } = useSearch();
  const { sortField, sortDirection, handleSort, getSortParams } = useSort(
    "updatedAt",
    "desc"
  );
  const pagination = usePagination(10);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<SubscriptionStatus | "">("");
  const [editing, setEditing] = useState<
    Record<string, { status: SubscriptionStatus; endDate: string }>
  >({});

  useEffect(() => {
    setPlaceholder("Search owner name or email...");
    const onSearch = (query: string) => {
      setSearch(query);
      pagination.resetPage();
    };
    registerHandler(onSearch);
    return () => unregisterHandler();
  }, [registerHandler, unregisterHandler, setPlaceholder, pagination]);

  const { data: pageData, isLoading } = useQuery({
    queryKey: [
      "admin-owner-subscriptions",
      search,
      status,
      sortField,
      sortDirection,
      pagination.page,
      pagination.pageSize,
    ],
    queryFn: async () => {
      const { sortBy, sortOrder } = getSortParams();
      const params: Record<string, unknown> = {
        search: search || undefined,
        status: status || undefined,
        sortBy,
        sortOrder,
        page: String(pagination.page),
        limit: String(pagination.pageSize),
      };
      const result = await httpClient.get<{
        data: AdminSubscription[];
        meta: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
      }>(API_ENDPOINTS.subscription.allSubscription, { params });
      return (
        result.data ?? {
          data: [],
          meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
        }
      );
    },
  });

  const subscriptions = pageData?.data ?? [];
  const meta = pageData?.meta;

  useEffect(() => {
    if (meta?.total !== undefined) pagination.setTotal(meta.total);
  }, [meta?.total, pagination]);

  // ─────────────────────────────────────────────────────────────
  // MUTATIONS
  // ─────────────────────────────────────────────────────────────
  const updateMutation = useMutation({
    mutationFn: async (payload: {
      id: string;
      values: { status: SubscriptionStatus; endDate: string };
    }) => {
      const result = await updateSubscriptionAction(
        payload.id,
        payload.values
      );
      if (!result.success) throw new Error(result.message);
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["admin-owner-subscriptions"],
      });
      setEditing({});
      toast.success("Subscription updated successfully");
    },
    onError: (err: unknown) =>
      toast.error(
        err instanceof Error ? err.message : "Failed to update subscription"
      ),
  });

  // ─────────────────────────────────────────────────────────────
  // HELPERS
  // ─────────────────────────────────────────────────────────────
  const SortHeader = ({
    field,
    label,
  }: {
    field: string;
    label: string;
  }) => (
    <TableHead className="px-1 py-1 font-semibold border-b border-border">
      <button
        type="button"
        className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
        onClick={() => handleSort(field)}
      >
        {label}
        {sortField === field && (
          <ArrowUpDown className="h-3 w-3 text-primary" />
        )}
      </button>
    </TableHead>
  );

  const startEdit = (sub: AdminSubscription) =>
    setEditing((prev) => ({
      ...prev,
      [sub.id]: { status: sub.status, endDate: sub.endDate.slice(0, 10) },
    }));

  return (
    <section className="dashboard-section">
      <Card className="surface-elevated overflow-hidden">
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <CardTitle>Subscription Management</CardTitle>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {isLoading ? (
                <Skeleton className="h-8 w-44 rounded-lg bg-muted" />
              ) : (
                <Select
                  value={status || ""}
                  onValueChange={(value) => {
                    setStatus(value as SubscriptionStatus | "");
                    pagination.resetPage();
                  }}
                >
                  <SelectTrigger className="w-44 text-sm h-8">
                    <SelectValue placeholder="All statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All statuses</SelectItem>
                    {statuses.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <div className="overflow-x-auto border rounded-xl bg-card">
              <Table>
                <TableHeader className="bg-muted/40 border-b border-border">
                  <TableRow className="hover:bg-transparent border-b border-border">
                    <TableHead className="px-1 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-12 rounded" />
                    </TableHead>
                    <TableHead className="px-1 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-16 rounded" />
                    </TableHead>
                    <TableHead className="px-1 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-10 rounded" />
                    </TableHead>
                    <TableHead className="px-1 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-8 rounded" />
                    </TableHead>
                    <TableHead className="px-1 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-10 rounded" />
                    </TableHead>
                    <TableHead className="px-1 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-14 rounded" />
                    </TableHead>
                    <TableHead className="px-1 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-10 rounded" />
                    </TableHead>
                    <TableHead className="px-1 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-6 rounded" />
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...Array(5)].map((_, i) => (
                    <TableRow key={i} className="border-b border-border">
                      <TableCell className="px-1 py-1">
                        <Skeleton className="h-8 w-8 rounded-full" />
                      </TableCell>
                      <TableCell className="px-1 py-1">
                        <Skeleton className="h-4 w-16 rounded" />
                      </TableCell>
                      <TableCell className="px-1 py-1">
                        <Skeleton className="h-4 w-40 rounded" />
                      </TableCell>
                      <TableCell className="px-1 py-1">
                        <Skeleton className="h-4 w-24 rounded" />
                      </TableCell>
                      <TableCell className="px-1 py-1">
                        <Skeleton className="h-4 w-28 rounded" />
                      </TableCell>
                      <TableCell className="px-1 py-1">
                        <Skeleton className="h-4 w-20 rounded" />
                      </TableCell>
                      <TableCell className="px-1 py-1">
                        <Skeleton className="h-4 w-20 rounded" />
                      </TableCell>
                      <TableCell className="px-1 py-1">
                        <Skeleton className="h-4 w-20 rounded" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/40 border-b border-border">
                    <TableRow className="hover:bg-transparent border-b border-border">
                      <TableHead className="px-1 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                        Company
                      </TableHead>
                      <SortHeader field="user.name" label="Owner" />

                      <TableHead className="px-1 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                        Plan
                      </TableHead>
                      <TableHead className="px-1 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                        Cycle
                      </TableHead>
                      <TableHead className="px-1 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                        Invoice
                      </TableHead>
                      <SortHeader field="status" label="Status" />
                      <SortHeader field="startDate" label="Start" />
                      <SortHeader field="endDate" label="End" />
                      <TableHead className="text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subscriptions.map((sub) => {
                      const draft = editing[sub.id];
                      const latestLog = sub.latestLog;
                      const invoice = sub.invoice;
                      const latestPayment = invoice?.payments?.[0];

                      return (
                        <Fragment key={sub.id}>
                          <TableRow
                            className={`border-b border-border transition-colors hover:bg-muted/20 ${draft
                              ? "bg-primary/[0.04]"
                              : sub.canAcceptPayment
                                ? "bg-rose-500/[0.02]"
                                : ""
                              }`}
                          >
                            {/* Company */}
                            <TableCell className="px-1 py-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm text-foreground">
                                  {sub.user.companyName || "—"}
                                </span>
                                {sub.user.ownedTurfs && sub.user.ownedTurfs.length > 0 && (
                                  <Popover>
                                    <PopoverTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="relative h-6 w-6 rounded-full text-muted-foreground transition-all duration-300 hover:text-foreground"
                                      >
                                        <IconRipple />
                                        <Info className="relative h-3.5 w-3.5" />
                                        <span className="sr-only">Turfs under this company</span>
                                      </Button>
                                    </PopoverTrigger>
                                    <PopoverContent
                                      side="right"
                                      align="start"
                                      sideOffset={8}
                                      className="w-60 p-3 space-y-2 shadow-lg border border-border
                                                 origin-[var(--radix-popover-content-transform-origin)]
                                                 data-[state=open]:animate-in data-[state=closed]:animate-out
                                                 data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0
                                                 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95
                                                 data-[state=open]:slide-in-from-left-1 data-[state=closed]:slide-out-to-left-1
                                                 duration-200 ease-out"
                                    >
                                      <div className="text-xs font-semibold text-foreground">Turfs under this company</div>
                                      <ul className="space-y-1 text-xs text-muted-foreground">
                                        {sub.user.ownedTurfs.map((t, i) => (
                                          <li key={i} className="truncate">{t}</li>
                                        ))}
                                      </ul>
                                    </PopoverContent>
                                  </Popover>
                                )}
                              </div>
                            </TableCell>
                            {/* Owner */}
                            <TableCell className="px-1 py-1">
                              <div className="font-semibold text-sm text-foreground leading-none">
                                {sub.user.name}
                              </div>
                              <div className="text-xs text-muted-foreground font-mono">
                                {sub.user.email}
                              </div>
                            </TableCell>

                            {/* Plan */}
                            <TableCell className="px-1 py-1">
                              <div className="inline-flex items-center gap-1.5 font-medium text-xs px-2.5 py-1 rounded-lg bg-secondary text-secondary-foreground">
                                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                                {sub.plan.name}
                              </div>
                            </TableCell>

                            {/* Cycle */}
                            <TableCell className="px-3 py-2.5">
                              {getCycleBadge(latestLog?.period)}
                            </TableCell>

                            {/* Invoice Column */}
                            <TableCell className="px-3 py-2.5">
                              {invoice ? (
                                <div className="flex items-center gap-1.5">
                                  {getInvoiceBadge(invoice)}
                                  <span className="text-xs font-medium tabular-nums">
                                    ৳{Number(sub.totalPaid).toLocaleString()}
                                  </span>

                                  {/* Info Popover */}
                                  <Popover>
                                    <PopoverTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="relative h-6 w-6 rounded-full text-muted-foreground transition-all duration-300 hover:text-foreground"
                                      >
                                        <IconRipple />
                                        <Info className="relative h-3.5 w-3.5" />
                                        <span className="sr-only">Invoice Details</span>
                                      </Button>
                                    </PopoverTrigger>
                                    <PopoverContent
                                      side="right"
                                      align="start"
                                      sideOffset={8}
                                      className="w-72 p-3.5 space-y-3 shadow-lg border border-border
                                                 origin-[var(--radix-popover-content-transform-origin)]
                                                 data-[state=open]:animate-in data-[state=closed]:animate-out
                                                 data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0
                                                 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95
                                                 data-[state=open]:slide-in-from-left-1 data-[state=closed]:slide-out-to-left-1
                                                 duration-200 ease-out"
                                    >
                                      <div className="flex items-center justify-between border-b border-border pb-2">
                                        <span className="text-xs font-mono font-semibold text-foreground flex items-center gap-1.5">
                                          <FileText className="w-3.5 h-3.5 text-primary" />
                                          {invoice.invoiceNumber}
                                        </span>
                                        {getInvoiceBadge(invoice)}
                                      </div>

                                      <div className="space-y-1.5 text-xs">
                                        <div className="flex justify-between text-muted-foreground">
                                          <span>Plan amount:</span>
                                          <span className="font-semibold font-mono text-foreground">
                                            ৳{Number(invoice.subtotal).toLocaleString()}
                                          </span>
                                        </div>
                                        {Number(invoice.discount) > 0 && (
                                          <div className="flex justify-between text-emerald-600">
                                            <span>Coupon discount:</span>
                                            <span className="font-semibold font-mono">
                                              -৳{Number(invoice.discount).toLocaleString()}
                                            </span>
                                          </div>
                                        )}
                                        <div className="flex justify-between text-muted-foreground">
                                          <span>Net total:</span>
                                          <span className="font-semibold font-mono text-foreground">
                                            ৳{Number(invoice.totalAmount).toLocaleString()}
                                          </span>
                                        </div>
                                        {Number(invoice.gatewayCharge) > 0 && (
                                          <div className="flex justify-between text-amber-600">
                                            <span>Gateway fee:</span>
                                            <span className="font-semibold font-mono">
                                              ৳{Number(invoice.gatewayCharge).toLocaleString()}
                                            </span>
                                          </div>
                                        )}
                                        <div className="flex justify-between border-t border-dashed border-border pt-1.5 text-foreground">
                                          <span className="font-semibold">Total payable:</span>
                                          <span className="font-bold font-mono">
                                            ৳{Number(invoice.totalPaid).toLocaleString()}
                                          </span>
                                        </div>
                                        <div className="flex justify-between text-muted-foreground">
                                          <span>Paid amount:</span>
                                          <span className="font-semibold font-mono text-emerald-600">
                                            ৳{Number(sub.totalPaid).toLocaleString()}
                                          </span>
                                        </div>
                                        {sub.outstanding > 0 && (
                                          <div className="flex justify-between text-muted-foreground">
                                            <span>Outstanding:</span>
                                            <span className="font-semibold font-mono text-rose-600">
                                              ৳{sub.outstanding.toLocaleString()}
                                            </span>
                                          </div>
                                        )}
                                      </div>

                                      {invoice.offerApplications && invoice.offerApplications.length > 0 && (
                                        <div className="pt-2 border-t border-border/60 space-y-1.5">
                                          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                            Offer
                                          </div>
                                          {invoice.offerApplications.map((offer) => (
                                            <div key={offer.id} className="text-xs">
                                              <div className="flex justify-between gap-2">
                                                <span className="font-medium text-foreground">
                                                  {offer.offerName}
                                                  {offer.offerCode ? <span className="ml-1 text-muted-foreground">({offer.offerCode})</span> : null}
                                                </span>
                                                <span className="text-muted-foreground">{humanize(offer.status)}</span>
                                              </div>
                                              <div className="text-muted-foreground">{offerDetailLabel(offer)}</div>
                                            </div>
                                          ))}
                                        </div>
                                      )}

                                      {latestPayment && (
                                        <div className="pt-2 border-t border-border/60 space-y-1 text-[11px] text-muted-foreground">
                                          <div className="flex justify-between gap-2">
                                            <span className="font-medium text-foreground">
                                              Latest payment:
                                            </span>
                                            <span>
                                              {latestPayment.method} · {latestPayment.status}
                                            </span>
                                          </div>
                                          <div className="flex justify-between gap-2">
                                            <span>Payment amount:</span>
                                            <span className="font-mono">
                                              ৳{Number(latestPayment.amount).toLocaleString()}
                                            </span>
                                          </div>
                                          {latestPayment.providerTransactionId && (
                                            <div className="flex justify-between gap-2">
                                              <span>Transaction ID:</span>
                                              <span className="font-mono break-all text-right">
                                                {latestPayment.providerTransactionId}
                                              </span>
                                            </div>
                                          )}
                                          {latestPayment.payerMobileNumber && (
                                            <div className="flex justify-between gap-2">
                                              <span>Payer mobile:</span>
                                              <span className="font-mono">
                                                {latestPayment.payerMobileNumber}
                                              </span>
                                            </div>
                                          )}
                                          {latestPayment.reference && (
                                            <div>
                                              <span className="font-medium text-foreground">
                                                Ref:{" "}
                                              </span>
                                              <span className="font-mono">
                                                {latestPayment.reference}
                                              </span>
                                            </div>
                                          )}
                                          {latestPayment.note && (
                                            <div>
                                              <span className="font-medium text-foreground">
                                                Note:{" "}
                                              </span>
                                              <span>{latestPayment.note}</span>
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </PopoverContent>
                                  </Popover>
                                </div>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </TableCell>

                            {/* Status */}
                            <TableCell className="px-3 py-2.5">
                              {draft ? (
                                <Select
                                  value={draft.status}
                                  onValueChange={(val) =>
                                    setEditing((prev) => ({
                                      ...prev,
                                      [sub.id]: {
                                        ...draft,
                                        status: val as SubscriptionStatus,
                                      },
                                    }))
                                  }
                                >
                                  <SelectTrigger className="h-7 w-28 text-xs">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {statuses.map((item) => (
                                      <SelectItem
                                        key={item}
                                        value={item}
                                        className="text-xs"
                                      >
                                        {item}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : (
                                getStatusBadge(sub.status)
                              )}
                            </TableCell>

                            {/* Start Date */}
                            <TableCell className="px-1 py-1 text-xs font-medium text-muted-foreground">
                              {formatDateDisplay(sub.startDate)}
                            </TableCell>

                            {/* End Date */}
                            <TableCell className="px-1 py-1">
                              {draft ? (
                                <DatePicker
                                  className="h-8 w-36 rounded-lg text-xs"
                                  value={draft.endDate}
                                  min={getTodayDateValue() > sub.endDate.slice(0, 10)
                                    ? getTodayDateValue()
                                    : sub.endDate.slice(0, 10)}
                                  ariaLabel={`Extend end date for ${sub.user.companyName || sub.user.name}`}
                                  onChange={(value) =>
                                    setEditing((prev) => ({
                                      ...prev,
                                      [sub.id]: {
                                        ...draft,
                                        endDate: value,
                                      },
                                    }))
                                  }
                                />
                              ) : (
                                <span className="text-xs font-medium text-foreground">
                                  {formatDateDisplay(sub.endDate)}
                                </span>
                              )}
                            </TableCell>

                            {/* Actions */}
                            <TableCell className="px-1 py-1 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {draft ? (
                                  <>
                                    <Button
                                      size="sm"
                                      className="h-8 rounded-lg bg-gradient-to-r from-primary to-primary-glow text-xs text-primary-foreground shadow-glow transition hover:brightness-110"
                                      onClick={() =>
                                        updateMutation.mutate({
                                          id: sub.id,
                                          values: draft,
                                        })
                                      }
                                      disabled={updateMutation.isPending}
                                    >
                                      <Save className="h-3.5 w-3.5 mr-1" />
                                      Update
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-8 text-xs rounded-lg border-border hover:bg-muted"
                                      onClick={() =>
                                        setEditing((prev) => {
                                          const next = { ...prev };
                                          delete next[sub.id];
                                          return next;
                                        })
                                      }
                                    >
                                      <X className="h-3.5 w-3.5 mr-1" />
                                      Cancel
                                    </Button>
                                  </>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-8 text-xs font-medium border-border rounded-lg hover:bg-muted"
                                    onClick={() => startEdit(sub)}
                                  ><Pencil className="h-3.5 w-3.5 mr-1" />
                                    Edit
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>

                        </Fragment>
                      );
                    })}

                    {subscriptions.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={9}>
                          <TableEmptyState
                            message="No subscriptions found"
                            description={
                              search
                                ? "Try adjusting your search query or filter."
                                : "No owner subscriptions present."
                            }
                          />
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              <TablePagination
                page={pagination.page}
                totalPages={meta?.totalPages ?? 1}
                total={meta?.total ?? 0}
                pageSize={pagination.pageSize}
                onPageChange={pagination.setPage}
                onPageSizeChange={pagination.setPageSize}
              />
            </>
          )}
        </CardContent>
      </Card>
    </section>
  );
}