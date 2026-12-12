"use client";

import { useState, useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchTurfById } from "@/lib/turfs/api";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  CalendarDays,
  Check,
  Phone,
  Trash2,
  CreditCard,
  Clock,
  Shield,
  User,
  ArrowLeft,
  ArrowRight,
  Tag,
  Loader2,
  Gift,
} from "lucide-react";
import { toast } from "sonner";
import Swal from "sweetalert2";
import confetti from "canvas-confetti";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { useAuth } from '@/context/AuthContext';
import { useRouter, usePathname } from "next/navigation";
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import { extractErrorMessage } from "@/lib/api/errorHandler";
import { validateBangladeshiMobile } from "@/lib/validators";
import { randomId } from "@/lib/compat";
import { formatDate as formatDisplayDate } from "@/lib/time-utils";
import type { CartSlot } from "@/lib/turfs/types";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  cart: CartSlot[];
  date: string;
  onCartChange?: (cart: CartSlot[]) => void;
}

interface BookingCouponValidation {
  offer: {
    id: string;
    code: string;
    name: string;
    description: string;
    benefitType: "DISCOUNT" | "GIFT" | "FREE_BOOKING" | "FREE_SUBSCRIPTION";
    discountType: string | null;
    discountValue: string | null;
    giftName: string | null;
    giftQuantity: number | null;
  };
  subtotal: string;
  discountAmount: string;
  netAmount: string;
  message?: string;
}

const paymentOptions = [
  { id: "BKASH", name: "bKash", icon: "/marchent-icon/bKash.svg" },
  { id: "NAGAD", name: "Nagad", icon: "/marchent-icon/nagad.svg" },
  { id: "ROKET", name: "Rocket", icon: "/marchent-icon/rocket.svg" },
] as const;

const formatTime = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  return `${hours % 12 || 12}:${(minutes % 60).toString().padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"
    }`;
};

const formatDate = (date: string) => {
  return {
    weekday: formatDisplayDate(date, { weekday: "short" }).toUpperCase(),
    day: formatDisplayDate(date, { day: "2-digit" }),
    month: formatDisplayDate(date, { month: "short" }).toUpperCase(),
    year: formatDisplayDate(date, { year: "numeric" }),
  };
};

const ADVANCE_PER_SLOT = 500;

/** Fire a short party-popper (confetti) burst for gift redemptions. */
function firePartyPopper() {
  const end = Date.now() + 2500;
  const colors = ["#16a34a", "#34d399", "#fde68a", "#ffffff", "#0f766e"];
  const popper = (angle: number, originX: number) => {
    confetti({
      particleCount: 28,
      angle,
      spread: 58,
      origin: { x: originX, y: 0.72 },
      colors,
      scalar: 0.92,
      ticks: 180,
      gravity: 0.85,
    });
  };
  const frame = () => {
    popper(60, 0);
    popper(120, 1);
    if (Date.now() < end) requestAnimationFrame(frame);
  };
  frame();
}

async function showOfferCongratulations(text: string) {
  firePartyPopper();
  await Swal.fire({
    icon: "success",
    title: "Congratulations!",
    text,
    confirmButtonText: "Great!",
    showClass: { popup: "animate-in fade-in zoom-in-95 duration-300" },
    customClass: {
      confirmButton:
        "h-8 rounded-lg bg-gradient-to-r from-primary via-emerald-500 to-emerald-600 px-4 text-xs font-bold text-white shadow-sm transition-all hover:brightness-110 active:scale-[0.98]",
    },
  });
}

