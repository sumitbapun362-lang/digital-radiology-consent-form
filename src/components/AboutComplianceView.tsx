import React from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function AboutComplianceView() {
  const { navigateTo } = useApp();

  return (
    <main className="max-w-4xl mx-auto px-6 py-8 space-y-6">
      <button
        type="button"
        onClick={() => navigateTo('dashboard', null)}
        className="min-h-[56px] px-4 inline-flex items-center gap-2 text-base font-medium text-slate-700 hover:text-slate-900 border border-slate-300 bg-white rounded-lg"
      >
        <ArrowLeft className="w-5 h-5" aria-hidden="true" />
        Back to Dashboard
      </button>

      <section className="bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
          <ShieldCheck className="w-7 h-7 text-blue-700" aria-hidden="true" />
          <h1 className="text-2xl font-bold text-slate-900">About &amp; Regulatory Compliance</h1>
        </div>

        <div className="space-y-4 text-base leading-relaxed text-slate-800">
          <p className="p-5 bg-slate-50 border border-slate-200 rounded-lg font-medium">
            Designed with reference to the IT Act 2000 (legal validity of electronic signatures) and NABH documentation standards. This prototype is not certified or legally validated. The e-sign flow is simulated; production use requires onboarding with a CCA-empaneled eSign Service Provider and legal and clinical review.
          </p>

          <div className="p-5 bg-slate-50 border border-slate-200 rounded-lg">
            <h2 className="text-lg font-bold text-slate-900 mb-2">Multilingual Video Translation Notice</h2>
            <p className="text-slate-700">
              Animated explainer video translations (Hindi, Odia, Telugu, Tamil, Bengali, Kannada, Malayalam, Marathi, Punjabi, Assamese, and Gujarati) in this prototype are drafts and must be reviewed by qualified medical translators before clinical use. All forms and interface controls remain in English.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2 text-sm text-slate-700">
            <div className="p-4 border border-slate-200 rounded-lg">
              <h3 className="font-semibold text-slate-900 mb-1">Digitalised Paper Forms</h3>
              <p>Form A: Consent for Contrast Procedure (CT / X-Ray)</p>
              <p>Form B: MRI Safety Checklist</p>
              <p>Form C: Conscious Sedation / Anaesthesia Consent</p>
            </div>
            <div className="p-4 border border-slate-200 rounded-lg">
              <h3 className="font-semibold text-slate-900 mb-1">Prototype Privacy &amp; Storage</h3>
              <p>No backend server, no real patient records, and no real Aadhaar or ESP network calls. Full 12-digit Aadhaar numbers are never stored or logged.</p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
