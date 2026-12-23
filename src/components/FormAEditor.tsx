import React from 'react';
import {
  ConsentSession,
  FormAData,
  PatientDemographics,
  RedAlertConfig,
  SexOption,
} from '../types/consent';
import { buildDemoFormAData } from '../data/demoSampleData';
import { DEFAULT_RED_ALERT_CONFIG, formatDateTimeDDMMYYYY } from '../utils/rules';
import { EgfrCalculatorPanel } from './EgfrCalculatorPanel';
import { SpeechToTextField } from './SpeechToTextField';
import { TabletPenPad } from './TabletPenPad';

interface FormAEditorProps {
  session: ConsentSession;
  onChange: (next: FormAData) => void;
  onDemographicsChange?: (next: PatientDemographics) => void;
  redAlertConfig?: RedAlertConfig;
  disabled?: boolean;
}

export function FormAEditor({
  session,
  onChange,
  onDemographicsChange,
  redAlertConfig = DEFAULT_RED_ALERT_CONFIG,
  disabled = false,
}: FormAEditorProps) {
  const { demographics, signer, formA } = session;
  const isMale = demographics.sex === 'Male';

  const setDemoField = <K extends keyof PatientDemographics>(
    key: K,
    value: PatientDemographics[K]
  ) => {
    if (!onDemographicsChange) return;
    const nextDemo = { ...demographics, [key]: value };
    onDemographicsChange(nextDemo);
    if (key === 'sex') {
      if (value === 'Male') {
        onChange({ ...formA, pregnancyPossibility: 'Not applicable' });
      } else if (formA.pregnancyPossibility === 'Not applicable') {
        onChange({ ...formA, pregnancyPossibility: '' });
      }
    }
  };

  const setField = <K extends keyof FormAData>(key: K, value: FormAData[K]) => {
    onChange({ ...formA, [key]: value });
  };

  const handleWitnessNameChange = (which: 1 | 2, val: string) => {
    const nowIso = new Date().toISOString();
    if (which === 1) {
      onChange({
        ...formA,
        witness1Name: val,
        witness1Timestamp: val.trim() || formA.witness1SignatureDataUrl ? formA.witness1Timestamp || nowIso : '',
      });
    } else {
      onChange({
        ...formA,
        witness2Name: val,
        witness2Timestamp: val.trim() || formA.witness2SignatureDataUrl ? formA.witness2Timestamp || nowIso : '',
      });
    }
  };

  const handleWitnessPenChange = (which: 1 | 2, dataUrl: string) => {
    const nowIso = new Date().toISOString();
    if (which === 1) {
      onChange({
        ...formA,
        witness1SignatureDataUrl: dataUrl,
        witness1Timestamp: dataUrl ? formA.witness1Timestamp || nowIso : '',
      });
    } else {
      onChange({
        ...formA,
        witness2SignatureDataUrl: dataUrl,
        witness2Timestamp: dataUrl ? formA.witness2Timestamp || nowIso : '',
      });
    }
  };

  const handleDoctorPenChange = (dataUrl: string) => {
    const nowIso = new Date().toISOString();
    onChange({
      ...formA,
      doctorSignatureDataUrl: dataUrl,
      doctorDateTime: dataUrl ? nowIso : '',
    });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      <div className="border-b border-slate-200 pb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 min-w-[240px] text-center sm:text-left">
          <p className="text-sm font-bold tracking-wider uppercase text-slate-600">RADIOLOGY DEPARTMENT</p>
          <h2 className="text-xl font-bold text-slate-900 mt-1">
            Consent for Contrast Procedure (CT / X-Ray)
          </h2>
        </div>
        {!disabled && (
          <button
            type="button"
            data-testid="fill-demo-form-a"
            onClick={() => {
              const demo = buildDemoFormAData(demographics, formA.natureOfRelation);
              if (onDemographicsChange) {
                onDemographicsChange(demo.demographics);
              }
              onChange(demo.formA);
            }}
            className="min-h-[48px] px-4 bg-blue-50 hover:bg-blue-100 border border-blue-300 text-blue-800 font-semibold text-sm rounded-lg whitespace-nowrap"
          >
            Fill Demo Sample Data
          </button>
        )}
      </div>

      {/* Boxed Header & Compulsory Contrast Demographics + eGFR Calculator */}
      <div className="bg-slate-50 border border-slate-300 rounded-lg p-4 space-y-4 text-sm">
        <div className="grid grid-cols-4 gap-3">
          <div>
            <span className="text-slate-500 block text-xs">UHID No.</span>
            <span className="font-mono-tabular font-semibold text-slate-900">{demographics.uhid}</span>
          </div>
          <div>
            <span className="text-slate-500 block text-xs">Bill No.</span>
            <span className="font-mono-tabular font-semibold text-slate-900">{demographics.billNo || '-'}</span>
          </div>
          <div>
            <span className="text-slate-500 block text-xs">Patient&apos;s Name / Age</span>
            <span className="font-semibold text-slate-900">
              {demographics.name} ({demographics.age} yrs)
            </span>
          </div>
          <div>
            <span className="text-slate-500 block text-xs">Designated Signer</span>
            <span className="font-semibold text-slate-900">
              {signer.signerName} ({signer.isSurrogate ? signer.guardianRelationship : 'Self'})
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-200">
          <div>
            <label htmlFor="fa-demo-sex" className="block text-xs font-semibold text-slate-700 mb-1">
              Sex *
            </label>
            <select
              id="fa-demo-sex"
              disabled={disabled || !onDemographicsChange}
              value={demographics.sex}
              onChange={(e) => setDemoField('sex', e.target.value as SexOption | '')}
              className="w-full min-h-[56px] px-3 border border-slate-300 rounded-lg bg-white text-sm"
            >
              <option value="">Select Sex...</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label htmlFor="fa-demo-weight" className="block text-xs font-semibold text-slate-700 mb-1">
              Weight *
            </label>
            <input
              id="fa-demo-weight"
              type="text"
              disabled={disabled || !onDemographicsChange}
              value={demographics.weight}
              onChange={(e) => setDemoField('weight', e.target.value)}
              placeholder="e.g. 64 kg"
              className="w-full min-h-[56px] px-3 border border-slate-300 rounded-lg bg-white text-sm"
            />
          </div>
          <div>
            <label htmlFor="fa-demo-contact" className="block text-xs font-semibold text-slate-700 mb-1">
              Contact No. *
            </label>
            <input
              id="fa-demo-contact"
              type="tel"
              disabled={disabled || !onDemographicsChange}
              value={demographics.contactNo}
              onChange={(e) => setDemoField('contactNo', e.target.value)}
              placeholder="e.g. 9876543210"
              className="w-full min-h-[56px] px-3 border border-slate-300 rounded-lg bg-white text-sm font-mono-tabular"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-stretch">
          <div>
            <label htmlFor="fa-demo-creatinine" className="block text-xs font-semibold text-slate-700 mb-1">
              Serum Creatinine (mg/dL) *
            </label>
            <input
              id="fa-demo-creatinine"
              type="text"
              disabled={disabled || !onDemographicsChange}
              value={demographics.serumCreatinine}
              onChange={(e) => setDemoField('serumCreatinine', e.target.value)}
              placeholder="e.g. 1.1"
              className="w-full min-h-[56px] px-3 border border-slate-300 rounded-lg bg-white text-sm font-mono-tabular"
            />
          </div>
          <div className="md:col-span-3">
            <EgfrCalculatorPanel
              demographics={demographics}
              redAlertConfig={redAlertConfig}
              disabled={disabled || !onDemographicsChange}
              onHeightChange={(heightCm) => setDemoField('heightCm', heightCm)}
            />
          </div>
        </div>
      </div>

      {/* Clinical Details */}
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <SpeechToTextField
            id="fa-history"
            label="Relevant Clinical History *"
            disabled={disabled}
            value={formA.relevantClinicalHistory}
            onChange={(val) => setField('relevantClinicalHistory', val)}
          />
        </div>
        <div>
          <label htmlFor="fa-prev-scans" className="block text-sm font-semibold text-slate-700 mb-1.5">
            Previous Radiological Scans (if any)
          </label>
          <input
            id="fa-prev-scans"
            type="text"
            disabled={disabled}
            value={formA.previousRadiologicalScans}
            onChange={(e) => setField('previousRadiologicalScans', e.target.value)}
            placeholder="Optional — mention prior scans if any"
            className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label htmlFor="fa-exam" className="block text-sm font-semibold text-slate-700 mb-1.5">
            Examination Requested *
          </label>
          <input
            id="fa-exam"
            type="text"
            disabled={disabled}
            value={formA.examinationRequested}
            onChange={(e) => setField('examinationRequested', e.target.value)}
            placeholder="e.g. CECT Abdomen & Pelvis"
            className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label htmlFor="fa-ref-doc" className="block text-sm font-semibold text-slate-700 mb-1.5">
            Ref. by Doctor *
          </label>
          <input
            id="fa-ref-doc"
            type="text"
            disabled={disabled}
            value={formA.refByDoctor}
            onChange={(e) => setField('refByDoctor', e.target.value)}
            placeholder="e.g. Dr. R. Subramanian"
            className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg"
          />
        </div>
      </div>

      {/* Exact Risk Wording */}
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 space-y-2 leading-relaxed">
        <p className="font-semibold">
          All Radiological Investigation requiring contrast media carry a risk of endangering the health / life of the patient. The risk is due to adverse effects of contrast - media and procedure and these are as follows:
        </p>
        <p>1. Allergoid skin reactions like rash, itching and formation of weals etc.</p>
        <p>2. Mild general reactions like nausea, itching, warmth, sneezing, yawning, tickling in throat, urge to cough, tinnitus.</p>
        <p>3. Severe general reactions like vomiting, generalised urticaria, pruritus, sneezing, unconsciousness, bronchospasm, arrhythmia, cardiovascular shock, hypotension and death.</p>
        <p>4. Complications specific to the procedure.</p>
      </div>

      {/* Declaration Blanks */}
      <div className="border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900">Declaration Fields *</h3>
          <span className="text-xs font-semibold text-slate-600">All declaration fields are compulsory</span>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label htmlFor="fa-rel-prefix" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Relation (S/o | D/o | W/o) *
            </label>
            <select
              id="fa-rel-prefix"
              disabled={disabled}
              value={formA.relationPrefix}
              onChange={(e) => setField('relationPrefix', e.target.value as FormAData['relationPrefix'])}
              className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg bg-white"
            >
              <option value="S/o">S/o</option>
              <option value="D/o">D/o</option>
              <option value="W/o">W/o</option>
            </select>
          </div>
          <div>
            <label htmlFor="fa-rel-name" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Relative&apos;s Name *
            </label>
            <input
              id="fa-rel-name"
              type="text"
              disabled={disabled}
              value={formA.relativeName}
              onChange={(e) => setField('relativeName', e.target.value)}
              placeholder="e.g. Mohan Kumar"
              className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="fa-address" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Address *
            </label>
            <input
              id="fa-address"
              type="text"
              disabled={disabled}
              value={formA.address}
              onChange={(e) => setField('address', e.target.value)}
              placeholder="e.g. 42 MG Road, Bengaluru"
              className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="fa-inv-name" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Investigation Name *
            </label>
            <input
              id="fa-inv-name"
              type="text"
              disabled={disabled}
              value={formA.investigationName}
              onChange={(e) => setField('investigationName', e.target.value)}
              placeholder="e.g. CECT Abdomen & Pelvis"
              className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="col-span-2">
            <label htmlFor="fa-contrast" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Contrast Medium Name *
            </label>
            <input
              id="fa-contrast"
              type="text"
              disabled={disabled}
              value={formA.contrastMediumName}
              onChange={(e) => setField('contrastMediumName', e.target.value)}
              placeholder="e.g. Iohexol 350 mgI/mL"
              className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg"
            />
          </div>
        </div>
        <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg">
          Preview: &ldquo;I <span className="font-semibold">{signer.signerName || demographics.name}</span>{' '}
          {formA.relationPrefix} <span className="font-semibold">{formA.relativeName || '___'}</span>, Address{' '}
          <span className="font-semibold">{formA.address || '___'}</span>, hereby consent to undergo{' '}
          <span className="font-semibold">{formA.investigationName || '___'}</span> investigations involving use of contrast medium{' '}
          <span className="font-semibold">{formA.contrastMediumName || '___'}</span> for self or the Patient{' '}
          <span className="font-semibold">{demographics.name}</span> (Name of the Patient).&rdquo;
        </p>
        <p className="text-sm font-semibold text-slate-900">
          Notes: IV Contrast Studies require - 4hrs fasting. If patient requires anaesthesia - 6hrs fasting.
        </p>
      </div>

      {/* Safety Screening Questionaire */}
      <div className="border border-slate-200 rounded-lg p-5 space-y-4">
        <h3 className="text-base font-bold text-slate-900">Safety Screening Questionaire</h3>

        <div className="flex flex-wrap items-center justify-between gap-4 py-2 border-b border-slate-100">
          <span className="text-base font-medium text-slate-800">
            1. Is there any possibility that you might be pregnant? {!isMale ? '*' : ''}
          </span>
          {isMale ? (
            <span className="px-4 py-3 bg-slate-100 border border-slate-200 rounded-lg text-sm font-semibold text-slate-600">
              Not applicable (Male)
            </span>
          ) : (
            <div className="flex items-center gap-2">
              {(['Yes', 'No'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={disabled}
                  onClick={() => setField('pregnancyPossibility', opt)}
                  className={`min-h-[56px] min-w-[96px] px-5 rounded-lg font-semibold border transition-colors ${
                    formA.pregnancyPossibility === opt
                      ? opt === 'Yes'
                        ? 'bg-red-700 text-white border-red-700'
                        : 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3 py-2 border-b border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="text-base font-medium text-slate-800">2. Any drug allergies? *</span>
            <div className="flex items-center gap-2">
              {(['Yes', 'No'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={disabled}
                  onClick={() => setField('drugAllergies', opt)}
                  className={`min-h-[56px] min-w-[96px] px-5 rounded-lg font-semibold border transition-colors ${
                    formA.drugAllergies === opt
                      ? opt === 'Yes'
                        ? 'bg-red-700 text-white border-red-700'
                        : 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
          {formA.drugAllergies === 'Yes' && (
            <div>
              <label htmlFor="fa-allergy-spec" className="block text-sm font-semibold text-slate-700 mb-1.5">
                Please specify drug allergies (optional)
              </label>
              <input
                id="fa-allergy-spec"
                type="text"
                disabled={disabled}
                value={formA.drugAllergiesSpecify}
                onChange={(e) => setField('drugAllergiesSpecify', e.target.value)}
                placeholder="e.g. Penicillin, Iodine, Sulfa"
                className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg"
              />
            </div>
          )}
        </div>

        <div className="space-y-3 py-2">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="text-base font-medium text-slate-800">
              3. Fasting completed before procedure? *
            </span>
            <div className="flex items-center gap-2">
              {(['Yes', 'No'] as const).map((opt) => (
                <button
                  key={`fasting-${opt}`}
                  type="button"
                  data-testid={`fasting-${opt.toLowerCase()}`}
                  disabled={disabled}
                  onClick={() =>
                    onChange({
                      ...formA,
                      fastingStatus: opt,
                      fastingDuration: opt === 'Yes' ? formA.fastingDuration : '',
                    })
                  }
                  className={`min-h-[56px] min-w-[96px] px-5 rounded-lg font-semibold border transition-colors ${
                    formA.fastingStatus === opt
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
          {formA.fastingStatus === 'Yes' && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm font-semibold text-slate-800">Fasting duration *</p>
              <div className="flex items-center gap-3">
                {(
                  [
                    ['4 hours', '4 Hours', '4h'],
                    ['6 hours', '6 Hours', '6h'],
                  ] as const
                ).map(([val, label, testSuffix]) => {
                  const selected = formA.fastingDuration === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      data-testid={`fasting-duration-${testSuffix}`}
                      disabled={disabled}
                      onClick={() => setField('fastingDuration', val)}
                      className={`min-h-[56px] min-w-[112px] px-5 rounded-lg border font-bold text-sm transition-colors ${
                        selected
                          ? 'bg-blue-700 text-white border-blue-700'
                          : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Surrogate Consent + Witnesses (Tablet Pen) + Doctor Note & Signature */}
      <div className="grid grid-cols-2 gap-5">
        <div className="col-span-2">
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">
            Where applicable, please mention the reason for taking surrogate consent
          </label>
          <input
            type="text"
            readOnly
            value={signer.surrogateConsentReason || 'Not applicable (Patient signing for self)'}
            className="w-full min-h-[56px] px-3.5 bg-slate-100 border border-slate-200 rounded-lg text-slate-700"
          />
        </div>

        <div className="p-4 border border-slate-200 rounded-xl space-y-3 bg-slate-50/40">
          <div>
            <label htmlFor="fa-w1" className="block text-sm font-semibold text-slate-700 mb-1.5">
              1. Witness 1 Name
            </label>
            <input
              id="fa-w1"
              type="text"
              disabled={disabled}
              value={formA.witness1Name}
              onChange={(e) => handleWitnessNameChange(1, e.target.value)}
              placeholder="Enter witness 1 name"
              className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg bg-white"
            />
          </div>
          <TabletPenPad
            id="fa-w1-pen"
            label="Witness 1 Signature (Tablet Pen)"
            value={formA.witness1SignatureDataUrl}
            disabled={disabled}
            onChange={(dataUrl) => handleWitnessPenChange(1, dataUrl)}
            timestampDisplay={
              formA.witness1Timestamp ? formatDateTimeDDMMYYYY(formA.witness1Timestamp) : undefined
            }
            heightClass="h-28"
          />
        </div>

        <div className="p-4 border border-slate-200 rounded-xl space-y-3 bg-slate-50/40">
          <div>
            <label htmlFor="fa-w2" className="block text-sm font-semibold text-slate-700 mb-1.5">
              2. Witness 2 Name
            </label>
            <input
              id="fa-w2"
              type="text"
              disabled={disabled}
              value={formA.witness2Name}
              onChange={(e) => handleWitnessNameChange(2, e.target.value)}
              placeholder="Enter witness 2 name"
              className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg bg-white"
            />
          </div>
          <TabletPenPad
            id="fa-w2-pen"
            label="Witness 2 Signature (Tablet Pen)"
            value={formA.witness2SignatureDataUrl}
            disabled={disabled}
            onChange={(dataUrl) => handleWitnessPenChange(2, dataUrl)}
            timestampDisplay={
              formA.witness2Timestamp ? formatDateTimeDDMMYYYY(formA.witness2Timestamp) : undefined
            }
            heightClass="h-28"
          />
        </div>

        {/* Doctor Section: Note and Signature (if any) */}
        <div className="col-span-2 p-5 border border-slate-300 rounded-xl bg-slate-50 space-y-4">
          <h3 className="text-base font-bold text-slate-900">
            Doctor&apos;s Note and Signature (if any)
          </h3>
          <div className="grid grid-cols-2 gap-5 items-start">
            <div>
              <SpeechToTextField
                id="fa-doc-note"
                label="Doctor's Note (if any)"
                rows={4}
                disabled={disabled}
                value={formA.doctorNote}
                onChange={(val) => setField('doctorNote', val)}
                placeholder="Optional clinical instructions or note by Doctor (if any)..."
              />
            </div>

            <TabletPenPad
              id="fa-doc-pen"
              label="Doctor's Signature (if any · Tablet Pen)"
              value={formA.doctorSignatureDataUrl}
              disabled={disabled}
              onChange={handleDoctorPenChange}
              helperText="Doctor signs here with tablet pen / stylus (if any)"
              timestampDisplay={
                formA.doctorDateTime ? formatDateTimeDDMMYYYY(formA.doctorDateTime) : undefined
              }
              heightClass="h-32"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
