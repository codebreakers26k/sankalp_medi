"use client";

import { useCallback, useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Calendar,
  Activity,
  Quote,
  Sparkles,
  ArrowRight,
  CalendarDays,
  BarChart3,
  FileText,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

import PortalNavbar, { DOCTOR_NAV_LINKS } from "@/components/PortalNavbar";
import { fetchDoctorWorkspace } from "@/lib/doctor-workspace";

// ── Medical Quotes ────────────────────────────────────────────────────────────
const MEDICAL_QUOTES = [
  {
    quote: "Wherever the art of Medicine is loved, there is also a love of Humanity.",
    author: "Hippocrates",
    role: "Father of Modern Medicine",
  },
  {
    quote: "The good physician treats the disease; the great physician treats the patient who has the disease.",
    author: "Sir William Osler",
    role: "Founding Physician, Johns Hopkins",
  },
  {
    quote: "To cure sometimes, to relieve often, to comfort always.",
    author: "Edward Livingston Trudeau",
    role: "Pioneer in Public Health",
  },
  {
    quote: "In nothing do men more nearly approach the gods than in giving health to men.",
    author: "Cicero",
    role: "Philosopher & Statesman",
  },
];

// ── Main Doctor Portal Landing Page ───────────────────────────────────────────
export default function DoctorLandingPage() {
  const { user, isLoaded, isSignedIn } = useUser();
  const router = useRouter();

  // State
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [doctorInfo, setDoctorInfo] = useState<any>(null);
  const [doctorError, setDoctorError] = useState<string | null>(null);
  const [stats, setStats] = useState({
    waitingQueue: 0,
    todayAppointments: 0,
    patientsServed: 0,
  });

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.push("/sign-in");
      return;
    }
  }, [isLoaded, isSignedIn, router]);

  const fetchDoctorSummary = useCallback(async () => {
    try {
      setDoctorError(null);
      if (!user) return;
      const data = await fetchDoctorWorkspace(user);
      setDoctorInfo(data.doctor);

      setStats({
        waitingQueue: data.metrics?.waiting || 0,
        todayAppointments: data.appointments?.length || 0,
        patientsServed: data.metrics?.completedToday || 0,
      });
    } catch (error) {
      setDoctorError(error instanceof Error ? error.message : "The doctor service is temporarily unavailable.");
    }
  }, [user]);

  useEffect(() => {
    if (isLoaded && isSignedIn && user) {
      fetchDoctorSummary();
    }
  }, [fetchDoctorSummary, isLoaded, isSignedIn, user]);

  const workspaceLinks = [
    {
      title: "Live OPD Queue",
      desc: "Manage real-time queue tokens, emergency priorities, and call the next waiting patient.",
      href: "/doctor/queue",
      badge: `${stats.waitingQueue} Waiting`,
      badgeColor: "bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800",
      icon: Activity,
      action: "Open Queue",
    },
    {
      title: "Scheduled Appointments",
      desc: "Review daily patient consultations, confirmed time slots, and upcoming visits.",
      href: "/doctor/appointments",
      badge: `${stats.todayAppointments} Today`,
      badgeColor: "bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800",
      icon: Calendar,
      action: "View Schedule",
    },
    {
      title: "Patient Consultation History",
      desc: "Audit past visits, completed treatments, diagnosis notes, and patient records.",
      href: "/doctor/history",
      badge: `${stats.patientsServed} Completed`,
      badgeColor: "bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800",
      icon: FileText,
      action: "Browse History",
    },
    {
      title: "Performance & Analytics",
      desc: "Track patient throughput, average consultation duration, and monthly efficiency.",
      href: "/doctor/analytics",
      badge: "Reports",
      badgeColor: "bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800",
      icon: BarChart3,
      action: "Inspect Metrics",
    },
    {
      title: "Duty Calendar & Shifts",
      desc: "Monthly duty roster, OPD session timings, and department shift allocation.",
      href: "/doctor/calendar",
      badge: "Roster",
      badgeColor: "bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700",
      icon: CalendarDays,
      action: "Open Calendar",
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#090D16] text-zinc-900 dark:text-zinc-100 transition-colors duration-300 relative">
      <PortalNavbar
        links={DOCTOR_NAV_LINKS}
        activeKey="hub"
        brandHref="/doctor"
        brandSub="Doctor"
        profileAccounts={[
          {
            id: "doctor",
            name: doctorInfo?.name || user?.fullName || "Doctor",
            email: user?.primaryEmailAddress?.emailAddress || "doctor@mediqueue.org",
            plan: "Attending Physician",
          },
        ]}
        rightAction={
          <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-[#EBF7F5] border-[#C9E8E0] text-[#0D7A64]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>Duty Active</span>
          </div>
        }
      />

      {/* ── Main Landing Content ──────────────────────────────────────── */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {doctorError && (
          <div
            role="alert"
            className="mb-8 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <p className="font-semibold">Doctor profile setup required</p>
            <p className="mt-1">{doctorError}</p>
          </div>
        )}

        {/* Welcome Headline */}
        <div className="mb-10 text-center max-w-3xl mx-auto">
          <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-widest block mb-2">
            Physician Suite &amp; Clinical Command
          </span>
          <h1 className="text-3xl sm:text-5xl font-serif tracking-tight text-[#13221C] dark:text-white">
            Welcome, {doctorInfo?.name || "Doctor"}
          </h1>
          <p className="text-sm sm:text-base mt-2 text-[#5B6D63] dark:text-zinc-400">
            Intelligent patient flow management and coordinated clinical care.
          </p>
        </div>

        {/* ── Section 1: Inspirational Medical Quotes ─────────────────── */}
        <div className="mb-14 max-w-4xl mx-auto">
          <div className="rounded-3xl p-8 sm:p-10 border bg-white/90 dark:bg-zinc-900/90 border-[#ECE5DB] dark:border-zinc-800 shadow-xs relative overflow-hidden transition-all">
            <div className="flex items-center justify-between mb-6">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                <Sparkles className="w-3.5 h-3.5" />
                Medical Ethos &amp; Inspiration
              </span>
              <span className="text-xs px-3 py-1 rounded-full font-semibold border bg-[#E8EFEA] dark:bg-zinc-800 border-[#D6E5DC] dark:border-zinc-700 text-[#2D5A46] dark:text-zinc-300">
                Quote {quoteIndex + 1} of {MEDICAL_QUOTES.length}
              </span>
            </div>

            <Quote className="w-10 h-10 mb-4 opacity-25 text-[#314E43] dark:text-blue-400" />

            <AnimatePresence mode="wait">
              <motion.div
                key={quoteIndex}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.3 }}
              >
                <blockquote className="font-serif text-xl sm:text-2xl leading-relaxed italic text-[#13221C] dark:text-zinc-100 mb-5">
                  "{MEDICAL_QUOTES[quoteIndex].quote}"
                </blockquote>
                <div>
                  <p className="font-bold text-base text-zinc-900 dark:text-white">
                    — {MEDICAL_QUOTES[quoteIndex].author}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {MEDICAL_QUOTES[quoteIndex].role}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Quote navigation pills */}
            <div className="flex items-center gap-2 mt-6">
              {MEDICAL_QUOTES.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setQuoteIndex(i)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    quoteIndex === i
                      ? "w-8 bg-[#2D5A46] dark:bg-blue-500"
                      : "w-2.5 bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 dark:hover:bg-zinc-600"
                  }`}
                  aria-label={`Go to quote ${i + 1}`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* ── Section 2: Clinical Workspace Navigation Portals ────────── */}
        <div className="mb-16">
          <div className="flex items-center justify-between mb-6">
            <div>
              <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-widest block">
                Workspace Portals
              </span>
              <h2 className="text-2xl font-serif font-bold text-[#13221C] dark:text-white">
                Clinical Modules
              </h2>
            </div>
            <span className="text-xs text-zinc-400">
              Select a module to manage patients
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {workspaceLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  href={item.href}
                  className="group p-6 rounded-3xl border bg-white dark:bg-zinc-900/90 border-[#ECE5DB] dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-12 h-12 rounded-2xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 flex items-center justify-center text-[#314E43] dark:text-blue-400 group-hover:scale-110 transition-transform">
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${item.badgeColor}`}>
                        {item.badge}
                      </span>
                    </div>

                    <h3 className="font-serif font-bold text-lg text-zinc-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs font-semibold text-blue-600 dark:text-blue-400">
                    <span>{item.action}</span>
                    <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

      </main>
    </div>
  );
}
