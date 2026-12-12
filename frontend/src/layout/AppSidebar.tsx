"use client";

import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  CalendarCheck,
  CalendarPlus,
  ChevronDown,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileText,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  Layers,
  ListChecks,
  LogOut,
  Map,
  Package,
  Palette,
  Settings,
  ShieldCheck,
  Star,
  Tag,
  UserRound,
  Users,
  Wallet,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { useSidebar } from "../context/SidebarContext";
import { useAuth } from '@/context/AuthContext';
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { logout } from "@/services/auth.services";
import { getDefaultDashboardRoute, UserRole } from "@/lib/authUtils";
import { motion } from "framer-motion";

type NavItem = {
  name: string;
  icon: LucideIcon;
  path?: string;
  paths?: Partial<Record<UserRole, string>>;
  subItems?: { name: string; path: string; pro?: boolean; new?: boolean; permission?: string; icon?: LucideIcon }[];
  roles?: UserRole[];
};

const navItems: NavItem[] = [
  {
    icon: LayoutDashboard,
    name: "Dashboard",
    paths: {
      USER: "/user/dashboard",
      ADMIN: "/admin/dashboard",
      SUPER_ADMIN: "/super-admin/dashboard",
      MANAGER: "/manager/dashboard",
    },
    roles: ["USER", "ADMIN", "SUPER_ADMIN", "MANAGER"],
  },
  { icon: UserRound, name: "My Profile", path: "/my-profile" },

  { name: "Bookings", icon: CalendarCheck, path: "/user/dashboard/bookings", roles: ["USER"] },
  { name: "Reviews", icon: Star, path: "/user/dashboard/reviews", roles: ["USER"] },

  {
    name: "Configuration",
    icon: Settings,
    subItems: [
      { name: "Time Setup", path: "/admin/dashboard/time-setup", icon: Clock },
      { name: "Pricing & Slot", path: "/admin/dashboard/pricing-and-slots-setup", icon: CreditCard },
      { name: "Content Studio", path: "/admin/dashboard/content-studio", icon: Palette },
      { name: "My Subscription", path: "/admin/dashboard/my-subscription", icon: Layers },
    ],
    roles: ["ADMIN"],
  },
  {
    name: "Management",
    icon: ClipboardCheck,
    subItems: [
      { name: "My Turf", path: "/admin/dashboard/turfs", icon: Map },
      { name: "Booking List", path: "/admin/dashboard/bookings", icon: ListChecks },
      { name: "Book Slot", path: "/admin/dashboard/book-slot", icon: CalendarPlus },
      { name: "Review", path: "/admin/dashboard/reviews", icon: Star },
      { name: "Manager", path: "/admin/dashboard/managers", icon: Users },
    ],
    roles: ["ADMIN"],
  },
  {
    name: "Finance",
    icon: Wallet,
    subItems: [
      { name: "Account Setup", path: "/admin/dashboard/setup-account", icon: Landmark },
      { name: "Invoice", path: "/admin/dashboard/invoices", icon: FileText },
      { name: "Ledger", path: "/admin/dashboard/user-ledger", icon: Wallet },
    ],
    roles: ["ADMIN"],
  },
  {
    name: "Configuration",
    icon: Settings,
    subItems: [
      { name: "Subscription Plan", path: "/super-admin/dashboard/subscription-setup", icon: Package },
      { name: "Offer And Coupon", path: "/super-admin/dashboard/offers", icon: Tag },
      { name: "Category", path: "/super-admin/dashboard/categories", icon: LayoutGrid },
      { name: "Facility", path: "/super-admin/dashboard/facilities", icon: Wrench },
    ],
    roles: ["SUPER_ADMIN"],
  },
  {
    name: "Management",
    icon: ClipboardCheck,
    subItems: [
      { name: "Subscription", path: "/super-admin/dashboard/subscriptions-management", icon: Layers },
      { name: "Subscription Log", path: "/super-admin/dashboard/subscription-logs", icon: FileText },
      { name: "Application", path: "/super-admin/dashboard/owner-applications", icon: Building2 },
      { name: "All Turf", path: "/super-admin/dashboard/turfs", icon: Map },
      { name: "User", path: "/super-admin/dashboard/users", icon: Users },
    ],
    roles: ["SUPER_ADMIN"],
  },
  {
    name: "Finance",
    icon: Wallet,
    subItems: [
      { name: "Account Setup", path: "/super-admin/dashboard/setup-account", icon: Landmark },
      { name: "Ledger", path: "/super-admin/dashboard/admin-ledger", icon: Wallet },
    ],
    roles: ["SUPER_ADMIN"],
  },
  {
    name: "Manager access",
    icon: ShieldCheck,
    subItems: [
      { name: "Turf management", path: "/manager/dashboard/turfs", permission: "TURF_MANAGE", icon: Map },
      { name: "Slot management", path: "/manager/dashboard/slots", permission: "SLOT_MANAGE", icon: Clock },
      { name: "Booking", path: "/manager/dashboard/bookings", permission: "BOOKING_MANAGE", icon: CalendarCheck },
      { name: "Book Slot", path: "/admin/dashboard/book-slot", permission: "BOOKING_MANAGE", icon: CalendarPlus },
      { name: "Review", path: "/manager/dashboard/reviews", permission: "REVIEW_MANAGE", icon: Star },
    ],
    roles: ["MANAGER"],
  },
];

