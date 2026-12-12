"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";

import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import { getFileUrl } from "@/lib/utils";
import { ShinyOverlay } from "@/components/ui/ShinyText";
import { OfferCard, type OfferData, type OfferEligibility } from "./OfferCard";
import type {
  OfferAudience,
  OfferBenefitType,
  OfferDeclaredBy,
  OfferOn,
} from "./OfferCard";
import { OfferDetailDrawer } from "./OfferDetailDrawer";

interface RawCoupon {
  id: string;
  code: string;
  name: string;
  offerOn: OfferOn;
  audience: OfferAudience;
  declaredBy: OfferDeclaredBy;
  declaredById?: string;
  benefitType: OfferBenefitType;
  isForFirstUses?: boolean;
  description: string;
  cardImage: string | null;
  termsAndCondition: string | null;
  campaignStarts: string;
  campaignEnds: string;
  couponApplicableDateFrom?: string | null;
  couponApplicableDateTo?: string | null;
  usageLimit: number | null;
  usageLimitPerUser: number;
  usedCount: number;
  active: boolean;
  status?: string;
  eligibility?: OfferEligibility;
  giftName?: string | null;
  giftQuantity?: number | null;
  freeSlotQuantity?: number | null;
  freeSubscriptionMonths?: number | null;
  allowAllTurf?: boolean;
  discountType?: string | null;
  discountValue?: string | number | null;
  details: {
    id: string;
    couponId: string;
    discountType: string | null;
    discountValue: string | null;
    subscriptionPrice?: {
      id: string;
      period: string;
      price: number | string;
      plan: { id: string; name: string } | null;
    } | null;
    turfId?: string | null;
    turf?: { id: string; name: string; address?: string | null } | null;
  }[];
}

export function Offers() {
  const [selected, setSelected] = useState<{ offer: OfferData; index: number } | null>(null);

  const { data: coupons = [] } = useQuery<RawCoupon[]>({
    queryKey: ["public-offers"],
    queryFn: async () => {
      const result = await httpClient.get<RawCoupon[]>(
        API_ENDPOINTS.offers.public,
      );
      return result.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
  });

  // Landing page only promotes offers declared by SUPER_ADMIN that are active.
  const offers: OfferData[] = coupons
    .filter((coupon) => coupon.declaredBy === "SUPER_ADMIN" && coupon.active)
    .map((coupon) => ({
      ...coupon,
      usageLimit: coupon.usageLimit ?? 0,
      details: coupon.details.map((detail) => ({
        ...detail,
        discountValue: detail.discountValue === null ? null : Number(detail.discountValue),
      })),
    }));

  if (!offers.length) return null;

  return (
    <section className="relative overflow-hidden py-10 sm:py-14">
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/5 to-transparent" />
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-100px" }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6"
      >
        <div className="mx-auto mb-12 max-w-3xl text-center sm:mb-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium uppercase tracking-[0.2em] text-primary">
            <span className="size-1.5 rounded-full bg-primary" />
            Active Promotions
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight whitespace-nowrap text-foreground uppercase sm:text-4xl lg:text-5xl">
            <ShinyOverlay text="Special Offers, Every Day">
              Special Offers, <span className="text-gradient-pitch">Every Day</span>
            </ShinyOverlay>
          </h2>
          <p className="mt-4 text-base text-muted-foreground sm:text-lg">
            Limited-time deals for your next match and season
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-5">
          {offers.map((offer, index) => (
            <div
              key={offer.id}
              className="w-full md:w-[calc(50%-0.625rem)]"
            >
              {offer.cardImage ? (
                <OfferImageCard
                  offer={offer}
                  onOpen={(current) => setSelected({ offer: current, index })}
                />
              ) : (
                <OfferCard
                  offer={offer}
                  index={index}
                  onOpen={(current) => setSelected({ offer: current, index })}
                />
              )}
            </div>
          ))}
        </div>
      </motion.div>

      <OfferDetailDrawer
        offer={selected?.offer ?? null}
        open={Boolean(selected)}
        index={selected?.index ?? 0}
        onOpenChange={(open) => !open && setSelected(null)}
      />
    </section>
  );
}

function OfferImageCard({
  offer,
  onOpen,
}: {
  offer: OfferData;
  onOpen: (offer: OfferData) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(offer)}
      aria-label={`View ${offer.name} offer details`}
      className="group relative w-full cursor-pointer overflow-hidden rounded-[22px] text-left shadow-[0_20px_44px_-14px_rgba(4,24,20,0.34)] transition-shadow hover:shadow-[0_28px_60px_-16px_rgba(4,24,20,0.44)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:aspect-[1.6/1] lg:aspect-[1.45/1]"
    >
      <img
        src={getFileUrl(offer.cardImage) ?? ""}
        alt={offer.name}
        className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      />
      <span className="pointer-events-none absolute inset-0 rounded-[22px] ring-1 ring-inset ring-white/15" />
      <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-4 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
        <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-foreground">
          View details
        </span>
      </span>
    </button>
  );
}