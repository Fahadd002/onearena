'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { CalendarCheck2, Check, Copy, MapPin, UserCheck, Users } from 'lucide-react';

export interface OfferDetail {
  id: string;
  couponId?: string;
  discountType: 'PERCENTAGE' | 'FIXED' | string | null;
  discountValue?: number | null;
  discount?: number;
  percentage?: number;
  amount?: number;
  minPurchaseAmount?: number | null;
  subscriptionPlanId?: string | null;
  subscriptionPrice?: {
    id: string;
    period: string;
    price?: number | string;
    plan?: { id: string; name: string } | null;
  } | null;
  turfId?: string | null;
  turf?: { id: string; name: string; address?: string | null } | null;
  [key: string]: unknown;
}

export type OfferBenefitType =
  | 'DISCOUNT'
  | 'GIFT'
  | 'FREE_BOOKING'
  | 'FREE_SUBSCRIPTION';

export type OfferOn = 'SUBSCRIPTION' | 'BOOKING';
export type OfferAudience = 'OWNER' | 'USER';
export type OfferDeclaredBy = 'SUPER_ADMIN' | 'OWNER';

export interface OfferEligibility {
  type: string;
  minimumBookings?: number | null;
  minimumFixedPeriod?: 'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'YEARLY' | null;
}

export interface OfferData {
  id: string;
  code: string | null;
  name: string;
  couponFor?: string;
  isForFirstUses?: boolean;
  description: string;
  cardImage: string | null;
  termsAndCondition: string | null;
  campaignStarts: string;
  campaignEnds: string;
  couponApplicableDateFrom?: string | null;
  couponApplicableDateTo?: string | null;
  usageLimit: number;
  usageLimitPerUser: number;
  usedCount: number;
  active: boolean;
  status?: string;
  declaredBy?: OfferDeclaredBy;
  declaredById?: string;
  offerOn?: OfferOn;
  audience?: OfferAudience;
  benefitType?: OfferBenefitType;
  eligibility?: OfferEligibility;
  giftName?: string | null;
  giftQuantity?: number | null;
  freeSlotQuantity?: number | null;
  freeSubscriptionMonths?: number | null;
  allowAllTurf?: boolean;
  discountType?: 'PERCENTAGE' | 'FIXED' | string | null;
  discountValue?: string | number | null;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
  details: OfferDetail[];
}

export type OfferCardVariant =
  | 'emerald-gold'
  | 'royal-navy'
  | 'obsidian-lime'
  | 'teal-amber'
  | 'indigo-mint'
  | 'slate-bronze';

export const OFFER_CARD_VARIANTS: readonly OfferCardVariant[] = [
  'emerald-gold',
  'royal-navy',
  'obsidian-lime',
  'teal-amber',
  'indigo-mint',
  'slate-bronze',
] as const;

export interface ThemeConfig {
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  stripeColor: string;
  lineColor: string;
  waveStroke: string;
  waveStart: string;
  waveMid: string;
  waveEnd: string;
  numBotStart: string;
  numBotEnd: string;
  ribbonStart: string;
  ribbonMid: string;
  ribbonEnd: string;
  ribbonStroke: string;
  ribbonText: string;
  accentHex: string;
  kickerTextClass: string;
  accentTextClass: string;
  codeBtnClass: string;
  validBoxClass: string;
  validIconClass: string;
  validLabelClass: string;
  validValueClass: string;
  drawerActionClass: string;
  drawerHighlightClass: string;
  motif: 'football' | 'trophy' | 'goal' | 'shield' | 'flag' | 'whistle';
}