const othersItems: NavItem[] = [];
const NO_MANAGER_PERMISSIONS: string[] = [];

const filterByRole = (items: NavItem[], role?: UserRole, permissions: string[] = []) => {
  if (!role) return [];
  return items.filter((item) => {
    if (item.roles && !item.roles.includes(role)) return false;
    if (role === "MANAGER" && item.subItems) {
      return item.subItems.some((subItem) => subItem.permission && permissions.includes(subItem.permission));
    }
    return true;
  });
};

// Branched navbar geometry (mirrors the BranchedMenu tree-connector concept).
const BRANCH = { rowHeight: 38, indent: 34, trunk: 12, radius: 8, lineWidth: 1.5, pad: 4 } as const;
const branchRowY = (k: number) => BRANCH.pad + k * BRANCH.rowHeight + BRANCH.rowHeight / 2;
const branchEndX = BRANCH.indent - 8;
const branchBodyHeight = (count: number) => BRANCH.pad * 2 + count * BRANCH.rowHeight;
const branchPath = (k: number) =>
  `M ${BRANCH.trunk} ${branchRowY(k) - BRANCH.radius} A ${BRANCH.radius} ${BRANCH.radius} 0 0 0 ${BRANCH.trunk + BRANCH.radius} ${branchRowY(k)} H ${branchEndX}`;
const reachPath = (k: number) =>
  `M ${BRANCH.trunk} 0 V ${branchRowY(k) - BRANCH.radius} A ${BRANCH.radius} ${BRANCH.radius} 0 0 0 ${BRANCH.trunk + BRANCH.radius} ${branchRowY(k)} H ${branchEndX}`;
const branchLength = (k: number) =>
  branchRowY(k) - BRANCH.radius + (Math.PI * BRANCH.radius) / 2 + (branchEndX - BRANCH.trunk - BRANCH.radius);

