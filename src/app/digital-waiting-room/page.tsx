"use client";

import { useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Clock,
  Monitor,
  User as UserIcon,
  Users,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTheme } from "@/components/theme-provider";
import {
  PatientMobileBottomNav,
  PatientPortalHeader,
} from "@/components/patient/PatientPortalHeader";

interface QueueEntry {
  id: string;
  tokenNumber: number;
  patientName: string;
  hospitalName: string;
  departmentName: string;
  doctorName: string;
  estimatedWaitTime: number;
  position: number;
  status: string;
  isEmergency: boolean;
  calledAt?: string;
}

export default function DigitalWaitingRoom() {
  const { user, isSignedIn } = useUser();
  const { isDark } = useTheme();
  const [queueEntries, setQueueEntries] = useState<QueueEntry[]>([]);
  const [currentCall, setCurrentCall] = useState<QueueEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [myActiveQueueIds, setMyActiveQueueIds] = useState<string[]>([]);
  const [confirmCancelEntry, setConfirmCancelEntry] = useState<QueueEntry | null>(null);
  const [statusDialog, setStatusDialog] = useState<{ open: boolean; title: string; text: string }>({
    open: false,
    title: "",
    text: "",
  });

  useEffect(() => {
    fetchQueueData();
    const interval = window.setInterval(fetchQueueData, 10_000);
    return () => window.clearInterval(interval);
  }, [isSignedIn]);

  const fetchQueueData = async () => {
    try {
      const response = await fetch("/backend-api/queue/live", { cache: "no-store" });
      if (!response.ok) throw new Error(await response.text());
      const { data } = await response.json();

      const formattedData: QueueEntry[] = (data || []).map((item: any) => ({
        id: item.id,
        tokenNumber: item.token_number,
        patientName: item.patient_name || `Token #${item.token_number}`,
        hospitalName: item.hospital_name || "Hospital",
        departmentName: item.department_name || "General OPD",
        doctorName: item.doctor_name || "Available Doctor",
        estimatedWaitTime: item.estimated_wait_time || 0,
        position: item.position || 0,
        status: item.status,
        isEmergency: item.is_emergency || false,
        calledAt: item.called_at,
      }));

      setQueueEntries(formattedData);
      if (isSignedIn) {
        const mineResponse = await fetch("/backend-api/users/me/dashboard", { cache: "no-store" });
        if (mineResponse.ok) {
          const mine = await mineResponse.json();
          setMyActiveQueueIds(
            (mine.data?.queue || [])
              .filter((entry: any) => entry.status === "waiting" || entry.status === "in-treatment")
              .map((entry: any) => entry.id),
          );
        }
      }
      const calledPatient = formattedData.find(
        (q: QueueEntry) => q.status === "in-treatment" && q.calledAt,
      );
      setCurrentCall(calledPatient || null);
    } catch (error) {
      console.error("Error fetching queue data:", error);
    } finally {
      setLoading(false);
      setLastUpdated(new Date());
    }
  };

  useEffect(() => {
    if (!soundEnabled || !currentCall) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const audioContext = new AudioCtx();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      oscillator.frequency.value = 800;
      oscillator.type = "sine";
      gainNode.gain.setValueAtTime(0.25, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.5);
    } catch {}
  }, [currentCall?.id, soundEnabled]);

  const cancelQueue = async (entry: QueueEntry) => {
    setCancellingId(entry.id);
    try {
      const response = await fetch(`/backend-api/queue/mine/${entry.id}/cancel`, {
        method: "PATCH",
      });
      if (!response.ok) throw new Error(await response.text());
      setConfirmCancelEntry(null);
      await fetchQueueData();
      setStatusDialog({
        open: true,
        title: "Queue Token Cancelled",
        text: `Token #${entry.tokenNumber} has been cancelled.`,
      });
    } catch {
      setStatusDialog({
        open: true,
        title: "Could Not Cancel Queue",
        text: "Failed to cancel queue position. Please try again.",
      });
    } finally {
      setCancellingId(null);
    }
  };

  const myQueueEntry =
    isSignedIn && user
      ? queueEntries.find((e) => myActiveQueueIds.includes(e.id) && e.status === "waiting")
      : null;

  const waitingEntries = queueEntries.filter((e) => e.status === "waiting");

  if (loading) {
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
      <PatientPortalHeader activeRoute="waiting-room" />

      {/* Subheader bar for Waiting Room controls */}
      <div
        className={`border-b ${
          isDark ? "border-zinc-800 bg-zinc-900/60" : "border-[#E5EEEC] bg-white/80"
        }`}
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-[#EFF5F3] text-[#0D7A64] dark:bg-zinc-800 dark:text-emerald-400">
              <Monitor className="size-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight">Digital Waiting Room</h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Privacy-masked live queue tokens · Updated {lastUpdated.toLocaleTimeString()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="rounded-full text-xs"
            >
              {soundEnabled ? (
                <Volume2 className="mr-1.5 size-3.5 text-[#0D7A64] dark:text-emerald-400" />
              ) : (
                <VolumeX className="mr-1.5 size-3.5 text-zinc-400" />
              )}
              {soundEnabled ? "Sound On" : "Sound Off"}
            </Button>
            <Button size="sm" variant="outline" className="rounded-full text-xs" asChild>
              <Link href="/dashboard">Back to Dashboard</Link>
            </Button>
          </div>
        </div>
      </div>

      {/* My Queue Banner */}
      {myQueueEntry && (
        <div className="border-b border-[#0A6250] bg-[#0D7A64] text-white">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-4 sm:flex-row sm:px-6 lg:px-8">
            <div className="flex items-center gap-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-100">
                  Your Token
                </p>
                <p className="font-mono text-3xl font-bold">#{myQueueEntry.tokenNumber}</p>
              </div>
              <div className="hidden h-10 w-px bg-white/25 sm:block" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-100">
                  Patients Ahead
                </p>
                <p className="text-3xl font-bold">{Math.max(0, myQueueEntry.position - 1)}</p>
              </div>
              <div className="hidden h-10 w-px bg-white/25 sm:block" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-100">
                  Assigned Care
                </p>
                <p className="text-sm font-semibold">{myQueueEntry.doctorName}</p>
                <p className="text-xs text-emerald-100">{myQueueEntry.departmentName}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={cancellingId === myQueueEntry.id}
              onClick={() => setConfirmCancelEntry(myQueueEntry)}
              className="rounded-full border-white/40 bg-white/10 text-xs font-semibold text-white hover:bg-red-600 hover:border-red-500"
            >
              <XCircle className="mr-1.5 size-4" />
              {cancellingId === myQueueEntry.id ? "Cancelling..." : "Cancel Queue"}
            </Button>
          </div>
        </div>
      )}

      {/* Now Calling Display */}
      {currentCall && (
        <div
          className={`border-b ${
            isDark
              ? "border-emerald-900/60 bg-emerald-950/35 text-zinc-100"
              : "border-[#CFE6DF] bg-[#EFF5F3] text-[#0F241F]"
          }`}
        >
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-center sm:flex-row sm:text-left sm:px-6 lg:px-8">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0D7A64] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white">
                <Activity className="size-3.5" />
                Now Calling
              </span>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="font-mono text-4xl font-bold tracking-tight sm:text-5xl">
                  #{currentCall.tokenNumber}
                </span>
                <span className="text-lg font-medium">{currentCall.patientName}</span>
              </div>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
                {currentCall.doctorName} · {currentCall.departmentName}
              </p>
              {currentCall.isEmergency && (
                <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-red-600 px-3 py-0.5 text-xs font-semibold text-white">
                  <AlertTriangle className="size-3.5" />
                  Emergency Priority
                </span>
              )}
            </div>
            <div className="rounded-2xl border border-[#CFE6DF] bg-white px-6 py-4 text-center dark:border-zinc-800 dark:bg-zinc-900">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Counter
              </p>
              <p className="text-3xl font-bold text-[#0D7A64] dark:text-emerald-400">A</p>
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Card className={cardClass}>
              <CardHeader className="border-b border-[#E5EEEC] px-6 py-4 dark:border-zinc-800">
                <CardTitle className="flex items-center justify-between text-lg font-semibold">
                  <span className="flex items-center gap-2">
                    <Users className="size-5 text-[#0D7A64] dark:text-emerald-400" />
                    Current Queue
                  </span>
                  <span className="rounded-full border border-[#E5EEEC] bg-[#FAF8F5] px-3 py-1 text-xs font-semibold dark:border-zinc-700 dark:bg-zinc-800">
                    {waitingEntries.length} waiting
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="max-h-[640px] divide-y divide-[#E5EEEC] overflow-y-auto dark:divide-zinc-800">
                  {queueEntries.map((entry) => {
                    const patientsAhead = waitingEntries.filter(
                      (e) => e.position < entry.position,
                    ).length;
                    const isMyEntry = isSignedIn && myActiveQueueIds.includes(entry.id);

                    return (
                      <div
                        key={entry.id}
                        className={`flex items-center justify-between gap-4 p-5 transition-colors ${
                          entry.isEmergency
                            ? "bg-red-50/40 dark:bg-red-950/15"
                            : isMyEntry
                              ? "bg-[#EFF5F3]/80 dark:bg-emerald-950/20"
                              : ""
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <div
                            className={`flex size-12 shrink-0 items-center justify-center rounded-full border font-bold ${
                              entry.isEmergency
                                ? "border-red-200 bg-red-100 text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
                                : isMyEntry
                                  ? "border-[#0D7A64] bg-[#0D7A64] text-white"
                                  : "border-[#E5EEEC] bg-[#FAF8F5] text-[#0D7A64] dark:border-zinc-700 dark:bg-zinc-800 dark:text-emerald-400"
                            }`}
                          >
                            {entry.position || "-"}
                          </div>

                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                              <span className="font-mono text-[#0D7A64] dark:text-emerald-400">
                                #{entry.tokenNumber}
                              </span>
                              <span className="text-zinc-300 dark:text-zinc-600">·</span>
                              <span>{entry.patientName}</span>
                              {isMyEntry && (
                                <span className="rounded-full bg-[#0D7A64] px-2 py-0.5 text-[10px] font-semibold text-white">
                                  You
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                              {entry.doctorName} · {entry.departmentName}
                            </p>
                            {entry.isEmergency && (
                              <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400">
                                <AlertTriangle className="size-3" />
                                Emergency Priority
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="text-right">
                          {entry.status === "waiting" ? (
                            <>
                              <p className="text-xs font-semibold text-[#0D7A64] dark:text-emerald-400">
                                {patientsAhead} ahead
                              </p>
                              <span className="mt-1 inline-flex rounded-full border border-[#E5EEEC] bg-[#FAF8F5] px-2.5 py-0.5 text-[11px] font-medium dark:border-zinc-700 dark:bg-zinc-800">
                                Waiting
                              </span>
                            </>
                          ) : (
                            <span className="inline-flex rounded-full bg-[#0D7A64] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                              In Treatment
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {queueEntries.length === 0 && (
                    <div className="py-14 text-center text-sm text-zinc-500 dark:text-zinc-400">
                      <UserIcon className="mx-auto mb-2 size-10 opacity-30" />
                      <p className="font-medium">No patients currently in queue</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className={cardClass}>
              <CardHeader className="border-b border-[#E5EEEC] px-6 py-4 dark:border-zinc-800">
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <Activity className="size-4 text-[#0D7A64] dark:text-emerald-400" />
                  Queue Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 p-6 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 dark:text-zinc-400">Total Waiting</span>
                  <span className="font-bold tabular-nums">{waitingEntries.length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 dark:text-zinc-400">In Treatment</span>
                  <span className="font-bold tabular-nums text-[#0D7A64] dark:text-emerald-400">
                    {queueEntries.filter((q) => q.status === "in-treatment").length}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 dark:text-zinc-400">Emergency Cases</span>
                  <span className="font-bold tabular-nums text-red-600 dark:text-red-400">
                    {queueEntries.filter((q) => q.isEmergency).length}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-[#E5EEEC] pt-3 dark:border-zinc-800">
                  <span className="font-medium">Avg Wait Time</span>
                  <span className="font-bold tabular-nums text-[#0D7A64] dark:text-emerald-400">
                    {waitingEntries.length > 0
                      ? `~${Math.round(
                          waitingEntries.reduce((s, q) => s + q.estimatedWaitTime, 0) /
                            waitingEntries.length,
                        )} min`
                      : "0 min"}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card className={cardClass}>
              <CardHeader className="border-b border-[#E5EEEC] px-6 py-4 dark:border-zinc-800">
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <Clock className="size-4 text-[#0D7A64] dark:text-emerald-400" />
                  By Department
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 p-6 text-xs">
                {Array.from(new Set(queueEntries.map((q) => q.departmentName))).map((dept) => {
                  const deptQueue = queueEntries.filter(
                    (q) => q.departmentName === dept && q.status === "waiting",
                  );
                  return (
                    <div
                      key={dept}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                        isDark ? "border-zinc-800 bg-zinc-950/50" : "border-[#E5EEEC] bg-[#FAF8F5]"
                      }`}
                    >
                      <span className="font-semibold">{dept}</span>
                      <span className="font-semibold text-[#0D7A64] dark:text-emerald-400">
                        {deptQueue.length} waiting
                      </span>
                    </div>
                  );
                })}
                {queueEntries.length === 0 && (
                  <p className="py-4 text-center text-zinc-500 dark:text-zinc-400">
                    No active departments
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      <PatientMobileBottomNav activeRoute="waiting-room" />

      {/* Accessible Cancel Queue Confirmation */}
      <Dialog
        open={Boolean(confirmCancelEntry)}
        onOpenChange={(open) => !open && setConfirmCancelEntry(null)}
      >
        <DialogContent className="max-w-md rounded-2xl border border-[#E5EEEC] bg-white text-[#13221C] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Cancel your queue token?</DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 dark:text-zinc-400">
              {confirmCancelEntry
                ? `Token #${confirmCancelEntry.tokenNumber} in ${confirmCancelEntry.departmentName} will be released.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => setConfirmCancelEntry(null)}
            >
              Stay in Queue
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!confirmCancelEntry || cancellingId === confirmCancelEntry.id}
              className="rounded-full"
              onClick={() => confirmCancelEntry && cancelQueue(confirmCancelEntry)}
            >
              Yes, Cancel Token
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Accessible Status Dialog */}
      <Dialog
        open={statusDialog.open}
        onOpenChange={(open) => setStatusDialog((prev) => ({ ...prev, open }))}
      >
        <DialogContent className="max-w-md rounded-2xl border border-[#E5EEEC] bg-white text-[#13221C] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
              <AlertCircle className="size-5 text-[#0D7A64] dark:text-emerald-400" />
              {statusDialog.title}
            </DialogTitle>
            <DialogDescription className="text-sm text-zinc-600 dark:text-zinc-300">
              {statusDialog.text}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              onClick={() => setStatusDialog((prev) => ({ ...prev, open: false }))}
              className="rounded-full bg-[#0D7A64] text-white hover:bg-[#0A6250]"
            >
              OK
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