export const THEME_MAP: Record<OfferCardVariant, ThemeConfig> = {
  'emerald-gold': {
    bgStart: '#12634D',
    bgMid: '#07382C',
    bgEnd: '#041E17',
    stripeColor: '#16785E',
    lineColor: '#34D399',
    waveStroke: '#FDE68A',
    waveStart: '#FFE548',
    waveMid: '#FBBF24',
    waveEnd: '#D97706',
    numBotStart: '#FFE047',
    numBotEnd: '#F59E0B',
    ribbonStart: '#FFE85C',
    ribbonMid: '#FBBF24',
    ribbonEnd: '#D97706',
    ribbonStroke: '#FEF3C7',
    ribbonText: '#05221B',
    accentHex: '#FBBF24',
    kickerTextClass: 'text-emerald-200/85',
    accentTextClass: 'text-amber-300',
    codeBtnClass:
      'border-amber-300/40 bg-emerald-950/80 hover:border-amber-300/85 hover:bg-emerald-900/90 focus-visible:ring-amber-300 text-amber-300',
    validBoxClass: 'border-amber-300/30 bg-emerald-950/65',
    validIconClass: 'text-amber-300',
    validLabelClass: 'text-amber-200/75',
    validValueClass: 'text-amber-50',
    drawerActionClass: 'bg-[#073429] hover:bg-[#0E513F] text-amber-300 focus-visible:ring-emerald-700',
    drawerHighlightClass: 'text-emerald-800',
    motif: 'football',
  },
  'royal-navy': {
    bgStart: '#164785',
    bgMid: '#0B274C',
    bgEnd: '#05142B',
    stripeColor: '#1F58A3',
    lineColor: '#38BDF8',
    waveStroke: '#BAE6FD',
    waveStart: '#7DD3FC',
    waveMid: '#38BDF8',
    waveEnd: '#0284C7',
    numBotStart: '#BAE6FD',
    numBotEnd: '#38BDF8',
    ribbonStart: '#FEF08A',
    ribbonMid: '#FACC15',
    ribbonEnd: '#CA8A04',
    ribbonStroke: '#FEF9C3',
    ribbonText: '#081C38',
    accentHex: '#38BDF8',
    kickerTextClass: 'text-sky-200/85',
    accentTextClass: 'text-sky-300',
    codeBtnClass:
      'border-sky-300/40 bg-slate-950/80 hover:border-sky-300/85 hover:bg-sky-950/90 focus-visible:ring-sky-300 text-sky-300',
    validBoxClass: 'border-sky-300/30 bg-slate-950/65',
    validIconClass: 'text-sky-300',
    validLabelClass: 'text-sky-200/75',
    validValueClass: 'text-sky-50',
    drawerActionClass: 'bg-[#0A2447] hover:bg-[#133B6E] text-sky-200 focus-visible:ring-sky-700',
    drawerHighlightClass: 'text-sky-800',
    motif: 'trophy',
  },
  'obsidian-lime': {
    bgStart: '#1F2C27',
    bgMid: '#10171A',
    bgEnd: '#070A0C',
    stripeColor: '#2A3B35',
    lineColor: '#A3E635',
    waveStroke: '#ECFCCB',
    waveStart: '#D9F99D',
    waveMid: '#A3E635',
    waveEnd: '#65A30D',
    numBotStart: '#ECFCCB',
    numBotEnd: '#84CC16',
    ribbonStart: '#ECFCCB',
    ribbonMid: '#A3E635',
    ribbonEnd: '#65A30D',
    ribbonStroke: '#F7FEE7',
    ribbonText: '#0B1305',
    accentHex: '#A3E635',
    kickerTextClass: 'text-slate-300/85',
    accentTextClass: 'text-lime-300',
    codeBtnClass:
      'border-lime-400/40 bg-zinc-950/85 hover:border-lime-300/85 hover:bg-lime-950/70 focus-visible:ring-lime-300 text-lime-300',
    validBoxClass: 'border-lime-400/30 bg-zinc-950/70',
    validIconClass: 'text-lime-300',
    validLabelClass: 'text-lime-200/75',
    validValueClass: 'text-lime-50',
    drawerActionClass: 'bg-[#0F1518] hover:bg-[#1A2421] text-lime-300 focus-visible:ring-lime-700',
    drawerHighlightClass: 'text-lime-800',
    motif: 'goal',
  },
  'teal-amber': {
    bgStart: '#106673',
    bgMid: '#083D46',
    bgEnd: '#042026',
    stripeColor: '#177A89',
    lineColor: '#5EEAD4',
    waveStroke: '#FFEDD5',
    waveStart: '#FED7AA',
    waveMid: '#FB923C',
    waveEnd: '#EA580C',
    numBotStart: '#FFEDD5',
    numBotEnd: '#FB923C',
    ribbonStart: '#FFEDD5',
    ribbonMid: '#FB923C',
    ribbonEnd: '#EA580C',
    ribbonStroke: '#FFF7ED',
    ribbonText: '#1D1206',
    accentHex: '#FB923C',
    kickerTextClass: 'text-teal-200/85',
    accentTextClass: 'text-orange-300',
    codeBtnClass:
      'border-orange-300/40 bg-teal-950/85 hover:border-orange-300/85 hover:bg-teal-900/90 focus-visible:ring-orange-300 text-orange-300',
    validBoxClass: 'border-orange-300/30 bg-teal-950/65',
    validIconClass: 'text-orange-300',
    validLabelClass: 'text-orange-200/75',
    validValueClass: 'text-orange-50',
    drawerActionClass: 'bg-[#083942] hover:bg-[#0E5863] text-orange-200 focus-visible:ring-teal-700',
    drawerHighlightClass: 'text-teal-800',
    motif: 'shield',
  },
  'indigo-mint': {
    bgStart: '#352A85',
    bgMid: '#1D174E',
    bgEnd: '#0F0B2B',
    stripeColor: '#42369E',
    lineColor: '#6EE7B7',
    waveStroke: '#D1FAE5',
    waveStart: '#A7F3D0',
    waveMid: '#34D399',
    waveEnd: '#059669',
    numBotStart: '#D1FAE5',
    numBotEnd: '#10B981',
    ribbonStart: '#D1FAE5',
    ribbonMid: '#34D399',
    ribbonEnd: '#059669',
    ribbonStroke: '#ECFDF5',
    ribbonText: '#052319',
    accentHex: '#34D399',
    kickerTextClass: 'text-indigo-200/85',
    accentTextClass: 'text-emerald-300',
    codeBtnClass:
      'border-emerald-300/40 bg-indigo-950/85 hover:border-emerald-300/85 hover:bg-indigo-900/90 focus-visible:ring-emerald-300 text-emerald-300',
    validBoxClass: 'border-emerald-400/30 bg-indigo-950/65',
    validIconClass: 'text-emerald-300',
    validLabelClass: 'text-emerald-200/75',
    validValueClass: 'text-emerald-50',
    drawerActionClass: 'bg-[#1C164A] hover:bg-[#2D246E] text-emerald-300 focus-visible:ring-indigo-700',
    drawerHighlightClass: 'text-indigo-800',
    motif: 'flag',
  },
  'slate-bronze': {
    bgStart: '#353A42',
    bgMid: '#20242A',
    bgEnd: '#121417',
    stripeColor: '#434952',
    lineColor: '#FDE68A',
    waveStroke: '#FEF3C7',
    waveStart: '#FEF3C7',
    waveMid: '#F59E0B',
    waveEnd: '#B45309',
    numBotStart: '#FEF3C7',
    numBotEnd: '#F59E0B',
    ribbonStart: '#FEF3C7',
    ribbonMid: '#F59E0B',
    ribbonEnd: '#B45309',
    ribbonStroke: '#FFFBEB',
    ribbonText: '#1C1306',
    accentHex: '#FBBF24',
    kickerTextClass: 'text-stone-300/85',
    accentTextClass: 'text-amber-300',
    codeBtnClass:
      'border-amber-300/40 bg-zinc-950/85 hover:border-amber-300/85 hover:bg-zinc-900/90 focus-visible:ring-amber-300 text-amber-300',
    validBoxClass: 'border-amber-300/30 bg-zinc-950/65',
    validIconClass: 'text-amber-300',
    validLabelClass: 'text-amber-200/75',
    validValueClass: 'text-amber-50',
    drawerActionClass: 'bg-[#1E2126] hover:bg-[#2D3136] text-amber-300 focus-visible:ring-zinc-700',
    drawerHighlightClass: 'text-amber-800',
    motif: 'whistle',
  },
};

export function resolveOfferVariant(index = 0, variant?: OfferCardVariant): OfferCardVariant {
  if (variant) return variant;
  return OFFER_CARD_VARIANTS[
    ((index % OFFER_CARD_VARIANTS.length) + OFFER_CARD_VARIANTS.length) % OFFER_CARD_VARIANTS.length
  ];
}

export interface OfferCardProps {
  offer: OfferData;
  index?: number;
  variant?: OfferCardVariant;
  onCopyCode?: (code: string) => void;
  onOpen?: (offer: OfferData) => void;
  className?: string;
}