const AppSidebar: React.FC = () => {
  const { isExpanded, isMobileOpen, isHovered, setIsHovered, toggleMobileSidebar } = useSidebar();
  const pathname = usePathname();
  const router = useRouter();
  const { session } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const role = session?.user?.role as UserRole | undefined;

  const permissions = session?.user?.managerPermissions ?? NO_MANAGER_PERMISSIONS;
  const mainNavItems = useMemo(() => filterByRole(navItems, role, permissions), [role, permissions]);
  const otherNavItems = useMemo(() => filterByRole(othersItems, role), [role]);

  const [openSubmenu, setOpenSubmenu] = useState<{ type: "main" | "others"; index: number } | null>(null);
  const [subMenuHeight, setSubMenuHeight] = useState<Record<string, number>>({});
  const subMenuRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const getNavPath = useCallback(
    (nav: NavItem) => {
      if (nav.paths && role) return nav.paths[role];
      return nav.path;
    },
    [role]
  );

  const isActive = useCallback(
    (path: string) => pathname === path || pathname.startsWith(path + "/"),
    [pathname]
  );

  const handleSubmenuToggle = (index: number, menuType: "main" | "others") => {
    setOpenSubmenu((prev) =>
      prev && prev.type === menuType && prev.index === index ? null : { type: menuType, index }
    );
  };

  const collapsed = !isExpanded && !isHovered && !isMobileOpen;

  const rowClass = "group flex w-full items-center gap-1 rounded-lg pr-2 text-left text-base";
  const pillClass = (active: boolean) =>
    `flex items-center gap-2.5 rounded-md border-l-2 border-transparent px-2 py-1 transition-colors ${active
      ? "border-primary font-semibold text-primary"
      : "text-sidebar-foreground/70 group-hover:bg-sidebar-foreground/5 group-hover:text-sidebar-foreground"
    }`;

  const renderMenuItems = (items: NavItem[], menuType: "main" | "others") => (
    <ul className="flex flex-col gap-1">
      {items.map((nav, index) => {
        const navPath = getNavPath(nav);
        const submenuKey = `${menuType}-${index}`;
        const submenuOpen = openSubmenu?.type === menuType && openSubmenu?.index === index;
        const kids = nav.subItems
          ? nav.subItems.filter(
            (subItem) => role !== "MANAGER" || !subItem.permission || permissions.includes(subItem.permission)
          )
          : [];
        const parentActive = nav.subItems ? kids.some((kid) => isActive(kid.path)) : false;

        return (
          <li key={`${menuType}-${nav.name}-${index}`} className="flex flex-col">
            {nav.subItems ? (
              <button
                type="button"
                onClick={() => handleSubmenuToggle(index, menuType)}
                aria-expanded={submenuOpen}
                className={`${rowClass} ${collapsed ? "lg:justify-center" : ""}`}
                style={{ height: BRANCH.rowHeight }}
              >
                <span className={pillClass(parentActive)}>
                  <nav.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  {!collapsed && <span className="truncate">{nav.name}</span>}
                </span>
                {!collapsed && (
                  <ChevronDown
                    className={`ml-auto h-4 w-4 shrink-0 transition-transform duration-200 ${submenuOpen ? "rotate-180 text-primary" : "text-sidebar-foreground/60"
                      }`}
                  />
                )}
              </button>
            ) : (
              navPath && (
                <Link
                  href={navPath}
                  onClick={() => isMobileOpen && toggleMobileSidebar()}
                  className={`${rowClass} ${collapsed ? "lg:justify-center" : ""}`}
                  style={{ height: BRANCH.rowHeight }}
                >
                  <span className={pillClass(isActive(navPath))}>
                    <nav.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                    {!collapsed && <span className="truncate">{nav.name}</span>}
                  </span>
                </Link>
              )
            )}

            {nav.subItems && !collapsed && (
              <div
                ref={(el) => {
                  subMenuRefs.current[submenuKey] = el;
                }}
                className="overflow-hidden transition-all duration-300"
                style={{ height: submenuOpen ? `${subMenuHeight[submenuKey] || 0}px` : "0px" }}
              >
                <div
                  className="relative"
                  style={{ height: branchBodyHeight(kids.length), paddingTop: BRANCH.pad }}
                >
                  <svg
                    className="pointer-events-none absolute left-0 top-0 overflow-visible opacity-100"
                    width={BRANCH.indent}
                    height={branchBodyHeight(kids.length)}
                    aria-hidden="true"
                  >
                    <path
                      d={`M ${BRANCH.trunk} 0 V ${branchRowY(kids.length - 1) - BRANCH.radius}`}
                      className="fill-none stroke-current text-sidebar-foreground/25"
                      strokeWidth={BRANCH.lineWidth}
                      strokeLinecap="round"
                    />
                    {kids.map((kid, k) => (
                      <path
                        key={`branch-${kid.path}`}
                        d={branchPath(k)}
                        className="fill-none stroke-current text-sidebar-foreground/25"
                        strokeWidth={BRANCH.lineWidth}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
                    {kids.map((kid, k) => (
                      <path
                        key={`reach-${kid.path}`}
                        d={reachPath(k)}
                        className="fill-none stroke-current text-primary transition-[stroke-dashoffset] duration-500 ease-out motion-reduce:transition-none"
                        strokeWidth={BRANCH.lineWidth}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{
                          strokeDasharray: branchLength(k),
                          strokeDashoffset: isActive(kid.path) ? 0 : branchLength(k),
                        }}
                      />
                    ))}
                  </svg>

                  {kids.map((kid) => (
                    <Link
                      key={kid.path}
                      href={kid.path}
                      onClick={() => isMobileOpen && toggleMobileSidebar()}
                      className="group flex w-full items-center gap-1 pr-2 text-left text-sm"
                      style={{ height: BRANCH.rowHeight, paddingLeft: BRANCH.indent }}
                    >
                      <span className={pillClass(isActive(kid.path))}>
                        {kid.icon ? (
                          <kid.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60" />
                        )}
                        <span className="truncate">{kid.name}</span>
                      </span>

                      <span className="ml-auto flex items-center gap-1">
                        {kid.new && (
                          <span
                            className={`${isActive(kid.path) ? "menu-dropdown-badge-active" : "menu-dropdown-badge-inactive"} menu-dropdown-badge`}
                          >
                            new
                          </span>
                        )}

                        {kid.pro && (
                          <span
                            className={`${isActive(kid.path) ? "menu-dropdown-badge-active" : "menu-dropdown-badge-inactive"} menu-dropdown-badge`}
                          >
                            pro
                          </span>
                        )}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );

  useEffect(() => {
    let submenuMatched = false;
    let matchedSubmenu: { type: "main" | "others"; index: number } | null = null;

    ["main", "others"].forEach((menuType) => {
      const items = menuType === "main" ? mainNavItems : otherNavItems;

      items.forEach((nav, index) => {
        if (nav.subItems) {
          nav.subItems.forEach((subItem) => {
            if (isActive(subItem.path)) {
              matchedSubmenu = { type: menuType as "main" | "others", index };
              submenuMatched = true;
            }
          });
        }
      });
    });

    setOpenSubmenu((current) => {
      if (!submenuMatched) return current === null ? current : null;
      if (
        matchedSubmenu &&
        current?.type === matchedSubmenu.type &&
        current.index === matchedSubmenu.index
      ) {
        return current;
      }
      return matchedSubmenu;
    });
  }, [pathname, isActive, mainNavItems, otherNavItems]);

  useEffect(() => {
    if (openSubmenu !== null) {
      const key = `${openSubmenu.type}-${openSubmenu.index}`;
      const element = subMenuRefs.current[key];

      if (element) {
        setSubMenuHeight((prevHeights) => ({
          ...prevHeights,
          [key]: element.scrollHeight,
        }));
      }
    }
  }, [openSubmenu]);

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
      toggleMobileSidebar();
    }
  };

  const getInitials = (name: string) =>
    name
      .split(" ")
      .map((word) => word[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);

  return (
    <>
      <aside
        className={`fixed left-0 top-0 z-[60] flex h-screen flex-col overflow-y-auto overflow-x-hidden border-r border-sidebar-border bg-sidebar px-5 text-sidebar-foreground transition-all duration-300 ease-in-out lg:mt-0 ${isExpanded || isMobileOpen ? "w-[240px]" : isHovered ? "w-[240px]" : "w-[240px] lg:w-[90px]"} ${isMobileOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}
        onMouseEnter={() => !isExpanded && setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div className={`flex h-16 items-center justify-between gap-2 ${!isExpanded && !isHovered ? "lg:justify-center" : "lg:justify-start"}`}>
          <Link href="/" aria-label="TrufBook home" className="relative flex items-center gap-3 text-sidebar-foreground">
            <img
              src="/assets/brand.png"
              alt="TrufBook"
              className="h-9 w-auto shrink-0"
            />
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

          <button
            type="button"
            onClick={toggleMobileSidebar}
            aria-label="Close sidebar"
            className="grid size-9 shrink-0 place-items-center rounded-full border border-sidebar-border text-sidebar-foreground transition-colors hover:bg-primary/10 hover:text-primary lg:hidden"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="no-scrollbar flex flex-1 flex-col overflow-y-auto duration-300 ease-linear">
          <nav className="mb-6">
            <div className="flex flex-col gap-4">
              <div>
                <h2 className={`mb-4 flex text-xs uppercase leading-[20px] text-sidebar-foreground/70 ${!isExpanded && !isHovered ? "lg:justify-center" : "justify-start"}`}>
                  {isExpanded || isHovered || isMobileOpen ? "Menu" : "..."}
                </h2>

                {renderMenuItems(mainNavItems, "main")}
              </div>
            </div>
          </nav>
        </div>

        {session && (
          <div className="mt-auto border-t border-sidebar-border pt-4 lg:hidden">
            <Link
              href={getDefaultDashboardRoute(session.user.role as UserRole)}
              onClick={toggleMobileSidebar}
              className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-primary/10"
            >
              <Avatar className="h-9 w-9 shrink-0">
                <AvatarFallback className="bg-gradient-to-br from-primary to-primary-glow text-[10px] font-bold text-primary-foreground">
                  {getInitials(session.user.name)}
                </AvatarFallback>
              </Avatar>

              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-sidebar-foreground">{session.user.name}</span>
                <span className="block truncate text-xs text-sidebar-foreground/70">{session.user.email}</span>
              </span>

              <LayoutDashboard className="h-4 w-4 shrink-0 text-sidebar-foreground/70" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {isLoggingOut ? "Logging out..." : "Logout"}
            </button>
          </div>
        )}
      </aside>
    </>
  );
};

export default AppSidebar;
