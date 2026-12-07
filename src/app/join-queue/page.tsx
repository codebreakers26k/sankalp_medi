"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Hospital, Users, User as UserIcon, Calendar, Mail, Activity, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { QRCodePopup } from "@/components/QRCodePopup";
import { EmergencyButton } from "@/components/EmergencyButton";
import { QueueStatusWidget } from "@/components/QueueStatusWidget";
import PortalNavbar, { PATIENT_NAV_LINKS } from "@/components/PortalNavbar";

export default function JoinQueuePage() {
  const router = useRouter();
  const { user, isLoaded, isSignedIn } = useUser();
  const [selectedHospital, setSelectedHospital] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState("");
  const [selectedDoctor, setSelectedDoctor] = useState("");
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    age: "",
    dob: "",
    email: "",
  });
  const [showQRPopup, setShowQRPopup] = useState(false);
  const [qrData, setQrData] = useState<any>(null);
  const [activeQueue, setActiveQueue] = useState<any>(null);
  const [activeQueueLoading, setActiveQueueLoading] = useState(true);

  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      router.push("/sign-in");
    }
    if (user) {
      setFormData({
        name: user.fullName || "",
        age: "",
        dob: "",
        email: user.primaryEmailAddress?.emailAddress || "",
      });
    }
  }, [isLoaded, isSignedIn, user, router]);

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      fetchHospitals();
      fetchActiveQueue();
      const refresh = window.setInterval(fetchActiveQueue, 15_000);
      return () => window.clearInterval(refresh);
    }
  }, [isLoaded, isSignedIn]);

  const fetchActiveQueue = async () => {
    try {
      const response = await fetch('/backend-api/queue/mine/active', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Failed to check active queue');
      const currentQueue = result.active ? result.data : null;
      setActiveQueue(currentQueue);
      if (currentQueue?.hospital_id) {
        setSelectedHospital((current) => current || currentQueue.hospital_id);
      }
    } catch (error: any) {
      console.warn('Could not check active queue:', error?.message || error);
    } finally {
      setActiveQueueLoading(false);
    }
  };

  useEffect(() => {
    if (selectedHospital) {
      fetchDepartments(selectedHospital);
    } else {
      setDepartments([]);
      setSelectedDepartment('');
    }
    setDoctors([]);
    setSelectedDoctor('');
  }, [selectedHospital]);

  useEffect(() => {
    if (selectedHospital && selectedDepartment) {
      fetchDoctors(selectedHospital, selectedDepartment);
    } else {
      setDoctors([]);
      setSelectedDoctor('');
    }
  }, [selectedHospital, selectedDepartment]);

  const fetchHospitals = async () => {
    try {
      const response = await fetch('/backend-api/hospitals');
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Failed to load hospitals');
      setHospitals(result.data || []);
    } catch (error: any) {
      console.error('Error fetching hospitals:', error?.message || error);
    }
  };

  const fetchDepartments = async (hospitalId: string) => {
    try {
      const response = await fetch(`/backend-api/departments?hospitalId=${encodeURIComponent(hospitalId)}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Failed to load departments');
      setDepartments(result.data || []);
    } catch (error: any) {
      console.error('Error fetching departments:', error?.message || error);
    }
  };

  const fetchDoctors = async (hospitalId: string, departmentId: string) => {
    try {
      const response = await fetch(`/backend-api/doctors?hospitalId=${encodeURIComponent(hospitalId)}&departmentId=${encodeURIComponent(departmentId)}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Failed to load doctors');
      setDoctors(result.data || []);
    } catch (error: any) {
      console.error('Error fetching doctors:', error?.message || error);
    }
  };

  const calculateWaitTime = async (departmentId: string): Promise<number> => {
    try {
      const response = await fetch(`/backend-api/queue/status?departmentId=${encodeURIComponent(departmentId)}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Failed to load queue status');
      return Math.round(result.data?.metrics?.averageWaitTime || 0);
    } catch (error) {
      console.error('Error calculating wait time:', error);
      return 30; // Default 30 minutes
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!user) return;
    if (activeQueue) {
      alert('You already have an active queue. Complete or cancel it before joining another normal queue. Emergency access remains available.');
      return;
    }
    
    setLoading(true);
    try {
      // First, ensure user exists in the database using server-side API
      const patientId = `PAT${Date.now().toString().slice(-6)}`;
      const userResponse = await fetch('/backend-api/ensure-user', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id,
          name: formData.name,
          email: formData.email,
          patientId: patientId
        }),
      });

      if (!userResponse.ok) {
        const errorData = await userResponse.json();
        console.error('User upsert error:', errorData);
        throw new Error(errorData.error || 'Failed to create user');
      }
      
      const queueResponse = await fetch('/backend-api/queue/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
        patientName: formData.name,
        hospitalId: selectedHospital,
        departmentId: selectedDepartment,
        doctorId: selectedDoctor || null,
        treatmentType: 'General Consultation',
        }),
      });
      const queueResult = await queueResponse.json();
      if (!queueResponse.ok) {
        if (queueResponse.status === 409) await fetchActiveQueue();
        throw new Error(queueResult.error || 'Failed to join queue');
      }
      const queueEntry = queueResult.data;
      setActiveQueue(queueEntry);
      const hospitalData = hospitals.find(h => h.id === selectedHospital);
      const departmentData = departments.find(d => d.id === selectedDepartment);
      const doctorData = doctors.find(d => d.id === selectedDoctor);

      // Show QR popup
      setQrData({
        qrCode: queueEntry.qr_code,
        tokenNumber: queueEntry.token_number,
        patientName: formData.name,
        hospitalName: hospitalData?.name || 'Unknown Hospital',
        departmentName: departmentData?.name || 'Unknown Department',
        doctorName: doctorData?.name || 'Available Doctor',
        estimatedWaitTime: queueEntry.estimated_wait_time || 0,
        position: queueEntry.position || 1,
        isEmergency: false
      });
      setShowQRPopup(true);
    } catch (error: any) {
      console.error('Error joining queue:', error);
      console.error('Error details:', {
        message: error?.message,
        code: error?.code,
        details: error?.details,
        hint: error?.hint
      });
      alert(`Failed to join queue. Error: ${error?.message || 'Unknown error'}. Please try again.`);
    } finally {
      setLoading(false);
    }
  };

  if (!isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8FAFC] via-white to-[#EFF6FF] relative overflow-hidden">
      {/* Animated Background Blobs */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
        <motion.div 
          animate={{ scale: [1, 1.1, 1], x: [0, 50, 0], y: [0, 30, 0] }}
          transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] bg-[#2563EB] rounded-full mix-blend-multiply filter blur-[100px] opacity-10"
        />
        <motion.div 
          animate={{ scale: [1, 1.2, 1], x: [0, -50, 0], y: [0, -30, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-[30%] -right-[10%] w-[40%] h-[60%] bg-[#7C3AED] rounded-full mix-blend-multiply filter blur-[120px] opacity-10"
        />
      </div>

      <PortalNavbar links={PATIENT_NAV_LINKS} activeKey="join" brandSub="Queue" />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="grid gap-8"
        >
          {selectedDepartment && (
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }}>
              <QueueStatusWidget 
                departmentId={selectedDepartment}
                hospitalId={selectedHospital}
              />
            </motion.div>
          )}
          
          <Card className="border-0 shadow-xl shadow-blue-900/5 ring-1 ring-gray-100 dark:ring-zinc-800 rounded-2xl overflow-hidden bg-white/90 dark:bg-zinc-900/90 backdrop-blur-sm border border-transparent dark:border-zinc-800">
          <CardHeader className="bg-gradient-to-b from-gray-50/50 to-white dark:from-zinc-800/50 dark:to-zinc-900 px-6 sm:px-8 py-6 border-b border-gray-100 dark:border-zinc-800">
            <CardTitle className="flex items-center gap-3 text-2xl font-bold text-slate-900 dark:text-white">
              <div className="p-2.5 bg-blue-100/50 rounded-xl text-blue-600">
                <Users className="h-6 w-6" />
              </div>
              Join Hospital Queue
            </CardTitle>
            <CardDescription className="text-slate-500 dark:text-zinc-400 text-base mt-2">
              Fill in your details to join the queue at your selected hospital and department
            </CardDescription>
          </CardHeader>
          <CardContent>
            {activeQueue && (
              <div className="mx-2 mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-900/60 dark:bg-amber-950/30">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-amber-100 p-2.5 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300">
                    <LockKeyhole className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-amber-950 dark:text-amber-100">You already have an active queue</h3>
                    <p className="mt-1 text-sm leading-6 text-amber-800 dark:text-amber-200">
                      Token #{activeQueue.token_number} at {activeQueue.hospital_name || 'your selected hospital'}
                      {activeQueue.department_name ? ` — ${activeQueue.department_name}` : ''}. Normal queue joining is locked until this visit is completed or cancelled. Emergency access remains available below.
                    </p>
                    <Link href="/digital-waiting-room" className="mt-3 inline-flex text-sm font-semibold text-amber-900 underline underline-offset-4 dark:text-amber-100">
                      View current queue status
                    </Link>
                  </div>
                </div>
              </div>
            )}
            <form onSubmit={handleSubmit} className="p-2 space-y-8">
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
                    Select Hospital
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Hospital className="h-5 w-5 text-slate-400" />
                    </div>
                    <select
                      value={selectedHospital}
                      onChange={(e) => {
                        setSelectedHospital(e.target.value);
                        setSelectedDepartment('');
                        setSelectedDoctor('');
                        setDoctors([]);
                      }}
                      required
                      className="w-full pl-11 pr-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl text-slate-700 dark:text-zinc-300 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] transition-all hover:bg-slate-50 appearance-none"
                    >
                      <option value="">Choose a hospital...</option>
                      {hospitals.map((hospital) => (
                        <option key={hospital.id} value={hospital.id}>
                          {hospital.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
                    Select Department
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Activity className="h-5 w-5 text-slate-400" />
                    </div>
                    <select
                      value={selectedDepartment}
                      onChange={(e) => {
                        setSelectedDepartment(e.target.value);
                        setSelectedDoctor('');
                      }}
                      required
                      disabled={!selectedHospital || Boolean(activeQueue)}
                      className="w-full pl-11 pr-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl text-slate-700 dark:text-zinc-300 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] transition-all hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed appearance-none"
                    >
                      <option value="">Choose a department...</option>
                      {departments.map((department) => (
                        <option key={department.id} value={department.id}>
                          {department.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
                  Select Doctor
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <UserIcon className="h-5 w-5 text-slate-400" />
                  </div>
                  <select
                    value={selectedDoctor}
                    onChange={(e) => setSelectedDoctor(e.target.value)}
                    required
                    disabled={!selectedDepartment || Boolean(activeQueue)}
                    className="w-full pl-11 pr-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl text-slate-700 dark:text-zinc-300 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] transition-all hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed appearance-none"
                  >
                    <option value="">Choose a doctor...</option>
                    {doctors.map((doctor) => (
                      <option key={doctor.id} value={doctor.id}>
                        {doctor.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
                    Full Name
                  </label>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <UserIcon className="h-5 w-5 text-slate-400 group-focus-within:text-[#2563EB] transition-colors" />
                    </div>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                      disabled={Boolean(activeQueue)}
                      placeholder="Enter your full name"
                      className="w-full pl-11 pr-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] transition-all hover:bg-slate-50"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
                    Email Address
                  </label>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Mail className="h-5 w-5 text-slate-400 group-focus-within:text-[#2563EB] transition-colors" />
                    </div>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      required
                      disabled={Boolean(activeQueue)}
                      placeholder="you@example.com"
                      className="w-full pl-11 pr-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] transition-all hover:bg-slate-50"
                    />
                  </div>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
                    Age
                  </label>
                  <div className="relative group">
                    <input
                      type="number"
                      value={formData.age}
                      onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                      required
                      disabled={Boolean(activeQueue)}
                      min="1"
                      max="120"
                      placeholder="Your age"
                      className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] transition-all hover:bg-slate-50"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
                    Date of Birth
                  </label>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Calendar className="h-5 w-5 text-slate-400 group-focus-within:text-[#2563EB] transition-colors" />
                    </div>
                    <input
                      type="date"
                      value={formData.dob}
                      onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                      required
                      disabled={Boolean(activeQueue)}
                      className="w-full pl-11 pr-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] transition-all hover:bg-slate-50"
                    />
                  </div>
                </div>
              </div>

              <motion.div 
                whileHover={{ scale: 1.01 }}
                className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-4 flex gap-3"
              >
                <div className="mt-0.5">
                  <div className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-xs font-bold">✓</div>
                </div>
                <p className="text-sm text-emerald-800 leading-relaxed">
                  <strong className="font-semibold text-emerald-900">Digital Token Generation:</strong> Your QR code and token number will be automatically generated upon joining. Live wait times are calculated from current queue activity.
                </p>
              </motion.div>

              <div className="flex flex-col sm:flex-row gap-4 pt-4">
                <Link href="/" className="flex-1">
                  <Button type="button" variant="outline" className="w-full py-6 text-base font-medium rounded-xl border-slate-200 text-slate-600 dark:text-zinc-400 hover:bg-slate-50 hover:text-slate-900 dark:text-white transition-all">
                    Cancel
                  </Button>
                </Link>
                <Button 
                  type="submit" 
                  className="flex-1 py-6 text-base font-medium rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1e40af] text-white shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50 hover:scale-[1.02] transition-all duration-300"
                  disabled={loading || activeQueueLoading || Boolean(activeQueue)}
                >
                  {loading ? 'Joining Queue...' : activeQueueLoading ? 'Checking Active Queue...' : activeQueue ? 'Already in an Active Queue' : 'Confirm & Join Queue'}
                </Button>
              </div>
            </form>

            {/* Emergency Button */}
            <div className="border-t border-slate-100 pt-8 mt-8 pb-4">
              <div className="text-center">
                <p className="text-sm font-medium text-slate-500 dark:text-zinc-400 mb-4 tracking-wide uppercase">
                  Require Immediate Attention?
                </p>
                <motion.div whileHover={{ scale: 1.02 }}>
                  <EmergencyButton 
                    hospitalId={selectedHospital}
                    departmentId={selectedDepartment}
                    onEmergencyCreated={(data) => {
                      console.log('Emergency created:', data);
                    }}
                  />
                </motion.div>
              </div>
            </div>
          </CardContent>
        </Card>
        </motion.div>
      </main>

    {/* QR Code Popup */}
    <QRCodePopup
      isOpen={showQRPopup}
      onClose={() => setShowQRPopup(false)}
      qrCode={qrData?.qrCode || ''}
      tokenNumber={qrData?.tokenNumber || 0}
      patientName={qrData?.patientName || ''}
      hospitalName={qrData?.hospitalName || ''}
      departmentName={qrData?.departmentName || ''}
      doctorName={qrData?.doctorName || ''}
      estimatedWaitTime={qrData?.estimatedWaitTime || 0}
      position={qrData?.position || 1}
      isEmergency={qrData?.isEmergency || false}
    />
    </div>
  );
}
