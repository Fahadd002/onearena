"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Loader2,
  Zap,
  Check,
  ArrowRight,
  ArrowLeft,
  BarChart3,
  UserPlus,
  Sparkles,
  CheckCircle2,
  Lock,
  Crown,
  CreditCard,
  ChevronRight,
  ShieldCheck,
  Receipt,
  BadgePercent,
  CalendarDays,
  Info,
  Pencil,
  Tag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { ApiResponse } from "@/types/api.type";
import { getSubscriptionCheckoutErrorMessage } from "@/lib/api/errorHandler";
import { toast } from "sonner";
import { API_ENDPOINTS } from "@/lib/api/config";
import { httpClient } from "@/lib/axios/httpClient";
import { getOwnerProfile } from "../_action";
import {
  getCurrentSubscriptionClient,
  getSubscriptionPlansClient,
  activateFreeTrialClient,
  fetchSubscriptionOfferClient,
  fetchSubscriptionCouponActiveClient,
} from "../_client-api";
import { OwnerProfile, SubscriptionPlan, OwnerSubscription, CouponValidation, SubscriptionOffer } from "../_types";
import OwnerProfileHeader from "../_components/OwnerProfileHeader";
import { formatDate as formatDisplayDate } from "@/lib/time-utils";
import SubscriptionCheckoutSheet from "@/components/subscription/SubscriptionCheckoutSheet";
import Swal from "sweetalert2";
import confetti from "canvas-confetti";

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

