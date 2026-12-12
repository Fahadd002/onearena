"use client";

import Link from "next/link";
import {
  Building2,
  HelpCircle,
  Image as ImageIcon,
  Info,
  LayoutDashboard,
  LogOut,
  Newspaper,
  Share2,
  Star,
  User,
  UserPlus,
} from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ThemeToggleButton } from "@/components/common/ThemeToggleButton";
import { logout } from "@/services/auth.services";
import { getDefaultDashboardRoute, UserRole } from "@/lib/authUtils";
import { useAuth } from '@/context/AuthContext';
import { getFileUrl } from "@/lib/utils";
import { NAVBAR_HEIGHT } from "@/lib/turfs/constants";

const SECTION_META: Record<string, { label: string; icon: typeof Info }> = {
  about: { label: "About", icon: Info },
  venues: { label: "Venues", icon: Building2 },
  reviews: { label: "Reviews", icon: Star },
  gallery: { label: "Gallery", icon: ImageIcon },
  stories: { label: "Stories", icon: Newspaper },
  faq: { label: "FAQ", icon: HelpCircle },
  social: { label: "Social", icon: Share2 },
};

/* The page renders its sections as `section-<key>`; the header discovers
   whichever ones exist so it never needs the page's data. */
const readSectionKeys = () =>
  Object.keys(SECTION_META).filter((key) =>
    document.getElementById(`section-${key}`),
  );

