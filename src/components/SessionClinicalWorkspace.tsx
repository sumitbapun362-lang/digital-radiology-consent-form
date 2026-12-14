import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ShieldAlert } from 'lucide-react';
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

  const alerts = evaluateRedAlerts(activeSession, redAlertConfig);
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

  const handleProceed = () => {
    if (alerts.length > 0 && activeSession.doctorReview.decision !== 'Cleared to proceed') {
      navigateTo('doctor_review', activeSession.id);
      return;
    }
    navigateTo('explanation_capture', activeSession.id);
  };

  return (
    <main className="max-w-6xl mx-auto px-6 py-6 space-y-6 pb-14">
      {/* Top Session Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigateTo('dashboard', null)}
            className="min-h-[56px] px-4 inline-flex items-center gap-2 border border-slate-300 rounded-lg text-slate-800 font-medium hover:bg-slate-50"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            Sessions
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {activeSession.demographics.name}{' '}
              <span className="font-mono-tabular text-base font-medium text-slate-600">
                ({activeSession.demographics.uhid} · v{activeSession.version})
              </span>
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              {activeSession.demographics.age} yrs · {activeSession.demographics.sex} · Signer:{' '}
              <span className="font-semibold text-slate-900">{activeSession.signer.signerName}</span>
              {activeSession.signer.isSurrogate
                ? ` (${activeSession.signer.guardianRelationship})`
                : ' (Self)'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {alerts.length > 0 && (
            <button
              type="button"
              onClick={() => navigateTo('doctor_review', activeSession.id)}
              className="min-h-[56px] px-5 bg-red-700 hover:bg-red-800 text-white font-semibold rounded-lg inline-flex items-center gap-2 text-sm"
            >
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
              Doctor Review ({alerts.length})
            </button>
          )}
          {isSigned ? (
            <button
              type="button"
              onClick={() => navigateTo('signed_outputs', activeSession.id)}
              className="min-h-[56px] px-6 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg inline-flex items-center gap-2 text-base"
            >
              <span>View Submitted PDF</span>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={!formBComplete || !formAComplete || !formCComplete}
              onClick={handleProceed}
              className="min-h-[56px] px-6 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:text-slate-500 text-white font-semibold rounded-lg inline-flex items-center gap-2 text-base"
            >
              <span>
                {alerts.length > 0 && activeSession.doctorReview.decision !== 'Cleared to proceed'
                  ? 'Proceed to Doctor Review Gate'
                  : 'Next: Video Hand-Over'}
              </span>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Live Red Alert & Form B Block Banner */}
      <RedAlertBanner
        alerts={alerts}
        blocks={formBBlocks}
        onOpenDoctorReview={() => navigateTo('doctor_review', activeSession.id)}
      />

      {!formAComplete && (
        <div
          role="alert"
          data-testid="form-a-missing-banner"
          className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-sm font-medium text-amber-950"
        >
          Complete compulsory Form A fields before proceeding:{' '}
          <span className="font-semibold">{formAMissingFields.join(', ')}</span>.
        </div>
      )}

      {!formBComplete && formBBlocks.length === 0 && (
        <div
          role="alert"
          data-testid="form-b-missing-banner"
          className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-sm font-medium text-amber-950"
        >
          Complete compulsory Form B fields before proceeding to Step 2:{' '}
          <span className="font-semibold">{formBMissingFields.join(', ')}</span>.
        </div>
      )}

      {!formCComplete && (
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

      {/* Active Form Editor */}
      {activeTab === 'A' && (
        <FormAEditor
          session={activeSession}
          disabled={isSigned}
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
          disabled={isSigned}
          onChange={(nextB) =>
            updateSession(activeSession.id, (prev) => ({ ...prev, formB: nextB }))
          }
        />
      )}

      {activeTab === 'C' && (
        <FormCEditor
          session={activeSession}
          disabled={isSigned}
          onChange={(nextC) =>
            updateSession(activeSession.id, (prev) => ({ ...prev, formC: nextC }))
          }
        />
      )}
    </main>
  );
}
