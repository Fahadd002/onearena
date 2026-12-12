"use client";

import { motion } from "motion/react";
import { Star, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import { getFileUrl } from "@/lib/utils";
import { PaginationMeta } from "@/types/api.type";
import useEmblaCarousel from "embla-carousel-react";
import { Button } from "@/components/ui/button";
import { useTestimonials } from "@/context/testimonials-context";

type Review = {
  id: string;
  rating: number;
  comment?: string | null;
  createdAt: string;
  isHidden?: boolean;
  user: { name: string; image: string | null };
  turf: { id: string; name: string };
  turfId?: string;
};

const EASE = [0.22, 1, 0.36, 1] as const;

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function Stars({ value, size = "size-3.5" }: { value: number; size?: string }) {
  const filled = Math.round(value);
  return (
    <div className="flex items-center gap-1" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${size} ${
            n <= filled
              ? "fill-amber-500 text-amber-500 drop-shadow-[0_0_8px_rgba(245,158,11,0.4)]"
              : "text-muted-foreground/30"
          }`}
        />
      ))}
    </div>
  );
}

function ReviewCard({
  review,
  onVisitTurf,
}: {
  review: Review;
  onVisitTurf: () => void;
}) {
  const avatar = getFileUrl(review.user.image);
  const [isExpanded, setIsExpanded] = useState(false);
  const comment = review.comment || "";
  
  const isLongComment = comment.length > 160;

  return (
    <div className="min-w-0 flex-[0_0_100%] md:flex-[0_0_50%] lg:flex-[0_0_33.333%] pl-4 h-full">
      <motion.figure
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.4, ease: EASE }}
        className="h-full"
      >
        {/* Slightly increased height (min-h-[300px]) & reduced border radius (rounded-xl) */}
        <div className="group relative flex flex-col justify-between text-left h-full min-h-[220px] w-full pl-6 pr-4 py-5 border-l-4 border-primary/40 bg-card/50 backdrop-blur-sm transition-all duration-300 hover:border-primary hover:shadow-[0_0_24px_rgba(34,197,94,0.15)] overflow-hidden">
          <div className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent group-hover:translate-x-full transition-transform duration-1000" />
          
          <div>
            {/* Header: Avatar + Name + Stars */}
            <div className="flex items-center gap-4 mb-4">
              <div className="relative size-12 shrink-0">
                {avatar ? (
                  <img
                    src={avatar}
                    alt={review.user.name}
                    className="h-full w-full object-cover rounded-full ring-2 ring-primary/20"
                  />
                ) : (
                  <div className="flex size-full items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary/70 text-white font-bold text-lg">
                    {initials(review.user.name)}
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-display font-bold text-foreground text-base truncate group-hover:text-primary transition-colors">
                  {review.user.name}
                </p>
                <div className="mt-1">
                  <Stars value={review.rating} size="size-3.5" />
                </div>
              </div>
            </div>

            {/* Comment Body with Max Height & Read More Toggle */}
            {comment && (
              <div className="mb-6">
                <blockquote
                  className={`text-foreground/90 leading-relaxed text-sm sm:text-base italic transition-all duration-300 ${
                    !isExpanded && isLongComment ? "line-clamp-4 max-h-[6rem] overflow-hidden" : ""
                  }`}
                >
                  <span className="text-primary/40 font-serif text-lg mr-1">“</span>
                  {comment}
                  <span className="text-primary/40 font-serif text-lg ml-1">”</span>
                </blockquote>

                {isLongComment && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsExpanded(!isExpanded);
                    }}
                    className="mt-2 text-xs font-semibold text-primary hover:underline focus:outline-none"
                  >
                    {isExpanded ? "Read less" : "Read more"}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Bottom Footer: Turf Name + Visit Link */}
          <div className="pt-4 border-t border-border/50 w-full flex items-center justify-between gap-3 mt-auto">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                {review.turf?.name || "Verified Venue"}
              </p>
            </div>
            
            {review.turf?.id && (
              <button
                onClick={onVisitTurf}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary/80 transition-colors shrink-0 group/link bg-primary/5 px-3 py-1.5 rounded-lg border border-primary/10 hover:bg-primary/10"
                aria-label={`Visit ${review.turf.name}`}
              >
                <span>Visit Turf</span>
                <ExternalLink className="size-3 transition-transform group-hover/link:translate-x-0.5" />
              </button>
            )}
          </div>
        </div>
      </motion.figure>
    </div>
  );
}

export function Testimonials() {
  const { setHasTestimonials } = useTestimonials();
  const router = useRouter();
  const [itemsPerView, setItemsPerView] = useState(3);
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, align: "start" });
  const autoplayTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: testimonials = [], isLoading } = useQuery<Review[]>({
    queryKey: ["landing-testimonials"],
    queryFn: async () => {
      const result = await httpClient.get<{ data: Review[]; meta: PaginationMeta }>(
        API_ENDPOINTS.marketplace.reviewTestimonials
      );
      const data = (result.data?.data ?? [])
        .filter((item) => item.comment && item.comment.trim())
        .slice(0, 12);
      return data;
    },
  });

  const handleResize = useCallback(() => {
    setItemsPerView(
      typeof window !== "undefined"
        ? window.innerWidth >= 1024
          ? 3
          : window.innerWidth >= 768
            ? 2
            : 1
        : 3
    );
  }, []);

  useEffect(() => {
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [handleResize]);

  // Auto-sliding gallery ticker (pauses on hover)
  useEffect(() => {
    if (!emblaApi || testimonials.length === 0) return;

    autoplayTimerRef.current = setInterval(() => {
      emblaApi.scrollNext();
    }, 4500);

    return () => {
      if (autoplayTimerRef.current) clearInterval(autoplayTimerRef.current);
    };
  }, [emblaApi, testimonials.length]);

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  useEffect(() => {
    setHasTestimonials(testimonials.length > 0);
  }, [setHasTestimonials, testimonials.length]);

  if (isLoading) return null;
  if (testimonials.length === 0) return null;

  return (
    <section className="relative border-y border-border/60 bg-gradient-to-b from-surface/30 via-surface/60 to-surface/30 py-14 sm:py-18 overflow-hidden">
      {/* Background ambient glowing spheres */}
      <div className="absolute top-1/4 left-10 size-[420px] rounded-full bg-primary/5 blur-[140px] -z-10 pointer-events-none" />
      <div className="absolute bottom-10 right-10 size-[420px] rounded-full bg-amber-500/5 blur-[140px] -z-10 pointer-events-none" />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 relative z-10">
        <div className="text-center mx-auto mb-8 sm:mb-10 max-w-4xl px-2">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.25em] text-primary bg-primary/10 px-3 py-1 rounded-full mb-3">
            <Star className="size-3.5 fill-amber-500 text-amber-500" />
            Testimonials
          </p>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight whitespace-nowrap text-foreground uppercase">
            REAL PLAYERS, <span className="text-gradient-pitch">REAL FEEDBACK</span>
          </h2>
          <p className="mt-4 text-base sm:text-lg text-muted-foreground">
            Hear from verified players who booked and played on our platform turfs.
          </p>
        </div>

        {/* Carousel Slider */}
        <div className="relative">
          <div
            className="overflow-hidden -ml-4 py-4"
            ref={emblaRef}
            onMouseEnter={() => {
              if (autoplayTimerRef.current) clearInterval(autoplayTimerRef.current);
            }}
            onMouseLeave={() => {
              if (emblaApi && !autoplayTimerRef.current) {
                autoplayTimerRef.current = setInterval(() => {
                  emblaApi.scrollNext();
                }, 4500);
              }
            }}
          >
            <div className="flex touch-pan-y">
              {testimonials.map((item) => (
                <ReviewCard
                  key={item.id}
                  review={item}
                  onVisitTurf={() => {
                    const turfId = item.turfId || item.turf?.id;
                    if (turfId) router.push(`/turfs/${turfId}`);
                  }}
                />
              ))}
            </div>
          </div>

          {/* Navigation Controls */}
          {testimonials.length > itemsPerView && (
            <div className="mt-10 flex items-center justify-end gap-2 px-2">
              <Button
                variant="outline"
                size="icon"
                onClick={scrollPrev}
                className="rounded-xl"
                aria-label="Previous testimonials"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={scrollNext}
                className="rounded-xl"
                aria-label="Next testimonials"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}