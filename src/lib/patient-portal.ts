export type PatientTab = "overview" | "appointments" | "records";
export type PatientLanguage = "en" | "hi" | "kn" | "mr";

export interface QueueRecord {
  id: string;
  token_number: number;
  patient_id?: string;
  patient_name: string;
  hospital_id?: string;
  department_id?: string;
  doctor_id?: string;
  hospital_name?: string;
  hospital_address?: string;
  hospital_city?: string;
  hospital_state?: string;
  hospital_pincode?: string;
  hospital_phone?: string;
  department_name?: string;
  department_floor?: string;
  counter_numbers?: number[];
  counter_number?: number;
  doctor_name?: string;
  treatment_type?: string;
  is_emergency?: boolean;
  qr_code?: string;
  status: string;
  estimated_wait_time?: number;
  position?: number;
  people_ahead?: number;
  called_at?: string;
  created_at: string;
}

export interface AppointmentRecord {
  id: string;
  patient_name: string;
  date: string;
  time_slot: string;
  status: string;
  hospital_id: string;
  department_id: string;
  doctor_id: string;
  hospitalName?: string;
  departmentName?: string;
  doctorName?: string;
  hospital_address?: string;
  hospital_city?: string;
  hospital_state?: string;
  hospital_pincode?: string;
  hospital_phone?: string;
  hospital_email?: string;
  department_floor?: string;
  doctor_specialization?: string;
  rescheduled_at?: string;
  cancelled_at?: string;
  cancellation_reason?: string;
  reschedule_reason?: string;
  created_at: string;
}

export interface NotificationRecord {
  id: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  created_at: string;
}

export interface FamilyMember {
  id: string;
  name: string;
  relation: string;
  age?: string;
}

export interface MedicalProfile {
  bloodGroup: string;
  allergies: string;
  conditions: string;
  medications: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
}

export interface PatientPreferences {
  language: PatientLanguage;
  largeText: boolean;
  highContrast: boolean;
  browserPush: boolean;
  smsReminders: boolean;
  whatsappReminders: boolean;
  remindBeforeAppointment: boolean;
  remindFewAhead: boolean;
  maskWaitingRoomName: boolean;
  preferredHospitalId: string;
  preferredHospitalName: string;
  preferredDepartmentId: string;
  preferredDepartmentName: string;
  preferredDoctorId: string;
  preferredDoctorName: string;
  familyMembers: FamilyMember[];
}

export interface FeedbackRecord {
  id: string;
  reference_type: string;
  reference_id?: string;
  hospital_id?: string;
  doctor_id?: string;
  hospital_name?: string;
  doctor_name?: string;
  rating: number;
  category: string;
  comment: string;
  created_at: string;
}

export const CLINIC_TIME_SLOTS = [
  "09:00 AM",
  "10:00 AM",
  "11:00 AM",
  "02:00 PM",
  "03:00 PM",
  "04:00 PM",
];

export const DEFAULT_MEDICAL_PROFILE: MedicalProfile = {
  bloodGroup: "",
  allergies: "",
  conditions: "",
  medications: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
};

export const DEFAULT_PREFERENCES: PatientPreferences = {
  language: "en",
  largeText: false,
  highContrast: false,
  browserPush: false,
  smsReminders: false,
  whatsappReminders: false,
  remindBeforeAppointment: true,
  remindFewAhead: true,
  maskWaitingRoomName: true,
  preferredHospitalId: "",
  preferredHospitalName: "",
  preferredDepartmentId: "",
  preferredDepartmentName: "",
  preferredDoctorId: "",
  preferredDoctorName: "",
  familyMembers: [],
};

export const LANGUAGE_LABELS: Record<PatientLanguage, string> = {
  en: "English",
  hi: "हिन्दी",
  kn: "ಕನ್ನಡ",
  mr: "मराठी",
};

export const PORTAL_COPY: Record<
  PatientLanguage,
  {
    portalName: string;
    welcomePrefix: string;
    subtitle: string;
    navOverview: string;
    navQueue: string;
    navAppointments: string;
    navRecords: string;
    navProfile: string;
    activeQueueTitle: string;
    noActiveQueueTitle: string;
    quickActionsTitle: string;
    recentActivityTitle: string;
    appointmentsTitle: string;
    upcomingLabel: string;
    pastLabel: string;
    emergencyLabel: string;
    joinQueueLabel: string;
    bookAppointmentLabel: string;
    waitingRoomLabel: string;
  }
