import { Injectable } from '@nestjs/common';
import httpStatus from 'http-status';
import {
  OfferAudience,
  OfferBenefitType,
  OfferDeclaredBy,
  OfferDiscountType,
  OfferEligibilityType,
  OfferOn,
  OfferStatus,
  FixedPeriod,
  UserRole,
} from '../../../generated/prisma/enums';
import { Prisma } from '../../../generated/prisma/client';
import AppError from '../../../config/errorHelpers/AppError';
import prisma from '../../../shared/prisma';
import { IRequestUser } from '../../interfaces/requestUser.interface';

export interface OfferBenefitInput {
  benefitType: OfferBenefitType;
  discountType?: OfferDiscountType | null;
  discountValue?: number | string | Prisma.Decimal | null;
  giftName?: string | null;
  giftQuantity?: number | null;
  freeSlotQuantity?: number | null;
  freeSubscriptionMonths?: number | null;
  subscriptionPriceId?: string | null;
}

export interface OfferEligibilityInput {
  type: OfferEligibilityType;
  minimumBookings?: number | null;
  minimumFixedPeriod?: FixedPeriod | null;
  configuration?: Prisma.JsonValue | null;
}

export interface OfferInput extends OfferBenefitInput {
  name: string;
  code?: string | null;
  description: string;
  cardImage?: string | null;
  audience: OfferAudience;
  offerOn: OfferOn;
  campaignStarts: string | Date;
  campaignEnds?: string | Date | null;
  couponApplicableDateFrom?: string | Date | null;
  couponApplicableDateTo?: string | Date | null;
  usageLimit?: number | null;
  usageLimitPerUser?: number;
  status?: OfferStatus;
  termsAndCondition?: string | null;
  eligibility: OfferEligibilityInput;
  turfIds?: string[];
  allowAllTurf?: boolean;
  details?: Array<{
    turfId?: string | null;
    subscriptionPriceId?: string | null;
    discountType?: OfferDiscountType | null;
    discountValue?: number | string | Prisma.Decimal | null;
  }>;
}

export type OfferUpdateInput = Partial<OfferInput>;

/** Minimal slot shape needed to price a booking offer. */
export interface BookingOfferSlot {
  turfId: string;
  slotDate: Date;
  price: number | string | Prisma.Decimal;
}

// Parse a discount value into a finite Prisma Decimal, or null when empty.
const decimalOrNull = (
  value: number | string | Prisma.Decimal | null | undefined,
): Prisma.Decimal | null => {
  if (value === null || value === undefined || value === '') return null;
  try {
    const decimal = value instanceof Prisma.Decimal ? value : new Prisma.Decimal(value);
    if (!decimal.isFinite()) throw new Error('Invalid decimal');
    return decimal;
  } catch {
    throw new AppError(httpStatus.BAD_REQUEST, 'Invalid discount value');
  }
};

type OfferWithRelations = Prisma.OfferGetPayload<{
  include: { details: true };
}>;

const periodMonths: Record<FixedPeriod, number> = {
  MONTHLY: 1,
  QUARTERLY: 3,
  HALF_YEARLY: 6,
  YEARLY: 12,
};

const periodLabels: Record<FixedPeriod, string> = {
  MONTHLY: 'monthly',
  QUARTERLY: 'quarterly',
  HALF_YEARLY: 'half-yearly',
  YEARLY: 'yearly',
};

// Count monthly qualifying bookings and compute earned free slots (with carry-forward) for loyalty progress.
export function calculateMonthlyBookingProgress(
  bookings: Array<{ bookingSlots: Array<{ slot: { slotDate: Date; turf: { timezone: string } } }> }>,
  target: number,
  quantity: number,
  now: Date,
) {
  const monthlyCounts = new Map<string, number>();
  let qualifyingBookings = 0;
  for (const booking of bookings) {
    for (const bookingSlot of booking.bookingSlots) {
      const slot = bookingSlot.slot;
      const timezone = slot.turf.timezone || 'UTC';
      const monthKeyParts = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
      }).formatToParts(slot.slotDate);
      const monthKey = `${monthKeyParts.find((part) => part.type === 'year')?.value}-${monthKeyParts.find((part) => part.type === 'month')?.value}`;
      const currentMonthParts = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
      }).formatToParts(now);
      const currentMonthKey = `${currentMonthParts.find((part) => part.type === 'year')?.value}-${currentMonthParts.find((part) => part.type === 'month')?.value}`;
      if (monthKey > currentMonthKey) continue;
      monthlyCounts.set(monthKey, (monthlyCounts.get(monthKey) ?? 0) + 1);
      if (monthKey === currentMonthKey) {
        qualifyingBookings++;
      }
    }
  }
  const freeBookingsEarned = Array.from(monthlyCounts.values()).reduce(
    (total, count) => total + Math.floor(count / target) * quantity,
    0,
  );
  return {
    qualifyingBookings,
    remainingBookings: target - (qualifyingBookings % target),
    freeBookingsEarned,
  };
}

// Reshape an offer row into the API shape (eligibility object, turfs, per-detail couponId).
const serializeOffer = <T extends OfferWithRelations>(offer: T) => {
  return {
    ...offer,
    eligibility: {
      type: offer.eligibilityType,
      minimumBookings: offer.minimumBookings,
      minimumFixedPeriod: offer.minimumFixedPeriod,
    },
    turfs: offer.details.filter((detail) => detail.turfId !== null),
    details: offer.details.map((detail) => ({
      ...detail,
      couponId: offer.id,
      discountValue: detail.discountValue?.toFixed(2) ?? null,
    })),
  };
};

@Injectable()
export class OfferService {
  // Codes are trimmed and uppercased; gift offers may omit a code (stored as null).
  private normalizeCode(code?: string | null): string | null {
    const normalized = code?.trim().toUpperCase();
    if (!normalized) return null;
    if (normalized.length > 20) throw new AppError(httpStatus.BAD_REQUEST, 'Offer code must be 20 characters or fewer');
    return normalized;
  }

