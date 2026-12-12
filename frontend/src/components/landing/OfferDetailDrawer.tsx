'use client';

import React, { useEffect, useId, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CalendarCheck2, Check, Copy, Gift, Ticket, UserCheck, Users, X } from 'lucide-react';
import {
  formatApplicableWindow,
  formatValidThru,
  getBenefitDisplay,
  getBenefitKind,
  getCouponScopeLabel,
  getDiscountVariants,
  getEligibilityLabel,
  getOfferTurfScopeLabel,
  resolveOfferVariant,
  THEME_MAP,
  type OfferBenefitType,
  type OfferCardVariant,
  type OfferData,
  type OfferDetail,
} from './OfferCard';
import { getFileUrl } from '@/lib/utils';

export interface OfferDetailDrawerProps {
  offer: OfferData | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pass the same card index/variant so the drawer hero mirrors the clicked OfferCard theme. */
  index?: number;
  variant?: OfferCardVariant;
  onCopyCode?: (code: string) => void;
}

interface UnifiedPlanRow {
  key: string;
  planKey: string;
  planName: string;
  periodRaw: string;
  periodLabel: string;
  original: number | null;
  discount: number | null;
  final: number | null;
  discountBadge: string;
}

interface PlanGroup {
  planKey: string;
  planName: string;
  rows: UnifiedPlanRow[];
  discountSummary: string;
}

const PERIOD_ORDER: Record<string, number> = {
  WEEKLY: 1,
  MONTHLY: 2,
  QUARTERLY: 3,
  HALF_YEARLY: 4,
  YEARLY: 5,
  ANNUAL: 5,
};

