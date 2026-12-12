"use client";

import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/premium/Badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
  TableHead,
} from "@/components/ui/table";
import { DataTable } from "@/components/premium/DataTable";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SlotCountCell } from "@/components/bookings/SlotCountCell";
import {
  bookingSlots,
  bookingTurfNames,
} from "@/lib/booking-utils";
import { useSort } from "@/hooks/useSort";
import { usePagination } from "@/hooks/usePagination";
import { useSearch } from "@/context/SearchContext";
import { toast } from "sonner";
import { ArrowRight, Plus, Info } from "lucide-react";
import { formatDdMmmYyyy } from "@/lib/time-utils";
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import { getPaymentReceiptPreviewUrl } from "@/services/invoice.services";
import {
  confirmBookingAction,
  confirmBookingWithPaymentAction,
  addManualPaymentAction,
  type StoredBooking,
  type StoredPayment,
  type BookingStatusValue,
  type PaymentStatusValue,
} from "./_actions";
import BookingCofirmationDrawer from "./_components/BookingCofirmationDrawer";

const ALL = "ALL";

const BOOKING_STATUS_OPTIONS: { value: BookingStatusValue; label: string }[] = [
  { value: "PREBOOKED", label: "Pre-booked" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "CANCELLED", label: "Cancelled" },
];

const PAYMENT_STATUS_OPTIONS: { value: PaymentStatusValue; label: string }[] = [
  { value: "UNPAID", label: "Unpaid" },
  { value: "PARTIALLY_PAID", label: "Partially Paid" },
  { value: "PAID", label: "Paid" },
  { value: "PROCESSING", label: "Processing" },
];

const bookingStatusVariant: Record<BookingStatusValue, "success" | "warning" | "destructive"> = {
  PREBOOKED: "warning",
  CONFIRMED: "success",
  CANCELLED: "destructive",
};

const paymentStatusVariant: Record<
  PaymentStatusValue,
  "success" | "warning" | "destructive" | "outline"
> = {
  UNPAID: "warning",
  PENDING: "warning",
  PROCESSING: "warning",
  PARTIALLY_PAID: "warning",
  PARTIALLY_REFUNDED: "warning",
  PAID: "success",
  SUCCEEDED: "success",
  FAILED: "destructive",
  CANCELLED: "destructive",
  REFUNDED: "destructive",
};

function bookingStatusLabel(status: BookingStatusValue | null | undefined): string {
  if (!status) return "Unknown";
  return BOOKING_STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status;
}

function getPaymentStatusInfo(status: PaymentStatusValue | null | undefined) {
  if (!status) return { label: "Unknown", variant: "outline" as const };
  const variant = paymentStatusVariant[status] ?? "outline";

  return {
    label: PAYMENT_STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status,
    variant,
  };
}


