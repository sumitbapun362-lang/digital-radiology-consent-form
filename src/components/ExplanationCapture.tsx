import React, { useState } from 'react';
import { ArrowLeft, Film, Lock, Tablet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LANGUAGE_OPTIONS } from '../i18n/translations';
import { LanguageCode } from '../types/consent';
import { canHandToPatient, evaluateRedAlerts } from '../utils/rules';
import { RedAlertBanner } from './RedAlertBanner';

export function ExplanationCapture() {
  const { activeSession, redAlertConfig, handToPatient, navigateTo } = useApp();

  const [language, setLanguage] = useState<LanguageCode>(
    activeSession?.explanation.language || 'en'
  );
  const [error, setError] = useState('');

  if (!activeSession) return null;

  const alerts = evaluateRedAlerts(activeSession, redAlertConfig);
  const candidateSession = {
    ...activeSession,
    explanation: {
      language,
      explainerName: 'Animated Video Explainer',
      capturedAt: new Date().toISOString(),
    },
  };
  const handOverCheck = canHandToPatient(candidateSession, redAlertConfig);

  const handleHandToPatient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!handOverCheck.allowed) {
      setError(handOverCheck.reason || 'Patient hand-over is blocked.');
      return;
    }
    handToPatient(activeSession.id, language, 'Animated Video Explainer');
  };

  return (
    <main className="max-w-5xl mx-auto px-6 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigateTo('session_clinical', activeSession.id)}
          className="min-h-[56px] px-4 inline-flex items-center gap-2 bg-white border border-slate-300 rounded-lg text-slate-800 font-medium"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          Back to Clinical Forms
        </button>
        <div className="text-right">
          <div className="font-bold text-slate-900">{activeSession.demographics.name}</div>
          <div className="text-xs text-slate-600 font-mono-tabular">
            {activeSession.demographics.uhid} · Form: {activeSession.selectedForms.join(', ')}
          </div>
        </div>
      </div>

      {alerts.length > 0 && activeSession.doctorReview.decision !== 'Cleared to proceed' && (
        <RedAlertBanner
          alerts={alerts}
          onOpenDoctorReview={() => navigateTo('doctor_review', activeSession.id)}
        />
      )}

      <section className="bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        <div className="border-b border-slate-200 pb-4 flex items-start gap-3">
          <Film className="w-7 h-7 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Video Animation Explanation &amp; Patient Hand-Over
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Procedure risks and instructions are explained via an animated video in the patient&apos;s chosen language. All forms and interface screens remain in English.
            </p>
          </div>
        </div>

        <form onSubmit={handleHandToPatient} className="space-y-6">
          <div>
            <span className="block text-sm font-semibold text-slate-800 mb-2">
              Default Video Animation Language (Patient can also change on next screen)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {LANGUAGE_OPTIONS.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setLanguage(lang.code)}
                  className={`min-h-[56px] px-4 rounded-lg border-2 text-left transition-colors ${
                    language === lang.code
                      ? 'border-blue-700 bg-blue-50 text-blue-900 font-bold'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div className="text-base">{lang.nativeLabel}</div>
                  <div className="text-xs text-slate-500">{lang.englishName}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex items-start gap-3 text-sm text-slate-700">
            <Lock className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-slate-900">
                Handing to: {activeSession.signer.signerName}{' '}
                {activeSession.signer.isSurrogate
                  ? `(${activeSession.signer.guardianRelationship} of ${activeSession.demographics.name})`
                  : '(Patient)'}
              </p>
              <p className="mt-0.5">
                Tapping &ldquo;Hand to patient&rdquo; locks the tablet into Patient Mode and launches the animated video explainer. Staff PIN (1234) is required to exit back to staff screens.
              </p>
            </div>
          </div>

          {error && (
            <div role="alert" className="p-4 bg-red-50 border border-red-300 rounded-lg text-red-800 text-sm font-medium">
              {error}
            </div>
          )}

          {!handOverCheck.allowed && (
            <div role="alert" className="p-4 bg-red-50 border border-red-300 rounded-lg text-red-800 text-sm font-semibold">
              Hand-over blocked: {handOverCheck.reason}
            </div>
          )}

          <div className="flex items-center justify-end gap-4 pt-2">
            <button
              type="submit"
              disabled={!handOverCheck.allowed}
              className="min-h-[60px] px-8 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:text-slate-500 text-white font-semibold rounded-xl inline-flex items-center gap-3 text-lg"
            >
              <Tablet className="w-6 h-6" aria-hidden="true" />
              Hand to patient
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
