import React from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LANGUAGE_OPTIONS, PATIENT_TRANSLATIONS } from '../i18n/translations';

export function PatientSummaryScreen() {
  const { activeSession, navigateTo, setActiveFormIndex, setActivePatientSubStep } = useApp();
  if (!activeSession) return null;

  const currentLang = activeSession.patientLanguage || activeSession.explanation.language || 'en';
  const t = PATIENT_TRANSLATIONS[currentLang] || PATIENT_TRANSLATIONS.en;
  const videoLangObj = LANGUAGE_OPTIONS.find((l) => l.code === currentLang);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-6 max-w-4xl mx-auto">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-[1.6em] font-bold text-slate-900">{t.ui.summaryTitle}</h1>
        <p className="text-[1em] text-slate-600 mt-1">{t.ui.summarySubtitle}</p>
      </div>

      <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-5">
        <div>
          <span className="text-[0.8em] text-slate-500 block">{t.ui.patientLabel}</span>
          <span className="text-[1.1em] font-bold text-slate-900">
            {activeSession.demographics.name} ({activeSession.demographics.uhid})
          </span>
        </div>
        <div>
          <span className="text-[0.8em] text-slate-500 block">{t.ui.signerLabel}</span>
          <span className="text-[1.1em] font-bold text-slate-900">
            {activeSession.signer.signerName}
            {activeSession.signer.isSurrogate
              ? ` (${activeSession.signer.guardianRelationship})`
              : ''}
          </span>
        </div>
        <div className="col-span-2 pt-2 border-t border-slate-200 text-[0.9em] text-slate-700">
          Video Animation Explanation Watched In:{' '}
          <span className="font-semibold">
            {videoLangObj?.englishName || 'English'} ({videoLangObj?.nativeLabel || 'English'})
          </span>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-[1.1em] font-bold text-slate-900">{t.ui.formsIncluded}</h2>
        <ul className="space-y-3">
          {activeSession.selectedForms.map((fid) => {
            const title =
              fid === 'A' ? t.ui.formTitleA : fid === 'B' ? t.ui.formTitleB : t.ui.formTitleC;
            return (
              <li
                key={fid}
                className="flex items-center justify-between p-4 border border-slate-200 rounded-xl bg-white"
              >
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-blue-700 shrink-0" aria-hidden="true" />
                  <span className="font-semibold text-slate-900 text-[1em]">
                    Form {fid}: {title}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-slate-200">
        <button
          type="button"
          onClick={() => {
            setActiveFormIndex(activeSession.selectedForms.length - 1);
            setActivePatientSubStep('consent');
            navigateTo('patient_form', activeSession.id);
          }}
          className="min-h-[56px] px-5 border border-slate-300 rounded-xl font-medium text-slate-800 inline-flex items-center gap-2"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          {t.ui.back}
        </button>

        <button
          type="button"
          onClick={() => navigateTo('esign_method', activeSession.id)}
          className="min-h-[60px] px-8 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-xl inline-flex items-center gap-2 text-[1.05em]"
        >
          <span>{t.ui.proceedToESign}</span>
          <ArrowRight className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
