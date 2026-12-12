"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye, FileText } from "lucide-react";
import { Badge } from "@/components/premium/Badge";
import { DataTable } from "@/components/premium/DataTable";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableHeader, TableBody, TableRow, TableCell, TableHead } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TablePagination } from "@/components/common/TablePagination";
import { useSearch } from "@/context/SearchContext";
import { usePagination } from "@/hooks/usePagination";
import { API_ENDPOINTS, getBrowserApiBaseUrl } from "@/lib/api/config";
import { httpClient } from "@/lib/axios/httpClient";
import { formatDdMmmYyyy } from "@/lib/time-utils";

type OfferApplication = {
  id: string;
  offerName: string;
  offerCode: string | null;
  benefitType: string;
  status: string;
  discountType: string | null;
  discountValue: string | null;
  discountAmount: string;
  freeSubscriptionMonths: number | null;
  giftName: string | null;
  giftQuantity: number | null;
  freeSlotQuantity: number | null;
  benefitValue: string | null;
  redeemedAt: string | null;
};

type SubscriptionLog = {
  id: string;
  action: string;
  status: string;
  period: string;
  startDate: string;
  endDate: string;
  createdAt: string;
  subscription: {
    user: {
      id: string;
      name: string;
      email: string | null;
      phoneNumber: string | null;
      ownerProfile: { companyName: string | null; bussinessEmail: string | null; contactNumber: string | null } | null;
    } & Record<string, unknown>;
    plan: { name: string; price: string | null };
  };
  invoice: {
    id: string;
    invoiceNumber: string;
    status: string;
    subtotal: string;
    discount: string;
    totalAmount: string;
    paidAmount: string;
    totalPaid: string;
    totalPayable: string;
    gatewayCharge: string;
    chargeMode: string | null;
    chargeValue: string;
    offerApplications?: OfferApplication[];
  } | null;
};

