"use client";

import { useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle,
  ChevronDown,
  Hospital,
  Loader2,
  Pencil,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import AdminHeader from "@/components/AdminHeader";

interface HospitalOption {
  id: string;
  name: string;
  city: string;
}

interface DepartmentOption {
  id: string;
  name: string;
}

interface Doctor {
  id: string;
  name: string;
  email: string;
  phone: string;
  hospital_id: string;
  department_id: string;
  specialization: string;
  qualification: string;
  experience: number;
  rating: number;
  is_on_leave: boolean;
  average_treatment_time: number;
  created_at: string;
  hospitals?: { name: string; city: string };
  departments?: { name: string };
}

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  hospital_id: "",
  department_id: "",
  specialization: "",
  qualification: "",
  experience: "",
  average_treatment_time: "15",
};

const QUALIFICATIONS = ["MBBS", "MD", "MS", "DM", "MCh", "BDS", "MDS", "BHMS", "BAMS", "DNB", "PhD"];
const SPECIALIZATIONS = [
  "General Medicine", "General Surgery", "Cardiology", "Neurology", "Orthopedics",
  "Gynecology & Obstetrics", "Pediatrics", "Dermatology", "Ophthalmology", "ENT",
  "Psychiatry", "Oncology", "Urology", "Nephrology", "Pulmonology",
  "Gastroenterology", "Endocrinology", "Rheumatology", "Anesthesiology", "Radiology",
  "Pathology", "Emergency Medicine", "Dentistry", "Physiotherapy",
];

const INPUT_CLASS =
  "w-full px-3.5 py-2.5 border border-[#E5EEEC] bg-[#F7FAF9]/60 rounded-xl text-sm text-[#0F241F] placeholder:text-zinc-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0D7A64]/15 focus:border-[#0D7A64] transition-colors";

