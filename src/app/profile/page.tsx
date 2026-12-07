"use client";

import { useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Activity,
  Calendar,
  Edit,
  Hospital,
  Mail,
  Phone,
  Save,
  Shield,
  User,
  X,
} from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";
import {
  PatientMobileBottomNav,
  PatientPortalHeader,
} from "@/components/patient/PatientPortalHeader";
import {
  formatDoctorDisplayName,
  normalizeDateKey,
  type AppointmentRecord,
  type QueueRecord,
} from "@/lib/patient-portal";

export default function ProfilePage() {
  const { user, isLoaded, isSignedIn } = useUser();
  const router = useRouter();
  const { isDark } = useTheme();

  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [profileData, setProfileData] = useState({
    name: "",
    email: "",
    mobile: "",
    patientId: "",
  });

  const [visitHistory, setVisitHistory] = useState<QueueRecord[]>([]);
  const [recentAppointments, setRecentAppointments] = useState<AppointmentRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      router.push("/sign-in");
      return;
    }
    if (!user) return;

    setProfileData({
      name: user.fullName || "",
      email: user.primaryEmailAddress?.emailAddress || "",
      mobile: user.phoneNumbers?.[0]?.phoneNumber || "",
      patientId: `PAT${user.id.slice(-8).toUpperCase()}`,
    });

    (async () => {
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
          const result = await res.json();
          if (result?.data) {
            setProfileData({
              name: result.data.name || user.fullName || "",
              email: result.data.email || user.primaryEmailAddress?.emailAddress || "",
              mobile: result.data.mobile || "",
              patientId: result.data.patient_id || `PAT${user.id.slice(-8).toUpperCase()}`,
            });
          }
        }
      } catch (err) {
        console.error("Could not load profile:", err);
      }

      try {
        const dashRes = await fetch("/backend-api/users/me/dashboard", { cache: "no-store" });
        if (dashRes.ok) {
          const dashJson = await dashRes.json();
          const qData: QueueRecord[] = dashJson?.data?.queue || [];
          const aData = (dashJson?.data?.appointments || []).map((a: any) => ({
            ...a,
            hospitalName: a.resolved_hospital_name || a.hospital_name,
            departmentName: a.resolved_department_name || a.department_name,
            doctorName: a.resolved_doctor_name || a.doctor_name,
          }));
          setVisitHistory(qData.slice(0, 6));
          setRecentAppointments(aData.slice(0, 6));
        }
      } catch {
        // Non-fatal
      } finally {
        setHistoryLoading(false);
      }
    })();
  }, [isLoaded, isSignedIn, user, router]);

  const handleSave = async () => {
    setSaving(true);
    setSaveFeedback(null);
    try {
      const response = await fetch("/backend-api/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: profileData.name, mobile: profileData.mobile }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save profile");
      setProfileData((current) => ({
        ...current,
        ...result.data,
        patientId: result.data.patient_id,
      }));
      setIsEditing(false);
      setSaveFeedback({ type: "ok", text: "Profile updated successfully." });
    } catch (error: any) {
      setSaveFeedback({ type: "err", text: error.message || "Could not save profile" });
    } finally {
      setSaving(false);
    }
  };

  if (!isLoaded || !isSignedIn || !user) {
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

  const cardClass = isDark
    ? "rounded-2xl border border-zinc-800 bg-zinc-900 text-zinc-100 shadow-xs"
    : "rounded-2xl border border-[#E5EEEC] bg-white text-[#13221C] shadow-2xs";

  return (
    <div
      className={`min-h-screen pb-20 lg:pb-12 transition-colors duration-300 ${
        isDark ? "bg-[#090D16] text-zinc-100" : "bg-[#FAF8F5] text-[#13221C]"
      }`}
    >
      <PatientPortalHeader activeRoute="profile" />

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0D7A64] dark:text-emerald-400">
              Patient Settings
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">
              Your{" "}
              <span className="font-serif italic font-normal text-[#0D7A64] dark:text-emerald-400">
                profile
              </span>{" "}
              &amp; history
            </h1>
            <p className={`mt-1 text-sm ${isDark ? "text-zinc-400" : "text-zinc-600"}`}>
              Manage your contact details and review your visits and appointments.
            </p>
          </div>
          <Button variant="outline" size="sm" className="rounded-full text-xs" asChild>
            <Link href="/dashboard?tab=records">Edit Medical Profile &amp; Preferences</Link>
          </Button>
        </div>

        <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          <Card className={`h-fit md:col-span-1 ${cardClass}`}>
            <CardHeader className="border-b border-[#E5EEEC] px-6 py-4 text-center dark:border-zinc-800">
              <CardTitle className="text-base font-semibold">Patient Pass ID</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center p-6">
              <div className="mb-4 flex size-28 items-center justify-center rounded-full bg-[#314E43] text-4xl font-bold text-white shadow-sm">
                {user.firstName?.[0] || user.fullName?.[0] || "P"}
              </div>
              <h2 className="text-center text-lg font-semibold">{profileData.name || user.fullName}</h2>
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#CFE6DF] bg-[#EFF5F3] px-3 py-1 text-xs font-semibold text-[#0D7A64] dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                <Shield className="size-3.5" />
                <span>ID: {profileData.patientId}</span>
              </div>
            </CardContent>
          </Card>

          <Card className={`md:col-span-2 ${cardClass}`}>
            <CardHeader className="border-b border-[#E5EEEC] px-6 py-4 dark:border-zinc-800">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-lg font-semibold">Personal Information</CardTitle>
                  <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                    Used for queue tokens, SMS alerts, and appointment confirmations
                  </CardDescription>
                </div>
                {!isEditing ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSaveFeedback(null);
                      setIsEditing(true);
                    }}
                    className="rounded-full text-xs"
                  >
                    <Edit className="mr-1.5 size-3.5" />
                    Edit
                  </Button>
                ) : (
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditing(false)}
                      className="rounded-full text-xs"
                    >
                      <X className="mr-1 size-3.5" />
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleSave}
                      disabled={saving}
                      className="rounded-full bg-[#0D7A64] text-xs text-white hover:bg-[#0A6250]"
                    >
                      <Save className="mr-1 size-3.5" />
                      {saving ? "Saving..." : "Save"}
                    </Button>
                  </div>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-4 p-6">
              {saveFeedback && (
                <p
                  role="status"
                  className={`rounded-xl px-3.5 py-2 text-xs font-medium ${
                    saveFeedback.type === "ok"
                      ? "bg-[#EFF5F3] text-[#0D7A64] dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
                  }`}
                >
                  {saveFeedback.text}
                </p>
              )}

              <div>
                <label className="mb-1.5 flex items-center text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  <User className="mr-1.5 size-3.5 text-[#0D7A64] dark:text-emerald-400" />
                  Full Name
                </label>
                {isEditing ? (
                  <input
                    type="text"
                    value={profileData.name}
                    onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:border-[#0D7A64] focus:outline-none ${
                      isDark
                        ? "border-zinc-700 bg-zinc-950 text-white"
                        : "border-[#DCE6E2] bg-[#FAF8F5] text-[#13221C]"
                    }`}
                  />
                ) : (
                  <p
                    className={`rounded-xl border px-3.5 py-2.5 text-sm font-medium ${
                      isDark ? "border-zinc-800 bg-zinc-950/50" : "border-[#E5EEEC] bg-[#FAF8F5]"
                    }`}
                  >
                    {profileData.name}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 flex items-center text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  <Mail className="mr-1.5 size-3.5 text-[#0D7A64] dark:text-emerald-400" />
                  Email Address
                </label>
                <p
                  className={`rounded-xl border px-3.5 py-2.5 text-sm ${
                    isDark ? "border-zinc-800 bg-zinc-950/50 text-zinc-300" : "border-[#E5EEEC] bg-[#FAF8F5] text-zinc-700"
                  }`}
                >
                  {profileData.email}
                </p>
                <p className="mt-1 text-[11px] text-zinc-400">Managed by Clerk authentication</p>
              </div>

              <div>
                <label className="mb-1.5 flex items-center text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  <Phone className="mr-1.5 size-3.5 text-[#0D7A64] dark:text-emerald-400" />
                  Mobile Number
                </label>
                {isEditing ? (
                  <input
                    type="tel"
                    value={profileData.mobile}
                    onChange={(e) => setProfileData({ ...profileData, mobile: e.target.value })}
                    placeholder="+91 9876543210"
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:border-[#0D7A64] focus:outline-none ${
                      isDark
                        ? "border-zinc-700 bg-zinc-950 text-white"
                        : "border-[#DCE6E2] bg-[#FAF8F5] text-[#13221C]"
                    }`}
                  />
                ) : (
                  <p
                    className={`rounded-xl border px-3.5 py-2.5 text-sm font-medium ${
                      isDark ? "border-zinc-800 bg-zinc-950/50" : "border-[#E5EEEC] bg-[#FAF8F5]"
                    }`}
                  >
                    {profileData.mobile || <span className="italic text-zinc-400">Not provided</span>}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 flex items-center text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  <Calendar className="mr-1.5 size-3.5 text-[#0D7A64] dark:text-emerald-400" />
                  Member Since
                </label>
                <p
                  className={`rounded-xl border px-3.5 py-2.5 text-sm font-medium ${
                    isDark ? "border-zinc-800 bg-zinc-950/50" : "border-[#E5EEEC] bg-[#FAF8F5]"
                  }`}
                >
                  {user.createdAt
                    ? new Date(user.createdAt).toLocaleDateString(undefined, {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })
                    : "N/A"}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Real Medical / Queue Visit History & Recent Appointments */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card className={cardClass}>
            <CardHeader className="border-b border-[#E5EEEC] px-6 py-4 dark:border-zinc-800">
              <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                <Hospital className="size-5 text-[#0D7A64] dark:text-emerald-400" />
                Visit &amp; Queue History
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                Your live and completed hospital queue visits
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              {historyLoading ? (
                <div className="space-y-2.5">
                  {[1, 2].map((n) => (
                    <div key={n} className="h-14 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" />
                  ))}
                </div>
              ) : visitHistory.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#DCE6E2] py-8 text-center dark:border-zinc-800">
                  <Activity className="mx-auto mb-2 size-8 text-zinc-300 dark:text-zinc-600" />
                  <p className="text-sm font-medium">No visit history yet</p>
                  <Button variant="link" className="mt-1 text-xs text-[#0D7A64] dark:text-emerald-400" asChild>
                    <Link href="/join-queue">Join a queue now</Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {visitHistory.map((q) => (
                    <div
                      key={q.id}
                      className={`flex items-center justify-between rounded-xl border p-3 text-xs ${
                        isDark ? "border-zinc-800 bg-zinc-950/50" : "border-[#E5EEEC] bg-[#FAF8F5]"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold">
                          Token #{q.token_number} · {q.hospital_name || "Clinic"}
                        </p>
                        <p className="mt-0.5 truncate text-zinc-500 dark:text-zinc-400">
                          {q.department_name || q.treatment_type || "OPD"} ·{" "}
                          {new Date(q.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="rounded-full border border-[#CFE6DF] bg-[#EFF5F3] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#0D7A64] dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                        {q.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className={cardClass}>
            <CardHeader className="border-b border-[#E5EEEC] px-6 py-4 dark:border-zinc-800">
              <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                <Calendar className="size-5 text-[#0D7A64] dark:text-emerald-400" />
                Recent Appointments
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                Your scheduled, completed, and cancelled appointments
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              {historyLoading ? (
                <div className="space-y-2.5">
                  {[1, 2].map((n) => (
                    <div key={n} className="h-14 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" />
                  ))}
                </div>
              ) : recentAppointments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#DCE6E2] py-8 text-center dark:border-zinc-800">
                  <Calendar className="mx-auto mb-2 size-8 text-zinc-300 dark:text-zinc-600" />
                  <p className="text-sm font-medium">No appointments yet</p>
                  <Button variant="link" className="mt-1 text-xs text-[#0D7A64] dark:text-emerald-400" asChild>
                    <Link href="/book-appointment">Book an appointment</Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {recentAppointments.map((a) => (
                    <div
                      key={a.id}
                      className={`flex items-center justify-between rounded-xl border p-3 text-xs ${
                        isDark ? "border-zinc-800 bg-zinc-950/50" : "border-[#E5EEEC] bg-[#FAF8F5]"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold">{formatDoctorDisplayName(a.doctorName)}</p>
                        <p className="mt-0.5 truncate text-zinc-500 dark:text-zinc-400">
                          {a.hospitalName || "Clinic"} · {normalizeDateKey(a.date)} at {a.time_slot}
                        </p>
                      </div>
                      <span className="rounded-full border border-[#CFE6DF] bg-[#EFF5F3] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#0D7A64] dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                        {a.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      <PatientMobileBottomNav activeRoute="profile" />
    </div>
  );
}
