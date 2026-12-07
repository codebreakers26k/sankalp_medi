"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Bell,
  Calendar,
  CheckCircle2,
  Download,
  HeartPulse,
  Hospital,
  MessageSquare,
  Plus,
  Shield,
  Star,
  Trash2,
  Users,
} from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";
import {
  downloadVisitSummary,
  formatDoctorDisplayName,
  normalizeDateKey,
  type AppointmentRecord,
  type FamilyMember,
  type FeedbackRecord,
  type MedicalProfile,
  type PatientPreferences,
  type QueueRecord,
} from "@/lib/patient-portal";

interface RecordsAndCareTabProps {
  patientName: string;
  patientEmail: string;
  queueHistory: QueueRecord[];
  appointments: AppointmentRecord[];
  medicalProfile: MedicalProfile;
  preferences: PatientPreferences;
  feedbackList: FeedbackRecord[];
  onSaveMedicalProfile: (profile: MedicalProfile) => Promise<boolean>;
  onSavePreferences: (partial: Partial<PatientPreferences>) => Promise<boolean>;
  onSubmitFeedback: (payload: {
    rating: number;
    category: string;
    comment: string;
    referenceType: "visit" | "appointment" | "general";
    referenceId?: string;
    hospitalId?: string;
    doctorId?: string;
  }) => Promise<boolean>;
  onEnablePush: () => void;
  highContrast?: boolean;
}