export default function AdminBookingsPage() {
  const queryClient = useQueryClient();
  const { sortField, sortDirection, handleSort, getSortParams } = useSort("createdAt", "desc");
  const pagination = usePagination(10);
  const { registerHandler, unregisterHandler, setPlaceholder } = useSearch();

  const [bookingStatusFilter, setBookingStatusFilter] = useState<string>(ALL);
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>(ALL);
  const [search, setSearch] = useState("");
  const [turfDrawerOpen, setTurfDrawerOpen] = useState(false);

  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [offerDetailsBooking, setOfferDetailsBooking] = useState<StoredBooking | null>(null);
  const [paymentOption, setPaymentOption] = useState<"none" | "partial" | "full">("none");
  const [paymentAmount, setPaymentAmount] = useState<string>("");
  const [paymentReference, setPaymentReference] = useState<string>("");
  const [paymentNote, setPaymentNote] = useState<string>("");

  useEffect(() => {
    setPlaceholder("Search bookings...");
    const onSearch = (query: string) => {
      setSearch(query);
      pagination.resetPage();
    };
    registerHandler(onSearch);
    return () => unregisterHandler();
  }, [registerHandler, unregisterHandler, setPlaceholder, pagination]);

  // ----------------------------------------------------------------
  // Bookings list — direct httpClient pattern
  // ----------------------------------------------------------------
  const { data: bookingsData, isLoading: isLoadingBookings } = useQuery({
    queryKey: [
      "admin-bookings",
      search,
      sortField,
      sortDirection,
      pagination.page,
      pagination.pageSize,
      bookingStatusFilter,
      paymentStatusFilter,
    ],
    queryFn: async () => {
      const { sortBy, sortOrder } = getSortParams();
      const params: Record<string, unknown> = {
        search,
        sortBy,
        sortOrder,
        page: String(pagination.page),
        limit: String(pagination.pageSize),
      };
      if (bookingStatusFilter !== ALL) params.bookingStatus = bookingStatusFilter;
      if (paymentStatusFilter !== ALL) params.paymentStatus = paymentStatusFilter;

      const result = await httpClient.get<{
        data: StoredBooking[];
        meta: { page: number; limit: number; total: number; totalPages: number };
      }>(API_ENDPOINTS.marketplace.bookings, { params });

      return (
        result.data ?? {
          data: [],
          meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
        }
      );
    },
  });

  const { data: selectedBooking, isLoading: isLoadingDetails } = useQuery({
    queryKey: ["booking-details", selectedBookingId],
    queryFn: async () => {
      if (!selectedBookingId) return null;
      const result = await httpClient.get<StoredBooking>(
        `${API_ENDPOINTS.marketplace.bookings}/${selectedBookingId}`
      );
      return result.data ?? null;
    },
    enabled: !!selectedBookingId,
  });

  const invoice = selectedBooking?.invoice;

  const { data: turfsData } = useQuery({
    queryKey: ["admin-turfs"],
    queryFn: async () => {
      const result = await httpClient.get<any>(API_ENDPOINTS.marketplace.turfs);
      return result.data ?? [];
    },
  });
  const turfs = Array.isArray(turfsData) ? turfsData : turfsData?.data ?? [];

  const confirmWithPaymentMutation = useMutation({
    mutationFn: (vars: {
      bookingId: string;
      payload: { paymentAmount: number; paymentMethod: string; reference?: string; note?: string };
    }) => confirmBookingWithPaymentAction(vars.bookingId, vars.payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-bookings"] });
      void queryClient.invalidateQueries({ queryKey: ["booking-details"] });
      toast.success("Booking confirmed successfully");
      closeDrawer();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const confirmWithoutPaymentMutation = useMutation({
    mutationFn: (bookingId: string) => confirmBookingAction(bookingId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-bookings"] });
      void queryClient.invalidateQueries({ queryKey: ["booking-details"] });
      toast.success("Booking confirmed");
      closeDrawer();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const addPaymentMutation = useMutation({
    mutationFn: (vars: { bookingId: string; amount: number; reference?: string; note?: string }) =>
      addManualPaymentAction(vars.bookingId, {
        amount: vars.amount,
        method: "CASH",
        reference: vars.reference,
        note: vars.note,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-bookings"] });
      void queryClient.invalidateQueries({ queryKey: ["booking-details"] });
      toast.success("Payment recorded successfully");
      resetPaymentForm();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const isMutating =
    confirmWithPaymentMutation.isPending ||
    confirmWithoutPaymentMutation.isPending ||
    addPaymentMutation.isPending;

  const bookings: StoredBooking[] = bookingsData?.data ?? [];
  const meta = bookingsData?.meta;

  const openDrawer = (booking: StoredBooking) => {
    setSelectedBookingId(booking.id);
    resetPaymentForm();
  };

  const closeDrawer = () => {
    setSelectedBookingId(null);
    resetPaymentForm();
  };

  const resetPaymentForm = () => {
    setPaymentOption("none");
    setPaymentAmount("");
    setPaymentReference("");
    setPaymentNote("");
  };

  const hasInvoice = !!invoice;
  const totalAmount = Number(selectedBooking?.totalAmount ?? 0);
  const paidAmount = Number(invoice?.paidAmount ?? 0);
  const remainingAmount = totalAmount - paidAmount;
  const isConfirmed = selectedBooking?.status === "CONFIRMED";
  const isPrebooked = selectedBooking?.status === "PREBOOKED";
  const isCancelled = selectedBooking?.status === "CANCELLED";

  const isFullyPaid =
    hasInvoice &&
    (Boolean(invoice?.isFullPaid) ||
      remainingAmount <= 0 ||
      selectedBooking?.paymentStatus === "PAID" ||
      selectedBooking?.paymentStatus === "SUCCEEDED");

  const canCollectPayment = isCancelled
    ? false
    : isPrebooked
      ? !hasInvoice
      : !isFullyPaid;
  const paymentDue = isPrebooked ? totalAmount : remainingAmount;

  const partialAmount = Number(paymentAmount) || 0;
  const isPartialInvalid = paymentOption === "partial" && partialAmount <= 0;
  const isPartialOverMax = paymentOption === "partial" && partialAmount > paymentDue;

  const handleConfirm = async () => {
    if (!selectedBooking) return;
    if (isMutating) return;
    const bookingId = selectedBooking.id;

    const openReceipt80mm = async (paymentId: string) => {
      try {
        const receipt = await getPaymentReceiptPreviewUrl(paymentId, "80mm");
        if (receipt.success && receipt.data) {
          window.open(receipt.data.url, "_blank");
        } else {
          toast.error(receipt.message || "Failed to load receipt");
        }
      } catch {
        toast.error("Failed to open receipt");
      }
    };

    try {
      if (!isPrebooked) {
        if (paymentOption === "none") return;
        const amount = paymentOption === "full" ? paymentDue : Number(paymentAmount) || 0;
        if (amount <= 0) return toast.error("Payment amount must be greater than 0");
        if (amount > paymentDue)
          return toast.error(
            `Payment amount cannot exceed the outstanding balance of ৳${paymentDue.toLocaleString()}`
          );
        const result = await addPaymentMutation.mutateAsync({
          bookingId,
          amount,
          reference: paymentReference,
          note: paymentNote,
        });
        if (result.success && result.data) {
          const payment = result.data as StoredPayment;
          await openReceipt80mm(payment.id);
        }
        return;
      }

      if (paymentOption === "none") {
        await confirmWithoutPaymentMutation.mutateAsync(bookingId);
        return;
      } else {
        const amount = paymentOption === "full" ? totalAmount : Number(paymentAmount) || 0;
        if (amount <= 0) return toast.error("Payment amount must be greater than 0");
        if (amount > totalAmount)
          return toast.error(
            `Payment amount cannot exceed total amount of ৳${totalAmount.toLocaleString()}`
          );
        await confirmWithPaymentMutation.mutateAsync({
          bookingId,
          payload: {
            paymentAmount: amount,
            paymentMethod: "CASH",
            reference: paymentReference,
            note: paymentNote,
          },
        });
        const bookingResult = await httpClient.get<StoredBooking>(
          `${API_ENDPOINTS.marketplace.bookings}/${bookingId}`
        );
        const payments = bookingResult.data?.invoice?.payments ?? [];
        const latestPayment = payments[payments.length - 1];
        if (latestPayment?.id) {
          await openReceipt80mm(latestPayment.id);
        }
      }
    } catch {
      /* handled by onError */
    }
  };

  return (
    <section className="dashboard-section">
      <Card className="surface-elevated">
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <CardTitle className="text-sm">All Bookings</CardTitle>
            </div>
      
          </div>
        </CardHeader>

        <CardContent>
          {isLoadingBookings ? (
            <div className="overflow-x-auto border rounded-xl bg-card">
              <Table>
                <TableHeader className="bg-muted/40 border-b border-border">
                  <TableRow className="hover:bg-transparent border-b border-border">
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-12 rounded" />
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-8 rounded" />
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-10 rounded" />
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-14 rounded" />
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-10 rounded" />
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border">
                      <Skeleton className="h-3 w-6 rounded" />
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...Array(5)].map((_, i) => (
                    <TableRow key={i} className="border-b border-border">
                      <TableCell className="py-3.5">
                        <Skeleton className="h-8 w-8 rounded-full" />
                      </TableCell>
                      <TableCell className="py-3.5">
                        <Skeleton className="h-4 w-40 rounded" />
                      </TableCell>
                      <TableCell className="py-3.5">
                        <Skeleton className="h-4 w-24 rounded" />
                      </TableCell>
                      <TableCell className="py-3.5">
                        <Skeleton className="h-4 w-20 rounded" />
                      </TableCell>
                      <TableCell className="py-3.5">
                        <Skeleton className="h-4 w-20 rounded" />
                      </TableCell>
                      <TableCell className="py-3.5">
                        <Skeleton className="h-4 w-20 rounded" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <DataTable
              columns={[
                {
                  key: "bookingNumber",
                  header: "Booking No.",
                  sortable: true,
                  render: (row) => {
                    return (
                      <div>
                        <p className="font-medium">#{row.bookingNumber}</p>
                      </div>
                    );
                  },
                },
                {
                  key: "slot.turf.name",
                  header: "Turf",
                  sortable: true,
                  render: (row) => {
                    const names = bookingTurfNames(bookingSlots(row));
                    if (!names.length) return <span className="text-muted-foreground">—</span>;
                    return (
                      <p className="max-w-[160px] truncate" title={names.join(", ")}>
                        {names.join(", ")}
                      </p>
                    );
                  },
                },
                {
                  key: "slot",
                  header: "Slots",
                  render: (row) => {
                    const slots = bookingSlots(row);
                    if (!slots.length) return <p className="text-muted-foreground">—</p>;
                    return <SlotCountCell slots={slots} />;
                  },
                },
                {
                  key: "customerName",
                  header: "Customer",
                  render: (row) => {
                    const name = row.customerName?.trim();
                    return name ? (
                      <p className="truncate font-medium" title={name}>
                        {name}
                      </p>
                    ) : (
                      <span className="text-muted-foreground">Guest</span>
                    );
                  },
                },
                {
                  key: "customerPhone",
                  header: "Phone",
                  render: (row) => {
                    const phone = row.customerPhone?.trim() || row.mobile?.trim();
                    return phone ? (
                      <p className="truncate text-muted-foreground" title={phone}>
                        {phone}
                      </p>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    );
                  },
                },
                {
                  key: "status",
                  header: "Status",
                  sortable: true,
                  render: (row) => (
                    <Badge variant={row.status ? bookingStatusVariant[row.status as BookingStatusValue] : "outline"}
                      size="sm"
                    >
                      {bookingStatusLabel(row.status)}
                    </Badge>
                  ),
                },
                {
                  key: "totalAmount",
                  header: "Total",
                  sortable: true,
                  render: (row) => (
                    <p className="font-medium">৳ {Number(row.totalAmount).toLocaleString()}</p>
                  ),
                },
                {
                  key: "offer",
                  header: "Offer",
                  render: (row) => {
                    const applied =
                      Boolean(row.offer) ||
                      (row.offerRewards?.length ?? 0) > 0;
                    if (!applied) return <span className="text-muted-foreground">—</span>;
                    return (
                      <button
                        type="button"
                        onClick={() => setOfferDetailsBooking(row)}
                        className="inline-flex items-center gap-1.5 rounded-md text-sm text-emerald-700 transition-colors hover:text-emerald-800"
                        aria-label="View applied offer details"
                      >
                        <Badge variant="outline" size="sm" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                          Applied
                        </Badge>
                        <Info className="size-4" />
                      </button>
                    );
                  },
                },
                {
                  key: "paymentStatus",
                  header: "Payment",
                  sortable: true,
                  render: (row) => {
                    const { label, variant } = getPaymentStatusInfo(row.paymentStatus);
                    return (
                      <div className="flex items-center gap-1.5">
                        <Badge variant={variant} size="sm">
                          {label}
                        </Badge>
                      </div>
                    );
                  },
                },
                {
                  key: "actions",
                  header: "Actions",
                  render: (row) => {
                    if (row.status === "CANCELLED") return null;
                    const isFullyPaid =
                      row.invoice?.isFullPaid ||
                      row.paymentStatus === "PAID" ||
                      row.paymentStatus === "SUCCEEDED" ||
                      (Number(row.totalAmount) - Number(row.invoice?.paidAmount ?? 0)) <= 0;
                    if (isFullyPaid) return null;
                    if (row.status === "PREBOOKED") {
                      return (
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => openDrawer(row)}
                          className="h-8 whitespace-nowrap rounded-lg bg-gradient-to-r from-primary to-primary-glow text-xs font-semibold text-primary-foreground shadow-none hover:brightness-110"
                        >
                          <ArrowRight className="mr-1.5 size-3.5" />
                          Confirm
                        </Button>
                      );
                    }
                    return (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openDrawer(row)}
                        className="h-8 whitespace-nowrap rounded-lg border-primary/40 text-xs font-semibold text-primary hover:border-primary hover:bg-primary/10"
                        title="Collect Payment"
                      >
                        <ArrowRight className="mr-1.5 size-3.5" />
                        Collect Payment
                      </Button>
                    );
                  },
                },
              ]}
              data={bookings}
              minWidth={1120}
              sortKey={sortField}
              sortDirection={sortDirection}
              onSort={handleSort}
              currentPage={pagination.page}
              totalPages={meta?.totalPages ?? 0}
              pageSize={pagination.pageSize}
              totalItems={meta?.total ?? 0}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
              emptyTitle="No bookings found"
              emptyDescription={
                search
                  ? "Try adjusting your search."
                  : "Bookings will appear here when customers reserve slots."
              }
            />
          )}
        </CardContent>
      </Card>

      <BookingCofirmationDrawer
        open={!!selectedBookingId && !!selectedBooking}
        onClose={closeDrawer}
        selectedBooking={selectedBooking ?? null}
        isLoadingDetails={isLoadingDetails}
        isMutating={isMutating}
        paymentOption={paymentOption}
        setPaymentOption={setPaymentOption}
        paymentAmount={paymentAmount}
        setPaymentAmount={setPaymentAmount}
        paymentReference={paymentReference}
        setPaymentReference={setPaymentReference}
        paymentNote={paymentNote}
        setPaymentNote={setPaymentNote}
        isPartialInvalid={isPartialInvalid}
        isPartialOverMax={isPartialOverMax}
        canCollectPayment={canCollectPayment}
        paymentDue={paymentDue}
        totalAmount={totalAmount}
        paidAmount={paidAmount}
        remainingAmount={remainingAmount}
        isPrebooked={isPrebooked}
        isConfirmed={isConfirmed}
        isCancelled={isCancelled}
        isFullyPaid={isFullyPaid}
        hasInvoice={hasInvoice}
        onConfirm={handleConfirm}
      />

      <Dialog open={!!offerDetailsBooking} onOpenChange={(open) => !open && setOfferDetailsBooking(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-lg">Applied Offer Details</DialogTitle>
            <DialogDescription>
              {offerDetailsBooking
                ? `Booking ${offerDetailsBooking.bookingNumber}`
                : "Applied offer information"}
            </DialogDescription>
          </DialogHeader>

          {offerDetailsBooking && (
            <div className="space-y-3">
              {offerDetailsBooking.offer && (
                (() => {
                  const offer = offerDetailsBooking.offer;
                  return (
                    <div className="overflow-hidden rounded-xl border border-border bg-card">
                      <div className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-3">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Coupon Offer</p>
                          <p className="mt-0.5 font-semibold text-foreground">{offer.name}</p>
                        </div>
                        <Badge size="sm" variant="success">Applied</Badge>
                      </div>
                      <div className="p-4">
                        {offer.description && (
                          <p className="mb-3 text-xs leading-relaxed text-muted-foreground">{offer.description}</p>
                        )}
                        <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                          <div><span className="text-muted-foreground">Offer code</span><p className="font-mono font-semibold">{offer.code ?? "No code"}</p></div>
                          <div><span className="text-muted-foreground">Benefit</span><p className="font-semibold">{offer.benefitType}</p></div>
                          <div>
                            <span className="text-muted-foreground">Declared by</span>
                            <p className="font-semibold">{offer.declaredBy === "SUPER_ADMIN" ? "System Administrator" : "Turf Owner"}</p>
                          </div>
                          {offer.discountType && (
                            <div>
                              <span className="text-muted-foreground">Discount value</span>
                              <p className="font-semibold text-emerald-700">
                                {offer.discountType === "PERCENTAGE"
                                  ? `${Number(offer.discountValue)}%`
                                  : `৳${Number(offer.discountValue)}`}
                              </p>
                            </div>
                          )}
                          {offer.eligibilityType && <div><span className="text-muted-foreground">Eligibility</span><p className="font-semibold">{offer.eligibilityType.replaceAll("_", " ")}</p></div>}
                          {offer.minimumBookings && <div><span className="text-muted-foreground">Minimum slots</span><p className="font-semibold">{offer.minimumBookings}</p></div>}
                          {offer.campaignStarts && <div><span className="text-muted-foreground">Campaign starts</span><p className="font-semibold">{formatDdMmmYyyy(offer.campaignStarts)}</p></div>}
                          {offer.campaignEnds && <div><span className="text-muted-foreground">Campaign ends</span><p className="font-semibold">{formatDdMmmYyyy(offer.campaignEnds)}</p></div>}
                          {offer.couponApplicableDateFrom && <div><span className="text-muted-foreground">Applicable from</span><p className="font-semibold">{formatDdMmmYyyy(offer.couponApplicableDateFrom)}</p></div>}
                          {offer.couponApplicableDateTo && <div><span className="text-muted-foreground">Applicable to</span><p className="font-semibold">{formatDdMmmYyyy(offer.couponApplicableDateTo)}</p></div>}
                        </div>
                      </div>
                    </div>
                  );
                })()
              )}

              {offerDetailsBooking.offerRewards?.map((reward) => (
                <div key={reward.id} className="overflow-hidden rounded-xl border border-border bg-card">
                  <div className="flex items-center justify-between border-b border-border bg-emerald-50/60 px-4 py-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                        {reward.benefitType === "GIFT" ? "Gift Reward" : "Free Slot Reward"}
                      </p>
                      <p className="mt-0.5 font-semibold text-foreground">{reward.offer.name}</p>
                    </div>
                    <Badge
                      size="sm"
                      variant={reward.status === "CANCELLED" ? "destructive" : reward.status === "FULFILLED" ? "success" : "warning"}
                    >
                      {reward.status}
                    </Badge>
                  </div>
                  <div className="p-4">
                    {reward.offer.description && (
                      <p className="mb-3 text-xs leading-relaxed text-muted-foreground">{reward.offer.description}</p>
                    )}
                    <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                      <div>
                        <span className="text-muted-foreground">Declared by</span>
                        <p className="font-semibold">
                          {reward.offer.declaredBy === "SUPER_ADMIN"
                            ? "System Administrator"
                            : reward.offer.declaredBy === "OWNER"
                              ? "Turf Owner"
                              : "—"}
                        </p>
                      </div>
                      {reward.benefitType === "GIFT" ? (
                        <>
                          <div><span className="text-muted-foreground">Gift item</span><p className="font-semibold">{reward.giftName ?? "—"}</p></div>
                          <div><span className="text-muted-foreground">Quantity</span><p className="font-semibold">{reward.giftQuantity ?? reward.quantity}</p></div>
                        </>
                      ) : (
                        <>
                          <div><span className="text-muted-foreground">Free slots earned</span><p className="font-semibold">{reward.quantity}</p></div>
                          <div><span className="text-muted-foreground">Month</span><p className="font-semibold">{reward.monthKey}</p></div>
                        </>
                      )}
                      {reward.offer.minimumBookings && (
                        <div><span className="text-muted-foreground">Minimum slots</span><p className="font-semibold">{reward.offer.minimumBookings}</p></div>
                      )}
                      {reward.offer.campaignStarts && (
                        <div><span className="text-muted-foreground">Campaign starts</span><p className="font-semibold">{formatDdMmmYyyy(reward.offer.campaignStarts)}</p></div>
                      )}
                      {reward.offer.campaignEnds && (
                        <div><span className="text-muted-foreground">Campaign ends</span><p className="font-semibold">{formatDdMmmYyyy(reward.offer.campaignEnds)}</p></div>
                      )}
                      {reward.offer.couponApplicableDateFrom && (
                        <div><span className="text-muted-foreground">Applicable from</span><p className="font-semibold">{formatDdMmmYyyy(reward.offer.couponApplicableDateFrom)}</p></div>
                      )}
                      {reward.offer.couponApplicableDateTo && (
                        <div><span className="text-muted-foreground">Applicable to</span><p className="font-semibold">{formatDdMmmYyyy(reward.offer.couponApplicableDateTo)}</p></div>
                      )}
                      <div><span className="text-muted-foreground">Reward status</span><p className="font-semibold">{reward.status}</p></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

    </section>
  );
}