function formatNumericValue(value: number): string {
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

function containsBengali(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

/** Splits longer gift titles cleanly into at most 2 balanced lines inside the SVG hero artwork. */
function splitTwoBalancedLines(text: string): [string, string] | [string] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1 || text.length <= 10) return [text.trim()];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

/**
 * Length-aware ribbon typography. Keeps text comfortably inside the
 * chamfered ribbon body across short and long labels.
 */
function getRibbonSizing(label: string): {
  fontSize: number;
  letterSpacing: number;
  y: number;
} {
  const len = label.length;
  if (len > 16) return { fontSize: 15, letterSpacing: 0.6, y: 1.6 };
  if (len > 12) return { fontSize: 17, letterSpacing: 0.9, y: 1.3 };
  if (len > 9) return { fontSize: 19, letterSpacing: 1.1, y: 1.0 };
  if (len > 6) return { fontSize: 22, letterSpacing: 1.3, y: 0.8 };
  return { fontSize: 25, letterSpacing: 1.6, y: 0.5 };
}

/**
 * Effective discount list for an offer. Prefers per-turf/plan OfferDetail rows,
 * but falls back to the top-level discount used by allowAllTurf offers (which
 * store no detail rows).
 */
function getEffectiveDiscounts(
  offer: OfferData,
): Array<{ discountType: string | null; discountValue: number }> {
  const fromDetails = (offer.details ?? [])
    .map((detail) => {
      const raw =
        detail.discountValue ?? detail.percentage ?? detail.discount ?? detail.amount;
      return {
        discountType: detail.discountType ?? null,
        discountValue: typeof raw === 'number' && !Number.isNaN(raw) ? raw : null,
      };
    })
    .filter(
      (entry): entry is { discountType: string | null; discountValue: number } =>
        entry.discountValue != null && entry.discountValue > 0,
    );
  if (fromDetails.length) return fromDetails;

  if (offer.allowAllTurf && offer.discountValue != null) {
    const value = Number(offer.discountValue);
    if (!Number.isNaN(value) && value > 0) {
      return [{ discountType: offer.discountType ?? 'PERCENTAGE', discountValue: value }];
    }
  }
  return [];
}

export function getDiscountDisplay(offer: OfferData): {
  value: string;
  unit: string;
  label: string;
  isFixed: boolean;
} {
  const first = getEffectiveDiscounts(offer)[0];
  if (!first) return { value: '', unit: '', label: '', isFixed: false };

  const isPercentage = !first.discountType || first.discountType === 'PERCENTAGE';

  return isPercentage
    ? { value: formatNumericValue(first.discountValue), unit: '%', label: 'DISCOUNT', isFixed: false }
    : { value: `৳${formatNumericValue(first.discountValue)}`, unit: '', label: 'OFF', isFixed: true };
}

export interface DiscountVariant {
  value: string;
  unit: string;
  label: string;
  isFixed: boolean;
  hasRange?: boolean;
}

export function getDiscountVariants(offer: OfferData): DiscountVariant[] {
  const percentageValues: number[] = [];
  const fixedValues: number[] = [];

  for (const entry of getEffectiveDiscounts(offer)) {
    const isPercentage = !entry.discountType || entry.discountType === 'PERCENTAGE';
    if (isPercentage) percentageValues.push(entry.discountValue);
    else fixedValues.push(entry.discountValue);
  }

  const variants: DiscountVariant[] = [];
  if (percentageValues.length) {
    const min = Math.min(...percentageValues);
    const max = Math.max(...percentageValues);
    variants.push({
      value: formatNumericValue(max),
      unit: '%',
      label: 'DISCOUNT',
      isFixed: false,
      hasRange: min !== max,
    });
  }
  if (fixedValues.length) {
    const min = Math.min(...fixedValues);
    const max = Math.max(...fixedValues);
    variants.push({
      value: `৳${formatNumericValue(max)}`,
      unit: '',
      label: 'OFF',
      isFixed: true,
      hasRange: min !== max,
    });
  }

  if (variants.length) return variants;

  const fallback = getDiscountDisplay(offer);
  return fallback.value
    ? [{ value: fallback.value, unit: fallback.unit, label: fallback.label, isFixed: fallback.isFixed, hasRange: false }]
    : [];
}

export function formatValidThru(isoDate: string): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const day = String(date.getDate()).padStart(2, '0');
  const month = date.toLocaleString('en-US', { month: 'short' }).toUpperCase();
  const year = String(date.getFullYear()).slice(-2);
  return `${day} ${month} ${year}`;
}

export function formatDateRangeShort(campaignStarts: string, campaignEnds: string): string {
  const start = campaignStarts ? new Date(campaignStarts) : null;
  const end = campaignEnds ? new Date(campaignEnds) : null;
  const hasStart = Boolean(start && !Number.isNaN(start.getTime()));
  const hasEnd = Boolean(end && !Number.isNaN(end.getTime()));

  if (!hasStart && !hasEnd) return '';

  const fmt = (date: Date, includeYear = false) => {
    const day = String(date.getDate()).padStart(2, '0');
    const month = date.toLocaleString('en-US', { month: 'short' }).toUpperCase();
    return includeYear ? `${day} ${month} ${String(date.getFullYear()).slice(-2)}` : `${day} ${month}`;
  };

  if (hasStart && hasEnd && start && end) {
    const sameYear = start.getFullYear() === end.getFullYear();
    return `${fmt(start)} – ${fmt(end, !sameYear)}`;
  }
  if (hasEnd && end) return `UNTIL ${fmt(end)}`;
  if (hasStart && start) return `FROM ${fmt(start)}`;
  return '';
}

export function formatApplicableWindow(
  from?: string | null,
  to?: string | null,
): string | null {
  const start = from ? new Date(from) : null;
  const end = to ? new Date(to) : null;
  const hasStart = Boolean(start && !Number.isNaN(start.getTime()));
  const hasEnd = Boolean(end && !Number.isNaN(end.getTime()));

  const fmt = (date: Date) =>
    `${String(date.getDate()).padStart(2, '0')} ${date
      .toLocaleString('en-US', { month: 'short' })
      .toUpperCase()}`;

  if (hasStart && hasEnd && start && end) return `Play Dates: ${fmt(start)} – ${fmt(end)}`;
  if (hasStart && start) return `Play From ${fmt(start)}`;
  if (hasEnd && end) return `Play Until ${fmt(end)}`;
  return null;
}

export function getCouponScopeLabel(couponFor?: string): string {
  switch (couponFor) {
    case 'S':
    case 'SUBSCRIPTION':
      return 'Subscription';
    case 'B':
    case 'BOOKING':
      return 'Turf Booking';
    default:
      return '';
  }
}

export function getAudienceLabel(audience?: OfferAudience): string | null {
  switch (audience) {
    case 'OWNER':
      return 'Turf Owners';
    case 'USER':
      return 'Players';
    default:
      return null;
  }
}

