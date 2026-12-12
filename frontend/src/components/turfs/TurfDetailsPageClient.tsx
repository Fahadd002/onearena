"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  MapPin,
  MessageSquare,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import { FacilityIcon } from "@/components/premium/facilityIcons";
import CardSwap from "@/components/premium/card-swap";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchTurfById } from "@/lib/turfs/api";
import { getFileUrl } from "@/lib/utils";
import useGoBack from "@/hooks/useGoBack";
import type { Turf, TurfFacility } from "@/types/turf.type";

/* ═══════════ Helpers ═══════════ */
const withAbsoluteImages = (turf: Turf): Turf =>
  turf.images
    ? { ...turf, images: turf.images.map((img) => ({ ...img, url: getFileUrl(img.url) ?? img.url })) }
    : turf;

/* ═══════════════════════════════════════════════════════════ */
export default function TurfDetailsPageClient({
  initialTurf,
}: {
  initialTurf?: Turf | null;
  todayISO: string;
}) {
  const { turfId } = useParams<{ turfId: string }>();
  const router = useRouter();
  const goBack = useGoBack();

  const [turf, setTurf] = useState<Turf | null>(null);
  const [turfLoading, setTurfLoading] = useState(!initialTurf);
  const [turfError, setTurfError] = useState<string | null>(null);

  useEffect(() => {
    if (!turfId) return;
    if (initialTurf && initialTurf.id === turfId) {
      setTurf(withAbsoluteImages(initialTurf));
      setTurfLoading(false);
      return;
    }
    setTurfLoading(true);
    fetchTurfById(turfId)
      .then((data) => {
        if (!data) throw new Error("not found");
        setTurf(withAbsoluteImages(data));
      })
      .catch(() => {
        setTurf(null);
        setTurfError("This turf could not be loaded.");
      })
      .finally(() => setTurfLoading(false));
  }, [turfId, initialTurf]);

  const averageRating = useMemo(
    () =>
      !turf?.reviews?.length
        ? 0
        : turf.reviews.reduce((sum, r) => sum + r.rating, 0) / turf.reviews.length,
    [turf?.reviews],
  );

  const ratingBuckets = useMemo(() => {
    const buckets = [0, 0, 0, 0, 0];
    turf?.reviews?.forEach((r) => {
      const idx = Math.min(4, Math.max(0, Math.round(r.rating) - 1));
      buckets[idx] += 1;
    });
    return buckets.reverse();
  }, [turf?.reviews]);

  if (turfLoading) return <TurfDetailsSkeleton />;
  if (!turf) return <TurfDetailsSkeleton />;

  const images = turf.images?.length
    ? turf.images
    : [{ url: "/placeholder.svg", id: "placeholder" }];

  const swapItems = images.map((img, i) => ({
    image: img.url,
    alt: `${turf.name} ${i + 1}`,
  }));

  return (
    <main className="min-h-screen bg-gradient-to-b from-muted/40 via-background to-background pb-10">
      <div className="mx-auto max-w-screen-2xl px-4 sm:px-6 lg:px-8">

        {/* ═══════════ HERO — Gallery + Info ═══════════ */}
        <div className="mb-5 overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12">

            {/* Main image — 7 cols */}
            <div className="relative aspect-[16/10] overflow-hidden  lg:col-span-7 lg:aspect-auto lg:min-h-[420px]">
              <button
                type="button"
                onClick={goBack}
                className="group absolute left-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-black/40 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-black/60"
              >
                <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
                Back
              </button>
              <CardSwap
                items={swapItems}
                width={520}
                height={380}
                cardDistance={40}
                verticalDistance={44}
                visibleCards={Math.min(images.length, 4)}
                autoplay={images.length > 1}
                theme="light"
              />
            </div>

            {/* Mobile-only facilities strip */}
            {turf.facilities?.length ? (
              <div className="border-y border-border/60 bg-muted/20 lg:hidden">
                <FacilityBadgeStrip facilities={turf.facilities} variant="compact" />
              </div>
            ) : null}

            {/* Info panel — 5 cols */}
            <div className="flex flex-col justify-between gap-5 p-5 lg:col-span-5 lg:p-7">
              <div>
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-primary">
                    <Sparkles className="size-3" />
                    {turf.category?.name || "Football"}
                  </span>
                  {turf.playingFormat && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-border/60 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      <Users className="size-3" />
                      {turf.playingFormat}
                    </span>
                  )}
                </div>

                <h1 className="text-2xl font-extrabold leading-tight tracking-tight lg:text-3xl">
                  {turf.name}
                </h1>

                <div className="mt-2.5 flex items-start gap-1.5 text-xs font-medium text-muted-foreground">
                  <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  <span>
                    {turf.address}
                    {turf.area ? `, ${turf.area}` : ""}
                  </span>
                </div>

                {turf.description && (
                  <p className="mt-4 text-xs leading-relaxed text-foreground/75">
                    {turf.description}
                  </p>
                )}

                {turf.facilities?.length ? (
                  <div className="mt-5 hidden lg:block">
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Facilities
                    </p>
                    <FacilityBadgeStrip facilities={turf.facilities} />
                  </div>
                ) : null}
              </div>

              <div className="flex items-center justify-between rounded-md border border-border/60 bg-muted/30 px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1">
                    <Star className="size-4 fill-amber-400 text-amber-400" />
                    <span className="text-sm font-extrabold tabular-nums">
                      {averageRating ? averageRating.toFixed(1) : "0.0"}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {turf.reviews?.length ? `${turf.reviews.length} reviews` : "No reviews yet"}
                  </span>
                </div>
                {turf.reviews?.length ? (
                  <a
                    href="#reviews"
                    className="inline-flex items-center gap-0.5 text-[11px] font-bold text-primary hover:underline"
                  >
                    See all <ArrowUpRight className="size-3" />
                  </a>
                ) : null}
              </div>

              {/* Book — jump to the turf list focused on this venue to pick a slot */}
              <button
                type="button"
                onClick={() => router.push(`/?turfId=${turf.id}`)}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-primary to-primary-glow text-sm font-extrabold text-primary-foreground shadow-md shadow-primary/20 transition-transform hover:-translate-y-0.5 hover:brightness-110"
              >
                <CalendarDays className="size-4" />
                Book now
              </button>
            </div>
          </div>

        </div>

        {/* ═══════════ RATINGS & REVIEWS ═══════════ */}
        <section
          id="reviews"
          className="mt-4 overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm"
        >
          <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-12 md:p-6">
            <div className="flex flex-col items-center justify-center gap-2 md:col-span-4 md:border-r md:border-border/50">
              <div className="flex size-16 items-center justify-center rounded-lg border border-amber-500/30 bg-gradient-to-br from-amber-500/15 to-amber-500/5 text-2xl font-black text-amber-500">
                {averageRating ? averageRating.toFixed(1) : "0.0"}
              </div>
              <div className="flex items-center gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`size-3.5 ${
                      i < Math.round(averageRating)
                        ? "fill-amber-400 text-amber-400"
                        : "text-muted-foreground/25"
                    }`}
                  />
                ))}
              </div>
              <p className="text-[11px] font-semibold text-muted-foreground">
                {turf.reviews?.length
                  ? `${turf.reviews.length} Verified Reviews`
                  : "No reviews yet"}
              </p>
            </div>

            <div className="flex flex-col justify-center gap-1.5 md:col-span-8">
              {ratingBuckets.map((count, i) => {
                const starVal = 5 - i;
                const total = turf.reviews?.length || 0;
                const pct = total ? (count / total) * 100 : 0;
                return (
                  <div key={starVal} className="flex items-center gap-2">
                    <span className="w-3 text-[10px] font-bold tabular-nums text-muted-foreground">
                      {starVal}
                    </span>
                    <Star className="size-3 fill-amber-400 text-amber-400" />
                    <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-amber-400 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-6 text-right text-[10px] font-semibold tabular-nums text-muted-foreground">
                      {count}
                    </span>
                  </div>
                );
              })}

              {turf.reviews?.length ? (
                <div className="mt-2 flex items-center gap-2 rounded bg-primary/5 px-2.5 py-1.5 text-[11px] font-semibold text-primary">
                  <MessageSquare className="size-3.5" />
                  Highest rated for turf quality
                </div>
              ) : null}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

/* ═══════════ Facilities Badge Strip ═══════════ */
function FacilityBadgeStrip({
  facilities,
  variant = "default",
}: {
  facilities: TurfFacility[];
  variant?: "default" | "compact";
}) {
  if (!facilities.length) return null;

  return (
    <div
      className={
        variant === "compact"
          ? "no-scrollbar flex items-center gap-1.5 overflow-x-auto px-4 py-2.5"
          : "flex flex-wrap gap-1.5"
      }
    >
      {variant === "compact" && (
        <span className="shrink-0 self-center pl-1 pr-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
          Amenities
        </span>
      )}
      {facilities.map((item) => (
        <span
          key={item.facility.id}
          className={`inline-flex shrink-0 items-center gap-1 border border-border/60 bg-background/60 font-semibold ${
            variant === "compact"
              ? "rounded-full px-2 py-1 text-[10px]"
              : "rounded px-2 py-1 text-[11px]"
          }`}
        >
          <FacilityIcon
            name={item.facility.name}
            className={`text-primary ${variant === "compact" ? "size-3" : "size-3.5"}`}
          />
          <span className="whitespace-nowrap">{item.facility.name}</span>
        </span>
      ))}
    </div>
  );
}

/* ═══════════ Skeleton ═══════════ */
function TurfDetailsSkeleton() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-muted/40 via-background to-background pb-10">
      <div className="mx-auto max-w-screen-2xl px-4 sm:px-6 lg:px-8">
        <div className="mb-5 overflow-hidden rounded-xl border border-border/60 bg-card">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <Skeleton className="aspect-[16/10] lg:col-span-7 lg:min-h-[420px] lg:aspect-auto" />
            <div className="flex flex-col gap-4 p-5 lg:col-span-5 lg:p-7">
              <div className="flex gap-2">
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="h-8 w-3/4 rounded" />
              <Skeleton className="h-3 w-full rounded" />
              <Skeleton className="h-3 w-4/5 rounded" />
              <div className="mt-2 hidden flex-wrap gap-1.5 lg:flex">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-6 w-20 rounded" />
                ))}
              </div>
              <Skeleton className="mt-auto h-12 w-full rounded-md" />
            </div>
          </div>
        </div>

        <section className="mt-4 overflow-hidden rounded-xl border border-border/60 bg-card p-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
            <div className="flex flex-col items-center gap-2 md:col-span-4">
              <Skeleton className="size-16 rounded-lg" />
              <Skeleton className="h-3 w-24 rounded" />
              <Skeleton className="h-3 w-20 rounded" />
            </div>
            <div className="flex flex-col justify-center gap-1.5 md:col-span-8">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-4 w-full rounded" />
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}