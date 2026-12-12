"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import { useTurfExplorer } from "@/components/turfs/TurfExplorerProvider";
import { ShinyButton } from "@/components/ui/shiny-button";
import { ShinyOverlay } from "@/components/ui/ShinyText";
import { HeroOffer, type PublicCoupon, type FreeTrialInfo } from "@/components/landing/HeroOffer";
import { useAuth } from '@/context/AuthContext';
import { httpClient } from "@/lib/axios/httpClient";
import { API_ENDPOINTS } from "@/lib/api/config";
import { ArrowRight } from "lucide-react";

const scenes = [
  { key: "football", video: "/assets/hero-football.mp4", label: "Football" },
  { key: "cricket", video: "/assets/hero-cricket.mp4", label: "Cricket" },
] as const;

export function Hero({ className = "" }: { className?: string }) {
  const [activeScene, setActiveScene] = useState(0);
  const videoRefs = useRef<Array<HTMLVideoElement | null>>([]);
  const { bannerRef, copyRef, offerRef } = useTurfExplorer();
  const router = useRouter();
  const { session, loading } = useAuth();

  const { data: coupons = [] } = useQuery<PublicCoupon[]>({
    queryKey: ["public-offers"],
    queryFn: async () => {
      const result = await httpClient.get<PublicCoupon[]>(API_ENDPOINTS.offers.public);
      return result.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
  });

  const { data: trial } = useQuery<FreeTrialInfo | null>({
    queryKey: ["free-trial-info"],
    queryFn: async () => {
      const result = await httpClient.get<FreeTrialInfo | null>(
        API_ENDPOINTS.subscription.freeTrialInfo,
      );
      return result.data ?? null;
    },
    staleTime: 5 * 60 * 1000,
  });

  const hasOffer = coupons.length > 0 || !!trial;

  const handleListYourTurf = () => {
    if (session?.user && session.user.role === "ADMIN") {
      router.push("/admin/dashboard");
    } else {
      router.push("/signup?role=owner");
    }
  };

  useEffect(() => {
    const video = videoRefs.current[activeScene];
    if (!video) return;
    video.currentTime = 0;
    void video.play().catch(() => undefined);
  }, [activeScene]);

  return (
    <section className={`relative isolate ${className}`}>
      <div ref={bannerRef} className="hero-banner relative overflow-hidden">
        {scenes.map((scene, index) => (
          <motion.video
            key={scene.key}
            ref={(node) => {
              videoRefs.current[index] = node;
            }}
            src={scene.video}
            poster="/assets/hero-turf-3d.jpg"
            muted
            playsInline
            preload="auto"
            autoPlay={index === 0}
            onEnded={() => setActiveScene((current) => (current + 1) % scenes.length)}
            animate={{
              opacity: activeScene === index ? 1 : 0,
              scale: activeScene === index ? 1 : 1.06,
            }}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            aria-hidden={activeScene !== index}
            className={`hero-banner-video absolute inset-0 size-full object-cover ${activeScene === index ? "is-active" : ""}`}
          />
        ))}

        <div className="hero-banner-veil absolute inset-0 bg-gradient-to-b from-background/10 via-background/15 to-background/30" />
        <div className="hero-banner-scrim absolute inset-0 bg-gradient-to-r from-background/20 via-transparent to-transparent" />

        <div className="relative mx-auto flex h-full w-full max-w-7xl flex-col items-start gap-6 px-5 pt-18 sm:px-8 lg:flex-row lg:justify-between lg:gap-8 lg:px-10">
            <motion.div
              ref={copyRef}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="hero-banner-copy w-full min-w-0 lg:flex-1"
            >
              <motion.div
                variants={{
                  hidden: { opacity: 0 },
                  show: {
                    opacity: 1,
                    transition: { staggerChildren: 0.25, delayChildren: 0 }
                  }
                }}
                initial="hidden"
                animate="show"
                className="text-3xl font-bold uppercase sm:text-4xl lg:text-5xl flex gap-1 sm:gap-2"
              >
                <motion.span
                  variants={{
                    hidden: { opacity: 0, scale: 0.9 },
                    show: { opacity: 1, scale: 1 }
                  }}
                  className="inline-flex"
                >
                  <ShinyOverlay text="Find.">
                    <span className="text-amber-500">Find.</span>
                  </ShinyOverlay>
                </motion.span>
                <motion.span
                  variants={{
                    hidden: { opacity: 0, scale: 0.9 },
                    show: { opacity: 1, scale: 1 }
                  }}
                  className="inline-flex"
                >
                  <ShinyOverlay text="Book.">
                    <span className="text-gradient-pitch">Book.</span>
                  </ShinyOverlay>
                </motion.span>
                <motion.span
                  variants={{
                    hidden: { opacity: 0, scale: 0.9 },
                    show: { opacity: 1, scale: 1 }
                  }}
                  className="inline-flex"
                >
                  <ShinyOverlay text="Play.">
                    <span className="text-zinc-100">Play.</span>
                  </ShinyOverlay>
                </motion.span>
              </motion.div>
              <motion.p
                variants={{
                  hidden: { opacity: 0, y: 20 },
                  show: { opacity: 1, y: 0 }
                }}
                initial="hidden"
                animate="show"
                transition={{ delay: 0.75, duration: 0.6 }}
                className="mt-3 max-w-xl text-sm text-muted-foreground sm:mt-4 sm:text-base lg:text-lg"
              >
                Real-time availability from verified turf owners across Bangladesh. Choose your ground and book your next
                game.
              </motion.p>
              {!session?.user && (
                <motion.div
                  variants={{
                    hidden: { opacity: 0, y: 20 },
                    show: { opacity: 1, y: 0 }
                  }}
                  initial="hidden"
                  animate="show"
                  transition={{ delay: 1.1, duration: 0.6 }}
                  className="mt-3 flex items-center gap-3 sm:mt-4"
                >
                  <ShinyButton
                    label={
                      <>
                        <motion.span
                          animate={{ x: [-6, 6] }}
                          transition={{ duration: 1, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
                          className="mr-1 inline-flex align-middle"
                        >
                          <ArrowRight className="size-4" />
                        </motion.span>
                        Register your turf
                      </>
                    }
                    onClick={handleListYourTurf}
                    className="!h-9 !min-h-0 !px-5 !py-0 !text-sm !font-semibold !uppercase !tracking-wider [box-shadow:none]! [--gleam-inset:transparent]!"
                    fillColor="var(--primary)"
                    labelColor="var(--primary-foreground)"
                    accentColor="var(--primary-glow)"
                    accentSoftColor="var(--primary-glow)"
                    cornerRadius={8}
                  />
                </motion.div>
              )}
            </motion.div>
            {!loading && !session?.user && hasOffer && (
              <div ref={offerRef} className="flex w-full shrink-0 flex-col gap-2 lg:w-96">
                <HeroOffer
                  coupons={coupons}
                  trial={trial}
                  onScrollToOffers={() => document.getElementById("offers")?.scrollIntoView({ behavior: "smooth" })}
                />
              </div>
            )}
        </div>
      </div>
    </section>
  );
}