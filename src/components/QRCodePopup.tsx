"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { X, Clock, User, Calendar, Activity } from "lucide-react";

interface QRCodePopupProps {
  isOpen: boolean;
  onClose: () => void;
  qrCode: string;
  tokenNumber: number;
  patientName: string;
  hospitalName: string;
  departmentName: string;
  doctorName: string;
  estimatedWaitTime: number;
  position: number;
  isEmergency?: boolean;
}

export function QRCodePopup({
  isOpen,
  onClose,
  qrCode,
  tokenNumber,
  patientName,
  hospitalName,
  departmentName,
  doctorName,
  estimatedWaitTime,
  position,
  isEmergency = false
}: QRCodePopupProps) {
  const [showSmallQR, setShowSmallQR] = useState(false);

  if (!isOpen && !showSmallQR) return null;
  if (typeof document === "undefined") return null;

  const formatWaitTime = (minutes: number) => {
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}min`;
  };

  return createPortal(
    <>
      {/* Main QR Code Popup */}
      {isOpen && (
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4"
        onClick={onClose}
      >
        <div
          className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl text-slate-900 dark:text-white"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              {isEmergency ? 'Emergency Queue' : 'Queue Confirmation'}
            </h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200 transition-colors"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          <div className="text-center mb-6">
            <div className="w-48 h-48 mx-auto mb-4 bg-white p-4 rounded-lg border-2 border-gray-200 dark:border-zinc-700">
              <img src={qrCode} alt="QR Code" className="w-full h-full" />
            </div>
            <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
              isEmergency 
                ? 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300' 
                : 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300'
            }`}>
              Token #{tokenNumber}
            </div>
          </div>

          <div className="space-y-3 mb-6">
            <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-zinc-800/70 rounded-lg">
              <div className="flex items-center space-x-2">
                <User className="h-4 w-4 text-gray-500 dark:text-zinc-400" />
                <span className="text-sm text-gray-600 dark:text-zinc-400">Patient</span>
              </div>
              <span className="text-sm font-medium">{patientName}</span>
            </div>

            <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-zinc-800/70 rounded-lg">
              <div className="flex items-center space-x-2">
                <Calendar className="h-4 w-4 text-gray-500 dark:text-zinc-400" />
                <span className="text-sm text-gray-600 dark:text-zinc-400">Hospital</span>
              </div>
              <span className="text-sm font-medium">{hospitalName}</span>
            </div>

            <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-zinc-800/70 rounded-lg">
              <div className="flex items-center space-x-2">
                <Activity className="h-4 w-4 text-gray-500 dark:text-zinc-400" />
                <span className="text-sm text-gray-600 dark:text-zinc-400">Department</span>
              </div>
              <span className="text-sm font-medium">{departmentName}</span>
            </div>

            <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-zinc-800/70 rounded-lg">
              <div className="flex items-center space-x-2">
                <User className="h-4 w-4 text-gray-500 dark:text-zinc-400" />
                <span className="text-sm text-gray-600 dark:text-zinc-400">Doctor</span>
              </div>
              <span className="text-sm font-medium">{doctorName}</span>
            </div>

            <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-zinc-800/70 rounded-lg">
              <div className="flex items-center space-x-2">
                <Clock className="h-4 w-4 text-gray-500 dark:text-zinc-400" />
                <span className="text-sm text-gray-600 dark:text-zinc-400">Wait Time</span>
              </div>
              <span className="text-sm font-medium text-orange-600 dark:text-orange-400">
                {formatWaitTime(estimatedWaitTime)}
              </span>
            </div>

            <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-zinc-800/70 rounded-lg">
              <div className="flex items-center space-x-2">
                <Activity className="h-4 w-4 text-gray-500 dark:text-zinc-400" />
                <span className="text-sm text-gray-600 dark:text-zinc-400">Position</span>
              </div>
              <span className="text-sm font-medium">#{position} in queue</span>
            </div>
          </div>

          <Button
            onClick={() => {
              setShowSmallQR(true);
              onClose();
            }}
            className="w-full"
            variant={isEmergency ? "destructive" : "default"}
          >
            {isEmergency ? 'Emergency Priority Active' : 'View Live Status'}
          </Button>
        </div>
      </div>
      )}

      {/* Small QR Code Widget */}
      {showSmallQR && (
        <div className="fixed top-4 right-4 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg shadow-lg p-3 z-40 max-w-xs text-slate-900 dark:text-white">
          <div className="flex justify-between items-start mb-2">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Live Status</h3>
            <button
              onClick={() => setShowSmallQR(false)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          
          <div className="w-24 h-24 mx-auto mb-2 bg-white p-1 rounded">
            <img src={qrCode} alt="QR Code" className="w-full h-full" />
          </div>
          
          <div className="text-center space-y-1">
            <div className={`inline-flex px-2 py-1 rounded text-xs font-medium ${
              isEmergency 
                ? 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300' 
                : 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300'
            }`}>
              #{tokenNumber}
            </div>
            <p className="text-xs text-gray-600 dark:text-zinc-300">
              {formatWaitTime(estimatedWaitTime)} wait
            </p>
            <p className="text-xs text-gray-500 dark:text-zinc-400">
              Position: #{position}
            </p>
          </div>
        </div>
      )}
    </>,
    document.body
  );
}
