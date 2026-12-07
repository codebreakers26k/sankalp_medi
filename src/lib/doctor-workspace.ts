export interface DoctorAccountUser {
  id: string;
  fullName: string | null;
  firstName: string | null;
  primaryEmailAddress: { emailAddress: string } | null;
  primaryPhoneNumber: { phoneNumber: string } | null;
}

export interface DoctorProfile {
  id: string;
  user_id?: string;
  name: string;
  email: string;
  phone: string;
  specialization: string;
  qualification: string;
  experience: number;
  rating: number;
  average_treatment_time: number;
  hospital_id: string;
  hospital_name?: string;
  hospital_city?: string;
  department_id?: string;
  department_name?: string;
}

export interface DoctorWorkspace {
  doctor: DoctorProfile;
  queue: Record<string, unknown>[];
  appointments: Record<string, unknown>[];
  allAppointments: Record<string, unknown>[];
  history: Record<string, unknown>[];
  notes: Record<string, unknown>[];
  events: Record<string, unknown>[];
  metrics: {
    waiting: number;
    inTreatment: number;
    completedToday: number;
    averageTreatmentMinutes: number;
  };
}

export class DoctorWorkspaceError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "DoctorWorkspaceError";
  }
}

async function errorMessage(response: Response, fallback: string) {
  const payload = await response.json().catch(() => null);
  return payload?.error || payload?.message || fallback;
}

export async function fetchDoctorWorkspace(user: DoctorAccountUser): Promise<DoctorWorkspace> {
  const email = user.primaryEmailAddress?.emailAddress;
  if (!email) throw new DoctorWorkspaceError("Your account does not have a primary email address.", 400);

  const ensureResponse = await fetch("/backend-api/ensure-user", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      userId: user.id,
      name: user.fullName || user.firstName || "Doctor",
      email,
      mobile: user.primaryPhoneNumber?.phoneNumber || null,
    }),
  });
  if (!ensureResponse.ok) {
    throw new DoctorWorkspaceError(
      await errorMessage(ensureResponse, "Could not initialize your doctor account."),
      ensureResponse.status,
    );
  }

  const response = await fetch("/backend-api/doctor/workspace", { cache: "no-store" });
  if (!response.ok) {
    const message = await errorMessage(response, "Could not load the doctor workspace.");
    throw new DoctorWorkspaceError(
      response.status === 403 && message.includes("No doctor profile")
        ? `No doctor profile is registered for ${email}. Ask an administrator to add this exact email under Admin → Doctors.`
        : message,
      response.status,
    );
  }
  const payload = await response.json();
  return payload.data as DoctorWorkspace;
}
