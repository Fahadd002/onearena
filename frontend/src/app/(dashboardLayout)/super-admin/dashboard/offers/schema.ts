import { z } from "zod";
import { billingPeriodEnum } from "../subscription-setup/schema";

export const offerAudienceEnum = z.enum(["OWNER", "USER"]);
export const offerOnEnum = z.enum(["SUBSCRIPTION", "BOOKING"]);
export const offerStatusEnum = z.enum(["ACTIVE", "INACTIVE"]);
export const offerBenefitTypeEnum = z.enum(["DISCOUNT", "GIFT", "FREE_BOOKING", "FREE_SUBSCRIPTION"]);
export const offerDiscountTypeEnum = z.enum(["FIXED", "PERCENTAGE"]);
export const offerEligibilityTypeEnum = z.enum([
  "ALL_USERS",
  "FIRST_BOOKING",
  "FIRST_SUBSCRIPTION",
  "MINIMUM_MONTHS_SUBSCRIPTION",
  "MINIMUM_BOOKINGS",
]);

const benefitFields = {
  benefitType: offerBenefitTypeEnum,
  discountType: offerDiscountTypeEnum.optional().nullable(),
  discountValue: z.coerce.number().positive().optional().nullable(),
  giftName: z.string().optional().nullable(),
  giftQuantity: z.coerce.number().int().positive().optional().nullable(),
  freeSlotQuantity: z.coerce.number().int().positive().optional().nullable(),
  freeSubscriptionMonths: z.coerce.number().int().positive().optional().nullable(),
  subscriptionPriceId: z.string().optional().nullable(),
  details: z
    .array(
      z.object({
        turfId: z.string().optional().nullable(),
        subscriptionPriceId: z.string().optional().nullable(),
        discountType: offerDiscountTypeEnum,
        discountValue: z.coerce.number().positive(),
      }),
    )
    .optional(),
};

const eligibilitySchema = z.object({
  type: offerEligibilityTypeEnum,
  minimumBookings: z.coerce.number().int().positive().optional().nullable(),
  minimumFixedPeriod: billingPeriodEnum.optional().nullable(),
});

const offerFields = z.object({
  code: z.preprocess(
    (value) => (value === "" || value === undefined ? null : value),
    z.string().trim().max(20, "Offer code must be 20 characters or fewer").optional().nullable(),
  ),
  name: z.string().trim().min(1, "Offer name is required").max(100, "Offer name must be 100 characters or fewer"),
  description: z.string().trim().min(1, "Description is required").max(250, "Description must be 250 characters or fewer"),
  audience: offerAudienceEnum,
  offerOn: offerOnEnum,
  campaignStarts: z.string().min(1, "Start date is required"),
  campaignEnds: z.string().optional().nullable(),
  couponApplicableDateFrom: z.string().optional().nullable(),
  couponApplicableDateTo: z.string().optional().nullable(),
  usageLimit: z.preprocess(
    (value) => (value === "" || value === 0 || value === "0" ? null : value),
    z.coerce.number().int().positive().optional().nullable(),
  ),
  usageLimitPerUser: z.coerce.number().int().positive().default(1),
  status: offerStatusEnum.default("ACTIVE"),
  cardImage: z.string().optional().nullable(),
  termsAndCondition: z.string().optional().nullable(),
  ...benefitFields,
  eligibility: eligibilitySchema,
  turfIds: z.array(z.string().trim().min(1)).optional(),
  allowAllTurf: z.boolean().default(false),
});

export const offerFormSchema = offerFields.refine((data) => {
  if (!data.campaignEnds) return true;
  return new Date(data.campaignEnds) >= new Date(data.campaignStarts);
}, {
  message: "Expiry must be on or after the start date",
  path: ["campaignEnds"],
});

