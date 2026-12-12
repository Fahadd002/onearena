"use client";

import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  Check,
  ArrowLeft,
  Sparkles,
  CheckCircle2,
  CreditCard,
  ChevronRight,
  ShieldCheck,
  Receipt,
  BadgePercent,
  CalendarDays,
  Info,
  Pencil,
  Tag,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Swal from "sweetalert2";
import confetti from "canvas-confetti";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { ApiResponse } from "@/types/api.type";
import { extractErrorMessage, getSubscriptionCheckoutErrorMessage } from "@/lib/api/errorHandler";
import { toast } from "sonner";
import { API_ENDPOINTS } from "@/lib/api/config";
import { httpClient } from "@/lib/axios/httpClient";
import {
  fetchSubscriptionCouponActiveClient,
} from "@/app/(dashboardLayout)/(commonProtectedLayout)/owner-profile/_client-api";
import {
  SubscriptionPlan,
  CouponValidation,
} from "@/app/(dashboardLayout)/(commonProtectedLayout)/owner-profile/_types";

type Period = "MONTHLY" | "QUARTERLY" | "HALF_YEARLY" | "YEARLY";

const PERIOD_LABELS: Record<Period, string> = {
  MONTHLY: "Monthly",
  QUARTERLY: "Quarterly",
  HALF_YEARLY: "Half-Yearly",
  YEARLY: "Yearly",
};

const PERIOD_SUBLABELS: Record<Period, string> = {
  MONTHLY: "Billed every month",
  QUARTERLY: "3 months upfront",
  HALF_YEARLY: "6 months upfront",
  YEARLY: "Best value · 12 months",
};

async function showSubscriptionGiftCongratulations(text: string) {
  const end = Date.now() + 1800;
  const frame = () => {
    confetti({
      particleCount: 24,
      angle: 60,
      spread: 55,
      origin: { x: 0, y: 0.75 },
      colors: ["#7c3aed", "#34d399", "#fde68a", "#ffffff"],
    });
    confetti({
      particleCount: 24,
      angle: 120,
      spread: 55,
      origin: { x: 1, y: 0.75 },
      colors: ["#7c3aed", "#34d399", "#fde68a", "#ffffff"],
    });
    if (Date.now() < end) requestAnimationFrame(frame);
  };
  frame();
  await Swal.fire({
    icon: "success",
    title: "Congratulations!",
    text,
    confirmButtonText: "Great!",
  });
}

export interface SubscriptionCheckoutSheetOptions {
  plan: SubscriptionPlan | null;
  open: boolean;
  onClose: () => void;
  /** Where SSLCommerz should return the user after payment. */
  returnTo?: "owner-profile" | "dashboard";
  /** Query key to invalidate when a payment request fails. */
  invalidateKey?: string;
  /** Render the free-trial block (owner subscription page). */
  showFreeTrial?: boolean;
  onStartFreeTrial?: () => void;
  freeTrialPending?: boolean;
}