> = {
  en: {
    portalName: "Patient Portal",
    welcomePrefix: "Welcome back,",
    subtitle: "Your live queue position, upcoming visits, and health records in one calm place.",
    navOverview: "Dashboard",
    navQueue: "My Queue",
    navAppointments: "Appointments",
    navRecords: "Records & Care",
    navProfile: "Profile",
    activeQueueTitle: "My Active Queue",
    noActiveQueueTitle: "No Active Queue Pass",
    quickActionsTitle: "Quick Actions",
    recentActivityTitle: "Recent Activity",
    appointmentsTitle: "My Appointments",
    upcomingLabel: "Upcoming",
    pastLabel: "Past & Cancelled",
    emergencyLabel: "Emergency Care",
    joinQueueLabel: "Join a New Queue",
    bookAppointmentLabel: "Book Appointment",
    waitingRoomLabel: "Digital Waiting Room",
  },
  hi: {
    portalName: "रोगी पोर्टल",
    welcomePrefix: "वापसी पर स्वागत है,",
    subtitle: "आपकी लाइव कतार स्थिति, आगामी अपॉइंटमेंट और स्वास्थ्य रिकॉर्ड एक ही स्थान पर।",
    navOverview: "डैशबोर्ड",
    navQueue: "मेरी कतार",
    navAppointments: "अपॉइंटमेंट",
    navRecords: "रिकॉर्ड और देखभाल",
    navProfile: "प्रोफ़ाइल",
    activeQueueTitle: "मेरी सक्रिय कतार",
    noActiveQueueTitle: "कोई सक्रिय कतार पास नहीं",
    quickActionsTitle: "त्वरित कार्य",
    recentActivityTitle: "हाल की गतिविधि",
    appointmentsTitle: "मेरे अपॉइंटमेंट",
    upcomingLabel: "आगामी",
    pastLabel: "पिछले और रद्द",
    emergencyLabel: "आपातकालीन सेवा",
    joinQueueLabel: "नई कतार में जुड़ें",
    bookAppointmentLabel: "अपॉइंटमेंट बुक करें",
    waitingRoomLabel: "डिजिटल प्रतीक्षालय",
  },
  kn: {
    portalName: "ರೋಗಿ ಪೋರ್ಟಲ್",
    welcomePrefix: "ಮತ್ತೆ ಸ್ವಾಗತ,",
    subtitle: "ನಿಮ್ಮ ಲೈವ್ ಸರತಿ ಸ್ಥಿತಿ, ಮುಂಬರುವ ಭೇಟಿಗಳು ಮತ್ತು ಆರೋಗ್ಯ ದಾಖಲೆಗಳು ಒಂದೇ ಸ್ಥಳದಲ್ಲಿ.",
    navOverview: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
    navQueue: "ನನ್ನ ಸರತಿ",
    navAppointments: "ನೇಮಕಾತಿಗಳು",
    navRecords: "ದಾಖಲೆಗಳು ಮತ್ತು ಆರೈಕೆ",
    navProfile: "ಪ್ರೊಫೈಲ್",
    activeQueueTitle: "ನನ್ನ ಸಕ್ರಿಯ ಸರತಿ",
    noActiveQueueTitle: "ಸಕ್ರಿಯ ಸರತಿ ಪಾಸ್ ಇಲ್ಲ",
    quickActionsTitle: "ತ್ವರಿತ ಕ್ರಿಯೆಗಳು",
    recentActivityTitle: "ಇತ್ತೀಚಿನ ಚಟುವಟಿಕೆ",
    appointmentsTitle: "ನನ್ನ ನೇಮಕಾತಿಗಳು",
    upcomingLabel: "ಮುಂಬರುವ",
    pastLabel: "ಹಿಂದಿನ ಮತ್ತು ರದ್ದಾದ",
    emergencyLabel: "ತುರ್ತು ಆರೈಕೆ",
    joinQueueLabel: "ಹೊಸ ಸರತಿಗೆ ಸೇರಿ",
    bookAppointmentLabel: "ನೇಮಕಾತಿ ಕಾಯ್ದಿರಿಸಿ",
    waitingRoomLabel: "ಡಿಜಿಟಲ್ ವೇಟಿಂಗ್ ರೂಮ್",
  },
  mr: {
    portalName: "रुग्ण पोर्टल",
    welcomePrefix: "पुन्हा स्वागत आहे,",
    subtitle: "तुमची लाइव्ह रांग स्थिती, आगामी भेटी आणि आरोग्य नोंदी एकाच ठिकाणी.",
    navOverview: "डॅशबोर्ड",
    navQueue: "माझी रांग",
    navAppointments: "भेटी",
    navRecords: "नोंदी आणि काळजी",
    navProfile: "प्रोफाइल",
    activeQueueTitle: "माझी सक्रिय रांग",
    noActiveQueueTitle: "सक्रिय रांग पास नाही",
    quickActionsTitle: "त्वरित कृती",
    recentActivityTitle: "अलीकडील घडामोडी",
    appointmentsTitle: "माझ्या भेटी",
    upcomingLabel: "आगामी",
    pastLabel: "मागील व रद्द",
    emergencyLabel: "तातडीची सेवा",
    joinQueueLabel: "नवीन रांगेत सामील व्हा",
    bookAppointmentLabel: "भेट निश्चित करा",
    waitingRoomLabel: "डिजिटल प्रतीक्षा कक्ष",
  },
};

