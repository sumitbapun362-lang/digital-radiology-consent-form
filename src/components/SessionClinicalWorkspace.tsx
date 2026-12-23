import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Clock, ShieldAlert, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { FormId } from '../types/consent';
import {
  evaluateFormBCompletionBlocks,
  evaluateRedAlerts,
  getFormAMissingFields,
  getFormBMissingFields,
  getFormCMissingFields,
  isFormBStaffChecklistComplete,
} from '../utils/rules';
import { FormAEditor } from './FormAEditor';
import { FormBEditor } from './FormBEditor';
import { FormCEditor } from './FormCEditor';
import { RedAlertBanner } from './RedAlertBanner';

export function SessionClinicalWorkspace() {
  const { activeSession, redAlertConfig, updateSession, navigateTo } = useApp();
  const [activeTab, setActiveTab] = useState<FormId>('A');

  useEffect(() => {
    if (activeSession && !activeSession.selectedForms.includes(activeTab)) {
      setActiveTab(activeSession.selectedForms[0] || 'A');
    }
  }, [activeSession, activeTab]);

  if (!activeSession) {
    return (
      <main className="max-w-4xl mx-auto px-6 py-12 text-center">
        <p className="text-lg font-semibold text-slate-800">No active session selected.</p>
        <button
          type="button"
          onClick={() => navigateTo('dashboard', null)}
          className="mt-4 min-h-[56px] px-6 bg-blue-700 text-white rounded-lg font-semibold"
        >
          Back to Dashboard
        </button>
      </main>
    );
  }

  const isRejected = activeSession.doctorReview.decision === 'Not cleared';
  const isPendingReview = activeSession.doctorReview.decision === 'Needs further evaluation';

  const alerts = evaluateRedAlerts(activeSession, redAlertConfig);
  const alertsChanged =
    alerts.some((a) => !activeSession.doctorReview.alertSnapshotIds.includes(a.id)) ||
    !activeSession.doctorReview.decision;
  const hasUnclearedAlerts =
    alerts.length > 0 &&
    (alertsChanged || activeSession.doctorReview.decision !== 'Cleared to proceed');
  const isBlockedByReview = isRejected || isPendingReview || hasUnclearedAlerts;

  const isFormASession = activeSession.selectedForms.includes('A');
  const formAMissingFields = isFormASession ? getFormAMissingFields(activeSession) : [];
  const formAComplete = formAMissingFields.length === 0;
  const isFormBSession = activeSession.selectedForms.includes('B');
  const formBBlocks = isFormBSession
    ? evaluateFormBCompletionBlocks(activeSession.formB)
    : [];
  const formBMissingFields = isFormBSession ? getFormBMissingFields(activeSession.formB) : [];
  const formBComplete = !isFormBSession || isFormBStaffChecklistComplete(activeSession.formB);
  const isFormCSession = activeSession.selectedForms.includes('C');
  const formCMissingFields = isFormCSession ? getFormCMissingFields(activeSession.formC) : [];
  const formCComplete = formCMissingFields.length === 0;

  const isSigned = Boolean(activeSession.eSignature);
  const formLocked = isSigned || isRejected || isPendingReview;

  const handleProceed = () => {
    if (isBlockedByReview) {
      navigateTo('doctor_review', activeSession.id);
      return;
    }
    navigateTo('explanation_capture', activeSession.id);
  };

  return (
    <main className="max-w-6xl mx-auto px-6 py-6 space-y-6 pb-14">
      {/* Calm Patient Context Header (Navigation moved to bottom) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {activeSession.demographics.name}{' '}
            <span className="font-mono-tabular text-base font-medium text-slate-600">
              ({activeSession.demographics.uhid} · v{activeSession.version})
            </span>
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {activeSession.demographics.age} yrs · {activeSession.demographics.sex || '—'} · Signer:{' '}
            <span className="font-semibold text-slate-900">{activeSession.signer.signerName}</span>
            {activeSession.signer.isSurrogate
              ? ` (${activeSession.signer.guardianRelationship})`
              : ' (Self)'}
          </p>
        </div>

        {isRejected ? (
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-50 border border-red-300 text-red-800 text-sm font-semibold">
            <XCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Rejected</span>
          </div>
        ) : isPendingReview ? (
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm font-semibold">
            <Clock className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Pending Evaluation</span>
          </div>
        ) : hasUnclearedAlerts ? (
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-50 border border-red-300 text-red-800 text-sm font-semibold">
            <ShieldAlert className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Awaiting Doctor Review ({alerts.length})</span>
          </div>
        ) : null}
      </div>

      {/* Live Red Alert & Form B Block Banner */}
      <RedAlertBanner
        alerts={alerts}
        blocks={formBBlocks}
        onOpenDoctorReview={() => navigateTo('doctor_review', activeSession.id)}
      />

      {isRejected && !isSigned && (
        <div
          role="alert"
          data-testid="doctor-review-rejected-notice"
          className="p-4 bg-red-50 border-2 border-red-400 rounded-xl flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 text-sm text-red-950"
        >
          <div className="flex-1 min-w-[240px]">
            <p className="font-bold">
              Form Rejected by Doctor / Radiologist — Not cleared to proceed.
            </p>
            <p className="text-red-800 mt-0.5">
              Further editing and progression are blocked unless a reviewing doctor updates the decision to Cleared to proceed.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigateTo('dashboard', null)}
              className="min-h-[44px] px-4 bg-white border border-red-300 hover:bg-red-100 text-red-900 font-semibold rounded-lg"
            >
              Go to Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigateTo('doctor_review', activeSession.id)}
              className="min-h-[44px] px-4 bg-red-700 hover:bg-red-800 text-white font-semibold rounded-lg"
            >
              View Doctor Review
            </button>
          </div>
        </div>
      )}

      {!isRejected && isPendingReview && !isSigned && (
        <div
          role="alert"
          data-testid="doctor-review-pending-notice"
          className="p-4 bg-amber-50 border-2 border-amber-400 rounded-xl flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 text-sm text-amber-950"
        >
          <div className="flex-1 min-w-[240px]">
            <p className="font-bold">
              Form Pending — Needs further evaluation by Doctor / Radiologist.
            </p>
            <p className="text-amber-900 mt-0.5">
              Further form completion is paused until a reviewing doctor clears this session to proceed.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigateTo('dashboard', null)}
              className="min-h-[44px] px-4 bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 font-semibold rounded-lg"
            >
              Go to Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigateTo('doctor_review', activeSession.id)}
              className="min-h-[44px] px-4 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg"
            >
              Open Doctor Review
            </button>
          </div>
        </div>
      )}

      {!isRejected && !isPendingReview && hasUnclearedAlerts && !isSigned && (
        <div
          role="alert"
          data-testid="doctor-review-gate-notice"
          className="p-4 bg-red-50 border border-red-300 rounded-xl flex flex-wrap items-center justify-between gap-3 text-sm text-red-900"
        >
          <p className="font-semibold">
            Alert rule triggered — this session is in Doctor Review Gate on the Dashboard. Further form progression is unlocked after Doctor Review clears it.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigateTo('dashboard', null)}
              className="min-h-[44px] px-4 bg-white border border-red-300 hover:bg-red-100 text-red-900 font-semibold rounded-lg"
            >
              Go to Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigateTo('doctor_review', activeSession.id)}
              className="min-h-[44px] px-4 bg-red-700 hover:bg-red-800 text-white font-semibold rounded-lg"
            >
              Open Doctor Review Gate
            </button>
          </div>
        </div>
      )}

      {!isBlockedByReview && !formAComplete && (
        <div
          role="alert"
          data-testid="form-a-missing-banner"
          className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-sm font-medium text-amber-950"
        >
          Complete compulsory Form A fields before proceeding:{' '}
          <span className="font-semibold">{formAMissingFields.join(', ')}</span>.
        </div>
      )}

      {!isBlockedByReview && !formBComplete && formBBlocks.length === 0 && (
        <div
          role="alert"
          data-testid="form-b-missing-banner"
          className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-sm font-medium text-amber-950"
        >
          Complete compulsory Form B fields before proceeding:{' '}
          <span className="font-semibold">{formBMissingFields.join(', ')}</span>.
        </div>
      )}

      {!isBlockedByReview && !formCComplete && (
        <div
          role="alert"
          data-testid="form-c-missing-banner"
          className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-sm font-medium text-amber-950"
        >
          Complete compulsory Form C fields before proceeding:{' '}
          <span className="font-semibold">{formCMissingFields.join(', ')}</span>.
        </div>
      )}

      {/* Form Switcher Tabs */}
      {activeSession.selectedForms.length > 1 && (
        <div className="flex items-center gap-2 bg-slate-200/70 p-1.5 rounded-xl">
          {activeSession.selectedForms.map((fid) => {
            const label =
              fid === 'A'
                ? 'Form A · Contrast Consent'
                : fid === 'B'
                  ? 'Form B · MRI Safety Checklist'
                  : 'Form C · Conscious Sedation';
            const isActive = activeTab === fid;
            return (
              <button
                key={fid}
                type="button"
                onClick={() => setActiveTab(fid)}
                className={`flex-1 min-h-[56px] px-4 rounded-lg font-semibold text-base transition-colors ${
                  isActive
                    ? 'bg-white text-blue-700 border border-slate-200'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {/* Active Form Editor */}
      {activeTab === 'A' && (
        <FormAEditor
          session={activeSession}
          disabled={formLocked}
          redAlertConfig={redAlertConfig}
          onDemographicsChange={(nextDemo) =>
            updateSession(activeSession.id, (prev) => ({ ...prev, demographics: nextDemo }))
          }
          onChange={(nextA) =>
            updateSession(activeSession.id, (prev) => ({ ...prev, formA: nextA }))
          }
        />
      )}

      {activeTab === 'B' && (
        <FormBEditor
          session={activeSession}
          disabled={formLocked}
          onChange={(nextB) =>
            updateSession(activeSession.id, (prev) => ({ ...prev, formB: nextB }))
          }
        />
      )}

      {activeTab === 'C' && (
        <FormCEditor
          session={activeSession}
          disabled={formLocked}
          onChange={(nextC) =>
            updateSession(activeSession.id, (prev) => ({ ...prev, formC: nextC }))
          }
        />
      )}

      {/* Bottom Navigation Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigateTo('dashboard', null)}
          className="min-h-[56px] px-5 inline-flex items-center gap-2 border border-slate-300 rounded-lg text-slate-800 font-medium hover:bg-slate-50"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          Sessions
        </button>

        <div className="flex flex-wrap items-center gap-3">
          {isSigned ? (
            <button
              type="button"
              onClick={() => navigateTo('signed_outputs', activeSession.id)}
              className="min-h-[56px] px-7 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg inline-flex items-center gap-2 text-base"
            >
              <span>View Submitted PDF</span>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </button>
          ) : isRejected ? (
            <button
              type="button"
              disabled
              className="min-h-[56px] px-7 bg-red-100 border border-red-300 text-red-800 font-semibold rounded-lg inline-flex items-center gap-2 text-base cursor-not-allowed"
            >
              <XCircle className="w-5 h-5" aria-hidden="true" />
              <span>Form Rejected — Cannot Proceed</span>
            </button>
          ) : isPendingReview ? (
            <button
              type="button"
              onClick={handleProceed}
              className="min-h-[56px] px-7 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg inline-flex items-center gap-2 text-base"
            >
              <Clock className="w-5 h-5" aria-hidden="true" />
              <span>Pending — Open Doctor Review</span>
            </button>
          ) : hasUnclearedAlerts ? (
            <button
              type="button"
              onClick={handleProceed}
              className="min-h-[56px] px-7 bg-red-700 hover:bg-red-800 text-white font-semibold rounded-lg inline-flex items-center gap-2 text-base"
            >
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
              <span>Proceed to Doctor Review Gate</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!formBComplete || !formAComplete || !formCComplete}
              onClick={handleProceed}
              className="min-h-[56px] px-8 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:text-slate-500 text-white font-semibold rounded-lg inline-flex items-center gap-2 text-base"
            >
              <span>Next Page</span>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