function label(value: string) {
  return value.toLowerCase().split("_").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

function offerDetailLabel(offer: OfferApplication) {
  switch (offer.benefitType) {
    case "DISCOUNT":
      return `${offer.discountType ?? ""} ${offer.discountValue ?? ""}`.trim() +
        (Number(offer.discountAmount) > 0 ? ` · -৳${Number(offer.discountAmount).toLocaleString()}` : "");
    case "FREE_SUBSCRIPTION":
      return `${offer.freeSubscriptionMonths ?? 0} free month(s)`;
    case "GIFT":
      return `${offer.giftName ?? "Gift"}${offer.giftQuantity ? ` × ${offer.giftQuantity}` : ""}`;
    case "FREE_BOOKING":
      return `${offer.freeSlotQuantity ?? 0} free slot(s)`;
    default:
      return offer.benefitType;
  }
}

export default function SubscriptionLogsPage() {
  const { registerHandler, unregisterHandler, setPlaceholder } = useSearch();
  const pagination = usePagination(10);
  const { resetPage, setTotal } = pagination;
  const [search, setSearch] = useState("");
  const [selectedLog, setSelectedLog] = useState<SubscriptionLog | null>(null);

  useEffect(() => {
    setPlaceholder("Search owner, company, email, phone or invoice...");
    registerHandler((value) => {
      setSearch(value);
      resetPage();
    });
    return () => unregisterHandler();
  }, [registerHandler, unregisterHandler, setPlaceholder, resetPage]);

  const { data: result, isLoading, isError, refetch } = useQuery({
    queryKey: ["super-admin-subscription-logs", { search, page: pagination.page, limit: pagination.pageSize }],
    queryFn: () => httpClient.get<SubscriptionLog[]>(API_ENDPOINTS.subscription.subscriptionLogs, {
      params: { search, page: pagination.page, limit: pagination.pageSize },
    }),
  });

  useEffect(() => {
    if (result?.meta) setTotal(result.meta.total);
  }, [result?.meta, setTotal]);

  const invoice = selectedLog?.invoice ?? null;
  const logOffers = selectedLog?.invoice?.offerApplications ?? [];
  const planAmount = Number(invoice?.subtotal ?? selectedLog?.subscription.plan.price ?? 0);
  const discountAmount = Number(invoice?.discount ?? 0);
  const netTotal = invoice ? Number(invoice.totalAmount).toFixed(2) : "—";
  const gatewayCharge = invoice ? Number(invoice.gatewayCharge) : 0;
  const gatewayChargeLabel = invoice?.chargeMode === "P"
    ? `Gateway charge (${Number(invoice.chargeValue)}%)`
    : "Gateway charge";
  const totalPayable = invoice ? Number(invoice.totalPayable).toFixed(2) : "—";

  return (
    <section className="dashboard-section">
      <Card className="surface-elevated overflow-hidden">
        <CardHeader>
          <CardTitle>Subscription Logs</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="overflow-x-auto">
              <Table className="text-sm">
                <TableHeader>
                  <TableRow className="border-b border-border/70">
                    <TableHead className="px-1 py-1 text-[11px] uppercase tracking-wider"><Skeleton className="h-3 w-20 rounded" /></TableHead>
                    <TableHead className="px-1 py-1 text-[11px] uppercase tracking-wider"><Skeleton className="h-3 w-16 rounded" /></TableHead>
                    <TableHead className="px-1 py-1 text-[11px] uppercase tracking-wider"><Skeleton className="h-3 w-14 rounded" /></TableHead>
                    <TableHead className="px-1 py-1 text-[11px] uppercase tracking-wider"><Skeleton className="h-3 w-12 rounded" /></TableHead>
                    <TableHead className="px-1 py-1 text-[11px] uppercase tracking-wider"><Skeleton className="h-3 w-20 rounded" /></TableHead>
                    <TableHead className="px-1 py-1 text-[11px] uppercase tracking-wider"><Skeleton className="h-3 w-16 rounded" /></TableHead>
                    <TableHead className="px-1 py-1 text-[11px] uppercase tracking-wider"><Skeleton className="ml-auto h-3 w-10 rounded" /></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...Array(5)].map((_, i) => (
                    <TableRow key={i} className="border-b border-border/40">
                      <TableCell className="px-1 py-1"><Skeleton className="h-4 w-32 rounded" /></TableCell>
                      <TableCell className="px-1 py-1"><Skeleton className="h-4 w-20 rounded" /></TableCell>
                      <TableCell className="px-1 py-1"><Skeleton className="h-4 w-16 rounded" /></TableCell>
                      <TableCell className="px-1 py-1"><Skeleton className="h-4 w-14 rounded" /></TableCell>
                      <TableCell className="px-1 py-1"><Skeleton className="h-4 w-24 rounded" /></TableCell>
                      <TableCell className="px-1 py-1"><Skeleton className="h-4 w-16 rounded" /></TableCell>
                      <TableCell className="px-1 py-1"><Skeleton className="ml-auto h-7 w-20 rounded" /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : isError || !result?.success || !result.meta ? (
            <div className="space-y-3 py-12 text-center" role="alert">
              <p className="text-sm text-destructive">Could not load subscription logs.</p>
              <Button variant="outline" onClick={() => void refetch()}>Retry</Button>
            </div>
          ) : (
            <>
              <DataTable
                columns={[
                  {
                    key: "company",
                    header: "Company",
                    render: (log) => (
                      <div>
                        <p className="font-medium">{log.subscription.user.ownerProfile?.companyName || "—"}</p>
                        <p className="text-xs text-muted-foreground">{log.subscription.user.ownerProfile?.bussinessEmail || "—"}</p>
                      </div>
                    ),
                  },
                  { key: "plan", header: "Current plan", render: (log) => log.subscription.plan.name },
                  { key: "action", header: "Action", render: (log) => label(log.action) },
                  {
                    key: "status",
                    header: "Status",
                    render: (log) => <Badge variant="secondary" className="h-6 px-2 text-[10px]">{label(log.status)}</Badge>,
                  },
                  { key: "createdAt", header: "Logged", render: (log) => formatDdMmmYyyy(log.createdAt) },
                  {
                    key: "paidAmount",
                    header: "Total paid",
                    render: (log) =>
                      log.invoice ? (
                        <span className="font-medium tabular-nums text-emerald-600">
                          ৳{Number(log.invoice.totalPaid).toLocaleString()}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      ),
                  },
                  {
                    key: "offer",
                    header: "Offer",
                    render: (log) => {
                      const offers = log.invoice?.offerApplications ?? [];
                      if (offers.length === 0) return <span className="text-muted-foreground">—</span>;
                      return (
                        <div className="flex flex-col gap-0.5">
                          {offers.map((offer) => (
                            <span key={offer.id} className="text-xs font-medium">
                              {offer.offerName}
                              {offer.offerCode ? <span className="ml-1 text-muted-foreground">({offer.offerCode})</span> : null}
                            </span>
                          ))}
                        </div>
                      );
                    },
                  },
                  {
                    key: "actions",
                    header: "",
                    render: (log) => (
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" variant="outline" className="h-7 px-2.5 text-xs" onClick={() => setSelectedLog(log)}>
                          <Eye className="mr-1 size-3.5" /> Details
                        </Button>
                        {log.invoice && (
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
                        )}
                      </div>
                    ),
                  },
                ]}
                data={result.data}
                minWidth={950}
                currentPage={pagination.page}
                totalPages={pagination.totalPages}
                pageSize={pagination.pageSize}
                totalItems={pagination.total}
                onPageChange={pagination.setPage}
                onPageSizeChange={pagination.setPageSize}
                emptyTitle="No subscription logs found"
                emptyDescription="Try adjusting the search."
              />
              {result.data.length === 0 && pagination.page > 1 && (
                <TablePagination
                  page={pagination.page}
                  totalPages={pagination.totalPages}
                  total={pagination.total}
                  pageSize={pagination.pageSize}
                  onPageChange={pagination.setPage}
                  onPageSizeChange={pagination.setPageSize}
                />
              )}
            </>
          )}
        </CardContent>
      </Card>
      <Dialog open={selectedLog !== null} onOpenChange={(open) => { if (!open) setSelectedLog(null); }}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Subscription log details</DialogTitle>
          </DialogHeader>
          {selectedLog && (
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <dt className="text-muted-foreground">Owner name</dt><dd>{selectedLog.subscription.user.name}</dd>
              <dt className="text-muted-foreground">Company</dt><dd>{selectedLog.subscription.user.ownerProfile?.companyName || "—"}</dd>
              <dt className="text-muted-foreground">Owner email</dt><dd className="break-all">{selectedLog.subscription.user.email || "—"}</dd>
              <dt className="text-muted-foreground">Phone</dt><dd>{selectedLog.subscription.user.ownerProfile?.contactNumber || selectedLog.subscription.user.phoneNumber || "—"}</dd>
              <dt className="text-muted-foreground">Current plan</dt><dd>{selectedLog.subscription.plan.name}</dd>
              <dt className="text-muted-foreground">Action</dt><dd>{label(selectedLog.action)}</dd>
              <dt className="text-muted-foreground">Status</dt><dd>{label(selectedLog.status)}</dd>
              <dt className="text-muted-foreground">Billing period</dt><dd>{label(selectedLog.period)}</dd>
              <dt className="text-muted-foreground">Duration</dt><dd>{formatDdMmmYyyy(selectedLog.startDate)} to {formatDdMmmYyyy(selectedLog.endDate)}</dd>

              <dt className="text-muted-foreground">Invoice</dt><dd>{selectedLog.invoice?.invoiceNumber || "No invoice"}</dd>
              <dt className="text-muted-foreground">Plan amount</dt><dd>৳{planAmount.toLocaleString()}</dd>
              <dt className={discountAmount > 0 ? "text-emerald-600" : "text-muted-foreground"}>Coupon discount</dt>
              <dd className={discountAmount > 0 ? "text-emerald-600" : "text-muted-foreground"}>
                {discountAmount > 0 ? `-৳${discountAmount.toLocaleString()}` : "৳0"}
              </dd>
              <dt className="text-muted-foreground">Net total</dt><dd>৳{netTotal}</dd>
              <dt className="text-amber-600">{gatewayChargeLabel}</dt><dd className="text-amber-600">৳{gatewayCharge.toLocaleString()}</dd>
              <dt className="font-semibold text-foreground">Total payable</dt><dd className="font-semibold text-foreground">৳{totalPayable}</dd>
              {selectedLog.invoice && (
                <>
                  <dt className="text-muted-foreground">Paid amount</dt><dd className="text-emerald-600">৳{Number(selectedLog.invoice.totalPaid).toLocaleString()}</dd>
                  <dt className="text-muted-foreground">Invoice status</dt><dd>{label(selectedLog.invoice.status)}</dd>
                </>
              )}
              {logOffers.length > 0 && (
                <>
                  <dt className="text-muted-foreground">Offer</dt>
                  <dd className="flex flex-col gap-1.5">
                    {logOffers.map((offer) => (
                      <div key={offer.id} className="text-xs">
                        <div className="font-medium text-foreground">
                          {offer.offerName}
                          {offer.offerCode ? <span className="ml-1 text-muted-foreground">({offer.offerCode})</span> : null}
                        </div>
                        <div className="text-muted-foreground">{offerDetailLabel(offer)}</div>
                        {offer.redeemedAt && <div className="text-[11px] text-muted-foreground">Redeemed: {formatDdMmmYyyy(offer.redeemedAt)}</div>}
                      </div>
                    ))}
                  </dd>
                </>
              )}
            </dl>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
