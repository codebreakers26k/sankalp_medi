"use client";

import { useCallback, useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Bell,
  Users,
  ChevronUp,
  ChevronDown,
  AlertTriangle,
  Clock,
  CheckCircle2,
  RefreshCw,
  Stethoscope,
  Calendar,
  Building2,
  UserCheck,
  Plus,
} from "lucide-react";
import PortalNavbar, { DOCTOR_NAV_LINKS } from "@/components/PortalNavbar";
import { fetchDoctorWorkspace } from "@/lib/doctor-workspace";

interface QueuePatient {
  id: string;
  token_number: number;
  patient_id: string;
  patient_name: string;
  position: number;
  status: string;
  is_emergency: boolean;
  created_at: string;
  estimated_wait_time: number;
}

interface ScheduledAppointment {
  id: string;
  patient_id?: string;
  patient_name: string;
  doctor_id?: string;
  doctor_name?: string;
  hospital_id?: string;
  department_id?: string;
  department_name?: string;
  date: string;
  time_slot: string;
  status: string;
}

export default function DoctorQueuePage() {
  const { user, isLoaded, isSignedIn } = useUser();
  const router = useRouter();

  const [queue, setQueue] = useState<QueuePatient[]>([]);
  const [appointments, setAppointments] = useState<ScheduledAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [doctorInfo, setDoctorInfo] = useState<any>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [admittingId, setAdmittingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.push("/sign-in");
      return;
    }
  }, [isLoaded, isSignedIn, router]);

  const fetchQueueData = useCallback(async () => {
    try {
      if (!user) return;
      setError(null);
      const workspace = await fetchDoctorWorkspace(user);
      setDoctorInfo(workspace.doctor);
      setQueue((workspace.queue || []) as unknown as QueuePatient[]);
      setAppointments((workspace.appointments || []) as unknown as ScheduledAppointment[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the live queue.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (isLoaded && isSignedIn && user) {
      fetchQueueData();
    }
  }, [fetchQueueData, isLoaded, isSignedIn, user]);

  useEffect(() => {
    if (!doctorInfo) return;
    const interval = window.setInterval(fetchQueueData, 15_000);
    return () => window.clearInterval(interval);
  }, [doctorInfo, fetchQueueData]);

  const callNextPatient = async () => {
    const next = queue.find((patient) => patient.status === "waiting");
    if (!next) return;
    setActionLoading(true);
    try {
      const response = await fetch(`/backend-api/doctor/queue/${next.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "in-treatment" }),
      });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || "Could not call patient");
      await fetchQueueData();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not call patient.");
    } finally {
      setActionLoading(false);
    }
  };

  const movePatient = async (patientId: string, currentPos: number, direction: "up" | "down") => {
    const targetPos = direction === "up" ? currentPos - 1 : currentPos + 1;
    const otherPatient = queue.find((p) => p.position === targetPos);
    if (!otherPatient) return;

    try {
      const response = await fetch(`/backend-api/doctor/queue/${patientId}/position`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ position: targetPos }),
      });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || "Could not reorder queue");
      await fetchQueueData();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not reorder queue.");
    }
  };

  const markCompleted = async (patientId: string) => {
    try {
      const response = await fetch(`/backend-api/doctor/queue/${patientId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "completed" }),
      });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || "Could not complete consultation");
      await fetchQueueData();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not complete consultation.");
    }
  };

  const admitAppointmentToQueue = async (appt: ScheduledAppointment) => {
    setAdmittingId(appt.id);
    try {
      const response = await fetch(`/backend-api/doctor/appointments/${appt.id}/admit`, {
        method: "POST",
      });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || "Could not admit patient");
      const { data: admitted } = await response.json();
      alert(`Patient ${appt.patient_name} admitted to the live queue. Token: ${admitted.token_number}`);
      await fetchQueueData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not admit patient to queue.");
    } finally {
      setAdmittingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#090D16] text-zinc-900 dark:text-zinc-100 transition-colors">
      <PortalNavbar
        links={DOCTOR_NAV_LINKS}
        activeKey="queue"
        brandHref="/doctor"
        brandSub="Doctor"
        rightAction={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={fetchQueueData}
              title="Refresh queue"
              className="p-2 rounded-full bg-white/85 border border-[#273C33]/15 hover:bg-[#E8E2D8] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={callNextPatient}
              disabled={queue.length === 0 || actionLoading}
              className="px-3 py-1.5 rounded-full bg-[#0D7A64] hover:bg-[#0A6250] disabled:opacity-50 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Call Next</span>
            </button>
          </div>
        }
      />

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {error && (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {error}
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-2xl font-semibold text-[#0F241F]">
              Live OPD Waiting Queue
            </h1>
            <p className="text-xs text-zinc-500">
              Dr. {doctorInfo?.name || "Doctor"} · OPD Consultation Suite
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#EBF7F5] text-[#0D7A64] border border-[#C9E8E0]">
            {queue.length} In Line
          </span>
        </div>

        {/* Live Queue Section */}
        <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-[#ECE5DB] dark:border-zinc-800 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-serif text-xl font-bold text-zinc-900 dark:text-white">
                Current Waiting Queue ({queue.length})
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Tokens sorted by medical priority (emergencies first) and arrival order.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Automated Call Alerts Enabled</span>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-16">
              <div className="animate-spin rounded-full h-8 w-8 mx-auto border-b-2 border-blue-600" />
              <p className="text-xs text-zinc-500 mt-3">Fetching queue records...</p>
            </div>
          ) : queue.length === 0 ? (
            <div className="text-center py-16 border border-dashed rounded-2xl border-zinc-200 dark:border-zinc-800">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3 opacity-90" />
              <h3 className="font-semibold text-base text-zinc-800 dark:text-zinc-200">
                Queue is currently clear
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-md mx-auto">
                {appointments.length > 0
                  ? `You have ${appointments.length} patient appointment(s) scheduled for today. You can admit them to the live queue below.`
                  : "New patients checking in via kiosk or app will appear here in real-time."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {queue.map((patient, idx) => (
                <div
                  key={patient.id}
                  className={`py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                    patient.is_emergency
                      ? "bg-red-50/50 dark:bg-red-950/20 -mx-6 px-6"
                      : "hover:bg-zinc-50/60 dark:hover:bg-zinc-800/40 -mx-6 px-6"
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-12 h-12 rounded-2xl flex flex-col items-center justify-center font-bold font-mono text-sm shadow-xs ${
                        patient.is_emergency
                          ? "bg-red-600 text-white"
                          : "bg-blue-600 text-white"
                      }`}
                    >
                      <span className="text-[9px] uppercase font-sans tracking-wider opacity-80">
                        Token
                      </span>
                      <span>#{patient.token_number}</span>
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-zinc-900 dark:text-white">
                          {patient.patient_name}
                        </span>
                        {patient.is_emergency && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 flex items-center gap-1">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            EMERGENCY
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-zinc-400" />
                          Est: ~{patient.estimated_wait_time || 15} mins
                        </span>
                        <span>·</span>
                        <span>Pos: #{patient.position || idx + 1}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <div className="flex items-center rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 overflow-hidden">
                      <button
                        onClick={() => movePatient(patient.id, patient.position, "up")}
                        disabled={idx === 0}
                        title="Prioritize (Move Up)"
                        className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-700 disabled:opacity-30 transition-colors"
                      >
                        <ChevronUp className="w-4 h-4 text-zinc-600 dark:text-zinc-300" />
                      </button>
                      <button
                        onClick={() => movePatient(patient.id, patient.position, "down")}
                        disabled={idx === queue.length - 1}
                        title="Move Down"
                        className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-700 disabled:opacity-30 transition-colors"
                      >
                        <ChevronDown className="w-4 h-4 text-zinc-600 dark:text-zinc-300" />
                      </button>
                    </div>

                    <button
                      onClick={() => markCompleted(patient.id)}
                      title="Mark Completed"
                      className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Today's Scheduled Appointments Section */}
        <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-[#ECE5DB] dark:border-zinc-800 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-xl font-bold text-zinc-900 dark:text-white">
                  Today's Scheduled Appointments ({appointments.length})
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                  Today
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Patients who booked consultations for today. Click "Admit to Queue" to generate a live token.
              </p>
            </div>
            <Link
              href="/doctor/appointments"
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
            >
              <span>View All Appointments</span>
              <span>→</span>
            </Link>
          </div>

          {appointments.length === 0 ? (
            <div className="text-center py-10 border border-dashed rounded-2xl border-zinc-200 dark:border-zinc-800">
              <Calendar className="w-8 h-8 text-zinc-400 mx-auto mb-2 opacity-60" />
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                No appointments booked for today
              </p>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Check the{" "}
                <Link href="/doctor/appointments" className="text-blue-600 dark:text-blue-400 underline">
                  Appointments Tab
                </Link>{" "}
                for upcoming dates.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {appointments.map((appt) => (
                <div
                  key={appt.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30 -mx-6 px-6 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950 border border-purple-200 dark:border-purple-900 flex items-center justify-center text-purple-600 dark:text-purple-400 font-bold text-xs shrink-0">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-sm text-zinc-900 dark:text-white">
                        {appt.patient_name}
                      </p>
                      <div className="flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        <span className="flex items-center gap-1 font-semibold text-zinc-700 dark:text-zinc-300">
                          <Clock className="w-3 h-3 text-blue-500" />
                          {appt.time_slot}
                        </span>
                        <span>·</span>
                        <span className="capitalize">{appt.status}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-center">
                    <button
                      onClick={() => admitAppointmentToQueue(appt)}
                      disabled={admittingId === appt.id}
                      className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{admittingId === appt.id ? "Admitting..." : "Admit to Queue"}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