export function formatDoctorDisplayName(name?: string | null): string {
  const trimmed = name?.trim();
  if (!trimmed) return "Assigned Doctor";
  return /^dr\.?\s/i.test(trimmed) ? trimmed : `Dr. ${trimmed}`;
}

export function normalizeDateKey(rawDate?: string | null): string {
  if (!rawDate) return "";
  return rawDate.slice(0, 10);
}

export function formatWaitDuration(minutes?: number | null): string {
  const safe = Math.max(0, Number(minutes || 0));
  if (safe === 0) return "Immediate";
  if (safe < 60) return `~${safe} min`;
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return mins > 0 ? `~${hours}h ${mins}m` : `~${hours}h`;
}

function parseAppointmentDateRange(dateStr: string, timeSlot: string): { start: Date; end: Date } {
  const datePart = normalizeDateKey(dateStr) || new Date().toISOString().slice(0, 10);
  const match = timeSlot.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  let hours = 9;
  let minutes = 0;
  if (match) {
    hours = parseInt(match[1], 10);
    minutes = parseInt(match[2], 10);
    const meridiem = match[3]?.toUpperCase();
    if (meridiem === "PM" && hours < 12) hours += 12;
    if (meridiem === "AM" && hours === 12) hours = 0;
  }
  const [y, m, d] = datePart.split("-").map(Number);
  const start = new Date(y, (m || 1) - 1, d || 1, hours, minutes, 0);
  const end = new Date(start.getTime() + 30 * 60_000);
  return { start, end };
}

function toIcsUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function buildGoogleCalendarUrl(appt: AppointmentRecord): string {
  const { start, end } = parseAppointmentDateRange(appt.date, appt.time_slot);
  const title = `Appointment: ${formatDoctorDisplayName(appt.doctorName)}`;
  const location = [appt.hospitalName, appt.hospital_address, appt.hospital_city].filter(Boolean).join(", ");
  const details = `Department: ${appt.departmentName || "OPD"}\nHospital: ${appt.hospitalName || "Clinic"}\nPlease arrive 15 minutes early with your ID and MediQueue pass.`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${toIcsUtc(start)}/${toIcsUtc(end)}`,
    details,
    location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildOutlookCalendarUrl(appt: AppointmentRecord): string {
  const { start, end } = parseAppointmentDateRange(appt.date, appt.time_slot);
  const location = [appt.hospitalName, appt.hospital_address, appt.hospital_city].filter(Boolean).join(", ");
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: `Appointment: ${formatDoctorDisplayName(appt.doctorName)}`,
    startdt: start.toISOString(),
    enddt: end.toISOString(),
    body: `Department: ${appt.departmentName || "OPD"} at ${appt.hospitalName || "Hospital"}. Please arrive 15 minutes early.`,
    location,
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}

export function downloadAppointmentIcs(appt: AppointmentRecord): void {
  const { start, end } = parseAppointmentDateRange(appt.date, appt.time_slot);
  const location = [appt.hospitalName, appt.hospital_address, appt.hospital_city].filter(Boolean).join(", ");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MediQueue Pro//Patient Portal//EN",
    "BEGIN:VEVENT",
    `UID:${appt.id}@mediqueue.pro`,
    `DTSTAMP:${toIcsUtc(new Date())}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:Medical Appointment - ${formatDoctorDisplayName(appt.doctorName)}`,
    `DESCRIPTION:Department: ${appt.departmentName || "OPD"}\\nArrive 15 minutes before your slot.`,
    `LOCATION:${location.replace(/,/g, "\\,")}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `mediqueue-appointment-${normalizeDateKey(appt.date) || "visit"}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function downloadVisitSummary(filename: string, contentLines: string[]): void {
  const blob = new Blob([contentLines.join("\n")], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function buildDirectionsUrl(hospitalName?: string, address?: string, city?: string): string {
  const query = [hospitalName, address, city].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query || "hospital")}`;
}

export function mergePreferences(raw: unknown): PatientPreferences {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_PREFERENCES };
  const record = raw as Partial<PatientPreferences>;
  return {
    ...DEFAULT_PREFERENCES,
    ...record,
    familyMembers: Array.isArray(record.familyMembers) ? record.familyMembers : [],
  };
}

export function mergeMedicalProfile(raw: unknown): MedicalProfile {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_MEDICAL_PROFILE };
  const record = raw as Partial<MedicalProfile>;
  return { ...DEFAULT_MEDICAL_PROFILE, ...record };
}
