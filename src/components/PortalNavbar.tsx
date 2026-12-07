"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { useClerk, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { LayoutDashboard, LogOut, Menu, X } from "lucide-react";

import ProfileDropdown, { type Account, type ProfileMenuItem } from "@/components/kokonutui/profile-dropdown";
import { useTheme } from "@/components/theme-provider";

export interface PortalNavLink {
  label: string;
  href: string;
  key: string;
}

export const PATIENT_NAV_LINKS: PortalNavLink[] = [
  { key: "home", label: "Home", href: "/" },
  { key: "dashboard", label: "Portal", href: "/dashboard" },
  { key: "book", label: "Book", href: "/book-appointment" },
  { key: "join", label: "Join Queue", href: "/join-queue" },
  { key: "waiting", label: "Waiting Room", href: "/digital-waiting-room" },
  { key: "profile", label: "Profile", href: "/profile" },
];

export const DOCTOR_NAV_LINKS: PortalNavLink[] = [
  { key: "hub", label: "Hub", href: "/doctor" },
  { key: "queue", label: "Live Queue", href: "/doctor/queue" },
  { key: "appointments", label: "Appointments", href: "/doctor/appointments" },
  { key: "history", label: "History", href: "/doctor/history" },
  { key: "analytics", label: "Analytics", href: "/doctor/analytics" },
  { key: "calendar", label: "Calendar", href: "/doctor/calendar" },
];

export const QUEUE_NAV_LINKS: PortalNavLink[] = [
  { key: "home", label: "Home", href: "/" },
  { key: "live", label: "Live Status", href: "/queue/live" },
  { key: "waiting", label: "Waiting Room", href: "/digital-waiting-room" },
  { key: "staff", label: "Staff Portal", href: "/queue/staff" },
];

export const ADMIN_NAV_LINKS: PortalNavLink[] = [
  { key: "overview", label: "Dashboard", href: "/admin" },
  { key: "hospitals", label: "Hospitals", href: "/admin/hospitals" },
  { key: "doctors", label: "Doctors", href: "/admin/doctors" },
];

interface PortalNavbarProps {
  links: PortalNavLink[];
  activeKey?: string;
  brandHref?: string;
  brandSub?: string;
  rightAction?: React.ReactNode;
  showProfile?: boolean;
  profileAccounts?: Account[];
  profileMenuItems?: ProfileMenuItem[];
  mobileExtra?: React.ReactNode;
}

