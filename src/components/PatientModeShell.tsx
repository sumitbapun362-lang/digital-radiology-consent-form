import React, { useState } from 'react';
import { Lock, Minus, Plus, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { STAFF_PASSWORD_PIN } from '../utils/rules';

interface PatientModeShellProps {
  children: React.ReactNode;
}

export function PatientModeShell({ children }: PatientModeShellProps) {
  const { zoomLevel, stepZoom, unlockPatientModeWithPin } = useApp();
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockPatientModeWithPin(pinInput)) {
      setPinError('Incorrect staff PIN. Enter 1234.');
      return;
    }
    setPinError('');
    setPinInput('');
    setPinModalOpen(false);
  };

  const scaleFactor = zoomLevel / 100;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Patient Mode Top Bar with persistent A- / A+ Zoom and PIN Exit */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-6 h-20 flex items-center justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          <span className="text-xl font-bold tracking-wide text-slate-900 whitespace-nowrap">
            RADIOLOGY DEPARTMENT
          </span>
          <span className="text-slate-300" aria-hidden="true">
            |
          </span>
          <span className="text-sm font-medium text-slate-600 truncate">
            Patient Mode · Tablet Locked
          </span>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          {/* Persistent Zoom Control: 100%, 125%, 150%, 200% */}
          <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-lg p-1">
            <button
              type="button"
              onClick={() => stepZoom(-1)}
              disabled={zoomLevel === 100}
              aria-label="Decrease text size (A-)"
              className="min-h-[56px] min-w-[56px] px-3 rounded-md bg-white border border-slate-200 font-bold text-base text-slate-800 disabled:opacity-40 inline-flex items-center justify-center gap-1"
            >
              <span>A</span>
              <Minus className="w-4 h-4" aria-hidden="true" />
            </button>
            <span
              data-testid="zoom-level-display"
              className="px-3 text-sm font-mono-tabular font-semibold text-slate-900 min-w-[56px] text-center"
            >
              {zoomLevel}%
            </span>
            <button
              type="button"
              onClick={() => stepZoom(1)}
              disabled={zoomLevel === 200}
              aria-label="Increase text size (A+)"
              className="min-h-[56px] min-w-[56px] px-3 rounded-md bg-white border border-slate-200 font-bold text-base text-slate-800 disabled:opacity-40 inline-flex items-center justify-center gap-1"
            >
              <span>A</span>
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setPinInput('');
              setPinError('');
              setPinModalOpen(true);
            }}
            className="min-h-[56px] px-4 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg text-sm font-semibold text-slate-700 inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Lock className="w-4 h-4" aria-hidden="true" />
            Return to Staff
          </button>
        </div>
      </header>

      {/* Scaled Patient Content Area */}
      <div
        className="flex-1 max-w-6xl w-full mx-auto px-6 py-6"
        style={{ fontSize: `${scaleFactor}rem` }}
      >
        {children}
      </div>

      {/* Staff PIN Unlock Modal */}
      {pinModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pin-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-6"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-7 space-y-5">
            <div className="flex items-center justify-between">
              <h2 id="pin-modal-title" className="text-xl font-bold text-slate-900">
                Return to Staff Mode
              </h2>
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                aria-label="Close PIN modal"
                className="min-h-[56px] min-w-[56px] flex items-center justify-center rounded-lg border border-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Enter the staff PIN (1234) to unlock the tablet from Patient Mode.
            </p>
            <form onSubmit={handlePinSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="staff-exit-pin" className="block text-sm font-semibold text-slate-700">
                    Staff PIN
                  </label>
                  <button
                    type="button"
                    data-testid="fill-demo-exit-pin"
                    onClick={() => {
                      setPinInput(STAFF_PASSWORD_PIN);
                      setPinError('');
                    }}
                    className="min-h-[36px] px-3 bg-blue-50 hover:bg-blue-100 border border-blue-300 text-blue-800 font-semibold text-xs rounded-lg"
                  >
                    Use Demo PIN (1234)
                  </button>
                </div>
                <input
                  id="staff-exit-pin"
                  type="password"
                  inputMode="numeric"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="1234"
                  className="w-full min-h-[56px] px-4 border border-slate-300 rounded-lg text-lg font-mono-tabular"
                  autoFocus
                  required
                />
              </div>
              {pinError && (
                <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">
                  {pinError}
                </div>
              )}
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setPinModalOpen(false)}
                  className="min-h-[56px] px-5 border border-slate-300 rounded-lg font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[56px] px-6 bg-blue-700 text-white font-semibold rounded-lg"
                >
                  Unlock Staff Mode
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
