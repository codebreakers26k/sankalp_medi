"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, ArrowRight, ChevronDown, Clock, RefreshCw, Users } from "lucide-react";

interface HospitalOption {
  id: string;
  name: string;
  city?: string;
}

interface DoctorOption {
  id: string;
  name: string;
  specialization?: string;
  hospital_id?: string;
}

interface LiveQueueEntry {
  id: string;
  token_number: number;
  patient_name?: string;
  hospital_name?: string;
  department_name?: string;
  doctor_name?: string;
  estimated_wait_time?: number;
  position?: number;
  status: string;
  is_emergency?: boolean;
}

export default function HeroLiveQueueWidget() {
  const [hospitals, setHospitals] = useState<HospitalOption[]>([]);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [queueEntries, setQueueEntries] = useState<LiveQueueEntry[]>([]);
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>("all");
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const [hRes, qRes] = await Promise.all([
        fetch("/backend-api/hospitals", { cache: "no-store" }),
        fetch("/backend-api/queue/live", { cache: "no-store" }),
      ]);
      if (hRes.ok) {
        const hJson = await hRes.json();
        setHospitals(hJson.data || []);
      }
      if (qRes.ok) {
        const qJson = await qRes.json();
        setQueueEntries(qJson.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch live queue overview:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadDoctors = useCallback(async (hospitalId: string) => {
    try {
      const url =
        hospitalId && hospitalId !== "all"
          ? `/backend-api/doctors?hospitalId=${encodeURIComponent(hospitalId)}`
          : "/backend-api/doctors";
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setDoctors(json.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch doctors:", err);
    }
  }, []);

  useEffect(() => {
    loadData();
    const timer = window.setInterval(() => loadData(false), 15_000);
    return () => window.clearInterval(timer);
  }, [loadData]);

  useEffect(() => {
    setSelectedDoctorId("all");
    loadDoctors(selectedHospitalId);
  }, [selectedHospitalId, loadDoctors]);

  const selectedHospitalName = useMemo(
    () => hospitals.find((h) => h.id === selectedHospitalId)?.name?.trim().toLowerCase() ?? null,
    [hospitals, selectedHospitalId]
  );

  const selectedDoctorName = useMemo(
    () => doctors.find((d) => d.id === selectedDoctorId)?.name?.trim().toLowerCase() ?? null,
    [doctors, selectedDoctorId]
  );

  const filteredQueue = useMemo(() => {
    return queueEntries.filter((entry) => {
      if (selectedHospitalName && (entry.hospital_name || "").trim().toLowerCase() !== selectedHospitalName) {
        return false;
      }
      if (selectedDoctorName && (entry.doctor_name || "").trim().toLowerCase() !== selectedDoctorName) {
        return false;
      }
      return true;
    });
  }, [queueEntries, selectedHospitalName, selectedDoctorName]);

  const metrics = useMemo(() => {
    const waiting = filteredQueue.filter((q) => q.status === "waiting").length;
    const inTreatment = filteredQueue.filter((q) => q.status === "in-treatment").length;
    const avgWait =
      filteredQueue.length > 0
        ? Math.round(
            filteredQueue.reduce((acc, q) => acc + (q.estimated_wait_time || 0), 0) / filteredQueue.length
          )
        : 0;
    return { waiting, inTreatment, avgWait };
  }, [filteredQueue]);

  return (
    <div className="w-full max-w-[440px] rounded-2xl border border-[#DCEAE5] bg-[#F7FAF9] p-4 shadow-[0_12px_32px_rgba(15,36,31,0.06)]">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          <h3 className="text-xs font-bold text-[#0F241F] tracking-tight">Live OPD Queue</h3>
          <span className="px-2 py-0.5 rounded-full bg-[#EBF7F5] text-[#0D7A64] text-[10px] font-semibold">
            {filteredQueue.length} active
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadData(true)}
            aria-label="Refresh live queue"
            className="p-1.5 rounded-full bg-white border border-[#DCEAE5] text-zinc-500 hover:text-[#0D7A64] transition-colors cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-3 h-3 ${refreshing ? "animate-spin" : ""}`} />
          </button>
          <Link
            href="/join-queue"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0D7A64] hover:underline"
          >
            <span>Join</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {/* Hospital & Doctor Dropdowns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
        <div className="relative">
          <select
            aria-label="Filter queue by hospital"
            value={selectedHospitalId}
            onChange={(e) => setSelectedHospitalId(e.target.value)}
            className="w-full appearance-none rounded-xl border border-[#DCEAE5] bg-white pl-3 pr-8 py-2 text-xs font-medium text-[#0F241F] focus:outline-none focus:border-[#0D7A64]"
          >
            <option value="all">All Hospitals</option>
            {hospitals.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-zinc-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
        </div>

        <div className="relative">
          <select
            aria-label="Filter queue by doctor"
            value={selectedDoctorId}
            onChange={(e) => setSelectedDoctorId(e.target.value)}
            className="w-full appearance-none rounded-xl border border-[#DCEAE5] bg-white pl-3 pr-8 py-2 text-xs font-medium text-[#0F241F] focus:outline-none focus:border-[#0D7A64]"
          >
            <option value="all">All Doctors</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}{d.specialization ? ` · ${d.specialization}` : ""}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-zinc-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
        </div>
      </div>

      {/* Compact Stats Row */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="rounded-xl bg-white border border-[#E5EEEC] px-2.5 py-2 flex items-center gap-2">
          <Users className="w-3.5 h-3.5 text-[#0D7A64] shrink-0" />
          <div className="leading-tight">
            <span className="text-xs font-bold text-[#0F241F] block">{metrics.waiting}</span>
            <span className="text-[10px] text-zinc-500">Waiting</span>
          </div>
        </div>
        <div className="rounded-xl bg-white border border-[#E5EEEC] px-2.5 py-2 flex items-center gap-2">
          <Activity className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <div className="leading-tight">
            <span className="text-xs font-bold text-[#0F241F] block">{metrics.inTreatment}</span>
            <span className="text-[10px] text-zinc-500">Serving</span>
          </div>
        </div>
        <div className="rounded-xl bg-white border border-[#E5EEEC] px-2.5 py-2 flex items-center gap-2">
          <Clock className="w-3.5 h-3.5 text-sky-600 shrink-0" />
          <div className="leading-tight">
            <span className="text-xs font-bold text-[#0F241F] block">{metrics.avgWait}m</span>
            <span className="text-[10px] text-zinc-500">Avg wait</span>
          </div>
        </div>
      </div>

      {/* Live Queue List */}
      <div className="rounded-xl bg-white border border-[#E5EEEC] divide-y divide-[#F0F5F3] max-h-[156px] overflow-y-auto">
        {loading ? (
          <div className="py-6 text-center text-[11px] text-zinc-400">Loading live queue...</div>
        ) : filteredQueue.length === 0 ? (
          <div className="py-5 px-3 text-center">
            <p className="text-[11px] font-medium text-zinc-500">
              No active patients in queue for this selection.
            </p>
            <Link
              href="/digital-waiting-room"
              className="inline-block mt-1 text-[11px] font-semibold text-[#0D7A64] hover:underline"
            >
              Open full waiting room →
            </Link>
          </div>
        ) : (
          filteredQueue.map((entry) => (
            <div key={entry.id} className="px-3 py-2 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-bold font-mono shrink-0 ${
                    entry.is_emergency
                      ? "bg-red-50 text-red-700 border border-red-200"
                      : "bg-[#EBF7F5] text-[#0D7A64]"
                  }`}
                >
                  #{entry.token_number}
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#0F241F] truncate flex items-center gap-1">
                    {entry.is_emergency && <AlertTriangle className="w-3 h-3 text-red-500 shrink-0" />}
                    <span className="truncate">{entry.doctor_name || "Assigned Doctor"}</span>
                  </p>
                  <p className="text-[10px] text-zinc-500 truncate">
                    {entry.hospital_name || "Partner Hospital"}
                    {entry.patient_name ? ` · ${entry.patient_name}` : ""}
                  </p>
                </div>
              </div>

              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                  entry.status === "in-treatment"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-zinc-100 text-zinc-600"
                }`}
              >
                {entry.status === "in-treatment"
                  ? "Now Serving"
                  : `~${entry.estimated_wait_time ?? 0}m`}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
