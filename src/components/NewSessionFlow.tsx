import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, FileText, Search, ShieldAlert, UserCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEMO_ADULT_PATIENT, DEMO_GUARDIAN_DATA } from '../data/demoSampleData';
import { MOCK_HIS_PATIENTS } from '../data/mockPatients';
import {
  ConsentSession,
  FormId,
  GuardianRelationship,
  PatientDemographics,
  SexOption,
} from '../types/consent';
import {
  createEmptyFormA,
  createEmptyFormB,
  createEmptyFormC,
  determineSignerRules,
  resolveEffectiveFormsList,
  validateFormADemographics,
} from '../utils/rules';
import { EgfrCalculatorPanel } from './EgfrCalculatorPanel';

const FORM_CARDS: ReadonlyArray<{ id: FormId; code: string; title: string; desc: string }> = [
  {
    id: 'A',
    code: 'Form A',
    title: 'Consent for Contrast Procedure (CT / X-Ray)',
    desc: 'Contrast media administration consent, fasting details, renal screening, and allergy/pregnancy checks.',
  },
  {
    id: 'B',
    code: 'Form B',
    title: 'MRI Safety Checklist',
    desc: 'MRI implant screening, clinical history questions, and metal-detector suite safety verification.',
  },
  {
    id: 'C',
    code: 'Form C',
    title: 'Conscious Sedation / Anaesthesia Consent',
    desc: 'Consent for anaesthesia / analgesia / sedation during the radiology study.',
  },
];

