"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import {
  AlertTriangle,
  Hospital,
  PhoneCall,
  ShieldAlert,
  Clock,
  CheckCircle2,
  Loader2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { QRCodePopup } from "@/components/QRCodePopup";

interface EmergencyCareModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEmergencyCreated?: () => void;
}

export function EmergencyCareModal({
  isOpen,
  onClose,
  onEmergencyCreated,
}: EmergencyCareModalProps) {
  const { user } = useUser();

  const [hospitals, setHospitals] = useState<any[]>([]);
  const [loadingHospitals, setLoadingHospitals] = useState(false);
  const [hospitalId, setHospitalId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrData, setQrData] = useState<any>(null);
  const [showQR, setShowQR] = useState(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    loadHospitals();
  }, [isOpen, user]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !showQR) onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, showQR]);

  const loadHospitals = async () => {
    setLoadingHospitals(true);
    try {
      const response = await fetch("/backend-api/hospitals", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to load hospitals");
      const list = result.data || [];
      setHospitals(list);
      if (list.length === 1) setHospitalId(list[0].id);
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
      onClose();
      onEmergencyCreated?.();
    } catch (err: any) {
      setError(err.message || "Could not create emergency queue entry.");
    } finally {
      setSubmitting(false);
    }
  };

  if (typeof document === "undefined") return null;

  return (
    <>
      {isOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="emergency-modal-title"
          >
            <div
              className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-zinc-900 border border-red-100 dark:border-zinc-800 shadow-2xl text-slate-900 dark:text-white"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-gradient-to-r from-red-50 to-rose-50 dark:from-red-950/60 dark:to-zinc-900 border-b border-red-100 dark:border-zinc-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center shadow-sm">
                    <ShieldAlert className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 id="emergency-modal-title" className="text-lg font-bold text-slate-900 dark:text-white">
                      Emergency Care — Priority #1
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-zinc-400">
                      Immediate intake with zero estimated wait time
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close emergency modal"
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-white/70 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-6 space-y-5">
                {/* Ambulance Notice */}
                <div className="rounded-xl bg-red-600 text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <PhoneCall className="h-5 w-5 shrink-0 mt-0.5" />
                    <p className="text-xs sm:text-sm text-red-50">
                      <strong className="text-white block">Life-threatening emergency?</strong>
                      Call ambulance services (108 / 112) immediately while activating hospital priority intake below.
                    </p>
                  </div>
                  <a
                    href="tel:108"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-red-700 font-bold text-xs hover:bg-red-50 shrink-0"
                  >
                    <PhoneCall className="h-3.5 w-3.5" />
                    Call 108
                  </a>
                </div>

                {error && (
                  <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3.5 text-sm font-medium text-red-800 dark:text-red-300 flex items-start gap-2.5">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                      Select Hospital <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Hospital className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        value={hospitalId}
                        onChange={(e) => setHospitalId(e.target.value)}
                        required
                        disabled={loadingHospitals || hospitals.length === 0}
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 disabled:opacity-60"
                      >
                        <option value="">
                          {loadingHospitals
                            ? "Loading hospitals..."
                            : hospitals.length === 0
                            ? "No active hospitals available"
                            : "Choose hospital..."}
                        </option>
                        {hospitals.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name} — {h.city}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-slate-600 dark:text-zinc-300">
                    <Clock className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                    <span>
                      Assigns <strong>#1 queue position</strong> and automatically routes the case to the less-busy doctor in the hospital&apos;s fixed two-doctor emergency team.
                    </span>
                  </div>

                  <div className="flex flex-col-reverse sm:flex-row gap-3 pt-1">
                    <Button type="button" variant="outline" onClick={onClose} className="sm:w-32 rounded-xl py-5">
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={submitting || loadingHospitals || hospitals.length === 0}
                      className="flex-1 py-5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold shadow-lg shadow-red-600/20"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Activating Emergency...
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="h-4 w-4 mr-2" />
                          Activate Emergency Priority (#1)
                        </>
                      )}
                    </Button>
                  </div>
                </form>

                {qrData && (
                  <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <CheckCircle2 className="h-4 w-4" />
                      Last Token #{qrData.tokenNumber} active
                    </span>
                    <Link href="/digital-waiting-room" className="underline font-semibold">
                      View Waiting Room →
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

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
    </>
  );
}
