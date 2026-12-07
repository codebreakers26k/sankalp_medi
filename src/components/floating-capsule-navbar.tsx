"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useClerk, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { LayoutDashboard, Menu, X } from "lucide-react";

import ProfileDropdown from "@/components/kokonutui/profile-dropdown";
import { useTheme } from "@/components/theme-provider";
import { SunMoonThemeToggle } from "@/components/ui/sun-moon-theme-toggle";

const NAV_ITEMS = [
  { label: "Home", id: "home" },
  { label: "About", id: "about" },
  { label: "Services", id: "services" },
  { label: "Reviews", id: "reviews" },
  { label: "Doctors", id: "doctors" },
  { label: "Contact", id: "contact" },
] as const;

type SectionId = (typeof NAV_ITEMS)[number]["id"];

export default function FloatingCapsuleNavbar() {
  const { isLoaded, isSignedIn, user } = useUser();
  const { signOut } = useClerk();
  const { isDark } = useTheme();
  const reducedMotion = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId>("home");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const activeRef = useRef<SectionId>("home");
  const scrollLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollEndHandlerRef = useRef<(() => void) | null>(null);
  const scrollSpyLockedRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const role = user?.publicMetadata?.role as string | undefined;
  const dashboardHref = role === "admin" ? "/admin" : role === "doctor" ? "/doctor" : "/dashboard";

  const commitActiveSection = useCallback((section: SectionId) => {
    if (activeRef.current === section) return;
    activeRef.current = section;
    setActiveSection(section);
  }, []);

  const detectActiveSection = useCallback(() => {
    const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
    setScrolled(scrollY >= 40);
    if (scrollSpyLockedRef.current) return;

    const atDocumentBottom =
      scrollY + window.innerHeight >= document.documentElement.scrollHeight - 24;
    let detected: SectionId = atDocumentBottom ? "contact" : "home";

    if (!atDocumentBottom && scrollY > 10) {
      const marker = scrollY + Math.min(200, window.innerHeight * 0.28);
      const positionedSections = NAV_ITEMS.map((item) => {
        const el = document.getElementById(item.id);
        if (!el) return null;
        return {
          id: item.id,
          top: el.getBoundingClientRect().top + scrollY,
        };
      })
        .filter((entry): entry is { id: SectionId; top: number } => entry !== null)
        .sort((a, b) => a.top - b.top);

      for (const section of positionedSections) {
        if (section.top <= marker) detected = section.id;
      }
    }

    commitActiveSection(detected);
  }, [commitActiveSection]);

  const scheduleDetect = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      detectActiveSection();
    });
  }, [detectActiveSection]);

  useEffect(() => {
    const hash = window.location.hash.slice(1) as SectionId;
    if (NAV_ITEMS.some((item) => item.id === hash)) commitActiveSection(hash);
    detectActiveSection();
    window.addEventListener("scroll", scheduleDetect, { passive: true });
    window.addEventListener("resize", scheduleDetect, { passive: true });

    return () => {
      window.removeEventListener("scroll", scheduleDetect);
      window.removeEventListener("resize", scheduleDetect);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (scrollLockTimerRef.current) clearTimeout(scrollLockTimerRef.current);
      if (scrollEndHandlerRef.current) {
        window.removeEventListener("scrollend", scrollEndHandlerRef.current);
      }
    };
  }, [commitActiveSection, detectActiveSection, scheduleDetect]);

  useEffect(() => {
    if (!drawerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [drawerOpen]);

  const closeDrawer = (restoreFocus = false) => {
    setDrawerOpen(false);
    if (restoreFocus) requestAnimationFrame(() => menuButtonRef.current?.focus());
  };

  const navigateToSection = (id: SectionId) => {
    const section = document.getElementById(id);
    if (!section) return;

    if (scrollLockTimerRef.current) clearTimeout(scrollLockTimerRef.current);
    if (scrollEndHandlerRef.current) {
      window.removeEventListener("scrollend", scrollEndHandlerRef.current);
    }
    scrollSpyLockedRef.current = true;
    commitActiveSection(id);
    window.history.replaceState(null, "", `#${id}`);
    section.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
    closeDrawer();

    const releaseScrollSpy = () => {
      if (scrollLockTimerRef.current) clearTimeout(scrollLockTimerRef.current);
      window.removeEventListener("scrollend", releaseScrollSpy);
      scrollEndHandlerRef.current = null;
      scrollSpyLockedRef.current = false;
      detectActiveSection();
    };
    scrollEndHandlerRef.current = releaseScrollSpy;
    window.addEventListener("scrollend", releaseScrollSpy, { once: true });
    scrollLockTimerRef.current = setTimeout(releaseScrollSpy, 1000);
  };

  const navLinkClass = (id: SectionId) => {
    const active = activeSection === id;
    return [
      "relative flex min-h-10 items-center justify-center rounded-full px-3.5 text-[13px] font-medium",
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

  return (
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
        <Link
          href="/"
          aria-label="MediQueue Pro home"
          className="flex shrink-0 items-center gap-2.5 rounded-full px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#607D6D]"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-[#314E43] text-base font-bold leading-none text-white shadow-sm" aria-hidden="true">
            ✚
          </span>
          <span className={`whitespace-nowrap text-[16px] font-semibold tracking-tight ${isDark ? "text-[#F6F3EB]" : "text-[#1E293B]"}`}>
            MediQueue Pro
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="mx-3 hidden items-center gap-1 min-[1081px]:flex">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateToSection(item.id)}
                aria-current={active ? "location" : undefined}
                className={navLinkClass(item.id)}
              >
                {active && (
                  <motion.span
                    layoutId="navbar-active-pill"
                    transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
                    className={`absolute inset-0 rounded-full shadow-sm ${
                      isDark ? "bg-[#F4F1E9]" : "bg-[#1F2D29]"
                    }`}
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 min-[1081px]:flex">
          <SunMoonThemeToggle size={38} />
          {isLoaded && isSignedIn && user ? (
            <>
              <Link
                href={dashboardHref}
                className={`flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#607D6D] ${isDark ? "text-zinc-200 hover:bg-white/8" : "text-[#34483F] hover:bg-[#E8E2D8]/70"}`}
              >
                <LayoutDashboard className="size-4" aria-hidden="true" />
                Dashboard
              </Link>
              <ProfileDropdown
                accounts={[{
                  id: "current-user",
                  name: user.fullName || "Patient Account",
                  email: user.primaryEmailAddress?.emailAddress || "Patient",
                  plan: role === "admin" ? "Admin" : role === "doctor" ? "Doctor" : "Patient Pass",
                }]}
                onSignOut={() => signOut({ redirectUrl: "/" })}
              />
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

        <button
          ref={menuButtonRef}
          type="button"
          aria-label="Open navigation menu"
          aria-expanded={drawerOpen}
          aria-controls="mobile-navigation-drawer"
          onClick={() => setDrawerOpen(true)}
          className={`flex size-10 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#607D6D] min-[1081px]:hidden ${isDark ? "text-zinc-100 hover:bg-white/10" : "text-[#263A32] hover:bg-[#E8E2D8]"}`}
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        aria-label="Close navigation menu"
        aria-hidden={!drawerOpen}
        tabIndex={drawerOpen ? 0 : -1}
        onClick={() => closeDrawer(true)}
        className={`pointer-events-auto fixed inset-0 z-[60] bg-[#07100C]/45 backdrop-blur-[2px] transition-opacity duration-300 min-[1081px]:hidden ${drawerOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
      />

      <aside
        id="mobile-navigation-drawer"
        aria-label="Mobile navigation"
        aria-hidden={!drawerOpen}
        inert={!drawerOpen}
        className={`pointer-events-auto fixed right-0 top-0 z-[70] flex h-dvh w-80 max-w-[88vw] flex-col border-l p-5 shadow-2xl transition-transform duration-300 ease-out min-[1081px]:hidden ${drawerOpen ? "translate-x-0" : "translate-x-full"} ${isDark ? "border-[#799487]/20 bg-[#101B18] text-zinc-100" : "border-[#273C33]/15 bg-[#F8F4EC] text-[#13221C]"}`}
      >
        <div className="mb-6 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#607D6D]">Navigation</p>
            <p className="mt-1 text-lg font-semibold">MediQueue Pro</p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Close navigation menu"
            onClick={() => closeDrawer(true)}
            className={`flex size-10 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#607D6D] ${isDark ? "hover:bg-white/10" : "hover:bg-[#E8E2D8]"}`}
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Mobile primary navigation" className="flex flex-col gap-1.5">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateToSection(item.id)}
                aria-current={active ? "location" : undefined}
                className={`${navLinkClass(item.id)} justify-start px-4 text-sm ${
                  active ? (isDark ? "bg-[#F4F1E9]" : "bg-[#1F2D29]") : ""
                }`}
              >
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className={`mt-auto space-y-4 border-t pt-5 ${isDark ? "border-white/10" : "border-[#273C33]/12"}`}>
          <div className="flex min-h-11 items-center justify-between">
            <span className="text-sm font-medium">Appearance</span>
            <SunMoonThemeToggle size={40} />
          </div>

          {isLoaded && isSignedIn ? (
            <>
              <Link
                href={dashboardHref}
                onClick={() => closeDrawer()}
                className="flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#314E43] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#607D6D] focus-visible:ring-offset-2"
              >
                <LayoutDashboard className="size-4" aria-hidden="true" />
                Go to Dashboard
              </Link>
              <button
                type="button"
                onClick={() => signOut({ redirectUrl: "/" })}
                className={`flex min-h-11 w-full items-center justify-center rounded-full border px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#607D6D] ${isDark ? "border-white/15 hover:bg-white/8" : "border-[#273C33]/20 hover:bg-[#E8E2D8]"}`}
              >
                Sign out
              </button>
            </>
          ) : isLoaded ? (
            <>
              <Link
                href="/sign-in"
                onClick={() => closeDrawer()}
                className={`flex min-h-11 items-center justify-center rounded-full border px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#607D6D] ${isDark ? "border-white/15 hover:bg-white/8" : "border-[#273C33]/20 hover:bg-[#E8E2D8]"}`}
              >
                Login
              </Link>
              <Link
                href="/book-appointment"
                onClick={() => closeDrawer()}
                className="flex min-h-11 items-center justify-center rounded-full bg-[#314E43] px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#607D6D] focus-visible:ring-offset-2"
              >
                Book Appointment
              </Link>
            </>
          ) : null}
        </div>
      </aside>
    </header>
  );
}
