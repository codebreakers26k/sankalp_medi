"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useUser } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Clock, User, Activity, X } from "lucide-react";
import { QRCodePopup } from "./QRCodePopup";

interface EmergencyButtonProps {
  hospitalId: string;
  departmentId: string;
  onEmergencyCreated?: (data: any) => void;
}

export function EmergencyButton({ hospitalId, departmentId, onEmergencyCreated }: EmergencyButtonProps) {
  const { user } = useUser();
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [qrData, setQrData] = useState<any>(null);

  const handleEmergencyClick = async () => {
    if (!hospitalId) {
      alert('Please select a hospital first before activating emergency.');
      return;
    }
    setShowModal(true);
  };

  const handleEmergencySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (!hospitalId) {
        alert('Please select hospital first');
        setLoading(false);
        return;
      }

      if (user) {
        await fetch('/backend-api/ensure-user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.id,
            name: user.fullName || 'Emergency Patient',
            email: user.primaryEmailAddress?.emailAddress || `${user.id}@mediqueue.local`,
          }),
        });
      }

      // Create emergency queue entry via API
      const response = await fetch('/backend-api/emergency-queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hospitalId,
          patientName: user?.fullName || 'Emergency Patient',
          userId: user?.id || 'emergency_user',
          userEmail: user?.primaryEmailAddress?.emailAddress || ''
        })
      });

      const emergencyDept = await response.json();

      if (response.ok && emergencyDept) {
        setQrData({
          qrCode: emergencyDept.qr_code || emergencyDept.qrCode,
          tokenNumber: emergencyDept.token_number || emergencyDept.tokenNumber,
          patientName: emergencyDept.patient_name || emergencyDept.patientName || 'Emergency Patient',
          hospitalName: emergencyDept.hospitalName || 'Hospital',
          departmentName: emergencyDept.departmentName || 'Emergency',
          doctorName: emergencyDept.doctorName || 'Emergency Team',
          estimatedWaitTime: 0,
          position: 1,
          isEmergency: true
        });
        setShowQR(true);
        setShowModal(false);
        onEmergencyCreated?.(emergencyDept);
        
        alert('Emergency queue created! Patient prioritized for immediate attention.');
      } else {
        throw new Error(emergencyDept.error || 'Failed to create emergency queue');
      }
    } catch (error: any) {
      console.error('Error creating emergency queue:', error);
      alert(`Failed to create emergency queue: ${error.message}. Please try again.`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Emergency Button */}
      <Button
        onClick={handleEmergencyClick}
        className="bg-red-600 hover:bg-red-700 text-white font-bold py-4 px-6 rounded-lg shadow-lg transform transition-all hover:scale-105"
      >
        <AlertTriangle className="h-5 w-5 mr-2" />
        EMERGENCY
      </Button>

      {/* Emergency Modal */}
      {showModal && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl p-8 max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-red-600 dark:text-red-400">Emergency Queue</h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <div className="mb-6">
              <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg p-4">
                <div className="flex items-center space-x-3">
                  <AlertTriangle className="h-8 w-8 text-red-600 dark:text-red-400 shrink-0" />
                  <div>
                    <h3 className="font-semibold text-red-900 dark:text-red-200">Emergency Protocol</h3>
                    <p className="text-sm text-red-700 dark:text-red-300 mt-1">
                      Patient will be placed at the front of the queue with immediate priority and assigned to the Emergency department doctor.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <form onSubmit={handleEmergencySubmit} className="space-y-4">
              <div className="bg-gray-50 dark:bg-zinc-800/70 rounded-lg p-4">
                <div className="flex items-center space-x-2 mb-2">
                  <Clock className="h-4 w-4 text-gray-500 dark:text-zinc-400" />
                  <span className="text-sm font-medium text-gray-700 dark:text-zinc-200">Emergency Details</span>
                </div>
                <ul className="text-sm text-gray-600 dark:text-zinc-300 space-y-1">
                  <li>• Placed at #1 position in queue</li>
                  <li>• Assigned to Emergency department</li>
                  <li>• Doctor notified immediately</li>
                  <li>• Zero wait time</li>
                  <li>• Admin alerted</li>
                </ul>
              </div>

              <div className="flex space-x-3">
                <Button
                  type="button"
                  onClick={() => setShowModal(false)}
                  variant="outline"
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                >
                  {loading ? 'Processing...' : 'Activate Emergency'}
                </Button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* QR Code Popup for Emergency */}
      <QRCodePopup
        isOpen={showQR}
        onClose={() => setShowQR(false)}
        qrCode={qrData?.qrCode || ''}
        tokenNumber={qrData?.tokenNumber || 0}
        patientName={qrData?.patientName || ''}
        hospitalName={qrData?.hospitalName || ''}
        departmentName={qrData?.departmentName || ''}
        doctorName={qrData?.doctorName || ''}
        estimatedWaitTime={qrData?.estimatedWaitTime || 0}
        position={qrData?.position || 1}
        isEmergency={true}
      />
    </>
  );
}
