"use client";

import { useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Hospital,
  PhoneCall,
  ShieldAlert,
  Clock,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { QRCodePopup } from "@/components/QRCodePopup";
import PortalNavbar, { PATIENT_NAV_LINKS } from "@/components/PortalNavbar";

export default function EmergencyPage() {
  const { user, isLoaded, isSignedIn } = useUser();
  const router = useRouter();

  const [hospitals, setHospitals] = useState<any[]>([]);
  const [loadingHospitals, setLoadingHospitals] = useState(true);
  const [hospitalId, setHospitalId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrData, setQrData] = useState<any>(null);
  const [showQR, setShowQR] = useState(false);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.push("/sign-in");
      return;
    }
    const role = user?.publicMetadata?.role as string | undefined;
    if (role === "admin") {
      router.replace("/admin");
      return;
    }
    if (role === "doctor") {
      router.replace("/doctor");
      return;
    }
    if (user) {
      loadHospitals();
    }
  }, [isLoaded, isSignedIn, user, router]);

  const loadHospitals = async () => {
    setLoadingHospitals(true);
    try {
      const response = await fetch("/backend-api/hospitals", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to load hospitals");
      const list = result.data || [];
      setHospitals(list);
      if (list.length === 1) {
        setHospitalId(list[0].id);
      }
    } catch (err: any) {
      setError(err.message || "Unable to load hospitals.");
    } finally {
      setLoadingHospitals(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!hospitalId) {
      setError("Please select a hospital before activating emergency priority.");
      return;
    }
    if (!user) return;

    const patientName = user.fullName || user.firstName || "Emergency Patient";

    setSubmitting(true);
    try {
      const ensureRes = await fetch("/backend-api/ensure-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          name: patientName,
          email: user.primaryEmailAddress?.emailAddress || `${user.id}@mediqueue.local`,
        }),
      });
      if (!ensureRes.ok) {
        const ensureErr = await ensureRes.json().catch(() => null);
        throw new Error(ensureErr?.error || "Failed to verify patient profile.");
      }

      const response = await fetch("/backend-api/emergency-queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hospitalId,
          patientName,
          emergencyType: "Emergency Intake",
          severity: "high",
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to activate emergency priority.");
      }

      setQrData({
        qrCode: data.qr_code || data.qrCode || "",
        tokenNumber: data.token_number || data.tokenNumber || 0,
        patientName: data.patient_name || data.patientName || patientName,
        hospitalName: data.hospitalName || "Hospital",
        departmentName: data.departmentName || "Emergency",
        doctorName: data.doctorName || "Emergency Team",
        estimatedWaitTime: 0,
        position: 1,
        isEmergency: true,
      });
      setShowQR(true);
    } catch (err: any) {
      setError(err.message || "Could not create emergency queue entry.");
    } finally {
      setSubmitting(false);
    }
  };

  const role = user?.publicMetadata?.role as string | undefined;
  if (!isLoaded || !isSignedIn || role === "admin" || role === "doctor") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#090D16]">
        <Loader2 className="h-10 w-10 animate-spin text-red-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50/60 via-white to-rose-50/40 dark:from-[#090D16] dark:via-[#110C12] dark:to-[#0B1120] text-zinc-900 dark:text-zinc-100 transition-colors duration-300">
      <PortalNavbar
        links={PATIENT_NAV_LINKS}
        brandSub="Emergency"
        rightAction={
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold">
            <AlertTriangle className="h-3 w-3" />
            Priority #1
          </span>
        }
      />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
        {/* Urgent Ambulance Advisory Banner */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-600 text-white p-5 shadow-lg shadow-red-600/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-xl bg-white/15 shrink-0">
              <PhoneCall className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="font-bold text-base sm:text-lg">Life-Threatening Emergency?</h2>
              <p className="text-xs sm:text-sm text-red-100 mt-0.5">
                If the patient is unconscious, not breathing, or experiencing severe trauma, call emergency ambulance services (108 / 112) immediately while activating hospital priority intake below.
              </p>
            </div>
          </div>
          <a
            href="tel:108"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white text-red-700 font-bold text-xs sm:text-sm hover:bg-red-50 transition-colors shrink-0"
          >
            <PhoneCall className="h-4 w-4" />
            Call 108
          </a>
        </motion.div>

        {/* Active Emergency Success Banner */}
        {qrData && (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-emerald-900 dark:text-emerald-200">
                  Emergency Priority #1 Active — Token #{qrData.tokenNumber}
                </p>
                <p className="text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 mt-0.5">
                  {qrData.hospitalName} · {qrData.departmentName} · Assigned: {qrData.doctorName}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button type="button" variant="outline" onClick={() => setShowQR(true)} className="rounded-xl text-xs font-semibold">
                View QR Pass
              </Button>
              <Link href="/digital-waiting-room">
                <Button type="button" className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">
                  Open Waiting Room
                </Button>
              </Link>
            </div>
          </motion.div>
        )}

        {/* Emergency Priority Form */}
        <Card className="border border-red-100 dark:border-zinc-800 shadow-xl rounded-2xl bg-white/95 dark:bg-zinc-900/95 overflow-hidden">
          <CardHeader className="bg-gradient-to-r from-red-50/80 to-rose-50/50 dark:from-red-950/30 dark:to-zinc-900 border-b border-red-100 dark:border-zinc-800 px-6 py-5">
            <CardTitle className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-red-600 dark:text-red-400" />
              Priority #1 Emergency Queue Check-In
            </CardTitle>
            <CardDescription className="text-slate-600 dark:text-zinc-400">
              Choose only the hospital. The system assigns one of its two fixed emergency doctors automatically.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-6 sm:p-8">
            {error && (
              <div className="mb-6 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-sm font-medium text-red-800 dark:text-red-300 flex items-start gap-2.5">
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-zinc-300">
                  Select Hospital <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Hospital className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={hospitalId}
                    onChange={(e) => setHospitalId(e.target.value)}
                    required
                    disabled={loadingHospitals || hospitals.length === 0}
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 disabled:opacity-60"
                  >
                    <option value="">
                      {loadingHospitals
                        ? "Loading hospitals..."
                        : hospitals.length === 0
                        ? "No active hospitals available"
                        : "Choose nearest hospital..."}
                    </option>
                    {hospitals.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} — {h.city}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 rounded-xl p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-300 mb-2">
                  <Clock className="h-4 w-4 text-red-600" />
                  Automatic Emergency Protocol
                </div>
                <ul className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400 grid sm:grid-cols-2 gap-1.5">
                  <li>• Assigned #1 queue priority immediately</li>
                  <li>• Zero estimated wait time</li>
                  <li>• Auto-assigned to one of two emergency doctors</li>
                  <li>• Assigned doctor and admin alerted instantly</li>
                </ul>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Link href="/dashboard" className="sm:w-40">
                  <Button type="button" variant="outline" className="w-full py-6 rounded-xl">
                    Cancel
                  </Button>
                </Link>
                <Button
                  type="submit"
                  disabled={submitting || loadingHospitals || hospitals.length === 0}
                  className="flex-1 py-6 text-base font-bold rounded-xl bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/25"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                      Activating Emergency Priority...
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-5 w-5 mr-2" />
                      Activate Emergency Priority (#1)
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>

      <QRCodePopup
        isOpen={showQR}
        onClose={() => setShowQR(false)}
        qrCode={qrData?.qrCode || ""}
        tokenNumber={qrData?.tokenNumber || 0}
        patientName={qrData?.patientName || ""}
        hospitalName={qrData?.hospitalName || ""}
        departmentName={qrData?.departmentName || ""}
        doctorName={qrData?.doctorName || ""}
        estimatedWaitTime={0}
        position={1}
        isEmergency={true}
      />
    </div>
  );
}
