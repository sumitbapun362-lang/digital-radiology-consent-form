import React from 'react';
import { useApp } from '../context/AppContext';
import { LANGUAGE_OPTIONS } from '../i18n/translations';
import { LanguageCode } from '../types/consent';

export function PatientLanguageSelect() {
  const {
    activeSession,
    updateSession,
    setActiveFormIndex,
    setActivePatientSubStep,
    navigateTo,
  } = useApp();

  if (!activeSession) return null;

  const handleSelectLanguage = (code: LanguageCode) => {
    updateSession(activeSession.id, (prev) => ({
      ...prev,
      patientLanguage: code,
      explanation: {
        ...prev.explanation,
        language: code,
      },
    }));
    setActiveFormIndex(0);
    setActivePatientSubStep('video');
    navigateTo('patient_form', activeSession.id);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-8">
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <h1 className="text-[1.75em] font-bold text-slate-900">
          Select Video Animation Language
        </h1>
        <p className="text-[1em] text-slate-600">
          Choose a language for the animated procedure explanation video. All forms and interface controls remain in English.
        </p>
        <p className="text-[0.875em] text-slate-500 pt-1">
          Patient: <span className="font-semibold text-slate-800">{activeSession.demographics.name}</span>
          {' · '}
          Signer: <span className="font-semibold text-slate-800">{activeSession.signer.signerName}</span>
        </p>
      </div>

      <div className="flex flex-wrap justify-center gap-4 max-w-5xl mx-auto">
        {LANGUAGE_OPTIONS.map((lang) => (
          <button
            key={lang.code}
            type="button"
            onClick={() => handleSelectLanguage(lang.code)}
            className={`w-[calc(50%-0.5rem)] md:w-[calc(25%-0.75rem)] min-h-[104px] p-4 rounded-xl border-2 text-center transition-colors flex flex-col items-center justify-center gap-1.5 ${
              activeSession.patientLanguage === lang.code
                ? 'border-blue-700 bg-blue-50 text-blue-900'
                : 'border-slate-300 bg-white hover:border-blue-700 text-slate-900'
            }`}
          >
            <span className="text-[1.45em] font-bold leading-tight">{lang.nativeLabel}</span>
            <span className="text-[0.85em] font-medium text-slate-500">{lang.englishName}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