function formatNumber(value: number): string {
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function Money({ value }: { value: number }) {
  return (
    <span className="inline-flex items-baseline tabular-nums">
      <span className="font-bengali mr-[0.12em] text-[0.86em] font-semibold leading-none">৳</span>
      <span>{formatNumber(value)}</span>
    </span>
  );
}

function formatPeriod(period: string): string {
  if (!period) return '';
  return period
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatDateReadable(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  const day = String(date.getDate()).padStart(2, '0');
  const month = date.toLocaleString('en-US', { month: 'short' });
  return `${day} ${month} ${date.getFullYear()}`;
}

function buildPlanRows(offer: OfferData): UnifiedPlanRow[] {
  const details = offer.details ?? [];
  if (!details.length && offer.allowAllTurf) {
    const raw = Number(offer.discountValue ?? 0) || 0;
    const isPercentage = !offer.discountType || offer.discountType === 'PERCENTAGE';
    return [
      {
        key: 'all-turfs',
        planKey: 'All Turfs',
        planName: 'All Turfs',
        periodRaw: 'ALL',
        periodLabel: 'Any Turf',
        original: null,
        discount: null,
        final: null,
        discountBadge: isPercentage ? `${raw}% OFF` : `৳${raw} OFF`,
      },
    ];
  }
  return details.map((detail: OfferDetail) => {
    const raw =
      Number(detail.discountValue ?? detail.percentage ?? detail.discount ?? detail.amount ?? 0) || 0;
    const isPercentage = !detail.discountType || detail.discountType === 'PERCENTAGE';
    const discountBadge = isPercentage ? `${raw}% OFF` : `৳${raw} OFF`;

    const subPrice = detail.subscriptionPrice;
    if (subPrice) {
      const original = Number(subPrice.price) || 0;
      let discount = isPercentage ? (original * raw) / 100 : raw;
      if (discount > original) discount = original;
      if (discount < 0) discount = 0;
      const planName = subPrice.plan?.name ?? 'Subscription Plan';
      return {
        key: detail.id,
        planKey: subPrice.plan?.id ?? planName,
        planName,
        periodRaw: subPrice.period ?? '',
        periodLabel: formatPeriod(subPrice.period ?? ''),
        original,
        discount,
        final: Math.max(0, original - discount),
        discountBadge,
      };
    }

    const fallbackName = detail.turfId ? 'Turf Booking' : 'All Eligible Plans';
    return {
      key: detail.id,
      planKey: fallbackName,
      planName: fallbackName,
      periodRaw: 'ALL',
      periodLabel: detail.turfId ? 'Slot Booking' : 'Standard',
      original: null,
      discount: null,
      final: null,
      discountBadge,
    };
  });
}

function groupRowsByPlan(rows: UnifiedPlanRow[]): PlanGroup[] {
  const map = new Map<string, UnifiedPlanRow[]>();
  for (const row of rows) {
    const existing = map.get(row.planKey);
    if (existing) existing.push(row);
    else map.set(row.planKey, [row]);
  }
  const groups: PlanGroup[] = [];
  for (const [planKey, groupRows] of map.entries()) {
    const sortedRows = [...groupRows].sort(
      (a, b) => (PERIOD_ORDER[a.periodRaw.toUpperCase()] ?? 99) - (PERIOD_ORDER[b.periodRaw.toUpperCase()] ?? 99),
    );
    const uniqueBadges = Array.from(new Set(sortedRows.map((r) => r.discountBadge)));
    groups.push({
      planKey,
      planName: sortedRows[0].planName,
      rows: sortedRows,
      discountSummary: uniqueBadges.length === 1 ? uniqueBadges[0] : 'Special Rates',
    });
  }
  return groups;
}

const STEPS: Record<OfferBenefitType, string[]> = {
  DISCOUNT: [],
  GIFT: [
    'Book and pay for any eligible turf slot.',
    'Show this offer code at the venue to collect your gift.',
  ],
  FREE_BOOKING: [
    'Complete the required number of paid bookings each month.',
    'Earned free slots are added to your balance automatically.',
    'Apply free slots at checkout to make a booking free.',
  ],
  FREE_SUBSCRIPTION: [
    'Choose a subscription plan and apply this code.',
    'The free months are added to your subscription period.',
  ],
};

export function OfferDetailDrawer({
  offer,
  open,
  onOpenChange,
  index = 0,
  variant,
  onCopyCode,
}: OfferDetailDrawerProps) {
  const uid = useId().replace(/:/g, '');
  const prefersReducedMotion = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<string>('ALL');

  useEffect(() => {
    setSelectedPeriod('ALL');
    setCopied(false);
  }, [offer?.id]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onOpenChange(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onOpenChange]);

  const rows = useMemo(() => (offer ? buildPlanRows(offer) : []), [offer]);
  const availablePeriods = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const row of rows) {
      if (row.periodRaw && row.periodRaw !== 'ALL' && !seen.has(row.periodRaw)) {
        seen.add(row.periodRaw);
        list.push(row.periodRaw);
      }
    }
    return list.sort((a, b) => (PERIOD_ORDER[a.toUpperCase()] ?? 99) - (PERIOD_ORDER[b.toUpperCase()] ?? 99));
  }, [rows]);
  const groupedPlans = useMemo(() => {
    const filtered = selectedPeriod === 'ALL' ? rows : rows.filter((row) => row.periodRaw === selectedPeriod);
    return groupRowsByPlan(filtered);
  }, [rows, selectedPeriod]);

  const discountVariants = useMemo(() => (offer ? getDiscountVariants(offer) : []), [offer]);
  const [variantIndex, setVariantIndex] = useState(0);
  useEffect(() => setVariantIndex(0), [offer?.id]);
  useEffect(() => {
    if (discountVariants.length <= 1) return;
    const interval = window.setInterval(
      () => setVariantIndex((current) => (current + 1) % discountVariants.length),
      6000,
    );
    return () => window.clearInterval(interval);
  }, [discountVariants.length]);

  if (!offer) return null;

  const resolvedVariant = resolveOfferVariant(index, variant);
  const theme = THEME_MAP[resolvedVariant];
  const benefit = getBenefitDisplay(offer, variantIndex);
  const {
    value: discountValue,
    unit: discountUnit,
    ribbon: ribbonLabel,
    isFixed,
    eyebrow,
    description: benefitDescription,
  } = benefit;
  const benefitKind = getBenefitKind(offer);
  const scopeLabel = getCouponScopeLabel(offer.offerOn ?? '');
  const eligibilityLabel = getEligibilityLabel(offer.eligibility);
  const applicableWindow = formatApplicableWindow(
    offer.couponApplicableDateFrom,
    offer.couponApplicableDateTo,
  );
  const turfScopeLabel = getOfferTurfScopeLabel(offer);
  const validFrom = formatValidThru(offer.campaignStarts);
  const validThru = formatValidThru(offer.campaignEnds);
  const validityRange = `${validFrom} to ${validThru}`;
  const remainingUses = Math.max(0, (offer.usageLimit ?? 0) - (offer.usedCount ?? 0));
  const scopeNoun = scopeLabel ? `${scopeLabel}s` : 'uses';
  const totalUsageLabel =
    offer.usageLimit && offer.usageLimit > 0
      ? `First ${offer.usageLimit.toLocaleString()} ${scopeNoun}`
      : '';
  const perUserUsageLabel =
    offer.usageLimitPerUser && offer.usageLimitPerUser >= 1
      ? `${offer.usageLimitPerUser} per user`
      : '';
  const hasImage = Boolean(offer.cardImage);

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

  // Per-benefit hero value sizing (long gift names shrink to fit).
  const heroValueFont =
    benefitKind === 'DISCOUNT'
      ? discountValue.length >= 6
        ? 50
        : discountValue.length >= 4
        ? 60
        : 76
      : discountValue.length > 6
      ? 40
      : discountValue.length > 3
      ? 56
      : 84;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[100] flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${uid}-drawer-title`}
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => onOpenChange(false)}
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-[3px]"
          />

          <motion.div
            initial={prefersReducedMotion ? false : { x: '100%' }}
            animate={{ x: 0 }}
            exit={prefersReducedMotion ? undefined : { x: '100%' }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex h-full w-full max-w-[660px] flex-col bg-[#F9F9F7] text-zinc-900 shadow-2xl"
          >
            <div className="flex-1 overflow-y-auto">
              {/* Hero */}
              <div className="relative min-h-[210px] overflow-hidden px-6 pt-7 pb-8 text-white sm:min-h-[240px] sm:px-8 sm:pt-8 sm:pb-9">
                {hasImage ? (
                  <>
                    <img
                      src={getFileUrl(offer.cardImage) ?? ''}
                      alt={offer.name}
                      className="absolute inset-0 size-full object-cover"
                    />
                    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/10" />
                  </>
                ) : (
                  <svg viewBox="0 0 600 280" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
                    <defs>
                      <radialGradient id={`${uid}-d-bg`} cx="78%" cy="28%" r="85%">
                        <stop offset="0%" stopColor={theme.bgStart} />
                        <stop offset="56%" stopColor={theme.bgMid} />
                        <stop offset="100%" stopColor={theme.bgEnd} />
                      </radialGradient>
                      <pattern id={`${uid}-d-stripes`} width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
                        <rect width="22" height="44" fill={theme.stripeColor} fillOpacity="0.18" />
                      </pattern>
                      <linearGradient id={`${uid}-d-wave`} x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor={theme.waveStart} />
                        <stop offset="60%" stopColor={theme.waveMid} />
                        <stop offset="100%" stopColor={theme.waveEnd} />
                      </linearGradient>
                    </defs>
                    <rect width="600" height="280" fill={`url(#${uid}-d-bg)`} />
                    <rect width="600" height="280" fill={`url(#${uid}-d-stripes)`} />
                    <g stroke={theme.lineColor} strokeOpacity="0.14" fill="none" strokeWidth="1.4">
                      <circle cx="485" cy="135" r="88" />
                      <line x1="330" y1="0" x2="330" y2="280" />
                      <rect x="-10" y="65" width="98" height="150" rx="4" />
                    </g>
                    <path d="M -10 228 C 75 206, 152 232, 206 286" fill="none" stroke={theme.waveStroke} strokeWidth="2.6" strokeLinecap="round" />
                    <path d="M -10 238 C 72 216, 146 240, 196 286 L -10 286 Z" fill={`url(#${uid}-d-wave)`} />
                  </svg>
                )}

                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="Close offer details"
                  className="absolute right-4 top-4 z-20 grid size-10 cursor-pointer place-items-center rounded-full bg-black/30 text-white/90 transition-colors hover:bg-black/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>

                <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                  <div className="max-w-[360px] space-y-2.5 pr-8 sm:pr-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="inline-flex items-center rounded-full px-2.5 py-[3px] font-display text-[10px] font-extrabold uppercase leading-none tracking-[0.1em] shadow-sm"
                        style={{ backgroundColor: theme.accentHex, color: theme.bgEnd }}
                      >
                        {scopeLabel}
                      </span>
                      {eligibilityLabel && (
                        <span className="inline-flex items-center rounded-full bg-white/20 px-2.5 py-[3px] font-display text-[10px] font-extrabold uppercase leading-none tracking-[0.1em] text-white ring-1 ring-inset ring-white/30 backdrop-blur-[2px]">
                          {eligibilityLabel}
                        </span>
                      )}
                    </div>
                    <h2 id={`${uid}-drawer-title`} className="font-editorial text-[25px] font-semibold italic leading-[1.18] text-white sm:text-[28px] [text-wrap:balance]">
                      {offer.name}
                    </h2>
                    {benefitDescription && (
                      <p lang="bn" className="font-bengali text-[14px] font-medium leading-[1.65] text-white/90">
                        {benefitDescription}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-2.5">
                    {!hasImage && (
                      <div className="w-[150px] sm:w-[172px]">
                        <svg viewBox="0 0 280 172" className="block h-auto w-full" aria-hidden="true">
                          <defs>
                            <linearGradient id={`${uid}-d-num`} x1="0%" y1="0%" x2="0%" y2="100%">
                              <stop offset="0%" stopColor={theme.numBotStart} />
                              <stop offset="100%" stopColor={theme.numBotEnd} />
                            </linearGradient>
                            <linearGradient id={`${uid}-d-rib`} x1="0%" y1="0%" x2="100%" y2="100%">
                              <stop offset="0%" stopColor={theme.ribbonStart} />
                              <stop offset="55%" stopColor={theme.ribbonMid} />
                              <stop offset="100%" stopColor={theme.ribbonEnd} />
                            </linearGradient>
                            <filter id={`${uid}-d-shadow`} x="-15%" y="-15%" width="130%" height="130%">
                              <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#020B09" floodOpacity="0.45" />
                            </filter>
                            <clipPath id={`${uid}-d-top`}>
                              <polygon points="0,0 280,0 280,40 0,116" />
                            </clipPath>
                            <clipPath id={`${uid}-d-bot`}>
                              <polygon points="0,116 280,40 280,132 0,132" />
                            </clipPath>
                          </defs>

                          <g filter={`url(#${uid}-d-shadow)`} transform="translate(2, 2)">
                            {benefitKind === 'DISCOUNT' ? (
                              <>
                                {eyebrow && (
                                  <text
                                    x={isFixed ? 138 : 108}
                                    y="18"
                                    textAnchor="middle"
                                    fill="#FFFFFF"
                                    fillOpacity="0.88"
                                    fontSize="15"
                                    fontWeight="800"
                                    letterSpacing="2.2"
                                    transform={`rotate(-5 ${isFixed ? 138 : 108} 66)`}
                                    className="font-display"
                                  >
                                    {eyebrow}
                                  </text>
                                )}
                                <g>
                                  <g clipPath={`url(#${uid}-d-bot)`}>
                                    <text
                                      x={isFixed ? 138 : 108}
                                      y="100"
                                      textAnchor="middle"
                                      fill={`url(#${uid}-d-num)`}
                                      fontSize={heroValueFont}
                                      fontWeight="900"
                                      letterSpacing="-3"
                                      transform={`rotate(-5 ${isFixed ? 138 : 108} 70)`}
                                      className="font-display"
                                    >
                                      {discountValue}
                                    </text>
                                    {discountUnit && (
                                      <text
                                        x="218"
                                        y="90"
                                        textAnchor="middle"
                                        fill={`url(#${uid}-d-num)`}
                                        fontSize={discountUnit === '%' ? 44 : 26}
                                        fontWeight="900"
                                        transform="rotate(-5 218 72)"
                                        className="font-display"
                                      >
                                        {discountUnit}
                                      </text>
                                    )}
                                  </g>
                                  <g clipPath={`url(#${uid}-d-top)`}>
                                    <text
                                      x={isFixed ? 138 : 108}
                                      y="100"
                                      textAnchor="middle"
                                      fill="#FFFFFF"
                                      fontSize={heroValueFont}
                                      fontWeight="900"
                                      letterSpacing="-3"
                                      transform={`rotate(-5 ${isFixed ? 138 : 108} 70)`}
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
                                        fontSize={discountUnit === '%' ? 44 : 26}
                                        fontWeight="900"
                                        transform="rotate(-5 218 72)"
                                        className="font-display"
                                      >
                                        {discountUnit}
                                      </text>
                                    )}
                                  </g>
                                </g>
                                <line x1="28" y1="106" x2="246" y2="46" stroke={theme.bgEnd} strokeWidth="3" strokeLinecap="round" />
                                <polygon points="242,40 256,28 258,36" fill="#FFFFFF" />
                                <polygon points="246,47 261,42 259,50" fill={theme.accentHex} />
                              </>
                            ) : (
                              <g transform="rotate(-4 140 76)">
                                <circle
                                  cx="140"
                                  cy="68"
                                  r="56"
                                  fill={theme.accentHex}
                                  fillOpacity="0.14"
                                  stroke={theme.accentHex}
                                  strokeOpacity="0.35"
                                  strokeWidth="1.5"
                                />
                                <text
                                  x="140"
                                  y="86"
                                  textAnchor="middle"
                                  fill={`url(#${uid}-d-num)`}
                                  fontSize={heroValueFont}
                                  fontWeight="900"
                                  letterSpacing="-2"
                                  className="font-display"
                                >
                                  {discountValue}
                                </text>
                                {discountUnit && (
                                  <text
                                    x="140"
                                    y="118"
                                    textAnchor="middle"
                                    fill="#FFFFFF"
                                    fontSize="28"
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

                          {ribbonLabel && (
                            <g transform="translate(140, 150) rotate(-5)">
                              <path d="M -112 -18 L 112 -18 L 105 0 L 112 18 L -112 18 L -105 0 Z" fill="#020B09" opacity="0.45" transform="translate(0, 3)" />
                              <path
                                d="M -110 -17 L 110 -17 C 114 -17, 115 -13, 112 -9 L 105 0 L 112 9 C 115 13, 113 17, 108 17 L -108 17 C -113 17, -115 13, -112 9 L -105 0 L -112 -9 C -115 -13, -114 -17, -110 -17 Z"
                                fill={`url(#${uid}-d-rib)`}
                                stroke={theme.ribbonStroke}
                                strokeWidth="1.3"
                                strokeLinejoin="round"
                              />
                              <text
                                x="0"
                                y="1"
                                dominantBaseline="central"
                                textAnchor="middle"
                                fill={theme.ribbonText}
                                fontSize={ribbonLabel.length > 14 ? 18 : ribbonLabel.length > 10 ? 20 : ribbonLabel.length > 7 ? 22 : 24}
                                fontWeight="900"
                                letterSpacing="1.4"
                                className="font-display"
                              >
                                {ribbonLabel}
                              </text>
                            </g>
                          )}
                        </svg>
                      </div>
                    )}

                    <div className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${theme.validBoxClass}`}>
                      <CalendarCheck2 className={`size-4 shrink-0 ${theme.validIconClass}`} aria-hidden="true" />
                      <div className="leading-tight">
                        <div className={`font-display text-[8px] font-bold uppercase tracking-wider ${theme.validLabelClass}`}>VALIDITY</div>
                        <div className={`font-display text-[12px] font-extrabold tracking-wide tabular-nums whitespace-nowrap ${theme.validValueClass}`}>
                          {validityRange}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Promo strip */}
              <div className="relative border-b border-dashed border-stone-300 bg-white px-6 py-2.5 sm:px-8">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="font-sans-body shrink-0 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                      {offer.code ? 'Promo' : 'Offer'}
                    </span>
                    <span className="truncate font-display text-lg font-black tracking-[0.14em] text-zinc-950 tabular-nums">
                      {offer.code ?? (benefitKind === 'GIFT' ? offer.giftName || 'Gift Offer' : 'Special Offer')}
                    </span>
                  </div>
                  {offer.code && (
                    <button
                      type="button"
                      onClick={handleCopy}
                      className={`inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 font-display text-[12px] font-bold tracking-wide transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 active:scale-[0.98] whitespace-nowrap ${theme.drawerActionClass}`}
                    >
                      {copied ? (
                        <>
                          <Check className="size-3.5 shrink-0" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5 shrink-0" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
                {(totalUsageLabel || offer.usageLimit > 0 || perUserUsageLabel) && (
                  <div className="mt-2 flex items-stretch gap-2">
                    {totalUsageLabel && (
                      <span className="font-sans-body inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-sky-50 px-2 py-1 text-[12px] font-semibold text-sky-700 tabular-nums ring-1 ring-inset ring-sky-600/15">
                        <Users className="size-3.5 shrink-0" aria-hidden="true" />
                        {totalUsageLabel}
                      </span>
                    )}
                    {offer.usageLimit > 0 && (
                      <span className="font-sans-body inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[12px] font-semibold text-emerald-700 tabular-nums ring-1 ring-inset ring-emerald-600/15">
                        <Ticket className="size-3.5 shrink-0" aria-hidden="true" />
                        {remainingUses} of {offer.usageLimit} left
                      </span>
                    )}
                    {perUserUsageLabel && (
                      <span className="font-sans-body inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-stone-100 px-2 py-1 text-[12px] font-semibold text-stone-600 tabular-nums ring-1 ring-inset ring-stone-500/15">
                        <UserCheck className="size-3.5 shrink-0" aria-hidden="true" />
                        {perUserUsageLabel}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Body — distinct layout per benefit type */}
              <div className="space-y-8 px-6 py-6 sm:px-8 sm:py-7">
                {benefitKind === 'DISCOUNT' && groupedPlans.length > 0 && (
                  <section aria-labelledby={`${uid}-pricing-heading`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 id={`${uid}-pricing-heading`} className="font-display text-[17px] font-bold tracking-tight text-zinc-950">
                        Eligible plans &amp; savings
                      </h3>
                      {availablePeriods.length > 1 && (
                        <div role="tablist" aria-label="Filter by billing period" className="flex flex-wrap items-center gap-1 rounded-lg bg-stone-200/75 p-1">
                          <button
                            type="button"
                            role="tab"
                            aria-selected={selectedPeriod === 'ALL'}
                            onClick={() => setSelectedPeriod('ALL')}
                            className={`cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition-colors whitespace-nowrap ${
                              selectedPeriod === 'ALL' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600 hover:text-zinc-950'
                            }`}
                          >
                            All
                          </button>
                          {availablePeriods.map((period) => (
                            <button
                              key={period}
                              type="button"
                              role="tab"
                              aria-selected={selectedPeriod === period}
                              onClick={() => setSelectedPeriod(period)}
                              className={`cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition-colors whitespace-nowrap ${
                                selectedPeriod === period ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600 hover:text-zinc-950'
                              }`}
                            >
                              {formatPeriod(period)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-5 space-y-7">
                      {groupedPlans.map((group) => {
                        const rowCount = group.rows.length;
                        return (
                          <div key={group.planKey} className="space-y-3">
                            <div className="flex items-baseline justify-between gap-3 border-b border-stone-200/80 pb-2">
                              <h4 className="font-display text-[17px] font-bold tracking-tight text-zinc-950">{group.planName}</h4>
                              <span className={`font-sans-body text-[12.5px] font-semibold tabular-nums ${theme.drawerHighlightClass}`}>{group.discountSummary}</span>
                            </div>
                            <div className={`grid grid-cols-1 gap-3.5 ${rowCount > 1 ? 'sm:grid-cols-2' : ''}`}>
                              {group.rows.map((row, rIdx) => {
                                const isWide = rowCount === 1 || (rowCount > 1 && rowCount % 2 === 1 && rIdx === rowCount - 1);
                                return (
                                  <div
                                    key={row.key}
                                    className={`group relative overflow-hidden rounded-2xl p-4 text-white shadow-[0_14px_30px_-14px_rgba(4,24,20,0.45)] transition-transform duration-200 hover:-translate-y-0.5 sm:p-5 ${isWide ? 'sm:col-span-2' : ''}`}
                                    style={{ background: `radial-gradient(125% 135% at 88% 18%, ${theme.bgStart} 0%, ${theme.bgMid} 58%, ${theme.bgEnd} 100%)` }}
                                  >
                                    <svg viewBox="0 0 300 150" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
                                      <g stroke={theme.lineColor} strokeOpacity="0.12" fill="none" strokeWidth="1.2">
                                        <circle cx="255" cy="42" r="52" />
                                        <line x1="178" y1="0" x2="178" y2="150" />
                                      </g>
                                      <path d="M -8 118 C 36 102, 74 118, 102 154 L -8 154 Z" fill={theme.waveMid} fillOpacity="0.2" />
                                      <path d="M -8 113 C 38 97, 78 113, 108 154" fill="none" stroke={theme.waveStroke} strokeOpacity="0.48" strokeWidth="1.6" />
                                    </svg>
                                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/15" />
                                    <div className={`relative z-10 flex h-full ${isWide && row.original !== null ? 'flex-col justify-between gap-3 sm:flex-row sm:items-center' : 'flex-col justify-between gap-3.5'}`}>
                                      <div className={isWide && row.original !== null ? 'space-y-1.5' : 'flex items-center justify-between gap-2'}>
                                        <span className="font-display text-[18px] font-bold tracking-tight text-white">{row.periodLabel}</span>
                                        <span className={`font-display text-[13px] font-extrabold uppercase tracking-[0.1em] ${isWide && row.original !== null ? 'ml-3 ' : ''}${theme.accentTextClass}`}>{row.discountBadge}</span>
                                        {isWide && row.discount !== null && row.discount > 0 && (
                                          <div className="font-sans-body text-[14px] font-medium text-white/80">
                                            You save{' '}
                                            <span className={`font-display text-[15px] font-extrabold ${theme.accentTextClass}`}>
                                              <Money value={row.discount} />
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                      {row.original !== null && row.final !== null && row.discount !== null ? (
                        <div className={isWide ? 'shrink-0 text-left sm:text-right' : 'space-y-3'}>
                          <div className={`flex flex-wrap items-center gap-3 ${isWide ? 'sm:justify-end' : ''}`}>
                            <span className={`inline-flex items-baseline rounded-xl bg-white/14 px-3 py-1.5 font-display text-[26px] font-black leading-none tracking-tight ring-1 ring-inset ring-white/25 shadow-[0_6px_16px_-6px_rgba(0,0,0,0.4)] ${theme.accentTextClass}`}>
                              <Money value={row.final} />
                            </span>
                            <del className="relative inline-flex items-baseline text-[14px] font-semibold text-white/65 no-underline">
                              <Money value={row.original} />
                              <svg viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute -inset-x-1 inset-y-0 h-full w-[calc(100%+8px)]">
                                <line x1="2" y1="19" x2="98" y2="5" stroke={theme.waveStroke} strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.9" />
                              </svg>
                            </del>
                          </div>
                          {!isWide && row.discount > 0 && (
                            <div className="flex items-center justify-between gap-2 border-t border-white/12 pt-2.5 text-[13.5px]">
                              <span className="font-medium text-white/80">You save</span>
                              <span className={`font-display text-[14.5px] font-extrabold ${theme.accentTextClass}`}>
                                <Money value={row.discount} />
                              </span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className={`font-display text-[19px] font-black tracking-tight ${theme.accentTextClass}`}>{row.discountBadge}</div>
                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {benefitKind !== 'DISCOUNT' && (
                  <section
                    aria-labelledby={`${uid}-benefit-heading`}
                    className="overflow-hidden rounded-2xl border border-stone-200/90 bg-white"
                  >
                    <div
                      className="flex items-center gap-4 p-5 text-white"
                      style={{ background: `radial-gradient(125% 135% at 88% 18%, ${theme.bgStart} 0%, ${theme.bgMid} 58%, ${theme.bgEnd} 100%)` }}
                    >
                      <div className={`grid size-16 shrink-0 place-items-center rounded-xl bg-white/12 ring-1 ring-inset ring-white/25 ${theme.accentTextClass}`}>
                        {benefitKind === 'GIFT' ? <Gift className="size-8" aria-hidden="true" /> : <Ticket className="size-8" aria-hidden="true" />}
                      </div>
                      <div className="min-w-0">
                        <div className={`font-display text-[10px] font-bold uppercase tracking-[0.14em] ${theme.kickerTextClass}`}>
                          {benefitKind === 'GIFT' ? 'Free Gift' : benefitKind === 'FREE_BOOKING' ? 'Free Booking' : 'Free Subscription'}
                        </div>
                        <div className="font-display text-2xl font-black leading-tight">
                          {benefitKind === 'GIFT'
                            ? offer.giftName || 'Gift'
                            : benefitKind === 'FREE_BOOKING'
                            ? `${offer.freeSlotQuantity ?? 0} ${(offer.freeSlotQuantity ?? 0) === 1 ? 'Slot' : 'Slots'}`
                            : `${offer.freeSubscriptionMonths ?? 0} ${(offer.freeSubscriptionMonths ?? 0) === 1 ? 'Month' : 'Months'}`}
                        </div>
                        {benefitKind === 'GIFT' && (offer.giftQuantity ?? 0) > 1 && (
                          <div className="mt-0.5 text-sm font-semibold text-white/90">Quantity ×{offer.giftQuantity}</div>
                        )}
                      </div>
                    </div>
                    <div className="p-5">
                      <h4 className="font-display text-[15px] font-bold tracking-tight text-zinc-950">How it works</h4>
                      <ol className="mt-2.5 space-y-2 text-[13.5px] leading-[1.6] text-zinc-600">
                        {STEPS[benefitKind].map((step, i) => (
                          <li key={i} className="flex gap-2.5">
                            <span className={`mt-[0.15em] grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${theme.accentTextClass} bg-stone-100`}>
                              {i + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </section>
                )}

                {offer.termsAndCondition && (
                  <section aria-labelledby={`${uid}-terms-heading`} className="border-t border-stone-200/90 pt-6">
                    <h3 id={`${uid}-terms-heading`} className="font-display text-[16px] font-bold tracking-tight text-zinc-950">
                      Terms &amp; conditions
                    </h3>
                    <div
                      className="mt-3 text-[13.5px] leading-[1.65] text-zinc-600 [&_a]:font-medium [&_a]:text-emerald-800 [&_a]:underline [&_li]:relative [&_li]:pl-4 [&_li]:before:absolute [&_li]:before:left-0 [&_li]:before:top-[0.65em] [&_li]:before:size-1.5 [&_li]:before:rounded-full [&_li]:before:bg-emerald-700/60 [&_ol]:space-y-1.5 [&_p]:my-1 [&_ul]:space-y-1.5"
                      dangerouslySetInnerHTML={{ __html: offer.termsAndCondition }}
                    />
                  </section>
                )}

                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-stone-200/90 pt-5 text-[13px] text-zinc-500 tabular-nums">
                  <span>Valid {formatDateReadable(offer.campaignStarts)} – {formatDateReadable(offer.campaignEnds)}</span>
                  {offer.offerOn === 'BOOKING' && turfScopeLabel && (
                    <span className="font-semibold text-zinc-700">Valid on {turfScopeLabel}</span>
                  )}
                  {offer.offerOn === 'BOOKING' && applicableWindow && (
                    <span className="font-semibold text-zinc-700">{applicableWindow}</span>
                  )}
                  {totalUsageLabel && <span className="font-semibold text-zinc-700">{totalUsageLabel}</span>}
                  <span>{offer.usageLimitPerUser} redemption{offer.usageLimitPerUser === 1 ? '' : 's'} per user</span>
                </div>
              </div>
            </div>

            <div className="border-t border-stone-200 bg-white/95 px-6 py-3.5 backdrop-blur-xs sm:px-8">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-zinc-500">
                    {offer.code ? 'Apply at checkout' : 'Redeem this offer'}
                  </div>
                  <div className="font-display truncate text-[15px] font-extrabold tracking-[0.14em] text-zinc-950 tabular-nums">
                    {offer.code ?? (benefitKind === 'GIFT' ? offer.giftName || 'Gift Offer' : 'Special Offer')}
                  </div>
                </div>
                {offer.code && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className={`inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-2 rounded-xl px-5 py-2 font-display text-[13.5px] font-bold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 active:scale-[0.98] whitespace-nowrap ${theme.drawerActionClass}`}
                  >
                    {copied ? (
                      <>
                        <Check className="size-4 shrink-0" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="size-4 shrink-0" aria-hidden="true" />
                        <span>Copy {offer.code}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default OfferDetailDrawer;