export function getEligibilityLabel(
  eligibility?: OfferEligibility,
  isForFirstUses?: boolean,
): string | null {
  if (eligibility?.type) {
    switch (eligibility.type) {
      case 'ALL_USERS':
        return 'All Users';
      case 'FIRST_BOOKING':
        return 'First Booking Only';
      case 'FIRST_SUBSCRIPTION':
        return 'First Subscription Only';
      case 'MINIMUM_BOOKINGS': {
        const count = eligibility.minimumBookings;
        return count ? `Minimum ${count} Bookings` : 'Minimum Bookings';
      }
      case 'MINIMUM_MONTHS_SUBSCRIPTION': {
        const period = eligibility.minimumFixedPeriod;
        return period
          ? `Minimum ${period.split('_').join(' ').toLowerCase()} Plan`
          : 'Minimum Plan Period';
      }
      default:
        break;
    }
  }
  return isForFirstUses ? 'First Use Only' : null;
}

export interface BenefitDisplay {
  kind: OfferBenefitType;
  eyebrow: string;
  value: string;
  unit: string;
  ribbon: string;
  isFixed: boolean;
  description: string;
}

/** Unique turf names an offer applies to (empty when it targets all turfs or none are set). */
export function getOfferTurfNames(offer: OfferData): string[] {
  const names = (offer.details ?? [])
    .map((detail) => detail.turf?.name)
    .filter((name): name is string => Boolean(name && name.trim()));
  return Array.from(new Set(names));
}

/**
 * Human-readable turf scope for a booking offer: "All Turfs" when allowAllTurf,
 * otherwise the selected turf names (collapsed when there are many).
 */
export function getOfferTurfScopeLabel(offer: OfferData): string | null {
  if (offer.allowAllTurf) return 'All Turfs';
  const names = getOfferTurfNames(offer);
  if (!names.length) return null;
  if (names.length <= 2) return names.join(' & ');
  return `${names[0]} +${names.length - 1} more`;
}

export function getBenefitKind(offer: OfferData): OfferBenefitType {
  switch (offer.benefitType) {
    case 'GIFT':
    case 'FREE_BOOKING':
    case 'FREE_SUBSCRIPTION':
      return offer.benefitType;
    default:
      return 'DISCOUNT';
  }
}

export function getBenefitDisplay(
  offer: OfferData,
  variantIndex = 0,
): BenefitDisplay {
  const kind = getBenefitKind(offer);
  const description = offer.description ?? '';

  if (kind === 'GIFT') {
    const qty = offer.giftQuantity ?? 0;
    return {
      kind,
      eyebrow: qty > 1 ? `${qty}× GIFT` : '',
      value: offer.giftName?.trim() || '',
      unit: '',
      ribbon: 'FREE GIFT',
      isFixed: false,
      description,
    };
  }

  if (kind === 'FREE_BOOKING') {
    const quantity = offer.freeSlotQuantity ?? 0;
    return {
      kind,
      eyebrow: '',
      value: quantity > 0 ? String(quantity) : '',
      unit: quantity > 0 ? (quantity === 1 ? 'SLOT' : 'SLOTS') : '',
      ribbon: 'FREE BOOKING',
      isFixed: true,
      description,
    };
  }

  if (kind === 'FREE_SUBSCRIPTION') {
    const months = offer.freeSubscriptionMonths ?? 0;
    return {
      kind,
      eyebrow: '',
      value: months > 0 ? String(months) : '',
      unit: months > 0 ? (months === 1 ? 'MONTH' : 'MONTHS') : '',
      ribbon: 'FREE PLAN',
      isFixed: true,
      description,
    };
  }

  const variants = getDiscountVariants(offer);
  const active = variants.length
    ? variants[variantIndex % variants.length]
    : null;

  return {
    kind,
    eyebrow: active?.hasRange ? 'UP TO' : '',
    value: active?.value ?? '',
    unit: active?.unit ?? '',
    ribbon: active?.label ?? '',
    isFixed: active?.isFixed ?? false,
    description,
  };
}

