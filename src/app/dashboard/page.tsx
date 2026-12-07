"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Hospital,
  MapPin,
  Phone,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PatientNotification } from "@/components/PatientNotification";
import { EmergencyCareModal } from "@/components/EmergencyCareModal";
import { QRCodePopup } from "@/components/QRCodePopup";
import { useTheme } from "@/components/theme-provider";
import {
  PatientMobileBottomNav,
  PatientPortalHeader,
} from "@/components/patient/PatientPortalHeader";
import { RecordsAndCareTab } from "@/components/patient/RecordsAndCareTab";
import {
  CLINIC_TIME_SLOTS,
  DEFAULT_MEDICAL_PROFILE,
  DEFAULT_PREFERENCES,
  PORTAL_COPY,
  buildDirectionsUrl,
  buildGoogleCalendarUrl,
  buildOutlookCalendarUrl,
  downloadAppointmentIcs,
  formatDoctorDisplayName,
  formatWaitDuration,
  mergeMedicalProfile,
  mergePreferences,
  normalizeDateKey,
  type AppointmentRecord,
  type FeedbackRecord,
  type MedicalProfile,
  type NotificationRecord,
  type PatientPreferences,
  type PatientTab,
  type QueueRecord,
} from "@/lib/patient-portal";

interface ActivityItem {
  id: string;
  type:
    | "queue_active"
    | "queue_completed"
    | "queue_cancelled"
    | "appointment_booked"
    | "appointment_rescheduled"
    | "appointment_cancelled";
  label: string;
  detail: string;
  time: string;
  raw_time: string;
}

interface ActionDialogState {
  open: boolean;
  title: string;
  description: string;
  variant: "success" | "error";
  referenceId?: string;
}