export function RecordsAndCareTab({
  patientName,
  patientEmail,
  queueHistory,
  appointments,
  medicalProfile,
  preferences,
  feedbackList,
  onSaveMedicalProfile,
  onSavePreferences,
  onSubmitFeedback,
  onEnablePush,
  highContrast = false,
}: RecordsAndCareTabProps) {
  const { isDark } = useTheme();
  const [medDraft, setMedDraft] = useState<MedicalProfile>(medicalProfile);
  const [medSaving, setMedSaving] = useState(false);
  const [medStatus, setMedStatus] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [hospitals, setHospitals] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [prefHospitalId, setPrefHospitalId] = useState(preferences.preferredHospitalId || "");
  const [prefDepartmentId, setPrefDepartmentId] = useState(preferences.preferredDepartmentId || "");
  const [prefDoctorId, setPrefDoctorId] = useState(preferences.preferredDoctorId || "");
  const [prefSaving, setPrefSaving] = useState(false);
  const [prefMessage, setPrefMessage] = useState<string | null>(null);

  const [familyDraft, setFamilyDraft] = useState({ name: "", relation: "Parent", age: "" });

  const [fbRating, setFbRating] = useState(5);
  const [fbCategory, setFbCategory] = useState("care_quality");
  const [fbComment, setFbComment] = useState("");
  const [fbReference, setFbReference] = useState("");
  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [fbStatus, setFbStatus] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    setMedDraft(medicalProfile);
  }, [medicalProfile]);

  useEffect(() => {
    setPrefHospitalId(preferences.preferredHospitalId || "");
    setPrefDepartmentId(preferences.preferredDepartmentId || "");
    setPrefDoctorId(preferences.preferredDoctorId || "");
  }, [preferences.preferredHospitalId, preferences.preferredDepartmentId, preferences.preferredDoctorId]);

  useEffect(() => {
    fetch("/backend-api/hospitals", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((res) => {
        if (res?.data) setHospitals(res.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!prefHospitalId) {
      setDepartments([]);
      return;
    }
    fetch(`/backend-api/departments?hospitalId=${encodeURIComponent(prefHospitalId)}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((res) => setDepartments(res?.data || []))
      .catch(() => setDepartments([]));
  }, [prefHospitalId]);

  useEffect(() => {
    if (!prefDepartmentId) {
      setDoctors([]);
      return;
    }
    fetch(`/backend-api/doctors?departmentId=${encodeURIComponent(prefDepartmentId)}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((res) => setDoctors(res?.data || []))
      .catch(() => setDoctors([]));
  }, [prefDepartmentId]);

  const cardSurface = highContrast
    ? isDark
      ? "bg-zinc-950 border-2 border-zinc-500 text-zinc-100 rounded-2xl shadow-none"
      : "bg-white border-2 border-[#13221C] text-[#13221C] rounded-2xl shadow-none"
    : isDark
      ? "bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-2xl shadow-xs"
      : "bg-white border border-[#E5EEEC] text-[#13221C] rounded-2xl shadow-2xs";

  const inputClass = `w-full rounded-xl border px-3.5 py-2.5 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D7A64]/25 focus:border-[#0D7A64] ${
    isDark
      ? "border-zinc-700 bg-zinc-950 text-zinc-100 placeholder:text-zinc-500"
      : "border-[#DCE6E2] bg-[#FAF8F5] text-[#13221C] placeholder:text-zinc-400"
  }`;

  const completedQueues = queueHistory.filter((q) => q.status === "completed");
  const today = new Date().toISOString().slice(0, 10);
  const completedAppointments = appointments.filter(
    (a) => a.status === "completed" || (a.status !== "cancelled" && normalizeDateKey(a.date) < today),
  );

  // Build follow-up recommendation from most recent completed visit or appointment
  const latestVisit = completedAppointments[0] || completedQueues[0] || null;
  const latestDoctorName =
    completedAppointments[0]?.doctorName ?? completedQueues[0]?.doctor_name ?? null;

  const handleSaveMed = async (e: React.FormEvent) => {
    e.preventDefault();
    setMedSaving(true);
    setMedStatus(null);
    const ok = await onSaveMedicalProfile(medDraft);
    setMedSaving(false);
    setMedStatus(
      ok
        ? { type: "ok", text: "Medical profile saved." }
        : { type: "err", text: "Could not save medical profile. Please ensure your profile is initialized." },
    );
  };

  const handleSavePreferred = async () => {
    setPrefSaving(true);
    setPrefMessage(null);
    const hObj = hospitals.find((h) => h.id === prefHospitalId);
    const depObj = departments.find((d) => d.id === prefDepartmentId);
    const docObj = doctors.find((d) => d.id === prefDoctorId);
    const ok = await onSavePreferences({
      preferredHospitalId: prefHospitalId,
      preferredHospitalName: hObj?.name || "",
      preferredDepartmentId: prefDepartmentId,
      preferredDepartmentName: depObj?.name || "",
      preferredDoctorId: prefDoctorId,
      preferredDoctorName: docObj?.name || "",
    });
    setPrefSaving(false);
    setPrefMessage(ok ? "Preferred care team saved." : "Could not save preferred care team.");
  };

  const handleAddFamilyMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyDraft.name.trim()) return;
    const next: FamilyMember[] = [
      ...preferences.familyMembers,
      {
        id: `${Date.now()}`,
        name: familyDraft.name.trim(),
        relation: familyDraft.relation,
        age: familyDraft.age.trim() || undefined,
      },
    ];
    await onSavePreferences({ familyMembers: next });
    setFamilyDraft({ name: "", relation: "Parent", age: "" });
  };

  const handleRemoveFamilyMember = async (id: string) => {
    const next = preferences.familyMembers.filter((m) => m.id !== id);
    await onSavePreferences({ familyMembers: next });
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbComment.trim()) {
      setFbStatus({ type: "err", text: "Please write a brief note before submitting." });
      return;
    }
    setFbSubmitting(true);
    setFbStatus(null);
    const selectedAppt = completedAppointments.find((a) => a.id === fbReference);
    const selectedQueue = completedQueues.find((q) => q.id === fbReference);
    const ok = await onSubmitFeedback({
      rating: fbRating,
      category: fbCategory,
      comment: fbComment.trim(),
      referenceType: selectedAppt ? "appointment" : selectedQueue ? "visit" : "general",
      referenceId: fbReference || undefined,
      hospitalId: selectedAppt?.hospital_id || selectedQueue?.hospital_id,
      doctorId: selectedAppt?.doctor_id || selectedQueue?.doctor_id,
    });
    setFbSubmitting(false);
    if (ok) {
      setFbComment("");
      setFbReference("");
      setFbStatus({ type: "ok", text: "Thank you. Your feedback has been recorded." });
    } else {
      setFbStatus({ type: "err", text: "Could not submit feedback right now." });
    }
  };

  return (
    <div className="space-y-8">
      {/* Row 1: Medical Profile & Follow-up Guidance */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className={`lg:col-span-7 ${cardSurface}`}>
          <CardHeader className="border-b border-[#E5EEEC] px-6 py-5 dark:border-zinc-800">
            <CardTitle className="flex items-center gap-2 text-lg font-semibold">
              <HeartPulse className="size-5 text-[#0D7A64] dark:text-emerald-400" />
              Medical Profile
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
              Keep your allergies, medications, and emergency contact ready for clinic intake.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleSaveMed} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                    Blood Group
                  </label>
                  <select
                    value={medDraft.bloodGroup}
                    onChange={(e) => setMedDraft({ ...medDraft, bloodGroup: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Select blood group</option>
                    {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                    Known Allergies
                  </label>
                  <input
                    type="text"
                    value={medDraft.allergies}
                    onChange={(e) => setMedDraft({ ...medDraft, allergies: e.target.value })}
                    placeholder="e.g., Penicillin, Peanuts, None"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                    Ongoing Conditions
                  </label>
                  <input
                    type="text"
                    value={medDraft.conditions}
                    onChange={(e) => setMedDraft({ ...medDraft, conditions: e.target.value })}
                    placeholder="e.g., Hypertension, Asthma"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                    Current Medications
                  </label>
                  <input
                    type="text"
                    value={medDraft.medications}
                    onChange={(e) => setMedDraft({ ...medDraft, medications: e.target.value })}
                    placeholder="e.g., Metformin 500mg"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                    Emergency Contact Name
                  </label>
                  <input
                    type="text"
                    value={medDraft.emergencyContactName}
                    onChange={(e) =>
                      setMedDraft({ ...medDraft, emergencyContactName: e.target.value })
                    }
                    placeholder="Full name"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                    Emergency Contact Phone
                  </label>
                  <input
                    type="tel"
                    value={medDraft.emergencyContactPhone}
                    onChange={(e) =>
                      setMedDraft({ ...medDraft, emergencyContactPhone: e.target.value })
                    }
                    placeholder="+91 98765 43210"
                    className={inputClass}
                  />
                </div>
              </div>

              {medStatus && (
                <p
                  role="status"
                  className={`rounded-xl px-3 py-2 text-xs font-medium ${
                    medStatus.type === "ok"
                      ? "bg-[#EFF5F3] text-[#0D7A64] dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
                  }`}
                >
                  {medStatus.text}
                </p>
              )}

              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={medSaving}
                  className="rounded-full bg-[#0D7A64] px-5 text-white hover:bg-[#0A6250]"
                >
                  {medSaving ? "Saving..." : "Save Medical Profile"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Follow-up Recommendation + Preferred Care Team */}
        <div className="space-y-6 lg:col-span-5">
          <Card className={cardSurface}>
            <CardHeader className="border-b border-[#E5EEEC] px-6 py-5 dark:border-zinc-800">
              <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                <Calendar className="size-5 text-[#0D7A64] dark:text-emerald-400" />
                Follow-Up Recommendation
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              {latestVisit ? (
                <div className="space-y-3">
                  <p className="text-sm leading-relaxed">
                    Based on your recent visit{" "}
                    {latestDoctorName ? `with ${formatDoctorDisplayName(latestDoctorName)}` : ""}
                    , consider booking a routine follow-up in 2–4 weeks if symptoms persist.
                  </p>
                  <Button
                    size="sm"
                    className="rounded-full bg-[#0D7A64] text-white hover:bg-[#0A6250]"
                    asChild
                  >
                    <Link href="/book-appointment">Schedule Follow-Up</Link>
                  </Button>
                </div>
              ) : (
                <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  Follow-up suggestions will appear here once you complete a clinic visit or appointment.
                </p>
              )}
            </CardContent>
          </Card>

          <Card className={cardSurface}>
            <CardHeader className="border-b border-[#E5EEEC] px-6 py-5 dark:border-zinc-800">
              <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                <Hospital className="size-5 text-[#0D7A64] dark:text-emerald-400" />
                Preferred Care Team
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                Save your usual hospital, department, and doctor for faster booking.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 p-6">
              <select
                value={prefHospitalId}
                onChange={(e) => {
                  setPrefHospitalId(e.target.value);
                  setPrefDepartmentId("");
                  setPrefDoctorId("");
                }}
                aria-label="Preferred hospital"
                className={inputClass}
              >
                <option value="">Choose preferred hospital...</option>
                {hospitals.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>

              <select
                value={prefDepartmentId}
                onChange={(e) => {
                  setPrefDepartmentId(e.target.value);
                  setPrefDoctorId("");
                }}
                disabled={!prefHospitalId}
                aria-label="Preferred department"
                className={inputClass}
              >
                <option value="">Choose preferred department...</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>

              <select
                value={prefDoctorId}
                onChange={(e) => setPrefDoctorId(e.target.value)}
                disabled={!prefDepartmentId}
                aria-label="Preferred doctor"
                className={inputClass}
              >
                <option value="">Choose preferred doctor...</option>
                {doctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {formatDoctorDisplayName(doc.name)} ({doc.specialization})
                  </option>
                ))}
              </select>

              {prefMessage && (
                <p className="text-xs font-medium text-[#0D7A64] dark:text-emerald-400">
                  {prefMessage}
                </p>
              )}

              <Button
                type="button"
                variant="outline"
                onClick={handleSavePreferred}
                disabled={prefSaving}
                className="w-full rounded-full border-[#CFE6DF] text-[#0D7A64] hover:bg-[#EFF5F3] dark:border-zinc-700 dark:text-emerald-400"
              >
                {prefSaving ? "Saving..." : "Save Preferred Care Team"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Row 2: Real Visit History & Downloadable Visit Summaries */}
      <Card className={cardSurface}>
        <CardHeader className="border-b border-[#E5EEEC] px-6 py-5 dark:border-zinc-800">
          <CardTitle className="flex items-center gap-2 text-lg font-semibold">
            <Activity className="size-5 text-[#0D7A64] dark:text-emerald-400" />
            Visit History &amp; Summary Receipts
          </CardTitle>
          <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
            Your completed consultations and downloadable visit summaries. Clinical prescriptions or lab PDFs uploaded by your clinic will appear here when issued.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          {completedQueues.length === 0 && completedAppointments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#DCE6E2] p-8 text-center dark:border-zinc-800">
              <p className="text-sm font-medium">No completed visits recorded yet</p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Once you complete a queue consultation or appointment, your visit summary will be available here.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {completedQueues.slice(0, 6).map((q) => (
                <div
                  key={`visit-${q.id}`}
                  className={`flex items-start justify-between gap-3 rounded-xl border p-4 ${
                    isDark ? "border-zinc-800 bg-zinc-950/50" : "border-[#E5EEEC] bg-[#FAF8F5]"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#0D7A64] dark:text-emerald-400">
                      Queue Visit · Token #{q.token_number}
                    </p>
                    <p className="mt-1 truncate text-sm font-semibold">
                      {q.hospital_name || "Hospital"} — {q.department_name || "OPD"}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                      {formatDoctorDisplayName(q.doctor_name)} ·{" "}
                      {new Date(q.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="shrink-0 rounded-full text-xs"
                    onClick={() =>
                      downloadVisitSummary(`mediqueue-visit-${q.token_number}.txt`, [
                        "MediQueue Pro — Visit Summary",
                        `Patient: ${patientName} (${patientEmail})`,
                        `Token: #${q.token_number}`,
                        `Hospital: ${q.hospital_name || "Hospital"}`,
                        `Department: ${q.department_name || "OPD"}`,
                        `Doctor: ${formatDoctorDisplayName(q.doctor_name)}`,
                        `Service: ${q.treatment_type || "Consultation"}`,
                        `Status: ${q.status}`,
                        `Date: ${new Date(q.created_at).toLocaleString()}`,
                      ])
                    }
                  >
                    <Download className="mr-1.5 size-3.5" />
                    Summary
                  </Button>
                </div>
              ))}

              {completedAppointments.slice(0, 6).map((a) => (
                <div
                  key={`appt-hist-${a.id}`}
                  className={`flex items-start justify-between gap-3 rounded-xl border p-4 ${
                    isDark ? "border-zinc-800 bg-zinc-950/50" : "border-[#E5EEEC] bg-[#FAF8F5]"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#0D7A64] dark:text-emerald-400">
                      Appointment · {a.status}
                    </p>
                    <p className="mt-1 truncate text-sm font-semibold">
                      {formatDoctorDisplayName(a.doctorName)}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                      {a.hospitalName || "Hospital"} · {normalizeDateKey(a.date)} at {a.time_slot}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="shrink-0 rounded-full text-xs"
                    onClick={() =>
                      downloadVisitSummary(`mediqueue-appointment-${normalizeDateKey(a.date)}.txt`, [
                        "MediQueue Pro — Appointment Record",
                        `Patient: ${patientName} (${patientEmail})`,
                        `Doctor: ${formatDoctorDisplayName(a.doctorName)}`,
                        `Hospital: ${a.hospitalName || "Hospital"}`,
                        `Department: ${a.departmentName || "OPD"}`,
                        `Date & Time: ${normalizeDateKey(a.date)} at ${a.time_slot}`,
                        `Status: ${a.status}`,
                      ])
                    }
                  >
                    <Download className="mr-1.5 size-3.5" />
                    Receipt
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Row 3: Family Members + Reminders & Privacy Controls */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className={cardSurface}>
          <CardHeader className="border-b border-[#E5EEEC] px-6 py-5 dark:border-zinc-800">
            <CardTitle className="flex items-center gap-2 text-lg font-semibold">
              <Users className="size-5 text-[#0D7A64] dark:text-emerald-400" />
              Family Members
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
              Keep family details handy when booking or checking in at reception.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 p-6">
            <form onSubmit={handleAddFamilyMember} className="grid gap-2.5 sm:grid-cols-12">
              <input
                type="text"
                value={familyDraft.name}
                onChange={(e) => setFamilyDraft({ ...familyDraft, name: e.target.value })}
                placeholder="Member full name"
                className={`${inputClass} sm:col-span-5`}
              />
              <select
                value={familyDraft.relation}
                onChange={(e) => setFamilyDraft({ ...familyDraft, relation: e.target.value })}
                className={`${inputClass} sm:col-span-4`}
              >
                <option value="Parent">Parent</option>
                <option value="Spouse">Spouse</option>
                <option value="Child">Child</option>
                <option value="Sibling">Sibling</option>
                <option value="Other">Other</option>
              </select>
              <Button
                type="submit"
                className="rounded-xl bg-[#0D7A64] text-white hover:bg-[#0A6250] sm:col-span-3"
              >
                <Plus className="mr-1 size-4" />
                Add
              </Button>
            </form>

            {preferences.familyMembers.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                No family members added yet.
              </p>
            ) : (
              <div className="space-y-2">
                {preferences.familyMembers.map((member) => (
                  <div
                    key={member.id}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm ${
                      isDark ? "border-zinc-800 bg-zinc-950/50" : "border-[#E5EEEC] bg-[#FAF8F5]"
                    }`}
                  >
                    <div>
                      <span className="font-medium">{member.name}</span>
                      <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">
                        {member.relation}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveFamilyMember(member.id)}
                      aria-label={`Remove ${member.name}`}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className={cardSurface}>
          <CardHeader className="border-b border-[#E5EEEC] px-6 py-5 dark:border-zinc-800">
            <CardTitle className="flex items-center gap-2 text-lg font-semibold">
              <Bell className="size-5 text-[#0D7A64] dark:text-emerald-400" />
              Reminders &amp; Privacy Consent
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
              Control turn alerts, reminder channels, and waiting room privacy.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 p-6 text-sm">
            <div className="flex items-center justify-between rounded-xl border border-[#E5EEEC] px-3.5 py-2.5 dark:border-zinc-800">
              <div>
                <p className="font-medium">Browser push notifications</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Alert when called or when 2 patients remain ahead
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant={preferences.browserPush ? "outline" : "default"}
                onClick={onEnablePush}
                className={
                  preferences.browserPush
                    ? "rounded-full text-xs"
                    : "rounded-full bg-[#0D7A64] text-xs text-white hover:bg-[#0A6250]"
                }
              >
                {preferences.browserPush ? "Active" : "Enable"}
              </Button>
            </div>

            {[
              {
                key: "remindFewAhead" as const,
                title: "Near-turn alert",
                desc: "Notify when 2 or fewer patients remain ahead of you",
              },
              {
                key: "remindBeforeAppointment" as const,
                title: "Appointment reminders",
                desc: "Show reminder banner on the day of your scheduled visit",
              },
              {
                key: "smsReminders" as const,
                title: "SMS reminder opt-in",
                desc: "Allow clinic SMS queue alerts to your profile mobile number",
              },
              {
                key: "whatsappReminders" as const,
                title: "WhatsApp reminder opt-in",
                desc: "Allow WhatsApp token updates when supported by the hospital",
              },
              {
                key: "maskWaitingRoomName" as const,
                title: "Mask name on public waiting room screens",
                desc: "Display token number and masked initials on shared displays",
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E5EEEC] px-3.5 py-2.5 dark:border-zinc-800"
              >
                <div className="pr-3">
                  <p className="font-medium">{item.title}</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">{item.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(preferences[item.key])}
                  onChange={(e) => onSavePreferences({ [item.key]: e.target.checked })}
                  className="size-4 shrink-0 accent-[#0D7A64]"
                />
              </label>
            ))}

            <div className="flex items-center gap-2 pt-1 text-xs text-zinc-500 dark:text-zinc-400">
              <Shield className="size-3.5 text-[#0D7A64] dark:text-emerald-400" />
              <span>Your preferences are saved securely to your patient profile.</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 4: Post-Visit Feedback & Complaints */}
      <Card className={cardSurface}>
        <CardHeader className="border-b border-[#E5EEEC] px-6 py-5 dark:border-zinc-800">
          <CardTitle className="flex items-center gap-2 text-lg font-semibold">
            <MessageSquare className="size-5 text-[#0D7A64] dark:text-emerald-400" />
            Visit Feedback &amp; Concerns
          </CardTitle>
          <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
            Share feedback or report an issue about your queue or consultation experience.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 p-6 lg:grid-cols-12">
          <form onSubmit={handleFeedbackSubmit} className="space-y-4 lg:col-span-6">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Rating
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setFbRating(star)}
                    aria-label={`Rate ${star} out of 5`}
                    className="rounded-lg p-1.5 transition-colors hover:bg-[#EFF5F3] dark:hover:bg-zinc-800"
                  >
                    <Star
                      className={`size-5 ${
                        star <= fbRating
                          ? "fill-amber-400 text-amber-400"
                          : "text-zinc-300 dark:text-zinc-700"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  Category
                </label>
                <select
                  value={fbCategory}
                  onChange={(e) => setFbCategory(e.target.value)}
                  className={inputClass}
                >
                  <option value="care_quality">Care Quality</option>
                  <option value="wait_time">Wait Time</option>
                  <option value="facility">Facility &amp; Staff</option>
                  <option value="complaint">Complaint / Issue</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  Related Visit (optional)
                </label>
                <select
                  value={fbReference}
                  onChange={(e) => setFbReference(e.target.value)}
                  className={inputClass}
                >
                  <option value="">General experience</option>
                  {completedQueues.map((q) => (
                    <option key={q.id} value={q.id}>
                      Token #{q.token_number} ({q.hospital_name || "Clinic"})
                    </option>
                  ))}
                  {completedAppointments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {formatDoctorDisplayName(a.doctorName)} ({normalizeDateKey(a.date)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Your Feedback
              </label>
              <textarea
                rows={3}
                value={fbComment}
                onChange={(e) => setFbComment(e.target.value)}
                placeholder="Tell us what went well or what we can improve..."
                className={inputClass}
              />
            </div>

            {fbStatus && (
              <p
                role="status"
                className={`rounded-xl px-3 py-2 text-xs font-medium ${
                  fbStatus.type === "ok"
                    ? "bg-[#EFF5F3] text-[#0D7A64] dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
                }`}
              >
                {fbStatus.text}
              </p>
            )}

            <Button
              type="submit"
              disabled={fbSubmitting}
              className="rounded-full bg-[#0D7A64] px-5 text-white hover:bg-[#0A6250]"
            >
              {fbSubmitting ? "Submitting..." : "Submit Feedback"}
            </Button>
          </form>

          <div className="space-y-3 lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Submitted Feedback
            </p>
            {feedbackList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#DCE6E2] p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                No feedback submitted yet.
              </div>
            ) : (
              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                {feedbackList.map((fb) => (
                  <div
                    key={fb.id}
                    className={`rounded-xl border p-3.5 text-xs ${
                      isDark ? "border-zinc-800 bg-zinc-950/50" : "border-[#E5EEEC] bg-[#FAF8F5]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <CheckCircle2 className="size-3.5 text-[#0D7A64] dark:text-emerald-400" />
                        {fb.category.replace("_", " ")} · {fb.rating}/5
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        {new Date(fb.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-zinc-600 dark:text-zinc-300">
                      {fb.comment}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
