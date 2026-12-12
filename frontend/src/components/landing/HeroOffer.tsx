'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Sparkles } from 'lucide-react';

export interface PublicCoupon {
  id: string;
  code: string;
  name: string;
  description: string | null;
  details: {
    id: string;
    discountType: 'PERCENTAGE' | 'FIXED_AMOUNT' | string;
    discountValue: string | number;
  }[];
}

export interface FreeTrialInfo {
  name: string;
  freeTrialDuration: number;
}

export interface HeroOfferProps {
  coupons: PublicCoupon[];
  trial?: FreeTrialInfo | null;
  onScrollToOffers?: () => void;
  className?: string;
}

type SlideItem =
  | { key: string; kind: 'trial'; trial: FreeTrialInfo }
  | { key: string; kind: 'coupon'; coupon: PublicCoupon };

interface PopperParticle {
  id: number;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  rotate: number;
  shape: 'ribbon' | 'diamond' | 'dot';
  size: number;
  delay: number;
  tone: 'primary' | 'white' | 'mint';
}

const POPPER_PARTICLES: PopperParticle[] = [
  // Top-right corner popper burst
  { id: 1, startX: 88, startY: 8, dx: 26, dy: -28, rotate: 42, shape: 'ribbon', size: 10, delay: 0.04, tone: 'primary' },
  { id: 2, startX: 94, startY: 16, dx: 34, dy: -16, rotate: -28, shape: 'diamond', size: 8, delay: 0.08, tone: 'white' },
  { id: 3, startX: 82, startY: 4, dx: 18, dy: -34, rotate: 75, shape: 'dot', size: 5, delay: 0.12, tone: 'mint' },
  { id: 4, startX: 96, startY: 26, dx: 28, dy: -6, rotate: 110, shape: 'ribbon', size: 8, delay: 0.1, tone: 'primary' },
  // Top-left corner popper burst
  { id: 5, startX: 12, startY: 8, dx: -26, dy: -26, rotate: -48, shape: 'ribbon', size: 9, delay: 0.06, tone: 'primary' },
  { id: 6, startX: 6, startY: 18, dx: -32, dy: -14, rotate: 30, shape: 'diamond', size: 7, delay: 0.11, tone: 'white' },
  { id: 7, startX: 18, startY: 4, dx: -16, dy: -32, rotate: -72, shape: 'dot', size: 5, delay: 0.14, tone: 'mint' },
  // Bottom-right subtle flare
  { id: 8, startX: 92, startY: 88, dx: 26, dy: 18, rotate: 35, shape: 'diamond', size: 7, delay: 0.16, tone: 'primary' },
  { id: 9, startX: 86, startY: 94, dx: 18, dy: 24, rotate: -40, shape: 'dot', size: 4, delay: 0.2, tone: 'white' },
];

const AMBIENT_SPARKLES = [
  { id: 'a1', left: '14%', top: '-14px', size: 10, delay: 0, duration: 2.8 },
  { id: 'a2', left: '84%', top: '-18px', size: 12, delay: 0.9, duration: 3.2 },
  { id: 'a3', left: '103%', top: '34%', size: 9, delay: 1.5, duration: 2.9 },
  { id: 'a4', left: '-3%', top: '62%', size: 8, delay: 0.5, duration: 3.4 },
];