export default function PortalNavbar({
  links,
  activeKey,
  brandHref = "/",
  brandSub,
  rightAction,
  showProfile = true,
  profileAccounts,
  profileMenuItems,
  mobileExtra,
}: PortalNavbarProps) {
  const { isLoaded, isSignedIn, user } = useUser();
  const { signOut } = useClerk();
  const router = useRouter();
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const layoutGroupId = useId();
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const role = user?.publicMetadata?.role as string | undefined;
  const dashboardHref = role === "admin" ? "/admin" : role === "doctor" ? "/doctor" : "/dashboard";

  const handleSignOut = useCallback(async () => {
    try {
      await signOut({ redirectUrl: "/" });
    } catch {
      router.push("/");
    }
  }, [router, signOut]);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      setScrolled(y >= 40);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  const closeDrawer = (restoreFocus = false) => {
    setDrawerOpen(false);
    if (restoreFocus) requestAnimationFrame(() => menuButtonRef.current?.focus());
  };

  const navLinkClass = (key: string) => {
    const active = activeKey === key;
    return [
      "relative flex min-h-10 items-center justify-center rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap",
      "transition-colors duration-200",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#607D6D] focus-visible:ring-offset-2",
      active
        ? isDark
          ? "text-[#17332A]"
          : "text-[#FAF8F5]"
        : isDark
          ? "text-zinc-300 hover:bg-white/8 hover:text-white"
          : "text-[#43564D] hover:bg-[#E8E2D8]/70 hover:text-[#13221C]",
    ].join(" ");
  };

  const resolvedAccounts: Account[] = profileAccounts ?? [
    {
      id: "current-user",
      name: user?.fullName || "MediQueue User",
      email: user?.primaryEmailAddress?.emailAddress || "user@mediqueue.org",
      initials: user?.firstName?.charAt(0) || "U",
      plan: role === "admin" ? "Admin" : role === "doctor" ? "Doctor" : "Patient Pass",
    },
  ];

  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-4">
        <div
          className={[
            "pointer-events-auto mx-auto flex items-center justify-between overflow-visible",
            "transition-[width,max-width,height,padding,background-color,border-color,border-radius,box-shadow,backdrop-filter] duration-[380ms] ease-out",
            scrolled
              ? isDark
                ? "h-14 w-[calc(100vw-1.5rem)] rounded-full border border-[#799487]/25 bg-[#13211E]/88 px-2.5 shadow-[0_14px_38px_rgba(0,0,0,0.28)] backdrop-blur-xl backdrop-saturate-150 min-[1081px]:w-fit"
                : "h-14 w-[calc(100vw-1.5rem)] rounded-full border border-[#273C33]/15 bg-[#F8F4EC]/88 px-2.5 shadow-[0_14px_38px_rgba(31,45,41,0.14)] backdrop-blur-xl backdrop-saturate-150 min-[1081px]:w-fit"
              : "h-[68px] w-full max-w-7xl px-1 sm:px-3",
          ].join(" ")}
        >
          {/* Left: MediQueue Pro Brand */}
          <Link
            href={brandHref}
            aria-label="MediQueue Pro"
            className="flex shrink-0 items-center gap-2.5 rounded-full px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#607D6D]"
          >
            <span
              className="flex size-8 items-center justify-center rounded-lg bg-[#314E43] text-base font-bold leading-none text-white shadow-sm"
              aria-hidden="true"
            >
              ✚
            </span>
            <span className={`whitespace-nowrap text-[15px] sm:text-[16px] font-semibold tracking-tight ${isDark ? "text-[#F6F3EB]" : "text-[#1E293B]"}`}>
              MediQueue{" "}
              {brandSub ? (
                <span className="font-serif italic font-normal text-[#0D7A64]">{brandSub}</span>
              ) : (
                "Pro"
              )}
            </span>
          </Link>

          {/* Center: Capsule Nav Pills */}
          <nav aria-label="Primary navigation" className="mx-3 hidden items-center gap-1 min-[1081px]:flex">
            {links.map((item) => {
              const active = activeKey === item.key;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={navLinkClass(item.key)}
                >
                  {active && (
                    <motion.span
                      layoutId={`portal-pill-${layoutGroupId}`}
                      transition={
                        reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }
                      }
                      className={`absolute inset-0 rounded-full shadow-sm ${isDark ? "bg-[#F4F1E9]" : "bg-[#1F2D29]"}`}
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right: Optional Action + Account / Auth */}
          <div className="hidden shrink-0 items-center gap-2 min-[1081px]:flex">
            {rightAction}

            {isLoaded && isSignedIn && user ? (
              <>
                {showProfile && (
                  <ProfileDropdown
                    accounts={resolvedAccounts}
                    items={profileMenuItems}
                    onSignOut={handleSignOut}
                  />
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Sign out"
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer ${isDark ? "border-white/15 bg-white/5 text-zinc-200 hover:border-red-900 hover:bg-red-950/50 hover:text-red-300" : "border-[#273C33]/15 bg-white/80 text-[#263A32] hover:border-red-200 hover:bg-red-50 hover:text-red-700"}`}
                >
                  <LogOut className="size-3.5" aria-hidden="true" />
                  <span>Logout</span>
                </button>
              </>
            ) : isLoaded ? (
              <Link
                href="/sign-in"
                className={`flex min-h-10 items-center rounded-full px-4 text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#607D6D] ${isDark ? "text-[#F4F1E9] hover:bg-white/8" : "text-[#263A32] hover:bg-[#E8E2D8]/70"}`}
              >
                Login
              </Link>
            ) : null}
          </div>

          {/* Mobile Action + Menu Button */}
          <div className="flex items-center gap-1.5 min-[1081px]:hidden">
            {rightAction}
            <button
              ref={menuButtonRef}
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
              className={`flex size-10 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#607D6D] ${isDark ? "text-zinc-100 hover:bg-white/10" : "text-[#263A32] hover:bg-[#E8E2D8]"}`}
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Mobile Drawer Backdrop */}
        <button
          type="button"
          aria-label="Close navigation menu"
          aria-hidden={!drawerOpen}
          tabIndex={drawerOpen ? 0 : -1}
          onClick={() => closeDrawer(true)}
          className={`pointer-events-auto fixed inset-0 z-[60] bg-[#07100C]/45 backdrop-blur-[2px] transition-opacity duration-300 min-[1081px]:hidden ${
            drawerOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        />

        {/* Mobile Slide-Over Drawer */}
        <aside
          aria-label="Mobile navigation"
          aria-hidden={!drawerOpen}
          inert={!drawerOpen}
          className={`pointer-events-auto fixed right-0 top-0 z-[70] flex h-dvh w-80 max-w-[88vw] flex-col border-l p-5 shadow-2xl transition-transform duration-300 ease-out min-[1081px]:hidden ${isDark ? "border-[#799487]/20 bg-[#101B18] text-zinc-100" : "border-[#273C33]/15 bg-[#F8F4EC] text-[#13221C]"} ${
            drawerOpen ? "translate-x-0" : "translate-x-full"
          }`}
        >
          <div className="mb-6 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#607D6D]">
                Navigation
              </p>
              <p className="mt-1 text-lg font-semibold">
                MediQueue {brandSub || "Pro"}
              </p>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              aria-label="Close navigation menu"
              onClick={() => closeDrawer(true)}
              className={`flex size-10 items-center justify-center rounded-full ${isDark ? "hover:bg-white/10" : "hover:bg-[#E8E2D8]"}`}
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Mobile primary navigation" className="flex flex-col gap-1.5">
            {links.map((item) => {
              const active = activeKey === item.key;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={() => closeDrawer()}
                  aria-current={active ? "page" : undefined}
                  className={`${navLinkClass(item.key)} justify-start px-4 text-sm ${
                    active ? (isDark ? "bg-[#F4F1E9]" : "bg-[#1F2D29]") : ""
                  }`}
                >
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {mobileExtra && <div className="mt-4">{mobileExtra}</div>}

          <div className={`mt-auto space-y-3 border-t pt-5 ${isDark ? "border-white/10" : "border-[#273C33]/12"}`}>
            {isLoaded && isSignedIn ? (
              <>
                <Link
                  href={dashboardHref}
                  onClick={() => closeDrawer()}
                  className="flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#314E43] px-4 text-sm font-semibold text-white"
                >
                  <LayoutDashboard className="size-4" aria-hidden="true" />
                  Dashboard
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className={`flex min-h-11 w-full items-center justify-center rounded-full border px-4 text-sm font-semibold ${isDark ? "border-white/15 hover:bg-white/8" : "border-[#273C33]/20 hover:bg-[#E8E2D8]"}`}
                >
                  Sign out
                </button>
              </>
            ) : isLoaded ? (
              <Link
                href="/sign-in"
                onClick={() => closeDrawer()}
                className={`flex min-h-11 items-center justify-center rounded-full border px-4 text-sm font-semibold ${isDark ? "border-white/15 hover:bg-white/8" : "border-[#273C33]/20 hover:bg-[#E8E2D8]"}`}
              >
                Login
              </Link>
            ) : null}
          </div>
        </aside>
      </header>

      {/* Top clearance spacer for fixed floating capsule navbar */}
      <div className="h-20 sm:h-24 shrink-0" aria-hidden="true" />
    </>
  );
}
