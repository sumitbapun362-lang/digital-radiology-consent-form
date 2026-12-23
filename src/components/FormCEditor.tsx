import React from 'react';
import { ConsentSession, FormCData } from '../types/consent';
import { buildDemoFormCData } from '../data/demoSampleData';
import { formatDateTimeDDMMYYYY } from '../utils/rules';
import { SpeechToTextField } from './SpeechToTextField';
import { TabletPenPad } from './TabletPenPad';

interface FormCEditorProps {
  session: ConsentSession;
  onChange: (next: FormCData) => void;
  disabled?: boolean;
}

export function FormCEditor({ session, onChange, disabled = false }: FormCEditorProps) {
  const { demographics, signer, formC } = session;

  const setField = <K extends keyof FormCData>(key: K, val: FormCData[K]) => {
    onChange({ ...formC, [key]: val });
  };

  const handleDoctorPenChange = (dataUrl: string) => {
    const nowIso = new Date().toISOString();
    onChange({
      ...formC,
      doctorSignatureDataUrl: dataUrl,
      doctorDateTime: dataUrl ? nowIso : '',
    });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      <div className="border-b border-slate-200 pb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 min-w-[240px] text-center sm:text-left">
          <p className="text-sm font-bold tracking-wider uppercase text-slate-600">
            DEPARTMENT OF RADIOLOGY AND IMAGING SCIENCES
          </p>
          <h2 className="text-xl font-bold text-slate-900 mt-1">
            CONSENT FOR ANESTHESIA / ANALGESIA / SEDATION (CONSCIOUS SEDATION FORM)
          </h2>
        </div>
        {!disabled && (
          <button
            type="button"
            data-testid="fill-demo-form-c"
            onClick={() => onChange(buildDemoFormCData(formC.date))}
            className="min-h-[48px] px-4 bg-blue-50 hover:bg-blue-100 border border-blue-300 text-blue-800 font-semibold text-sm rounded-lg whitespace-nowrap"
          >
            Fill Demo Sample Data
          </button>
        )}
      </div>

      {/* Header fields */}
      <div className="grid grid-cols-4 gap-4 bg-slate-50 border border-slate-300 rounded-lg p-4 text-sm">
        <div>
          <span className="text-xs text-slate-500 block">Date</span>
          <span className="font-mono-tabular font-semibold text-slate-900">{formC.date}</span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">Name</span>
          <span className="font-semibold text-slate-900">{demographics.name}</span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">Age / Sex</span>
          <span className="font-semibold text-slate-900">
            {demographics.age} yrs / {demographics.sex}
          </span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">Weight</span>
          <span className="font-semibold text-slate-900">{demographics.weight || '-'}</span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">UHID</span>
          <span className="font-mono-tabular font-semibold text-slate-900">{demographics.uhid}</span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">Phone no.</span>
          <span className="font-mono-tabular font-semibold text-slate-900">{demographics.contactNo || '-'}</span>
        </div>
        <div className="col-span-2">
          <span className="text-xs text-slate-500 block">Relationship (if attendant signing)</span>
          <span className="font-semibold text-slate-900">
            {signer.isSurrogate ? `${signer.signerName} (${signer.guardianRelationship})` : 'Self'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div>
          <label htmlFor="fc-ref-doc" className="block text-sm font-semibold text-slate-700 mb-1.5">
            Referred Doctor
          </label>
          <input
            id="fc-ref-doc"
            type="text"
            disabled={disabled}
            value={formC.referredDoctor}
            onChange={(e) => setField('referredDoctor', e.target.value)}
            placeholder="e.g. Dr. S. Kulkarni"
            className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label htmlFor="fc-ref-hosp" className="block text-sm font-semibold text-slate-700 mb-1.5">
            Referred Hospital Name
          </label>
          <input
            id="fc-ref-hosp"
            type="text"
            disabled={disabled}
            value={formC.referredHospitalName}
            onChange={(e) => setField('referredHospitalName', e.target.value)}
            placeholder="e.g. City Specialty Hospital"
            className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label htmlFor="fc-study" className="block text-sm font-semibold text-slate-700 mb-1.5">
            Study Name
          </label>
          <input
            id="fc-study"
            type="text"
            disabled={disabled}
            value={formC.studyName}
            onChange={(e) => setField('studyName', e.target.value)}
            placeholder="e.g. MRI Brain under Conscious Sedation"
            className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg"
          />
        </div>
        <div className="col-span-3">
          <SpeechToTextField
            id="fc-history"
            label="Relevant clinical history"
            disabled={disabled}
            value={formC.relevantClinicalHistory}
            onChange={(val) => setField('relevantClinicalHistory', val)}
          />
        </div>
      </div>

      {/* Paper Wording Preview */}
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 space-y-2.5 leading-relaxed">
        <p>
          Here by consent for self / above mentioned patient for the ADMINISTRATION OF ANAESTHESIA/SEDATION by the anesthesiologist as deemed appropriate for the proposed procedure. I have been explained in detail about the risks and complication associated with administration of anesthesia like headache, post-operative nausea, drug reaction, irregular heart beat and possible death. I have also been explained all the various options and alternatives.
        </p>
        <p>I solemnly affirm that all the above have been read over and explained to me in the language I understand.</p>
        <p>I certify that this consent is given by me in my full sense and on my own free will.</p>
        <p>
          Authorization of patient: I acknowledge that I have an opportunity to discuss the procedure, as stated above with my anesthetists or his/her designees, and I hereby consent to the use of the anesthesia discussed.
        </p>
      </div>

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

        <div className="col-span-2 p-4 border border-slate-200 rounded-xl bg-slate-50/40 grid grid-cols-2 gap-5 items-start">
          <div>
            <label htmlFor="fc-witness" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Witness Name
            </label>
            <input
              id="fc-witness"
              type="text"
              disabled={disabled}
              value={formC.witnessName}
              onChange={(e) => setField('witnessName', e.target.value)}
              placeholder="Enter witness name"
              className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg bg-white"
            />
          </div>
          <TabletPenPad
            id="fc-witness-pen"
            label="Witness Signature (Tablet Pen)"
            value={formC.witnessSignatureDataUrl}
            disabled={disabled}
            onChange={(dataUrl) => setField('witnessSignatureDataUrl', dataUrl)}
            heightClass="h-28"
          />
        </div>

        {/* Doctor's Note & Signature */}
        <div className="col-span-2 p-5 border border-slate-300 rounded-xl bg-slate-50 space-y-4">
          <h3 className="text-base font-bold text-slate-900">
            Doctor&apos;s Note &amp; Signature
          </h3>
          <div className="grid grid-cols-2 gap-5 items-start">
            <div>
              <SpeechToTextField
                id="fc-doc-note"
                label={
                  <>
                    Doctor&apos;s Note <span className="text-red-600">*</span>
                  </>
                }
                rows={4}
                required
                highlightMissing={!formC.doctorNote.trim()}
                disabled={disabled}
                value={formC.doctorNote}
                onChange={(val) => setField('doctorNote', val)}
                placeholder="Enter clinical instructions or note by Doctor (compulsory)..."
              />
            </div>

            <TabletPenPad
              id="fc-doc-pen"
              label="Doctor's Signature (Tablet Pen)"
              value={formC.doctorSignatureDataUrl}
              disabled={disabled}
              onChange={handleDoctorPenChange}
              helperText="Doctor signs here with tablet pen / stylus"
              timestampDisplay={
                formC.doctorDateTime ? formatDateTimeDDMMYYYY(formC.doctorDateTime) : undefined
              }
              heightClass="h-32"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