export default function AdminDoctorsPage() {
  const { isLoaded, isSignedIn } = useUser();
  const router = useRouter();

  const [hospitals, setHospitals] = useState<HospitalOption[]>([]);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [filteredDoctors, setFilteredDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [filterHospital, setFilterHospital] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [newDeptName, setNewDeptName] = useState("");
  const [addingDept, setAddingDept] = useState(false);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.push("/sign-in");
    }
  }, [isLoaded, isSignedIn, router]);

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      fetchHospitals();
      fetchDoctors();
    }
  }, [isLoaded, isSignedIn]);

  useEffect(() => {
    let list = doctors;
    if (filterHospital !== "all") list = list.filter((d) => d.hospital_id === filterHospital);
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.specialization.toLowerCase().includes(q) ||
          d.email.toLowerCase().includes(q)
      );
    }
    setFilteredDoctors(list);
  }, [doctors, filterHospital, searchQuery]);

  useEffect(() => {
    if (form.hospital_id) fetchDepartments(form.hospital_id);
    else setDepartments([]);
  }, [form.hospital_id]);

  const fetchHospitals = async () => {
    const response = await fetch("/backend-api/hospitals");
    const result = await response.json();
    setHospitals(result.data || []);
  };

  const fetchDepartments = async (hospitalId: string) => {
    const response = await fetch(`/backend-api/departments?hospitalId=${encodeURIComponent(hospitalId)}`);
    const result = await response.json();
    setDepartments(result.data || []);
  };

  const fetchDoctors = async () => {
    setLoading(true);
    try {
      const response = await fetch("/backend-api/admin/doctors");
      const result = await response.json();
      const data = (result.data || []).map((doctor: any) => ({
        ...doctor,
        hospitals: { name: doctor.hospital_name, city: doctor.hospital_city },
        departments: { name: doctor.department_name },
      }));
      setDoctors(data);
    } finally {
      setLoading(false);
    }
  };

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const handleAddDepartment = async () => {
    if (!newDeptName.trim() || !form.hospital_id) return;
    setAddingDept(true);
    const response = await fetch("/backend-api/admin/departments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newDeptName.trim(), hospital_id: form.hospital_id }),
    });
    const result = await response.json();
    setAddingDept(false);
    if (!response.ok) {
      showToast("error", "Failed to create department: " + (result.error || "Unknown error"));
      return;
    }
    const data = result.data;
    setDepartments((prev) => [...prev, data]);
    setForm((f) => ({ ...f, department_id: data.id }));
    setNewDeptName("");
    showToast("success", `Department "${data.name}" created.`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const required = ["name", "email", "phone", "hospital_id", "department_id", "specialization", "qualification", "experience"];
    for (const field of required) {
      if (!form[field as keyof typeof form]) {
        showToast("error", "Please fill in all required fields.");
        return;
      }
    }
    setSaving(true);

    const payload = {
      ...form,
      experience: parseInt(form.experience),
      average_treatment_time: parseInt(form.average_treatment_time) || 15,
    };

    const response = await fetch(
      editingId ? `/backend-api/admin/doctors/${editingId}` : "/backend-api/admin/doctors",
      {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const result = await response.json();

    setSaving(false);
    if (!response.ok) {
      showToast("error", result.error || "Failed to save doctor");
      return;
    }

    showToast("success", editingId ? "Doctor updated successfully." : "Doctor added successfully.");
    resetForm();
    fetchDoctors();
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(false);
    setDepartments([]);
    setNewDeptName("");
  };

  const handleEdit = (d: Doctor) => {
    setForm({
      name: d.name,
      email: d.email,
      phone: d.phone,
      hospital_id: d.hospital_id,
      department_id: d.department_id,
      specialization: d.specialization,
      qualification: d.qualification,
      experience: d.experience?.toString() || "",
      average_treatment_time: d.average_treatment_time?.toString() || "15",
    });
    setEditingId(d.id);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id: string) => {
    const response = await fetch(`/backend-api/admin/doctors/${id}`, { method: "DELETE" });
    const result = await response.json();
    if (!response.ok) {
      showToast("error", result.error || "Failed to remove doctor");
      return;
    }
    showToast("success", "Doctor removed.");
    setDeleteConfirm(null);
    fetchDoctors();
  };

  const toggleLeave = async (id: string, current: boolean) => {
    const response = await fetch(`/backend-api/admin/doctors/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_on_leave: !current }),
    });
    if (!response.ok) {
      showToast("error", "Failed to update leave status");
      return;
    }
    await fetchDoctors();
  };

  const doctorsByHospital = hospitals
    .map((h) => ({
      hospital: h,
      doctors: filteredDoctors.filter((d) => d.hospital_id === h.id),
    }))
    .filter((g) => g.doctors.length > 0);

  if (!isLoaded || !isSignedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <Loader2 className="h-8 w-8 animate-spin text-[#0D7A64]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7FAF9] text-[#0F241F] font-sans">
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className={`fixed top-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg text-xs font-semibold border ${
              toast.type === "success"
                ? "bg-[#EBF7F5] text-[#0D7A64] border-[#C9E8E0]"
                : "bg-red-50 text-red-800 border-red-200"
            }`}
          >
            {toast.type === "success" ? <CheckCircle className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      <AdminHeader
        activeTab="doctors"
        action={
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowForm((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0D7A64] hover:bg-[#0A6250] text-white text-xs font-semibold rounded-full shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Doctor
          </button>
        }
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        {/* Clean Editorial Intro */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#0D7A64] block mb-1">
              Doctor Roster
            </span>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F241F]">
              Manage clinical{" "}
              <span className="font-serif italic font-normal text-[#0D7A64]">specialists</span>
            </h1>
          </div>
          <p className="text-xs text-zinc-500">
            {doctors.length} doctor{doctors.length === 1 ? "" : "s"} across partner hospitals
          </p>
        </div>

        {/* Add / Edit Form */}
        <AnimatePresence>
          {showForm && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="bg-white rounded-2xl border border-[#E5EEEC] shadow-xs overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-[#E5EEEC] bg-[#F7FAF9] flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#0F241F]">
                  {editingId ? "Edit Doctor" : "Add New Doctor"}
                </h2>
                <button
                  type="button"
                  onClick={resetForm}
                  className="p-1.5 hover:bg-zinc-200/60 rounded-full transition-colors cursor-pointer"
                  aria-label="Close form"
                >
                  <X className="h-4 w-4 text-zinc-500" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-6">
                <div>
                  <h3 className="text-xs font-semibold text-[#0D7A64] uppercase tracking-wider mb-3.5">
                    Personal Details
                  </h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="lg:col-span-2">
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                        Full Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        value={form.name}
                        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                        required
                        placeholder="Dr. Full Name"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                        Phone <span className="text-red-500">*</span>
                      </label>
                      <input
                        value={form.phone}
                        onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                        required
                        placeholder="+91 XXXXXXXXXX"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="lg:col-span-2">
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                        Email <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                        required
                        placeholder="doctor@hospital.com"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                        Experience (years) <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="60"
                        value={form.experience}
                        onChange={(e) => setForm((f) => ({ ...f, experience: e.target.value }))}
                        required
                        placeholder="0"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-[#E5EEEC] pt-5">
                  <h3 className="text-xs font-semibold text-[#0D7A64] uppercase tracking-wider mb-3.5">
                    Professional Details
                  </h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                        Qualification <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={form.qualification}
                        onChange={(e) => setForm((f) => ({ ...f, qualification: e.target.value }))}
                        required
                        className={INPUT_CLASS}
                      >
                        <option value="">Select qualification</option>
                        {QUALIFICATIONS.map((q) => (
                          <option key={q} value={q}>
                            {q}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="lg:col-span-2">
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                        Specialization <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={form.specialization}
                        onChange={(e) => setForm((f) => ({ ...f, specialization: e.target.value }))}
                        required
                        className={INPUT_CLASS}
                      >
                        <option value="">Select specialization</option>
                        {SPECIALIZATIONS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                        Avg. Treatment Time (min)
                      </label>
                      <input
                        type="number"
                        min="5"
                        max="120"
                        value={form.average_treatment_time}
                        onChange={(e) => setForm((f) => ({ ...f, average_treatment_time: e.target.value }))}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-[#E5EEEC] pt-5">
                  <h3 className="text-xs font-semibold text-[#0D7A64] uppercase tracking-wider mb-3.5">
                    Hospital Assignment
                  </h3>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                        Hospital <span className="text-red-500">*</span>
                      </label>
                      {hospitals.length === 0 ? (
                        <div className="flex items-center gap-2 px-3.5 py-2.5 border border-amber-200 bg-amber-50 rounded-xl text-xs text-amber-800">
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          No hospitals found.{" "}
                          <Link href="/admin/hospitals" className="underline font-semibold">
                            Add one first.
                          </Link>
                        </div>
                      ) : (
                        <select
                          value={form.hospital_id}
                          onChange={(e) => setForm((f) => ({ ...f, hospital_id: e.target.value, department_id: "" }))}
                          required
                          className={INPUT_CLASS}
                        >
                          <option value="">Select hospital</option>
                          {hospitals.map((h) => (
                            <option key={h.id} value={h.id}>
                              {h.name} — {h.city}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                        Department <span className="text-red-500">*</span>
                      </label>
                      {!form.hospital_id ? (
                        <div className="px-3.5 py-2.5 border border-[#E5EEEC] bg-[#F7FAF9] rounded-xl text-sm text-zinc-400 italic">
                          Select a hospital first
                        </div>
                      ) : (
                        <select
                          value={form.department_id}
                          onChange={(e) => setForm((f) => ({ ...f, department_id: e.target.value }))}
                          required
                          className={INPUT_CLASS}
                        >
                          <option value="">Select department</option>
                          {departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {form.hospital_id && (
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                          Or create a new department
                        </label>
                        <div className="flex gap-2">
                          <input
                            value={newDeptName}
                            onChange={(e) => setNewDeptName(e.target.value)}
                            placeholder="e.g. Neurology"
                            className={`flex-1 ${INPUT_CLASS}`}
                          />
                          <button
                            type="button"
                            onClick={handleAddDepartment}
                            disabled={!newDeptName.trim() || addingDept}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#0F241F] text-white text-xs font-semibold rounded-xl hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
                          >
                            {addingDept ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                            Create
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0D7A64] hover:bg-[#0A6250] text-white text-xs sm:text-sm font-semibold rounded-full shadow-xs disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    {editingId ? "Save Changes" : "Add Doctor"}
                  </button>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-zinc-600 bg-[#F7FAF9] border border-[#E5EEEC] rounded-full hover:bg-zinc-100 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Clean Filters Bar */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, specialization, or email…"
              className="w-full pl-10 pr-4 py-2.5 border border-[#E5EEEC] bg-white rounded-full text-xs sm:text-sm text-[#0F241F] placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A64]/15 focus:border-[#0D7A64]"
            />
          </div>
          <div className="relative">
            <select
              value={filterHospital}
              onChange={(e) => setFilterHospital(e.target.value)}
              className="pl-4 pr-9 py-2.5 border border-[#E5EEEC] bg-white rounded-full text-xs sm:text-sm text-[#0F241F] focus:outline-none focus:ring-2 focus:ring-[#0D7A64]/15 focus:border-[#0D7A64] appearance-none min-w-[210px]"
            >
              <option value="all">All Hospitals</option>
              {hospitals.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 pointer-events-none" />
          </div>
        </div>

        {/* Doctors Grouped by Hospital */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-[#E5EEEC] flex items-center justify-center py-20">
            <Loader2 className="h-7 w-7 animate-spin text-[#0D7A64]" />
          </div>
        ) : doctors.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E5EEEC] flex flex-col items-center justify-center py-20 text-zinc-400">
            <div className="w-12 h-12 rounded-2xl bg-[#EBF7F5] text-[#0D7A64] flex items-center justify-center mb-3">
              <Stethoscope className="h-6 w-6" />
            </div>
            <p className="font-semibold text-sm text-[#0F241F]">No doctors registered yet</p>
            <p className="text-xs text-zinc-500 mt-1">Click &quot;Add Doctor&quot; to register the first doctor.</p>
          </div>
        ) : filteredDoctors.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E5EEEC] flex flex-col items-center justify-center py-16 text-zinc-400">
            <Search className="h-10 w-10 mb-3 text-zinc-300" />
            <p className="font-semibold text-sm text-[#0F241F]">No matching doctors found</p>
          </div>
        ) : (
          <div className="space-y-6">
            {doctorsByHospital.map(({ hospital, doctors: docs }) => (
              <div
                key={hospital.id}
                className="bg-white rounded-2xl border border-[#E5EEEC] overflow-hidden"
              >
                <div className="px-6 py-4 bg-[#F7FAF9] border-b border-[#E5EEEC] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-[#EBF7F5] text-[#0D7A64] rounded-xl flex items-center justify-center">
                      <Hospital className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-sm text-[#0F241F]">{hospital.name}</h3>
                      <p className="text-xs text-zinc-500">
                        {hospital.city} · {docs.length} doctor{docs.length !== 1 ? "s" : ""}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#F0F5F3]">
                        <th className="text-left px-6 py-3 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Doctor</th>
                        <th className="text-left px-4 py-3 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Department</th>
                        <th className="text-left px-4 py-3 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Specialization</th>
                        <th className="text-left px-4 py-3 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Qualification</th>
                        <th className="text-left px-4 py-3 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Exp.</th>
                        <th className="text-left px-4 py-3 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Status</th>
                        <th className="text-right px-6 py-3 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F5F3]">
                      {docs.map((d) => (
                        <tr key={d.id} className="hover:bg-[#F7FAF9]/70 transition-colors">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 bg-[#EBF7F5] text-[#0D7A64] rounded-full flex items-center justify-center font-bold text-xs shrink-0">
                                {d.name.charAt(0)}
                              </div>
                              <div>
                                <p className="font-semibold text-sm text-[#0F241F]">{d.name}</p>
                                <p className="text-xs text-zinc-500">{d.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <span className="inline-flex px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-[#F7FAF9] text-zinc-700 border border-[#E5EEEC]">
                              {d.departments?.name || "—"}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <p className="text-xs font-medium text-[#0F241F]">{d.specialization}</p>
                          </td>
                          <td className="px-4 py-4">
                            <span className="inline-flex px-2 py-0.5 text-[11px] font-semibold rounded-md bg-[#EBF7F5] text-[#0D7A64]">
                              {d.qualification}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <span className="text-xs font-semibold text-[#0F241F]">{d.experience}y</span>
                          </td>
                          <td className="px-4 py-4">
                            <button
                              type="button"
                              onClick={() => toggleLeave(d.id, d.is_on_leave)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-full border transition-colors cursor-pointer ${
                                d.is_on_leave
                                  ? "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
                                  : "bg-[#EBF7F5] text-[#0D7A64] border-[#C9E8E0] hover:bg-[#DCF1EC]"
                              }`}
                            >
                              {d.is_on_leave ? (
                                <>
                                  <UserX className="h-3 w-3" /> On Leave
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3 w-3" /> Available
                                </>
                              )}
                            </button>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleEdit(d)}
                                className="p-1.5 hover:bg-[#EBF7F5] rounded-lg transition-colors text-zinc-400 hover:text-[#0D7A64] cursor-pointer"
                                aria-label="Edit doctor"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteConfirm(d.id)}
                                className="p-1.5 hover:bg-red-50 rounded-lg transition-colors text-zinc-400 hover:text-red-600 cursor-pointer"
                                aria-label="Delete doctor"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Delete Confirm Modal */}
      <AnimatePresence>
        {deleteConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/35 backdrop-blur-xs flex items-center justify-center z-50 p-4"
            onClick={() => setDeleteConfirm(null)}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="bg-white rounded-2xl border border-[#E5EEEC] shadow-xl w-full max-w-sm p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-11 h-11 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-[#0F241F] text-center mb-1.5">Remove Doctor?</h3>
              <p className="text-xs text-zinc-500 text-center mb-6">
                This doctor&apos;s account and associated data will be removed. This cannot be undone.
              </p>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 px-4 py-2 text-xs font-semibold text-zinc-600 bg-[#F7FAF9] border border-[#E5EEEC] rounded-full hover:bg-zinc-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(deleteConfirm)}
                  className="flex-1 px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-full hover:bg-red-700 transition-colors cursor-pointer"
                >
                  Remove
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