export function OwnerLandingHeader() {
  const router = useRouter();
  const { session, loading } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [sectionKeys, setSectionKeys] = useState<string[]>([]);
  const [activeSection, setActiveSection] = useState<string | null>(null);

  useEffect(() => {
    let frame = 0;

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        setScrolled(window.scrollY > NAVBAR_HEIGHT);
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    onScroll();

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    let frame = 0;

    const sync = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const keys = readSectionKeys();
        setSectionKeys((prev) =>
          prev.join(",") === keys.join(",") ? prev : keys,
        );

        const y = window.scrollY + NAVBAR_HEIGHT + 10;
        let active: string | null = null;
        for (const key of keys) {
          const el = document.getElementById(`section-${key}`);
          if (el && el.offsetTop <= y) active = key;
        }
        setActiveSection(active ?? keys[0] ?? null);
      });
    };

    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", sync, { passive: true });
    sync();

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", sync);
    };
  }, []);

  const scrollToSection = (key: string) => {
    const el = document.getElementById(`section-${key}`);
    if (!el) return;
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.scrollY - NAVBAR_HEIGHT,
      behavior: "smooth",
    });
  };

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      const success = await logout();
      if (success) {
        router.push("/login");
        window.location.reload();
      }
    } catch (error) {
      console.error("Logout failed:", error);
    } finally {
      setIsLoggingOut(false);
      setUserOpen(false);
    }
  };

  const getInitials = (name: string) => {
    const initials = name
      .trim()
      .split(/\s+/)
      .map((word) => word[0] ?? "")
      .join("")
      .toUpperCase()
      .slice(0, 2);

    return initials || "?";
  };

  const avatarUrl = getFileUrl(session?.user.image);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-[60] will-change-transform transition-[translate,background-color,border-color] duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] ${
        scrolled
          ? "bg-background/95 backdrop-blur-xl border-b border-border"
          : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 w-full max-w-screen-2xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="relative flex items-center gap-2">
          <img src="/assets/brand.png" alt="TrufBook" className="h-9 w-auto" />
          <span className="absolute top-[2px] -right-5 block">
            <span className="relative flex items-center justify-center">
              <motion.span
                className="absolute inset-0 block rotate-45 rounded-sm bg-amber-400 pointer-events-none"
                initial={{ scale: 1, opacity: 0.55 }}
                animate={{ scale: 2.2, opacity: 0 }}
                transition={{
                  duration: 1.6,
                  repeat: Infinity,
                  repeatDelay: 0.4,
                  ease: "easeOut",
                }}
              />
              <span className="relative rotate-45 whitespace-nowrap px-1 py-0.5 bg-gradient-to-br from-amber-300 to-amber-500 shadow-lg shadow-amber-500/40 rounded-sm">
                <span className="block text-[10px] font-bold uppercase tracking-wide text-white drop-shadow-sm leading-none">
                  Beta
                </span>
              </span>
            </span>
          </span>
        </Link>

        {sectionKeys.length > 0 && (
          <nav className="hidden md:flex items-center gap-1 rounded-full border border-border/60 bg-background/80 backdrop-blur-xl">
            {sectionKeys.map((key) => {
              const { label, icon: Icon } = SECTION_META[key];
              const active = activeSection === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => scrollToSection(key)}
                  className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all ${active
                    ? "bg-background text-primary"
                    : "text-foreground hover:bg-accent/10 hover:text-primary"
                    }`}
                >
                  <Icon
                    className={`size-3.5 transition-opacity ${active ? "opacity-100" : "opacity-60"
                      }`}
                  />
                  {label}
                </button>
              );
            })}
          </nav>
        )}

        <div className="flex items-center gap-2">
          <ThemeToggleButton className="rounded-full border border-border bg-background/80 text-foreground backdrop-blur-xl transition-all hover:bg-accent/10" />
          {!loading && !session ? (
            <>
              <Link href="/login">
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-full border border-border bg-background/80 text-foreground backdrop-blur-xl transition-all hover:bg-accent/10"
                >
                  <User className="size-4" />
                  <span>Sign in</span>
                </Button>
              </Link>
              <Link href="/signup">
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-full border border-border bg-background/80 text-foreground backdrop-blur-xl transition-all hover:bg-accent/10"
                >
                  <UserPlus className="size-4" />
                  <span>Sign Up</span>
                </Button>
              </Link>
            </>
          ) : session ? (
            <Popover open={userOpen} onOpenChange={setUserOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  className="h-9 gap-2 rounded-full border border-border bg-background/80 p-0 sm:pl-0 sm:pr-3 backdrop-blur-xl transition-all hover:bg-accent/10"
                >
                  <Avatar className="h-8.5 w-8.5">
                    {avatarUrl && (
                      <AvatarImage src={avatarUrl} alt={session.user.name} />
                    )}
                    <AvatarFallback
                      delayMs={avatarUrl ? 300 : 0}
                      className="bg-gradient-to-br from-primary to-primary-glow text-primary-foreground text-[10px] font-bold"
                    >
                      {getInitials(session.user.name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:block text-sm font-medium">
                    {session.user.name}
                  </span>
                </Button>
              </PopoverTrigger>

              <PopoverContent
                align="end"
                sideOffset={12}
                className="z-[70] w-[17rem] rounded-2xl border border-border bg-popover p-3"
              >
                <div className="flex items-center gap-2 border-b border-border pb-3">
                  <Avatar className="size-8 w-8">
                    {avatarUrl && (
                      <AvatarImage src={avatarUrl} alt={session.user.name} />
                    )}
                    <AvatarFallback
                      delayMs={avatarUrl ? 300 : 0}
                      className="bg-gradient-to-br from-primary to-primary-glow text-primary-foreground text-[10px] font-bold"
                    >
                      {getInitials(session.user.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {session.user.name}
                    </p>
                  </div>
                </div>
                <div className="mt-1.5 flex flex-col">
                  <Link
                    href={getDefaultDashboardRoute(session.user.role as UserRole)}
                    onClick={() => setUserOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground transition-colors hover:bg-primary/10"
                  >
                    <LayoutDashboard className="size-4 opacity-70" />
                    Dashboard
                  </Link>
                  <button
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                  >
                    <LogOut className="size-4 opacity-70" />
                    {isLoggingOut ? "Logging out..." : "Logout"}
                  </button>
                </div>
              </PopoverContent>
            </Popover>
          ) : null}
        </div>
      </div>

      {sectionKeys.length > 0 && (
        <nav className="flex gap-1 overflow-x-auto border-t border-border/60 px-4 py-1.5 [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden">
          {sectionKeys.map((key) => {
            const { label, icon: Icon } = SECTION_META[key];
            const active = activeSection === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => scrollToSection(key)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${active
                  ? "bg-primary/10 text-primary"
                  : "text-foreground hover:bg-accent/10"
                  }`}
              >
                <Icon className="size-3.5" />
                {label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
