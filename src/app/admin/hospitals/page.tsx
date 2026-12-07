"use client";

import { useEffect, useState, useRef } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle,
  ExternalLink,
  FileText,
  Hospital,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import AdminHeader from "@/components/AdminHeader";

const HOSPITAL_TYPES = ["private", "government", "clinic", "multi-specialty", "trust"] as const;

interface HospitalItem {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  hospital_type: string;
  bed_count: number;
  accreditation: string;
  website: string;
  license_number: string;
  license_expiry: string;
  license_document_url: string;
  is_active: boolean;
  created_at: string;
}

const emptyForm = {
  name: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  phone: "",
  email: "",
  hospital_type: "private",
  bed_count: "",
  accreditation: "",
  website: "",
  license_number: "",
  license_expiry: "",
};

const INPUT_CLASS =
  "w-full px-3.5 py-2.5 border border-[#E5EEEC] bg-[#F7FAF9]/60 rounded-xl text-sm text-[#0F241F] placeholder:text-zinc-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0D7A64]/15 focus:border-[#0D7A64] transition-colors";

export default function AdminHospitalsPage() {
  const { isLoaded, isSignedIn } = useUser();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [hospitals, setHospitals] = useState<HospitalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [licenseFile, setLicenseFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.push("/sign-in");
    }
  }, [isLoaded, isSignedIn, router]);

  useEffect(() => {
    if (isLoaded && isSignedIn) fetchHospitals();
  }, [isLoaded, isSignedIn]);

  const fetchHospitals = async () => {
    setLoading(true);
    try {
      const response = await fetch("/backend-api/admin/hospitals");
      const result = await response.json();
      setHospitals(result.data || []);
    } finally {
      setLoading(false);
    }
  };

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setLicenseFile(file);
  };

  const uploadLicenseDocument = async (): Promise<string | null> => {
    if (!licenseFile) return null;
    setUploading(true);
    const body = new FormData();
    body.append("file", licenseFile);
    const response = await fetch("/backend-api/admin/hospitals/license-document", { method: "POST", body });
    const result = await response.json();
    setUploading(false);
    if (!response.ok) {
      showToast("error", result.error || "License upload failed");
      return null;
    }
    return result.data.url;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.address || !form.city || !form.state || !form.pincode || !form.phone || !form.email) {
      showToast("error", "Please fill all required fields.");
      return;
    }
    setSaving(true);

    let licenseDocUrl: string | null = null;
    if (licenseFile) {
      licenseDocUrl = await uploadLicenseDocument();
      if (!licenseDocUrl) {
        setSaving(false);
        return;
      }
    }

    const payload: Record<string, unknown> = {
      ...form,
      bed_count: form.bed_count ? parseInt(form.bed_count) : 0,
      license_expiry: form.license_expiry || null,
    };
    if (licenseDocUrl) payload.license_document_url = licenseDocUrl;

    const response = await fetch(
      editingId ? `/backend-api/admin/hospitals/${editingId}` : "/backend-api/admin/hospitals",
      {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const result = await response.json();

    setSaving(false);
    if (!response.ok) {
      showToast("error", result.error || "Failed to save hospital");
      return;
    }

    showToast("success", editingId ? "Hospital updated successfully." : "Hospital added successfully.");
    resetForm();
    fetchHospitals();
  };

  const resetForm = () => {
    setForm(emptyForm);
    setLicenseFile(null);
    setEditingId(null);
    setShowForm(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleEdit = (h: HospitalItem) => {
    setForm({
      name: h.name,
      address: h.address,
      city: h.city,
      state: h.state,
      pincode: h.pincode,
      phone: h.phone,
      email: h.email,
      hospital_type: h.hospital_type || "private",
      bed_count: h.bed_count?.toString() || "",
      accreditation: h.accreditation || "",
      website: h.website || "",
      license_number: h.license_number || "",
      license_expiry: h.license_expiry || "",
    });
    setEditingId(h.id);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id: string) => {
    const response = await fetch(`/backend-api/admin/hospitals/${id}`, { method: "DELETE" });
    const result = await response.json();
    if (!response.ok) {
      showToast("error", result.error || "Failed to deactivate hospital");
      return;
    }
    showToast("success", "Hospital removed.");
    setDeleteConfirm(null);
    fetchHospitals();
  };

  const toggleActive = async (id: string, current: boolean) => {
    await fetch(`/backend-api/admin/hospitals/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !current }),
    });
    fetchHospitals();
  };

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
        activeTab="hospitals"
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
            Add Hospital
          </button>
        }
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        {/* Clean Editorial Intro */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#0D7A64] block mb-1">
              Facility Hubs
            </span>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F241F]">
              Manage registered{" "}
              <span className="font-serif italic font-normal text-[#0D7A64]">hospitals</span>
            </h1>
          </div>
          <p className="text-xs text-zinc-500">
            {hospitals.length} facilit{hospitals.length === 1 ? "y" : "ies"} configured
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
                  {editingId ? "Edit Hospital" : "Add New Hospital"}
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
                    Basic Information
                  </h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="lg:col-span-2">
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                        Hospital Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        value={form.name}
                        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                        required
                        placeholder="e.g. ApolloCare Center"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                        Type <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={form.hospital_type}
                        onChange={(e) => setForm((f) => ({ ...f, hospital_type: e.target.value }))}
                        className={`${INPUT_CLASS} capitalize`}
                      >
                        {HOSPITAL_TYPES.map((t) => (
                          <option key={t} value={t} className="capitalize">
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="lg:col-span-2">
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                        Address <span className="text-red-500">*</span>
                      </label>
                      <input
                        value={form.address}
                        onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                        required
                        placeholder="Street address"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                        City <span className="text-red-500">*</span>
                      </label>
                      <input
                        value={form.city}
                        onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                        required
                        placeholder="City"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                        State <span className="text-red-500">*</span>
                      </label>
                      <input
                        value={form.state}
                        onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                        required
                        placeholder="State"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                        Pincode <span className="text-red-500">*</span>
                      </label>
                      <input
                        value={form.pincode}
                        onChange={(e) => setForm((f) => ({ ...f, pincode: e.target.value }))}
                        required
                        placeholder="6-digit pincode"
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
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">
                        Email <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                        required
                        placeholder="contact@hospital.com"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">Bed Count</label>
                      <input
                        type="number"
                        min="0"
                        value={form.bed_count}
                        onChange={(e) => setForm((f) => ({ ...f, bed_count: e.target.value }))}
                        placeholder="0"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">Accreditation</label>
                      <input
                        value={form.accreditation}
                        onChange={(e) => setForm((f) => ({ ...f, accreditation: e.target.value }))}
                        placeholder="e.g. NABH, JCI"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">Website</label>
                      <input
                        value={form.website}
                        onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
                        placeholder="https://hospital.com"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-[#E5EEEC] pt-5">
                  <h3 className="text-xs font-semibold text-[#0D7A64] uppercase tracking-wider mb-3.5">
                    License &amp; Compliance
                  </h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">License Number</label>
                      <input
                        value={form.license_number}
                        onChange={(e) => setForm((f) => ({ ...f, license_number: e.target.value }))}
                        placeholder="e.g. MH/HOS/2024/1234"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">License Expiry Date</label>
                      <input
                        type="date"
                        value={form.license_expiry}
                        onChange={(e) => setForm((f) => ({ ...f, license_expiry: e.target.value }))}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1.5">License Document</label>
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center gap-2.5 px-3.5 py-2.5 border border-dashed border-[#CBDED8] bg-[#F7FAF9] rounded-xl cursor-pointer hover:border-[#0D7A64] hover:bg-[#EBF7F5]/60 transition-colors"
                      >
                        <Upload className="h-4 w-4 text-[#0D7A64] shrink-0" />
                        <span className="text-xs text-zinc-600 truncate">
                          {licenseFile ? licenseFile.name : "Upload PDF / Image"}
                        </span>
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={saving || uploading}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0D7A64] hover:bg-[#0A6250] text-white text-xs sm:text-sm font-semibold rounded-full shadow-xs disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {(saving || uploading) && <Loader2 className="h-4 w-4 animate-spin" />}
                    {editingId ? "Save Changes" : "Add Hospital"}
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

        {/* Clean Hospitals Table */}
        <div className="bg-white rounded-2xl border border-[#E5EEEC] overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-7 w-7 animate-spin text-[#0D7A64]" />
            </div>
          ) : hospitals.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-zinc-400">
              <div className="w-12 h-12 rounded-2xl bg-[#EBF7F5] text-[#0D7A64] flex items-center justify-center mb-3">
                <Hospital className="h-6 w-6" />
              </div>
              <p className="font-semibold text-sm text-[#0F241F]">No hospitals yet</p>
              <p className="text-xs text-zinc-500 mt-1">Click &quot;Add Hospital&quot; to register your first facility.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F7FAF9] border-b border-[#E5EEEC]">
                    <th className="text-left px-6 py-3.5 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Hospital</th>
                    <th className="text-left px-4 py-3.5 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Location</th>
                    <th className="text-left px-4 py-3.5 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Type</th>
                    <th className="text-left px-4 py-3.5 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">License</th>
                    <th className="text-left px-4 py-3.5 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Beds</th>
                    <th className="text-left px-4 py-3.5 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Status</th>
                    <th className="text-right px-6 py-3.5 text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F5F3]">
                  {hospitals.map((h) => {
                    const isExpiringSoon = h.license_expiry
                      ? new Date(h.license_expiry) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
                      : false;
                    return (
                      <tr key={h.id} className="hover:bg-[#F7FAF9]/70 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 bg-[#EBF7F5] text-[#0D7A64] rounded-xl flex items-center justify-center shrink-0">
                              <Hospital className="h-4 w-4" />
                            </div>
                            <div>
                              <p className="font-semibold text-sm text-[#0F241F]">{h.name}</p>
                              <p className="text-xs text-zinc-500">{h.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-xs font-medium text-[#0F241F]">
                            {h.city}, {h.state}
                          </p>
                          <p className="text-[11px] text-zinc-400">{h.pincode}</p>
                        </td>
                        <td className="px-4 py-4">
                          <span className="inline-flex px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-[#F7FAF9] text-zinc-700 border border-[#E5EEEC] capitalize">
                            {h.hospital_type || "private"}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          {h.license_number ? (
                            <div>
                              <p className="font-mono text-xs text-[#0F241F]">{h.license_number}</p>
                              {h.license_expiry && (
                                <p className={`text-[11px] mt-0.5 ${isExpiringSoon ? "text-amber-600 font-semibold" : "text-zinc-400"}`}>
                                  Exp: {new Date(h.license_expiry).toLocaleDateString("en-IN")}
                                </p>
                              )}
                              {h.license_document_url && (
                                <a
                                  href={h.license_document_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] text-[#0D7A64] hover:underline mt-0.5 font-medium"
                                >
                                  <FileText className="h-3 w-3" /> View Doc
                                </a>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-zinc-400 italic">Not provided</span>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <span className="text-xs font-semibold text-[#0F241F]">{h.bed_count || 0}</span>
                        </td>
                        <td className="px-4 py-4">
                          <button
                            type="button"
                            onClick={() => toggleActive(h.id, h.is_active ?? true)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-full border transition-colors cursor-pointer ${
                              (h.is_active ?? true)
                                ? "bg-[#EBF7F5] text-[#0D7A64] border-[#C9E8E0]"
                                : "bg-zinc-100 text-zinc-500 border-zinc-200"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${(h.is_active ?? true) ? "bg-emerald-500" : "bg-zinc-400"}`} />
                            {(h.is_active ?? true) ? "Active" : "Inactive"}
                          </button>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-1.5">
                            {h.website && (
                              <a
                                href={h.website}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 hover:bg-[#F7FAF9] rounded-lg transition-colors text-zinc-400 hover:text-[#0F241F]"
                                aria-label="Open website"
                              >
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => handleEdit(h)}
                              className="p-1.5 hover:bg-[#EBF7F5] rounded-lg transition-colors text-zinc-400 hover:text-[#0D7A64] cursor-pointer"
                              aria-label="Edit hospital"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirm(h.id)}
                              className="p-1.5 hover:bg-red-50 rounded-lg transition-colors text-zinc-400 hover:text-red-600 cursor-pointer"
                              aria-label="Delete hospital"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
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
              <h3 className="text-base font-semibold text-[#0F241F] text-center mb-1.5">Delete Hospital?</h3>
              <p className="text-xs text-zinc-500 text-center mb-6">
                This will also remove associated departments and doctors. This action cannot be undone.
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
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
