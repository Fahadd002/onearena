"use client";

import { useMemo, useState, useEffect } from "react";
import {
  UserPlus, Loader2, CalendarDays, Wallet, UserIcon,
  Sparkles, CreditCard, Hash, Banknote, ChevronRight,
  Phone, MessageSquare, Copy,
  Mail, Check, UserSearch, KeyRound, RefreshCw, ArrowUp,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import {
  type AdminBookingPayload,
  type CreatedBooking,
  createBookingByAdminAction,
  createUserByAdminAction,
} from "./_actions";
import { startOfToday, addDays, startOfISODate, resolveDateOption, focusOf, ALL_DAYS } from "@/lib/turfs/dateRanges";
import { ymd, formatPrice, timeLabel, DAY_FULL, MONTH_FULL } from "@/lib/slotsUtils";
import { DatePicker } from "@/components/ui/date-picker";
import { TimeBuckets } from "@/components/turfs/TimeBuckets";
import { TurfDateColumn } from "@/components/turfs/TurfDateColumn";
import { TurfEmptyState } from "@/components/turfs/TurfEmptyState";
import { AdminTurfSlots } from "./_components/AdminTurfSlots";
import { visibleSlotsOf as adminVisibleSlotsOf, type SlotStatusFilter } from "@/lib/turfs/slotHelpers";
import { fetchTurfById } from "@/lib/turfs/api";
import { validateBangladeshiMobile } from "@/lib/validators";
import type { Turf, TurfSlot } from "@/types/turf.type";
import type { Bucket } from "@/lib/slotsUtils";
import { useIsMounted } from "@/hooks/useIsMounted";
import { useSidebar } from "@/context/SidebarContext";
import { useSearch } from "@/context/SearchContext";
import { useSearchVisibility } from "@/context/SearchVisibilityContext";

interface UserSearchResult { id: string; name: string; email: string | null; phoneNumber: string | null; }
interface SelectedUser { id: string; name: string; phoneNumber?: string | null; email?: string | null; }
interface PickedSlot { id: string; turfId: string; turfName: string; startMinute: number; endMinute: number; price: number; date: string; }

interface CalendarTurf {
  id: string;
  name: string;
  allowAdvancePayment?: boolean;
  advancePaymentAmount?: number;
  paymentPhoneNumbers?: { method: string; number: string }[];
  slots?: TurfSlot[];
}

const paymentOptions = [
  { id: "BKASH", name: "bKash", icon: "/marchent-icon/bKash.svg" },
  { id: "NAGAD", name: "Nagad", icon: "/marchent-icon/nagad.svg" },
  { id: "ROKET", name: "Rocket", icon: "/marchent-icon/rocket.svg" },
] as const;

const ADVANCE_PER_SLOT = 500;

/** Status chips the admin can use to narrow the slot list. */
const STATUS_FILTERS: { key: SlotStatusFilter; label: string; dot: string }[] = [
  { key: "all", label: "All", dot: "" },
  { key: "AVAILABLE", label: "Available", dot: "bg-emerald-500" },
  { key: "WAITLIST", label: "Waitlist", dot: "bg-amber-500" },
  { key: "BOOKED", label: "Booked", dot: "bg-destructive" },
];

export default function BookSlotPageClient({ todayISO }: { todayISO?: string }) {
  const queryClient = useQueryClient();
  const mounted = useIsMounted();
  const today = useMemo(() => new Date(todayISO ?? ymd(startOfToday())), [todayISO]);

  // Customer search is driven by the global header search (SearchContext).
  const { query, setQuery, setPlaceholder } = useSearch();
  const { setSearchVisible } = useSearchVisibility();
  const trimmedSearch = query.trim();

  useEffect(() => {
    setSearchVisible(true);
    return () => setSearchVisible(false);
  }, [setSearchVisible]);

  // Sidebar state lets floating buttons clear the fixed left sidebar.
  const { isExpanded, isHovered } = useSidebar();
  const upButtonLeft = isExpanded || isHovered ? "lg:left-[256px]" : "lg:left-[106px]";
  // Anchor the customer results dropdown under the global header search bar.
  const searchPanelLeft = isExpanded || isHovered ? "lg:left-[316px]" : "lg:left-[166px]";

  // Show the scroll-to-top button only after the user scrolls down a bit.
  const [showScrollTop, setShowScrollTop] = useState(false);
  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 320);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const [selectedUser, setSelectedUser] = useState<SelectedUser | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newUser, setNewUser] = useState({ name: "", phoneNumber: "" });
  const [newUserPhoneError, setNewUserPhoneError] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [createdCredentials, setCreatedCredentials] = useState<{ name: string; phoneNumber: string | null; password: string } | null>(null);
  const [credentialsCopied, setCredentialsCopied] = useState(false);

  const [dateFrom, setDateFrom] = useState<Date>(today);
  const [dateTo, setDateTo] = useState<Date>(addDays(today, ALL_DAYS - 1));
  const [dateOptionKey, setDateOptionKey] = useState("all");
  const [date, setDate] = useState<Date | null>(null);
  const [bucket, setBucket] = useState<Bucket>("all");
  const [status, setStatus] = useState<SlotStatusFilter>("all");
  const [picked, setPicked] = useState<PickedSlot[]>([]);

  // Left deck (same as the landing page): preset chips + date strip drive the range.
  // The strip only shows the days inside the From → To window, and the highlighted
  // day is clamped into that window so it never points outside the range.
  const stripRange = useMemo(() => ({ start: dateFrom, end: dateTo }), [dateFrom, dateTo]);
  // No day is highlighted until the user picks one; if a picked day falls outside
  // the From → To window, fall back to the range start.
  const stripValue =
    date && (ymd(date) < ymd(dateFrom) || ymd(date) > ymd(dateTo)) ? dateFrom : date;
  const selectDateOption = (key: string) => {
    const opt = resolveDateOption(key, today);
    setDateOptionKey(key);
    setDate(focusOf(opt));
    setDateFrom(opt.start);
    setDateTo(opt.end);
  };

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [discount, setDiscount] = useState("0");
  const [advanceEnabled, setAdvanceEnabled] = useState(false);
  const [advanceMethod, setAdvanceMethod] = useState<string>("");
  const [advanceAmount, setAdvanceAmount] = useState<string>("");
  const [senderMobile, setSenderMobile] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [advanceError, setAdvanceError] = useState<string | null>(null);

  useEffect(() => {
    setPlaceholder("Search customer by phone, name or email...");
  }, [setPlaceholder]);

  const { data: calendarTurfs, isPending: slotsLoading } = useQuery<CalendarTurf[]>({
    queryKey: ["admin-slots-calendar"],
    queryFn: async () => {
      const res = await httpClient.get<{ data: CalendarTurf[]; meta: { from: string; to: string; totalTurfs: number } }>(
        API_ENDPOINTS.marketplace.turfSlotsCalendar,
        { params: { from: ymd(today), to: ymd(addDays(today, ALL_DAYS - 1)) } },
      );
      return res.data?.data ?? [];
    },
    staleTime: 60_000,
  });
  const turfs = useMemo<Turf[]>(
    () => (Array.isArray(calendarTurfs) ? (calendarTurfs as unknown as Turf[]) : []),
    [calendarTurfs],
  );

  // Group every turf's slots by date (within the selected from → to range).
  const groups = useMemo(() => {
    const fromKey = ymd(dateFrom);
    const toKey = ymd(dateTo);
    return turfs
      .map((turf) => {
        const byDate = new Map<string, TurfSlot[]>();
        for (const s of turf.slots ?? []) {
          if (!s?.slotDate) continue;
          const key = ymd(new Date(s.slotDate));
          const arr = byDate.get(key) ?? [];
          arr.push(s);
          byDate.set(key, arr);
        }
        const dates = Array.from(byDate.keys())
          .filter((key) => adminVisibleSlotsOf(turf, startOfISODate(key), bucket, mounted, status).length > 0)
          .filter((key) => key >= fromKey && key <= toKey)
          .sort();
        return { turf, dates };
      })
      .filter((g) => g.dates.length > 0);
  }, [turfs, bucket, mounted, dateFrom, dateTo, status]);

  const pickedTurfId = picked[0]?.turfId ?? null;
  const { data: pickedTurf } = useQuery({
    queryKey: ["turf-payment-info", pickedTurfId],
    queryFn: () => fetchTurfById(pickedTurfId!),
    enabled: !!pickedTurfId,
  });
  const mobilePaymentNumbers = pickedTurf?.allowAdvancePayment ? pickedTurf.paymentPhoneNumbers ?? [] : [];
  const canPayAdvanceMobile = mobilePaymentNumbers.length > 0;

  const { data: searchResults, isFetching: searching } = useQuery<UserSearchResult[]>({
    queryKey: ["admin-user-search", trimmedSearch],
    queryFn: async () => {
      if (trimmedSearch.length < 3) return [];
      const res = await httpClient.get<UserSearchResult[]>(API_ENDPOINTS.marketplace.usersSearch, { params: { q: trimmedSearch } });
      return res.data ?? [];
    },
    enabled: !selectedUser && trimmedSearch.length >= 3,
    staleTime: 0,
  });

  const createUserMutation = useMutation({
    mutationFn: () => createUserByAdminAction({ name: newUser.name, phoneNumber: newUser.phoneNumber }),
    onSuccess: (data: any) => {
      if (!data.success) { toast.error(data.message || "Failed to create user"); return; }
      const u = data.data;
      const password = u?.tempPassword ?? null;
      setTempPassword(password);
      if (password) {
        setCredentialsCopied(false);
        setCreatedCredentials({ name: u.name, phoneNumber: u.phoneNumber ?? null, password });
      }
      toast.success("User created");
      setSelectedUser({ id: u.id, name: u.name, phoneNumber: u.phoneNumber, email: u.email });
      setShowCreateForm(false);
      setQuery("");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to create user"),
  });

  const bookingMutation = useMutation({
    mutationFn: async () => {
      const payload: AdminBookingPayload = {
        userId: selectedUser!.id,
        slotIds: picked.map((p) => p.id),
        discountAmount: Number(discount) || 0,
      };
      const adv = buildAdvancePayload();
      if (adv) payload.advancePayment = adv;
      return createBookingByAdminAction(payload);
    },
    onSuccess: (data) => {
      if (!data.success) { toast.error(data.message || "Failed to create booking"); return; }
      const booking = (data as any).data as CreatedBooking;
      toast.success(`Booking ${booking?.bookingNumber ?? ""} created`);
      queryClient.invalidateQueries({ queryKey: ["admin-bookings"] });
      setConfirmOpen(false);
      reset();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to create booking"),
  });

  const baseTotal = picked.reduce((sum, p) => sum + p.price, 0);
  const discountValue = Math.max(0, Math.min(Number(discount) || 0, baseTotal));
  const grandTotal = baseTotal - discountValue;
  const perSlotAdvance = pickedTurf?.allowAdvancePayment
    ? Number(pickedTurf.advancePaymentAmount) || ADVANCE_PER_SLOT
    : ADVANCE_PER_SLOT;
  const suggestedAdvanceTotal = Math.min(perSlotAdvance * picked.length, grandTotal);
  const effectiveMethod = advanceMethod || pickDefaultPaymentMethod();
  const isCash = effectiveMethod === "CASH";
  const paymentAmount = Math.max(0, Math.min(Number(advanceAmount) || 0, grandTotal));

  function buildAdvancePayload() {
    if (!advanceEnabled) return null;
    if (paymentAmount <= 0) return null;
    const sender = senderMobile.replace(/[\s-]/g, "");
    const txn = transactionId.trim();
    if (!isCash) {
      if (validateBangladeshiMobile(sender)) return null;
      if (txn.length < 4 || txn.length > 64) return null;
    }
    return { method: effectiveMethod, amount: paymentAmount, senderMobile: isCash ? "" : sender, transactionId: isCash ? "" : txn, reference: reference.trim() || undefined, note: note.trim() || undefined };
  }

  const advance = useMemo(() => {
    if (!advanceEnabled) return null;
    const sender = senderMobile.replace(/[\s-]/g, "");
    const txn = transactionId.trim();
    let err: string | null = null;
    if (paymentAmount <= 0) err = "Amount received must be greater than 0";
    else if (paymentAmount > grandTotal) err = "Amount cannot exceed booking total";
    else if (!isCash) {
      if (validateBangladeshiMobile(sender)) err = validateBangladeshiMobile(sender) as string;
      else if (txn.length < 4 || txn.length > 64) err = "Enter a valid transaction number";
    }
    setAdvanceError(err);
    if (err) return null;
    return { method: effectiveMethod, senderMobile: isCash ? "" : sender, transactionId: isCash ? "" : txn, reference: reference.trim() || null, note: note.trim() || null, amount: paymentAmount };
  }, [advanceEnabled, effectiveMethod, isCash, senderMobile, transactionId, reference, note, paymentAmount, grandTotal]);

  function handleSelectUser(u: SelectedUser) {
    setSelectedUser(u);
    setQuery("");
    setShowCreateForm(false);
  }

  function handleChangeUser() {
    setSelectedUser(null);
    setQuery("");
    setShowCreateForm(false);
    setTempPassword(null);
    setPicked([]);
    setAdvanceEnabled(false);
  }

  function openCreateCustomer() {
    setNewUser({ name: "", phoneNumber: "" });
    setNewUserPhoneError(null);
    setTempPassword(null);
    setShowCreateForm(true);
    setQuery("");
  }

  function cancelCreateCustomer() {
    setShowCreateForm(false);
    setTempPassword(null);
    setQuery("");
  }

  function copyTempPassword() {
    if (!tempPassword) return;
    try {
      navigator.clipboard.writeText(tempPassword);
      toast.success("Password copied");
    } catch {
      toast.error("Copy failed");
    }
  }

  const toggleSlot = (s: PickedSlot) => {
    setPicked((prev) => {
      const idx = prev.findIndex((p) => p.id === s.id);
      if (idx >= 0) { const next = [...prev]; next.splice(idx, 1); return next; }
      return [...prev, s];
    });
  };

  const reset = () => {
    setSelectedUser(null);
    setQuery("");
    setShowCreateForm(false);
    setNewUser({ name: "", phoneNumber: "" });
    setNewUserPhoneError(null);
    setTempPassword(null);
    setCreatedCredentials(null);
    setCredentialsCopied(false);
    setPicked([]);
    setConfirmOpen(false);
    setDiscount("0");
    setAdvanceEnabled(false);
    setAdvanceMethod("");
    setAdvanceAmount("");
    setSenderMobile("");
    setTransactionId("");
    setReference("");
    setNote("");
    setAdvanceError(null);
    setDateFrom(today);
    setDateTo(addDays(today, ALL_DAYS - 1));
    setDateOptionKey("all");
    setDate(null);
    setBucket("all");
    setStatus("all");
  };

  const handleToggleAdvance = () => {
    const next = !advanceEnabled;
    setAdvanceEnabled(next);
    if (next) {
      setAdvanceError(null);
      setAdvanceMethod(pickDefaultPaymentMethod());
      setAdvanceAmount(String(suggestedAdvanceTotal || grandTotal));
    } else {
      setAdvanceMethod("");
      setAdvanceAmount("");
      setSenderMobile("");
      setTransactionId("");
      setReference("");
      setNote("");
      setAdvanceError(null);
    }
  };

  function pickDefaultPaymentMethod(): string {
    if (canPayAdvanceMobile) {
      const bkash = mobilePaymentNumbers.find((p) => p.method === "BKASH");
      if (bkash) return bkash.method;
      return mobilePaymentNumbers[0]?.method ?? "CASH";
    }
    return "BKASH";
  }

  function paymentMethodLabel(method: string): string {
    const match = paymentOptions.find((p) => p.id === method);
    if (match) return match.name;
    const fromTurf = mobilePaymentNumbers.find((p) => p.method === method);
    return fromTurf?.method ?? method;
  }

  const handleSelectPaymentMethod = (method: string, e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setAdvanceMethod(method);
  };

  const canReview = Boolean(selectedUser) && picked.length > 0;

  return (
    <>
      <div className="min-h-screen bg-background relative pb-24">
        {/* Title */}
        <div className="mx-auto max-w-7xl px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary-glow text-primary-foreground shadow-glow">
                <CalendarDays className="size-4" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold leading-tight text-foreground">Book Slot</h2>
                <p className="truncate text-[11px] leading-tight text-muted-foreground">Create a booking for a customer</p>
              </div>
            </div>
            {!selectedUser && (
              <>
                <span className="hidden shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground sm:inline-flex">
                  <UserSearch className="size-4 text-primary" />
                  Search customer by phone, name or email in the search bar above (at least 3 characters)
                </span>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground sm:hidden">
                  <UserSearch className="size-4 text-primary" />
                  Tap the search icon above and type at least 3 characters
                </span>
              </>
            )}
          </div>
        </div>

        {/* Sticky selected customer bar — stays visible below the global AppHeader while scrolling */}
        {selectedUser && (
          <div className="sticky top-16 z-10 border-b border-border bg-background/90 backdrop-blur-md">
            <div className="mx-auto max-w-7xl px-4 py-2">
              <div className="flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
                <div className="relative shrink-0">
                  <Avatar className="size-9 ring-2 ring-primary/20">
                    <AvatarFallback className={`bg-gradient-to-br ${avatarGradient(selectedUser.id || selectedUser.name)} text-xs font-bold text-primary-foreground`}>{initials(selectedUser.name)}</AvatarFallback>
                  </Avatar>
                  <span className="absolute -bottom-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground">
                    <Check className="size-2.5" />
                  </span>
                </div>

                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="min-w-0 max-w-[12rem] truncate text-sm font-bold text-foreground sm:max-w-[16rem]">{selectedUser.name}</span>
                  <span className="hidden h-4 w-px bg-border sm:block" />
                  {selectedUser.phoneNumber && (
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Phone className="size-3 shrink-0 text-primary/70" />
                      {selectedUser.phoneNumber}
                    </span>
                  )}
                  {selectedUser.email && (
                    <span className="inline-flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                      <Mail className="size-3 shrink-0 text-primary/70" />
                      <span className="truncate">{selectedUser.email}</span>
                    </span>
                  )}
                </div>

                {tempPassword && (
                  <div className="flex shrink-0 items-center gap-1.5 rounded-md border border-primary/40 bg-background/60 px-2 py-1">
                    <KeyRound className="size-3.5 text-primary" />
                    <span className="font-mono text-xs font-bold tracking-widest text-foreground">{tempPassword}</span>
                    <button type="button" onClick={copyTempPassword} className="text-primary transition hover:scale-110" aria-label="Copy password">
                      <Copy className="size-3.5" />
                    </button>
                  </div>
                )}

                <Button size="sm" variant="outline" className="shrink-0" onClick={handleChangeUser}>
                  <RefreshCw className="size-3.5" /> Change
                </Button>
              </div>
            </div>
          </div>
        )}

        <div className="mx-auto max-w-7xl space-y-4 px-4 py-4">
          {/* Select Customer — floating dropdown under the top search bar */}
          {!selectedUser && trimmedSearch.length >= 3 && (
            <section className={`fixed top-16 left-3 right-3 z-40 ${searchPanelLeft} lg:right-auto lg:w-[320px] xl:w-[430px] max-h-[75vh] overflow-y-auto overscroll-contain rounded-xl border border-border bg-card shadow-2xl`}>
              <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/30 px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <UserIcon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold leading-tight text-foreground">Select Customer</h3>
                    <p className="truncate text-[11px] leading-tight text-muted-foreground">Results for “{trimmedSearch}”</p>
                  </div>
                </div>
                <Badge variant="outline" className="shrink-0 border-primary/30 bg-primary/5 text-[10px] font-bold uppercase tracking-wide text-primary">Required</Badge>
              </div>

              <div className="space-y-3 p-4">
                {searching && !searchResults?.length ? (
                  <div className="space-y-2">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5">
                        <Skeleton className="size-9 rounded-full" />
                        <div className="flex-1 space-y-1.5">
                          <Skeleton className="h-3.5 w-1/3" />
                          <Skeleton className="h-3 w-1/4" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : searchResults && searchResults.length > 0 ? (
                  <>
                    <ul className="space-y-2">
                      {searchResults.map((u) => (
                        <li key={u.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectUser({ id: u.id, name: u.name, phoneNumber: u.phoneNumber, email: u.email })}
                            className="group flex w-full items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 text-left transition hover:border-primary/40 hover:bg-primary/5"
                          >
                            <Avatar className="size-10">
                              <AvatarFallback className={`bg-gradient-to-br ${avatarGradient(u.id || u.name)} text-xs font-bold text-primary-foreground`}>{initials(u.name)}</AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <p className="truncate text-sm font-semibold text-foreground">{u.name}</p>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                                {u.phoneNumber && <span className="inline-flex items-center gap-1"><Phone className="size-3" />{u.phoneNumber}</span>}
                                {u.email && <span className="inline-flex items-center gap-1"><Mail className="size-3" />{u.email}</span>}
                              </div>
                            </div>
                            <ChevronRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
                          </button>
                        </li>
                      ))}
                    </ul>
                    <div className="flex items-center gap-2 pt-1">
                      <span className="h-px flex-1 bg-border" />
                      <span className="text-[11px] font-medium text-muted-foreground">Not the right person?</span>
                      <span className="h-px flex-1 bg-border" />
                    </div>
                    <Button type="button" size="sm" variant="outline" className="w-full border-dashed" onClick={openCreateCustomer}>
                      <UserPlus className="size-3.5" /> Create new customer
                    </Button>
                  </>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/20 px-4 py-8 text-center">
                      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <UserSearch className="size-6" />
                      </span>
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-foreground">No customer found</p>
                        <p className="text-xs text-muted-foreground">No results for <span className="font-medium text-foreground">“{trimmedSearch}”</span>. Create a new account to continue.</p>
                      </div>
                    </div>
                    <Button type="button" size="sm" variant="hero" className="w-full shadow-md shadow-primary/20 transition-transform hover:-translate-y-0.5" onClick={openCreateCustomer}>
                      <UserPlus className="size-3.5" /> Create new customer
                    </Button>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Slots — grouped by turf, then by date */}
          <section className="space-y-3">
            <div className="rounded-xl border border-border/60 bg-card/70 p-2 shadow-sm backdrop-blur-md">
              <div className="grid grid-cols-1 items-start gap-2 lg:grid-cols-2">
                {/* Left — shared date column (presets + strip), identical to the landing deck */}
                <TurfDateColumn
                  today={today}
                  optionKey={dateOptionKey}
                  onOption={selectDateOption}
                  range={stripRange}
                  value={stripValue}
                  onDateChange={setDate}
                />

                {/* Right — status filter + from → to calendar + time buckets */}
                <div className="flex min-w-0 flex-col gap-1 lg:border-l lg:border-border/50 lg:pl-3">
                  <div className="flex flex-wrap items-center gap-2 pl-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">From</span>
                      <DatePicker
                        showIcon={false}
                        className="h-8 w-36 pl-2 text-xs"
                        value={ymd(dateFrom)}
                        onChange={(v) => setDateFrom(startOfISODate(v))}
                        min={ymd(today)}
                        placeholder="From date"
                        ariaLabel="Range start date"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">To</span>
                      <DatePicker
                        showIcon={false}
                        className="h-8 w-36 pl-2 text-xs"
                        value={ymd(dateTo)}
                        onChange={(v) => setDateTo(startOfISODate(v))}
                        min={ymd(dateFrom)}
                        placeholder="To date"
                        ariaLabel="Range end date"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => { setStatus("all"); setBucket("all"); setDateOptionKey("all"); setDate(null); setDateFrom(today); setDateTo(addDays(today, ALL_DAYS - 1)); }}
                      className="group ml-auto inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-full border border-border/60 bg-card px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground transition-colors duration-200 hover:border-neutral-400/50 hover:bg-neutral-500/10 hover:text-foreground"
                    >
                      <RefreshCw className="size-3 transition-transform group-hover:-rotate-45" /> Reset
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {STATUS_FILTERS.map((f) => {
                      const active = status === f.key;
                      return (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() => setStatus(f.key)}
                          aria-pressed={active}
                          className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0 text-[10px] font-bold tracking-tight transition-colors duration-200 ${
                            active
                              ? "border-primary bg-gradient-to-r from-primary to-primary-glow text-primary-foreground"
                              : "border-border/60 bg-card text-muted-foreground hover:border-neutral-400/50 hover:bg-neutral-500/10 hover:text-foreground"
                          }`}
                        >
                          {f.dot && <span aria-hidden className={`size-1.5 rounded-full ${active ? "bg-primary-foreground/80" : f.dot}`} />}
                          {f.label}
                        </button>
                      );
                    })}
                  </div>

                  <TimeBuckets value={bucket} onChange={setBucket} compact className="min-w-0" />
                </div>
              </div>
            </div>

            {slotsLoading ? (
              <div className="space-y-3">
                {[0, 1].map((g) => (
                  <div key={g} className="space-y-3 rounded-xl border border-border bg-card p-3">
                    <div className="flex items-center gap-2">
                      <Skeleton className="size-6 rounded-full" />
                      <Skeleton className="h-4 w-32" />
                    </div>
                    <div className="flex gap-1.5 overflow-hidden">
                      {[0, 1, 2, 3, 4].map((i) => (
                        <Skeleton key={i} className="h-[58px] w-[92px] shrink-0 rounded-md" />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : groups.length === 0 ? (
              <TurfEmptyState
                icon={CalendarDays}
                title={
                  ymd(dateFrom) === ymd(dateTo)
                    ? "No slots for the selected date."
                    : "No slots available in the selected date range."
                }
                action={
                  <button
                    type="button"
                    onClick={() => { setStatus("all"); setBucket("all"); setDateOptionKey("all"); setDate(null); setDateFrom(today); setDateTo(addDays(today, ALL_DAYS - 1)); }}
                    className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background px-3.5 py-1.5 text-[11px] font-bold text-foreground transition hover:border-neutral-400/50 hover:bg-neutral-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    <RefreshCw className="size-3" /> Reset filters
                  </button>
                }
              />
            ) : (
              <div className="space-y-3">
                {groups.map(({ turf, dates }) => (
                  <section key={turf.id} className="space-y-3 rounded-xl border border-border bg-card p-3">
                    <div className="flex items-center gap-2">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <CalendarDays className="size-3.5" />
                      </span>
                      <p className="text-sm font-bold text-foreground">{turf.name}</p>
                    </div>
                    {dates.map((key) => {
                      const d = startOfISODate(key);
                      return (
                        <div key={key} className="space-y-1.5">
                          <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            {formatDayLabel(d, today)}
                          </p>
                          <AdminTurfSlots turf={turf} date={d} bucket={bucket} cart={picked} toggle={toggleSlot} showHeader={false} status={status} />
                        </div>
                      );
                    })}
                  </section>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Floating confirm button */}
        {picked.length > 0 && (
          <Button
            size="sm" variant="hero"
            className="fixed bottom-4 right-4 z-50 shadow-lg shadow-primary/25 transition-transform hover:-translate-y-0.5"
            disabled={!canReview}
            onClick={() => setConfirmOpen(true)}
          >
            Confirm booking <ChevronRight className="ml-1 size-3.5" />
          </Button>
        )}

        {/* Scroll to top */}
        {showScrollTop && (
          <Button
            type="button"
            size="icon"
            variant="hero"
            aria-label="Scroll to top"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className={`fixed bottom-4 left-4 z-50 rounded-full shadow-lg shadow-primary/25 ${upButtonLeft}`}
          >
            <ArrowUp className="size-4" />
          </Button>
        )}
      </div>

      {/* Create customer drawer */}
      <Drawer open={showCreateForm} onOpenChange={(open) => { if (!open) cancelCreateCustomer(); }} direction="right">
        <DrawerContent side="right" className="w-full sm:max-w-md bg-card">
          <DrawerHeader className="border-b border-border px-4 pb-3">
            <DrawerTitle className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary"><UserPlus className="size-4" /></span>
              New customer
            </DrawerTitle>
            <DrawerDescription>Create an account and select the customer for this booking.</DrawerDescription>
          </DrawerHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">Full name</Label>
              <Input autoFocus placeholder="e.g. Rahim Ahmed" value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} className="h-10" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">Phone number</Label>
              <Input inputMode="numeric" placeholder="01XXXXXXXXX" value={newUser.phoneNumber} onChange={(e) => { setNewUser({ ...newUser, phoneNumber: e.target.value }); setNewUserPhoneError(validateBangladeshiMobile(e.target.value)); }} className={`h-10 ${newUserPhoneError ? "border-destructive focus-visible:ring-destructive" : ""}`} />
              {newUserPhoneError && <p className="text-xs text-destructive">{newUserPhoneError}</p>}
            </div>

            {tempPassword && (
              <div className="space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Temporary password</p>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-lg font-bold tracking-[0.2em] text-foreground">{tempPassword}</p>
                  <Button size="sm" variant="outline" className="h-8 shrink-0 border-primary/40 text-primary hover:border-primary hover:bg-primary/10" onClick={copyTempPassword}>
                    <Copy className="size-3.5" /> Copy
                  </Button>
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">Share this password securely. The customer must change it after first login.</p>
              </div>
            )}
          </div>

          <DrawerFooter className="border-t border-border bg-card/60 px-4 py-3">
            <div className="flex gap-2">
              <Button size="sm" variant="hero" className="flex-1 shadow-md shadow-primary/20 transition-transform hover:-translate-y-0.5" onClick={() => createUserMutation.mutate()} disabled={!newUser.name.trim() || !newUser.phoneNumber.trim() || !!newUserPhoneError || createUserMutation.isPending}>
                {createUserMutation.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <UserPlus className="size-3.5" />} Create & select
              </Button>
              <Button size="sm" variant="outline" onClick={cancelCreateCustomer}>Cancel</Button>
            </div>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Confirm booking drawer */}
      <Drawer open={confirmOpen} onOpenChange={(open) => { if (!open && !bookingMutation.isPending) setConfirmOpen(false); }} direction="right">
        <DrawerContent side="right" className="w-full sm:max-w-lg bg-card">
          <DrawerHeader className="border-b border-border px-4 pb-3">
            <DrawerTitle>Confirm Booking</DrawerTitle>
            <DrawerDescription>Review the slots and record any advance payment.</DrawerDescription>
          </DrawerHeader>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {selectedUser && (
              <div className="flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
                <Avatar className="size-9 ring-2 ring-primary/20">
                  <AvatarFallback className={`bg-gradient-to-br ${avatarGradient(selectedUser.id || selectedUser.name)} text-xs font-bold text-primary-foreground`}>{initials(selectedUser.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="truncate text-sm font-semibold text-foreground">{selectedUser.name}</p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                    {selectedUser.phoneNumber && <span className="inline-flex items-center gap-1"><Phone className="size-3" />{selectedUser.phoneNumber}</span>}
                    {selectedUser.email && <span className="inline-flex items-center gap-1"><Mail className="size-3" />{selectedUser.email}</span>}
                  </div>
                </div>
                {tempPassword && (
                  <div className="flex shrink-0 items-center gap-1.5 rounded-md border border-primary/40 bg-background/60 px-2 py-1">
                    <span className="font-mono text-xs font-bold tracking-widest text-foreground">{tempPassword}</span>
                    <button type="button" className="text-primary transition hover:scale-110" onClick={copyTempPassword} aria-label="Copy password">
                      <Copy className="size-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="rounded-lg border border-border bg-card p-3">
              <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <CalendarDays className="size-3.5" /> Slots ({picked.length})
              </p>
              <div className="space-y-1.5">
                {picked.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/20 px-2.5 py-1.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{p.turfName}</p>
                      <p className="text-[11px] text-muted-foreground">{p.date} · {timeLabel(p.startMinute)} – {timeLabel(p.endMinute)}</p>
                    </div>
                    <p className="shrink-0 font-medium">৳{formatPrice(p.price)}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-border bg-card p-3">
              <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Wallet className="size-3.5" /> Summary
              </p>
              <div className="space-y-2 text-sm">
                <Row label="Subtotal" value={`৳${formatPrice(baseTotal)}`} />
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Discount</span>
                  <Input type="text" inputMode="numeric" value={discount} onChange={(e) => setDiscount(e.target.value.replace(/[^0-9]/g, ""))} className="h-8 w-24 text-right" />
                </div>
                <Separator />
                <Row label="Total" value={`৳${formatPrice(grandTotal)}`} bold />
              </div>
            </div>

            <div className="rounded-lg border border-border bg-card p-3">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <CreditCard className="size-3.5" /> Record Payment
                </p>
                <button type="button" role="switch" aria-checked={advanceEnabled} onClick={handleToggleAdvance} className={`inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${advanceEnabled ? "bg-primary" : "bg-input"}`}>
                  <span className={`block h-5 w-5 rounded-full bg-background shadow transition-transform ${advanceEnabled ? "translate-x-5" : "translate-x-0"}`} />
                </button>
              </div>

              {!advanceEnabled && <p className="mt-2 text-xs text-muted-foreground">Booking will be created as <b>unpaid</b>.</p>}

              {advanceEnabled && (
                <div className="mt-3 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => { setAdvanceMethod("CASH"); setAdvanceAmount(String(suggestedAdvanceTotal || grandTotal)); }} className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${isCash ? "border-primary/40 bg-primary/10 text-primary drop-shadow-[0_0_8px_rgba(128,0,255,0.35)] scale-105" : "border-border bg-card text-muted-foreground hover:scale-105"}`}>
                      <Banknote className="size-3.5" /> Cash
                    </button>
                    {paymentOptions.map((opt) => {
                      const selected = effectiveMethod === opt.id;
                      return (
                        <button type="button" key={opt.id} onClick={(e) => handleSelectPaymentMethod(opt.id, e)} className="flex items-center">
                          <img src={opt.icon} alt={opt.name} className={`h-8 w-16 shrink-0 rounded-md bg-white transition ${selected ? "drop-shadow-[0_0_8px_rgba(128,0,255,0.5)] scale-105" : "hover:scale-105"}`} />
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Selected method: <span className="font-bold text-foreground">{isCash ? "Cash" : paymentMethodLabel(effectiveMethod)}</span>
                  </p>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">Amount</span>
                    <div className="relative w-32">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">৳</span>
                      <Input type="text" inputMode="numeric" value={advanceAmount} onChange={(e) => setAdvanceAmount(e.target.value.replace(/[^0-9]/g, ""))} className="h-8 pl-6 pr-2 text-right" />
                    </div>
                  </div>

                  {!isCash && (
                    <>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input type="tel" value={senderMobile} onChange={(e) => setSenderMobile(e.target.value)} placeholder="Sender mobile (01XXXXXXXXX)" className="h-9 pl-9" />
                      </div>
                      <div className="relative">
                        <Hash className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input value={transactionId} onChange={(e) => setTransactionId(e.target.value)} placeholder="Transaction ID" className="h-9 pl-9" />
                      </div>
                    </>
                  )}

                  <div className="relative">
                    <Hash className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Reference (optional)" className="h-9 pl-9" />
                  </div>
                  <div className="relative">
                    <MessageSquare className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className="h-9 pl-9" />
                  </div>

                  {advanceError && <p className="text-xs text-destructive">{advanceError}</p>}
                </div>
              )}
            </div>
          </div>

          <DrawerFooter className="border-t border-border bg-card/60 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 text-xs text-muted-foreground">
                <span className="text-muted-foreground">Total</span>{" "}
                <span className="text-base font-bold text-foreground">৳{formatPrice(grandTotal)}</span>
              </div>
              <Button
                size="sm" variant="hero"
                className="shrink-0 shadow-md shadow-primary/20 transition-transform hover:-translate-y-0.5"
                onClick={() => bookingMutation.mutate()}
                disabled={bookingMutation.isPending || (advanceEnabled && !advance)}
              >
                {bookingMutation.isPending ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : advanceEnabled ? (isCash ? <Banknote className="mr-1.5 size-3.5" /> : <CreditCard className="mr-1.5 size-3.5" />) : <Sparkles className="mr-1.5 size-3.5" />}
                {advanceEnabled ? `Confirm & Record ${isCash ? "Cash" : paymentMethodLabel(effectiveMethod)}` : "Confirm Booking"}
              </Button>
            </div>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <Dialog
        open={Boolean(createdCredentials)}
        onOpenChange={(open) => {
          if (!open) {
            setCreatedCredentials(null);
            setCredentialsCopied(false);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>User account created</DialogTitle>
            <DialogDescription>
              Share this temporary password with the customer through a secure channel. It must be changed after login.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 rounded-md border bg-muted/40 p-3 text-sm">
            <p><strong>Name:</strong> {createdCredentials?.name}</p>
            {createdCredentials?.phoneNumber && <p><strong>Phone:</strong> {createdCredentials.phoneNumber}</p>}
            <p className="break-all"><strong>Temporary password:</strong> {createdCredentials?.password}</p>
          </div>
          <DialogFooter>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                if (!createdCredentials) return;
                try {
                  await navigator.clipboard.writeText(createdCredentials.password);
                  setCredentialsCopied(true);
                  toast.success("Temporary password copied");
                } catch {
                  toast.error("Clipboard unavailable. Select and copy the password manually.");
                }
              }}
            >
              {credentialsCopied ? "Copied" : "Copy password"}
            </Button>
            <Button
              size="sm"
              variant="hero"
              className="h-8 px-3 text-xs shadow-md shadow-primary/20"
              onClick={() => { setCreatedCredentials(null); setCredentialsCopied(false); }}
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function formatDayLabel(d: Date, today: Date): string {
  const base = `${DAY_FULL[d.getDay()]}, ${d.getDate()} ${MONTH_FULL[d.getMonth()]} ${d.getFullYear()}`;
  if (ymd(d) === ymd(today)) return `Today · ${base}`;
  if (ymd(d) === ymd(addDays(today, 1))) return `Tomorrow · ${base}`;
  return base;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const AVATAR_GRADIENTS = [
  "from-primary to-primary-glow",
  "from-emerald-500 to-teal-500",
  "from-amber-500 to-orange-500",
  "from-sky-500 to-blue-500",
  "from-rose-500 to-pink-500",
  "from-violet-500 to-purple-500",
];

function avatarGradient(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className={bold ? "font-semibold" : "text-muted-foreground"}>{label}</span>
      <span className={bold ? "text-base font-bold" : "font-medium"}>{value}</span>
    </div>
  );
}