export const offerSchema = offerFormSchema.superRefine((data, ctx) => {
  const addIssue = (path: (string | number)[], message: string) =>
    ctx.addIssue({ code: "custom", path, message });

  if (!["GIFT", "FREE_BOOKING"].includes(data.benefitType) && !data.code) {
    addIssue(["code"], "Offer code is required");
  }
  if (data.benefitType === "FREE_BOOKING" && data.code) {
    addIssue(["code"], "Free booking offers do not use coupon codes");
  }

  if ((data.offerOn === "SUBSCRIPTION") !== (data.audience === "OWNER")) {
    addIssue(["audience"], "Subscription offers are for owners and booking offers are for users");
  }
  const subscriptionEligibility = ["FIRST_SUBSCRIPTION", "MINIMUM_MONTHS_SUBSCRIPTION"];
  const bookingEligibility = ["ALL_USERS", "FIRST_BOOKING", "MINIMUM_BOOKINGS"];
  if (!(data.offerOn === "SUBSCRIPTION" ? subscriptionEligibility : bookingEligibility).includes(data.eligibility.type)) {
    addIssue(["eligibility", "type"], "Eligibility does not match the offer type");
  }
  if (data.offerOn === "SUBSCRIPTION" && (data.couponApplicableDateFrom || data.couponApplicableDateTo)) {
    addIssue(["couponApplicableDateFrom"], "Applicable booking dates are only valid for booking offers");
  }
  if (data.allowAllTurf && (data.offerOn !== "BOOKING" || data.audience !== "USER")) {
    addIssue(["allowAllTurf"], "Apply to all turfs is only valid for booking offers for users");
  }
  for (const field of ["couponApplicableDateFrom", "couponApplicableDateTo"] as const) {
    if (data[field] && Number.isNaN(new Date(data[field]).getTime())) {
      addIssue([field], "Enter a valid booking date");
    }
  }
  if (data.couponApplicableDateFrom && data.couponApplicableDateTo &&
    new Date(data.couponApplicableDateTo) < new Date(data.couponApplicableDateFrom)) {
    addIssue(["couponApplicableDateTo"], "The booking end date must be on or after the start date");
  }
  if (data.eligibility.type === "MINIMUM_BOOKINGS" && !data.eligibility.minimumBookings) {
    addIssue(["eligibility", "minimumBookings"], "Minimum slots are required");
  }
  if (data.eligibility.type === "MINIMUM_MONTHS_SUBSCRIPTION" && !data.eligibility.minimumFixedPeriod) {
    addIssue(["eligibility", "minimumFixedPeriod"], "Minimum subscription period is required");
  }
  if ((data.eligibility.type !== "MINIMUM_BOOKINGS" && data.eligibility.minimumBookings != null) ||
    (data.eligibility.type !== "MINIMUM_MONTHS_SUBSCRIPTION" && data.eligibility.minimumFixedPeriod != null)) {
    addIssue(["eligibility"], "Eligibility thresholds must match the eligibility type");
  }
  if ((data.benefitType !== "DISCOUNT" && (data.discountType || data.discountValue != null || data.subscriptionPriceId || data.details?.length ||
      (data.benefitType !== "FREE_BOOKING" && data.turfIds?.length))) ||
    (data.benefitType !== "GIFT" && (data.giftName != null || data.giftQuantity != null)) ||
    (data.benefitType !== "FREE_BOOKING" && data.freeSlotQuantity != null) ||
    (data.benefitType !== "FREE_SUBSCRIPTION" && data.freeSubscriptionMonths != null)) {
    addIssue(["benefitType"], "Benefit fields must match the benefit type");
  }
  if (data.benefitType === "DISCOUNT") {
    if (data.details?.length) {
      const targets = new Set<string>();
      data.details.forEach((detail, index) => {
        const target = data.offerOn === "SUBSCRIPTION" ? detail.subscriptionPriceId : detail.turfId;
        if (!target?.trim() || (data.offerOn === "SUBSCRIPTION" ? detail.turfId : detail.subscriptionPriceId)) {
          addIssue(["details", index], "Select a target matching the offer type");
        } else if (targets.has(target)) {
          addIssue(["details", index], "Each discount target must be unique");
        } else {
          targets.add(target);
        }
        if (detail.discountType === "PERCENTAGE" && detail.discountValue > 100) {
          addIssue(["details", index, "discountValue"], "Percentage discount cannot exceed 100");
        }
      });
    } else {
      if (!data.discountType || !data.discountValue) addIssue(["discountValue"], "A discount type and value are required");
      if (data.discountType === "PERCENTAGE" && data.discountValue && data.discountValue > 100) {
        addIssue(["discountValue"], "Percentage discount cannot exceed 100");
      }
      if (data.offerOn === "SUBSCRIPTION" && !data.subscriptionPriceId?.trim()) {
        addIssue(["details"], "Select at least one subscription price");
      }
      if (data.offerOn === "BOOKING" && !data.allowAllTurf && !data.turfIds?.length) {
        addIssue(["turfIds"], "Select at least one turf for a booking discount");
      }
    }
  }
  if (data.benefitType === "GIFT" && (!data.giftName?.trim() || !data.giftQuantity)) {
    addIssue(["giftName"], "Gift name and quantity are required");
  }
  if (data.benefitType === "GIFT" && data.eligibility.type === "FIRST_SUBSCRIPTION") {
    addIssue(["eligibility", "type"], "Gift offers cannot use first-subscription eligibility");
  }
  if (data.benefitType === "FREE_BOOKING" &&
    (data.offerOn !== "BOOKING" || data.eligibility.type !== "MINIMUM_BOOKINGS" || !data.freeSlotQuantity)) {
    addIssue(["freeSlotQuantity"], "Free booking requires booking milestone eligibility and a free slot count");
  }
  if (data.benefitType === "FREE_BOOKING" && !data.allowAllTurf && !data.turfIds?.length) {
    addIssue(["turfIds"], "Select at least one turf for a free booking offer");
  }
  if (data.benefitType === "FREE_SUBSCRIPTION" &&
    (data.offerOn !== "SUBSCRIPTION" || !data.freeSubscriptionMonths)) {
    addIssue(["freeSubscriptionMonths"], "Free subscription requires a subscription offer and free months");
  }
});

export type OfferFormValues = z.input<typeof offerSchema>;
export type OfferPayload = z.infer<typeof offerSchema>;
export type FixedPeriod = z.infer<typeof billingPeriodEnum>;

export function isEligibleSubscriptionPeriod(period: FixedPeriod, minimum: FixedPeriod | null) {
  return minimum === null || billingPeriodEnum.options.indexOf(period) >= billingPeriodEnum.options.indexOf(minimum);
}