export function NewSessionFlow() {
  const { createSession, navigateTo, redAlertConfig } = useApp();

  // Step 1: Select form; Step 2: Fill patient details
  const [wizardStep, setWizardStep] = useState<'select_form' | 'patient_details'>('select_form');
  const [selectedForms, setSelectedForms] = useState<FormId[]>([]);

  const [uhidQuery, setUhidQuery] = useState('');
  const [lookupMsg, setLookupMsg] = useState('');

  const [demographics, setDemographics] = useState<PatientDemographics>({
    uhid: '',
    billNo: '',
    name: '',
    age: '',
    sex: '',
    weight: '',
    contactNo: '',
    serumCreatinine: '',
    heightCm: '',
  });

  const [unableToSign, setUnableToSign] = useState(false);
  const [unableToSignReason, setUnableToSignReason] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianRelationship, setGuardianRelationship] = useState<GuardianRelationship>('Parent');
  const [guardianMobile, setGuardianMobile] = useState('');
  const [error, setError] = useState('');

  const selectedFormId = selectedForms[0];
  const selectedFormMeta = FORM_CARDS.find((f) => f.id === selectedFormId);
  const isFormA = selectedFormId === 'A';

  const numericAge = typeof demographics.age === 'number' ? demographics.age : Number(demographics.age);
  const isMinor = demographics.age !== '' && !Number.isNaN(numericAge) && numericAge < 18;
  const requiresGuardian = isMinor || unableToSign;

  const handleSelectFormAndContinue = (formId: FormId) => {
    setSelectedForms([formId]);
    setError('');
    setWizardStep('patient_details');
  };

  const handleUhidLookup = (uhidToFind?: string) => {
    const code = (uhidToFind ?? uhidQuery).trim().toUpperCase();
    const match = MOCK_HIS_PATIENTS.find((p) => p.uhid.toUpperCase() === code);
    if (!match) {
      setLookupMsg(`No HIS/RIS record found for "${code}". You may enter demographics manually below.`);
      return;
    }
    setUhidQuery(match.uhid);
    setDemographics({
      uhid: match.uhid,
      billNo: match.billNo,
      name: match.name,
      age: match.age,
      sex: match.sex,
      weight: match.weight,
      contactNo: match.contactNo,
      serumCreatinine: match.serumCreatinine,
      heightCm: demographics.heightCm || '',
    });
    if (match.defaultUnableToSign) {
      setUnableToSign(true);
      setUnableToSignReason(match.defaultUnableReason || '');
    } else {
      setUnableToSign(false);
      setUnableToSignReason('');
    }
    setLookupMsg(`Auto-filled from mock HIS/RIS record: ${match.name} (${match.note}). All fields remain editable.`);
    setError('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedForms.length !== 1) {
      setError('Select one consent form (A, B, or C).');
      setWizardStep('select_form');
      return;
    }
    if (isFormA) {
      const missingFormADemo = validateFormADemographics(demographics);
      if (missingFormADemo.length > 0) {
        setError(
          `For CT Contrast Form (Form A), these compulsory fields must be filled: ${missingFormADemo.join(', ')}.`
        );
        return;
      }
    } else if (!demographics.uhid.trim() || !demographics.name.trim() || demographics.age === '') {
      setError('UHID, Patient Name, and Age are required.');
      return;
    }

    const signerCheck = determineSignerRules(
      demographics.age,
      unableToSign,
      unableToSignReason,
      demographics.name,
      guardianName
    );
    if (signerCheck.validationError) {
      setError(signerCheck.validationError);
      return;
    }
    if (requiresGuardian && !guardianMobile.trim()) {
      setError('Parent / Legal Guardian mobile number is required.');
      return;
    }

    const nowIso = new Date().toISOString();
    const formsOrdered = resolveEffectiveFormsList(selectedForms);
    const formA = createEmptyFormA(demographics);
    formA.natureOfRelation = requiresGuardian ? guardianRelationship : 'Self';

    const newSession: ConsentSession = {
      id: `sess-${Date.now()}`,
      version: 1,
      previousVersions: [],
      createdAt: nowIso,
      updatedAt: nowIso,
      status: 'Draft',
      selectedForms: formsOrdered,
      demographics: { ...demographics },
      signer: {
        isSurrogate: requiresGuardian,
        unableToSign,
        unableToSignReason: unableToSignReason.trim(),
        signerName: signerCheck.effectiveSignerName,
        guardianRelationship: requiresGuardian ? guardianRelationship : '',
        guardianMobile: requiresGuardian ? guardianMobile.trim() : '',
        surrogateConsentReason: signerCheck.surrogateConsentReason,
      },
      formA,
      formB: createEmptyFormB(),
      formC: createEmptyFormC(nowIso),
      doctorReview: {
        reviewerName: '',
        decision: '',
        comments: '',
        timestamp: '',
        alertSnapshotIds: [],
      },
      explanation: {
        language: 'en',
        explainerName: '',
        capturedAt: '',
      },
      patientLanguage: 'en',
      patientProgress: {
        A: { videoCompleted: false, acks: [false, false, false] },
        B: { videoCompleted: false, acks: [false, false, false] },
        C: { videoCompleted: false, acks: [false, false, false] },
      },
      eSignature: null,
      emailLogs: [],
    };

    createSession(newSession);
  };

  if (wizardStep === 'select_form') {
    return (
      <main className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
            Step 1 of 2 · New Consent Session
          </p>
          <h1 className="text-2xl font-bold text-slate-900">Select Consent Form</h1>
          <p className="text-sm text-slate-600">
            Choose the form required for this patient to continue to patient details.
          </p>
        </div>

        <section
          role="list"
          aria-label="Available Consent Forms"
          className="grid grid-cols-1 md:grid-cols-3 gap-5"
        >
          {FORM_CARDS.map((card) => {
            const active = selectedFormId === card.id;
            return (
              <button
                key={card.id}
                type="button"
                data-testid={`select-form-${card.id}`}
                onClick={() => handleSelectFormAndContinue(card.id)}
                className={`text-left p-6 rounded-xl border-2 transition-colors min-h-[210px] flex flex-col justify-between gap-4 bg-white hover:border-blue-700 hover:bg-blue-50/30 ${
                  active ? 'border-blue-700 bg-blue-50/40' : 'border-slate-200'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5 text-blue-700">
                    <FileText className="w-6 h-6 shrink-0" aria-hidden="true" />
                    <span className="text-sm font-bold uppercase tracking-wide">{card.code}</span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 leading-snug">{card.title}</h2>
                  <p className="text-sm text-slate-600 leading-relaxed">{card.desc}</p>
                </div>
                <div className="flex items-center justify-end text-sm font-semibold text-blue-700 gap-1.5 pt-2 border-t border-slate-100">
                  <span>Select &amp; Enter Patient Details</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </section>

        <div className="flex items-center justify-between pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={() => navigateTo('dashboard', null)}
            className="min-h-[56px] px-6 inline-flex items-center gap-2 bg-white border border-slate-300 rounded-lg text-slate-800 font-medium hover:bg-slate-50"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            Back to Dashboard
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-6 py-6 space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
          Step 2 of 2 · Patient Details · {selectedFormMeta?.code}
        </p>
        <h1 className="text-2xl font-bold text-slate-900">
          {selectedFormMeta?.title || 'New Consent Session'}
        </h1>
        <p className="text-sm text-slate-600">
          Look up a patient by UHID or enter demographics manually, then continue to the form.
        </p>
      </div>

      {/* HIS/RIS Lookup Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-slate-900">1. HIS / RIS Patient Lookup (Mock)</h2>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[260px]">
            <label htmlFor="uhid-lookup" className="sr-only">
              Enter UHID
            </label>
            <input
              id="uhid-lookup"
              type="text"
              value={uhidQuery}
              onChange={(e) => setUhidQuery(e.target.value)}
              placeholder="Enter UHID (e.g. UHID-1001)"
              className="w-full min-h-[56px] px-4 text-base border border-slate-300 rounded-lg font-mono-tabular"
            />
          </div>
          <button
            type="button"
            onClick={() => handleUhidLookup()}
            className="min-h-[56px] px-6 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg inline-flex items-center gap-2"
          >
            <Search className="w-5 h-5" aria-hidden="true" />
            Fetch HIS Record
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 mr-1">
            Seeded Demo Patients:
          </span>
          {MOCK_HIS_PATIENTS.map((p) => (
            <button
              key={p.uhid}
              type="button"
              onClick={() => handleUhidLookup(p.uhid)}
              className="min-h-[56px] px-4 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg text-left text-sm"
            >
              <span className="font-mono-tabular font-semibold text-blue-700">{p.uhid}</span>
              <span className="text-slate-700 ml-2">
                {p.name} ({p.age}
                {p.sex[0]})
              </span>
            </button>
          ))}
        </div>

        {lookupMsg && (
          <p className="text-sm font-medium text-blue-800 bg-blue-50 border border-blue-200 rounded-lg p-3">
            {lookupMsg}
          </p>
        )}
      </section>

      <form onSubmit={handleCreate} noValidate className="space-y-6">
        {/* Editable Demographics */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">2. Patient Demographics (All Fields Editable)</h2>
              {isFormA && (
                <span className="text-xs font-semibold text-blue-800 block mt-0.5">
                  * UHID, Name, Age, Sex, Weight, Contact No., and Serum Creatinine are compulsory for Form A
                </span>
              )}
            </div>
            <button
              type="button"
              data-testid="fill-demo-demographics"
              onClick={() => {
                setDemographics({ ...DEMO_ADULT_PATIENT });
                setUnableToSign(false);
                setUnableToSignReason('');
                setError('');
              }}
              className="min-h-[44px] px-4 bg-blue-50 hover:bg-blue-100 border border-blue-300 text-blue-800 font-semibold text-xs rounded-lg whitespace-nowrap"
            >
              Fill Demo Patient
            </button>
          </div>

          <div className="grid grid-cols-4 gap-4">
            <div>
              <label htmlFor="demo-uhid" className="block text-sm font-semibold text-slate-700 mb-1.5">
                UHID No. *
              </label>
              <input
                id="demo-uhid"
                type="text"
                value={demographics.uhid}
                onChange={(e) => setDemographics({ ...demographics, uhid: e.target.value })}
                placeholder="e.g. UHID-1001"
                className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg font-mono-tabular"
                required
              />
            </div>

            <div>
              <label htmlFor="demo-bill" className="block text-sm font-semibold text-slate-700 mb-1.5">
                Bill No.
              </label>
              <input
                id="demo-bill"
                type="text"
                value={demographics.billNo}
                onChange={(e) => setDemographics({ ...demographics, billNo: e.target.value })}
                placeholder="e.g. BL-2026-4410"
                className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg font-mono-tabular"
              />
            </div>

            <div className="col-span-2">
              <label htmlFor="demo-name" className="block text-sm font-semibold text-slate-700 mb-1.5">
                Patient&apos;s Name *
              </label>
              <input
                id="demo-name"
                type="text"
                value={demographics.name}
                onChange={(e) => setDemographics({ ...demographics, name: e.target.value })}
                placeholder="e.g. Rajesh Kumar"
                className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg"
                required
              />
            </div>

            <div>
              <label htmlFor="demo-age" className="block text-sm font-semibold text-slate-700 mb-1.5">
                Age (Years) *
              </label>
              <input
                id="demo-age"
                type="number"
                min={0}
                max={120}
                value={demographics.age}
                onChange={(e) =>
                  setDemographics({
                    ...demographics,
                    age: e.target.value === '' ? '' : Number(e.target.value),
                  })
                }
                placeholder="e.g. 45"
                className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg font-mono-tabular"
                required
              />
            </div>

            <div>
              <label htmlFor="demo-sex" className="block text-sm font-semibold text-slate-700 mb-1.5">
                Sex {isFormA ? '*' : ''}
              </label>
              <select
                id="demo-sex"
                value={demographics.sex}
                onChange={(e) => setDemographics({ ...demographics, sex: e.target.value as SexOption | '' })}
                className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg bg-white"
              >
                <option value="">Select Sex...</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label htmlFor="demo-weight" className="block text-sm font-semibold text-slate-700 mb-1.5">
                Weight {isFormA ? '*' : ''}
              </label>
              <input
                id="demo-weight"
                type="text"
                value={demographics.weight}
                onChange={(e) => setDemographics({ ...demographics, weight: e.target.value })}
                placeholder="e.g. 64 kg"
                className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="demo-contact" className="block text-sm font-semibold text-slate-700 mb-1.5">
                Contact No. {isFormA ? '*' : ''}
              </label>
              <input
                id="demo-contact"
                type="tel"
                value={demographics.contactNo}
                onChange={(e) => setDemographics({ ...demographics, contactNo: e.target.value })}
                placeholder="e.g. 9876543210"
                className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg font-mono-tabular"
              />
            </div>

            <div className="col-span-4 grid grid-cols-1 md:grid-cols-4 gap-4 items-stretch pt-1">
              <div>
                <label htmlFor="demo-creatinine" className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Serum Creatinine (mg/dL) {isFormA ? '*' : ''}
                </label>
                <input
                  id="demo-creatinine"
                  type="text"
                  value={demographics.serumCreatinine}
                  onChange={(e) => setDemographics({ ...demographics, serumCreatinine: e.target.value })}
                  placeholder="e.g. 1.1"
                  className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg font-mono-tabular"
                />
              </div>
              <div className="md:col-span-3">
                <EgfrCalculatorPanel
                  demographics={demographics}
                  redAlertConfig={redAlertConfig}
                  onHeightChange={(heightCm) => setDemographics({ ...demographics, heightCm })}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Signer Rules */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold text-slate-900">3. Signer &amp; Surrogate Consent Rules</h2>
            <label className="flex items-center gap-3 min-h-[56px] px-4 border border-slate-300 rounded-lg cursor-pointer bg-slate-50">
              <input
                type="checkbox"
                checked={unableToSign}
                onChange={(e) => setUnableToSign(e.target.checked)}
                className="w-5 h-5 accent-blue-700"
              />
              <span className="text-sm font-semibold text-slate-800">Patient unable to sign</span>
            </label>
          </div>

          {!requiresGuardian ? (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex items-center gap-3 text-sm text-slate-700">
              <UserCheck className="w-5 h-5 text-blue-700 shrink-0" aria-hidden="true" />
              <span>
                Adult patient ({demographics.name || 'Patient'}) will sign for themselves via OTP or Biometric Authentication &amp; Tablet Pen.
              </span>
            </div>
          ) : (
            <div className="p-5 bg-slate-50 border border-slate-300 rounded-xl space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 text-sm font-semibold text-slate-900">
                  <ShieldAlert className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p>
                      Surrogate consent required ({isMinor ? 'Patient is under 18' : 'Patient unable to sign'}).
                    </p>
                    <p className="text-slate-600 font-normal mt-0.5">
                      ONLY a Parent or Legal Guardian may sign. No other next of kin is permitted.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="fill-demo-guardian"
                  onClick={() => {
                    setGuardianName(DEMO_GUARDIAN_DATA.guardianName);
                    setGuardianRelationship(DEMO_GUARDIAN_DATA.guardianRelationship);
                    setGuardianMobile(DEMO_GUARDIAN_DATA.guardianMobile);
                    if (unableToSign && !unableToSignReason.trim()) {
                      setUnableToSignReason(DEMO_GUARDIAN_DATA.unableToSignReason);
                    }
                    setError('');
                  }}
                  className="min-h-[44px] px-4 bg-white hover:bg-blue-50 border border-blue-300 text-blue-800 font-semibold text-xs rounded-lg whitespace-nowrap"
                >
                  Fill Demo Guardian
                </button>
              </div>

              {unableToSign && (
                <div>
                  <label htmlFor="unable-reason" className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Mandatory Reason Patient Is Unable to Sign (also fills surrogate consent field on forms) *
                  </label>
                  <input
                    id="unable-reason"
                    type="text"
                    value={unableToSignReason}
                    onChange={(e) => setUnableToSignReason(e.target.value)}
                    placeholder="e.g. Severe tremor / post-stroke cognitive impairment"
                    className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg bg-white"
                    required={unableToSign}
                  />
                </div>
              )}

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label htmlFor="guardian-name" className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Parent / Legal Guardian Name *
                  </label>
                  <input
                    id="guardian-name"
                    type="text"
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    placeholder="e.g. Meena Patel"
                    className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg bg-white"
                    required={requiresGuardian}
                  />
                </div>
                <div>
                  <label htmlFor="guardian-rel" className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Relationship (Restricted) *
                  </label>
                  <select
                    id="guardian-rel"
                    value={guardianRelationship}
                    onChange={(e) => setGuardianRelationship(e.target.value as GuardianRelationship)}
                    className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Parent">Parent</option>
                    <option value="Legal Guardian">Legal Guardian</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="guardian-mobile" className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Guardian Mobile Number *
                  </label>
                  <input
                    id="guardian-mobile"
                    type="tel"
                    value={guardianMobile}
                    onChange={(e) => setGuardianMobile(e.target.value)}
                    placeholder="e.g. 9822334455"
                    className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg bg-white font-mono-tabular"
                    required={requiresGuardian}
                  />
                </div>
              </div>
            </div>
          )}
        </section>

        {error && (
          <div role="alert" className="p-4 bg-red-50 border border-red-300 rounded-lg text-red-800 font-medium">
            {error}
          </div>
        )}

        {/* Bottom Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 pb-8 border-t border-slate-200">
          <button
            type="button"
            onClick={() => {
              setError('');
              setWizardStep('select_form');
            }}
            className="min-h-[56px] px-6 inline-flex items-center gap-2 bg-white border border-slate-300 rounded-lg text-slate-800 font-medium text-base hover:bg-slate-50"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            Back to Form Selection
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigateTo('dashboard', null)}
              className="min-h-[56px] px-6 bg-white border border-slate-300 rounded-lg text-slate-800 font-medium text-base hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[56px] px-8 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg text-base inline-flex items-center gap-2"
            >
              <span>Next Page</span>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}
