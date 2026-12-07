"use client";

import { useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  Calendar,
  Clock,
  Hospital,
  Settings,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import AdminHeader from "@/components/AdminHeader";

const QUEUE_OVERLOAD_THRESHOLD = 10;

export default function AdminDashboardPage() {
  const { isLoaded, isSignedIn } = useUser();
  const router = useRouter();
  const [resources, setResources] = useState({ hospitals: 0, doctors: 0, counters: 0, departments: 0 });
  const [analytics, setAnalytics] = useState({ avgWaitTime: 0, patientsServed: 0, peakTraffic: "2-4 PM", appointmentRate: 0 });
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [queueAlerts, setQueueAlerts] = useState<string[]>([]);
  const [counterModal, setCounterModal] = useState<{ open: boolean; hospital: any | null }>({ open: false, hospital: null });

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.push("/sign-in");
    }
  }, [isLoaded, isSignedIn, router]);

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      fetchAll();
      const refresh = window.setInterval(fetchAll, 15_000);
      return () => window.clearInterval(refresh);
    }
  }, [isLoaded, isSignedIn]);

  const fetchAll = async () => {
    try {
      const response = await fetch("/backend-api/admin/overview");
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to load admin data");
      const data = result.data;
      setResources(data.resources);
      setAnalytics(data.analytics);
      const queueData = data.queue || [];

      const alerts: string[] = [];
      (data.hospitals || []).forEach((h: any) => {
        const hQueue = queueData.filter((q: any) => q.hospital_id === h.id).length;
        if (hQueue >= QUEUE_OVERLOAD_THRESHOLD) {
          alerts.push(`Queue overload at ${h.name} (${hQueue} waiting). Consider opening an additional counter.`);
        }
      });
      setQueueAlerts(alerts);
      setHospitals(data.hospitals || []);
    } catch (error) {
      console.error("Error fetching admin data:", error);
    } finally {
      setLoading(false);
    }
  };

  if (!isLoaded || !isSignedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="animate-spin rounded-full h-9 w-9 border-2 border-[#E5EEEC] border-t-[#0D7A64]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7FAF9] text-[#0F241F] font-sans">
      <AdminHeader activeTab="overview" />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        {/* Clean Editorial Intro + Compact Actions */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#0D7A64] block mb-1.5">
              Administration · Live Network
            </span>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight leading-tight text-[#0F241F]">
              System overview &amp;{" "}
              <span className="font-serif italic font-normal text-[#0D7A64]">live capacity</span>
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 mt-1.5">
              Monitor hospital network capacity, specialist rosters, and real-time queue flow.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/admin/hospitals"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0D7A64] hover:bg-[#0A6250] text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Building2 className="w-3.5 h-3.5" />
              Manage Hospitals
            </Link>
          </div>
        </div>

        {/* Queue Overload Alerts */}
        <AnimatePresence>
          {queueAlerts.map((alert, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex items-start gap-3 p-4 bg-amber-50/90 border border-amber-200 rounded-2xl"
            >
              <Bell className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
              <p className="text-xs sm:text-sm font-medium text-amber-900 flex-1">{alert}</p>
              <button
                type="button"
                onClick={() => setQueueAlerts((a) => a.filter((_, j) => j !== i))}
                className="text-amber-500 hover:text-amber-700 cursor-pointer"
                aria-label="Dismiss alert"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Primary Telemetry Strip (4 Clean Flat Cards) */}
        <section aria-label="Operational telemetry" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-[#E5EEEC] p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-xl bg-[#EBF7F5] text-[#0D7A64] flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#EBF7F5] text-[#0D7A64] text-[10px] font-semibold">
                Live
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F241F]">
              {analytics.avgWaitTime} <span className="text-xs font-medium text-zinc-400">min</span>
            </p>
            <p className="text-xs text-zinc-500 mt-0.5">Avg. wait time</p>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5EEEC] p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-xl bg-[#EBF7F5] text-[#0D7A64] flex items-center justify-center">
                <Activity className="w-4 h-4" />
              </div>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                Today
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F241F]">
              {analytics.patientsServed}
            </p>
            <p className="text-xs text-zinc-500 mt-0.5">Patients served</p>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5EEEC] p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-xl bg-[#EBF7F5] text-[#0D7A64] flex items-center justify-center">
                <BarChart3 className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F241F]">
              {analytics.peakTraffic}
            </p>
            <p className="text-xs text-zinc-500 mt-0.5">Peak traffic window</p>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5EEEC] p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-xl bg-[#EBF7F5] text-[#0D7A64] flex items-center justify-center">
                <Calendar className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F241F]">
              {analytics.appointmentRate}
            </p>
            <p className="text-xs text-zinc-500 mt-0.5">Confirmed appointments</p>
          </div>
        </section>

        {/* Network Capacity Strip */}
        <section
          aria-label="Registered network resources"
          className="bg-white rounded-2xl border border-[#E5EEEC] px-6 py-4 grid grid-cols-2 sm:grid-cols-4 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E5EEEC]"
        >
          {[
            { label: "Total Hospitals", value: resources.hospitals, Icon: Hospital },
            { label: "Active Doctors", value: resources.doctors, Icon: Users },
            { label: "OPD Counters", value: resources.counters, Icon: Activity },
            { label: "Departments", value: resources.departments, Icon: Settings },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-3 pt-3 sm:pt-0 sm:pl-4 first:pt-0 first:pl-0">
              <div className="w-9 h-9 rounded-full bg-[#F7FAF9] border border-[#E5EEEC] flex items-center justify-center text-[#0D7A64] shrink-0">
                <item.Icon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-lg font-semibold leading-none text-[#0F241F]">{item.value}</p>
                <p className="text-[11px] text-zinc-500 mt-1">{item.label}</p>
              </div>
            </div>
          ))}
        </section>

        {/* Facility Network */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#0F241F]">
                Facility Network
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Connected hospitals, active counters, and live waiting counts
              </p>
            </div>
            <Link
              href="/admin/hospitals"
              className="text-xs font-semibold text-[#0D7A64] hover:underline"
            >
              Configure hubs →
            </Link>
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl border border-[#E5EEEC] py-14 text-center">
              <div className="animate-spin rounded-full h-8 w-8 mx-auto border-2 border-[#E5EEEC] border-t-[#0D7A64]" />
              <p className="mt-3 text-xs text-zinc-500 font-medium">Syncing facility data...</p>
            </div>
          ) : hospitals.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E5EEEC] py-14 text-center">
              <p className="text-sm font-medium text-zinc-600">No hospitals registered yet.</p>
              <Link
                href="/admin/hospitals"
                className="inline-block mt-3 px-4 py-2 rounded-full bg-[#0D7A64] text-white text-xs font-semibold"
              >
                Add first hospital
              </Link>
            </div>
          ) : (
            <div className="grid lg:grid-cols-2 gap-5">
              {hospitals.map((hospital, i) => (
                <motion.div
                  key={hospital.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: i * 0.05 }}
                  className="bg-white rounded-2xl border border-[#E5EEEC] p-5 flex flex-col justify-between gap-5 hover:border-[#0D7A64]/35 transition-colors"
                >
                  {/* Top Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#EBF7F5] text-[#0D7A64] flex items-center justify-center shrink-0">
                        <Hospital className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-semibold text-[#0F241F] leading-snug">
                          {hospital.name}
                        </h3>
                        <p className="text-xs text-zinc-500">
                          {hospital.address}, {hospital.city}
                        </p>
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200/80 text-amber-800 text-[11px] font-semibold shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                      {hospital.queueCount} waiting
                    </span>
                  </div>

                  {/* Concise Inline Counts */}
                  <div className="flex items-center gap-5 text-xs text-zinc-500 border-y border-[#F0F5F3] py-2.5">
                    <span>
                      <strong className="text-[#0F241F] font-semibold">{hospital.counters.length}</strong> Counters
                    </span>
                    <span>
                      <strong className="text-[#0F241F] font-semibold">{hospital.doctorCount}</strong> Doctors
                    </span>
                    <span>
                      <strong className="text-[#0F241F] font-semibold">{hospital.departmentList.length}</strong> Departments
                    </span>
                  </div>

                  {/* Active Counters Preview */}
                  <div>
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs font-semibold text-[#0F241F]">Active Counters</span>
                      <button
                        type="button"
                        onClick={() => setCounterModal({ open: true, hospital })}
                        className="text-xs font-semibold text-[#0D7A64] hover:underline cursor-pointer"
                      >
                        View all →
                      </button>
                    </div>

                    {hospital.counters.length === 0 ? (
                      <p className="text-xs text-zinc-400 py-2">No counters assigned yet.</p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {hospital.counters.slice(0, 4).map((counter: any) => (
                          <div
                            key={counter.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F7FAF9] border border-[#E5EEEC]"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#0F241F] truncate">
                                #{counter.counter_number} · {counter.departments?.name || "General"}
                              </p>
                              <p className="text-[10px] text-zinc-500 truncate">
                                {counter.doctors?.name || "Unassigned"}
                              </p>
                            </div>
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                counter.is_active ? "bg-emerald-500" : "bg-zinc-300"
                              }`}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Counter Detail Modal */}
      <AnimatePresence>
        {counterModal.open && counterModal.hospital && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/35 backdrop-blur-xs flex items-center justify-center z-50 p-4"
            onClick={() => setCounterModal({ open: false, hospital: null })}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[82vh] overflow-hidden border border-[#E5EEEC]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5EEEC] bg-[#F7FAF9]">
                <div>
                  <h3 className="text-base font-semibold text-[#0F241F]">
                    {counterModal.hospital.name}
                  </h3>
                  <p className="text-xs text-zinc-500">Counters telemetry &amp; live queue status</p>
                </div>
                <button
                  type="button"
                  onClick={() => setCounterModal({ open: false, hospital: null })}
                  className="p-1.5 hover:bg-zinc-200/60 rounded-full transition-colors cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="h-4 w-4 text-zinc-500" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto max-h-[62vh]">
                {counterModal.hospital.counters.length === 0 ? (
                  <p className="text-center text-zinc-400 py-8 text-xs">No counters found for this hospital.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {counterModal.hospital.counters.map((counter: any) => (
                      <div
                        key={counter.id}
                        className="p-4 border border-[#E5EEEC] rounded-xl bg-[#F7FAF9]"
                      >
                        <div className="flex items-center justify-between mb-2.5">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center justify-center w-7 h-7 bg-[#EBF7F5] rounded-lg text-xs font-bold text-[#0D7A64]">
                              {counter.counter_number}
                            </span>
                            <span className="font-semibold text-xs text-[#0F241F]">
                              Counter {counter.counter_number}
                            </span>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              counter.is_active
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-zinc-100 text-zinc-500 border border-zinc-200"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${counter.is_active ? "bg-emerald-500" : "bg-zinc-400"}`} />
                            {counter.is_active ? "Active" : "Inactive"}
                          </span>
                        </div>

                        <div className="space-y-1 text-xs">
                          <div className="flex items-center gap-2 text-zinc-500">
                            <Settings className="h-3 w-3 shrink-0" />
                            <span>{counter.departments?.name || "General Outpatient"}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Users className="h-3 w-3 text-zinc-500 shrink-0" />
                            <span className={counter.doctors?.name ? "text-[#0F241F] font-medium" : "text-zinc-400 italic"}>
                              {counter.doctors?.name || "No doctor assigned"}
                            </span>
                          </div>
                          {counter.doctors?.specialization && (
                            <p className="text-[10px] text-zinc-500 ml-5">{counter.doctors.specialization}</p>
                          )}
                          <div className="flex items-center gap-2 pt-1 text-[#0D7A64] font-semibold text-[11px]">
                            <Activity className="h-3 w-3 shrink-0" />
                            <span>{counterModal.hospital.queueCount} in hospital queue</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
