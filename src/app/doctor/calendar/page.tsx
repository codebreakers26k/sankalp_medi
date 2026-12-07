"use client";

import { useCallback, useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import {
  Calendar as CalendarIcon,
  Clock,
  Sparkles,
  Stethoscope,
  Users,
  CheckCircle2,
  Plus,
  FileText,
  AlertCircle,
  Trash2,
  Building2,
} from "lucide-react";
import { format } from "date-fns";
import { GlassCalendar } from "@/components/ui/glass-calendar";
import PortalNavbar, { DOCTOR_NAV_LINKS } from "@/components/PortalNavbar";
import { fetchDoctorWorkspace, type DoctorProfile } from "@/lib/doctor-workspace";

interface CalendarAppointment {
  id: string;
  patient_name: string;
  time_slot: string;
  status: string;
  isCustomEvent?: boolean;
}

interface DoctorNote {
  id: string;
  note_date: string;
  content: string;
}

export default function DoctorCalendarPage() {
  const { user, isLoaded, isSignedIn } = useUser();
  const router = useRouter();

  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [appointments, setAppointments] = useState<CalendarAppointment[]>([]);
  const [notes, setNotes] = useState<DoctorNote[]>([]);
  const [doctor, setDoctor] = useState<DoctorProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newNoteInput, setNewNoteInput] = useState("");
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [showEventModal, setShowEventModal] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState("");
  const [newEventTime, setNewEventTime] = useState("10:00 AM");

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.push("/sign-in");
      return;
    }
  }, [isLoaded, isSignedIn, router]);

  const fetchAppointmentsForDate = useCallback(async (date: Date) => {
    setLoading(true);
    try {
      if (!user) return;
      setError(null);
      const dateStr = format(date, "yyyy-MM-dd");
      const data = await fetchDoctorWorkspace(user);
      setDoctor(data.doctor);
      const booked = (data.allAppointments || [])
        .filter((appointment) => String(appointment.date || "").split("T")[0] === dateStr)
        .map((appointment) => appointment as unknown as CalendarAppointment);
      const events = (data.events || [])
        .filter((event) => String(event.event_date || "").split("T")[0] === dateStr)
        .map((event) => ({
          id: String(event.id),
          patient_name: String(event.title),
          time_slot: String(event.time_slot),
          status: String(event.status || "scheduled"),
          isCustomEvent: true,
        }));
      setAppointments([...booked, ...events].sort((a, b) => a.time_slot.localeCompare(b.time_slot)));
      setNotes((data.notes || []).filter((note) => String(note.note_date || "").split("T")[0] === dateStr) as unknown as DoctorNote[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the duty calendar.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (isLoaded && isSignedIn && user) {
      fetchAppointmentsForDate(selectedDate);
    }
  }, [fetchAppointmentsForDate, selectedDate, isLoaded, isSignedIn, user]);

  const handleAddNote = async () => {
    if (!newNoteInput.trim()) return;
    setSaving(true);
    try {
      const response = await fetch("/backend-api/doctor/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note_date: format(selectedDate, "yyyy-MM-dd"), content: newNoteInput.trim() }),
      });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || "Could not save note");
      setNewNoteInput("");
      setShowNoteModal(false);
      await fetchAppointmentsForDate(selectedDate);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save note.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateEvent = async () => {
    if (!newEventTitle.trim()) return;
    setSaving(true);
    try {
      const response = await fetch("/backend-api/doctor/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_date: format(selectedDate, "yyyy-MM-dd"), title: newEventTitle.trim(), time_slot: newEventTime }),
      });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || "Could not schedule event");
      setNewEventTitle("");
      setShowEventModal(false);
      await fetchAppointmentsForDate(selectedDate);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not schedule event.");
    } finally {
      setSaving(false);
    }
  };

  const deleteNote = async (noteId: string) => {
    const response = await fetch(`/backend-api/doctor/notes/${noteId}`, { method: "DELETE" });
    if (!response.ok) {
      setError((await response.json().catch(() => null))?.error || "Could not delete note.");
      return;
    }
    await fetchAppointmentsForDate(selectedDate);
  };

  const deleteEvent = async (eventId: string) => {
    const response = await fetch(`/backend-api/doctor/events/${eventId}`, { method: "DELETE" });
    if (!response.ok) {
      setError((await response.json().catch(() => null))?.error || "Could not delete event.");
      return;
    }
    await fetchAppointmentsForDate(selectedDate);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#090D16] text-zinc-900 dark:text-zinc-100 transition-colors">
      <PortalNavbar
        links={DOCTOR_NAV_LINKS}
        activeKey="calendar"
        brandHref="/doctor"
        brandSub="Doctor"
      />

      {/* ── Main Content ──────────────────────────────────────────────── */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {error && (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {error}
          </div>
        )}
        <div>
          <h1 className="font-serif text-2xl font-semibold text-[#0F241F]">
            Clinical Duty Calendar
          </h1>
          <p className="text-xs text-zinc-500">
            OPD shifts, consultation slots &amp; ward schedules
          </p>
        </div>
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Glass Calendar Showcase */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Interactive Date Selector
              </span>
              <span className="text-xs text-zinc-400">
                Scroll to browse days
              </span>
            </div>

            {/* Glass Calendar Component */}
            <GlassCalendar
              selectedDate={selectedDate}
              onDateSelect={setSelectedDate}
              onAddNote={() => setShowNoteModal(true)}
              onNewEvent={() => setShowEventModal(true)}
              className="w-full max-w-full shadow-2xl transition-all duration-300 hover:shadow-cyan-900/20"
            />

            {/* Micro instructions under calendar */}
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-4 text-center">
              Selected: <span className="font-semibold text-zinc-800 dark:text-zinc-200">{format(selectedDate, "EEEE, MMMM dd, yyyy")}</span>
            </p>
          </div>

          {/* Right Column: Daily Schedule & OPD Session Details */}
          <div className="lg:col-span-7 space-y-6">
            {/* Day Header Card */}
            <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-[#ECE5DB] dark:border-zinc-800 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-100 dark:border-zinc-800">
                <div>
                  <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-widest block">
                    Daily Schedule
                  </span>
                  <h2 className="text-2xl font-serif font-bold text-zinc-900 dark:text-white">
                    {format(selectedDate, "EEEE, MMMM d, yyyy")}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowEventModal(true)}
                    className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Book Slot</span>
                  </button>
                  <button
                    onClick={() => setShowNoteModal(true)}
                    className="px-3.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Add Note</span>
                  </button>
                </div>
              </div>

              {/* Dynamic assignment details */}
              <div className="grid sm:grid-cols-2 gap-3 mt-4">
                <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-100 dark:border-zinc-800 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xs">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-zinc-400 block">Assigned Hospital</span>
                    <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">{doctor?.hospital_name || "Not assigned"}</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-100 dark:border-zinc-800 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs">
                    <Stethoscope className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-zinc-400 block">Department</span>
                    <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">{doctor?.department_name || doctor?.specialization || "Not assigned"}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Booked Consultations on this day */}
            <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-[#ECE5DB] dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-serif font-bold text-lg text-zinc-900 dark:text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600" />
                  Booked Consultations ({appointments.length})
                </h3>
                <span className="text-xs text-zinc-400">
                  {appointments.length > 0 ? "Confirmed patients" : "Slots available"}
                </span>
              </div>

              {loading ? (
                <div className="py-10 text-center text-xs text-zinc-500">Loading schedule...</div>
              ) : appointments.length === 0 ? (
                <div className="text-center py-10 border border-dashed rounded-2xl border-zinc-200 dark:border-zinc-800">
                  <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2 opacity-70" />
                  <p className="font-semibold text-sm text-zinc-800 dark:text-zinc-200">
                    No booked appointments for this date
                  </p>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Click "Book Slot" or add a new event to block a consultation window.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {appointments.map((appt) => (
                    <div
                      key={appt.id}
                      className="py-3 flex items-center justify-between hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30 -mx-6 px-6 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs">
                          <Stethoscope className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <p className="font-bold text-xs text-zinc-900 dark:text-white">
                            {appt.patient_name}
                          </p>
                          <span className="text-[11px] text-zinc-400">
                            Time: {appt.time_slot}
                          </span>
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400">
                        {appt.status}
                      </span>
                      {appt.isCustomEvent && (
                        <button onClick={() => deleteEvent(appt.id)} className="ml-2 p-1 text-zinc-400 hover:text-red-600" title="Delete event">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Doctor's Clinical Notes */}
            <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-[#ECE5DB] dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-serif font-bold text-lg text-zinc-900 dark:text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#314E43] dark:text-emerald-400" />
                  Clinical Notes &amp; Reminders ({notes.length})
                </h3>
                <button
                  onClick={() => setShowNoteModal(true)}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  + Add Note
                </button>
              </div>

              <div className="space-y-2.5">
                {notes.length === 0 && <p className="text-xs text-zinc-400">No notes saved for this date.</p>}
                {notes.map((note) => (
                  <div
                    key={note.id}
                    className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800 flex items-start gap-3"
                  >
                    <span className="w-2 h-2 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                    <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      {note.content}
                    </p>
                    <button onClick={() => deleteNote(note.id)} className="ml-auto p-1 text-zinc-400 hover:text-red-600" title="Delete note">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* ── Modal: Add Note ───────────────────────────────────────────── */}
      {showNoteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <h3 className="font-serif font-bold text-lg text-zinc-900 dark:text-white mb-2">
              Add Clinical Note
            </h3>
            <p className="text-xs text-zinc-500 mb-4">
              Add a reminder or memo for {format(selectedDate, "MMMM d, yyyy")}.
            </p>
            <textarea
              value={newNoteInput}
              onChange={(e) => setNewNoteInput(e.target.value)}
              placeholder="e.g. Follow up on pathology lab culture for bed 14..."
              className="w-full p-3 rounded-2xl text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500 h-28 resize-none"
            />
            <div className="flex justify-end gap-2 mt-4">
              <button
                onClick={() => setShowNoteModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleAddNote}
                disabled={saving}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
              >
                {saving ? "Saving..." : "Save Note"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: New Event ──────────────────────────────────────────── */}
      {showEventModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl">
            <h3 className="font-serif font-bold text-lg text-zinc-900 dark:text-white mb-2">
              Book / Schedule OPD Event
            </h3>
            <p className="text-xs text-zinc-500 mb-4">
              Schedule a patient appointment slot for {format(selectedDate, "MMMM d, yyyy")}.
            </p>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Patient or Event Name
                </label>
                <input
                  type="text"
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                  placeholder="e.g. Clara Oswald (Cardio Consultation)"
                  className="w-full px-3 py-2 rounded-xl text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Time Slot
                </label>
                <input
                  type="text"
                  value={newEventTime}
                  onChange={(e) => setNewEventTime(e.target.value)}
                  placeholder="e.g. 11:30 AM"
                  className="w-full px-3 py-2 rounded-xl text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button
                onClick={() => setShowEventModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateEvent}
                disabled={saving}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
              >
                {saving ? "Saving..." : "Schedule Slot"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
