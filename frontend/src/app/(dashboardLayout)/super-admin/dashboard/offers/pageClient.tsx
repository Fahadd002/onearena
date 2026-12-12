"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUpDown, Edit, Eye, Plus, Tag, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TableEmptyState, TableLoadingState } from "@/components/common/TableStates";
import { TablePagination } from "@/components/common/TablePagination";
import { usePagination } from "@/hooks/usePagination";
import { useSearch } from "@/context/SearchContext";
import { useSort } from "@/hooks/useSort";
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import { formatDdMmmYyyy } from "@/lib/time-utils";
import { getFileUrl } from "@/lib/utils";
import type { PaginationMeta } from "@/types/api.type";
import { createCouponAction, updateCouponAction, uploadCouponImageAction } from "./_actions";
import {
  offerFormSchema,
  offerSchema,
  isEligibleSubscriptionPeriod,
  type OfferPayload,
  type OfferFormValues,
  type FixedPeriod,
} from "./schema";
import { CardImageUpload } from "./_components/CardImageUpload";
import { TermsEditor } from "./_components/TermsEditor";

type Audience = "OWNER" | "USER";
type OfferOn = "SUBSCRIPTION" | "BOOKING";
type Status = "ACTIVE" | "INACTIVE";
type BenefitType = "DISCOUNT" | "GIFT" | "FREE_BOOKING" | "FREE_SUBSCRIPTION";
type DiscountType = "FIXED" | "PERCENTAGE";
type DiscountDetail = {
  turfId: string | null;
  subscriptionPriceId: string | null;
  discountType: DiscountType;
  discountValue: string;
  label: string;
};
type EligibilityType =
  | "ALL_USERS"
  | "FIRST_BOOKING"
  | "FIRST_SUBSCRIPTION"
  | "MINIMUM_MONTHS_SUBSCRIPTION"
  | "MINIMUM_BOOKINGS";

interface Offer {
  id: string;
  code: string | null;
  name: string;
  description: string;
  audience: Audience;
  offerOn: OfferOn;
  status: Status;
  campaignStarts: string;
  campaignEnds: string | null;
  couponApplicableDateFrom: string | null;
  couponApplicableDateTo: string | null;
  usageLimit: number | null;
  usageLimitPerUser: number;
  usedCount: number;
  pendingCount?: number;
  cardImage: string | null;
  termsAndCondition: string | null;
  benefitType: BenefitType;
  giftName: string | null;
  giftQuantity: number | null;
  freeSlotQuantity: number | null;
  freeSubscriptionMonths: number | null;
  discountType: DiscountType | null;
  discountValue: string | null;
  allowAllTurf: boolean;
  details: Array<{
    id: string;
    discountType: DiscountType | null;
    subscriptionPriceId: string | null;
    turfId: string | null;
    discountValue: string | null;
    turf?: { id: string; name: string } | null;
  }>;
  eligibility: {
    type: EligibilityType;
    minimumBookings: number | null;
    minimumFixedPeriod: FixedPeriod | null;
  };
  turfs: Array<{ turfId: string; turf: { id: string; name: string } }>;
  createdBy: string;
  declaredByUser?: { id: string; name: string; email: string } | null;
  createdAt: string;
}

interface TurfOption {
  id: string;
  name: string;
}

interface SubscriptionPlanOption {
  id: string;
  name: string;
  prices: Array<{ id: string; period: FixedPeriod; price: string | number }>;
}

const toDateInput = (date: Date) => {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const toDayIso = (value: string, endOfDay: boolean) => {
  if (!value) return null;
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(
    year,
    month - 1,
    day,
    endOfDay ? 23 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 999 : 0,
  );
  return date.toISOString();
};

// Keep a typed discount value within its allowed range: percentage caps at 100,
// fixed amount caps at the target price.
const clampToLimit = (value: string, limit: number) => {
  if (value === "") return value;
  const num = Number(value);
  if (Number.isNaN(num)) return value;
  return num > limit ? String(limit) : value;
};

const defaultValues: OfferPayload = {
  code: "",
  name: "",
  description: "",
  audience: "OWNER",
  offerOn: "SUBSCRIPTION",
  campaignStarts: toDateInput(new Date()),
  campaignEnds: toDateInput(new Date(Date.now() + 30 * 86400000)),
  couponApplicableDateFrom: null,
  couponApplicableDateTo: null,
  usageLimit: null,
  usageLimitPerUser: 1,
  status: "ACTIVE",
  cardImage: null,
  termsAndCondition: null,
  benefitType: "DISCOUNT",
  eligibility: { type: "FIRST_SUBSCRIPTION" },
  turfIds: [],
  allowAllTurf: false,
};

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/60 pb-2 last:border-0 last:pb-0">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-medium text-foreground">{value}</span>
    </div>
  );
}

const benefitTypeLabel = (benefitType: BenefitType) =>
  ({
    DISCOUNT: "Discount",
    GIFT: "Physical Gift",
    FREE_BOOKING: "Free Slot Booking",
    FREE_SUBSCRIPTION: "Free Subscription",
  })[benefitType];

const eligibilityLabel = (offer: Offer) => {
  switch (offer.eligibility.type) {
    case "FIRST_SUBSCRIPTION":
      return "First-time subscribers only";
    case "MINIMUM_MONTHS_SUBSCRIPTION":
      return offer.eligibility.minimumFixedPeriod
        ? `Minimum ${offer.eligibility.minimumFixedPeriod.split("_").join(" ").toLowerCase()} subscription period`
        : "Minimum subscription period not set";
    case "ALL_USERS":
      return "All users";
    case "FIRST_BOOKING":
      return "First booking only";
    case "MINIMUM_BOOKINGS":
      return `${offer.eligibility.minimumBookings} slots in a calendar month`;
    default:
      return offer.eligibility.type;
  }
};

const offerDetailLabel = (detail: Offer["details"][number]) => {
  if (detail.turf) return detail.turf.name;
  if (detail.turfId) return detail.turfId;
  if (detail.subscriptionPriceId) return detail.subscriptionPriceId;
  return "All";
};