export default function SubscriptionCheckoutSheet({
  plan,
  open,
  onClose,
  returnTo = "owner-profile",
  invalidateKey,
  showFreeTrial = false,
  onStartFreeTrial,
  freeTrialPending = false,
}: SubscriptionCheckoutSheetOptions) {
  const queryClient = useQueryClient();

  const [selectedPeriod, setSelectedPeriod] = useState<Period>("MONTHLY");
  const [showPaymentStep, setShowPaymentStep] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<CouponValidation | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  const firstPeriod = (plan?.prices[0]?.period as Period) || "MONTHLY";

  // Reset the checkout whenever a different plan is opened.
  useEffect(() => {
    if (!plan?.id) return;
    setSelectedPeriod(firstPeriod);
    setShowPaymentStep(false);
    setCouponCode("");
    setAppliedCoupon(null);
    setCouponError(null);
  }, [plan?.id, firstPeriod, open]);

  const { data: hasActiveCoupon } = useQuery({
    queryKey: ["subscription-coupon-active"],
    queryFn: async () => {
      const res = await fetchSubscriptionCouponActiveClient();
      if (!res.success) return false;
      return Boolean((res as ApiResponse<boolean>).data);
    },
    staleTime: 60000,
    enabled: open,
  });

  const selectedPrice = plan?.prices.find((price) => price.period === selectedPeriod);
  const basePrice = Number(selectedPrice?.price ?? 0);
  const discountAmount = appliedCoupon ? Number(appliedCoupon.discountAmount) : 0;
  const netPrice = Math.max(0, basePrice - discountAmount);
  const gatewayFeePercentage = selectedPrice?.allowGatewayCharge
    ? Number(selectedPrice.paymentChargePercentage ?? 0)
    : 0;
  const gatewayFeeAmount = selectedPrice?.allowGatewayCharge
    ? Number(selectedPrice.paymentChargeAmount ?? 0)
    : 0;
  const paymentCharge = !selectedPrice?.allowGatewayCharge
    ? 0
    : gatewayFeePercentage > 0
      ? Number(((netPrice * gatewayFeePercentage) / 100).toFixed(2))
      : gatewayFeeAmount;
  const totalPayable = netPrice + paymentCharge;

  const applyCouponMutation = useMutation({
    mutationFn: async (code: string) => {
      if (!plan) throw new Error("Please select a plan");
      const trimmedCode = code.trim();
      if (!trimmedCode) throw new Error("Please enter a coupon code");
      const res = await httpClient.post<{
        offer: CouponValidation["coupon"];
        subtotal: string;
        discountAmount: string;
        netAmount: string;
      }>(API_ENDPOINTS.offers.validate, { code: trimmedCode, planId: plan.id, period: selectedPeriod });
      if (!res.data) throw new Error("Offer validation returned no data");
      return { ...res.data, coupon: res.data.offer };
    },
    onSuccess: (data) => {
      setAppliedCoupon(data ?? null);
      setCouponError(null);
      if (data) toast.success(`Coupon ${data.coupon.code} applied`);
    },
    onError: (err: Error) => {
      setAppliedCoupon(null);
      setCouponError(extractErrorMessage(err, "Invalid coupon code"));
    },
  });

  const paymentMutation = useMutation({
    mutationFn: async (billingPeriod: Period) => {
      if (!plan) throw new Error("Please select a plan");
      const response = await httpClient.post<{ gatewayPageURL: string }>(
        API_ENDPOINTS.payments.subscriptionPayment.initiateSubscription,
        {
          planId: plan.id,
          billingPeriod,
          returnTo,
          couponCode: appliedCoupon?.coupon.code,
        },
      );
      if (!response.data?.gatewayPageURL)
        throw new Error(
          "The payment request may still be processing. Check your subscription status before trying again.",
        );
      return response.data.gatewayPageURL;
    },
    onSuccess: (gatewayPageURL) => window.location.assign(gatewayPageURL),
    onError: (error: Error) => {
      if (invalidateKey)
        void queryClient.invalidateQueries({ queryKey: [invalidateKey] });
      toast.error(getSubscriptionCheckoutErrorMessage(error));
    },
  });

  const freeOfferMutation = useMutation({
    mutationFn: async () => {
      if (!plan || !appliedCoupon?.coupon.freeOnlyAvailable) throw new Error("No free subscription offer selected");
      return httpClient.post<{
        rewardMessage?: string | null;
        reward?: { benefitType: "GIFT"; giftName?: string | null; giftQuantity?: number | null } | null;
      }>(API_ENDPOINTS.payments.subscriptionPayment.freeSubscriptionOffer, {
        planId: plan.id, billingPeriod: selectedPeriod, couponCode: appliedCoupon.coupon.code,
      });
    },
    onSuccess: async (response) => {
      if (invalidateKey) await queryClient.invalidateQueries({ queryKey: [invalidateKey] });
      if (response.data?.rewardMessage) {
        await showSubscriptionGiftCongratulations(response.data.rewardMessage);
      } else {
        toast.success("Free subscription activated");
      }
      onClose();
    },
    onError: (error: Error) => toast.error(getSubscriptionCheckoutErrorMessage(error)),
  });

  const goToPayment = (period: Period) => {
    if (appliedCoupon && period !== selectedPeriod) {
      setAppliedCoupon(null);
      setCouponError(null);
    }
    setSelectedPeriod(period);
    setShowPaymentStep(true);
  };

  if (!plan) return null;

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent
        side="right"
        className="flex h-dvh w-full flex-col gap-0 overflow-hidden border-l border-slate-200 bg-[#fbfbfd] p-0 shadow-2xl dark:border-slate-800 dark:bg-slate-950 sm:max-w-xl"
      >
        {/* ─────────── HEADER ─────────── */}
        <div className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-br from-violet-600 via-violet-600 to-indigo-700 px-5 py-3 pr-14 text-white dark:border-slate-800">
          <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-white/10 blur-3xl" />
          <div className="relative flex items-center gap-2.5">
            <div className="rounded-lg bg-white/15 p-1.5 ring-1 ring-white/30 backdrop-blur-sm shrink-0">
              <CreditCard className="h-3.5 w-3.5" />
            </div>
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <SheetTitle className="truncate text-sm font-bold tracking-tight text-white">
                {plan.name}
              </SheetTitle>
              <span className="shrink-0 text-[11px] font-medium text-violet-100/80">
                · {showPaymentStep ? "Review order" : "Select billing cycle"}
              </span>
              {plan.isFreeTrialAllowed && (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-400/20 px-1.5 py-0 text-[10px] font-bold uppercase tracking-wide text-emerald-100 ring-1 ring-emerald-300/30">
                  <Sparkles className="h-2 w-2" /> Trial
                </span>
              )}
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-violet-100/90">
              <ShieldCheck className="h-3 w-3" /> Secured
            </span>
            <SheetDescription className="sr-only">
              {showPaymentStep
                ? "Review your order and continue to secure checkout."
                : "Choose a billing cycle."}
            </SheetDescription>
          </div>
        </div>

        {/* ─────────── STEP PROGRESS ─────────── */}
        <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-5 py-2.5 dark:border-slate-800 dark:bg-slate-900">
          <StepDot active={!showPaymentStep} done={showPaymentStep} n={1} label="Billing cycle" />
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
          <StepDot active={showPaymentStep} done={false} n={2} label="Payment" />
        </div>

        {/* ─────────── BODY ─────────── */}
        <div className="flex-1 overflow-y-auto">
          <div className="space-y-2 p-2 sm:p-2">
            {/* ══════════ STEP 1: BILLING CYCLE ══════════ */}
            {!showPaymentStep && (
              <section
                key="step-1"
                className="animate-in fade-in slide-in-from-left-3 duration-300"
              >
                <header className="mb-3 flex items-center justify-between leading-none">
                  <div className="flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                    <h3 className="m-0 text-[11px] font-black uppercase leading-none tracking-[0.16em] text-slate-500 dark:text-slate-400">
                      Billing cycle
                    </h3>
                  </div>
                  <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                    {plan.prices.length} option
                    {plan.prices.length === 1 ? "" : "s"}
                  </span>
                </header>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {plan.prices.map((priceData, idx) => {
                    const period = priceData.period as Period;
                    const isSelected = selectedPeriod === period;
                    const monthlyRate =
                      plan.prices.find((p) => p.period === "MONTHLY")?.price || 0;
                    const multiplier =
                      period === "QUARTERLY"
                        ? 3
                        : period === "HALF_YEARLY"
                          ? 6
                          : period === "YEARLY"
                            ? 12
                            : 1;
                    const savings =
                      period !== "MONTHLY" && monthlyRate > 0
                        ? Math.round(
                          ((monthlyRate * multiplier - priceData.price) /
                            (monthlyRate * multiplier)) *
                          100,
                        )
                        : 0;
                    const perMonth =
                      multiplier > 1
                        ? Math.round(priceData.price / multiplier)
                        : null;
                    const isLastSingle =
                      plan.prices.length % 2 !== 0 &&
                      idx === plan.prices.length - 1;

                    return (
                      <div
                        key={period}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          setSelectedPeriod(period);
                          setAppliedCoupon(null);
                          setCouponError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedPeriod(period);
                            setAppliedCoupon(null);
                            setCouponError(null);
                          }
                        }}
                        className={`group relative flex items-center gap-3 rounded-xl border-2 p-3 text-left transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 ${
                          savings > 0 ? "pt-4" : ""
                        } ${
                          isLastSingle ? "sm:col-span-2" : ""
                        } ${
                          isSelected
                            ? "border-violet-600 bg-white shadow-[0_6px_20px_-8px_rgba(124,58,237,0.35)] ring-4 ring-violet-600/10 dark:border-violet-500 dark:bg-slate-900"
                            : "border-slate-200 bg-white hover:border-violet-300 hover:shadow-[0_4px_14px_-8px_rgba(15,23,42,0.15)] dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-violet-700"
                        }`}
                      >
                        {savings > 0 && (
                          <span className="absolute -top-2 right-3 inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-amber-950 shadow-sm">
                            <BadgePercent className="h-2.5 w-2.5" />
                            {savings}% off
                          </span>
                        )}

                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-all ${
                            isSelected
                              ? "border-violet-600 bg-violet-600 text-white"
                              : "border-slate-300 bg-white group-hover:border-violet-400 dark:border-slate-600 dark:bg-slate-900"
                          }`}
                        >
                          {isSelected && <Check className="h-2.5 w-2.5 stroke-[3.5]" />}
                        </span>

                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold leading-tight text-slate-900 dark:text-white">
                            {PERIOD_LABELS[period]}
                          </p>
                          <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                            {PERIOD_SUBLABELS[period]}
                          </p>
                        </div>

                        <div className="shrink-0 space-y-1 text-right">
                          <p className="text-sm font-black tracking-tight text-slate-900 dark:text-white">
                            ৳{priceData.price.toLocaleString()}
                          </p>
                          {perMonth && (
                            <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                              ≈ ৳{perMonth.toLocaleString()}/mo
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Coupon code */}
                {hasActiveCoupon !== false && (
                  <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                    <div className="mb-2 flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                      <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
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
                          className="h-8 shrink-0 rounded-lg border-slate-300 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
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
                          className="h-8 shrink-0 rounded-lg bg-violet-600 px-3 text-xs font-bold text-white shadow-sm transition-all hover:bg-violet-700 active:scale-95 disabled:opacity-50"
                          disabled={!couponCode.trim() || applyCouponMutation.isPending}
                          onClick={() => applyCouponMutation.mutate(couponCode)}
                        >
                          {applyCouponMutation.isPending ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <>
                              <Tag className="mr-1 h-3 w-3" /> Apply
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                    {couponError && (
                      <p className="mt-2 text-xs text-destructive">{couponError}</p>
                    )}
                    {appliedCoupon && (
                      <p className="mt-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        {appliedCoupon.coupon.benefitType === "FREE_SUBSCRIPTION"
                          ? appliedCoupon.coupon.freeOnlyAvailable
                            ? `${appliedCoupon.coupon.name}: ${appliedCoupon.coupon.freeSubscriptionMonths} free month(s) — no payment needed.`
                            : `${appliedCoupon.coupon.name}: ${appliedCoupon.coupon.freeSubscriptionMonths} free month(s) with a paid subscription.`
                          : `${appliedCoupon.coupon.name} applied — you save ৳${Number(appliedCoupon.discountAmount).toFixed(2)}`}
                      </p>
                    )}
                    {appliedCoupon?.coupon.freeOnlyAvailable && (
                      <Button type="button" className="mt-2 h-8 rounded-lg bg-violet-600 px-4 text-xs font-bold text-white shadow-sm transition-all hover:bg-violet-700 active:scale-95 disabled:opacity-50"
                        disabled={freeOfferMutation.isPending}
                        onClick={() => freeOfferMutation.mutate()}>
                        {freeOfferMutation.isPending ? (
                          <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Zap className="mr-1 h-3.5 w-3.5" />
                        )}
                        {freeOfferMutation.isPending ? "Activating..." : `Confirm ${appliedCoupon.coupon.freeSubscriptionMonths} free month(s) without payment`}
                      </Button>
                    )}
                  </div>
                )}

                {/* Continue to payment — hidden for free-only offers (no payment step) */}
                {!appliedCoupon?.coupon.freeOnlyAvailable && (
                  <div className="mt-4 flex justify-end">
                    <Button
                      onClick={() => goToPayment(selectedPeriod)}
                      className="h-8 rounded-lg bg-violet-600 px-4 text-xs font-bold text-white shadow-sm transition-all hover:bg-violet-700 active:scale-[0.99]"
                    >
                      {appliedCoupon?.coupon.benefitType === "FREE_SUBSCRIPTION"
                        ? `Redeem ${appliedCoupon.coupon.freeSubscriptionMonths} free month(s) & Continue`
                        : "Continue"}
                      <ChevronRight className="ml-1 h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </section>
            )}

            {/* ══════════ STEP 2: ORDER SUMMARY ══════════ */}
            {showPaymentStep && (
              <section
                key="step-2"
                className="space-y-4 animate-in fade-in slide-in-from-right-3 duration-300"
              >
                {/* Selected period banner */}
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-violet-50/60 p-3 dark:border-violet-900/60 dark:bg-violet-950/20">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-600 text-white">
                      <Check className="h-4 w-4 stroke-[3]" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-black uppercase tracking-[0.14em] text-violet-700 dark:text-violet-300">
                        Selected period
                      </p>
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {PERIOD_LABELS[selectedPeriod]} ·{" "}
                        {PERIOD_SUBLABELS[selectedPeriod]}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowPaymentStep(false)}
                    className="h-8 shrink-0 rounded-lg border-violet-300 px-3 text-xs font-bold text-violet-700 hover:bg-violet-100 hover:text-violet-800 dark:border-violet-700 dark:text-violet-300 dark:hover:bg-violet-950/60"
                  >
                    <Pencil className="mr-1 h-3 w-3" />
                    Change period
                  </Button>
                </div>

                {/* Receipt card */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center gap-2.5 border-b border-dashed border-slate-200 px-4 py-3 dark:border-slate-700">
                    <div className="rounded-lg bg-violet-100 p-1.5 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                      <Receipt className="h-4 w-4" />
                    </div>
                    <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
                      Order summary
                    </p>
                  </div>

                  <dl className="space-y-2.5 px-4 py-4 text-sm">
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-slate-600 dark:text-slate-400">
                        {plan.name} · {PERIOD_LABELS[selectedPeriod]}
                      </dt>
                      <dd className="shrink-0 text-right font-semibold text-slate-900 dark:text-white">
                        ৳{Number(selectedPrice?.price ?? 0).toFixed(2)}
                      </dd>
                    </div>
                    {appliedCoupon?.coupon.benefitType === "DISCOUNT" && (
                      <div className="flex items-center justify-between gap-4">
                        <dt className="flex min-w-0 items-center gap-1 text-emerald-700 dark:text-emerald-300">
                          <Tag className="h-3 w-3 shrink-0" />
                          <span className="truncate font-medium">
                            Discount ({appliedCoupon.coupon.name})
                          </span>
                        </dt>
                        <dd className="shrink-0 text-right font-bold text-emerald-700 dark:text-emerald-300">
                          -৳{Number(appliedCoupon.discountAmount).toFixed(2)}
                        </dd>
                      </div>
                    )}
                    {appliedCoupon?.coupon.benefitType === "FREE_SUBSCRIPTION" && (
                      <div className="flex items-center justify-between gap-4 text-emerald-700 dark:text-emerald-300">
                        <dt>Bonus subscription</dt>
                        <dd>{appliedCoupon.coupon.freeSubscriptionMonths} free month(s) after payment</dd>
                      </div>
                    )}
                    {appliedCoupon && (
                      <div className="flex items-center justify-between gap-4 border-t border-dashed border-slate-200 pt-2 dark:border-slate-700">
                        <dt className="font-semibold text-slate-700 dark:text-slate-300">
                          Net total
                        </dt>
                        <dd className="shrink-0 text-right font-bold text-slate-900 dark:text-white">
                          ৳{netPrice.toFixed(2)}
                        </dd>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-4">
                      <dt className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
                        <Info className="h-3 w-3 shrink-0" />
                        <span>
                          Gateway fee
                          {selectedPrice?.allowGatewayCharge &&
                            selectedPrice.paymentChargePercentage
                            ? ` (${selectedPrice.paymentChargePercentage}%)`
                            : ""}
                        </span>
                      </dt>
                      <dd className="shrink-0 text-right font-semibold text-amber-600 dark:text-amber-400">
                        ৳{paymentCharge.toFixed(2)}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex items-center justify-between gap-4 border-t border-slate-100 bg-gradient-to-r from-violet-50 to-indigo-50 px-4 py-3.5 dark:border-slate-800 dark:from-violet-950/40 dark:to-indigo-950/30">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      Total payable
                    </span>
                    <span className="text-xl font-black tracking-tight text-violet-700 dark:text-violet-300">
                      ৳{totalPayable.toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <p className="text-xs leading-relaxed text-emerald-900 dark:text-emerald-200">
                    You'll be redirected to{" "}
                    <span className="font-bold">SSLCommerz</span> to pay securely.
                    Your subscription is activated or scheduled after payment
                    verification.
                  </p>
                </div>
              </section>
            )}

            {/* ══════════ FREE TRIAL ══════════ */}
            {!showPaymentStep && showFreeTrial && plan.isFreeTrialAllowed && (
              <section className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-indigo-50 p-4 dark:border-violet-900/60 dark:from-violet-950/40 dark:via-slate-900 dark:to-indigo-950/30">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-black uppercase tracking-[0.14em] text-violet-700 dark:text-violet-300">
                      <Zap className="h-3 w-3" /> Free trial
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {(plan.freeTrialDuration ?? 0) > 0
                        ? `${plan.freeTrialDuration}-day risk-free access. No card required.`
                        : "Instant free trial access."}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    className="h-8 shrink-0 rounded-xl bg-violet-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-violet-700 active:scale-95 disabled:opacity-60"
                    disabled={freeTrialPending || !onStartFreeTrial}
                    onClick={() => onStartFreeTrial?.()}
                  >
                    {freeTrialPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <>
                        <Zap className="mr-1 h-3.5 w-3.5" /> Start trial
                      </>
                    )}
                  </Button>
                </div>
              </section>
            )}

            {/* ══════════ FEATURES ══════════ */}
            {!showPaymentStep && (
              <section>
                <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                      What's included
                    </h3>
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      · Up to {plan.maxTurfs}{" "}
                      {plan.maxTurfs === 1 ? "turf" : "turfs"}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                    {plan.features.map((feature, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-400"
                      >
                        <Check className="h-3 w-3 shrink-0 text-violet-600 dark:text-violet-400" />
                        {feature.name}
                        {feature.type === "PREMIUM" && (
                          <CheckCircle2 className="h-3 w-3 shrink-0 text-amber-500" />
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              </section>
            )}
          </div>
        </div>

        {/* ─────────── STICKY FOOTER CTA ─────────── */}
        {showPaymentStep && (
          <div className="border-t border-slate-200 bg-white/90 px-5 py-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90 sm:px-6">
            <div className="mb-2 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setShowPaymentStep(false)}
                className="inline-flex items-center gap-1 font-semibold text-slate-500 transition hover:text-violet-700 dark:text-slate-400 dark:hover:text-violet-300"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
              <span className="font-semibold text-slate-500 dark:text-slate-400">
                Total:{" "}
                <span className="font-black text-slate-900 dark:text-white">
                  ৳{totalPayable.toFixed(2)}
                </span>
              </span>
            </div>
            <Button
              className="group relative h-12 w-full overflow-hidden rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 font-bold text-white shadow-[0_10px_25px_-10px_rgba(124,58,237,0.7)] transition-all hover:from-violet-700 hover:to-indigo-700 active:scale-[0.99] disabled:opacity-60"
              disabled={paymentMutation.isPending || !selectedPrice}
              onClick={() => paymentMutation.mutate(selectedPeriod)}
            >
              {paymentMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CreditCard className="mr-2 h-4 w-4 transition-transform group-hover:scale-110" />
              )}
              {paymentMutation.isPending
                ? "Connecting to SSLCommerz..."
                : `Pay ৳${totalPayable.toFixed(2)} securely`}
            </Button>
            <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <ShieldCheck className="h-3 w-3" />
              Encrypted checkout via SSLCommerz
            </p>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/* ───────── Small helper component for step indicator ───────── */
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