export function HeroOffer({
  coupons,
  trial = null,
  onScrollToOffers,
  className = '',
}: HeroOfferProps) {
  const prefersReducedMotion = useReducedMotion();
  const slides: SlideItem[] = [
    ...(trial ? [{ key: 'free-trial', kind: 'trial' as const, trial }] : []),
    ...coupons.map((coupon) => ({
      key: coupon.id,
      kind: 'coupon' as const,
      coupon,
    })),
  ];

  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (slides.length <= 1 || hovered) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % slides.length), 6500);
    return () => clearInterval(timer);
  }, [slides.length, hovered]);

  const slide = slides[index % slides.length];
  if (!slide) return null;

  const beamColor = 'var(--accent)';
  const beamSecondary = 'color-mix(in oklab, var(--accent) 60%, white)';
  const beamSoft = 'color-mix(in oklab, var(--accent) 36%, transparent)';
  const beamAura = 'color-mix(in oklab, var(--accent) 24%, transparent)';

  const scrollToOffers = () => {
    if (onScrollToOffers) {
      onScrollToOffers();
      return;
    }
    document.getElementById('offers')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`relative w-full overflow-visible ${className}`}
    >
      {/* 1. Volumetric Overhead Light Beam Cone Falling Beyond the Card */}
      <motion.div
        aria-hidden="true"
        animate={
          prefersReducedMotion
            ? undefined
            : {
                opacity: hovered ? [0.75, 1, 0.75] : [0.45, 0.85, 0.45],
                scaleX: [0.95, 1.05, 0.95],
              }
        }
        transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -top-16 left-1/2 h-24 w-[92%] -translate-x-1/2 blur-2xl"
        style={{
          background: `conic-gradient(from 180deg at 50% 0%, transparent 130deg, ${beamSoft} 180deg, transparent 230deg)`,
        }}
      />

      {/* 2. Soft Outer Perimeter Aura Bleeding Beyond Card Edges */}
      <motion.div
        aria-hidden="true"
        animate={
          prefersReducedMotion
            ? undefined
            : { opacity: hovered ? 0.95 : [0.45, 0.75, 0.45] }
        }
        transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -inset-2 rounded-[26px] blur-xl"
        style={{
          background: `radial-gradient(80% 70% at 50% 50%, ${beamAura} 0%, transparent 72%)`,
        }}
      />

      {/* 3. Celebratory Popper Confetti & Sparkles Bursting Beyond Card Corners on Every Slide */}
      {!prefersReducedMotion && (
        <div
          key={`popper-${slide.key}`}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 overflow-visible"
        >
          {POPPER_PARTICLES.map((p) => {
            const color =
              p.tone === 'white'
                ? '#ffffff'
                : p.tone === 'mint'
                ? beamSecondary
                : beamColor;

            return (
              <motion.span
                key={p.id}
                initial={{
                  x: 0,
                  y: 0,
                  opacity: 0,
                  scale: 0.3,
                  rotate: 0,
                }}
                animate={{
                  x: [0, p.dx, p.dx + (p.dx > 0 ? 6 : -6)],
                  y: [0, p.dy, p.dy + 12],
                  opacity: [0, 1, 0],
                  scale: [0.3, 1.1, 0.6],
                  rotate: [0, p.rotate, p.rotate * 1.4],
                }}
                transition={{
                  duration: 1.9,
                  delay: p.delay,
                  repeat: Infinity,
                  repeatDelay: 2.3,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${p.startX}%`, top: `${p.startY}%` }}
              >
                {p.shape === 'ribbon' && (
                  <span
                    className="block rounded-full"
                    style={{
                      width: `${p.size}px`,
                      height: '3.5px',
                      backgroundColor: color,
                      boxShadow: `0 0 8px ${color}`,
                    }}
                  />
                )}
                {p.shape === 'diamond' && (
                  <svg
                    width={p.size}
                    height={p.size}
                    viewBox="0 0 12 12"
                    fill={color}
                    style={{ filter: `drop-shadow(0 0 5px ${color})` }}
                  >
                    <path d="M6 0L7.6 4.4L12 6L7.6 7.6L6 12L4.4 7.6L0 6L4.4 4.4Z" />
                  </svg>
                )}
                {p.shape === 'dot' && (
                  <span
                    className="block rounded-full"
                    style={{
                      width: `${p.size}px`,
                      height: `${p.size}px`,
                      backgroundColor: color,
                      boxShadow: `0 0 8px ${color}`,
                    }}
                  />
                )}
              </motion.span>
            );
          })}

          {/* Gentle Ambient Twinkling Stars Just Outside Card Edges */}
          {AMBIENT_SPARKLES.map((s) => (
            <motion.svg
              key={s.id}
              width={s.size}
              height={s.size}
              viewBox="0 0 16 16"
              fill={beamSecondary}
              animate={{
                opacity: [0.15, 0.95, 0.15],
                scale: [0.75, 1.2, 0.75],
                rotate: [0, 25, 0],
              }}
              transition={{
                duration: s.duration,
                delay: s.delay,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{
                left: s.left,
                top: s.top,
                filter: `drop-shadow(0 0 6px ${beamColor})`,
              }}
            >
              <path d="M8 0L9.8 6.2L16 8L9.8 9.8L8 16L6.2 9.8L0 8L6.2 6.2Z" />
            </motion.svg>
          ))}
        </div>
      )}

      <AnimatePresence mode="wait">
        <motion.aside
          key={slide.key}
          initial={{ opacity: 0, x: 48, scale: 0.97 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: -48, scale: 0.97 }}
          whileHover={prefersReducedMotion ? undefined : { y: -3, scale: 1.015 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          onClick={scrollToOffers}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              scrollToOffers();
            }
          }}
          className="group relative z-10 flex w-full cursor-pointer flex-col gap-1.5 overflow-hidden rounded-2xl border border-white/15 bg-white/[0.06] p-4 backdrop-blur-md transition-colors duration-300 hover:border-white/30 hover:bg-white/[0.11] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          style={{
            boxShadow: hovered
              ? `inset 0 1px 0 0 rgba(255, 255, 255, 0.32), 0 22px 48px -12px rgba(0, 0, 0, 0.55), 0 0 28px -8px ${beamSoft}`
              : 'inset 0 1px 0 0 rgba(255, 255, 255, 0.24), 0 18px 40px -14px rgba(0, 0, 0, 0.5)',
          }}
        >
          {/* Orbiting Conic Border Beam (Masked strictly to the 1.5px card perimeter) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl p-[1.5px]"
            style={{
              WebkitMask:
                'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
              WebkitMaskComposite: 'xor',
              maskComposite: 'exclude',
            }}
          >
            <motion.div
              animate={prefersReducedMotion ? undefined : { rotate: 360 }}
              transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
              className="absolute left-1/2 top-1/2 aspect-square w-[220%] -translate-x-1/2 -translate-y-1/2"
              style={{
                background: `conic-gradient(from 0deg, transparent 0deg, transparent 255deg, ${beamColor} 310deg, #ffffff 340deg, transparent 360deg)`,
              }}
            />
          </div>

          {/* Diagonal Falling Light Beam sweeping across the frosted glass */}
          {!prefersReducedMotion && (
            <motion.span
              aria-hidden="true"
              initial={{ x: '-140%', opacity: 0 }}
              animate={{
                x: ['-140%', '220%'],
                opacity: [0, 0.95, 0.95, 0],
              }}
              transition={{
                duration: 2,
                repeat: Infinity,
                repeatDelay: 2.2,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="pointer-events-none absolute inset-y-0 left-0 w-24 -skew-x-18"
              style={{
                background: `linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.18) 45%, ${beamSoft} 62%, transparent 100%)`,
              }}
            />
          )}

          {/* Top Edge Shimmer Line */}
          <motion.span
            aria-hidden="true"
            animate={
              prefersReducedMotion
                ? undefined
                : { opacity: [0.45, 1, 0.45], x: ['-18%', '18%', '-18%'] }
            }
            transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute inset-x-8 top-0 h-[1.5px]"
            style={{
              background: `linear-gradient(90deg, transparent 0%, ${beamColor} 50%, transparent 100%)`,
            }}
          />

          {/* Soft Translucent Corner Glow */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-8 size-32 rounded-full opacity-75 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
            style={{
              background: `radial-gradient(circle, ${beamSoft} 0%, transparent 70%)`,
            }}
          />

          {slide.kind === 'trial' ? (
            <>
              <h3 className="relative inline-flex w-fit items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-sm font-semibold leading-snug text-white/95">
                <Sparkles className="size-4 shrink-0 text-accent" /> Free trial offer
              </h3>
              <p className="relative text-xs leading-relaxed text-white/80">
                Full access to every premium feature for {slide.trial.freeTrialDuration} days on your first signup as a turf owner — no commitment.
              </p>
              <span className="relative mt-0.5 text-[11px] font-medium text-white/70">
                No payment needed
              </span>
            </>
          ) : (
            <>
              <motion.h3
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15, duration: 0.5 }}
                className="relative inline-flex w-fit items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-sm font-semibold leading-snug text-white/95"
              >
                <Sparkles className="size-4 shrink-0 text-accent" />
                {slide.coupon.name}
              </motion.h3>
              {slide.coupon.description && (
                <motion.p
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25, duration: 0.5 }}
                  className="font-bengali relative text-xs leading-relaxed text-white/80"
                >
                  {slide.coupon.description}
                </motion.p>
              )}
            </>
          )}
        </motion.aside>
      </AnimatePresence>
    </div>
  );
}

export default HeroOffer;