async function showSubscriptionGiftReward(text: string) {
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

export default function SubscriptionStepPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [hoveredCardIndex, setHoveredCardIndex] = useState<number | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [drawerPlan, setDrawerPlan] = useState<SubscriptionPlan | null>(null);

  const { data: profileData, isLoading: profileLoading } = useQuery({
    queryKey: ["owner-profile"],
    queryFn: async () => {
      const res = await getOwnerProfile();
      if (!res.success) throw new Error(res.message);
      return (res as ApiResponse<OwnerProfile>).data ?? null;
    },
    staleTime: 30000,
  });

  const { data: plansData, isLoading: plansLoading } = useQuery({
    queryKey: ["subscription-plans"],
    queryFn: async () => {
      const res = await getSubscriptionPlansClient();
      if (!res.success) throw new Error(res.message);
      return (res as ApiResponse<SubscriptionPlan[]>).data ?? [];
    },
    staleTime: 60000,
  });

  const { data: subscriptionData } = useQuery({
    queryKey: ["owner-subscription"],
    queryFn: async () => {
      const res = await getCurrentSubscriptionClient();
      if (!res.success) throw new Error(res.message);
      return (res as ApiResponse<OwnerSubscription | null>).data ?? null;
    },
    enabled: !!profileData,
    refetchInterval: (query) =>
      query.state.data?.hasPendingSubscriptionPayment ? 30000 : false,
  });

  useEffect(() => {
    if (!profileLoading && !profileData) {
      router.push("/owner-profile/profile");
    }
  }, [profileData, profileLoading, router]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get("payment");
    const rewardMessage = url.searchParams.get("rewardMessage");
    if (!result) return;
    url.searchParams.delete("payment");
    url.searchParams.delete("rewardMessage");
    url.searchParams.delete("giftName");
    url.searchParams.delete("giftQuantity");
    window.history.replaceState(window.history.state, "", url.toString());
    if (result === "success") {
      if (rewardMessage) {
        void showSubscriptionGiftReward(rewardMessage);
      } else {
        toast.success("Payment verified. Your subscription is active or scheduled.");
      }
    } else if (result === "pending") {
      toast.info(
        "Payment is being verified. Check your subscription again shortly.",
      );
    } else if (result === "fail") {
      toast.error("Payment failed. Wait for confirmation before trying again.");
    } else if (result === "cancel") {
      toast.info("Payment cancelled. Wait for confirmation before trying again.");
    }
    void queryClient.invalidateQueries({ queryKey: ["owner-subscription"] });
    void queryClient.invalidateQueries({ queryKey: ["owner-profile"] });
  }, [queryClient]);

  const activePlanId = subscriptionData?.plan?.id ?? null;

  const hasActivePaidSubscription =
    Boolean(subscriptionData) &&
    (subscriptionData?.status === "ACTIVE" ||
      subscriptionData?.status === "EXPIRING");

  const documentsSubmitted =
    profileData?.verificationStatus === "SUBMITTED" ||
    profileData?.verificationStatus === "APPROVED";

  const hasPaidPlanSubscription = hasActivePaidSubscription;

  const activateFreeTrialMutation = useMutation({
    mutationFn: async () => {
      const res = await activateFreeTrialClient();
      if (!res.success) throw new Error(res.message);
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["owner-profile"] });
      queryClient.invalidateQueries({ queryKey: ["owner-subscription"] });
      toast.success("Free trial activated successfully!");
      setDrawerPlan(null);
    },
    onError: (err: Error) =>
      toast.error(err.message || "Failed to activate free trial"),
  });

  // Checkout logic (coupon + payment) is handled by SubscriptionCheckoutSheet.

  const formatDate = (dateString: string) =>
    formatDisplayDate(dateString, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  const getStatusColor = (status: string) => {
    switch (status) {
      case "ACTIVE":
        return "text-emerald-600 dark:text-emerald-400";
      case "FREE_TRIAL":
        return "text-purple-600 dark:text-purple-400";
      case "EXPIRING":
        return "text-amber-600 dark:text-amber-400";
      case "EXPIRED":
        return "text-red-600 dark:text-red-400";
      case "CANCELLED":
        return "text-slate-600 dark:text-slate-400";
      default:
        return "text-slate-500 dark:text-slate-500";
    }
  };

  const getStatusLabel = (status: string) =>
    status === "FREE_TRIAL" ? "Free Trial" : status;

  const planThemes = [
    {
      textClass: "text-[#6824d6]",
      gradientClass: "from-violet-50 via-white to-purple-50",
      borderClass: "border-[#6824d6]",
      activeGlow: "shadow-[0_0_25px_rgba(104,36,214,0.45)]",
      badgeBg: "bg-[#6824d6]/10 text-[#6824d6]",
      icon: BarChart3,
    },
    {
      textClass: "text-[#fe3258]",
      gradientClass: "from-rose-50 via-white to-pink-50",
      borderClass: "border-[#fe3258]",
      activeGlow: "shadow-[0_0_25px_rgba(254,50,88,0.45)]",
      badgeBg: "bg-[#fe3258]/10 text-[#fe3258]",
      icon: UserPlus,
    },
    {
      textClass: "text-[#0d8261]",
      gradientClass: "from-teal-50 via-white to-cyan-50",
      borderClass: "border-[#4ccda7]",
      activeGlow: "shadow-[0_0_25px_rgba(76,205,167,0.45)]",
      badgeBg: "bg-teal-500/10 text-[#0d8261]",
      icon: Sparkles,
    },
  ];

  const sortedPlans = useMemo(
    () =>
      (plansData || [])
        .filter((plan) => plan.active)
        .sort((a, b) => a.tierLevel - b.tierLevel),
    [plansData],
  );

  const isFreeTrial = (plan: SubscriptionPlan) => plan.isFreeTrialAllowed;

  const openDrawer = (plan: SubscriptionPlan) => {
    if (hasPaidPlanSubscription || !documentsSubmitted) return;
    setDrawerPlan(plan);
    setSelectedPlanId(plan.id);
  };

  const closeDrawer = () => {
    setDrawerPlan(null);
  };

  if (profileLoading || !profileData) {
    return (
      <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 pb-16 font-sans">
        <div className="container mx-auto max-w-6xl px-4 pt-4 pb-8 lg:px-8 space-y-6">
          <div className="flex justify-end">
            <Skeleton className="h-6 w-48 rounded-xl" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-[26rem] w-full rounded-2xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 pb-16 font-sans antialiased selection:bg-purple-500 selection:text-white">
      <OwnerProfileHeader profile={profileData} />

      <div className="container mx-auto max-w-6xl px-4 pt-4 pb-8 lg:px-8">
        {subscriptionData?.status === "EXPIRED" && (
          <Alert className="mb-6 border-amber-500/30 bg-amber-500/10">
            <AlertCircle className="h-5 w-5 text-amber-600" />
            <AlertTitle>Subscription expired</AlertTitle>
            <AlertDescription>
              Select a plan and submit payment to renew. Access will resume
              after payment confirmation.
            </AlertDescription>
          </Alert>
        )}
        {!documentsSubmitted && (
          <Alert className="mb-6 border-violet-500/30 bg-violet-500/10">
            <Lock className="h-5 w-5 text-violet-600" />
            <AlertTitle>Subscription locked</AlertTitle>
            <AlertDescription>
              Complete your document upload first. Once your documents are
              submitted and verified, you can select a subscription plan.
            </AlertDescription>
          </Alert>
        )}

        {subscriptionData && (
          <div className="flex justify-end mb-6 text-xs sm:text-sm text-right leading-relaxed font-sans">
            <p className="text-slate-800 dark:text-slate-200 flex items-center justify-end gap-1.5 flex-wrap">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
              <span className="hidden sm:inline">Plan:</span>{" "}
              {subscriptionData.plan.name}
              <span className="hidden sm:inline mx-1.5">·</span>
              <span
                className={`uppercase font-black tracking-wide ${getStatusColor(
                  subscriptionData.status,
                )}`}
              >
                {getStatusLabel(subscriptionData.status)}
              </span>
              <span className="hidden sm:inline"> · </span>
              <span className="hidden sm:inline">
                {formatDate(subscriptionData.endDate)}
              </span>
            </p>
          </div>
        )}

        {plansLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 justify-items-stretch items-stretch max-w-6xl mx-auto">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-[26rem] w-full rounded-2xl" />
            ))}
          </div>
        ) : sortedPlans.length === 0 ? (
          <Alert className="border-amber-500/30 bg-amber-500/10 max-w-xl mx-auto rounded-2xl animate-in fade-in zoom-in-95 duration-300">
            <AlertCircle className="h-5 w-5 text-amber-600" />
            <AlertTitle className="text-amber-900 dark:text-amber-200 font-bold">
              No Plans Available
            </AlertTitle>
            <AlertDescription className="text-amber-800 dark:text-amber-300 text-xs">
              Subscription plans are not set up yet. Please contact system
              support.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 justify-items-stretch items-stretch max-w-6xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
            {sortedPlans.map((plan, index) => {
              const theme = planThemes[index % planThemes.length];
              const IconComponent = theme.icon;
              const isHovered = hoveredCardIndex === index;
              const isCurrentActive =
                activePlanId === plan.id &&
                subscriptionData?.status !== "EXPIRED";
              const isUserSelected = selectedPlanId === plan.id;
              const isHighlighted = isCurrentActive || isUserSelected;
              const isFree = isFreeTrial(plan);
              const isCardDisabled =
                hasPaidPlanSubscription || !documentsSubmitted;

              const monthlyPrice =
                plan.prices.find((p) => p.period === "MONTHLY")?.price ?? 0;

              const sortedFeatures = [...plan.features].sort((a, b) => {
                const aPremium = a.type === "PREMIUM" ? 0 : 1;
                const bPremium = b.type === "PREMIUM" ? 0 : 1;
                return aPremium - bPremium;
              });

              return (
                <div
                  key={plan.id}
                  onMouseEnter={() =>
                    !isCardDisabled && setHoveredCardIndex(index)
                  }
                  onMouseLeave={() =>
                    !isCardDisabled && setHoveredCardIndex(null)
                  }
                  onClick={() => openDrawer(plan)}
                  className={`w-full h-full min-h-[26rem] transition-all duration-300 ease-out relative flex ${
                    isCardDisabled
                      ? "opacity-65 cursor-not-allowed filter grayscale-[20%]"
                      : "cursor-pointer active:scale-98"
                  } ${
                    !isCardDisabled && (isHovered || isHighlighted)
                      ? "-translate-y-2.5"
                      : "translate-y-0"
                  }`}
                >
                  <div
                    className={`relative w-full h-full rounded-2xl p-4 flex flex-col transition-all duration-300 border-2 ${
                      isHighlighted
                        ? `${theme.borderClass} ${theme.activeGlow}`
                        : "border-transparent shadow-[0_8px_20px_rgba(0,0,0,0.04)] hover:shadow-[0_12px_30px_rgba(0,0,0,0.06)]"
                    } bg-gradient-to-br ${theme.gradientClass} dark:from-slate-900 dark:via-slate-950 dark:to-slate-900`}
                  >
                    {isHighlighted && (
                      <div className="absolute -top-3.5 left-0 right-0 mx-auto w-max z-20 animate-in zoom-in duration-200">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-white text-slate-900 shadow-lg border border-slate-200">
                          <CheckCircle2
                            className={`w-3.5 h-3.5 ${theme.textClass}`}
                          />
                          {isCurrentActive ? "Active" : "Selected"}
                        </span>
                      </div>
                    )}

                    <div className="relative flex-1 bg-white/90 dark:bg-slate-900/90 rounded-xl p-4 flex flex-col transition-colors duration-300 shadow-xs overflow-hidden">
                      <div className="flex items-center justify-between gap-3">
                        <div
                          className={`p-2.5 rounded-xl ${theme.badgeBg} transition-transform duration-300 hover:scale-105 shrink-0`}
                        >
                          <IconComponent className="w-6 h-6" />
                        </div>
                        <p
                          className={`font-black text-lg sm:text-xl capitalize tracking-tight text-right ${theme.textClass}`}
                        >
                          {plan.name}
                        </p>
                      </div>

                      <div className="my-2.5">
                        <div
                          className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-xl border border-current/10 ${theme.badgeBg} dark:bg-slate-800/80`}
                        >
                          <span className="text-[10px] sm:text-xs font-medium opacity-80">
                            From
                          </span>
                          <span className="text-xl sm:text-2xl font-extrabold tracking-tight">
                            ৳
                          </span>
                          <span className="text-base sm:text-lg font-extrabold tracking-tight">
                            {monthlyPrice.toLocaleString()}
                          </span>
                          <span className="text-[10px] sm:text-xs font-semibold opacity-75">
                            /mo
                          </span>
                        </div>
                      </div>

                      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
                        <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 p-0 m-0 list-none">
                          <li className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-1.5 h-1.5 rounded-full bg-gradient-to-br ${theme.gradientClass} border border-slate-200/60 dark:border-slate-700 shrink-0`}
                            />
                            <span className="font-bold text-slate-800 dark:text-slate-200 text-[11px] sm:text-xs">
                              Up to {plan.maxTurfs}{" "}
                              {plan.maxTurfs === 1 ? "Turf" : "Turfs"}
                            </span>
                          </li>
                          {sortedFeatures.map((feat, i) => (
                            <li
                              key={i}
                              className="flex items-center gap-2 min-w-0"
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full bg-gradient-to-br ${theme.gradientClass} border border-slate-200/60 dark:border-slate-700 shrink-0`}
                              />
                              <span className="truncate text-[10px] sm:text-xs">
                                {feat.name}
                              </span>
                              {feat.type === "PREMIUM" && (
                                <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="flex items-center justify-between font-bold text-xs capitalize z-10 px-1 pt-3 pb-0.5">
                      <span className="text-slate-700 dark:text-slate-200 text-xs font-bold tracking-wide">
                        {!documentsSubmitted
                          ? "Locked"
                          : isCardDisabled
                            ? ""
                            : isFree
                              ? (plan.freeTrialDuration ?? 0) > 0
                                ? `Try ${plan.freeTrialDuration} ${plan.freeTrialDuration === 1 ? "day" : "days"} Free`
                                : "Start Free"
                              : isHighlighted
                                ? "Manage Plan"
                                : "Get Started"}
                      </span>
                      {!documentsSubmitted ? (
                        <Lock className="w-4 h-4 text-slate-400" />
                      ) : isCardDisabled ? (
                        <Lock className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ArrowRight
                          className={`w-4 h-4 transition-transform duration-300 ${theme.textClass} ${
                            isHovered || isHighlighted
                              ? "translate-x-1.5"
                              : "translate-x-0"
                          }`}
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <SubscriptionCheckoutSheet
        plan={drawerPlan}
        open={Boolean(drawerPlan)}
        onClose={closeDrawer}
        invalidateKey="owner-subscription"
        showFreeTrial
        onStartFreeTrial={() => activateFreeTrialMutation.mutate()}
        freeTrialPending={activateFreeTrialMutation.isPending}
      />
    </div>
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