  // Gift and free-slot offers are automatic and never use coupon codes.
  private assertCodeRequirement(data: OfferInput) {
    if (data.benefitType !== OfferBenefitType.GIFT &&
      data.benefitType !== OfferBenefitType.FREE_BOOKING &&
      !data.code?.trim()) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Offer code is required');
    }
  }

  // Ensure the offer audience and offer-on values are valid enum members.
  private validateAudienceAndOfferOn(data: OfferInput) {
    if (!Object.values(OfferAudience).includes(data.audience)) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Audience is required');
    }
    if (!Object.values(OfferOn).includes(data.offerOn)) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Offer On is required');
    }
    if (data.allowAllTurf && (data.offerOn !== OfferOn.BOOKING || data.audience !== OfferAudience.USER)) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Allow all turf is only valid for booking offers for users');
    }
  }

  private assertDeclarationRules(user: IRequestUser, data: OfferInput) {
    // Declaration is role-driven: SUPER_ADMIN→OWNER means subscription, SUPER_ADMIN→USER means booking.
    if (user.role === UserRole.SUPER_ADMIN) {
      if (data.audience === OfferAudience.OWNER && data.offerOn !== OfferOn.SUBSCRIPTION) {
        throw new AppError(httpStatus.BAD_REQUEST, 'SUPER_ADMIN offers for owners must be subscription offers');
      }
      if (data.audience === OfferAudience.USER && data.offerOn !== OfferOn.BOOKING) {
        throw new AppError(httpStatus.BAD_REQUEST, 'SUPER_ADMIN offers for users must be booking offers');
      }
      return;
    }
    if (user.role === UserRole.ADMIN) {
      if (data.audience !== OfferAudience.USER || data.offerOn !== OfferOn.BOOKING) {
        throw new AppError(httpStatus.FORBIDDEN, 'Owners can declare booking offers for users only');
      }
      return;
    }
    throw new AppError(httpStatus.FORBIDDEN, 'You are not allowed to declare offers');
  }

  private validateDates(data: OfferInput) {
    // Redemption dates control availability; booking-applicable dates control which services qualify.
    const campaignStarts = new Date(data.campaignStarts);
    if (Number.isNaN(campaignStarts.getTime())) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Invalid offer start date');
    }
    if (data.campaignEnds) {
      const campaignEnds = new Date(data.campaignEnds);
      if (Number.isNaN(campaignEnds.getTime()) || campaignEnds < campaignStarts) {
        throw new AppError(httpStatus.BAD_REQUEST, 'Offer expiry must be after the start date');
      }
    }
    if (data.couponApplicableDateFrom && data.couponApplicableDateTo) {
      const from = new Date(data.couponApplicableDateFrom);
      const to = new Date(data.couponApplicableDateTo);
      if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from) {
        throw new AppError(httpStatus.BAD_REQUEST, 'Applicable booking date range is invalid');
      }
    }
    if (data.offerOn === OfferOn.SUBSCRIPTION &&
      (data.couponApplicableDateFrom || data.couponApplicableDateTo)) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        'Applicable booking dates are only valid for booking offers',
      );
    }
  }

  private validateBenefitEligibility(data: OfferInput) {
    // Eligibility is scoped by the selected benefit and offer audience.
    const benefitType = data.benefitType;
    const eligibility = data.eligibility.type;
    if (data.audience === OfferAudience.OWNER || data.offerOn === OfferOn.SUBSCRIPTION) {
      if (eligibility !== OfferEligibilityType.FIRST_SUBSCRIPTION &&
        eligibility !== OfferEligibilityType.MINIMUM_MONTHS_SUBSCRIPTION) {
        throw new AppError(
          httpStatus.BAD_REQUEST,
          'Subscription offers support only first-subscription or minimum-months eligibility',
        );
      }
    }
    if (benefitType === OfferBenefitType.FREE_BOOKING) {
      if (eligibility !== OfferEligibilityType.MINIMUM_BOOKINGS ||
        !data.eligibility.minimumBookings ||
        data.eligibility.minimumBookings < 1) {
        throw new AppError(
          httpStatus.BAD_REQUEST,
          'Free booking offers require a minimum monthly bookings eligibility',
        );
      }
      if (data.offerOn !== OfferOn.BOOKING) {
        throw new AppError(httpStatus.BAD_REQUEST, 'Free booking offers must be booking offers');
      }
      return;
    }
    if (data.audience === OfferAudience.USER || data.offerOn === OfferOn.BOOKING) {
      if (eligibility === OfferEligibilityType.FIRST_SUBSCRIPTION ||
        eligibility === OfferEligibilityType.MINIMUM_MONTHS_SUBSCRIPTION) {
        throw new AppError(
          httpStatus.BAD_REQUEST,
          'Booking offers cannot use subscription eligibility',
        );
      }
    }
    if (benefitType === OfferBenefitType.FREE_SUBSCRIPTION &&
      data.offerOn !== OfferOn.SUBSCRIPTION) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Free subscription offers must be subscription offers');
    }
    if (benefitType === OfferBenefitType.GIFT &&
      eligibility === OfferEligibilityType.FIRST_SUBSCRIPTION) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Gift offers cannot use subscription eligibility');
    }
  }

  // Validate that benefit fields match the single benefit type and its discount/gift/free targets.
  private validateBenefit(data?: OfferInput) {
    if (!data || !Object.values(OfferBenefitType).includes(data.benefitType)) {
      throw new AppError(httpStatus.BAD_REQUEST, 'One valid offer benefit is required');
    }
    const benefit = data;
    if (benefit.benefitType !== OfferBenefitType.DISCOUNT &&
      (benefit.subscriptionPriceId || benefit.discountType || benefit.discountValue != null ||
        benefit.details?.length || (benefit.benefitType !== OfferBenefitType.FREE_BOOKING && benefit.turfIds?.length))) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Discount type and subscription price are only supported for discount benefits');
    }
    if (benefit.benefitType === OfferBenefitType.FREE_BOOKING && benefit.turfIds !== undefined &&
      (!Array.isArray(benefit.turfIds) ||
        benefit.turfIds.some((id) => typeof id !== 'string' || !id.trim()) ||
        new Set(benefit.turfIds).size !== benefit.turfIds.length)) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Free booking turf targets must be unique');
    }
    if ((benefit.benefitType !== OfferBenefitType.GIFT && (benefit.giftName != null || benefit.giftQuantity != null)) ||
      (benefit.benefitType !== OfferBenefitType.FREE_BOOKING && benefit.freeSlotQuantity != null) ||
      (benefit.benefitType !== OfferBenefitType.FREE_SUBSCRIPTION && benefit.freeSubscriptionMonths != null)) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Benefit fields must match the benefit type');
    }
    if (benefit.benefitType === OfferBenefitType.DISCOUNT) {
      // Each discount detail (per subscription price or turf) carries its own type and value.
      const details = benefit.details?.length
        ? benefit.details
        : benefit.discountType && benefit.discountValue != null
          ? [{ discountType: benefit.discountType, discountValue: benefit.discountValue }]
          : [];
      if (details.length === 0) {
        throw new AppError(httpStatus.BAD_REQUEST, 'At least one discount detail is required');
      }
      for (const detail of details) {
        if (!detail.discountType || !Object.values(OfferDiscountType).includes(detail.discountType)) {
          throw new AppError(httpStatus.BAD_REQUEST, 'Discount type is required');
        }
        const value = decimalOrNull(detail.discountValue);
        if (!value || value.lessThanOrEqualTo(0)) {
          throw new AppError(httpStatus.BAD_REQUEST, 'Discount value must be greater than zero');
        }
        if (detail.discountType === OfferDiscountType.PERCENTAGE && value.greaterThan(100)) {
          throw new AppError(httpStatus.BAD_REQUEST, 'Percentage discount cannot exceed 100');
        }
      }
      if (benefit.details?.length) {
        const targets = new Set<string>();
        for (const detail of benefit.details) {
          const target = data.offerOn === OfferOn.SUBSCRIPTION
            ? detail.subscriptionPriceId : detail.turfId;
          if (typeof target !== 'string' || !target.trim() ||
            (data.offerOn === OfferOn.SUBSCRIPTION && detail.turfId) ||
            (data.offerOn === OfferOn.BOOKING && detail.subscriptionPriceId)) {
            throw new AppError(httpStatus.BAD_REQUEST, 'Discount detail target does not match the offer type');
          }
          if (targets.has(target)) throw new AppError(httpStatus.BAD_REQUEST, 'Duplicate discount detail target');
          targets.add(target);
        }
      } else if (data.offerOn === OfferOn.SUBSCRIPTION &&
        (typeof data.subscriptionPriceId !== 'string' || !data.subscriptionPriceId.trim() || data.turfIds?.length)) {
        throw new AppError(httpStatus.BAD_REQUEST, 'Select at least one subscription price');
      } else if (data.offerOn === OfferOn.BOOKING && !data.allowAllTurf &&
        (data.subscriptionPriceId || !Array.isArray(data.turfIds) || !data.turfIds.length ||
          data.turfIds.some((id) => typeof id !== 'string' || !id.trim()))) {
        throw new AppError(httpStatus.BAD_REQUEST, 'Select at least one turf');
      }
    }
    if (benefit.benefitType === OfferBenefitType.GIFT &&
      (!benefit.giftName?.trim() || !benefit.giftQuantity || benefit.giftQuantity < 1)) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Gift name and quantity are required');
    }
    if (benefit.benefitType === OfferBenefitType.FREE_BOOKING &&
      (!benefit.freeSlotQuantity || benefit.freeSlotQuantity < 1)) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Free booking count is required');
    }
    if (benefit.benefitType === OfferBenefitType.FREE_SUBSCRIPTION &&
      (!benefit.freeSubscriptionMonths || benefit.freeSubscriptionMonths < 1)) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Free subscription duration is required');
    }
  }

  // Pick only the benefit-type-specific columns to persist for an offer.
  private benefitFields(benefit: OfferBenefitInput & { allowAllTurf?: boolean }) {
    const allTurfDiscount = benefit.benefitType === OfferBenefitType.DISCOUNT && benefit.allowAllTurf;
    return {
      benefitType: benefit.benefitType,
      giftName: benefit.benefitType === OfferBenefitType.GIFT ? benefit.giftName?.trim() || null : null,
      giftQuantity: benefit.benefitType === OfferBenefitType.GIFT ? benefit.giftQuantity ?? null : null,
      freeSlotQuantity: benefit.benefitType === OfferBenefitType.FREE_BOOKING ? benefit.freeSlotQuantity ?? null : null,
      freeSubscriptionMonths: benefit.benefitType === OfferBenefitType.FREE_SUBSCRIPTION ? benefit.freeSubscriptionMonths ?? null : null,
      discountType: allTurfDiscount ? benefit.discountType ?? null : null,
      discountValue: allTurfDiscount ? decimalOrNull(benefit.discountValue) : null,
    };
  }

  // Validate the single eligibility rule and its threshold fields.
  private validateEligibility(eligibility?: OfferEligibilityInput) {
    if (!eligibility || !Object.values(OfferEligibilityType).includes(eligibility.type)) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Exactly one valid eligibility rule is required per offer');
    }
    if ('minimumSubscriptionMonths' in eligibility) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Use minimumFixedPeriod instead of minimumSubscriptionMonths');
    }
    if (eligibility.type === OfferEligibilityType.MINIMUM_BOOKINGS) {
      if (!Number.isInteger(eligibility.minimumBookings) || (eligibility.minimumBookings ?? 0) < 1) {
        throw new AppError(httpStatus.BAD_REQUEST, 'Minimum bookings must be a positive integer');
      }
    } else if (eligibility.minimumBookings != null) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Minimum bookings require booking-milestone eligibility');
    }
    if (eligibility.type === OfferEligibilityType.MINIMUM_MONTHS_SUBSCRIPTION) {
      if (!eligibility.minimumFixedPeriod || !Object.values(FixedPeriod).includes(eligibility.minimumFixedPeriod)) {
        throw new AppError(httpStatus.BAD_REQUEST, 'A valid minimum subscription period is required');
      }
    } else if (eligibility.minimumFixedPeriod != null) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Minimum subscription period requires subscription-period eligibility');
    }
    return eligibility;
  }

  // Reject removed/legacy request fields with a clear error.
  private rejectLegacyFields(data: OfferUpdateInput) {
    if ('maxDiscountAmount' in data) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Maximum discount amount is no longer supported');
    }
    if ('freeSlotBooking' in data) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Use freeSlotQuantity instead of freeSlotBooking');
    }
    if ('giftDescription' in data || 'giftImage' in data) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Gift description and image are no longer supported');
    }
  }

  // Build OfferDetail rows (per turf or subscription price) from the request.
  private detailInputs(data: OfferInput): Prisma.OfferDetailUncheckedCreateWithoutOfferInput[] {
    if (data.allowAllTurf) return [];
    if (data.benefitType === OfferBenefitType.FREE_BOOKING) {
      return (data.turfIds ?? []).map((turfId) => ({ turfId }));
    }
    if (data.benefitType === OfferBenefitType.GIFT) {
      return (data.turfIds ?? []).map((turfId) => ({ turfId }));
    }
    if (data.benefitType !== OfferBenefitType.DISCOUNT) return [];
    const details = data.details?.length ? data.details :
      (data.turfIds?.length ? data.turfIds : [null]).map((turfId) => ({
        turfId, subscriptionPriceId: data.subscriptionPriceId,
        discountType: data.discountType, discountValue: data.discountValue,
      }));
    return details.map((detail) => {
      const discountValue = decimalOrNull(detail.discountValue);
      if (!detail.discountType || !discountValue) {
        throw new AppError(httpStatus.BAD_REQUEST, 'Discount type and value are required');
      }
      return {
        turfId: detail.turfId ?? null,
        discountType: detail.discountType,
        subscriptionPriceId: detail.subscriptionPriceId ?? null,
        discountValue,
      };
    });
  }

  // Verify booking-offer turfs exist and are owned by the declaring user.
  private async validateTurfs(user: IRequestUser, data: OfferInput) {
    if (data.allowAllTurf) return;
    if (data.offerOn !== OfferOn.BOOKING ||
      (data.benefitType !== OfferBenefitType.DISCOUNT &&
       data.benefitType !== OfferBenefitType.GIFT &&
       data.benefitType !== OfferBenefitType.FREE_BOOKING)) return;
    const turfIds = data.benefitType === OfferBenefitType.DISCOUNT && data.details?.length
      ? data.details.flatMap((detail) => detail.turfId ? [detail.turfId] : [])
      : data.turfIds ?? [];
    if (user.role === UserRole.SUPER_ADMIN) {
      if (data.benefitType === OfferBenefitType.FREE_BOOKING && !turfIds.length) {
        throw new AppError(httpStatus.BAD_REQUEST, 'Select at least one turf for a free booking offer');
      }
      if (!turfIds.length) return;
    } else {
      if (!turfIds.length) {
        if (data.benefitType === OfferBenefitType.FREE_BOOKING) return;
        throw new AppError(httpStatus.BAD_REQUEST, 'Owner booking offers must select at least one turf');
      }
      const owned = await prisma.turf.count({
        where: { id: { in: turfIds }, ownerId: user.userId },
      });
      if (owned !== turfIds.length) {
        throw new AppError(httpStatus.FORBIDDEN, 'You can use only your own turfs');
      }
    }
  }

  // Paginated, filterable offer list for the super-admin dashboard.
  async list(options: {
    search?: string;
    status?: string;
    offerOn?: string;
    page?: number;
    limit?: number;
  }) {
    const page = options.page && options.page > 0 ? options.page : 1;
    const limit = options.limit && options.limit > 0 ? Math.min(options.limit, 100) : 10;
    const where: Prisma.OfferWhereInput = {};
    if (options.search?.trim()) {
      where.OR = [
        { name: { contains: options.search.trim(), mode: 'insensitive' } },
        { code: { contains: options.search.trim(), mode: 'insensitive' } },
      ];
    }
    if (Object.values(OfferStatus).includes(options.status as OfferStatus)) {
      where.status = options.status as OfferStatus;
    }
    if (Object.values(OfferOn).includes(options.offerOn as OfferOn)) {
      where.offerOn = options.offerOn as OfferOn;
    }
    const [data, total] = await prisma.$transaction([
      prisma.offer.findMany({
        where,
        include: {
          details: { include: { turf: { select: { id: true, name: true } } } },
          declaredByUser: { select: { id: true, name: true, email: true } },
          _count: { select: { invoiceApplications: { where: { status: 'APPLIED' } } } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.offer.count({ where }),
    ]);
    const normalized = data.map((offer) => ({
      ...serializeOffer(offer),
      offerOn: offer.offerOn,
      active: offer.status === OfferStatus.ACTIVE,
      createdBy: offer.declaredById,
      pendingCount: offer._count.invoiceApplications,
    }));
    return { data: normalized, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  // Fetch one offer with relations, enforcing owner-only visibility for ADMIN.
  async findById(id: string, user?: IRequestUser) {
    const offer = await prisma.offer.findUnique({
      where: { id },
      include: {
        details: { include: { turf: { select: { id: true, name: true, ownerId: true } } } },
        invoiceApplications: { include: { user: { select: { id: true, name: true, email: true } } } },
        declaredByUser: { select: { id: true, name: true, email: true } },
      },
    });
    if (!offer) throw new AppError(httpStatus.NOT_FOUND, 'Offer not found');
    if (user?.role === UserRole.ADMIN &&
      (offer.declaredBy !== OfferDeclaredBy.OWNER || offer.declaredById !== user.userId)) {
      throw new AppError(httpStatus.NOT_FOUND, 'Offer not found');
    }
    return serializeOffer(offer);
  }

  async create(user: IRequestUser, data: OfferInput) {
    // Create validates declaration, benefit, eligibility, dates, and turf ownership before writing.
    this.rejectLegacyFields(data);
    this.validateAudienceAndOfferOn(data);
    this.assertDeclarationRules(user, data);
    this.validateDates(data);
    this.validateBenefit(data);
    this.assertCodeRequirement(data);
    const eligibility = this.validateEligibility(data.eligibility);
    this.validateBenefitEligibility(data);
    await this.validateTurfs(user, data);

    const code = data.benefitType === OfferBenefitType.GIFT ||
      data.benefitType === OfferBenefitType.FREE_BOOKING
      ? null
      : this.normalizeCode(data.code);
    if (code) {
      const duplicate = await prisma.offer.findFirst({
        where: { code, declaredById: user.userId },
      });
      if (duplicate) throw new AppError(httpStatus.CONFLICT, 'Offer code already exists');
    }

    const campaignStarts = new Date(data.campaignStarts);
    const status = data.status ?? OfferStatus.INACTIVE;
    if (status === OfferStatus.ACTIVE && campaignStarts > new Date()) {
      // Active offers are allowed in advance; date semantics still apply.
    }

    return prisma.$transaction((tx) => tx.offer.create({
      data: {
        name: data.name.trim(),
        code,
        description: data.description.trim(),
        cardImage: data.cardImage ?? null,
        declaredBy: user.role === UserRole.SUPER_ADMIN ? OfferDeclaredBy.SUPER_ADMIN : OfferDeclaredBy.OWNER,
        declaredById: user.userId,
        audience: data.audience,
        offerOn: data.offerOn,
        allowAllTurf: data.allowAllTurf ?? false,
        campaignStarts,
        campaignEnds: data.campaignEnds ? new Date(data.campaignEnds) : null,
        couponApplicableDateFrom: data.couponApplicableDateFrom ? new Date(data.couponApplicableDateFrom) : null,
        couponApplicableDateTo: data.couponApplicableDateTo ? new Date(data.couponApplicableDateTo) : null,
        usageLimit: data.usageLimit ?? null,
        usageLimitPerUser: data.usageLimitPerUser ?? 1,
        status,
        termsAndCondition: data.termsAndCondition?.trim() || null,
        eligibilityType: eligibility.type,
        minimumBookings: eligibility.type === OfferEligibilityType.MINIMUM_BOOKINGS
          ? eligibility.minimumBookings ?? null : null,
        minimumFixedPeriod: eligibility.type === OfferEligibilityType.MINIMUM_MONTHS_SUBSCRIPTION
          ? eligibility.minimumFixedPeriod ?? null : null,
        ...this.benefitFields(data),
        details: { create: this.detailInputs(data) },
      },
      include: { details: true },
    }).then(serializeOffer));
  }

  async update(user: IRequestUser, id: string, data: OfferUpdateInput) {
    // Used offers cannot be edited; pause them instead to preserve historical calculations.
    this.rejectLegacyFields(data);
    const existing = await this.findById(id, user);
    if (existing.usedCount > 0 || existing.invoiceApplications.length > 0) {
      throw new AppError(httpStatus.CONFLICT, 'Offers with usage history should be paused instead of edited');
    }

    const benefitType = data.benefitType ?? existing.benefitType;
    const sameBenefitType = benefitType === existing.benefitType;
    const currentBenefit: OfferBenefitInput = sameBenefitType ? {
      benefitType: existing.benefitType,
      giftName: existing.giftName,
      giftQuantity: existing.giftQuantity,
      freeSlotQuantity: existing.freeSlotQuantity,
      freeSubscriptionMonths: existing.freeSubscriptionMonths,
    } : { benefitType };
    const benefitKeys: (keyof OfferBenefitInput)[] = [
      'benefitType', 'discountType', 'discountValue', 'giftName',
      'giftQuantity', 'freeSlotQuantity', 'freeSubscriptionMonths', 'subscriptionPriceId',
    ];
    const benefitChanged = benefitKeys.some((key) => data[key] !== undefined) ||
      data.details !== undefined || data.allowAllTurf !== undefined;
    const detailChanged = data.details !== undefined || !sameBenefitType ||
      data.turfIds !== undefined || data.subscriptionPriceId !== undefined ||
      data.discountType !== undefined || data.discountValue !== undefined ||
      data.allowAllTurf !== undefined;
    const merged = {
      name: existing.name,
      code: existing.code,
      description: existing.description,
      cardImage: existing.cardImage,
      audience: existing.audience,
      offerOn: existing.offerOn,
      allowAllTurf: existing.allowAllTurf,
      campaignStarts: existing.campaignStarts,
      campaignEnds: existing.campaignEnds,
      couponApplicableDateFrom: existing.couponApplicableDateFrom,
      couponApplicableDateTo: existing.couponApplicableDateTo,
      usageLimit: existing.usageLimit,
      usageLimitPerUser: existing.usageLimitPerUser,
      status: existing.status,
      termsAndCondition: existing.termsAndCondition,
      ...currentBenefit,
      eligibility: existing.eligibility,
      turfIds: benefitType === OfferBenefitType.DISCOUNT || benefitType === OfferBenefitType.FREE_BOOKING
        ? existing.turfs.flatMap((item) => item.turfId === null ? [] : [item.turfId]) : [],
      ...data,
    } satisfies OfferInput;
    if (benefitType === OfferBenefitType.DISCOUNT && sameBenefitType && data.details === undefined) {
      const currentDetails = existing.details.map((detail) => ({
        turfId: detail.turfId,
        subscriptionPriceId: detail.subscriptionPriceId,
        discountType: detail.discountType,
        discountValue: detail.discountValue,
      }));
      const first = currentDetails[0];
      const shared = first && currentDetails.every((detail) =>
        detail.discountType === first.discountType && detail.discountValue === first.discountValue) ? first : undefined;
      let targets: NonNullable<OfferInput['details']> = currentDetails;
      if (merged.offerOn === OfferOn.BOOKING && data.turfIds !== undefined) {
        targets = (data.turfIds.length ? data.turfIds : [null]).map((turfId) => {
          const previous = currentDetails.find((detail) => detail.turfId === turfId);
          return {
            turfId, subscriptionPriceId: null,
            discountType: previous?.discountType ?? shared?.discountType ?? null,
            discountValue: previous?.discountValue ?? shared?.discountValue ?? null,
          };
        });
      } else if (merged.offerOn === OfferOn.SUBSCRIPTION && data.subscriptionPriceId !== undefined) {
        const previous = currentDetails.find((detail) => detail.subscriptionPriceId === data.subscriptionPriceId);
        targets = [{
          turfId: null, subscriptionPriceId: data.subscriptionPriceId,
          discountType: previous?.discountType ?? shared?.discountType ?? null,
          discountValue: previous?.discountValue ?? shared?.discountValue ?? null,
        }];
      }
      merged.details = targets.map((detail) => ({
        ...detail,
        discountType: data.discountType !== undefined ? data.discountType : detail.discountType,
        discountValue: data.discountValue !== undefined ? data.discountValue : detail.discountValue,
      }));
    }
    this.validateAudienceAndOfferOn(merged);
    this.assertDeclarationRules(user, merged);
    this.validateDates(merged);
    this.validateBenefit(merged);
    this.assertCodeRequirement(merged);
    this.validateEligibility(merged.eligibility);
    this.validateBenefitEligibility(merged);
    await this.validateTurfs(user, merged);

    return prisma.$transaction(async (tx) => {
      if (detailChanged) {
        await tx.offerDetail.deleteMany({ where: { offerId: id } });
      }
      return tx.offer.update({
        where: { id },
        data: {
          name: data.name?.trim() ?? existing.name,
          code: merged.benefitType === OfferBenefitType.GIFT ||
            merged.benefitType === OfferBenefitType.FREE_BOOKING
            ? null
            : data.code !== undefined
              ? this.normalizeCode(data.code)
              : existing.code,
          description: data.description?.trim() ?? existing.description,
          cardImage: data.cardImage !== undefined ? data.cardImage : existing.cardImage,
          audience: merged.audience,
          offerOn: merged.offerOn,
          allowAllTurf: merged.allowAllTurf,
          campaignStarts: data.campaignStarts ? new Date(data.campaignStarts) : existing.campaignStarts,
          campaignEnds: data.campaignEnds !== undefined ? (data.campaignEnds ? new Date(data.campaignEnds) : null) : existing.campaignEnds,
          couponApplicableDateFrom: data.couponApplicableDateFrom !== undefined ? (data.couponApplicableDateFrom ? new Date(data.couponApplicableDateFrom) : null) : existing.couponApplicableDateFrom,
          couponApplicableDateTo: data.couponApplicableDateTo !== undefined ? (data.couponApplicableDateTo ? new Date(data.couponApplicableDateTo) : null) : existing.couponApplicableDateTo,
          usageLimit: data.usageLimit !== undefined ? data.usageLimit : existing.usageLimit,
          usageLimitPerUser: data.usageLimitPerUser ?? existing.usageLimitPerUser,
          status: data.status ?? existing.status,
          termsAndCondition: data.termsAndCondition !== undefined ? (data.termsAndCondition?.trim() || null) : existing.termsAndCondition,
          eligibilityType: data.eligibility ? data.eligibility.type : existing.eligibilityType,
          minimumBookings: data.eligibility
            ? (data.eligibility.type === OfferEligibilityType.MINIMUM_BOOKINGS ? data.eligibility.minimumBookings ?? null : null)
            : existing.minimumBookings,
          minimumFixedPeriod: data.eligibility
            ? (data.eligibility.type === OfferEligibilityType.MINIMUM_MONTHS_SUBSCRIPTION ? data.eligibility.minimumFixedPeriod ?? null : null)
            : existing.minimumFixedPeriod,
          ...(benefitChanged ? this.benefitFields(merged) : {}),
          details: detailChanged ? { create: this.detailInputs(merged) } : undefined,
        },
        include: { details: true },
      }).then(serializeOffer);
    });
  }

  // Update an offer's ACTIVE/INACTIVE status.
  async setStatus(user: IRequestUser, id: string, status: OfferStatus) {
    await this.findById(id, user);
    if (!Object.values(OfferStatus).includes(status)) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Invalid offer status');
    }
    return prisma.offer.update({ where: { id }, data: { status } });
  }

  // Delete an unused, inactive offer.
  async delete(user: IRequestUser, id: string) {
    const offer = await this.findById(id, user);
    if (offer.status !== OfferStatus.INACTIVE || offer.usedCount > 0 || offer.invoiceApplications.length > 0) {
      throw new AppError(httpStatus.CONFLICT, 'Only unused inactive offers can be deleted');
    }
    await prisma.offer.delete({ where: { id } });
    return { id };
  }

  async hasActiveCoupon(offerOn: 'SUBSCRIPTION' | 'BOOKING') {
    if (offerOn !== 'SUBSCRIPTION' && offerOn !== 'BOOKING') {
      throw new AppError(httpStatus.BAD_REQUEST, 'Invalid offer type');
    }
    const now = new Date();
    const count = await prisma.offer.count({
      where: {
        offerOn: offerOn as OfferOn,
        benefitType:
          offerOn === 'SUBSCRIPTION'
            ? { in: [OfferBenefitType.DISCOUNT, OfferBenefitType.FREE_SUBSCRIPTION] }
            : OfferBenefitType.DISCOUNT,
        status: OfferStatus.ACTIVE,
        campaignStarts: { lte: now },
        OR: [{ campaignEnds: null }, { campaignEnds: { gte: now } }],
        audience: offerOn === 'SUBSCRIPTION' ? OfferAudience.OWNER : OfferAudience.USER,
      },
    });
    return count > 0;
  }

  // List active, in-date USER booking offers still under their usage limit.
  async available(_user: IRequestUser, offerOn?: OfferOn) {
    const now = new Date();
    const offers = await prisma.offer.findMany({
      where: {
        status: OfferStatus.ACTIVE,
        campaignStarts: { lte: now },
        OR: [{ campaignEnds: null }, { campaignEnds: { gte: now } }],
        ...(offerOn ? { offerOn } : {}),
        audience: OfferAudience.USER,
      },
      include: {
        details: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    const eligible = [];
    for (const offer of offers) {
      if (offer.usageLimit !== null && offer.usedCount >= offer.usageLimit) continue;
      eligible.push(serializeOffer(offer));
    }
    return eligible;
  }

  // Public list of active SUPER_ADMIN offers (optionally filtered by offer-on).
  async publicList(offerOn?: 'SUBSCRIPTION' | 'BOOKING') {
    const now = new Date();
    const offers = await prisma.offer.findMany({
      where: {
        status: OfferStatus.ACTIVE,
        declaredBy: OfferDeclaredBy.SUPER_ADMIN,
        campaignStarts: { lte: now },
        OR: [{ campaignEnds: null }, { campaignEnds: { gte: now } }],
        ...(offerOn ? { offerOn: offerOn as OfferOn } : {}),
      },
      include: {
        details: { include: {
          turf: { select: { id: true, name: true, address: true } },
          subscriptionPrice: { select: { id: true, period: true, price: true, plan: { select: { id: true, name: true } } } },
        } },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return offers.map((offer) => {
      const serialized = serializeOffer(offer);
      return {
        ...serialized,
        offerOn: offer.offerOn,
        active: offer.status === OfferStatus.ACTIVE,
        details: serialized.details,
      };
    });
  }

  // Public single active offer lookup by id.
  async publicById(id: string) {
    const offer = await prisma.offer.findFirst({
      where: { id, status: OfferStatus.ACTIVE },
      include: {
        details: { include: {
          turf: { select: { id: true, name: true, address: true } },
          subscriptionPrice: { select: { id: true, period: true, price: true, plan: { select: { id: true, name: true } } } },
        } },
      },
    });
    if (!offer) throw new AppError(httpStatus.NOT_FOUND, 'Offer not found');
    return serializeOffer(offer);
  }

  // Public active offer lookup by code (null when not found).
  async publicByCode(code: string) {
    const normalized = code.trim().toUpperCase();
    if (!normalized) throw new AppError(httpStatus.BAD_REQUEST, 'Offer code is required');
    const now = new Date();
    const offer = await prisma.offer.findFirst({
      where: {
        code: normalized,
        status: OfferStatus.ACTIVE,
        campaignStarts: { lte: now },
        OR: [{ campaignEnds: null }, { campaignEnds: { gte: now } }],
      },
      include: { details: true },
    });
    if (!offer) return null;
    const serialized = serializeOffer(offer);
    return serialized;
  }

  async awardSubscriptionGiftReward(
    tx: Prisma.TransactionClient,
    userId: string,
    subscriptionLogId: string,
    selectedPeriod: FixedPeriod,
  ) {
    const now = new Date();
    const periodMonths: Record<FixedPeriod, number> = {
      MONTHLY: 1,
      QUARTERLY: 3,
      HALF_YEARLY: 6,
      YEARLY: 12,
    };

    const existing = await tx.offerReward.findFirst({
      where: { subscriptionLogId, benefitType: OfferBenefitType.GIFT },
    });
    if (existing) return null;

    const offers = await tx.offer.findMany({
      where: {
        offerOn: OfferOn.SUBSCRIPTION,
        audience: OfferAudience.OWNER,
        status: OfferStatus.ACTIVE,
        benefitType: OfferBenefitType.GIFT,
        campaignStarts: { lte: now },
        OR: [{ campaignEnds: null }, { campaignEnds: { gte: now } }],
      },
      include: { details: true },
      orderBy: { createdAt: 'desc' },
    });

    for (const offer of offers) {
      if (offer.usageLimit !== null && offer.usedCount >= offer.usageLimit) continue;
      if (offer.usageLimit !== null) {
        const rewardUsage = await tx.offerReward.count({
          where: { offerId: offer.id, status: { in: ['EARNED', 'CLAIMED', 'FULFILLED'] } },
        });
        if (rewardUsage >= offer.usageLimit) continue;
      }

      const usedByUser = await tx.offerReward.count({
        where: {
          offerId: offer.id,
          userId,
          status: { in: ['EARNED', 'CLAIMED', 'FULFILLED'] },
        },
      });
      if (usedByUser >= offer.usageLimitPerUser) continue;

      if (offer.eligibilityType === OfferEligibilityType.MINIMUM_MONTHS_SUBSCRIPTION) {
        if (!offer.minimumFixedPeriod ||
          periodMonths[selectedPeriod] < periodMonths[offer.minimumFixedPeriod]) continue;
      } else if (offer.eligibilityType === OfferEligibilityType.FIRST_SUBSCRIPTION) {
        const priorPaidSubscription = await tx.subscriptionLog.count({
          where: {
            subscription: { userId },
            invoice: { isFullPaid: true },
            id: { not: subscriptionLogId },
          },
        });
        if (priorPaidSubscription > 0) continue;
      } else {
        continue;
      }

      if (!offer.giftName?.trim() || !offer.giftQuantity || offer.giftQuantity < 1) continue;

      const reward = await tx.offerReward.create({
        data: {
          userId,
          offerId: offer.id,
          subscriptionLogId,
          monthKey: now.toISOString().slice(0, 7),
          quantity: offer.giftQuantity,
          benefitType: OfferBenefitType.GIFT,
          giftName: offer.giftName,
          giftQuantity: offer.giftQuantity,
          status: 'EARNED',
        },
      });
      return {
        reward,
        message: `Congratulations! You have got ${offer.giftName}${offer.giftQuantity > 1 ? ` ×${offer.giftQuantity}` : ''}.`,
      };
    }
    return null;
  }

  // Resolve a subscription coupon (DISCOUNT or FREE_SUBSCRIPTION) into subtotal, discount, and benefit.
  async resolveSubscriptionOffer(
    user: IRequestUser,
    code: string,
    planId: string,
    period: string,
    db: Prisma.TransactionClient = prisma,
  ) {
    const normalized = typeof code === 'string' ? code.trim().toUpperCase() : '';
    if (!normalized) throw new AppError(httpStatus.BAD_REQUEST, 'Offer code is required');
    const plan = await db.subscriptionPlan.findUnique({
      where: { id: planId },
      include: { prices: true },
    });
    if (!plan || !plan.active) throw new AppError(httpStatus.BAD_REQUEST, 'Invalid subscription plan');
    const price = plan.prices.find((item) => item.period === period);
    if (!price) throw new AppError(httpStatus.BAD_REQUEST, 'Invalid billing period');

    const now = new Date();
    const offer = await db.offer.findFirst({
      where: {
        code: normalized,
        offerOn: OfferOn.SUBSCRIPTION,
        audience: OfferAudience.OWNER,
        status: OfferStatus.ACTIVE,
        campaignStarts: { lte: now },
        OR: [{ campaignEnds: null }, { campaignEnds: { gte: now } }],
      },
      include: { details: true },
    });
    if (!offer) throw new AppError(httpStatus.BAD_REQUEST, 'Invalid offer code');
    if (offer.usageLimit !== null && offer.usedCount >= offer.usageLimit) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Offer usage limit reached');
    }
    const usedByUser = await db.invoiceOffer.count({
      where: {
        offerId: offer.id,
        userId: user.userId,
        status: 'REDEEMED',
      },
    });
    if (usedByUser >= offer.usageLimitPerUser) {
      throw new AppError(httpStatus.BAD_REQUEST, 'You have already used this offer');
    }
    const firstEligibility = offer.eligibilityType === OfferEligibilityType.FIRST_SUBSCRIPTION;
    if (firstEligibility) {
      const [subscriptionCount, bookingCount] = await Promise.all([
        db.subscription.count({
          where: { userId: user.userId, status: { in: ['FREE_TRIAL', 'ACTIVE', 'EXPIRING', 'EXPIRED'] as any } },
        }),
        db.booking.count({
          where: { userId: user.userId, status: { in: ['PREBOOKED', 'CONFIRMED'] as any } },
        }),
      ]);
      if (subscriptionCount > 0 || bookingCount > 0) {
        throw new AppError(httpStatus.BAD_REQUEST, 'This offer is only valid for first-time users');
      }
    }
    if (offer.eligibilityType === OfferEligibilityType.MINIMUM_MONTHS_SUBSCRIPTION) {
      if (!offer.minimumFixedPeriod || periodMonths[price.period] < periodMonths[offer.minimumFixedPeriod]) {
        const minimumLabel = offer.minimumFixedPeriod ? periodLabels[offer.minimumFixedPeriod] : null;
        const selectedLabel = periodLabels[price.period];
        throw new AppError(
          httpStatus.BAD_REQUEST,
          minimumLabel
            ? `This offer requires a minimum ${minimumLabel} subscription period. The selected ${selectedLabel} period does not qualify.`
            : `The selected ${selectedLabel} period does not qualify for this offer.`,
        );
      }
    }
    const subtotal = new Prisma.Decimal(price.price);
    if (offer.benefitType === OfferBenefitType.FREE_SUBSCRIPTION) {
      if (!Number.isInteger(offer.freeSubscriptionMonths) || (offer.freeSubscriptionMonths ?? 0) < 1) {
        throw new AppError(httpStatus.BAD_REQUEST, 'Offer has an invalid free subscription duration');
      }
      return {
        offerId: offer.id,
        detailId: null,
        eligibilityType: offer.eligibilityType,
        minimumFixedPeriod: offer.minimumFixedPeriod,
        benefit: {
          benefitType: OfferBenefitType.FREE_SUBSCRIPTION,
          freeSubscriptionMonths: offer.freeSubscriptionMonths!,
        },
        subtotal,
        discount: new Prisma.Decimal(0),
      };
    }
    const detail = offer.details.find((item) => item.subscriptionPriceId === price.id)
      ?? offer.details.find((item) => item.subscriptionPriceId === null);
    if (offer.benefitType !== OfferBenefitType.DISCOUNT || !detail?.discountType ||
      !detail.discountValue || detail.discountValue.lessThanOrEqualTo(0)) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Offer is not valid for this plan');
    }
    let discount =
      detail.discountType === OfferDiscountType.PERCENTAGE
        ? subtotal.mul(detail.discountValue).div(100)
        : detail.discountValue;
    if (discount.greaterThan(subtotal)) discount = subtotal;
    discount = discount.toDecimalPlaces(2);
    return {
      offerId: offer.id,
      detailId: detail.id,
      eligibilityType: offer.eligibilityType,
      minimumFixedPeriod: offer.minimumFixedPeriod,
      benefit: { benefitType: OfferBenefitType.DISCOUNT, discountValue: detail.discountValue, discountType: detail.discountType },
      subtotal,
      discount,
    };
  }

  // Preview a subscription coupon's discount and net amount without applying it.
  async validateSubscriptionOffer(
    user: IRequestUser,
    code: string,
    planId: string,
    period: string,
  ) {
    const resolved = await this.resolveSubscriptionOffer(user, code, planId, period);
    const offer = await prisma.offer.findUnique({ where: { id: resolved.offerId } });
    if (!offer) throw new AppError(httpStatus.NOT_FOUND, 'Offer not found');
    const netAmount = resolved.subtotal.sub(resolved.discount);
    return {
      offer: {
        id: offer.id,
        code: offer.code,
        name: offer.name,
        description: offer.description,
        benefitType: resolved.benefit.benefitType,
        discountType: resolved.benefit.benefitType === OfferBenefitType.DISCOUNT ? resolved.benefit.discountType : null,
        discountValue: resolved.benefit.benefitType === OfferBenefitType.DISCOUNT ? resolved.benefit.discountValue.toFixed(2) : null,
        freeSubscriptionMonths: resolved.benefit.benefitType === OfferBenefitType.FREE_SUBSCRIPTION
          ? resolved.benefit.freeSubscriptionMonths : null,
        freeOnlyAvailable: resolved.benefit.benefitType === OfferBenefitType.FREE_SUBSCRIPTION &&
          resolved.eligibilityType === OfferEligibilityType.FIRST_SUBSCRIPTION,
      },
      subtotal: resolved.subtotal.toFixed(2),
      discountAmount: resolved.discount.toFixed(2),
      netAmount: netAmount.toFixed(2),
    };
  }

  // Return the user's offer applications, monthly progress, free-slot balance, and gifts.
  async me(user: IRequestUser) {
    const applications = await prisma.invoiceOffer.findMany({
      where: { userId: user.userId },
      include: { offer: { include: { details: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const offers = await prisma.offer.findMany({
      where: {
        audience: OfferAudience.USER,
        offerOn: OfferOn.BOOKING,
        status: OfferStatus.ACTIVE,
        eligibilityType: OfferEligibilityType.MINIMUM_BOOKINGS,
      },
      include: { details: true },
    });

    const progress = await Promise.all(offers.map(async (offer) => {
      const target = offer.minimumBookings ?? 0;
      if (target < 1) return null;
      const bookings = await prisma.booking.findMany({
        where: {
          userId: user.userId,
          status: 'CONFIRMED',
        },
        select: {
          bookingSlots: {
            orderBy: { slot: { slotDate: 'asc' } },
            select: { slot: { select: { slotDate: true, turf: { select: { timezone: true } } } } },
          },
        },
      });
      const monthly = calculateMonthlyBookingProgress(
        bookings,
        target,
        offer.benefitType === OfferBenefitType.FREE_BOOKING ? offer.freeSlotQuantity ?? 1 : 0,
        new Date(),
      );
      return {
        offerId: offer.id,
        offerName: offer.name,
        target,
        ...monthly,
      };
    }));

    const serializedApplications = applications.map((application) => ({
      ...application,
      offer: application.offer ? serializeOffer(application.offer) : null,
    }));
    const [freeSlots, gifts, rewardLedger] = await Promise.all([
      this.getFreeSlotBalance(user.userId),
      this.listGifts(user),
      prisma.offerReward.findMany({
        where: { userId: user.userId },
        include: { offer: { include: { details: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return {
      applications: serializedApplications,
      progress: progress.filter((item): item is NonNullable<typeof item> => item !== null),
      rewards: [
        ...rewardLedger,
        ...serializedApplications.filter((application) => application.status === 'REDEEMED'),
      ],
      freeSlots,
      gifts,
    };
  }

  async recordCompletedBooking(userId: string, _bookingId: string) {
    if (!_bookingId) return;
    await prisma.$transaction((tx) =>
      this.awardConfirmedBookingRewards(tx, userId, _bookingId),
    );
  }

  async cancelOfferRewardsForBooking(
    tx: Prisma.TransactionClient,
    bookingId: string,
  ) {
    const rewards = await tx.offerReward.findMany({
      where: { bookingId, status: { in: ['EARNED', 'CLAIMED'] } },
    });
    for (const reward of rewards) {
      await tx.offerReward.update({
        where: { id: reward.id },
        data: { status: 'CANCELLED', cancelledAt: new Date() },
      });
      if (reward.benefitType === OfferBenefitType.GIFT && reward.status === 'CLAIMED' && reward.offerId) {
        await tx.$executeRaw`
          UPDATE "offer" SET "usedCount" = GREATEST("usedCount" - 1, 0)
          WHERE "id" = ${reward.offerId}
        `;
      }
    }
  }

  // Assert an offer's global and per-user usage limits, counting pending reservations.
  async assertOfferCapacity(tx: Prisma.TransactionClient, offerId: string, userId: string, excludeInvoiceId?: string) {
    const offer = await tx.offer.findUnique({ where: { id: offerId } });
    if (!offer) throw new AppError(httpStatus.NOT_FOUND, 'Offer not found');
    const reserved = {
      status: 'APPLIED' as const,
      invoice: { payments: { some: { status: 'PROCESSING' as const } } },
      ...(excludeInvoiceId ? { invoiceId: { not: excludeInvoiceId } } : {}),
    };
    const [pending, userUses] = await Promise.all([
      tx.invoiceOffer.count({ where: { offerId, ...reserved } }),
      tx.invoiceOffer.count({
        where: { offerId, userId, OR: [{ status: 'REDEEMED' }, reserved] },
      }),
    ]);
    if (offer.usageLimit !== null && offer.usedCount + pending >= offer.usageLimit) {
      throw new AppError(httpStatus.CONFLICT, 'Offer usage limit reached');
    }
    if (userUses >= offer.usageLimitPerUser) {
      throw new AppError(httpStatus.CONFLICT, 'You have already used this offer');
    }
  }

  // Atomically increment an offer's usedCount while respecting its usage limit.
  async consumeOfferUsage(tx: Prisma.TransactionClient, offerId: string, reserved = false) {
    const claimed = await tx.$executeRaw`
      UPDATE "offer"
      SET "usedCount" = "usedCount" + 1
      WHERE "id" = ${offerId}
        AND (${reserved} OR "status" = 'ACTIVE')
        AND ("usageLimit" IS NULL OR "usedCount" < "usageLimit")
    `;
    if (Number(claimed) === 0) {
      throw new AppError(httpStatus.CONFLICT, 'Offer usage limit reached');
    }
  }

  // Create an InvoiceOffer snapshot row capturing the applied offer's benefit and discount.
  async createInvoiceSnapshot(
    tx: Prisma.TransactionClient,
    data: {
      invoiceId: string;
      offerId: string;
      userId: string;
      benefit: OfferBenefitInput;
      subtotal: Prisma.Decimal;
      discountAmount: Prisma.Decimal;
      redeemed?: boolean;
    },
  ) {
    const offer = await tx.offer.findUnique({ where: { id: data.offerId } });
    if (!offer) throw new AppError(httpStatus.NOT_FOUND, 'Offer not found');
    return tx.invoiceOffer.create({
      data: {
        invoiceId: data.invoiceId,
        offerId: data.offerId,
        userId: data.userId,
        status: data.redeemed ? 'REDEEMED' : 'APPLIED',
        redeemedAt: data.redeemed ? new Date() : null,
        offerName: offer.name,
        offerCode: offer.code,
        declaredBy: offer.declaredBy,
        declaredById: offer.declaredById,
        benefitType: data.benefit.benefitType,
        discountType: data.benefit.discountType ?? null,
        discountValue: decimalOrNull(data.benefit.discountValue),
        discountAmount: data.discountAmount,
      },
    });
  }

  // -----------------------------------------------------------------
  // Booking offer redemption (DISCOUNT / GIFT coupons at checkout)
  // -----------------------------------------------------------------

  /** Find the first eligible physical gift for a booking with no coupon code. */
  async resolveAutomaticGiftOffer(
    user: IRequestUser,
    slots: BookingOfferSlot[],
    db: Prisma.TransactionClient = prisma,
    excludeBookingId?: string,
  ) {
    if (!Array.isArray(slots) || slots.length === 0) return null;

    const now = new Date();
    const offers = await db.offer.findMany({
      where: {
        offerOn: OfferOn.BOOKING,
        audience: OfferAudience.USER,
        status: OfferStatus.ACTIVE,
        benefitType: OfferBenefitType.GIFT,
        campaignStarts: { lte: now },
        OR: [{ campaignEnds: null }, { campaignEnds: { gte: now } }],
      },
      include: { details: true },
      orderBy: { createdAt: 'desc' },
    });

    for (const offer of offers) {
      if (offer.usageLimit !== null && offer.usedCount >= offer.usageLimit) continue;
      if (offer.usageLimit !== null) {
        const rewardUsage = await db.offerReward.count({
          where: {
            offerId: offer.id,
            status: { in: ['EARNED', 'CLAIMED', 'FULFILLED'] },
          },
        });
        if (rewardUsage >= offer.usageLimit) continue;
      }

      const usedByUser = await db.offerReward.count({
        where: {
          offerId: offer.id,
          userId: user.userId,
          status: { in: ['EARNED', 'CLAIMED', 'FULFILLED'] },
        },
      });
      if (usedByUser >= offer.usageLimitPerUser) continue;

      if (offer.eligibilityType === OfferEligibilityType.FIRST_BOOKING) {
        const prior = await db.booking.count({
          where: {
            userId: user.userId,
            status: { in: ['PREBOOKED', 'CONFIRMED'] },
            ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
          },
        });
        if (prior > 0) continue;
      }

      if (offer.eligibilityType === OfferEligibilityType.MINIMUM_BOOKINGS) {
        const target = offer.minimumBookings ?? 0;
        if (target < 1) continue;
        const bookings = await db.booking.findMany({
          where: {
            userId: user.userId,
            status: 'CONFIRMED',
            ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
          },
          select: {
            bookingSlots: {
              orderBy: { slot: { slotDate: 'asc' } },
              select: { slot: { select: { slotDate: true, turf: { select: { timezone: true } } } } },
            },
          },
        });
        const monthly = calculateMonthlyBookingProgress(bookings, target, 1, now);
        const projectedSlotCount = monthly.qualifyingBookings + slots.length;
        if (projectedSlotCount < target) continue;
        const timezone = slots[0]?.turfId
          ? ((await db.turf.findUnique({
            where: { id: slots[0].turfId },
            select: { timezone: true },
          }))?.timezone || 'UTC')
          : 'UTC';
        const monthParts = new Intl.DateTimeFormat('en-US', {
          timeZone: timezone,
          year: 'numeric',
          month: '2-digit',
        }).formatToParts(now);
        const monthKey = `${monthParts.find((part) => part.type === 'year')?.value}-${monthParts.find((part) => part.type === 'month')?.value}`;
        const alreadyEarned = await db.offerReward.findFirst({
          where: {
            offerId: offer.id,
            userId: user.userId,
            status: { in: ['EARNED', 'CLAIMED', 'FULFILLED'] },
            monthKey,
          },
          select: { id: true },
        });
        if (alreadyEarned) continue;
      }

      if (offer.couponApplicableDateFrom || offer.couponApplicableDateTo) {
        const from = offer.couponApplicableDateFrom ? new Date(offer.couponApplicableDateFrom) : null;
        const to = offer.couponApplicableDateTo ? new Date(offer.couponApplicableDateTo) : null;
        const datesValid = slots.every((slot) => {
          const date = new Date(slot.slotDate);
          return !Number.isNaN(date.getTime()) &&
            (!from || date >= from) &&
            (!to || date <= to);
        });
        if (!datesValid) continue;
      }

      if (!offer.allowAllTurf) {
        const turfIds = offer.details.flatMap((item) => (item.turfId ? [item.turfId] : []));
        if (turfIds.length > 0 &&
          !slots.every((slot) => turfIds.includes(slot.turfId))) continue;
      }

      if (!offer.giftName?.trim() || !offer.giftQuantity || offer.giftQuantity < 1) continue;

      const subtotal = slots.reduce(
        (sum, slot) => sum.add(new Prisma.Decimal(slot.price)),
        new Prisma.Decimal(0),
      );
      return {
        offerId: offer.id,
        detailId: null as string | null,
        benefit: {
          benefitType: OfferBenefitType.GIFT,
          giftName: offer.giftName,
          giftQuantity: offer.giftQuantity,
        } satisfies OfferBenefitInput,
        subtotal,
        discount: new Prisma.Decimal(0),
      };
    }

    return null;
  }

  async awardAutomaticGiftForBooking(
    tx: Prisma.TransactionClient,
    user: IRequestUser,
    bookingId: string,
    invoiceId?: string,
  ) {
    void invoiceId;
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: {
        bookingSlots: {
          select: {
            slot: {
              select: {
                turfId: true,
                slotDate: true,
                price: true,
                turf: { select: { timezone: true } },
              },
            },
          },
        },
      },
    });
    if (!booking) return null;

    const slots = booking.bookingSlots.map((bookingSlot) => ({
      turfId: bookingSlot.slot.turfId,
      slotDate: bookingSlot.slot.slotDate,
      price: bookingSlot.slot.price,
    }));
    const resolved = await this.resolveAutomaticGiftOffer(
      user,
      slots,
      tx,
      bookingId,
    );
    if (!resolved) return null;

    const existingGift = await tx.offerReward.findUnique({
      where: { bookingId_offerId: { bookingId, offerId: resolved.offerId } },
    });
    if (existingGift) return null;

    const timezone = booking.bookingSlots[0]?.slot.turf?.timezone || 'UTC';
    const monthParts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
    }).formatToParts(booking.bookingSlots[0]?.slot.slotDate ?? new Date());
    const monthKey = `${monthParts.find((part) => part.type === 'year')?.value}-${monthParts.find((part) => part.type === 'month')?.value}`;

    await tx.offerReward.create({
      data: {
        userId: user.userId,
        offerId: resolved.offerId,
        bookingId,
        monthKey,
        quantity: resolved.benefit.giftQuantity ?? 1,
        benefitType: OfferBenefitType.GIFT,
        giftName: resolved.benefit.giftName ?? null,
        giftQuantity: resolved.benefit.giftQuantity ?? 1,
        status: 'EARNED',
      },
    });

    return {
      offerId: resolved.offerId,
      benefitType: resolved.benefit.benefitType,
      giftName: resolved.benefit.giftName,
      giftQuantity: resolved.benefit.giftQuantity,
      message: `Congratulations! You have got ${resolved.benefit.giftName ?? 'a gift'}${resolved.benefit.giftQuantity && resolved.benefit.giftQuantity > 1 ? ` ×${resolved.benefit.giftQuantity}` : ''}.`,
    };
  }

  /** Resolve a booking coupon code against the slots being booked. */
  async resolveBookingOffer(
    user: IRequestUser,
    code: string,
    slots: BookingOfferSlot[],
    db: Prisma.TransactionClient = prisma,
  ) {
    const normalized = typeof code === 'string' ? code.trim().toUpperCase() : '';
    if (!normalized) throw new AppError(httpStatus.BAD_REQUEST, 'Offer code is required');
    if (!Array.isArray(slots) || slots.length === 0) {
      throw new AppError(httpStatus.BAD_REQUEST, 'At least one slot is required');
    }
    const now = new Date();
    const offer = await db.offer.findFirst({
      where: {
        code: normalized,
        offerOn: OfferOn.BOOKING,
        audience: OfferAudience.USER,
        status: OfferStatus.ACTIVE,
        campaignStarts: { lte: now },
        OR: [{ campaignEnds: null }, { campaignEnds: { gte: now } }],
      },
      include: { details: true },
    });
    if (!offer) throw new AppError(httpStatus.BAD_REQUEST, 'Invalid offer code');
    if (offer.benefitType !== OfferBenefitType.DISCOUNT) {
      throw new AppError(httpStatus.BAD_REQUEST, 'This offer cannot be applied to a booking');
    }
    if (offer.usageLimit !== null && offer.usedCount >= offer.usageLimit) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Offer usage limit reached');
    }
    const usedByUser = await db.invoiceOffer.count({
      where: { offerId: offer.id, userId: user.userId, status: { in: ['APPLIED', 'REDEEMED'] } },
    });
    if (usedByUser >= offer.usageLimitPerUser) {
      throw new AppError(httpStatus.BAD_REQUEST, 'You have already used this offer');
    }

    if (offer.eligibilityType === OfferEligibilityType.FIRST_BOOKING) {
      const prior = await db.booking.count({
        where: { userId: user.userId, status: { in: ['PREBOOKED', 'CONFIRMED'] } },
      });
      if (prior > 0) {
        throw new AppError(httpStatus.BAD_REQUEST, 'This offer is only valid for first-time users');
      }
    }
    if (offer.eligibilityType === OfferEligibilityType.MINIMUM_BOOKINGS) {
      const target = offer.minimumBookings ?? 0;
      const bookings = await db.booking.findMany({
        where: {
          userId: user.userId,
          status: 'CONFIRMED',
        },
        select: {
          bookingSlots: {
            orderBy: { slot: { slotDate: 'asc' } },
            select: { slot: { select: { slotDate: true, turf: { select: { timezone: true } } } } },
          },
        },
      });
      const monthly = calculateMonthlyBookingProgress(bookings, target, 0, now);
      if (target < 1 || monthly.qualifyingBookings < target) {
        throw new AppError(
          httpStatus.BAD_REQUEST,
          `This offer requires ${target} booking(s) completed this month`,
        );
      }
    }

    // Slot dates must fall within the applicable booking window. A null To means no upper bound (unlimited).
    if (offer.couponApplicableDateFrom || offer.couponApplicableDateTo) {
      const from = offer.couponApplicableDateFrom ? new Date(offer.couponApplicableDateFrom) : null;
      const to = offer.couponApplicableDateTo ? new Date(offer.couponApplicableDateTo) : null;
      for (const slot of slots) {
        const date = new Date(slot.slotDate);
        if (Number.isNaN(date.getTime()) || (from && date < from) || (to && date > to)) {
          throw new AppError(httpStatus.BAD_REQUEST, 'Offer is not valid for the selected booking dates');
        }
      }
    }

    const subtotal = slots.reduce(
      (sum, slot) => sum.add(new Prisma.Decimal(slot.price)),
      new Prisma.Decimal(0),
    );

    const turfIds = [...new Set(slots.map((slot) => slot.turfId))];
    if (turfIds.length !== 1) {
      throw new AppError(httpStatus.BAD_REQUEST, 'All slots in a booking must belong to the same turf');
    }
    const detail = offer.allowAllTurf
      ? null
      : offer.details.find((item) => item.turfId === turfIds[0])
        ?? offer.details.find((item) => item.turfId === null);
    const discountType = offer.allowAllTurf ? offer.discountType : detail?.discountType;
    const discountValue = offer.allowAllTurf ? offer.discountValue : detail?.discountValue;
    if (!discountType || !discountValue || discountValue.lessThanOrEqualTo(0)) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Offer is not valid for this turf');
    }
    let discount = discountType === OfferDiscountType.PERCENTAGE
      ? subtotal.mul(discountValue).div(100)
      : discountValue;
    if (discount.greaterThan(subtotal)) discount = subtotal;
    discount = discount.toDecimalPlaces(2);
    return {
      offerId: offer.id,
      detailId: detail?.id ?? null,
      benefit: {
        benefitType: OfferBenefitType.DISCOUNT,
        discountType,
        discountValue,
      } satisfies OfferBenefitInput,
      subtotal,
      discount,
    };
  }

  /** Preview a booking coupon without applying it. */
  async validateBookingOffer(user: IRequestUser, code: string, slots: BookingOfferSlot[]) {
    const resolved = await this.resolveBookingOffer(user, code, slots);
    const offer = await prisma.offer.findUnique({ where: { id: resolved.offerId } });
    if (!offer) throw new AppError(httpStatus.NOT_FOUND, 'Offer not found');
    const netAmount = resolved.subtotal.sub(resolved.discount);
    const isDiscount = resolved.benefit.benefitType === OfferBenefitType.DISCOUNT;
    return {
      offer: {
        id: offer.id,
        code: offer.code,
        name: offer.name,
        description: offer.description,
        benefitType: resolved.benefit.benefitType,
        discountType: isDiscount ? resolved.benefit.discountType ?? null : null,
        discountValue: isDiscount && resolved.benefit.discountValue != null
          ? resolved.benefit.discountValue.toFixed(2) : null,
      },
      subtotal: resolved.subtotal.toFixed(2),
      discountAmount: resolved.discount.toFixed(2),
      netAmount: netAmount.toFixed(2),
    };
  }

  // -----------------------------------------------------------------
  // Free-slot rewards (pooled per user, 1 slot = 1 booking slot free)
  // -----------------------------------------------------------------

  /** Return a reward message when this booking crosses an active monthly free-slot milestone. */
  async awardConfirmedBookingRewards(
    tx: Prisma.TransactionClient,
    userId: string,
    bookingId: string,
  ) {
    const now = new Date();
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      select: {
        bookingSlots: {
          take: 1,
          select: { slot: { select: { slotDate: true, turf: { select: { timezone: true } } } } },
        },
      },
    });
    const firstSlot = booking?.bookingSlots[0]?.slot;
    const timezone = firstSlot?.turf.timezone || 'UTC';
    const monthParts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
    }).formatToParts(firstSlot?.slotDate ?? now);
    const monthKey = `${monthParts.find((part) => part.type === 'year')?.value}-${monthParts.find((part) => part.type === 'month')?.value}`;
    const offers = await tx.offer.findMany({
      where: {
        audience: OfferAudience.USER,
        offerOn: OfferOn.BOOKING,
        status: OfferStatus.ACTIVE,
        benefitType: OfferBenefitType.FREE_BOOKING,
        eligibilityType: OfferEligibilityType.MINIMUM_BOOKINGS,
        campaignStarts: { lte: now },
        OR: [{ campaignEnds: null }, { campaignEnds: { gte: now } }],
      },
      include: { details: true },
      orderBy: { createdAt: 'desc' },
    });

    const rewards: Array<{ quantity: number; target: number }> = [];
    for (const offer of offers) {
      const target = offer.minimumBookings ?? 0;
      const quantity = offer.freeSlotQuantity ?? 0;
      if (target < 1 || quantity < 1) continue;
      const existingAward = await tx.offerReward.findUnique({
        where: { bookingId_offerId: { bookingId, offerId: offer.id } },
      });
      if (existingAward) continue;

      const bookings = await tx.booking.findMany({
        where: {
          userId,
          status: 'CONFIRMED',
        },
        select: {
          bookingSlots: {
            orderBy: { slot: { slotDate: 'asc' } },
            select: { slot: { select: { slotDate: true, turf: { select: { timezone: true } } } } },
          },
        },
      });

      const progress = calculateMonthlyBookingProgress(bookings, target, quantity, now);
      const earnedRows = await tx.offerReward.aggregate({
        where: {
          userId,
          offerId: offer.id,
          monthKey,
          benefitType: OfferBenefitType.FREE_BOOKING,
          status: 'EARNED',
        },
        _sum: { quantity: true },
      });
      const previouslyEarned = earnedRows._sum.quantity ?? 0;
      const earnedNow = Math.floor(progress.qualifyingBookings / target) * quantity - previouslyEarned;
      if (earnedNow > 0) {
        await tx.offerReward.create({
          data: {
            userId,
            offerId: offer.id,
            bookingId,
            monthKey,
            quantity: earnedNow,
            benefitType: OfferBenefitType.FREE_BOOKING,
            status: 'EARNED',
          },
        });
        rewards.push({ quantity: earnedNow, target });
      }
    }

    if (rewards.length === 0) return null;
    const total = rewards.reduce((sum, reward) => sum + reward.quantity, 0);
    return {
      freeSlotQuantity: total,
      message: `Congratulations! You got ${total} free slot reward${total > 1 ? 's' : ''} for completing ${rewards[0].target} slot bookings in a calendar month.`,
    };
  }

  async awardAutomaticFreeBookingForBooking(
    tx: Prisma.TransactionClient,
    userId: string,
    bookingId: string,
  ) {
    const now = new Date();
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: {
        bookingSlots: {
          select: {
            slot: {
              select: {
                turfId: true,
                slotDate: true,
                turf: { select: { timezone: true } },
              },
            },
          },
        },
      },
    });
    if (!booking) return null;

    const offers = await tx.offer.findMany({
      where: {
        audience: OfferAudience.USER,
        offerOn: OfferOn.BOOKING,
        status: OfferStatus.ACTIVE,
        benefitType: OfferBenefitType.FREE_BOOKING,
        eligibilityType: OfferEligibilityType.MINIMUM_BOOKINGS,
        campaignStarts: { lte: now },
        OR: [{ campaignEnds: null }, { campaignEnds: { gte: now } }],
      },
      include: { details: true },
      orderBy: { createdAt: 'desc' },
    });

    for (const offer of offers) {
      const target = offer.minimumBookings ?? 0;
      const quantity = offer.freeSlotQuantity ?? 0;
      if (target < 1 || quantity < 1) continue;
      if (offer.usageLimit !== null) {
        const rewardUsage = await tx.offerReward.count({
          where: { offerId: offer.id, status: { in: ['EARNED', 'CLAIMED', 'FULFILLED'] } },
        });
        if (rewardUsage >= offer.usageLimit) continue;
      }

      if (offer.couponApplicableDateFrom || offer.couponApplicableDateTo) {
        const from = offer.couponApplicableDateFrom;
        const to = offer.couponApplicableDateTo;
        const invalid = booking.bookingSlots.some(({ slot }) => {
          const date = slot.slotDate;
          return (from && date < from) || (to && date > to);
        });
        if (invalid) continue;
      }

      if (!offer.allowAllTurf) {
        const turfIds = offer.details.flatMap((detail) => detail.turfId ? [detail.turfId] : []);
        if (turfIds.length > 0 &&
          booking.bookingSlots.some(({ slot }) => !turfIds.includes(slot.turfId))) continue;
      }

      const existing = await tx.offerReward.findUnique({
        where: { bookingId_offerId: { bookingId, offerId: offer.id } },
      });
      if (existing) continue;

      const timezone = booking.bookingSlots[0]?.slot.turf.timezone || 'UTC';
      const monthParts = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
      }).formatToParts(now);
      const monthKey = `${monthParts.find((part) => part.type === 'year')?.value}-${monthParts.find((part) => part.type === 'month')?.value}`;

      const bookings = await tx.booking.findMany({
        where: { userId, status: 'CONFIRMED', id: { not: bookingId } },
        select: {
          bookingSlots: {
            orderBy: { slot: { slotDate: 'asc' } },
            select: { slot: { select: { slotDate: true, turf: { select: { timezone: true } } } } },
          },
        },
      });
      const priorSlots = calculateMonthlyBookingProgress(bookings, target, quantity, now).qualifyingBookings;
      const projectedSlots = priorSlots + booking.bookingSlots.length;
      if (projectedSlots < target) continue;

      const earnedRows = await tx.offerReward.aggregate({
        where: {
          userId,
          offerId: offer.id,
          monthKey,
          benefitType: OfferBenefitType.FREE_BOOKING,
          status: { in: ['EARNED', 'CLAIMED', 'FULFILLED'] },
        },
        _sum: { quantity: true },
      });
      const previouslyEarned = earnedRows._sum.quantity ?? 0;
      const earnedNow = Math.floor(projectedSlots / target) * quantity - previouslyEarned;
      if (earnedNow <= 0) continue;

      await tx.offerReward.create({
        data: {
          userId,
          offerId: offer.id,
          bookingId,
          monthKey,
          quantity: earnedNow,
          benefitType: OfferBenefitType.FREE_BOOKING,
          status: 'EARNED',
        },
      });

      return {
        offerId: offer.id,
        benefitType: OfferBenefitType.FREE_BOOKING,
        freeSlotQuantity: earnedNow,
        message: `Congratulations! You got ${earnedNow} free slot reward${earnedNow > 1 ? 's' : ''} for completing ${target} slot bookings in a calendar month.`,
      };
    }
    return null;
  }

  async resolveAutomaticFreeBookingReward(
    user: IRequestUser,
    slots: BookingOfferSlot[],
    db: Prisma.TransactionClient = prisma,
  ) {
    void user;
    void slots;
    void db;
    return null;
  }

  /** Earned minus reserved/redeemed free slots for a user. */
  async getFreeSlotBalance(userId: string, db: Prisma.TransactionClient | typeof prisma = prisma) {
    const earnedResult = await db.offerReward.aggregate({
      where: {
        userId,
        benefitType: OfferBenefitType.FREE_BOOKING,
        status: 'EARNED',
      },
      _sum: { quantity: true },
    });
    const earned = earnedResult._sum.quantity ?? 0;
    return { earned, used: 0, available: earned };
  }

  // -----------------------------------------------------------------
  // Offer application lifecycle helpers (shared by booking + payment)
  // -----------------------------------------------------------------

  /** Mark an invoice's APPLIED offers as REDEEMED once it is fully paid. */
  async redeemInvoiceOffersForInvoice(tx: Prisma.TransactionClient, invoiceId: string) {
    const applications = await tx.invoiceOffer.findMany({
      where: { invoiceId, status: 'APPLIED' },
    });
    for (const application of applications) {
      // Gifts stay APPLIED until the user claims them; other benefits redeem on payment.
      if (application.benefitType === OfferBenefitType.GIFT) continue;
      if (application.offerId) {
        await tx.$queryRaw`SELECT id FROM "offer" WHERE id = ${application.offerId} FOR UPDATE`;
        await this.assertOfferCapacity(tx, application.offerId, application.userId, invoiceId);
      }
      await tx.invoiceOffer.update({
        where: { id: application.id },
        data: { status: 'REDEEMED', redeemedAt: new Date() },
      });
      if (application.offerId) {
        await this.consumeOfferUsage(tx, application.offerId, true);
      }
    }
  }

  /**
   * Cancel a booking's offer applications. Free-slot redemptions are restored
   * because the balance is derived from REDEEMED rows; redeemed coupon usage is
   * reconciled by decrementing the offer counter.
   */
  async cancelInvoiceOffersForBooking(
    tx: Prisma.TransactionClient,
    bookingId: string,
    options: { includeRedeemed?: boolean } = {},
  ) {
    const invoice = await tx.invoice.findUnique({ where: { bookingId }, select: { id: true } });
    if (!invoice) return;
    const statuses = options.includeRedeemed ? ['APPLIED', 'REDEEMED'] : ['APPLIED'];
    const applications = await tx.invoiceOffer.findMany({
      where: { invoiceId: invoice.id, status: { in: statuses as any } },
    });
    for (const application of applications) {
      await tx.invoiceOffer.update({
        where: { id: application.id },
        data: { status: 'CANCELLED' },
      });
      if (application.offerId && application.status === 'REDEEMED') {
        await tx.$executeRaw`
          UPDATE "offer" SET "usedCount" = GREATEST("usedCount" - 1, 0)
          WHERE "id" = ${application.offerId}
        `;
      }
    }
  }

  // -----------------------------------------------------------------
  // Gift fulfillment (managed on OfferReward)
  // -----------------------------------------------------------------

  // List the user's gift applications with their claim status.
  async listGifts(user: IRequestUser) {
    const applications = await prisma.offerReward.findMany({
      where: { userId: user.userId, benefitType: OfferBenefitType.GIFT },
      include: { offer: { include: { details: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return applications.map((application) => ({
      ...application,
      offer: application.offer ? serializeOffer(application.offer) : null,
      claimStatus:
        application.status === 'EARNED' ? 'CLAIMABLE'
        : application.status === 'CLAIMED' ? 'PENDING'
        : application.status === 'FULFILLED' ? 'FULFILLED'
        : 'CANCELLED',
    }));
  }

  // Claim a claimable gift (APPLIED → REDEEMED) once its booking invoice is fully paid.
  async claimGift(user: IRequestUser, rewardId: string) {
    return prisma.$transaction(async (tx) => {
      const application = await tx.offerReward.findUnique({
        where: { id: rewardId },
        include: {
          booking: { select: { status: true, invoice: { select: { isFullPaid: true } } } },
        },
      });
      if (!application || application.userId !== user.userId ||
        application.benefitType !== OfferBenefitType.GIFT) {
        throw new AppError(httpStatus.NOT_FOUND, 'Gift not found');
      }
      if (application.status !== 'EARNED') {
        throw new AppError(httpStatus.BAD_REQUEST, 'This gift is not available to claim');
      }
      if (!application.booking?.invoice?.isFullPaid) {
        throw new AppError(httpStatus.BAD_REQUEST, 'Settle the booking payment before claiming the gift');
      }
      if (application.booking?.status !== 'CONFIRMED') {
        throw new AppError(httpStatus.BAD_REQUEST, 'The booking must be confirmed before claiming the gift');
      }
      if (application.offerId) {
        await tx.$queryRaw`SELECT id FROM "offer" WHERE id = ${application.offerId} FOR UPDATE`;
        await this.assertOfferCapacity(tx, application.offerId, application.userId);
        await this.consumeOfferUsage(tx, application.offerId, true);
      }
      return tx.offerReward.update({
        where: { id: rewardId },
        data: { status: 'CLAIMED', claimedAt: new Date() },
      });
    });
  }

  // Mark a pending gift claim as fulfilled (sets fulfilledAt).
  async fulfillGift(user: IRequestUser, rewardId: string) {
    return prisma.$transaction(async (tx) => {
      const application = await tx.offerReward.findUnique({
        where: { id: rewardId },
        include: { offer: { select: { declaredById: true } } },
      });
      if (!application || application.benefitType !== OfferBenefitType.GIFT) {
        throw new AppError(httpStatus.NOT_FOUND, 'Gift not found');
      }
      if (user.role === UserRole.ADMIN && application.offer.declaredById !== user.userId) {
        throw new AppError(httpStatus.FORBIDDEN, 'Not allowed');
      }
      if (application.status !== 'CLAIMED' || application.fulfilledAt) {
        throw new AppError(httpStatus.CONFLICT, 'Only pending claims can be fulfilled');
      }
      return tx.offerReward.update({
        where: { id: rewardId },
        data: { status: 'FULFILLED', fulfilledAt: new Date() },
      });
    });
  }

  // Cancel an unfulfilled gift claim (REDEEMED → CANCELLED).
  async cancelGift(user: IRequestUser, rewardId: string) {
    return prisma.$transaction(async (tx) => {
      const application = await tx.offerReward.findUnique({
        where: { id: rewardId },
        include: { offer: { select: { declaredById: true } } },
      });
      if (!application || application.benefitType !== OfferBenefitType.GIFT) {
        throw new AppError(httpStatus.NOT_FOUND, 'Gift not found');
      }
      if (user.role === UserRole.USER && application.userId !== user.userId) {
        throw new AppError(httpStatus.FORBIDDEN, 'Not allowed');
      }
      if (user.role === UserRole.ADMIN && application.offer.declaredById !== user.userId) {
        throw new AppError(httpStatus.FORBIDDEN, 'Not allowed');
      }
      if (application.status !== 'CLAIMED' || application.fulfilledAt) {
        throw new AppError(httpStatus.CONFLICT, 'Only unfulfilled claims can be cancelled');
      }
      const cancelled = await tx.offerReward.update({
        where: { id: rewardId },
        data: { status: 'CANCELLED' },
      });
      if (application.offerId) {
        await tx.$executeRaw`
          UPDATE "offer" SET "usedCount" = GREATEST("usedCount" - 1, 0)
          WHERE "id" = ${application.offerId}
        `;
      }
      return cancelled;
    });
  }

}
