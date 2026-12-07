"use client";

import { useState } from "react";
import Link from "next/link";
import { useClerk, useUser } from "@clerk/nextjs";
import {
  Bell,
  Calendar,
  Check,
  Clock,
  FileText,
  Globe,
  HelpCircle,
  LayoutDashboard,
  Phone,
  Stethoscope,
  User as UserIcon,
  Volume2,
} from "lucide-react";

import ProfileDropdown from "@/components/kokonutui/profile-dropdown";
import { useTheme } from "@/components/theme-provider";
import { SunMoonThemeToggle } from "@/components/ui/sun-moon-theme-toggle";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  LANGUAGE_LABELS,
  PORTAL_COPY,
  type NotificationRecord,
  type PatientLanguage,
  type PatientPreferences,
  type PatientTab,
} from "@/lib/patient-portal";

interface PatientPortalHeaderProps {
  activeRoute: "dashboard" | "waiting-room" | "profile";
  activeTab?: PatientTab;
  onSelectTab?: (tab: PatientTab) => void;
  notifications?: NotificationRecord[];
  onMarkNotificationRead?: (id: string) => void;
  onMarkAllRead?: () => void;
  preferences?: PatientPreferences;
  onUpdatePreferences?: (partial: Partial<PatientPreferences>) => void;
  onEnablePush?: () => void;
  supportPhone?: string;
}