export default function OffersPage() {
  const queryClient = useQueryClient();
  const pagination = usePagination(10);
  const { sortField, sortDirection, handleSort, getSortParams } = useSort("createdAt", "desc");
  const { registerHandler, unregisterHandler, setPlaceholder } = useSearch();
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewTarget, setViewTarget] = useState<Offer | null>(null);
  const [cardImageFile, setCardImageFile] = useState<File | null>(null);
  const [benefitType, setBenefitType] = useState<BenefitType>("DISCOUNT");
  const [discountDetails, setDiscountDetails] = useState<DiscountDetail[]>([]);
  const [allowAll, setAllowAll] = useState(false);
  const [allowAllValue, setAllowAllValue] = useState("");
  const [allTurfDiscountType, setAllTurfDiscountType] = useState<DiscountType>("PERCENTAGE");
  const [allTurfDiscountValue, setAllTurfDiscountValue] = useState("");
  const [showTerms, setShowTerms] = useState(false);
  const [showCardImage, setShowCardImage] = useState(false);
  const [giftName, setGiftName] = useState("");
  const [giftQuantity, setGiftQuantity] = useState("1");
  const [freeSlotQuantity, setFreeSlotQuantity] = useState("1");
  const [freeSubscriptionMonths, setFreeSubscriptionMonths] = useState("1");
  const [eligibilityType, setEligibilityType] = useState<EligibilityType>("FIRST_SUBSCRIPTION");
  const [minimumBookings, setMinimumBookings] = useState("10");
  const [minimumFixedPeriod, setMinimumFixedPeriod] = useState<FixedPeriod>("YEARLY");
  const [selectedTurfIds, setSelectedTurfIds] = useState<string[]>([]);
  const [turfPage, setTurfPage] = useState(1);

  const form = useForm<OfferFormValues, unknown, OfferPayload>({
    resolver: zodResolver(offerFormSchema),
    defaultValues,
  });
  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = form;

  useEffect(() => {
    setPlaceholder("Search offers...");
    const handler = (value: string) => {
      setSearch(value);
      pagination.resetPage();
    };
    registerHandler(handler);
    return () => unregisterHandler();
  }, [registerHandler, unregisterHandler, setPlaceholder, pagination]);

  const offersQuery = useQuery({
    queryKey: ["offers", search, sortField, sortDirection, pagination.page, pagination.pageSize],
    queryFn: async () => {
      const { sortBy, sortOrder } = getSortParams();
      const result = await httpClient.get<Offer[]>(API_ENDPOINTS.offers.list, {
        params: { search, sortBy, sortOrder, page: pagination.page, limit: pagination.pageSize },
      });
      return {
        data: result.data ?? [],
        meta: result.meta ?? { page: 1, limit: 10, total: 0, totalPages: 0 },
      };
    },
  });

  const turfsQuery = useQuery({
    queryKey: ["offer-turfs", turfPage],
    enabled: watch("offerOn") === "BOOKING",
    queryFn: async () => {
      const result = await httpClient.get<{ data: TurfOption[]; meta: PaginationMeta }>(
        API_ENDPOINTS.marketplace.superAdminTurfs,
        { params: { page: turfPage, limit: 10 } },
      );
      if (!result.data) throw new Error("Unable to load turfs");
      return result.data;
    },
  });

  const plansQuery = useQuery({
    queryKey: ["offer-subscription-plans"],
    enabled: watch("offerOn") === "SUBSCRIPTION" && benefitType === "DISCOUNT",
    queryFn: async () => {
      const result = await httpClient.get<SubscriptionPlanOption[]>(API_ENDPOINTS.subscription.subsCriptionPlans);
      if (!result.data) throw new Error("Unable to load subscription prices");
      return result.data;
    },
  });

  useEffect(() => {
    if (offersQuery.data?.meta.total !== undefined) pagination.setTotal(offersQuery.data.meta.total);
  }, [offersQuery.data?.meta.total, pagination]);

  // First-time offers are limited to a single use per user.
  useEffect(() => {
    if (eligibilityType === "FIRST_SUBSCRIPTION" || eligibilityType === "FIRST_BOOKING") {
      setValue("usageLimitPerUser", 1);
    }
  }, [eligibilityType, setValue]);

  const turfs = turfsQuery.data?.data ?? [];
  const plans = plansQuery.data ?? [];
  const eligiblePlans = plans.map((plan) => ({
    ...plan,
    eligiblePrices: plan.prices.filter((price) =>
      isEligibleSubscriptionPeriod(
        price.period,
        eligibilityType === "MINIMUM_MONTHS_SUBSCRIPTION" ? minimumFixedPeriod : null,
      )),
  }));
  const sharedDiscountType = discountDetails.find((detail) =>
    eligiblePlans.some((plan) => plan.eligiblePrices.some((price) => price.id === detail.subscriptionPriceId)),
  )?.discountType ?? "PERCENTAGE";
  const getSubscriptionDetails = (includeAll: boolean) => eligiblePlans.flatMap((plan) => {
    const enabled = includeAll || discountDetails.some((detail) =>
      plan.prices.some((price) => price.id === detail.subscriptionPriceId));
    if (!enabled) return [];
    return plan.eligiblePrices.map((price) =>
      discountDetails.find((detail) => detail.subscriptionPriceId === price.id) ?? {
        turfId: null,
        subscriptionPriceId: price.id,
        discountType: includeAll ? sharedDiscountType : "PERCENTAGE" as DiscountType,
        discountValue: "",
        label: `${plan.name} - ${price.period.split("_").join(" ")} - ${price.price}`,
      });
  });
  const visibleSubscriptionDetails = getSubscriptionDetails(allowAll);
  const offers = offersQuery.data?.data ?? [];
  const meta = offersQuery.data?.meta;

  const resetForm = () => {
    setEditingId(null);
    reset(defaultValues);
    setCardImageFile(null);
    setBenefitType("DISCOUNT");
    setDiscountDetails([]);
    setAllowAll(false);
    setAllowAllValue("");
    setAllTurfDiscountType("PERCENTAGE");
    setAllTurfDiscountValue("");
    setShowTerms(false);
    setShowCardImage(false);
    setGiftName("");
    setGiftQuantity("1");
    setFreeSlotQuantity("1");
    setFreeSubscriptionMonths("1");
    setMinimumFixedPeriod("YEARLY");
    setEligibilityType("FIRST_SUBSCRIPTION");
    setMinimumBookings("10");
    setSelectedTurfIds([]);
    setTurfPage(1);
  };

  const createMutation = useMutation({
    mutationFn: async (payload: OfferPayload) => {
      const result = await createCouponAction(payload);
      if (!result.success) throw new Error(result.message);
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["offers"] });
      resetForm();
      toast.success("Offer created successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: OfferPayload }) => {
      const result = await updateCouponAction(id, values);
      if (!result.success) throw new Error(result.message);
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["offers"] });
      resetForm();
      toast.success("Offer updated successfully");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const submit = async (data: OfferPayload) => {
    let benefit: Pick<OfferPayload, "benefitType" | "details" | "discountType" | "discountValue" | "giftName" | "giftQuantity" | "freeSlotQuantity" | "freeSubscriptionMonths">;
    if (benefitType === "DISCOUNT") {
      if (data.allowAllTurf && data.offerOn === "BOOKING") {
        const value = Number(allTurfDiscountValue);
        if (!allTurfDiscountValue.trim() || !Number.isFinite(value) || value <= 0 ||
          (allTurfDiscountType === "PERCENTAGE" && value > 100)) {
          return toast.error("Enter a valid discount value (percentage must be 1–100)");
        }
        benefit = { benefitType, discountType: allTurfDiscountType, discountValue: value, details: [] };
      } else {
        if (data.offerOn === "SUBSCRIPTION" && !plansQuery.isSuccess) {
          return toast.error("Subscription prices must be loaded before saving");
        }
        if (data.offerOn === "SUBSCRIPTION" && discountDetails.some((detail) =>
          detail.subscriptionPriceId && !plans.some((plan) => plan.prices.some((price) => price.id === detail.subscriptionPriceId)))) {
          return toast.error("A selected subscription price is unavailable. Please reload or contact an administrator.");
        }
        const selectedDetails = data.offerOn === "SUBSCRIPTION"
          ? visibleSubscriptionDetails.map((detail) => ({
            ...detail,
            discountValue: allowAll ? allowAllValue : detail.discountValue,
          }))
          : discountDetails;
        const normalized = selectedDetails
          .filter((detail) => detail.discountValue.trim() !== "")
          .map((detail) => ({
            turfId: detail.turfId,
            subscriptionPriceId: detail.subscriptionPriceId,
            discountType: detail.discountType,
            discountValue: Number(detail.discountValue),
          }));
        if (normalized.length === 0) return toast.error("Set a discount value for at least one price or turf");
        const invalid = normalized.some((detail) => !Number.isFinite(detail.discountValue) || detail.discountValue <= 0 || (detail.discountType === "PERCENTAGE" && detail.discountValue > 100));
        if (invalid) return toast.error("Each discount needs a valid value (percentage must be 1–100)");
        benefit = { benefitType, details: normalized };
      }
    } else if (benefitType === "GIFT") {
      if (!giftName.trim()) return toast.error("Enter a gift name");
      benefit = {
        benefitType,
        giftName: giftName.trim(),
        giftQuantity: Number(giftQuantity),
      };
    } else if (benefitType === "FREE_BOOKING") {
      benefit = {
        benefitType,
        freeSlotQuantity: Number(freeSlotQuantity),
      };
    } else {
      benefit = {
        benefitType,
        freeSubscriptionMonths: Number(freeSubscriptionMonths),
      };
    }

    const payload: OfferPayload = {
      ...data,
      code: benefitType === "GIFT" || benefitType === "FREE_BOOKING"
        ? null
        : data.code
          ? data.code.trim().toUpperCase()
          : null,
      audience: data.audience,
      offerOn: data.offerOn,
      campaignStarts: toDayIso(data.campaignStarts, false)!,
      campaignEnds: data.campaignEnds ? toDayIso(data.campaignEnds, true) : null,
      couponApplicableDateFrom: data.offerOn === "BOOKING" && data.couponApplicableDateFrom
        ? toDayIso(data.couponApplicableDateFrom, false)
        : null,
      couponApplicableDateTo: data.offerOn === "BOOKING" && data.couponApplicableDateTo
        ? toDayIso(data.couponApplicableDateTo, true)
        : null,
      cardImage: data.cardImage ?? null,
      allowAllTurf: data.offerOn === "BOOKING" && data.audience === "USER" ? data.allowAllTurf : false,
      ...benefit,
      eligibility: {
        type: eligibilityType,
        minimumBookings:
          eligibilityType === "MINIMUM_BOOKINGS" ? Number(minimumBookings) : null,
        minimumFixedPeriod:
          eligibilityType === "MINIMUM_MONTHS_SUBSCRIPTION"
            ? minimumFixedPeriod
            : null,
      },
      turfIds: (benefitType === "FREE_BOOKING" || benefitType === "GIFT") && !data.allowAllTurf
        ? selectedTurfIds
        : [],
    };

    const parsed = offerSchema.safeParse(payload);
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? "Invalid offer");
    if (cardImageFile) {
      const uploaded = await uploadCouponImageAction(cardImageFile);
      if (!uploaded.success) return toast.error(uploaded.message);
      if (!uploaded.data?.url) return toast.error("Image upload did not return a URL");
      parsed.data.cardImage = uploaded.data.url;
    }

    if (editingId) updateMutation.mutate({ id: editingId, values: parsed.data });
    else createMutation.mutate(parsed.data);
  };

  const editOffer = (offer: Offer) => {
    if (offer.benefitType === "DISCOUNT" &&
      offer.details.some((detail) => !detail.discountType || detail.discountValue === null)) {
      toast.error("This offer has invalid discount details");
      return;
    }
    setEditingId(offer.id);
    reset({
      code: offer.code,
      name: offer.name,
      description: offer.description,
      audience: offer.audience,
      offerOn: offer.offerOn,
      campaignStarts: toDateInput(new Date(offer.campaignStarts)),
      campaignEnds: offer.campaignEnds ? toDateInput(new Date(offer.campaignEnds)) : null,
      couponApplicableDateFrom: offer.couponApplicableDateFrom
        ? toDateInput(new Date(offer.couponApplicableDateFrom))
        : null,
      couponApplicableDateTo: offer.couponApplicableDateTo
        ? toDateInput(new Date(offer.couponApplicableDateTo))
        : null,
      usageLimit: offer.usageLimit,
      usageLimitPerUser: offer.usageLimitPerUser,
      status: offer.status,
      cardImage: offer.cardImage,
      termsAndCondition: offer.termsAndCondition,
      benefitType: offer.benefitType,
      eligibility: { type: offer.eligibility.type },
      turfIds: offer.turfs.map((item) => item.turfId),
      allowAllTurf: offer.allowAllTurf,
    });
    setCardImageFile(null);
    setSelectedTurfIds(offer.turfs.map((item) => item.turfId));
    setTurfPage(1);
    setBenefitType(offer.benefitType);
    setAllTurfDiscountType(offer.discountType ?? "PERCENTAGE");
    setAllTurfDiscountValue(offer.discountValue ?? "");
    setDiscountDetails(offer.benefitType === "DISCOUNT" ? offer.details.flatMap((detail) =>
      detail.discountType && detail.discountValue !== null ? [{
      turfId: detail.turfId,
      subscriptionPriceId: detail.subscriptionPriceId,
      discountType: detail.discountType,
      discountValue: detail.discountValue,
      label: offerDetailLabel(detail),
    }] : []) : []);
    setAllowAll(false);
    setAllowAllValue("");
    setShowTerms(Boolean(offer.termsAndCondition));
    setShowCardImage(Boolean(offer.cardImage));
    setGiftName(offer.giftName ?? "");
    setGiftQuantity(String(offer.giftQuantity ?? 1));
    setFreeSlotQuantity(String(offer.freeSlotQuantity ?? 1));
    setFreeSubscriptionMonths(String(offer.freeSubscriptionMonths ?? 1));
    setEligibilityType(offer.eligibility.type);
    setMinimumBookings(String(offer.eligibility.minimumBookings ?? 10));
    setMinimumFixedPeriod(offer.eligibility.minimumFixedPeriod ?? "YEARLY");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const SortHeader = ({ field, label }: { field: string; label: string }) => (
    <TableHead>
      <button
        className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-foreground"
        onClick={() => handleSort(field)}
      >
        {label}
        {sortField === field && <ArrowUpDown className="h-3 w-3" />}
      </button>
    </TableHead>
  );

  return (
    <section className="dashboard-section space-y-6">
      <form onSubmit={handleSubmit(submit)} className="space-y-4 rounded-xl border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Plus className="h-4 w-4 text-primary" />
            {editingId ? "Edit Offer and Coupon" : "Create Offer and Coupon"}
          </h2>
          <div className="flex flex-wrap items-center justify-end gap-3">
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium">Declaration *</label>
              <Select
                value={watch("audience")}
                onValueChange={(value) => {
                  const audience = value as Audience;
                  setValue("code", "");
                  setDiscountDetails([]);
                  setSelectedTurfIds([]);
                  setValue("audience", audience);
                  setValue("offerOn", audience === "OWNER" ? "SUBSCRIPTION" : "BOOKING");
                  if (audience === "OWNER") {
                    setValue("couponApplicableDateFrom", null);
                    setValue("couponApplicableDateTo", null);
                    setSelectedTurfIds([]);
                  }
                  setAllowAll(false);
                  setAllowAllValue("");
                  if (audience === "OWNER" && benefitType === "FREE_BOOKING") {
                    setBenefitType("FREE_SUBSCRIPTION");
                    setEligibilityType("FIRST_SUBSCRIPTION");
                  } else if (audience === "OWNER") {
                    setEligibilityType(benefitType === "GIFT" ? "MINIMUM_MONTHS_SUBSCRIPTION" : "FIRST_SUBSCRIPTION");
                  } else if (benefitType === "FREE_SUBSCRIPTION") {
                    setBenefitType("DISCOUNT");
                    setEligibilityType("ALL_USERS");
                  } else if (benefitType === "FREE_BOOKING") {
                    setEligibilityType("MINIMUM_BOOKINGS");
                  } else {
                    setEligibilityType("ALL_USERS");
                  }
                }}
              >
                <SelectTrigger className="h-8 w-64"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="OWNER">SUPER_ADMIN → OWNER</SelectItem>
                  <SelectItem value="USER">SUPER_ADMIN → USER</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={watch("status") === "ACTIVE"}
                onCheckedChange={(checked) => setValue("status", checked ? "ACTIVE" : "INACTIVE")}
              />
              <span className="text-xs">{watch("status") === "ACTIVE" ? "Active" : "Inactive"}</span>
            </div>
          </div>
        </div>

        {/* Row 1: Name, Benefit Type, Code, Offer For */}
        <div className="grid gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium">Offer Name *</label>
            <Input {...register("name")} placeholder="10 Bookings Free Slot" />
            {errors.name && <p className="mt-1 text-xs text-destructive">{errors.name.message}</p>}
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium">Benefit Type *</label>
            <Select
              value={benefitType}
              onValueChange={(value) => {
                const next = value as BenefitType;
                setValue("code", "");
                setBenefitType(next);
                setDiscountDetails([]);
                setSelectedTurfIds([]);
                setAllowAll(false);
                setAllowAllValue("");
                if (next === "FREE_BOOKING") setEligibilityType("MINIMUM_BOOKINGS");
                else if (watch("audience") === "OWNER") {
                  setEligibilityType(next === "GIFT" ? "MINIMUM_MONTHS_SUBSCRIPTION" : "FIRST_SUBSCRIPTION");
                } else setEligibilityType("ALL_USERS");
              }}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="DISCOUNT">Discount</SelectItem>
                <SelectItem value="GIFT">Physical Gift</SelectItem>
                {watch("audience") === "USER" && (
                  <SelectItem value="FREE_BOOKING">Free Slot Booking</SelectItem>
                )}
                {watch("audience") === "OWNER" && (
                  <SelectItem value="FREE_SUBSCRIPTION">Free Subscription</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
          {(benefitType !== "GIFT" && benefitType !== "FREE_BOOKING") && (
            <div>
              <label className="mb-1.5 block text-xs font-medium">Coupon Code *</label>
              <Input {...register("code")} placeholder="WELCOME27" className="uppercase" />
              {errors.code && <p className="mt-1 text-xs text-destructive">{errors.code.message}</p>}
            </div>
          )}
          <div>
            <label className="mb-1.5 block text-xs font-medium">Offer For *</label>
            <div className="flex h-9 items-center rounded-md border bg-muted/30 px-3 text-sm font-medium">
              {watch("audience") === "OWNER" ? "Subscription" : "Booking"}
            </div>
          </div>
        </div>

        {/* Row 2: Description full width */}
        <div>
          <label className="mb-1.5 block text-xs font-medium">Description *</label>
          <textarea
            {...register("description")}
            className="min-h-16 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
            placeholder="Complete 10 bookings and receive a free slot"
          />
          {errors.description && <p className="mt-1 text-xs text-destructive">{errors.description.message}</p>}
        </div>

        {/* Row 3: Dates */}
        <div className="grid gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium">Campaign Starts On *</label>
            <DatePicker className="w-full" value={watch("campaignStarts") ?? ""} onChange={(value) => setValue("campaignStarts", value)} />
            {errors.campaignStarts && <p className="mt-1 text-xs text-destructive">{errors.campaignStarts.message}</p>}
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium">Campaign Ends On</label>
            <DatePicker className="w-full" value={watch("campaignEnds") ?? ""} onChange={(value) => setValue("campaignEnds", value)} />
            {errors.campaignEnds && <p className="mt-1 text-xs text-destructive">{errors.campaignEnds.message}</p>}
          </div>
          {watch("offerOn") === "BOOKING" && (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-medium">Applicable Booking Date From</label>
                <div className="flex items-center gap-1">
                  <DatePicker
                    className="w-full"
                    value={watch("couponApplicableDateFrom") ?? ""}
                    onChange={(value) => setValue("couponApplicableDateFrom", value)}
                  />
                  {watch("couponApplicableDateFrom") && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground"
                      aria-label="Clear applicable start date"
                      onClick={() => setValue("couponApplicableDateFrom", null)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium">Applicable Booking Date To</label>
                <div className="flex items-center gap-1">
                  <DatePicker
                    className="w-full"
                    value={watch("couponApplicableDateTo") ?? ""}
                    min={watch("couponApplicableDateFrom") || undefined}
                    onChange={(value) => setValue("couponApplicableDateTo", value)}
                  />
                  {watch("couponApplicableDateTo") && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground"
                      aria-label="Clear applicable end date"
                      onClick={() => setValue("couponApplicableDateTo", null)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Row 4: Benefit Type, Eligibility, Total Usage Limit, Usage Limit Per User, Minimum Subscription Months (one line) */}
        <div className="grid gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium">Eligibility *</label>
            <Select value={eligibilityType} onValueChange={(value) => setEligibilityType(value as EligibilityType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {watch("audience") === "OWNER" ? (
                  <>
                    {benefitType !== "GIFT" && <SelectItem value="FIRST_SUBSCRIPTION">First subscription</SelectItem>}
                    <SelectItem value="MINIMUM_MONTHS_SUBSCRIPTION">Minimum subscription period</SelectItem>
                  </>
                ) : benefitType === "FREE_BOOKING" ? (
                  <SelectItem value="MINIMUM_BOOKINGS">Monthly slot milestone</SelectItem>
                ) : (
                  <>
                    <SelectItem value="ALL_USERS">All users</SelectItem>
                    <SelectItem value="FIRST_BOOKING">First booking</SelectItem>
                    <SelectItem value="MINIMUM_BOOKINGS">Monthly slot milestone</SelectItem>
                  </>
                )}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium">Usage Limit Per User *</label>
            <Input type="number" min={1} disabled={eligibilityType === "FIRST_SUBSCRIPTION" || eligibilityType === "FIRST_BOOKING"} {...register("usageLimitPerUser")} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium">Total Usage Limit</label>
            <Input type="number" min={1} {...register("usageLimit")} placeholder="Unlimited" />
          </div>
          {eligibilityType === "MINIMUM_MONTHS_SUBSCRIPTION" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium">Minimum Subscription Period *</label>
              <Select value={minimumFixedPeriod} onValueChange={(value) => setMinimumFixedPeriod(value as FixedPeriod)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="MONTHLY">Monthly (1 month)</SelectItem>
                  <SelectItem value="QUARTERLY">Quarterly (3 months)</SelectItem>
                  <SelectItem value="HALF_YEARLY">Half-yearly (6 months)</SelectItem>
                  <SelectItem value="YEARLY">Yearly (12 months)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          {benefitType === "FREE_SUBSCRIPTION" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium">Free Months *</label>
              <Input type="number" min={1} value={freeSubscriptionMonths} onChange={(event) => setFreeSubscriptionMonths(event.target.value)} />
            </div>
          )}
          {benefitType === "GIFT" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium">Gift Name *</label>
              <Input value={giftName} onChange={(event) => setGiftName(event.target.value)} />
            </div>
          )}
          {benefitType === "GIFT" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium">Quantity *</label>
              <Input type="number" min={1} value={giftQuantity} onChange={(event) => setGiftQuantity(event.target.value)} />
            </div>
          )}
          {benefitType === "FREE_BOOKING" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium">Free Slots Earned *</label>
              <Input type="number" min={1} value={freeSlotQuantity} onChange={(event) => setFreeSlotQuantity(event.target.value)} />
            </div>
          )}
          {eligibilityType === "MINIMUM_BOOKINGS" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium">Minimum Slots *</label>
              <Input type="number" min={1} step={1} value={minimumBookings} onChange={(event) => setMinimumBookings(event.target.value)} />
            </div>
          )}
        </div>

        {/* Hint text for FREE_BOOKING / FREE_SUBSCRIPTION */}
        {benefitType === "FREE_BOOKING" && (
          <p className="text-xs text-muted-foreground">
            Example: {minimumBookings || 10} slots in a calendar month earns {freeSlotQuantity || "0"} free slot(s).
          </p>
        )}
        {benefitType === "FREE_SUBSCRIPTION" && (
          <p className="text-xs text-muted-foreground">
            {eligibilityType === "MINIMUM_MONTHS_SUBSCRIPTION"
              ? `Buy a subscription of at least the ${minimumFixedPeriod.split("_").join(" ").toLowerCase()} period to receive ${freeSubscriptionMonths || 3} additional free month(s).`
              : `The first subscription owner receives ${freeSubscriptionMonths || 3} completely free month(s).`}
          </p>
        )}

        {/* Terms and Image */}
        <div className="space-y-4 border-t pt-4">
          <div>
            <div className="flex items-center gap-2">
              <Switch id="show-terms" checked={showTerms} onCheckedChange={setShowTerms} />
              <label htmlFor="show-terms" className="text-xs font-medium text-muted-foreground">
                Terms and Conditions
              </label>
            </div>
            {showTerms && (
              <div className="mt-1.5">
                <TermsEditor value={watch("termsAndCondition") ?? ""} onChange={(value) => setValue("termsAndCondition", value)} />
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <Switch id="show-card-image" checked={showCardImage} onCheckedChange={setShowCardImage} />
              <label htmlFor="show-card-image" className="text-xs font-medium text-muted-foreground">
                Card Image
              </label>
            </div>
            {showCardImage && (
              <div className="mt-1.5 space-y-1.5">
                <p className="text-xs text-muted-foreground">
                  When set, this image replaces the default offer card design and is used as the cover on the offer card and its details. Upload a landscape image with a 1.6:1 ratio (recommended 1200×750px) so it fills the card without cropping.
                </p>
                <CardImageUpload
                  file={cardImageFile}
                  existingUrl={watch("cardImage") ?? null}
                  onChange={setCardImageFile}
                />
              </div>
            )}
          </div>
        </div>

        {/* Applicable Turfs for BOOKING */}
        {watch("offerOn") === "BOOKING" && (
          <div className="border-t border-border/70 pt-4">
            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-medium">Applicable Turfs *</label>
              <div className="flex items-center gap-2">
                <label htmlFor="allow-all-turf" className="text-xs text-muted-foreground">Apply to all turfs</label>
                <Switch
                  id="allow-all-turf"
                  checked={watch("allowAllTurf")}
                  onCheckedChange={(checked) => {
                    setValue("allowAllTurf", checked);
                    setSelectedTurfIds([]);
                    setDiscountDetails([]);
                  }}
                />
              </div>
            </div>

            {watch("allowAllTurf") ? (
              benefitType === "DISCOUNT" ? (
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium">Discount type *</label>
                    <Select value={allTurfDiscountType} onValueChange={(value) => setAllTurfDiscountType(value as DiscountType)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PERCENTAGE">Percentage (%)</SelectItem>
                        <SelectItem value="FIXED">Fixed amount (৳)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium">Discount value *</label>
                    <Input type="number" min={0} step="0.01" value={allTurfDiscountValue} onChange={(event) => setAllTurfDiscountValue(event.currentTarget.value)} />
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  This offer applies to every turf for all users.
                </p>
              )
            ) : (
              <>
                <div className="mt-1.5 grid max-h-32 grid-cols-1 gap-2 overflow-y-auto rounded-lg border p-3 sm:grid-cols-2 lg:grid-cols-3">
                  {turfsQuery.isLoading && <span className="text-xs text-muted-foreground">Loading turfs...</span>}
                  {turfsQuery.isError && <span className="text-xs text-destructive">Unable to load turfs. Try again later.</span>}
                  {turfs.map((turf) => (
                    <div key={turf.id} className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
                      <span className="truncate">{turf.name}</span>
                      <Switch
                        checked={selectedTurfIds.includes(turf.id)}
                        onCheckedChange={(checked) => {
                          setSelectedTurfIds((current) =>
                            checked
                              ? [...current, turf.id]
                              : current.filter((id) => id !== turf.id),
                          );
                          if (benefitType === "DISCOUNT") {
                            setDiscountDetails((current) => checked
                              ? [...current, { turfId: turf.id, subscriptionPriceId: null, discountType: "PERCENTAGE", discountValue: "", label: turf.name }]
                              : current.filter((detail) => detail.turfId !== turf.id));
                          }
                        }}
                      />
                    </div>
                  ))}
                  {turfsQuery.isSuccess && turfs.length === 0 && <span className="text-xs text-muted-foreground">No turfs found</span>}
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs">
                  <span>{selectedTurfIds.length} selected</span>
                  <Button type="button" variant="outline" size="sm" disabled={turfPage <= 1} onClick={() => setTurfPage((page) => page - 1)}>Previous</Button>
                  <span>Page {turfPage} of {Math.max(1, turfsQuery.data?.meta.totalPages ?? 1)}</span>
                  <Button type="button" variant="outline" size="sm" disabled={turfPage >= (turfsQuery.data?.meta.totalPages ?? 1)} onClick={() => setTurfPage((page) => page + 1)}>Next</Button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Discount details for subscription plans */}
        {watch("offerOn") === "SUBSCRIPTION" && benefitType === "DISCOUNT" && (
          <div className="border-t border-border/70 pt-4">
            <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-base font-semibold flex items-center gap-2">
                <Tag className="h-4 w-4 text-primary" />
                Discount Details for Plans
              </h3>

              <div className="flex flex-wrap items-end gap-3">
                <div className="flex items-center gap-2 pb-1.5">
                  <Switch
                    id="allow-all-discount"
                    checked={allowAll}
                    onCheckedChange={(checked) => {
                      setAllowAll(checked);
                      const value = checked
                        ? allowAllValue || visibleSubscriptionDetails.find((detail) => detail.discountValue)?.discountValue || ""
                        : allowAllValue;
                      if (checked) setAllowAllValue(value);
                      const selectedDetails = checked ? getSubscriptionDetails(true) : visibleSubscriptionDetails;
                      const visibleIds = new Set(selectedDetails.map((detail) => detail.subscriptionPriceId));
                      setDiscountDetails((current) => [
                        ...current.filter((detail) => !visibleIds.has(detail.subscriptionPriceId)),
                        ...selectedDetails.map((detail) => ({ ...detail, discountValue: value })),
                      ]);
                    }}
                  />
                  <label htmlFor="allow-all-discount" className="text-base font-semibold text-foreground">
                    Allow same discount value for all
                  </label>
                </div>
              </div>
            </div>

            {plansQuery.isLoading && <p className="text-xs text-muted-foreground">Loading subscription prices...</p>}
            {plansQuery.isError && <p className="text-xs text-destructive">Unable to load subscription prices. Try again later.</p>}
            {plansQuery.isSuccess && !eligiblePlans.some((plan) => plan.eligiblePrices.length > 0) && (
              <p className="text-xs text-muted-foreground">No eligible subscription prices found.</p>
            )}
            {eligibilityType === "MINIMUM_MONTHS_SUBSCRIPTION" && (
              <p className="mb-2 text-xs text-muted-foreground">Only prices meeting the minimum period are shown and saved.</p>
            )}

            <div className="space-y-2">
              {eligiblePlans.filter((plan) => plan.eligiblePrices.length > 0).map((plan) => {
                const planDetails = discountDetails.filter((detail) => plan.prices.some((price) => price.id === detail.subscriptionPriceId));
                const enabled = allowAll || planDetails.length > 0;
                return (
                  <div key={plan.id} className="py-0.5">
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={enabled}
                        disabled={allowAll}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            const initial = allowAllValue || "";
                            setDiscountDetails((current) => {
                              const existing = new Set(current.map((detail) => detail.subscriptionPriceId));
                              const additions = plan.eligiblePrices
                                .filter((price) => !existing.has(price.id))
                                .map((price) => ({
                                  turfId: null,
                                  subscriptionPriceId: price.id,
                                  discountType: allowAll ? sharedDiscountType : "PERCENTAGE" as DiscountType,
                                  discountValue: initial,
                                  label: `${plan.name} - ${price.period.split("_").join(" ")} - ${price.price}`,
                                }));
                              return [...current, ...additions];
                            });
                          } else {
                            setDiscountDetails((current) =>
                              current.filter((detail) => !plan.prices.some((price) => price.id === detail.subscriptionPriceId)),
                            );
                          }
                        }}
                      />
                      <span className="text-sm font-medium text-foreground">{plan.name}</span>
                    </div>

                    {enabled && plan.eligiblePrices.length > 0 && (
                      <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
                        {plan.eligiblePrices.map((price) => {
                          const priceDiscount = visibleSubscriptionDetails.find((item) => item.subscriptionPriceId === price.id)!;
                          const setDiscountValue = (raw: string, clamp: boolean) => {
                            if (allowAll) {
                              const value = clamp ? clampToLimit(raw, priceDiscount.discountType === "PERCENTAGE" ? 100 : Number(price.price)) : raw;
                              setAllowAllValue(value);
                              setDiscountDetails((current) => current.map((item) => ({ ...item, discountValue: value })));
                              return;
                            }
                            const limit = priceDiscount.discountType === "PERCENTAGE" ? 100 : Number(price.price);
                            const value = clamp ? clampToLimit(raw, limit) : raw;
                            setDiscountDetails((current) => current.some((item) => item.subscriptionPriceId === price.id)
                              ? current.map((item) => (item.subscriptionPriceId === price.id ? { ...item, discountValue: value } : item))
                              : [...current, { ...priceDiscount, discountValue: value }]);
                          };
                          return (
                            <div key={price.id} className="rounded-md bg-muted/30 p-1.5">
                              <span className="text-[10px] font-bold uppercase text-muted-foreground">
                                {price.period.replace("_", " ")} (৳{price.price})
                              </span>
                              <Select
                                value={priceDiscount.discountType}
                                onValueChange={(value) => {
                                  const type = value as DiscountType;
                                  if (allowAll) {
                                    const visibleIds = new Set(visibleSubscriptionDetails.map((item) => item.subscriptionPriceId));
                                    setDiscountDetails((current) => [
                                      ...current.filter((item) => !visibleIds.has(item.subscriptionPriceId)),
                                      ...visibleSubscriptionDetails.map((item) => ({ ...item, discountType: type })),
                                    ]);
                                    return;
                                  }
                                  setDiscountDetails((current) => current.some((item) => item.subscriptionPriceId === price.id)
                                    ? current.map((item) => (item.subscriptionPriceId === price.id ? { ...item, discountType: type } : item))
                                    : [...current, { ...priceDiscount, discountType: type }]);
                                }}
                              >
                                <SelectTrigger className="mt-0.5 h-8 bg-transparent text-sm">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="PERCENTAGE">Percentage (%)</SelectItem>
                                  <SelectItem value="FIXED">Fixed amount (৳)</SelectItem>
                                </SelectContent>
                              </Select>
                              <Input
                                type="number"
                                step="0.01"
                                className="mt-0.5 h-8 text-sm"
                                placeholder={priceDiscount.discountType === "PERCENTAGE" ? "Discount %" : "Discount ৳"}
                                value={allowAll ? allowAllValue : priceDiscount.discountValue}
                                onChange={(event) => setDiscountValue(event.currentTarget.value, true)}
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {watch("offerOn") === "BOOKING" && benefitType === "DISCOUNT" && discountDetails.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium">Discount details *</p>
            {discountDetails.map((detail, index) => {
              const plan = plans.find((item) => item.prices.some((price) => price.id === detail.subscriptionPriceId));
              const price = plan?.prices.find((item) => item.id === detail.subscriptionPriceId);
              const label = plan && price ? `${plan.name} - ${price.period.split("_").join(" ")} - ${price.price}` : detail.label;
              return (
                <div key={detail.turfId ?? detail.subscriptionPriceId ?? `general-${index}`} className="grid items-end gap-2 rounded-lg border p-3 sm:grid-cols-4">
                  <span className="text-sm">{label}</span>
                  <div>
                    <label className="mb-1 block text-xs">Discount type</label>
                    <Select value={detail.discountType} onValueChange={(value) => setDiscountDetails((current) =>
                      current.map((item, i) => i === index ? { ...item, discountType: value as DiscountType } : item))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="PERCENTAGE">Percentage</SelectItem><SelectItem value="FIXED">Fixed amount</SelectItem></SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs">Discount value</label>
                    <Input type="number" min={0} step="0.01" value={detail.discountValue} onChange={(event) =>
                      setDiscountDetails((current) => current.map((item, i) => i === index ? { ...item, discountValue: event.target.value } : item))} />
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={() => {
                    setDiscountDetails((current) => current.filter((_, i) => i !== index));
                    if (detail.turfId) setSelectedTurfIds((current) => current.filter((id) => id !== detail.turfId));
                  }}>Remove</Button>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex justify-end gap-2">
          {editingId && <Button type="button" variant="outline" className="h-8" onClick={resetForm}><X className="mr-1 h-3.5 w-3.5" />Cancel</Button>}
          <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} className="h-8 gap-1 bg-gradient-to-r from-primary to-primary-glow font-semibold text-primary-foreground shadow-glow hover:brightness-110">
            <Plus className="h-4 w-4" />
            {editingId ? "Update Offer" : "Save Offer"}
          </Button>
        </div>
      </form>

      {offersQuery.isLoading ? (
        <TableLoadingState message="Loading offers..." />
      ) : (
        <div className="overflow-hidden rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <SortHeader field="code" label="Code" />
                <TableHead className="text-foreground">Name</TableHead>
                <TableHead className="text-foreground">Offer For</TableHead>
                <TableHead className="text-foreground">Usage</TableHead>
                <TableHead className="text-foreground">Status</TableHead>
                <TableHead className="text-right text-foreground">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {offers.map((offer) => (
                <TableRow key={offer.id}>
                  <TableCell><span className="flex items-center gap-2 font-mono font-semibold"><Tag className="h-3.5 w-3.5" />{offer.code}</span></TableCell>
                  <TableCell className="font-medium">{offer.name}</TableCell>
                  <TableCell>{offer.offerOn}</TableCell>
                  <TableCell>{offer.usedCount + (offer.pendingCount ?? 0)}{offer.usageLimit ? ` / ${offer.usageLimit}` : ""}</TableCell>
                  <TableCell>{offer.status}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => setViewTarget(offer)}><Eye className="mr-1 h-3.5 w-3.5" />View</Button>
                      <Button size="sm" variant="outline" onClick={() => editOffer(offer)}><Edit className="mr-1 h-3.5 w-3.5" />Edit</Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {offers.length === 0 && (
                <TableRow><TableCell colSpan={6}><TableEmptyState message="No offers found" /></TableCell></TableRow>
              )}
            </TableBody>
          </Table>
          <TablePagination
            page={pagination.page}
            totalPages={meta?.totalPages ?? 1}
            total={meta?.total ?? 0}
            pageSize={pagination.pageSize}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
          />
        </div>
      )}

      <Dialog open={Boolean(viewTarget)} onOpenChange={(open) => !open && setViewTarget(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{viewTarget?.name}</DialogTitle>
            <DialogDescription>
              Offer code <span className="font-mono font-semibold">{viewTarget?.code}</span>
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[60vh] overflow-y-auto pr-1">
            {viewTarget && (
              <div className="space-y-3">
                <DetailRow label="Description" value={viewTarget.description} />

                {viewTarget.cardImage && (
                  <div className="overflow-hidden rounded-lg border border-border/60">
                    <img
                      src={getFileUrl(viewTarget.cardImage) ?? ""}
                      alt={viewTarget.name}
                      className="h-40 w-full object-cover"
                    />
                  </div>
                )}

                {viewTarget.termsAndCondition && (
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-muted-foreground">Terms and Conditions</p>
                    <div
                      className="prose-editor max-h-48 overflow-y-auto rounded-md border border-border/60 px-3 py-2 text-sm leading-relaxed [&_a]:text-primary [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_blockquote]:text-muted-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_h1]:mb-2 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mb-1 [&_h3]:text-base [&_h3]:font-semibold [&_hr]:my-3 [&_hr]:border-border [&_mark]:rounded [&_mark]:px-0.5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-xs [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
                      dangerouslySetInnerHTML={{ __html: viewTarget.termsAndCondition }}
                    />
                  </div>
                )}

                <DetailRow label="Declaration" value={viewTarget.audience === "OWNER" ? "SUPER_ADMIN → OWNER" : "SUPER_ADMIN → USER"} />
                <DetailRow label="Offer For" value={viewTarget.offerOn === "SUBSCRIPTION" ? "Subscription" : "Booking"} />
                <DetailRow label="Benefit" value={benefitTypeLabel(viewTarget.benefitType)} />

                {viewTarget.benefitType === "GIFT" && (
                  <DetailRow label="Gift" value={`${viewTarget.giftName ?? ""} × ${viewTarget.giftQuantity ?? 0}`} />
                )}
                {viewTarget.benefitType === "FREE_BOOKING" && (
                  <DetailRow label="Free Slots" value={`${viewTarget.freeSlotQuantity ?? 0} free slot(s)`} />
                )}
                {viewTarget.benefitType === "FREE_SUBSCRIPTION" && (
                  <DetailRow label="Free Months" value={`${viewTarget.freeSubscriptionMonths ?? 0} free month(s)`} />
                )}

                <DetailRow label="Eligibility" value={eligibilityLabel(viewTarget)} />
                {viewTarget.allowAllTurf && (
                  <DetailRow label="Turf Scope" value="All turfs" />
                )}
                <DetailRow label="Usage" value={`${viewTarget.usedCount + (viewTarget.pendingCount ?? 0)}${viewTarget.usageLimit !== null ? ` / ${viewTarget.usageLimit}` : ""}`} />
                <DetailRow label="Usage Per User" value={`max ${viewTarget.usageLimitPerUser} time use per user`} />
                <DetailRow
                  label="Validity"
                  value={`${formatDdMmmYyyy(viewTarget.campaignStarts)} to ${viewTarget.campaignEnds ? formatDdMmmYyyy(viewTarget.campaignEnds) : "Unlimited"}`}
                />

                {viewTarget.offerOn === "BOOKING" && (viewTarget.couponApplicableDateFrom || viewTarget.couponApplicableDateTo) && (
                  <DetailRow
                    label="Applicable Booking Dates"
                    value={`${viewTarget.couponApplicableDateFrom ? formatDdMmmYyyy(viewTarget.couponApplicableDateFrom) : "Any"} to ${viewTarget.couponApplicableDateTo ? formatDdMmmYyyy(viewTarget.couponApplicableDateTo) : "Any"}`}
                  />
                )}

                {viewTarget.offerOn === "BOOKING" && viewTarget.turfs.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-muted-foreground">Applicable Turfs</p>
                    <div className="flex flex-wrap gap-1.5">
                      {viewTarget.turfs.map((item) => (
                        <span key={item.turfId} className="rounded-md border border-border/60 px-2 py-1 text-xs text-foreground">
                          {item.turf.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <DetailRow label="Status" value={viewTarget.status === "ACTIVE" ? "Active" : "Inactive"} />
                <DetailRow
                  label="Created By"
                  value={viewTarget.declaredByUser ? `${viewTarget.declaredByUser.name} (${viewTarget.declaredByUser.email})` : viewTarget.createdBy}
                />

                {viewTarget.benefitType === "DISCOUNT" && viewTarget.details.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-muted-foreground">Discount Details</p>
                    <div className="space-y-2">
                      {viewTarget.details.map((detail) => (
                        <div key={detail.id} className="flex items-center justify-between gap-3 rounded-md border border-border/60 px-3 py-2">
                          <span className="text-xs text-muted-foreground">{offerDetailLabel(detail)}</span>
                          <span className="text-sm font-semibold text-foreground">
                            {detail.discountType === "PERCENTAGE"
                              ? `${Number(detail.discountValue)}%`
                              : `৳ ${Number(detail.discountValue)}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" className="h-8" onClick={() => setViewTarget(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}