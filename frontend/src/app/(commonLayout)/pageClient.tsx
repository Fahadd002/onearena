"use client";

import { Suspense, useEffect, useState } from "react";

import { Faq } from "@/components/landing/faq";
import { Hero } from "@/components/landing/hero";
import { LandingSection } from "@/components/landing/LandingSection";
import { Offers } from "@/components/landing/offers";
import { HomePageSkeleton } from "@/components/landing/HomePageSkeleton";
import { OwnerCta } from "@/components/landing/owner-cta";
import { Testimonials } from "@/components/landing/testimonials";
import { WhyChooseUs } from "@/components/landing/why-choose-us";
import { ContactUsSection } from "@/components/landing/contuct-us";
import { TurfList } from "@/components/turfs/TurfList";
import { ArrowUp } from "lucide-react";

export default function HomePageClient() {
  const [showScrollTop, setShowScrollTop] = useState(false);
  const whatsappNumber = "8801847418502";

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 400);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openWhatsApp = () => {
    const message = encodeURIComponent("Hi! I have a query about TrufBook.");
    const url = `https://wa.me/${whatsappNumber.replace(/[^0-9]/g, "")}?text=${message}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="bg-background min-h-screen overflow-x-clip">
      <Suspense fallback={<HomePageSkeleton />}>
        <main className="flex flex-col">
          <div id="turfs">
            <Hero />
            <div className="relative pb-8 pt-0 sm:pb-10">
              <TurfList />
            </div>
          </div>
          <LandingSection id="offers" label="Offers" divider>
            <Offers />
          </LandingSection>
          <LandingSection id="why-choose-us" label="Why choose TrufBook" divider>
            <WhyChooseUs />
            <OwnerCta />
          </LandingSection>
          <LandingSection id="testimonials" label="Player testimonials">
            <Testimonials />
          </LandingSection>
          <LandingSection id="faq" label="Frequently asked questions">
            <Faq />
          </LandingSection>
          <LandingSection id="contact" label="Contact us" divider>
            <ContactUsSection />
          </LandingSection>
        </main>
      </Suspense>

      <div className="fixed bottom-4 right-4 z-[50] flex flex-col items-center gap-2 sm:bottom-6 sm:right-6">
        {showScrollTop && (
          <button
            onClick={scrollToTop}
            aria-label="Scroll to top"
            className="flex h-12 w-12 items-center justify-center rounded-full text-foreground transition-all hover:bg-foreground/5 animate-bounce"
          >
            <ArrowUp className="size-5" />
          </button>
        )}
        <button
          onClick={openWhatsApp}
          aria-label="Chat on WhatsApp"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition-transform hover:scale-105"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="currentColor"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
          </svg>
        </button>
      </div>
    </div>
  );
}