export default function DashboardPage() {
  const { user, isLoaded, isSignedIn } = useUser();
  const router = useRouter();
  const { isDark } = useTheme();

  const [activeTab, setActiveTab] = useState<PatientTab>("overview");
  const [apptFilter, setApptFilter] = useState<"upcoming" | "past">("upcoming");

  const [stats, setStats] = useState({
    activeQueues: 0,
    upcomingAppointments: 0,
    completedVisits: 0,
  });
  const [queues, setQueues] = useState<QueueRecord[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [feedbackList, setFeedbackList] = useState<FeedbackRecord[]>([]);
  const [medicalProfile, setMedicalProfile] = useState<MedicalProfile>(DEFAULT_MEDICAL_PROFILE);
  const [preferences, setPreferences] = useState<PatientPreferences>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem("mediqueue-patient-prefs");
        if (cached) return mergePreferences(JSON.parse(cached));
      } catch {}
    }
    return DEFAULT_PREFERENCES;
  });

  const [initialLoading, setInitialLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [profileReady, setProfileReady] = useState(false);

  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);
  const [qrModalQueue, setQrModalQueue] = useState<QueueRecord | null>(null);
  const [hospitalInfoTarget, setHospitalInfoTarget] = useState<{
    name: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
    phone?: string;
    floor?: string;
    counter?: string;
  } | null>(null);
  const [detailsAppt, setDetailsAppt] = useState<AppointmentRecord | null>(null);

  // Cancel appointment dialog
  const [cancelApptTarget, setCancelApptTarget] = useState<AppointmentRecord | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelSubmitting, setCancelSubmitting] = useState(false);

  // Cancel queue dialog
  const [cancelQueueTarget, setCancelQueueTarget] = useState<QueueRecord | null>(null);
  const [cancelQueueSubmitting, setCancelQueueSubmitting] = useState(false);

  // Reschedule modal with real available slots
  const [rescheduleModal, setRescheduleModal] = useState<{
    open: boolean;
    appointment: AppointmentRecord | null;
    newDate: string;
    newTime: string;
    reason: string;
  }>({ open: false, appointment: null, newDate: "", newTime: "", reason: "" });
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [rescheduleSubmitting, setRescheduleSubmitting] = useState(false);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  // Accessible status / receipt dialog (replaces alert())
  const [receiptDialog, setReceiptDialog] = useState<ActionDialogState>({
    open: false,
    title: "",
    description: "",
    variant: "success",
  });

  const nearTurnAlertedRef = useRef<Set<string>>(new Set());

  // Pick up optional ?tab= query param without Suspense restrictions
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    if (tab === "appointments" || tab === "records" || tab === "overview") {
      setActiveTab(tab);
    }
  }, []);

  // Auth & Role routing
  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.push("/sign-in");
      return;
    }
    const userRole = user?.publicMetadata?.role as string | undefined;
    if (userRole === "admin") {
      router.replace("/admin");
      return;
    }
    if (userRole === "doctor") {
      router.replace("/doctor");
      return;
    }
  }, [isLoaded, isSignedIn, user, router]);

  const ensureAndLoadProfile = useCallback(async () => {
    if (!user) return;
    try {
      let res = await fetch("/backend-api/users/me", { cache: "no-store" });
      if (res.status === 404) {
        await fetch("/backend-api/ensure-user", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: user.id,
            name: user.fullName || user.firstName || "Patient",
            email: user.primaryEmailAddress?.emailAddress || `${user.id}@mediqueue.local`,
          }),
        });
        res = await fetch("/backend-api/users/me", { cache: "no-store" });
      }
      if (res.ok) {
        const payload = await res.json();
        const data = payload?.data;
        if (data) {
          setMedicalProfile(mergeMedicalProfile(data.medical_profile));
          if (data.preferences && Object.keys(data.preferences).length > 0) {
            const merged = mergePreferences(data.preferences);
            setPreferences(merged);
            try {
              localStorage.setItem("mediqueue-patient-prefs", JSON.stringify(merged));
            } catch {}
          }
          setProfileReady(true);
        }
      }
    } catch {
      // Non-fatal: dashboard continues with defaults
    }
  }, [user]);

  const fetchNotificationsAndFeedback = useCallback(async () => {
    try {
      const [notifRes, fbRes] = await Promise.all([
        fetch("/backend-api/notifications", { cache: "no-store" }),
        fetch("/backend-api/users/me/feedback", { cache: "no-store" }),
      ]);
      if (notifRes.ok) {
        const nr = await notifRes.json();
        setNotifications(nr.data || []);
      }
      if (fbRes.ok) {
        const fr = await fbRes.json();
        setFeedbackList(fr.data || []);
      }
    } catch {
      // Non-fatal background fetch
    }
  }, []);

  const fetchAll = useCallback(
    async (background = false) => {
      if (!user) return;
      if (background) setIsRefreshing(true);
      else setInitialLoading(true);
      setDashboardError(null);

      try {
        const today = new Date().toISOString().split("T")[0];
        const response = await fetch("/backend-api/users/me/dashboard", { cache: "no-store" });
        if (!response.ok) {
          const result = await response.json().catch(() => null);
          setDashboardError(result?.error || "Dashboard data is temporarily unavailable.");
          return;
        }
        const { data } = await response.json();
        const queueData: QueueRecord[] = data.queue || [];
        const rawAppointments = data.appointments || [];

        setQueues(queueData);

        const enrichedAppointments: AppointmentRecord[] = rawAppointments.map((a: any) => ({
          ...a,
          hospitalName: a.resolved_hospital_name || a.hospital_name,
          departmentName: a.resolved_department_name || a.department_name,
          doctorName: a.resolved_doctor_name || a.doctor_name,
        }));
        setAppointments(enrichedAppointments);

        setStats({
          activeQueues: queueData.filter(
            (q) => q.status === "waiting" || q.status === "in-treatment",
          ).length,
          upcomingAppointments: enrichedAppointments.filter(
            (a) =>
              (a.status === "confirmed" || a.status === "pending" || a.status === "rescheduled") &&
              normalizeDateKey(a.date) >= today,
          ).length,
          completedVisits: queueData.filter((q) => q.status === "completed").length,
        });

        const actItems: ActivityItem[] = [];
        queueData.forEach((q) => {
          let type: ActivityItem["type"] = "queue_active";
          let label = "Joined Queue";
          if (q.status === "completed") {
            type = "queue_completed";
            label = "Visit Completed";
          } else if (q.status === "cancelled") {
            type = "queue_cancelled";
            label = "Queue Cancelled";
          } else if (q.status === "in-treatment") {
            label = "Called for Consultation";
          }
          actItems.push({
            id: q.id,
            type,
            label,
            detail: `Token #${q.token_number} — ${q.hospital_name || q.treatment_type || "Consultation"}`,
            time: new Date(q.created_at).toLocaleString(),
            raw_time: q.created_at,
          });
        });

        enrichedAppointments.forEach((a) => {
          let type: ActivityItem["type"] = "appointment_booked";
          let label = "Appointment Booked";
          if (a.status === "cancelled") {
            type = "appointment_cancelled";
            label = "Appointment Cancelled";
          } else if (a.status === "rescheduled" || a.rescheduled_at) {
            type = "appointment_rescheduled";
            label = "Appointment Rescheduled";
          }
          actItems.push({
            id: a.id,
            type,
            label,
            detail: `${formatDoctorDisplayName(a.doctorName)} · ${normalizeDateKey(a.date)} at ${a.time_slot}`,
            time: new Date(a.created_at).toLocaleString(),
            raw_time: a.created_at,
          });
        });

        actItems.sort((a, b) => new Date(b.raw_time).getTime() - new Date(a.raw_time).getTime());
        setActivity(actItems.slice(0, 15));
        setLastUpdated(new Date());
      } catch (err) {
        console.warn("Dashboard data is temporarily unavailable:", err);
        setDashboardError("Could not connect to the dashboard service.");
      } finally {
        setInitialLoading(false);
        setIsRefreshing(false);
      }
    },
    [user],
  );

  useEffect(() => {
    if (isLoaded && isSignedIn && user) {
      fetchAll(false);
      ensureAndLoadProfile();
      fetchNotificationsAndFeedback();

      const interval = window.setInterval(() => {
        fetchAll(true);
        fetchNotificationsAndFeedback();
      }, 15_000);
      return () => window.clearInterval(interval);
    }
  }, [isLoaded, isSignedIn, user, fetchAll, ensureAndLoadProfile, fetchNotificationsAndFeedback]);

  // Active queue entry (prefer in-treatment or emergency, then latest waiting)
  const activeQueue = useMemo(() => {
    const active = queues.filter((q) => q.status === "waiting" || q.status === "in-treatment");
    if (active.length === 0) return null;
    return (
      active.find((q) => q.status === "in-treatment") ||
      active.find((q) => q.is_emergency) ||
      active[0]
    );
  }, [queues]);

  // Few-patients-ahead browser alert when enabled
  useEffect(() => {
    if (!activeQueue || activeQueue.status !== "waiting") return;
    if (!preferences.browserPush || !preferences.remindFewAhead) return;
    const ahead =
      typeof activeQueue.people_ahead === "number"
        ? activeQueue.people_ahead
        : Math.max(0, (activeQueue.position || 1) - 1);
    if (ahead <= 2 && !nearTurnAlertedRef.current.has(activeQueue.id)) {
      nearTurnAlertedRef.current.add(activeQueue.id);
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        try {
          new Notification("Your turn is coming up", {
            body: `Token #${activeQueue.token_number} at ${activeQueue.hospital_name || "Clinic"}: ${ahead === 0 ? "You are next in line" : `${ahead} patient(s) ahead`}.`,
          });
        } catch {}
      }
    }
  }, [activeQueue, preferences.browserPush, preferences.remindFewAhead]);

  // Fetch booked slots whenever reschedule modal doctor/date changes
  useEffect(() => {
    if (!rescheduleModal.open || !rescheduleModal.appointment?.doctor_id || !rescheduleModal.newDate) {
      setBookedSlots([]);
      return;
    }
    let cancelled = false;
    setSlotsLoading(true);
    fetch(
      `/backend-api/appointments/booked-slots?doctorId=${encodeURIComponent(
        rescheduleModal.appointment.doctor_id,
      )}&date=${encodeURIComponent(rescheduleModal.newDate)}`,
      { cache: "no-store" },
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((res) => {
        if (!cancelled) setBookedSlots(res?.data || []);
      })
      .catch(() => {
        if (!cancelled) setBookedSlots([]);
      })
      .finally(() => {
        if (!cancelled) setSlotsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [rescheduleModal.open, rescheduleModal.appointment?.doctor_id, rescheduleModal.newDate]);

  // Derived upcoming vs past appointments
  const todayIso = new Date().toISOString().split("T")[0];
  const { upcomingAppointments, pastAppointments, todayReminderAppt } = useMemo(() => {
    const upcoming: AppointmentRecord[] = [];
    const past: AppointmentRecord[] = [];
    for (const appt of appointments) {
      const dateKey = normalizeDateKey(appt.date);
      const isUpcoming =
        (appt.status === "confirmed" || appt.status === "pending" || appt.status === "rescheduled") &&
        dateKey >= todayIso;
      if (isUpcoming) upcoming.push(appt);
      else past.push(appt);
    }
    upcoming.sort((a, b) => normalizeDateKey(a.date).localeCompare(normalizeDateKey(b.date)));
    const todayAppt = upcoming.find((a) => normalizeDateKey(a.date) === todayIso) || null;
    return { upcomingAppointments: upcoming, pastAppointments: past, todayReminderAppt: todayAppt };
  }, [appointments, todayIso]);

  const displayedAppointments = apptFilter === "upcoming" ? upcomingAppointments : pastAppointments;

  // Actions
  const handleEnablePush = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setReceiptDialog({
        open: true,
        title: "Notifications Unsupported",
        description: "This browser does not support desktop push notifications.",
        variant: "error",
      });
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      await savePreferences({ browserPush: true });
      setReceiptDialog({
        open: true,
        title: "Browser Alerts Enabled",
        description: "You will now receive browser alerts when your token is called or when 2 or fewer patients remain ahead.",
        variant: "success",
      });
    } else {
      await savePreferences({ browserPush: false });
      setReceiptDialog({
        open: true,
        title: "Permission Blocked",
        description: "Browser notifications are blocked in site settings. On-page alerts will still appear while the portal is open.",
        variant: "error",
      });
    }
  };

  const savePreferences = async (partial: Partial<PatientPreferences>): Promise<boolean> => {
    const next = { ...preferences, ...partial };
    setPreferences(next);
    try {
      localStorage.setItem("mediqueue-patient-prefs", JSON.stringify(next));
    } catch {}

    if (!profileReady) return true;
    try {
      const res = await fetch("/backend-api/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferences: next }),
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  const saveMedicalProfile = async (nextProfile: MedicalProfile): Promise<boolean> => {
    setMedicalProfile(nextProfile);
    try {
      const res = await fetch("/backend-api/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ medical_profile: nextProfile }),
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  const submitFeedback = async (payload: {
    rating: number;
    category: string;
    comment: string;
    referenceType: "visit" | "appointment" | "general";
    referenceId?: string;
    hospitalId?: string;
    doctorId?: string;
  }): Promise<boolean> => {
    try {
      const res = await fetch("/backend-api/users/me/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return false;
      await fetchNotificationsAndFeedback();
      return true;
    } catch {
      return false;
    }
  };

  const markNotificationRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    await fetch(`/backend-api/notifications/${encodeURIComponent(id)}/read`, {
      method: "PATCH",
    }).catch(() => {});
  };

  const markAllNotificationsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await fetch("/backend-api/notifications/read-all", { method: "PATCH" }).catch(() => {});
  };

  const confirmCancelAppointment = async () => {
    if (!cancelApptTarget) return;
    setCancelSubmitting(true);
    try {
      const res = await fetch("/backend-api/appointments/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointmentId: cancelApptTarget.id,
          reason: cancelReason.trim() || "Patient requested cancellation",
        }),
      });
      const result = await res.json().catch(() => null);
      if (!res.ok) {
        setReceiptDialog({
          open: true,
          title: "Could Not Cancel Appointment",
          description: result?.error || "Please try again or contact hospital support.",
          variant: "error",
        });
        return;
      }
      const cancelled = cancelApptTarget;
      setCancelApptTarget(null);
      setCancelReason("");
      await fetchAll(true);
      await fetchNotificationsAndFeedback();
      setReceiptDialog({
        open: true,
        title: "Appointment Cancelled",
        description: `Your visit with ${formatDoctorDisplayName(cancelled.doctorName)} on ${normalizeDateKey(cancelled.date)} at ${cancelled.time_slot} has been cancelled. Any waitlisted patient for this slot has been notified automatically.`,
        variant: "success",
        referenceId: cancelled.id.slice(0, 8).toUpperCase(),
      });
    } catch {
      setReceiptDialog({
        open: true,
        title: "Network Error",
        description: "Failed to reach the appointment service. Please retry.",
        variant: "error",
      });
    } finally {
      setCancelSubmitting(false);
    }
  };

  const confirmCancelQueue = async () => {
    if (!cancelQueueTarget) return;
    setCancelQueueSubmitting(true);
    try {
      const res = await fetch(`/backend-api/queue/mine/${encodeURIComponent(cancelQueueTarget.id)}/cancel`, {
        method: "PATCH",
      });
      const result = await res.json().catch(() => null);
      if (!res.ok) {
        setReceiptDialog({
          open: true,
          title: "Could Not Cancel Queue",
          description: result?.error || "Active queue entry could not be cancelled.",
          variant: "error",
        });
        return;
      }
      const cancelled = cancelQueueTarget;
      setCancelQueueTarget(null);
      await fetchAll(true);
      setReceiptDialog({
        open: true,
        title: "Queue Token Cancelled",
        description: `Token #${cancelled.token_number} at ${cancelled.hospital_name || "the hospital"} has been released from the queue.`,
        variant: "success",
        referenceId: `TKN-${cancelled.token_number}`,
      });
    } catch {
      setReceiptDialog({
        open: true,
        title: "Network Error",
        description: "Failed to cancel queue entry. Please try again.",
        variant: "error",
      });
    } finally {
      setCancelQueueSubmitting(false);
    }
  };

  const openRescheduleDialog = (appt: AppointmentRecord) => {
    setRescheduleError(null);
    setRescheduleModal({
      open: true,
      appointment: appt,
      newDate: normalizeDateKey(appt.date) || todayIso,
      newTime: appt.time_slot,
      reason: "",
    });
  };

  const confirmRescheduleAppointment = async () => {
    if (!rescheduleModal.appointment || !rescheduleModal.newDate || !rescheduleModal.newTime) {
      setRescheduleError("Please choose a date and an available time slot.");
      return;
    }
    setRescheduleSubmitting(true);
    setRescheduleError(null);
    try {
      const res = await fetch("/backend-api/appointments/reschedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointmentId: rescheduleModal.appointment.id,
          newDate: rescheduleModal.newDate,
          newTimeSlot: rescheduleModal.newTime,
          reason: rescheduleModal.reason.trim() || "Patient rescheduled from dashboard",
        }),
      });
      const result = await res.json().catch(() => null);
      if (!res.ok) {
        setRescheduleError(result?.error || "Could not reschedule to this slot.");
        return;
      }
      const appt = rescheduleModal.appointment;
      const newDate = rescheduleModal.newDate;
      const newTime = rescheduleModal.newTime;
      setRescheduleModal({ open: false, appointment: null, newDate: "", newTime: "", reason: "" });
      await fetchAll(true);
      await fetchNotificationsAndFeedback();
      setReceiptDialog({
        open: true,
        title: "Appointment Rescheduled",
        description: `Confirmed with ${formatDoctorDisplayName(appt.doctorName)} on ${newDate} at ${newTime}.`,
        variant: "success",
        referenceId: appt.id.slice(0, 8).toUpperCase(),
      });
    } catch {
      setRescheduleError("Network error while rescheduling. Please try again.");
    } finally {
      setRescheduleSubmitting(false);
    }
  };

  const activityIcon = (type: ActivityItem["type"]) => {
    switch (type) {
      case "queue_active":
        return <Activity className="size-4 text-[#0D7A64] dark:text-emerald-400" />;
      case "queue_completed":
        return <CheckCircle2 className="size-4 text-[#0D7A64] dark:text-emerald-400" />;
      case "queue_cancelled":
        return <XCircle className="size-4 text-red-600 dark:text-red-400" />;
      case "appointment_booked":
        return <Calendar className="size-4 text-[#0D7A64] dark:text-emerald-400" />;
      case "appointment_rescheduled":
        return <RefreshCw className="size-4 text-amber-600 dark:text-amber-400" />;
      case "appointment_cancelled":
        return <XCircle className="size-4 text-red-600 dark:text-red-400" />;
    }
  };

  const userRole = user?.publicMetadata?.role as string | undefined;
  if (!isLoaded || !isSignedIn || userRole === "admin" || userRole === "doctor") {
    return (
      <div
        className={`min-h-screen flex items-center justify-center ${
          isDark ? "bg-[#090D16]" : "bg-[#FAF8F5]"
        }`}
      >
        <div className="size-10 rounded-full border-2 border-[#0D7A64]/25 border-t-[#0D7A64] animate-spin" />
      </div>
    );
  }

  const copy = PORTAL_COPY[preferences.language] || PORTAL_COPY.en;
  const highContrast = preferences.highContrast;
  const cardClass = highContrast
    ? isDark
      ? "rounded-2xl border-2 border-zinc-500 bg-zinc-950 text-zinc-100 shadow-none"
      : "rounded-2xl border-2 border-[#13221C] bg-white text-[#13221C] shadow-none"
    : isDark
      ? "rounded-2xl border border-zinc-800 bg-zinc-900 text-zinc-100 shadow-xs"
      : "rounded-2xl border border-[#E5EEEC] bg-white text-[#13221C] shadow-2xs";

  const activePeopleAhead = activeQueue
    ? typeof activeQueue.people_ahead === "number"
      ? activeQueue.people_ahead
      : Math.max(0, (activeQueue.position || 1) - 1)
    : 0;

  return (
    <div
      className={`min-h-screen pb-20 lg:pb-12 transition-colors duration-300 ${
        isDark ? "bg-[#090D16] text-zinc-100" : "bg-[#FAF8F5] text-[#13221C]"
      } ${preferences.largeText ? "text-[17px]" : ""}`}
    >
      <PatientPortalHeader
        activeRoute="dashboard"
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        notifications={notifications}
        onMarkNotificationRead={markNotificationRead}
        onMarkAllRead={markAllNotificationsRead}
        preferences={preferences}
        onUpdatePreferences={savePreferences}
        onEnablePush={handleEnablePush}
        supportPhone={activeQueue?.hospital_phone || upcomingAppointments[0]?.hospital_phone || "+1 (555) 277-4580"}
      />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Error Banner with Retry */}
        {dashboardError && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 size-5 shrink-0" />
              <div>
                <p className="text-sm font-semibold">Dashboard service unavailable</p>
                <p className="text-xs opacity-90">{dashboardError}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() => fetchAll(false)}
            >
              Retry
            </Button>
          </div>
        )}

        {/* Day-of-Appointment Reminder Banner */}
        {preferences.remindBeforeAppointment && todayReminderAppt && (
          <div
            className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-3.5 ${
              isDark
                ? "border-emerald-900/50 bg-emerald-950/25 text-emerald-100"
                : "border-[#CFE6DF] bg-[#EFF5F3] text-[#0F241F]"
            }`}
          >
            <div className="flex items-center gap-3 text-sm">
              <Calendar className="size-4 shrink-0 text-[#0D7A64] dark:text-emerald-400" />
              <span>
                <strong>Appointment today:</strong>{" "}
                {formatDoctorDisplayName(todayReminderAppt.doctorName)} at{" "}
                <strong>{todayReminderAppt.time_slot}</strong> ({todayReminderAppt.hospitalName || "Hospital"}).
                Please arrive 15 minutes early.
              </span>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="rounded-full text-xs"
              onClick={() => setDetailsAppt(todayReminderAppt)}
            >
              View Arrival Details
            </Button>
          </div>
        )}

        {/* Top Greeting & Controls */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0D7A64] dark:text-emerald-400">
              {copy.portalName}
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
              {copy.welcomePrefix}{" "}
              <span className="font-serif italic font-normal text-[#0D7A64] dark:text-emerald-400">
                {user.firstName || user.fullName}
              </span>
            </h1>
            <p className={`mt-1.5 text-sm ${isDark ? "text-zinc-400" : "text-zinc-600"}`}>
              {copy.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {lastUpdated && (
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                Updated {lastUpdated.toLocaleTimeString()}
              </span>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isRefreshing}
              onClick={() => fetchAll(true)}
              className="rounded-full text-xs"
            >
              <RefreshCw className={`mr-1.5 size-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setEmergencyModalOpen(true)}
              className="rounded-full bg-red-600 text-xs font-semibold text-white hover:bg-red-700"
            >
              <AlertTriangle className="mr-1.5 size-3.5" />
              {copy.emergencyLabel}
            </Button>
          </div>
        </div>

        {/* Clean Tab Switcher for Mobile/Tablet & Desktop Clarity */}
        <div
          role="tablist"
          aria-label="Dashboard sections"
          className={`mb-8 inline-flex flex-wrap gap-1 rounded-full border p-1 ${
            isDark ? "border-zinc-800 bg-zinc-900" : "border-[#E5EEEC] bg-white"
          }`}
        >
          {(
            [
              { id: "overview", label: copy.navOverview },
              {
                id: "appointments",
                label: `${copy.navAppointments} (${upcomingAppointments.length})`,
              },
              { id: "records", label: copy.navRecords },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? isDark
                      ? "bg-[#F4F1E9] text-[#17332A]"
                      : "bg-[#1F2D29] text-[#FAF8F5]"
                    : isDark
                      ? "text-zinc-400 hover:text-white"
                      : "text-zinc-600 hover:text-[#13221C]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === "overview" && (
          <div className="space-y-8">
            {/* Prominent My Active Queue Card */}
            {initialLoading ? (
              <div
                className={`h-44 animate-pulse rounded-2xl border ${
                  isDark ? "border-zinc-800 bg-zinc-900" : "border-[#E5EEEC] bg-white"
                }`}
              />
            ) : activeQueue ? (
              <section aria-label={copy.activeQueueTitle}>
                <Card
                  className={`overflow-hidden ${
                    activeQueue.is_emergency
                      ? isDark
                        ? "border-red-900/70 bg-zinc-900"
                        : "border-red-200 bg-white"
                      : cardClass
                  }`}
                >
                  <div
                    className={`border-b px-6 py-4 ${
                      activeQueue.is_emergency
                        ? "border-red-200 bg-red-50/80 dark:border-red-900/50 dark:bg-red-950/30"
                        : isDark
                          ? "border-zinc-800 bg-emerald-950/20"
                          : "border-[#E5EEEC] bg-[#EFF5F3]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                            activeQueue.status === "in-treatment"
                              ? "bg-[#0D7A64] text-white"
                              : activeQueue.is_emergency
                                ? "bg-red-600 text-white"
                                : isDark
                                  ? "bg-zinc-800 text-emerald-400"
                                  : "bg-white text-[#0D7A64] border border-[#CFE6DF]"
                          }`}
                        >
                          {activeQueue.status === "in-treatment"
                            ? "Being Called Now"
                            : activeQueue.is_emergency
                              ? "Emergency Priority"
                              : "Waiting in Queue"}
                        </span>
                        <span className="text-sm font-semibold">{copy.activeQueueTitle}</span>
                      </div>
                      <Link
                        href="/digital-waiting-room"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D7A64] hover:underline dark:text-emerald-400"
                      >
                        {copy.waitingRoomLabel}
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </div>
                  </div>

                  <CardContent className="p-6">
                    <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
                      {/* Token & Hospital Info */}
                      <div className="lg:col-span-5">
                        <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Token Number
                        </p>
                        <div className="mt-1 flex items-baseline gap-3">
                          <span className="font-mono text-4xl font-bold tracking-tight">
                            #{activeQueue.token_number}
                          </span>
                          {activeQueue.counter_number && (
                            <span className="rounded-full border border-[#CFE6DF] bg-[#EFF5F3] px-2.5 py-0.5 text-xs font-semibold text-[#0D7A64] dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                              Counter {activeQueue.counter_number}
                            </span>
                          )}
                        </div>
                        <p className="mt-2 text-sm font-semibold">
                          {activeQueue.hospital_name || "Partner Hospital"}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {activeQueue.department_name || activeQueue.treatment_type || "General OPD"}
                          {activeQueue.department_floor ? ` · Floor ${activeQueue.department_floor}` : ""}
                          {activeQueue.doctor_name
                            ? ` · ${formatDoctorDisplayName(activeQueue.doctor_name)}`
                            : ""}
                        </p>
                      </div>

                      {/* Live Metrics */}
                      <div className="grid grid-cols-3 gap-3 lg:col-span-4">
                        <div
                          className={`rounded-xl border p-3.5 text-center ${
                            isDark ? "border-zinc-800 bg-zinc-950/60" : "border-[#E5EEEC] bg-[#FAF8F5]"
                          }`}
                        >
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Position</p>
                          <p className="mt-1 text-xl font-bold tabular-nums">
                            {activeQueue.status === "in-treatment" ? "Now" : `#${activeQueue.position || 1}`}
                          </p>
                        </div>
                        <div
                          className={`rounded-xl border p-3.5 text-center ${
                            isDark ? "border-zinc-800 bg-zinc-950/60" : "border-[#E5EEEC] bg-[#FAF8F5]"
                          }`}
                        >
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">People Ahead</p>
                          <p className="mt-1 text-xl font-bold tabular-nums">
                            {activeQueue.status === "in-treatment" ? 0 : activePeopleAhead}
                          </p>
                        </div>
                        <div
                          className={`rounded-xl border p-3.5 text-center ${
                            isDark ? "border-zinc-800 bg-zinc-950/60" : "border-[#E5EEEC] bg-[#FAF8F5]"
                          }`}
                        >
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Est. Wait</p>
                          <p className="mt-1 text-lg font-bold text-[#0D7A64] dark:text-emerald-400">
                            {activeQueue.status === "in-treatment"
                              ? "Ready"
                              : formatWaitDuration(activeQueue.estimated_wait_time)}
                          </p>
                        </div>
                      </div>

                      {/* Direct Actions */}
                      <div className="flex flex-wrap gap-2 lg:col-span-3 lg:justify-end">
                        {activeQueue.qr_code && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => setQrModalQueue(activeQueue)}
                            className="rounded-full bg-[#0D7A64] text-xs font-semibold text-white hover:bg-[#0A6250]"
                          >
                            <QrCode className="mr-1.5 size-3.5" />
                            View QR
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setHospitalInfoTarget({
                              name: activeQueue.hospital_name || "Hospital",
                              address: activeQueue.hospital_address,
                              city: activeQueue.hospital_city,
                              state: activeQueue.hospital_state,
                              pincode: activeQueue.hospital_pincode,
                              phone: activeQueue.hospital_phone,
                              floor: activeQueue.department_floor,
                              counter: activeQueue.counter_number
                                ? `Counter ${activeQueue.counter_number}`
                                : undefined,
                            })
                          }
                          className="rounded-full text-xs"
                        >
                          <MapPin className="mr-1.5 size-3.5" />
                          Directions
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setCancelQueueTarget(activeQueue)}
                          className="rounded-full border-red-200 text-xs text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30"
                        >
                          <XCircle className="mr-1.5 size-3.5" />
                          Cancel
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </section>
            ) : (
              <Card className={cardClass}>
                <CardContent className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-semibold">{copy.noActiveQueueTitle}</p>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      Need same-day consultation? Join a live OPD queue to receive a digital token and real-time wait estimate.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      className="rounded-full bg-[#0D7A64] text-xs font-semibold text-white hover:bg-[#0A6250]"
                      asChild
                    >
                      <Link href="/join-queue">Join Live Queue</Link>
                    </Button>
                    <Button size="sm" variant="outline" className="rounded-full text-xs" asChild>
                      <Link href="/digital-waiting-room">Waiting Room</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 3 Summary Stats Cards */}
            <div className="grid gap-5 sm:grid-cols-3">
              <Card className="rounded-2xl border-0 bg-[#0D7A64] text-white shadow-sm">
                <CardContent className="p-6">
                  <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-white/15">
                    <Users className="size-5 text-white" />
                  </div>
                  <p className="text-3xl font-bold tabular-nums">{stats.activeQueues}</p>
                  <p className="mt-1 text-xs font-medium text-emerald-50">Active Queues</p>
                </CardContent>
              </Card>

              <Card className={cardClass}>
                <CardContent className="p-6">
                  <div
                    className={`mb-3 flex size-10 items-center justify-center rounded-xl ${
                      isDark ? "bg-zinc-800 text-emerald-400" : "bg-[#EFF5F3] text-[#0D7A64]"
                    }`}
                  >
                    <Calendar className="size-5" />
                  </div>
                  <p className="text-3xl font-bold tabular-nums">{stats.upcomingAppointments}</p>
                  <p className="mt-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Upcoming Appointments
                  </p>
                </CardContent>
              </Card>

              <Card className={cardClass}>
                <CardContent className="p-6">
                  <div
                    className={`mb-3 flex size-10 items-center justify-center rounded-xl ${
                      isDark ? "bg-zinc-800 text-emerald-400" : "bg-[#EFF5F3] text-[#0D7A64]"
                    }`}
                  >
                    <Activity className="size-5" />
                  </div>
                  <p className="text-3xl font-bold tabular-nums">{stats.completedVisits}</p>
                  <p className="mt-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Completed Visits
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Quick Actions + Recent Activity */}
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className={`lg:col-span-5 ${cardClass}`}>
                <CardHeader className="border-b border-[#E5EEEC] px-6 py-5 dark:border-zinc-800">
                  <CardTitle className="text-lg font-semibold">{copy.quickActionsTitle}</CardTitle>
                  <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                    Simple steps for clinic visits and bookings
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 p-6">
                  <Link
                    href="/join-queue"
                    className={`flex items-center justify-between rounded-xl border p-4 transition-colors ${
                      isDark
                        ? "border-zinc-800 bg-zinc-950/60 hover:border-emerald-800"
                        : "border-[#E5EEEC] bg-[#FAF8F5] hover:border-[#0D7A64]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 items-center justify-center rounded-lg bg-[#EFF5F3] text-[#0D7A64] dark:bg-zinc-800 dark:text-emerald-400">
                        <Users className="size-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold">{copy.joinQueueLabel}</p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {activeQueue
                            ? `Active token #${activeQueue.token_number} in progress`
                            : "Instant QR token & wait time"}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="size-4 text-[#0D7A64] dark:text-emerald-400" />
                  </Link>

                  <Link
                    href="/book-appointment"
                    className={`flex items-center justify-between rounded-xl border p-4 transition-colors ${
                      isDark
                        ? "border-zinc-800 bg-zinc-950/60 hover:border-emerald-800"
                        : "border-[#E5EEEC] bg-[#FAF8F5] hover:border-[#0D7A64]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 items-center justify-center rounded-lg bg-[#EFF5F3] text-[#0D7A64] dark:bg-zinc-800 dark:text-emerald-400">
                        <Calendar className="size-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold">{copy.bookAppointmentLabel}</p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {preferences.preferredDoctorName
                            ? `Saved: ${formatDoctorDisplayName(preferences.preferredDoctorName)}`
                            : "Choose doctor and time slot"}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="size-4 text-[#0D7A64] dark:text-emerald-400" />
                  </Link>

                  <Link
                    href="/digital-waiting-room"
                    className={`flex items-center justify-between rounded-xl border p-4 transition-colors ${
                      isDark
                        ? "border-zinc-800 bg-zinc-950/60 hover:border-emerald-800"
                        : "border-[#E5EEEC] bg-[#FAF8F5] hover:border-[#0D7A64]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 items-center justify-center rounded-lg bg-[#EFF5F3] text-[#0D7A64] dark:bg-zinc-800 dark:text-emerald-400">
                        <Clock className="size-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold">{copy.waitingRoomLabel}</p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          Live counter &amp; token board
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="size-4 text-[#0D7A64] dark:text-emerald-400" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => setEmergencyModalOpen(true)}
                    className="flex w-full items-center justify-between rounded-xl border border-red-200 bg-red-50/60 p-4 text-left transition-colors hover:border-red-400 dark:border-red-900/60 dark:bg-red-950/25"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 items-center justify-center rounded-lg bg-red-100 text-red-600 dark:bg-red-900/50 dark:text-red-400">
                        <AlertTriangle className="size-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-red-700 dark:text-red-300">
                          {copy.emergencyLabel}
                        </p>
                        <p className="text-xs text-red-600/80 dark:text-red-400/80">
                          Priority #1 immediate intake
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="size-4 text-red-600 dark:text-red-400" />
                  </button>
                </CardContent>
              </Card>

              <Card className={`flex flex-col lg:col-span-7 ${cardClass}`}>
                <CardHeader className="border-b border-[#E5EEEC] px-6 py-5 dark:border-zinc-800">
                  <CardTitle className="text-lg font-semibold">{copy.recentActivityTitle}</CardTitle>
                  <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                    Your latest queue and appointment events
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-1 p-0">
                  {initialLoading ? (
                    <div className="space-y-3 p-6">
                      {[1, 2, 3].map((n) => (
                        <div
                          key={n}
                          className="h-14 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800"
                        />
                      ))}
                    </div>
                  ) : activity.length === 0 ? (
                    <div className="p-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
                      <Clock className="mx-auto mb-2 size-8 opacity-40" />
                      <p className="font-medium">No recent activity yet</p>
                      <p className="mt-1 text-xs">
                        Your queue tokens and appointments will appear here.
                      </p>
                    </div>
                  ) : (
                    <div className="max-h-[340px] divide-y divide-[#E5EEEC] overflow-y-auto dark:divide-zinc-800">
                      {activity.map((item) => (
                        <div
                          key={item.id + item.type}
                          className="flex items-start gap-3 px-6 py-3.5 transition-colors hover:bg-[#FAF8F5] dark:hover:bg-zinc-950/40"
                        >
                          <div className="mt-0.5 rounded-lg bg-[#EFF5F3] p-1.5 dark:bg-zinc-800">
                            {activityIcon(item.type)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold">{item.label}</p>
                            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                              {item.detail}
                            </p>
                          </div>
                          <p className="whitespace-nowrap text-[11px] text-zinc-400">{item.time}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* Appointments Section (visible on Overview AND Appointments tab) */}
        {(activeTab === "overview" || activeTab === "appointments") && (
          <section className={activeTab === "overview" ? "mt-8" : ""} aria-label={copy.appointmentsTitle}>
            <Card className={cardClass}>
              <CardHeader className="flex flex-col justify-between gap-4 border-b border-[#E5EEEC] px-6 py-5 sm:flex-row sm:items-center dark:border-zinc-800">
                <div>
                  <CardTitle className="text-lg font-semibold">{copy.appointmentsTitle}</CardTitle>
                  <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                    View upcoming bookings, reschedule using real slots, or export to your calendar
                  </CardDescription>
                </div>

                <div
                  className={`inline-flex rounded-full border p-1 ${
                    isDark ? "border-zinc-800 bg-zinc-950" : "border-[#E5EEEC] bg-[#FAF8F5]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setApptFilter("upcoming")}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                      apptFilter === "upcoming"
                        ? "bg-[#0D7A64] text-white"
                        : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                    }`}
                  >
                    {copy.upcomingLabel} ({upcomingAppointments.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setApptFilter("past")}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                      apptFilter === "past"
                        ? "bg-[#0D7A64] text-white"
                        : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                    }`}
                  >
                    {copy.pastLabel} ({pastAppointments.length})
                  </button>
                </div>
              </CardHeader>

              <CardContent className="p-6">
                {initialLoading ? (
                  <div className="space-y-3">
                    {[1, 2].map((n) => (
                      <div
                        key={n}
                        className="h-24 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800"
                      />
                    ))}
                  </div>
                ) : displayedAppointments.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#DCE6E2] p-10 text-center dark:border-zinc-800">
                    <Calendar className="mx-auto mb-3 size-10 text-zinc-300 dark:text-zinc-600" />
                    <p className="text-sm font-semibold">
                      {apptFilter === "upcoming"
                        ? "No upcoming appointments"
                        : "No past or cancelled appointments"}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      {apptFilter === "upcoming"
                        ? "Schedule a consultation with your preferred specialist."
                        : "Completed and cancelled visits will appear here."}
                    </p>
                    {apptFilter === "upcoming" && (
                      <Button
                        size="sm"
                        className="mt-4 rounded-full bg-[#0D7A64] text-xs text-white hover:bg-[#0A6250]"
                        asChild
                      >
                        <Link href="/book-appointment">Book an Appointment</Link>
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {displayedAppointments.map((appt) => {
                      const canManage =
                        apptFilter === "upcoming" &&
                        !["completed", "cancelled", "no_show"].includes(appt.status);
                      return (
                        <div
                          key={appt.id}
                          className={`flex flex-col justify-between gap-4 rounded-xl border p-4 sm:flex-row sm:items-center ${
                            isDark
                              ? "border-zinc-800 bg-zinc-950/50"
                              : "border-[#E5EEEC] bg-[#FAF8F5]"
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-bold">
                                {formatDoctorDisplayName(appt.doctorName)}
                              </p>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                  appt.status === "confirmed" || appt.status === "completed"
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
                                    : appt.status === "cancelled"
                                      ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
                                      : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300"
                                }`}
                              >
                                {appt.status}
                              </span>
                            </div>
                            <p className="text-xs text-zinc-600 dark:text-zinc-400">
                              {appt.hospitalName || "Hospital"} ·{" "}
                              {appt.departmentName || "General OPD"}
                              {appt.department_floor ? ` (Floor ${appt.department_floor})` : ""}
                            </p>
                            <p className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                              <Calendar className="size-3.5 text-[#0D7A64] dark:text-emerald-400" />
                              {normalizeDateKey(appt.date)} at {appt.time_slot}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="rounded-full text-xs"
                              onClick={() => setDetailsAppt(appt)}
                            >
                              Details &amp; Calendar
                            </Button>

                            {canManage && (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="rounded-full border-amber-200 text-xs text-amber-700 hover:bg-amber-50 dark:border-amber-900/60 dark:text-amber-300 dark:hover:bg-amber-950/30"
                                  onClick={() => openRescheduleDialog(appt)}
                                >
                                  <RefreshCw className="mr-1 size-3.5" />
                                  Reschedule
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="rounded-full border-red-200 text-xs text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30"
                                  onClick={() => {
                                    setCancelReason("");
                                    setCancelApptTarget(appt);
                                  }}
                                >
                                  <XCircle className="mr-1 size-3.5" />
                                  Cancel
                                </Button>
                              </>
                            )}

                            {apptFilter === "past" && appt.status !== "cancelled" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="rounded-full text-xs text-[#0D7A64] dark:text-emerald-400"
                                onClick={() => setActiveTab("records")}
                              >
                                Leave Feedback
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
        )}

        {/* Records & Care Tab */}
        {activeTab === "records" && (
          <RecordsAndCareTab
            patientName={user.fullName || user.firstName || "Patient"}
            patientEmail={user.primaryEmailAddress?.emailAddress || ""}
            queueHistory={queues}
            appointments={appointments}
            medicalProfile={medicalProfile}
            preferences={preferences}
            feedbackList={feedbackList}
            onSaveMedicalProfile={saveMedicalProfile}
            onSavePreferences={savePreferences}
            onSubmitFeedback={submitFeedback}
            onEnablePush={handleEnablePush}
            highContrast={highContrast}
          />
        )}
      </main>

      <PatientMobileBottomNav
        activeRoute="dashboard"
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      />

      {/* Reschedule Appointment Dialog with Real Available Slots */}
      <Dialog
        open={rescheduleModal.open}
        onOpenChange={(open) =>
          !open &&
          setRescheduleModal({ open: false, appointment: null, newDate: "", newTime: "", reason: "" })
        }
      >
        <DialogContent className="max-w-lg rounded-2xl border border-[#E5EEEC] bg-white text-[#13221C] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
              <RefreshCw className="size-5 text-[#0D7A64] dark:text-emerald-400" />
              Reschedule Appointment
            </DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 dark:text-zinc-400">
              {rescheduleModal.appointment
                ? `${formatDoctorDisplayName(rescheduleModal.appointment.doctorName)} · ${
                    rescheduleModal.appointment.hospitalName || "Hospital"
                  }`
                : "Select a new date and open slot"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Select Date</label>
              <input
                type="date"
                value={rescheduleModal.newDate}
                min={todayIso}
                onChange={(e) =>
                  setRescheduleModal((m) => ({ ...m, newDate: e.target.value, newTime: "" }))
                }
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm ${
                  isDark
                    ? "border-zinc-700 bg-zinc-950 text-white"
                    : "border-[#DCE6E2] bg-[#FAF8F5] text-[#13221C]"
                }`}
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-xs font-semibold">Available Time Slots</label>
                {slotsLoading && (
                  <span className="text-[11px] text-zinc-500">Checking doctor availability...</span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {CLINIC_TIME_SLOTS.map((slot) => {
                  const isCurrentOriginalSlot =
                    rescheduleModal.appointment &&
                    normalizeDateKey(rescheduleModal.appointment.date) === rescheduleModal.newDate &&
                    rescheduleModal.appointment.time_slot === slot;
                  const isBooked = bookedSlots.includes(slot) && !isCurrentOriginalSlot;
                  const selected = rescheduleModal.newTime === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={isBooked}
                      onClick={() => setRescheduleModal((m) => ({ ...m, newTime: slot }))}
                      className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                        isBooked
                          ? "cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400 line-through dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-600"
                          : selected
                            ? "border-[#0D7A64] bg-[#0D7A64] text-white"
                            : isDark
                              ? "border-zinc-700 bg-zinc-950 text-zinc-200 hover:border-emerald-600"
                              : "border-[#DCE6E2] bg-[#FAF8F5] text-[#13221C] hover:border-[#0D7A64]"
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Reason (optional)</label>
              <input
                type="text"
                value={rescheduleModal.reason}
                onChange={(e) => setRescheduleModal((m) => ({ ...m, reason: e.target.value }))}
                placeholder="e.g., Schedule conflict"
                className={`w-full rounded-xl border px-3.5 py-2 text-sm ${
                  isDark
                    ? "border-zinc-700 bg-zinc-950 text-white"
                    : "border-[#DCE6E2] bg-[#FAF8F5] text-[#13221C]"
                }`}
              />
            </div>

            {rescheduleError && (
              <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300">
                {rescheduleError}
              </p>
            )}
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() =>
                setRescheduleModal({
                  open: false,
                  appointment: null,
                  newDate: "",
                  newTime: "",
                  reason: "",
                })
              }
            >
              Keep Current Slot
            </Button>
            <Button
              type="button"
              disabled={rescheduleSubmitting || !rescheduleModal.newTime}
              onClick={confirmRescheduleAppointment}
              className="rounded-full bg-[#0D7A64] text-white hover:bg-[#0A6250]"
            >
              {rescheduleSubmitting ? "Updating..." : "Confirm Reschedule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Accessible Cancel Appointment Confirmation Dialog */}
      <Dialog
        open={Boolean(cancelApptTarget)}
        onOpenChange={(open) => !open && setCancelApptTarget(null)}
      >
        <DialogContent className="max-w-md rounded-2xl border border-[#E5EEEC] bg-white text-[#13221C] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Cancel this appointment?</DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 dark:text-zinc-400">
              {cancelApptTarget &&
                `${formatDoctorDisplayName(cancelApptTarget.doctorName)} on ${normalizeDateKey(
                  cancelApptTarget.date,
                )} at ${cancelApptTarget.time_slot}.`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-[#E5EEEC] bg-[#F7FAF9] p-3 leading-relaxed dark:border-zinc-800 dark:bg-zinc-950/50">
              <strong>Cancellation Policy:</strong> Cancelling frees this slot immediately for waitlisted patients with no penalty. You can rebook anytime from Book Appointment.
            </div>
            <div>
              <label className="mb-1 block font-semibold">Reason (optional)</label>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Optional note for the clinic"
                className={`w-full rounded-xl border px-3 py-2 text-sm ${
                  isDark
                    ? "border-zinc-700 bg-zinc-950 text-white"
                    : "border-[#DCE6E2] bg-[#FAF8F5] text-[#13221C]"
                }`}
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => setCancelApptTarget(null)}
            >
              Keep Appointment
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={cancelSubmitting}
              className="rounded-full"
              onClick={confirmCancelAppointment}
            >
              {cancelSubmitting ? "Cancelling..." : "Yes, Cancel Appointment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Accessible Cancel Queue Confirmation Dialog */}
      <Dialog
        open={Boolean(cancelQueueTarget)}
        onOpenChange={(open) => !open && setCancelQueueTarget(null)}
      >
        <DialogContent className="max-w-md rounded-2xl border border-[#E5EEEC] bg-white text-[#13221C] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Leave the live queue?</DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 dark:text-zinc-400">
              {cancelQueueTarget &&
                `Token #${cancelQueueTarget.token_number} at ${
                  cancelQueueTarget.hospital_name || "the clinic"
                } will be cancelled.`}
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-xl border border-[#E5EEEC] bg-[#F7FAF9] p-3 text-xs leading-relaxed dark:border-zinc-800 dark:bg-zinc-950/50">
            Cancelling removes your spot so the next waiting patient moves forward. If you still need care today, you will need to request a new token.
          </p>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => setCancelQueueTarget(null)}
            >
              Stay in Queue
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={cancelQueueSubmitting}
              className="rounded-full"
              onClick={confirmCancelQueue}
            >
              {cancelQueueSubmitting ? "Leaving..." : "Yes, Cancel Token"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Appointment Details, Prep & Calendar Export Dialog */}
      <Dialog open={Boolean(detailsAppt)} onOpenChange={(open) => !open && setDetailsAppt(null)}>
        <DialogContent className="max-w-lg rounded-2xl border border-[#E5EEEC] bg-white text-[#13221C] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Appointment Details</DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 dark:text-zinc-400">
              {detailsAppt
                ? `${formatDoctorDisplayName(detailsAppt.doctorName)} · ${normalizeDateKey(
                    detailsAppt.date,
                  )} at ${detailsAppt.time_slot}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {detailsAppt && (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-[#E5EEEC] bg-[#F7FAF9] p-4 space-y-1.5 dark:border-zinc-800 dark:bg-zinc-950/50">
                <p className="font-semibold text-sm">{detailsAppt.hospitalName || "Partner Hospital"}</p>
                <p className="text-zinc-600 dark:text-zinc-400">
                  Department: {detailsAppt.departmentName || "General OPD"}
                  {detailsAppt.department_floor ? ` · Floor ${detailsAppt.department_floor}` : ""}
                </p>
                {detailsAppt.hospital_address && (
                  <p className="text-zinc-600 dark:text-zinc-400">
                    Address:{" "}
                    {[
                      detailsAppt.hospital_address,
                      detailsAppt.hospital_city,
                      detailsAppt.hospital_state,
                      detailsAppt.hospital_pincode,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-[#E5EEEC] p-4 space-y-1.5 dark:border-zinc-800">
                <p className="font-semibold text-[#0D7A64] dark:text-emerald-400">
                  Preparation &amp; Arrival Instructions
                </p>
                <ul className="list-disc pl-4 space-y-1 text-zinc-600 dark:text-zinc-400">
                  <li>Arrive 15 minutes early for reception verification and vitals check.</li>
                  <li>Carry a photo ID, current prescriptions, and recent diagnostic reports.</li>
                  <li>Parking and drop-off are available near the main OPD entrance.</li>
                </ul>
              </div>

              <div className="rounded-xl border border-[#E5EEEC] p-4 dark:border-zinc-800">
                <p className="font-semibold">Cancellation Policy</p>
                <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                  You may reschedule or cancel free of charge from this dashboard so waitlisted patients can claim the slot.
                </p>
              </div>

              <div>
                <p className="mb-2 font-semibold">Add to Calendar</p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" className="rounded-full text-xs" asChild>
                    <a
                      href={buildGoogleCalendarUrl(detailsAppt)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <CalendarPlus className="mr-1.5 size-3.5" />
                      Google Calendar
                      <ExternalLink className="ml-1 size-3" />
                    </a>
                  </Button>
                  <Button size="sm" variant="outline" className="rounded-full text-xs" asChild>
                    <a
                      href={buildOutlookCalendarUrl(detailsAppt)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <CalendarPlus className="mr-1.5 size-3.5" />
                      Outlook
                      <ExternalLink className="ml-1 size-3" />
                    </a>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="rounded-full text-xs"
                    onClick={() => downloadAppointmentIcs(detailsAppt)}
                  >
                    <Download className="mr-1.5 size-3.5" />
                    Apple / .ics File
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <Button size="sm" className="rounded-full bg-[#0D7A64] text-xs text-white hover:bg-[#0A6250]" asChild>
                  <a
                    href={buildDirectionsUrl(
                      detailsAppt.hospitalName,
                      detailsAppt.hospital_address,
                      detailsAppt.hospital_city,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MapPin className="mr-1.5 size-3.5" />
                    Get Directions
                  </a>
                </Button>
                {detailsAppt.hospital_phone && (
                  <Button size="sm" variant="outline" className="rounded-full text-xs" asChild>
                    <a href={`tel:${detailsAppt.hospital_phone.replace(/[^+\d]/g, "")}`}>
                      <Phone className="mr-1.5 size-3.5" />
                      Call Hospital
                    </a>
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Hospital Directions & Support Dialog for Active Queue */}
      <Dialog
        open={Boolean(hospitalInfoTarget)}
        onOpenChange={(open) => !open && setHospitalInfoTarget(null)}
      >
        <DialogContent className="max-w-md rounded-2xl border border-[#E5EEEC] bg-white text-[#13221C] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
              <Hospital className="size-5 text-[#0D7A64] dark:text-emerald-400" />
              {hospitalInfoTarget?.name}
            </DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 dark:text-zinc-400">
              Directions, counter guidance, and hospital contact
            </DialogDescription>
          </DialogHeader>
          {hospitalInfoTarget && (
            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-[#E5EEEC] bg-[#F7FAF9] p-3.5 space-y-1 dark:border-zinc-800 dark:bg-zinc-950/50">
                <p>
                  <strong>Address:</strong>{" "}
                  {[
                    hospitalInfoTarget.address,
                    hospitalInfoTarget.city,
                    hospitalInfoTarget.state,
                    hospitalInfoTarget.pincode,
                  ]
                    .filter(Boolean)
                    .join(", ") || "Main Campus OPD"}
                </p>
                {hospitalInfoTarget.floor && (
                  <p>
                    <strong>Floor:</strong> {hospitalInfoTarget.floor}
                  </p>
                )}
                {hospitalInfoTarget.counter && (
                  <p>
                    <strong>Assigned Desk:</strong> {hospitalInfoTarget.counter}
                  </p>
                )}
              </div>
              <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Patient parking is near the main outpatient wing. Have your QR pass ready at reception for fast check-in.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button size="sm" className="rounded-full bg-[#0D7A64] text-xs text-white hover:bg-[#0A6250]" asChild>
                  <a
                    href={buildDirectionsUrl(
                      hospitalInfoTarget.name,
                      hospitalInfoTarget.address,
                      hospitalInfoTarget.city,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MapPin className="mr-1.5 size-3.5" />
                    Open in Maps
                  </a>
                </Button>
                <Button size="sm" variant="outline" className="rounded-full text-xs" asChild>
                  <a
                    href={`tel:${(hospitalInfoTarget.phone || "+15552774580").replace(/[^+\d]/g, "")}`}
                  >
                    <Phone className="mr-1.5 size-3.5" />
                    Call Desk
                  </a>
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Accessible Action Receipt / Error Dialog (replaces browser alert()) */}
      <Dialog
        open={receiptDialog.open}
        onOpenChange={(open) => setReceiptDialog((prev) => ({ ...prev, open }))}
      >
        <DialogContent className="max-w-md rounded-2xl border border-[#E5EEEC] bg-white text-[#13221C] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
              {receiptDialog.variant === "success" ? (
                <ShieldCheck className="size-5 text-[#0D7A64] dark:text-emerald-400" />
              ) : (
                <AlertCircle className="size-5 text-red-600 dark:text-red-400" />
              )}
              {receiptDialog.title}
            </DialogTitle>
            <DialogDescription className="text-sm text-zinc-600 dark:text-zinc-300">
              {receiptDialog.description}
            </DialogDescription>
          </DialogHeader>
          {receiptDialog.referenceId && (
            <p className="rounded-xl border border-[#E5EEEC] bg-[#F7FAF9] px-3.5 py-2 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-950/50">
              Reference ID: {receiptDialog.referenceId}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              onClick={() => setReceiptDialog((prev) => ({ ...prev, open: false }))}
              className="rounded-full bg-[#0D7A64] text-white hover:bg-[#0A6250]"
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* QR Pass Modal for Active Queue */}
      <QRCodePopup
        isOpen={Boolean(qrModalQueue)}
        onClose={() => setQrModalQueue(null)}
        qrCode={qrModalQueue?.qr_code || ""}
        tokenNumber={qrModalQueue?.token_number || 0}
        patientName={qrModalQueue?.patient_name || user.fullName || "Patient"}
        hospitalName={qrModalQueue?.hospital_name || "Hospital"}
        departmentName={qrModalQueue?.department_name || qrModalQueue?.treatment_type || "OPD"}
        doctorName={formatDoctorDisplayName(qrModalQueue?.doctor_name)}
        estimatedWaitTime={qrModalQueue?.estimated_wait_time || 0}
        position={qrModalQueue?.position || 1}
        isEmergency={Boolean(qrModalQueue?.is_emergency)}
      />

      <EmergencyCareModal
        isOpen={emergencyModalOpen}
        onClose={() => setEmergencyModalOpen(false)}
        onEmergencyCreated={() => {
          fetchAll(true);
          fetchNotificationsAndFeedback();
        }}
      />

      {isSignedIn && user && (
        <PatientNotification
          patientId={user.id}
          browserPushEnabled={preferences.browserPush}
        />
      )}
    </div>
  );
}