export function OfferCard({
  offer,
  index = 0,
  variant,
  onCopyCode,
  onOpen,
  className = '',
}: OfferCardProps) {
  const uid = useId().replace(/:/g, '');
  const cardRef = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50, active: false });

  const resolvedVariant = resolveOfferVariant(index, variant);
  const theme = THEME_MAP[resolvedVariant];

  const discountVariants = getDiscountVariants(offer);
  const [variantIndex, setVariantIndex] = useState(0);

  useEffect(() => {
    setVariantIndex(0);
  }, [offer.id]);

  useEffect(() => {
    if (discountVariants.length <= 1) return;
    const interval = window.setInterval(() => {
      setVariantIndex((current) => (current + 1) % discountVariants.length);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [discountVariants.length]);

  const benefit = getBenefitDisplay(offer, variantIndex);
  const {
    value: discountValue,
    unit: discountUnit,
    ribbon: ribbonLabel,
    isFixed,
    eyebrow,
    description: benefitDescription,
  } = benefit;

  const validityRangeText = formatDateRangeShort(offer.campaignStarts, offer.campaignEnds);
  const turfScopeLabel = getOfferTurfScopeLabel(offer);
  const scopeLabel = getCouponScopeLabel(offer.offerOn ?? offer.couponFor);
  const eligibilityLabel = getEligibilityLabel(offer.eligibility, offer.isForFirstUses);
  const applicableWindow = formatApplicableWindow(
    offer.couponApplicableDateFrom,
    offer.couponApplicableDateTo,
  );

  const scopeNoun = scopeLabel ? `${scopeLabel}s` : 'uses';
  const totalUsageLabel =
    offer.usageLimit && offer.usageLimit > 0
      ? `First ${offer.usageLimit.toLocaleString()} ${scopeNoun}`
      : '';
  const perUserUsageLabel =
    offer.usageLimitPerUser && offer.usageLimitPerUser > 1
      ? `${offer.usageLimitPerUser} per user`
      : '';

  // Top row: scope + eligibility. Compact, pill-shaped, high-contrast rings.
  const metaItems = [scopeLabel, eligibilityLabel].filter(
    (item): item is string => Boolean(item),
  );

  const hasHeroArtwork = Boolean(discountValue || ribbonLabel);
  const titleIsBengali = containsBengali(offer.name);
  const giftLines = benefit.kind === 'GIFT' && discountValue ? splitTwoBalancedLines(discountValue) : [];

  // Calibrated SVG hero sizing inside viewBox 280x172 so values never overflow or clip
  const discountValueLen = discountValue.length;
  const discountFontSize =
    discountValueLen >= 6 ? 50 : discountValueLen >= 4 ? 60 : 76;
  const discountCenterX = isFixed ? 138 : 108;
  const unitFontSize = discountUnit === '%' ? 44 : 26;

  const ribbonSizing = getRibbonSizing(ribbonLabel || '');

  const handleCopy = async () => {
    if (!offer.code) return;
    try {
      await navigator.clipboard.writeText(offer.code);
    } catch {
      // Clipboard fallback ignored if blocked
    }
    setCopied(true);
    onCopyCode?.(offer.code);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch') return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rotateX: (0.5 - py) * 3.4,
      rotateY: (px - 0.5) * 3.8,
      glareX: px * 100,
      glareY: py * 100,
      active: true,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50, active: false });
  };

  const bgGradId = `${uid}-bg`;
  const floodlightId = `${uid}-flood`;
  const stripePatternId = `${uid}-stripes`;
  const goldWaveId = `${uid}-wave`;
  const ribbonGradId = `${uid}-ribbon-grad`;
  const numAmberId = `${uid}-num-amber`;
  const splitTopClipId = `${uid}-split-top`;
  const splitBotClipId = `${uid}-split-bot`;
  const shadowId = `${uid}-shadow`;
  const noiseId = `${uid}-noise`;

  const ariaBenefitSummary = [eyebrow, discountValue, discountUnit, ribbonLabel]
    .filter(Boolean)
    .join(' ');

  return (
    <article
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={() => onOpen?.(offer)}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen?.(offer);
        }
      }}
      role={onOpen ? 'button' : undefined}
      tabIndex={onOpen ? 0 : undefined}
      aria-haspopup={onOpen ? 'dialog' : undefined}
      aria-label={[offer.name, ariaBenefitSummary, offer.code ? `Code ${offer.code}` : '']
        .filter(Boolean)
        .join(' — ')}
      className={`group relative flex h-full min-h-[300px] w-full max-w-full flex-col select-none rounded-[22px] ${onOpen
          ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2'
          : ''
        } ${className}`}
      style={{
        transform: `perspective(1100px) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg) translateY(${tilt.active ? '-3px' : '0px'})`,
        transition: tilt.active
          ? 'transform 90ms cubic-bezier(0.16, 1, 0.3, 1)'
          : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        boxShadow: tilt.active
          ? '0 24px 50px -14px rgba(4, 24, 20, 0.44), 0 10px 22px -10px rgba(4, 24, 20, 0.24)'
          : '0 14px 32px -12px rgba(4, 24, 20, 0.3), 0 4px 10px -4px rgba(4, 24, 20, 0.16)',
      }}
    >
      <div className="relative flex h-full w-full flex-1 flex-col overflow-hidden rounded-[22px]">
        {/* Layer 1: Atmospheric Gradient, Floodlight Glow & Diagonal Stripes */}
        <svg
          viewBox="0 0 640 400"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id={bgGradId} cx="80%" cy="28%" r="88%">
              <stop offset="0%" stopColor={theme.bgStart} />
              <stop offset="56%" stopColor={theme.bgMid} />
              <stop offset="100%" stopColor={theme.bgEnd} />
            </radialGradient>

            <radialGradient id={floodlightId} cx="84%" cy="46%" r="45%">
              <stop offset="0%" stopColor={theme.accentHex} stopOpacity="0.18" />
              <stop offset="100%" stopColor={theme.accentHex} stopOpacity="0" />
            </radialGradient>

            <pattern
              id={stripePatternId}
              width="44"
              height="44"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(28)"
            >
              <rect width="22" height="44" fill={theme.stripeColor} fillOpacity="0.13" />
            </pattern>

            <filter id={noiseId}>
              <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
              <feColorMatrix type="saturate" values="0" />
            </filter>
          </defs>

          <rect width="640" height="400" fill={`url(#${bgGradId})`} />
          <rect width="640" height="400" fill={`url(#${stripePatternId})`} />
          <rect width="640" height="400" fill={`url(#${floodlightId})`} />
          <rect width="640" height="400" filter={`url(#${noiseId})`} opacity="0.028" />
        </svg>

        {/* Layer 2: True-Circle Turf Markings, Dual-Layer Corner Wave & Corner Motif */}
        <svg
          viewBox="0 0 640 400"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id={goldWaveId} x1="0%" y1="10%" x2="90%" y2="100%">
              <stop offset="0%" stopColor={theme.waveStart} />
              <stop offset="58%" stopColor={theme.waveMid} />
              <stop offset="100%" stopColor={theme.waveEnd} />
            </linearGradient>
          </defs>

          {/* True-circle turf pitch markings */}
          <g stroke={theme.lineColor} strokeOpacity="0.12" fill="none" strokeWidth="1.3">
            <circle cx="524" cy="184" r="98" />
            <circle cx="524" cy="184" r="3.5" fill={theme.lineColor} fillOpacity="0.2" />
            <line x1="366" y1="0" x2="366" y2="400" />
            <rect x="-12" y="90" width="104" height="190" rx="4" />
            <path d="M 92 146 A 42 42 0 0 1 92 224" />
          </g>

          {/* Subtle upper translucent wave crest */}
          <path
            d="M -10 308 C 58 290, 128 312, 174 360 C 188 375, 202 390, 218 406 L -10 406 Z"
            fill={theme.waveStroke}
            fillOpacity="0.12"
          />

          {/* Main sculpted bottom-left metallic wave */}
          <path
            d="M -10 318 C 54 300, 122 324, 166 368 C 179 382, 192 394, 208 406"
            fill="none"
            stroke={theme.waveStroke}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M -10 326 C 52 310, 118 332, 159 375 C 170 387, 182 397, 198 406 L -10 406 Z"
            fill={`url(#${goldWaveId})`}
          />

          {/* Geometrically crisp corner sport motif nested cleanly inside wave zone */}
          <g transform="translate(8, 52) scale(0.82)">
            <CornerMotif motif={theme.motif} darkTone={theme.bgEnd} accentTone={theme.bgStart} />
          </g>
        </svg>

        {/* Top Luminous Rim Highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] opacity-85"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${theme.accentHex} 55%, transparent 100%)`,
          }}
        />

        {/* Foreground Content */}
        <div className="relative z-10 flex h-full flex-1 flex-col justify-between gap-3 p-5 sm:p-6">
          {/* Top: two compact pill badges (scope + eligibility) with prominent rings */}
          {metaItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {metaItems.map((item, idx) => (
                <span
                  key={item}
                  className={`inline-flex items-center rounded-full px-4 py-1.5 text-[12.5px] font-extrabold uppercase leading-none tracking-[0.06em] ring-2 ring-inset ring-offset-1 backdrop-blur-md shadow-xl ${idx === 0
                      ? `${theme.accentTextClass} bg-gradient-to-b from-white/30 to-white/10 ring-white/70 ring-offset-black/40 shadow-black/50`
                      : 'text-white bg-gradient-to-b from-white/20 to-white/5 ring-white/45 ring-offset-black/30 shadow-black/35'
                    }`}
                >
                  {item}
                </span>
              ))}
            </div>
          )}

          {/* 2-Column Editorial Split */}
          <div
            className={`grid flex-1 gap-4 sm:gap-5 ${hasHeroArtwork ? 'grid-cols-[minmax(0,1.28fr)_minmax(150px,0.92fr)] items-start' : 'grid-cols-1'
              }`}
          >
            {/* Left Column: Title, Description & Optional Play Window (top-aligned, tight to badges) */}
            <div className="flex min-w-0 flex-col justify-start">
              <h2
                className={
                  titleIsBengali
                    ? 'font-bengali line-clamp-2 text-[19px] font-bold leading-[1.3] text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)] sm:text-[21px]'
                    : 'font-editorial line-clamp-2 text-[20px] font-semibold italic leading-[1.2] tracking-[-0.015em] text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)] [text-wrap:balance] sm:text-[22px]'
                }
              >
                {offer.name}
              </h2>

              {benefitDescription && (
                <p
                  lang="bn"
                  className="font-bengali mt-1.5 line-clamp-3 text-[13px] font-normal leading-[1.6] text-white/88 drop-shadow-[0_1px_4px_rgba(0,0,0,0.35)] sm:text-[13.5px]"
                >
                  {benefitDescription}
                </p>
              )}

              {offer.offerOn === 'BOOKING' && turfScopeLabel && (
                <div className="mt-2 inline-flex w-fit max-w-full items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/90 backdrop-blur-sm">
                  <MapPin className={`size-3.5 shrink-0 ${theme.validIconClass}`} aria-hidden="true" />
                  <span className="truncate">Valid on {turfScopeLabel}</span>
                </div>
              )}

              {offer.offerOn === 'BOOKING' && applicableWindow && (
                <div className="mt-2 inline-flex w-fit max-w-full items-center gap-1.5 border-t border-white/15 pt-2 text-[11px] font-semibold tracking-wide text-white/90">
                  <CalendarCheck2 className={`size-3.5 shrink-0 ${theme.validIconClass}`} aria-hidden="true" />
                  <span className="truncate">{applicableWindow}</span>
                </div>
              )}
            </div>

            {/* Right Column: Iconic Split-Slash Artwork + Metallic Angled Ribbon */}
            {hasHeroArtwork && (
              <div className="flex w-full min-w-0 items-start justify-end overflow-hidden">
                <div className="w-full max-w-[168px]">
                  <svg viewBox="0 0 280 172" className="block h-auto w-full" aria-hidden="true">
                    <defs>
                      <linearGradient id={numAmberId} x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor={theme.numBotStart} />
                        <stop offset="100%" stopColor={theme.numBotEnd} />
                      </linearGradient>

                      <linearGradient id={ribbonGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor={theme.ribbonStart} />
                        <stop offset="55%" stopColor={theme.ribbonMid} />
                        <stop offset="100%" stopColor={theme.ribbonEnd} />
                      </linearGradient>

                      <filter id={shadowId} x="-15%" y="-15%" width="130%" height="130%">
                        <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#020B09" floodOpacity="0.45" />
                      </filter>

                      <clipPath id={splitTopClipId}>
                        <polygon points="0,0 280,0 280,40 0,116" />
                      </clipPath>
                      <clipPath id={splitBotClipId}>
                        <polygon points="0,116 280,40 280,132 0,132" />
                      </clipPath>
                    </defs>

                    <g filter={`url(#${shadowId})`} transform="translate(2, 2)">
                      {benefit.kind === 'DISCOUNT' ? (
                        <>
                          {eyebrow && (
                            <text
                              x={discountCenterX}
                              y="18"
                              textAnchor="middle"
                              fill="#FFFFFF"
                              fillOpacity="0.88"
                              fontSize="15"
                              fontWeight="800"
                              letterSpacing="2.2"
                              transform={`rotate(-5 ${discountCenterX} 66)`}
                              className="font-display"
                            >
                              {eyebrow}
                            </text>
                          )}

                          <g>
                            <g clipPath={`url(#${splitBotClipId})`}>
                              <text
                                x={discountCenterX}
                                y="100"
                                textAnchor="middle"
                                fill={`url(#${numAmberId})`}
                                fontSize={discountFontSize}
                                fontWeight="900"
                                letterSpacing="-3"
                                transform={`rotate(-5 ${discountCenterX} 70)`}
                                className="font-display"
                              >
                                {discountValue}
                              </text>
                              {discountUnit && (
                                <text
                                  x="218"
                                  y="90"
                                  textAnchor="middle"
                                  fill={`url(#${numAmberId})`}
                                  fontSize={unitFontSize}
                                  fontWeight="900"
                                  transform="rotate(-5 218 72)"
                                  className="font-display"
                                >
                                  {discountUnit}
                                </text>
                              )}
                            </g>

                            <g clipPath={`url(#${splitTopClipId})`}>
                              <text
                                x={discountCenterX}
                                y="100"
                                textAnchor="middle"
                                fill="#FFFFFF"
                                fontSize={discountFontSize}
                                fontWeight="900"
                                letterSpacing="-3"
                                transform={`rotate(-5 ${discountCenterX} 70)`}
                                className="font-display"
                              >
                                {discountValue}
                              </text>
                              {discountUnit && (
                                <text
                                  x="218"
                                  y="90"
                                  textAnchor="middle"
                                  fill="#FFFFFF"
                                  fontSize={unitFontSize}
                                  fontWeight="900"
                                  transform="rotate(-5 218 72)"
                                  className="font-display"
                                >
                                  {discountUnit}
                                </text>
                              )}
                            </g>
                          </g>

                          {/* Precision Diagonal Slash Line & Shard Accents */}
                          <line
                            x1="28"
                            y1="106"
                            x2="246"
                            y2="46"
                            stroke={theme.bgEnd}
                            strokeWidth="3"
                            strokeLinecap="round"
                          />
                          <polygon points="242,40 256,28 258,36" fill="#FFFFFF" />
                          <polygon points="246,47 261,42 259,50" fill={theme.accentHex} />
                        </>
                      ) : benefit.kind === 'GIFT' ? (
                        <g transform="rotate(-4 140 64)">
                          {eyebrow && (
                            <text
                              x="140"
                              y="22"
                              textAnchor="middle"
                              fill={theme.accentHex}
                              fontSize="15"
                              fontWeight="800"
                              letterSpacing="2"
                              className="font-display"
                            >
                              {eyebrow}
                            </text>
                          )}
                          {giftLines.length === 2 ? (
                            <>
                              <text
                                x="140"
                                y="54"
                                textAnchor="middle"
                                fill="#FFFFFF"
                                fontSize="28"
                                fontWeight="900"
                                letterSpacing="-0.5"
                                className="font-display"
                              >
                                {giftLines[0]}
                              </text>
                              <text
                                x="140"
                                y="84"
                                textAnchor="middle"
                                fill={`url(#${numAmberId})`}
                                fontSize="28"
                                fontWeight="900"
                                letterSpacing="-0.5"
                                className="font-display"
                              >
                                {giftLines[1]}
                              </text>
                            </>
                          ) : (
                            <text
                              x="140"
                              y="72"
                              textAnchor="middle"
                              fill="#FFFFFF"
                              fontSize={discountValue.length > 8 ? '32' : '44'}
                              fontWeight="900"
                              letterSpacing="-1"
                              className="font-display"
                            >
                              {discountValue}
                            </text>
                          )}
                        </g>
                      ) : (
                        <g transform="rotate(-4 140 66)">
                          <text
                            x="140"
                            y="74"
                            textAnchor="middle"
                            fill={`url(#${numAmberId})`}
                            fontSize="76"
                            fontWeight="900"
                            letterSpacing="-2"
                            className="font-display"
                          >
                            {discountValue}
                          </text>
                          {discountUnit && (
                            <text
                              x="140"
                              y="104"
                              textAnchor="middle"
                              fill="#FFFFFF"
                              fontSize="26"
                              fontWeight="800"
                              letterSpacing="3"
                              className="font-display"
                            >
                              {discountUnit}
                            </text>
                          )}
                        </g>
                      )}
                    </g>

                    {/* Signature Angled Chamfered Metallic Ribbon — refined typography */}
                    {ribbonLabel && (
                      <g transform="translate(140, 136) rotate(-5)">
                        {/* Drop shadow under ribbon */}
                        <path
                          d="M -112 -18 L 112 -18 L 105 0 L 112 18 L -112 18 L -105 0 Z"
                          fill="#020B09"
                          opacity="0.45"
                          transform="translate(0, 3)"
                        />
                        {/* Ribbon body */}
                        <path
                          d="M -110 -17 L 110 -17 C 114 -17, 115 -13, 112 -9 L 105 0 L 112 9 C 115 13, 113 17, 108 17 L -108 17 C -113 17, -115 13, -112 9 L -105 0 L -112 -9 C -115 -13, -114 -17, -110 -17 Z"
                          fill={`url(#${ribbonGradId})`}
                          stroke={theme.ribbonStroke}
                          strokeWidth="1.3"
                          strokeLinejoin="round"
                        />
                        {/* Top inner highlight on ribbon for metallic sheen */}
                        <path
                          d="M -104 -12 L 104 -12 L 100 -6 L -100 -6 Z"
                          fill="#FFFFFF"
                          opacity="0.28"
                        />
                        {/* Ribbon label */}
                        <text
                          x="0"
                          y={ribbonSizing.y}
                          dominantBaseline="central"
                          textAnchor="middle"
                          fill={theme.ribbonText}
                          fontSize={ribbonSizing.fontSize}
                          fontWeight="900"
                          letterSpacing={ribbonSizing.letterSpacing}
                          className="font-display"
                        >
                          {ribbonLabel}
                        </text>
                      </g>
                    )}
                  </svg>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Bar: Framed Cleanly to the Right of the Bottom-Left Corner Motif */}
          {(offer.code || validityRangeText || totalUsageLabel || perUserUsageLabel) && (
            <div className="flex flex-wrap items-center justify-end gap-2.5 pl-0 sm:pl-[112px]">
              {totalUsageLabel && (
                <span
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1 text-[11px] font-bold backdrop-blur-sm ${theme.validBoxClass}`}
                >
                  <Users className={`size-3.5 shrink-0 ${theme.validIconClass}`} aria-hidden="true" />
                  <span className={`whitespace-nowrap ${theme.validValueClass}`}>{totalUsageLabel}</span>
                </span>
              )}
              {perUserUsageLabel && (
                <span
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1 text-[11px] font-bold backdrop-blur-sm ${theme.validBoxClass}`}
                >
                  <UserCheck className={`size-3.5 shrink-0 ${theme.validIconClass}`} aria-hidden="true" />
                  <span className={`whitespace-nowrap ${theme.validValueClass}`}>{perUserUsageLabel}</span>
                </span>
              )}
              {offer.code && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    handleCopy();
                  }}
                  aria-label={`Copy coupon code ${offer.code}`}
                  className={`group/btn inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-left backdrop-blur-sm transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 active:scale-[0.98] ${theme.codeBtnClass}`}
                >
                  <span className="font-display text-[10px] font-semibold uppercase tracking-[0.1em] text-white/75">
                    {copied ? 'COPIED' : 'CODE'}
                  </span>
                  <span className="font-mono-code font-mono text-[12.5px] font-bold tracking-[0.06em] tabular-nums text-yellow-300">
                    {offer.code}
                  </span>
                  {copied ? (
                    <Check className="size-3.5 shrink-0 text-white" aria-hidden="true" />
                  ) : (
                    <Copy
                      className="size-3.5 shrink-0 opacity-80 transition-opacity group-hover/btn:opacity-100"
                      aria-hidden="true"
                    />
                  )}
                </button>
              )}

              {validityRangeText && (
                <div
                  className={`flex min-h-[38px] shrink-0 items-center gap-2 rounded-xl border px-3 py-1 backdrop-blur-sm ${theme.validBoxClass}`}
                >
                  <CalendarCheck2 className={`size-3.5 shrink-0 ${theme.validIconClass}`} aria-hidden="true" />
                  <div className="leading-tight">
                    <div className={`font-display text-[9px] font-bold uppercase tracking-[0.12em] ${theme.validLabelClass}`}>
                      VALID
                    </div>
                    <div className={`font-display text-[11px] font-bold tracking-wide tabular-nums whitespace-nowrap ${theme.validValueClass}`}>
                      {validityRangeText}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Specular Pointer Glare */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[22px] transition-opacity duration-200"
          style={{
            opacity: tilt.active ? 0.16 : 0.04,
            background: `radial-gradient(circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0) 60%)`,
          }}
        />

        {/* Dual-Layer Rim: crisp inner jewel rim + soft outer halo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[22px] ring-2 ring-inset ring-white/20 transition-all duration-300 group-hover:ring-white/40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[22px] ring-1 ring-white/5 transition-all duration-300 group-hover:ring-white/15"
        />
        {/* Crisp top-edge highlight for premium card feel */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 h-px rounded-full bg-white/40 blur-[0.5px] transition-colors duration-300 group-hover:bg-white/60"
        />
      </div>
    </article>
  );
}

export function CornerMotif({
  motif,
  darkTone,
  accentTone,
}: {
  motif: ThemeConfig['motif'];
  darkTone: string;
  accentTone: string;
}) {
  if (motif === 'football') {
    return (
      <g transform="translate(22, 274)">
        <g fill={accentTone}>
          <path d="M 0 132 L 10 94 L 20 132 Z" />
          <path d="M 16 132 L 28 86 L 38 132 Z" opacity="0.85" />
          <path d="M 114 132 L 126 94 L 138 132 Z" opacity="0.85" />
          <path d="M 130 132 L 144 88 L 154 132 Z" />
        </g>
        <g transform="translate(76, 86)">
          <ellipse cx="0" cy="34" rx="34" ry="7" fill={darkTone} opacity="0.32" />
          <circle cx="0" cy="0" r="32" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2.2" />
          <path d="M -22 24 A 32 32 0 0 0 29 -13 A 35 35 0 0 1 -22 24 Z" fill="#CBD5E1" opacity="0.6" />
          <polygon points="0,-11 10,-4 6,8 -6,8 -10,-4" fill="#0F172A" />
          <polygon points="0,-31 9,-23 0,-20 -9,-23" fill="#0F172A" />
          <polygon points="28,-9 20,-12 20,-2 27,4" fill="#0F172A" />
          <polygon points="-28,-9 -20,-12 -20,-2 -27,4" fill="#0F172A" />
          <polygon points="17,26 11,17 19,13 25,19" fill="#0F172A" />
          <polygon points="-17,26 -11,17 -19,13 -25,19" fill="#0F172A" />
          <g stroke="#0F172A" strokeWidth="1.5" strokeLinecap="round">
            <line x1="0" y1="-11" x2="0" y2="-21" />
            <line x1="10" y1="-4" x2="20" y2="-7" />
            <line x1="-10" y1="-4" x2="-20" y2="-7" />
            <line x1="6" y1="8" x2="12" y2="17" />
            <line x1="-6" y1="8" x2="-12" y2="17" />
          </g>
        </g>
      </g>
    );
  }

  if (motif === 'trophy') {
    return (
      <g transform="translate(46, 304)">
        <ellipse cx="44" cy="84" rx="34" ry="6" fill={darkTone} opacity="0.32" />
        <path
          d="M 20 14 H 68 L 62 46 C 59 58, 29 58, 26 46 Z"
          fill="#FEF08A"
          stroke={darkTone}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M 21 20 C 8 20, 8 40, 24 40" fill="none" stroke="#FEF08A" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M 67 20 C 80 20, 80 40, 64 40" fill="none" stroke="#FEF08A" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="39" y="54" width="10" height="16" fill="#FDE047" />
        <rect x="24" y="68" width="40" height="12" rx="3" fill={darkTone} />
        <rect x="29" y="71" width="30" height="4" rx="1" fill="#FDE047" />
        <polygon
          points="44,23 47,30 54,30 48,34 50,41 44,37 38,41 40,34 34,30 41,30"
          fill={darkTone}
          opacity="0.85"
        />
      </g>
    );
  }

  if (motif === 'goal') {
    return (
      <g transform="translate(26, 302)">
        <path
          d="M 10 86 V 26 H 116 V 86"
          fill="none"
          stroke="#F8FAFC"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g stroke="#FFFFFF" strokeWidth="1" strokeOpacity="0.45">
          <line x1="26" y1="26" x2="22" y2="86" />
          <line x1="44" y1="26" x2="40" y2="86" />
          <line x1="62" y1="26" x2="58" y2="86" />
          <line x1="80" y1="26" x2="76" y2="86" />
          <line x1="98" y1="26" x2="94" y2="86" />
          <line x1="10" y1="44" x2="116" y2="44" />
          <line x1="10" y1="64" x2="116" y2="64" />
        </g>
        <circle cx="82" cy="56" r="14" fill="#FFFFFF" stroke={darkTone} strokeWidth="2" />
        <polygon points="82,49 87,53 85,59 79,59 77,53" fill={darkTone} />
      </g>
    );
  }

  if (motif === 'shield') {
    return (
      <g transform="translate(46, 306)">
        <ellipse cx="44" cy="82" rx="30" ry="5" fill={darkTone} opacity="0.28" />
        <path
          d="M 44 10 L 78 22 V 46 C 78 66, 44 78, 44 78 C 44 78, 10 66, 10 46 V 22 Z"
          fill={darkTone}
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M 44 19 L 69 28 V 45 C 69 59, 44 68, 44 68 Z" fill={accentTone} opacity="0.7" />
        <polygon
          points="44,30 48,40 58,40 50,46 53,56 44,50 35,56 38,46 30,40 40,40"
          fill="#FFFFFF"
        />
      </g>
    );
  }

  if (motif === 'flag') {
    return (
      <g transform="translate(44, 300)">
        <path d="M 0 88 A 56 56 0 0 1 56 32" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeOpacity="0.65" />
        <line x1="36" y1="88" x2="36" y2="18" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
        <path
          d="M 38 20 L 82 32 L 38 46 Z"
          fill={darkTone}
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="96" cy="72" r="16" fill="#FFFFFF" stroke={darkTone} strokeWidth="2" />
        <polygon points="96,64 102,69 100,76 92,76 90,69" fill={darkTone} />
      </g>
    );
  }

  return (
    <g transform="translate(42, 314)">
      <ellipse cx="52" cy="70" rx="38" ry="6" fill={darkTone} opacity="0.28" />
      <path
        d="M 22 30 H 62 C 80 30, 92 44, 88 60 C 84 74, 68 80, 54 74 C 42 68, 38 56, 40 46 H 18 L 12 36 Z"
        fill={darkTone}
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="64" cy="54" r="12" fill="none" stroke="#FDE68A" strokeWidth="2.5" />
      <circle cx="94" cy="50" r="8" fill="none" stroke="#FFFFFF" strokeWidth="2.2" />
    </g>
  );
}

export default OfferCard;