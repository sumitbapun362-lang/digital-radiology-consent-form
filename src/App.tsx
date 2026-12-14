import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AboutComplianceView } from './components/AboutComplianceView';
import { AdminSectionView } from './components/AdminSectionView';
import { Dashboard } from './components/Dashboard';
import { DoctorReviewPanel } from './components/DoctorReviewPanel';
import { ESignMethodSelect, SimulatedEspFlow } from './components/ESignFlow';
import { ExplanationCapture } from './components/ExplanationCapture';
import { ExplainerVideoPlayer } from './components/ExplainerVideoPlayer';
import { Header } from './components/Header';
import { NewSessionFlow } from './components/NewSessionFlow';
import { PatientFormReview } from './components/PatientFormReview';
import { PatientLanguageSelect } from './components/PatientLanguageSelect';
import { PatientModeShell } from './components/PatientModeShell';
import { PatientSummaryScreen } from './components/PatientSummaryScreen';
import { RedAlertConfigModal } from './components/RedAlertConfigModal';
import { SessionClinicalWorkspace } from './components/SessionClinicalWorkspace';
import { SignedOutputs } from './components/SignedOutputs';
import { StaffLogin } from './components/StaffLogin';

function MainRouter() {
  const {
    isStaffLoggedIn,
    isPatientMode,
    activeScreen,
    activeSession,
    activeFormIndex,
    activePatientSubStep,
    setActiveFormIndex,
    setActivePatientSubStep,
    navigateTo,
  } = useApp();

  const [alertConfigOpen, setAlertConfigOpen] = useState(false);

  if (!isStaffLoggedIn) {
    return <StaffLogin />;
  }

  const isPatientFlowScreen =
    isPatientMode ||
    activeScreen === 'patient_language' ||
    activeScreen === 'patient_form' ||
    activeScreen === 'patient_summary' ||
    activeScreen === 'esign_method' ||
    activeScreen === 'esign_esp';

  if (isPatientFlowScreen && activeSession) {
    const forms = activeSession.selectedForms;
    const currentFormId = forms[activeFormIndex] || forms[0];

    return (
      <PatientModeShell>
        {activeScreen === 'patient_language' && <PatientLanguageSelect />}

        {activeScreen === 'patient_form' && currentFormId && (
          activePatientSubStep === 'video' ? (
            <ExplainerVideoPlayer
              formId={currentFormId}
              formIndex={activeFormIndex}
              totalForms={forms.length}
              onBackToLanguage={() => {
                if (activeFormIndex === 0) {
                  navigateTo('patient_language', activeSession.id);
                } else {
                  setActiveFormIndex(activeFormIndex - 1);
                  setActivePatientSubStep('consent');
                }
              }}
              onUnlockNext={() => setActivePatientSubStep('consent')}
            />
          ) : (
            <PatientFormReview
              formId={currentFormId}
              formIndex={activeFormIndex}
              totalForms={forms.length}
              onBackToVideo={() => setActivePatientSubStep('video')}
              onContinue={() => {
                if (activeFormIndex < forms.length - 1) {
                  setActiveFormIndex(activeFormIndex + 1);
                  setActivePatientSubStep('video');
                } else {
                  navigateTo('patient_summary', activeSession.id);
                }
              }}
            />
          )
        )}

        {activeScreen === 'patient_summary' && <PatientSummaryScreen />}
        {activeScreen === 'esign_method' && <ESignMethodSelect />}
        {activeScreen === 'esign_esp' && <SimulatedEspFlow />}
      </PatientModeShell>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header onOpenAlertConfig={() => setAlertConfigOpen(true)} />

      <div className="flex-1">
        {activeScreen === 'dashboard' && <Dashboard />}
        {activeScreen === 'new_session' && <NewSessionFlow />}
        {activeScreen === 'session_clinical' && <SessionClinicalWorkspace />}
        {activeScreen === 'doctor_review' && <DoctorReviewPanel />}
        {activeScreen === 'explanation_capture' && <ExplanationCapture />}
        {activeScreen === 'signed_outputs' && <SignedOutputs />}
        {activeScreen === 'admin' && <AdminSectionView />}
        {activeScreen === 'about' && <AboutComplianceView />}
      </div>

      <RedAlertConfigModal
        open={alertConfigOpen}
        onClose={() => setAlertConfigOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainRouter />
    </AppProvider>
  );
}