export function PatientPortalHeader({
  activeRoute,
  activeTab = "overview",
  onSelectTab,
  notifications = [],
  onMarkNotificationRead,
  onMarkAllRead,
  preferences,
  onUpdatePreferences,
  onEnablePush,
  supportPhone = "+1 (555) 277-4580",
}: PatientPortalHeaderProps) {
  const { user } = useUser();
  const { signOut } = useClerk();
  const { isDark } = useTheme();
  const [notifOpen, setNotifOpen] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const lang: PatientLanguage = preferences?.language || "en";
  const copy = PORTAL_COPY[lang] || PORTAL_COPY.en;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const pillClass = (isActive: boolean) =>
    [
      "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A64]",
      isActive
        ? isDark
          ? "bg-[#F4F1E9] text-[#17332A]"
          : "bg-[#1F2D29] text-[#FAF8F5]"
        : isDark
          ? "text-zinc-300 hover:bg-white/8 hover:text-white"
          : "text-[#43564D] hover:bg-[#E8E2D8]/70 hover:text-[#13221C]",
    ].join(" ");

  return (
    <>
      <header
        className={`sticky top-0 z-40 border-b backdrop-blur-xl transition-colors ${
          isDark
            ? "border-zinc-800 bg-[#090D16]/90 text-zinc-100"
            : "border-[#E5EEEC] bg-[#FAF8F5]/92 text-[#13221C]"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Brand Logo matching landing page */}
          <div className="flex items-center gap-3">
            <Link
              href="/"
              aria-label="MediQueue Pro home"
              className="flex shrink-0 items-center gap-2.5 rounded-full py-1 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A64]"
            >
              <span
                className="flex size-8 items-center justify-center rounded-lg bg-[#314E43] text-base font-bold leading-none text-white shadow-xs"
                aria-hidden="true"
              >
                ✚
              </span>
              <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight">
                MediQueue Pro
              </span>
            </Link>
            <span
              className={`hidden rounded-full border px-2.5 py-0.5 text-[11px] font-medium sm:inline-flex ${
                isDark
                  ? "border-emerald-900/60 bg-emerald-950/40 text-emerald-300"
                  : "border-[#DCEAE5] bg-[#EFF5F3] text-[#0D7A64]"
              }`}
            >
              {copy.portalName}
            </span>
          </div>

          {/* Primary Patient Navigation */}
          <nav aria-label="Patient portal navigation" className="hidden items-center gap-1 lg:flex">
            {activeRoute === "dashboard" && onSelectTab ? (
              <button
                type="button"
                onClick={() => onSelectTab("overview")}
                className={pillClass(activeTab === "overview")}
              >
                <LayoutDashboard className="size-3.5" aria-hidden="true" />
                {copy.navOverview}
              </button>
            ) : (
              <Link href="/dashboard" className={pillClass(activeRoute === "dashboard")}>
                <LayoutDashboard className="size-3.5" aria-hidden="true" />
                {copy.navOverview}
              </Link>
            )}

            <Link href="/digital-waiting-room" className={pillClass(activeRoute === "waiting-room")}>
              <Clock className="size-3.5" aria-hidden="true" />
              {copy.navQueue}
            </Link>

            {activeRoute === "dashboard" && onSelectTab ? (
              <button
                type="button"
                onClick={() => onSelectTab("appointments")}
                className={pillClass(activeTab === "appointments")}
              >
                <Calendar className="size-3.5" aria-hidden="true" />
                {copy.navAppointments}
              </button>
            ) : (
              <Link href="/dashboard?tab=appointments" className={pillClass(false)}>
                <Calendar className="size-3.5" aria-hidden="true" />
                {copy.navAppointments}
              </Link>
            )}

            {activeRoute === "dashboard" && onSelectTab ? (
              <button
                type="button"
                onClick={() => onSelectTab("records")}
                className={pillClass(activeTab === "records")}
              >
                <FileText className="size-3.5" aria-hidden="true" />
                {copy.navRecords}
              </button>
            ) : (
              <Link href="/dashboard?tab=records" className={pillClass(false)}>
                <FileText className="size-3.5" aria-hidden="true" />
                {copy.navRecords}
              </Link>
            )}

            <Link href="/profile" className={pillClass(activeRoute === "profile")}>
              <UserIcon className="size-3.5" aria-hidden="true" />
              {copy.navProfile}
            </Link>
          </nav>

          {/* Utility Actions: Notifications, Accessibility/Language, Help, Theme, Profile */}
          <div className="relative flex items-center gap-2">
            {/* Notification Centre Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setAccessOpen(false);
                }}
                aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
                className={`relative flex size-9 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A64] ${
                  isDark
                    ? "border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
                    : "border-[#E4ECEA] bg-white text-[#13221C] hover:bg-[#EFF5F3]"
                }`}
              >
                <Bell className="size-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0D7A64] px-1 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="region"
                  aria-label="Notification centre"
                  className={`absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border p-4 shadow-xl z-50 ${
                    isDark
                      ? "border-zinc-800 bg-zinc-900 text-zinc-100"
                      : "border-[#E5EEEC] bg-white text-[#13221C]"
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between border-b border-zinc-100 pb-2.5 dark:border-zinc-800">
                    <div>
                      <p className="text-sm font-semibold">Notifications</p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {unreadCount > 0 ? `${unreadCount} unread updates` : "All caught up"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {unreadCount > 0 && onMarkAllRead && (
                        <button
                          type="button"
                          onClick={onMarkAllRead}
                          className="text-xs font-medium text-[#0D7A64] hover:underline dark:text-emerald-400"
                        >
                          Mark all read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="rounded-md px-1.5 py-0.5 text-xs text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        Close
                      </button>
                    </div>
                  </div>

                  {onEnablePush && (
                    <div
                      className={`mb-3 flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                        isDark
                          ? "border-zinc-800 bg-zinc-950/60"
                          : "border-[#E5EEEC] bg-[#F7FAF9]"
                      }`}
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <Volume2 className="size-3.5 text-[#0D7A64] dark:text-emerald-400" />
                        Browser turn alerts
                      </span>
                      <button
                        type="button"
                        onClick={onEnablePush}
                        className="rounded-full bg-[#0D7A64] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0A6250]"
                      >
                        {preferences?.browserPush ? "Enabled" : "Enable"}
                      </button>
                    </div>
                  )}

                  <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        No notifications yet. Queue call alerts and appointment updates appear here.
                      </p>
                    ) : (
                      notifications.slice(0, 15).map((item) => (
                        <div
                          key={item.id}
                          className={`rounded-xl border p-3 text-xs transition-colors ${
                            item.read
                              ? isDark
                                ? "border-zinc-800 bg-zinc-900/50 text-zinc-400"
                                : "border-zinc-100 bg-zinc-50/70 text-zinc-600"
                              : isDark
                                ? "border-emerald-900/50 bg-emerald-950/20 text-zinc-100"
                                : "border-[#CFE6DF] bg-[#EFF5F3]/70 text-[#13221C]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold">{item.title}</p>
                            {!item.read && onMarkNotificationRead && (
                              <button
                                type="button"
                                onClick={() => onMarkNotificationRead(item.id)}
                                title="Mark as read"
                                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-[#0D7A64] hover:bg-white dark:text-emerald-400 dark:hover:bg-zinc-800"
                              >
                                <Check className="size-3" />
                                Read
                              </button>
                            )}
                          </div>
                          <p className="mt-1 leading-relaxed">{item.message}</p>
                          <p className="mt-1.5 text-[10px] text-zinc-400">
                            {new Date(item.created_at).toLocaleString()}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Language & Accessibility Menu */}
            {preferences && onUpdatePreferences && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setAccessOpen((prev) => !prev);
                    setNotifOpen(false);
                  }}
                  aria-label="Language and accessibility settings"
                  className={`flex size-9 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A64] ${
                    isDark
                      ? "border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
                      : "border-[#E4ECEA] bg-white text-[#13221C] hover:bg-[#EFF5F3]"
                  }`}
                >
                  <Globe className="size-4" aria-hidden="true" />
                </button>

                {accessOpen && (
                  <div
                    role="region"
                    aria-label="Language and display settings"
                    className={`absolute right-0 mt-2 w-72 rounded-2xl border p-4 shadow-xl z-50 ${
                      isDark
                        ? "border-zinc-800 bg-zinc-900 text-zinc-100"
                        : "border-[#E5EEEC] bg-white text-[#13221C]"
                    }`}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-sm font-semibold">Language &amp; Readability</p>
                      <button
                        type="button"
                        onClick={() => setAccessOpen(false)}
                        className="text-xs text-zinc-500 hover:underline"
                      >
                        Done
                      </button>
                    </div>
                    <div className="space-y-3 text-xs">
                      <div>
                        <label
                          htmlFor="portal-language-select"
                          className="mb-1 block font-medium text-zinc-600 dark:text-zinc-300"
                        >
                          Display Language
                        </label>
                        <select
                          id="portal-language-select"
                          value={preferences.language}
                          onChange={(e) =>
                            onUpdatePreferences({ language: e.target.value as PatientLanguage })
                          }
                          className={`w-full rounded-xl border px-3 py-2 text-xs ${
                            isDark
                              ? "border-zinc-700 bg-zinc-800 text-white"
                              : "border-zinc-200 bg-[#FAF8F5] text-[#13221C]"
                          }`}
                        >
                          {(Object.keys(LANGUAGE_LABELS) as PatientLanguage[]).map((code) => (
                            <option key={code} value={code}>
                              {LANGUAGE_LABELS[code]}
                            </option>
                          ))}
                        </select>
                      </div>

                      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-200/80 px-3 py-2.5 dark:border-zinc-800">
                        <span className="font-medium">Larger text size</span>
                        <input
                          type="checkbox"
                          checked={preferences.largeText}
                          onChange={(e) => onUpdatePreferences({ largeText: e.target.checked })}
                          className="size-4 accent-[#0D7A64]"
                        />
                      </label>

                      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-200/80 px-3 py-2.5 dark:border-zinc-800">
                        <span className="font-medium">High-contrast borders</span>
                        <input
                          type="checkbox"
                          checked={preferences.highContrast}
                          onChange={(e) => onUpdatePreferences({ highContrast: e.target.checked })}
                          className="size-4 accent-[#0D7A64]"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Help Button */}
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Help and hospital support"
              className={`hidden sm:flex size-9 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A64] ${
                isDark
                  ? "border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
                  : "border-[#E4ECEA] bg-white text-[#13221C] hover:bg-[#EFF5F3]"
              }`}
            >
              <HelpCircle className="size-4" aria-hidden="true" />
            </button>

            <SunMoonThemeToggle size={36} />

            {user && (
              <ProfileDropdown
                accounts={[
                  {
                    id: "current-user",
                    name: user.fullName || user.firstName || "Patient",
                    email: user.primaryEmailAddress?.emailAddress || "",
                    plan: "Patient Pass",
                  },
                ]}
                items={[
                  { label: "My Profile", icon: <UserIcon className="size-4" />, href: "/profile" },
                  {
                    label: "Records & Care",
                    icon: <FileText className="size-4" />,
                    href: activeRoute === "dashboard" ? undefined : "/dashboard?tab=records",
                    onSelect:
                      activeRoute === "dashboard" && onSelectTab
                        ? () => onSelectTab("records")
                        : undefined,
                  },
                  {
                    label: "Help & Support",
                    icon: <HelpCircle className="size-4" />,
                    onSelect: () => setHelpOpen(true),
                  },
                ]}
                onSignOut={() => signOut({ redirectUrl: "/" })}
              />
            )}
          </div>
        </div>
      </header>

      {/* Help & Support Dialog */}
      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="max-w-lg rounded-2xl border border-[#E5EEEC] bg-white text-[#13221C] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
              <Stethoscope className="size-5 text-[#0D7A64] dark:text-emerald-400" />
              Patient Help &amp; Support
            </DialogTitle>
            <DialogDescription className="text-zinc-500 dark:text-zinc-400">
              Quick answers and direct hospital assistance.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-sm">
            <div className="rounded-xl border border-[#E5EEEC] bg-[#F7FAF9] p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50">
              <p className="font-semibold">Live Queue vs. Scheduled Appointment</p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                Use <strong>Join Live Queue</strong> for same-day walk-in tokens and QR reception check-in.
                Use <strong>Book Appointment</strong> to reserve a doctor&apos;s time slot for today or a future date.
              </p>
            </div>
            <div className="rounded-xl border border-[#E5EEEC] bg-[#F7FAF9] p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50">
              <p className="font-semibold">When you are called</p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                Show your QR pass at the counter or reception desk. Dismissed call banners stay hidden unless a new queue token is called.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5EEEC] p-3.5 dark:border-zinc-800">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0D7A64] dark:text-emerald-400">
                  Support Desk
                </p>
                <p className="text-sm font-medium">{supportPhone}</p>
                <p className="text-xs text-zinc-500">support@mediqueue.org · 24/7 Emergency Desk</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" className="rounded-full bg-[#0D7A64] text-white hover:bg-[#0A6250]" asChild>
                  <a href={`tel:${supportPhone.replace(/[^+\d]/g, "")}`}>
                    <Phone className="mr-1.5 size-3.5" />
                    Call Desk
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function PatientMobileBottomNav({
  activeRoute,
  activeTab = "overview",
  onSelectTab,
}: {
  activeRoute: "dashboard" | "waiting-room" | "profile";
  activeTab?: PatientTab;
  onSelectTab?: (tab: PatientTab) => void;
}) {
  const { isDark } = useTheme();
  const baseClass = (active: boolean) =>
    `flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors ${
      active
        ? "text-[#0D7A64] dark:text-emerald-400"
        : isDark
          ? "text-zinc-400"
          : "text-zinc-600"
    }`;

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className={`fixed inset-x-0 bottom-0 z-40 flex border-t backdrop-blur-lg lg:hidden ${
        isDark
          ? "border-zinc-800 bg-[#090D16]/95"
          : "border-[#E5EEEC] bg-[#FAF8F5]/95"
      }`}
    >
      {activeRoute === "dashboard" && onSelectTab ? (
        <button
          type="button"
          onClick={() => onSelectTab("overview")}
          className={baseClass(activeTab === "overview")}
        >
          <LayoutDashboard className="size-4" />
          <span>Home</span>
        </button>
      ) : (
        <Link href="/dashboard" className={baseClass(activeRoute === "dashboard")}>
          <LayoutDashboard className="size-4" />
          <span>Home</span>
        </Link>
      )}

      <Link href="/digital-waiting-room" className={baseClass(activeRoute === "waiting-room")}>
        <Clock className="size-4" />
        <span>Queue</span>
      </Link>

      <Link href="/book-appointment" className={baseClass(false)}>
        <Calendar className="size-4" />
        <span>Book</span>
      </Link>

      {activeRoute === "dashboard" && onSelectTab ? (
        <button
          type="button"
          onClick={() => onSelectTab("records")}
          className={baseClass(activeTab === "records")}
        >
          <FileText className="size-4" />
          <span>Records</span>
        </button>
      ) : (
        <Link href="/dashboard?tab=records" className={baseClass(false)}>
          <FileText className="size-4" />
          <span>Records</span>
        </Link>
      )}

      <Link href="/profile" className={baseClass(activeRoute === "profile")}>
        <UserIcon className="size-4" />
        <span>Profile</span>
      </Link>
    </nav>
  );
}
