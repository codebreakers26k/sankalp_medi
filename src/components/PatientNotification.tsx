"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, Volume2, VolumeX, X } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface PatientNotificationProps {
  patientId: string;
  browserPushEnabled?: boolean;
}

function loadDismissedIds(patientId: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(`mediqueue-dismissed-calls:${patientId}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function saveDismissedId(patientId: string, queueId: string) {
  if (typeof window === "undefined") return;
  try {
    const current = Array.from(loadDismissedIds(patientId));
    if (!current.includes(queueId)) {
      const next = [...current.slice(-29), queueId];
      localStorage.setItem(`mediqueue-dismissed-calls:${patientId}`, JSON.stringify(next));
    }
  } catch {}
}

export function PatientNotification({
  patientId,
  browserPushEnabled = false,
}: PatientNotificationProps) {
  const [notification, setNotification] = useState<{
    id: string;
    tokenNumber: number;
    doctorName?: string;
    departmentName?: string;
    counterNumber?: number;
    calledAt?: string;
  } | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  const playNotificationSound = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const audioContext = new AudioCtx();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      oscillator.frequency.value = 880;
      oscillator.type = "sine";
      gainNode.gain.setValueAtTime(0.25, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.8);
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.8);
    } catch {}
  };

  useEffect(() => {
    if (!patientId) return;

    const checkPatientCall = async () => {
      try {
        const response = await fetch("/backend-api/users/me/dashboard", { cache: "no-store" });
        if (!response.ok) return;
        const result = await response.json();
        const called = (result.data?.queue || []).find(
          (entry: any) => entry.status === "in-treatment",
        );

        if (!called) {
          setNotification(null);
          return;
        }

        const dismissed = loadDismissedIds(patientId);
        if (dismissed.has(String(called.id))) {
          return;
        }

        if (!notifiedIdsRef.current.has(String(called.id))) {
          notifiedIdsRef.current.add(String(called.id));
          if (soundEnabled) playNotificationSound();

          if (
            browserPushEnabled &&
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            try {
              new Notification("You're Being Called — MediQueue Pro", {
                body: `Token #${called.token_number}${
                  called.counter_number ? ` · Proceed to Counter ${called.counter_number}` : " · Please proceed to consultation room"
                }`,
              });
            } catch {}
          }
        }

        setNotification({
          id: called.id,
          tokenNumber: called.token_number,
          doctorName: called.doctor_name,
          departmentName: called.department_name,
          counterNumber: called.counter_number,
          calledAt: called.called_at,
        });
      } catch {}
    };

    checkPatientCall();
    const interval = window.setInterval(checkPatientCall, 10_000);
    return () => window.clearInterval(interval);
  }, [patientId, soundEnabled, browserPushEnabled]);

  const handleDismiss = () => {
    if (notification) {
      saveDismissedId(patientId, String(notification.id));
    }
    setNotification(null);
  };

  if (!notification) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed bottom-20 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm lg:bottom-6"
    >
      <Card className="rounded-2xl border border-[#0D7A64] bg-white text-[#13221C] shadow-xl dark:border-emerald-700 dark:bg-zinc-900 dark:text-zinc-100">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#0D7A64] text-white">
              <Bell className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold">You&apos;re Being Called</h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                Token <strong>#{notification.tokenNumber}</strong>
                {notification.counterNumber
                  ? ` — Proceed to Counter ${notification.counterNumber}`
                  : " — Please proceed to the consultation room"}
                {notification.departmentName ? ` (${notification.departmentName})` : ""}.
              </p>
              {notification.calledAt && (
                <p className="mt-1.5 text-[11px] text-[#0D7A64] dark:text-emerald-400">
                  Called at {new Date(notification.calledAt).toLocaleTimeString()}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSoundEnabled(!soundEnabled)}
                aria-label={soundEnabled ? "Mute call alert sound" : "Enable call alert sound"}
                className="size-8 p-0"
              >
                {soundEnabled ? (
                  <Volume2 className="size-4 text-[#0D7A64] dark:text-emerald-400" />
                ) : (
                  <VolumeX className="size-4 text-zinc-400" />
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleDismiss}
                aria-label="Dismiss call notification"
                className="size-8 p-0"
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