export function CheckoutDrawer({ isOpen, onClose, cart, date, onCartChange }: Props) {
  const { session, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();

  /* Two steps: 1) booking details (name + number), 2) checkout / payment. */
  const [step, setStep] = useState<1 | 2>(1);
  const [bookingName, setBookingName] = useState("");
  const [bookingPhone, setBookingPhone] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [booking, setBooking] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<BookingCouponValidation | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  const turfId = cart[0]?.turfId;
  const { data: turf } = useQuery({
    queryKey: ["turf-payment-info", turfId],
    queryFn: () => fetchTurfById(turfId!),
    enabled: isOpen && !!turfId,
  });
  const { data: hasActiveCoupon } = useQuery({
    queryKey: ["booking-coupon-active"],
    queryFn: () =>
      httpClient
        .get<boolean>(API_ENDPOINTS.offers.hasActiveCoupon, {
          params: { offerOn: "BOOKING" },
        })
        .then((result) => Boolean(result.data)),
    staleTime: 60_000,
    enabled: isOpen,
  });
  const paymentNumbers = turf?.allowAdvancePayment ? (turf.paymentPhoneNumbers ?? []) : [];
  const [paymentOption, setPaymentOption] = useState<"advance" | "later">("later");
  const [advanceMethod, setAdvanceMethod] = useState("");
  const [senderMobile, setSenderMobile] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [advanceError, setAdvanceError] = useState<string | null>(null);
  const prevSession = useRef(session ?? null);

  /* Prefill the booking name + number from the signed-in user (editable). */
  useEffect(() => {
    if (!session) return;
    setBookingName((prev) => (prev ? prev : session.user.name ?? ""));
    setBookingPhone((prev) => (prev ? prev : session.user.phoneNumber ?? ""));
  }, [session]);

  useEffect(() => {
    const wasLoggedIn = !!prevSession.current;
    const isLoggedOut = !session;
    if (wasLoggedIn && isLoggedOut) {
      /* User logged out — close the drawer and clear all pending data. */
      onClose();
      setBooking(false);
      setStep(1);
      setBookingName("");
      setBookingPhone("");
      setNameError(null);
      setSenderMobile("");
      setTransactionId("");
      setAdvanceError(null);
      setPhoneError(null);
      setAppliedCoupon(null);
      setCouponError(null);
      setCouponCode("");
      try { window.sessionStorage.removeItem("turfbook:pending-sender-mobile"); } catch { /* ignore */ }
    }
    prevSession.current = session ?? null;
  }, [session, onClose]);

  const selectedMethod = advanceMethod || paymentNumbers[0]?.method || "";
  const selectedPaymentNumber = paymentNumbers.find((p) => p.method === selectedMethod);
  const advanceTotal = Math.min(ADVANCE_PER_SLOT * cart.length, cart.reduce((sum, s) => sum + s.price, 0));

  /* Coupon code — validated against the selected slots (BOOKING offers). */
  const applyCouponMutation = useMutation({
    mutationFn: async (code: string) => {
      const trimmed = code.trim();
      if (!trimmed) throw new Error("Please enter a coupon code");
      if (!cart.length) throw new Error("No slots selected");
      const res = await httpClient.post<BookingCouponValidation>(
        API_ENDPOINTS.offers.validateBooking,
        {
          code: trimmed,
          slots: cart.map((s) => ({ turfId: s.turfId, slotDate: s.date, price: s.price })),
        },
      );
      if (!res.data) throw new Error("Offer validation returned no data");
      return res.data;
    },
    onSuccess: (data) => {
      setAppliedCoupon(data ?? null);
      setCouponError(null);
      if (data) {
        toast.success(`${data.offer.code ?? data.offer.name} applied`);
        if (data.message) {
          void showOfferCongratulations(data.message);
        }
      }
    },
    onError: (err: unknown) => {
      setAppliedCoupon(null);
      setCouponError(extractErrorMessage(err, "Invalid coupon code"));
    },
  });

  /* Reset to step 1 and clear errors each time the drawer opens. */
  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setNameError(null);
      setPhoneError(null);
      setAppliedCoupon(null);
      setCouponError(null);
      setCouponCode("");
    }
  }, [isOpen]);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem("turfbook:pending-sender-mobile");
      if (saved) setSenderMobile(saved);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    try {
      if (senderMobile) window.sessionStorage.setItem("turfbook:pending-sender-mobile", senderMobile);
      else window.sessionStorage.removeItem("turfbook:pending-sender-mobile");
    } catch {
      /* ignore */
    }
  }, [senderMobile]);

  const totalPrice = cart.reduce((sum, slot) => sum + slot.price, 0);
  const discountAmount = appliedCoupon ? Number(appliedCoupon.discountAmount) : 0;
  const netTotal = Math.max(0, totalPrice - discountAmount);
  const cartKey = cart.map((slot) => slot.id).join(",");

  /* Slots changed — the applied coupon is no longer valid. */
  useEffect(() => {
    setAppliedCoupon(null);
    setCouponError(null);
    setCouponCode("");
  }, [cartKey]);

  const slotsByDate = cart.reduce(
    (acc, slot) => {
      const dateKey = slot.date;
      if (!acc[dateKey]) acc[dateKey] = [];
      acc[dateKey].push(slot);
      return acc;
    },
    {} as Record<string, CartSlot[]>,
  );

  const removeFromCart = (slotId: string) => {
    if (onCartChange) {
      onCartChange(cart.filter((s) => s.id !== slotId));
    }
  };

  const normalizePhone = (v: string) => v.replace(/[\s-]/g, "").replace(/^\+8801/, "01");

  /* Step 1 → 2: validate the name + number before showing checkout. */
  const goToCheckout = () => {
    /* A signed-in user must have a phone number on their profile before booking.
       Send them to their profile to add one, then bring them back to checkout. */
    if (session && !session.user.phoneNumber) {
      toast.info("Please add a phone number to your profile to continue.");
      router.push(
        `/my-profile?redirect=${encodeURIComponent(`${pathname}?date=${date}`)}`,
      );
      return;
    }
    const name = bookingName.trim();
    if (name.length < 2) {
      setNameError("Enter the booking name");
      return;
    }
    const phone = normalizePhone(bookingPhone);
    const err = validateBangladeshiMobile(phone);
    if (err) {
      setPhoneError(err);
      return;
    }
    setNameError(null);
    setPhoneError(null);
    setBookingPhone(phone);
    setStep(2);
  };

  const clickConfirmbooking = async () => {
    if (!session && !authLoading) {
      router.push(`/login?redirect=${encodeURIComponent(`${pathname}?date=${date}`)}`);
      return;
    }
    if (!session || cart.length === 0) return;

    const name = bookingName.trim();
    if (name.length < 2) {
      setNameError("Enter the booking name");
      setStep(1);
      return;
    }
    const normalizedPhone = normalizePhone(bookingPhone);
    const profilePhoneErr = validateBangladeshiMobile(normalizedPhone);
    if (profilePhoneErr) {
      setPhoneError(profilePhoneErr);
      setStep(1);
      return;
    }

    const advanceSender = normalizePhone(senderMobile);
    if (paymentOption === "advance" && paymentNumbers.length > 0) {
      const senderErr = validateBangladeshiMobile(advanceSender);
      if (senderErr) {
        setAdvanceError(senderErr);
        return;
      }
      if (transactionId.trim().length < 4) {
        setAdvanceError("Enter the transaction number from your payment.");
        return;
      }
    }
    setAdvanceError(null);

    setBooking(true);
    try {
      const bookingResult = await httpClient.post<{
        id: string;
        rewardMessage?: string | null;
        reward?: {
          benefitType: "GIFT" | "FREE_BOOKING";
          giftName?: string | null;
          giftQuantity?: number | null;
          freeSlotQuantity?: number | null;
        } | null;
      }>(API_ENDPOINTS.marketplace.bookings, {
        slots: cart.map((slot) => ({
          slotId: slot.id,
          turfId: slot.turfId,
          bookingDate: slot.date,
          startMinute: slot.startMinute,
          endMinute: slot.endMinute,
        })),
        bookingName: name,
        bookingPhone: normalizedPhone,
        ...(appliedCoupon ? { couponCode: appliedCoupon.offer.code } : {}),
        ...(paymentOption === "advance" && paymentNumbers.length > 0
          ? {
            advancePayment: {
              method: selectedMethod,
              senderMobile: advanceSender,
              transactionId: transactionId.trim(),
              amount: advanceTotal,
            },
          }
          : {}),
        idempotencyKey: randomId(),
      });
      toast.success(
        cart.length === 1 ? "Booking request submitted." : `${cart.length} slots booked.`,
      );
      if (bookingResult.data?.rewardMessage) {
        await showOfferCongratulations(bookingResult.data.rewardMessage);
      }
      onClose();
      if (onCartChange) onCartChange([]);
      await queryClient.refetchQueries({ queryKey: ["turfs"], type: "active" });
      try { window.sessionStorage.removeItem("turfbook:pending-sender-mobile"); } catch { /* ignore */ }
      router.push("/user/dashboard/bookings");
    } catch (error) {
      console.error("Booking failed:", error);
      toast.error("Booking failed", {
        description: "Please choose another slot or try again.",
      });
    } finally {
      setBooking(false);
    }
  };

  if (!isOpen || cart.length === 0) return null;

  const canPayAdvance = paymentNumbers.length > 0 && turf?.allowAdvancePayment;

  /* Continue stays disabled until a valid name + number are entered. */
  const isDetailsValid =
    bookingName.trim().length >= 2 &&
    bookingPhone.trim().length > 0 &&
    !validateBangladeshiMobile(normalizePhone(bookingPhone));

  return (
    <AnimatePresence>
      <>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[90] bg-black/50 backdrop-blur-sm"
        />

        <motion.div
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          className="fixed inset-y-0 right-0 z-[100] flex w-full max-w-lg flex-col border-l border-border bg-card shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border bg-gradient-to-r from-primary/5 to-primary/10 px-5 py-3">
            <div className="flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <CalendarDays className="size-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">Checkout</h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* Step progress */}
          <div className="border-b border-border bg-card px-5 py-3.5">
            <div className="flex items-center">
              {([
                { id: 1, label: "Details" },
                { id: 2, label: "Payment" },
              ] as const).map((item, index, arr) => {
                const isComplete = step > item.id;
                const isActive = step === item.id;
                return (
                  <div key={item.id} className="flex flex-1 items-center last:flex-none">
                    <div className="flex items-center gap-2">
                      <motion.span
                        animate={{ scale: isActive ? 1.05 : 1 }}
                        transition={{ type: "spring", stiffness: 400, damping: 20 }}
                        className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold transition-colors ${isComplete
                          ? "bg-primary text-primary-foreground"
                          : isActive
                            ? "bg-primary text-primary-foreground ring-4 ring-primary/20"
                            : "bg-muted text-muted-foreground"
                          }`}
                      >
                        {isComplete ? <Check className="size-3.5 stroke-[3]" /> : item.id}
                      </motion.span>
                      <span
                        className={`text-xs font-semibold transition-colors ${isActive || isComplete ? "text-foreground" : "text-muted-foreground"
                          }`}
                      >
                        {item.label}
                      </span>
                    </div>
                    {index < arr.length - 1 && (
                      <div className="mx-3 h-0.5 flex-1 overflow-hidden rounded-full bg-border">
                        <motion.div
                          initial={false}
                          animate={{ width: isComplete ? "100%" : "0%" }}
                          transition={{ duration: 0.3, ease: "easeInOut" }}
                          className="h-full rounded-full bg-primary"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 space-y-5 overflow-y-auto p-5">
            {step === 1 ? (
              <>
                {/* Booking details — compact, side by side, at the top */}
                <div className="rounded-lg border border-border/70 bg-card p-2">
                  <div className="mb-1.5 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                    <User className="size-3 text-primary" />
                    Booking for
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      value={bookingName}
                      onChange={(e) => {
                        setBookingName(e.target.value);
                        if (nameError) setNameError(null);
                      }}
                      placeholder="Booking name"
                      aria-label="Booking name"
                      className="h-8 border-border text-xs shadow-none"
                    />
                    <div className="relative">
                      <Phone className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        type="tel"
                        value={bookingPhone}
                        onChange={(e) => {
                          setBookingPhone(e.target.value);
                          setPhoneError(validateBangladeshiMobile(e.target.value));
                        }}
                        placeholder="01XXXXXXXXX"
                        aria-label="Booking for number"
                        className="h-8 border-border pl-8 text-xs font-semibold shadow-none"
                      />
                    </div>
                  </div>
                  {(nameError || phoneError) && (
                    <p className="mt-1 text-[10px] text-destructive">{nameError ?? phoneError}</p>
                  )}
                </div>

                {/* Slots List - Grouped by Date */}
                <div className="space-y-4 max-h-80 overflow-y-auto">
                  {Object.entries(slotsByDate).map(([dateKey, slots], dateIndex) => (
                    <motion.div
                      key={dateKey}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: dateIndex * 0.1 }}
                    >
                      <div className="mb-2 flex items-center gap-2 rounded-lg bg-primary/5 px-3 py-2">
                        <CalendarDays className="size-4 text-primary" />
                        <span className="text-sm font-semibold text-primary">
                          {formatDate(dateKey).weekday}, {formatDate(dateKey).day} {formatDate(dateKey).month} {formatDate(dateKey).year}
                        </span>
                        <span className="ml-auto text-xs font-bold text-primary">
                          {slots.length} slot{slots.length > 1 ? "s" : ""}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {slots.map((slot, slotIndex) => (
                          <motion.div
                            key={slot.id}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: slotIndex * 0.05 }}
                            className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 hover:border-primary/30 transition-colors"
                          >
                            <div className="flex-1 min-w-0 flex items-center gap-3">
                              <motion.span
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                transition={{ type: "spring", stiffness: 400, damping: 20 }}
                                className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground flex-shrink-0"
                              >
                                <Check className="size-4 stroke-[3]" />
                              </motion.span>
                              <div className="min-w-0">
                                <p className="text-[10px] font-bold uppercase tracking-wide text-primary truncate">
                                  {slot.turfName}
                                </p>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <Clock className="size-3 text-muted-foreground" />
                                  <p className="text-sm font-semibold text-foreground">
                                    {formatTime(slot.startMinute)} – {formatTime(slot.endMinute)}
                                  </p>
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-3 flex-shrink-0">
                              <span className="text-base font-bold text-foreground">
                                ৳ {slot.price.toLocaleString()}
                              </span>
                              <button
                                type="button"
                                onClick={() => removeFromCart(slot.id)}
                                className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                                aria-label="Remove slot"
                              >
                                <Trash2 className="size-4" />
                              </button>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    </motion.div>
                  ))}
                </div>

                {/* Coupon code */}
                {hasActiveCoupon !== false && (
                <div className="rounded-xl border border-border bg-card p-3">
                  <div className="mb-2 flex items-center gap-1.5">
                    <Tag className="size-3.5 text-primary" />
                    <p className="text-[11px] font-black uppercase tracking-[0.14em] text-muted-foreground">
                      Have a coupon?
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      value={couponCode}
                      onChange={(e) => {
                        setCouponCode(e.target.value.toUpperCase());
                        setCouponError(null);
                      }}
                      placeholder="Paste coupon code"
                      disabled={Boolean(appliedCoupon)}
                      className="h-8 flex-1 uppercase tracking-wide"
                    />
                    {appliedCoupon ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 shrink-0 rounded-lg px-3 text-xs font-semibold"
                        onClick={() => {
                          setAppliedCoupon(null);
                          setCouponCode("");
                        }}
                      >
                        Remove
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 shrink-0 rounded-lg bg-primary px-3 text-xs font-bold text-primary-foreground"
                        disabled={!couponCode.trim() || applyCouponMutation.isPending}
                        onClick={() => applyCouponMutation.mutate(couponCode)}
                      >
                        {applyCouponMutation.isPending ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <>
                            <Tag className="mr-1 size-3" /> Apply
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                  {couponError && <p className="mt-2 text-xs text-destructive">{couponError}</p>}
                  {appliedCoupon && (
                    <p className="mt-2 text-xs font-medium text-emerald-600">
                      {appliedCoupon.offer.benefitType === "GIFT"
                        ? `${appliedCoupon.offer.name}: free ${appliedCoupon.offer.giftName ?? "gift"}${
                            appliedCoupon.offer.giftQuantity && appliedCoupon.offer.giftQuantity > 1
                              ? ` ×${appliedCoupon.offer.giftQuantity}`
                              : ""
                          } with this booking.`
                        : appliedCoupon.offer.discountType === "PERCENTAGE"
                          ? `${appliedCoupon.offer.code}: ${Number(appliedCoupon.offer.discountValue)}% off — you save ৳${Number(
                              appliedCoupon.discountAmount,
                            ).toFixed(2)}`
                          : `${appliedCoupon.offer.name} applied — you save ৳${Number(
                              appliedCoupon.discountAmount,
                            ).toFixed(2)}`}
                    </p>
                  )}
                  {appliedCoupon?.offer.benefitType === "GIFT" && (
                    <div className="mt-3 flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
                      <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
                        <Gift className="size-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-700">
                          Free Gift
                        </p>
                        <p className="text-sm font-semibold text-foreground">
                          {appliedCoupon.offer.giftName ?? "Gift"}
                          {appliedCoupon.offer.giftQuantity && appliedCoupon.offer.giftQuantity > 1
                            ? ` ×${appliedCoupon.offer.giftQuantity}`
                            : ""}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Show this offer at the venue to collect your gift. No discount is
                          applied to the booking total.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
                )}
              </>
            ) : (
              <>
                {/* Booking contact (from step 1) */}
                <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                    <User className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Booking for
                    </p>
                    <p className="truncate text-sm font-semibold text-foreground">{bookingName.trim()}</p>
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Phone className="size-3" /> {bookingPhone}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    disabled={booking}
                    className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
                  >
                    Edit
                  </button>
                </div>

                {/* Payment Options */}
                {canPayAdvance ? (
                  <div className="space-y-4 rounded-xl border border-border bg-muted/30 p-4">
                    <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <CreditCard className="size-4 text-primary" />
                      Payment Option
                    </h4>
                    <RadioGroup
                      value={paymentOption}
                      onValueChange={(value) => setPaymentOption(value as "advance" | "later")}
                      className="space-y-3"
                    >
                      <div className="flex items-start gap-3 rounded-lg border border-border bg-card p-3 transition-all hover:border-primary/30">
                        <RadioGroupItem value="advance" className="mt-1" />
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-foreground">Pay Advance Now</span>
                            <span className="text-sm font-bold text-primary">৳ {advanceTotal.toLocaleString()}</span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Pay ৳{ADVANCE_PER_SLOT} per slot now via mobile banking. Remaining amount payable at venue.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3 rounded-lg border border-border bg-card p-3 transition-all hover:border-primary/30">
                        <RadioGroupItem value="later" className="mt-1" />
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-foreground">Pay Later</span>
                            <span className="text-sm font-bold text-green-600">Full: ৳ {netTotal.toLocaleString()}</span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Pay the full amount when you arrive at the turf.
                          </p>
                        </div>
                      </div>
                    </RadioGroup>

                    {paymentOption === "advance" && (
                      <div className="space-y-3 pt-3 border-t border-border">
                        <div className="flex flex-wrap gap-2">
                          {paymentNumbers.map((p) => {
                            const isSelected = selectedMethod === p.method;
                            const opt = paymentOptions.find((o) => o.id === p.method);
                            if (!opt) return null;
                            return (
                              <button
                                type="button"
                                key={p.method}
                                onClick={() => setAdvanceMethod(p.method)}
                                className="flex cursor-pointer items-center transition-all duration-200"
                              >
                                <img
                                  src={opt.icon}
                                  alt={opt.name}
                                  className={`h-9 w-20 shrink-0 rounded-md transition-all duration-200 bg-white ${isSelected
                                    ? "drop-shadow-[0_0_8px_rgba(128,0,255,0.5)] scale-105"
                                    : "hover:scale-105"
                                    }`}
                                />
                              </button>
                            );
                          })}
                        </div>
                        {selectedPaymentNumber && (
                          <div className="rounded-lg bg-primary/5 p-3">
                            <p className="text-sm text-muted-foreground">
                              Send <span className="font-bold text-foreground">৳{advanceTotal.toLocaleString()}</span> to
                              <span className="font-bold text-primary ml-1">{selectedPaymentNumber.number}</span>{" "}
                              ({selectedPaymentNumber.method}), then enter the details below.
                            </p>
                          </div>
                        )}
                        <div className="space-y-2">
                          <Input
                            type="tel"
                            value={senderMobile}
                            onChange={(event) => {
                              setSenderMobile(event.target.value);
                              setAdvanceError(validateBangladeshiMobile(event.target.value));
                            }}
                            placeholder="Sender mobile number (e.g., 01XXXXXXXXX)"
                            className="border-border text-sm shadow-none"
                          />
                          <Input
                            value={transactionId}
                            onChange={(event) => setTransactionId(event.target.value)}
                            placeholder="Transaction ID"
                            className="border-border text-sm shadow-none"
                          />
                          <p className={`text-xs ${advanceError ? "text-destructive" : "text-muted-foreground"}`}>
                            {advanceError ?? "Admin will verify your payment and confirm the booking."}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-green-100 bg-green-50 p-4">
                    <div className="flex items-center gap-2 text-sm text-green-700">
                      <Shield className="size-4" />
                      <span className="font-medium">Pay at Venue</span>
                    </div>
                    <p className="text-xs text-green-600 mt-1">
                      This turf doesn't accept advance payments. Pay the full amount of ৳{netTotal.toLocaleString()} when you arrive.
                    </p>
                  </div>
                )}

                {/* Summary */}
                <div className="rounded-xl border border-border bg-muted/30 p-4">
                  <h4 className="mb-3 text-sm font-semibold text-foreground">Order Summary</h4>
                  <div className="space-y-2">
                    {Object.entries(slotsByDate).map(([dateKey, slots]) => (
                      <div key={dateKey} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">
                            {formatDate(dateKey).weekday}, {formatDate(dateKey).day} {formatDate(dateKey).month}
                          </span>
                          <span className="font-medium text-foreground">
                            {slots.length} slot{slots.length > 1 ? "s" : ""} • ৳{slots.reduce((sum, s) => sum + s.price, 0).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    ))}
                    <Separator className="my-2" />
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span className="font-semibold text-foreground">৳ {totalPrice.toLocaleString()}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-sm text-emerald-600">
                        <span>
                          Discount ({appliedCoupon?.offer.code})
                          {appliedCoupon?.offer.discountType === "PERCENTAGE"
                            ? ` · ${Number(appliedCoupon.offer.discountValue)}%`
                            : ""}
                        </span>
                        <span className="font-semibold">- ৳ {discountAmount.toLocaleString()}</span>
                      </div>
                    )}
                    {appliedCoupon?.offer.benefitType === "GIFT" && (
                      <div className="flex justify-between text-sm text-emerald-600">
                        <span className="flex items-center gap-1"><Gift className="size-3.5" /> Free gift</span>
                        <span className="font-semibold">
                          {appliedCoupon.offer.giftName ?? "Gift"}
                          {appliedCoupon.offer.giftQuantity && appliedCoupon.offer.giftQuantity > 1
                            ? ` ×${appliedCoupon.offer.giftQuantity}`
                            : ""}
                        </span>
                      </div>
                    )}
                    {canPayAdvance && paymentOption === "advance" && (
                      <div className="flex justify-between text-sm text-green-600">
                        <span>Advance Payment (৳{ADVANCE_PER_SLOT}/slot)</span>
                        <span className="font-semibold">- ৳ {advanceTotal.toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-base font-bold text-foreground pt-2 border-t border-border">
                      <span>Total Due</span>
                      <span>
                        ৳ {paymentOption === "advance" ? Math.max(0, netTotal - advanceTotal).toLocaleString() : netTotal.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="space-y-3 border-t border-border bg-card/50 px-5 py-4">
            {step === 1 ? (
              <Button
                className="h-8 w-full bg-gradient-to-r from-primary to-primary-glow text-sm font-semibold text-primary-foreground hover:brightness-110 rounded-lg shadow-none"
                disabled={authLoading || !isDetailsValid}
                onClick={goToCheckout}
              >
                Continue to checkout <ArrowRight className="ml-1 size-4" />
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  className="h-8 shrink-0 gap-1 rounded-lg border-border px-3 text-sm font-semibold text-foreground hover:bg-muted"
                  onClick={() => setStep(1)}
                  disabled={booking}
                >
                  <ArrowLeft className="size-4" /> Back
                </Button>
                <Button
                  className="h-8 flex-1 bg-gradient-to-r from-primary to-primary-glow text-sm font-semibold text-primary-foreground hover:brightness-110 rounded-lg shadow-none"
                  disabled={booking || authLoading}
                  onClick={clickConfirmbooking}
                >
                  {booking ? "Processing..." : `Confirm  Booking`}
                </Button>
              </div>
            )}

            {!session && !authLoading && (
              <p className="text-center text-xs text-muted-foreground">
                Sign in to confirm — your selected slots are saved.
              </p>
            )}
          </div>
        </motion.div>
      </>
    </AnimatePresence>
  );
}