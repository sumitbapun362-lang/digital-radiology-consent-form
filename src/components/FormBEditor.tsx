import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  ConsentSession,
  FormBData,
  MRI_BLOCKING_STAFF_INDICES,
  MRI_CLINICAL_QUESTIONS,
  MRI_IMPLANT_ITEMS,
  MRI_INITIAL_ITEMS,
  MRI_STAFF_ITEMS,
  YesNoAnswer,
} from '../types/consent';
import { buildDemoFormBData } from '../data/demoSampleData';
import { formatDateTimeDDMMYYYY } from '../utils/rules';
import { TabletPenPad } from './TabletPenPad';

interface FormBEditorProps {
  session: ConsentSession;
  onChange: (next: FormBData) => void;
  disabled?: boolean;
}

export function FormBEditor({
  session,
  onChange,
  disabled = false,
}: FormBEditorProps) {
  const { demographics, formB } = session;

  const setMapAnswer = (
    section: 'initialChecks' | 'implantChecks' | 'clinicalQuestions' | 'staffChecks',
    idx: number,
    val: YesNoAnswer
  ) => {
    onChange({
      ...formB,
      [section]: {
        ...formB[section],
        [idx]: val,
      },
    });
  };

  const setAllNoInSection = (
    section: 'implantChecks' | 'clinicalQuestions',
    count: number
  ) => {
    const nextMap: Record<number, YesNoAnswer> = { ...formB[section] };
    for (let i = 0; i < count; i++) {
      nextMap[i] = 'No';
    }
    onChange({ ...formB, [section]: nextMap });
  };

  const handleTechnicianChange = (name: string) => {
    const nowIso = new Date().toISOString();
    onChange({
      ...formB,
      verifiedByTechnician: name,
      verifiedDateTime: name.trim() || formB.technicianSignatureDataUrl ? nowIso : '',
    });
  };

  const handleTechnicianPenChange = (dataUrl: string) => {
    const nowIso = new Date().toISOString();
    onChange({
      ...formB,
      technicianSignatureDataUrl: dataUrl,
      verifiedDateTime: dataUrl || formB.verifiedByTechnician.trim() ? nowIso : '',
    });
  };

  const renderChecklistRow = (
    key: string,
    label: string,
    value: YesNoAnswer,
    onSelect: (val: 'Yes' | 'No') => void,
    options?: { prefix?: string; yesIsAlert?: boolean; noIsBlock?: boolean }
  ) => {
    return (
      <div
        key={key}
        className={`flex items-center justify-between gap-4 py-3 px-4 border-b border-slate-200 last:border-b-0 ${
          value === 'Yes' && options?.yesIsAlert
            ? 'bg-red-50'
            : value === 'No' && options?.noIsBlock
              ? 'bg-red-50'
              : 'bg-white'
        }`}
      >
        <span className="text-base text-slate-900 flex-1">
          {options?.prefix && (
            <span className="font-mono-tabular font-semibold text-slate-500 mr-3">
              {options.prefix}
            </span>
          )}
          {label}
        </span>

        {/* Exact order: Yes first, No second */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelect('Yes')}
            aria-label={`${label} - Yes`}
            className={`min-h-[56px] min-w-[88px] px-4 rounded-lg font-semibold border transition-colors ${
              value === 'Yes'
                ? options?.yesIsAlert
                  ? 'bg-red-700 text-white border-red-700'
                  : 'bg-blue-700 text-white border-blue-700'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            Yes
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelect('No')}
            aria-label={`${label} - No`}
            className={`min-h-[56px] min-w-[88px] px-4 rounded-lg font-semibold border transition-colors ${
              value === 'No'
                ? options?.noIsBlock
                  ? 'bg-red-700 text-white border-red-700'
                  : 'bg-blue-700 text-white border-blue-700'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            No
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      <div className="border-b border-slate-200 pb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 min-w-[240px] text-center sm:text-left">
          <p className="text-sm font-bold tracking-wider uppercase text-slate-600">RADIOLOGY DEPARTMENT</p>
          <h2 className="text-xl font-bold text-slate-900 mt-1">MRI SAFETY CHECKLIST</h2>
        </div>
        {!disabled && (
          <button
            type="button"
            data-testid="fill-demo-form-b"
            onClick={() => onChange(buildDemoFormBData())}
            className="min-h-[48px] px-4 bg-blue-50 hover:bg-blue-100 border border-blue-300 text-blue-800 font-semibold text-sm rounded-lg whitespace-nowrap"
          >
            Fill Demo Sample Data
          </button>
        )}
      </div>

      {/* Patient Details */}
      <div className="grid grid-cols-4 gap-4 bg-slate-50 border border-slate-300 rounded-lg p-4">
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
          <span className="text-xs text-slate-500 block">UHID</span>
          <span className="font-mono-tabular font-semibold text-slate-900">{demographics.uhid}</span>
        </div>
        <div>
          <label htmlFor="fb-proc" className="text-xs font-semibold text-slate-700 block mb-1">
            Procedure <span className="text-red-600">*</span>
          </label>
          <input
            id="fb-proc"
            type="text"
            required
            disabled={disabled}
            value={formB.procedure}
            onChange={(e) => onChange({ ...formB, procedure: e.target.value })}
            placeholder="Required (e.g. MRI Brain)"
            className={`w-full min-h-[56px] px-3 bg-white border rounded-lg text-sm ${
              !formB.procedure.trim() ? 'border-amber-400' : 'border-slate-300'
            }`}
          />
        </div>
      </div>

      {/* 1-3 Preliminary items */}
      <div className="border border-slate-300 rounded-xl overflow-hidden">
        <div className="bg-slate-100 px-4 py-3 border-b border-slate-300 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-700">
          <span>Preliminary Checklist</span>
          <span className="mr-12">Yes / No</span>
        </div>
        {MRI_INITIAL_ITEMS.map((item, idx) =>
          renderChecklistRow(
            `init-${idx}`,
            item,
            formB.initialChecks[idx] || '',
            (v) => setMapAnswer('initialChecks', idx, v),
            { prefix: `${idx + 1}` }
          )
        )}
      </div>

      {/* 19 Implants */}
      <div className="border border-slate-300 rounded-xl overflow-hidden">
        <div className="bg-slate-100 px-4 py-3 border-b border-slate-300 flex items-center justify-between">
          <span className="text-sm font-bold text-slate-900">
            Check if the patient have any of these
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => setAllNoInSection('implantChecks', MRI_IMPLANT_ITEMS.length)}
            className="min-h-[56px] px-4 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Mark all No
          </button>
        </div>
        {MRI_IMPLANT_ITEMS.map((item, idx) =>
          renderChecklistRow(
            `imp-${idx}`,
            item,
            formB.implantChecks[idx] || '',
            (v) => setMapAnswer('implantChecks', idx, v),
            { yesIsAlert: true }
          )
        )}
      </div>

      {/* 6 Clinical Questions */}
      <div className="border border-slate-300 rounded-xl overflow-hidden">
        <div className="bg-slate-100 px-4 py-3 border-b border-slate-300 flex items-center justify-between">
          <span className="text-sm font-bold text-slate-900">Clinical Safety Questions</span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => setAllNoInSection('clinicalQuestions', MRI_CLINICAL_QUESTIONS.length)}
            className="min-h-[56px] px-4 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Mark all No
          </button>
        </div>
        {MRI_CLINICAL_QUESTIONS.map((item, idx) =>
          renderChecklistRow(
            `clin-${idx}`,
            item,
            formB.clinicalQuestions[idx] || '',
            (v) => setMapAnswer('clinicalQuestions', idx, v),
            { yesIsAlert: [0, 1, 3, 5].includes(idx) }
          )
        )}
      </div>

      {/* 6 Staff Items */}
      <div className="border border-slate-300 rounded-xl overflow-hidden">
        <div className="bg-slate-100 px-4 py-3 border-b border-slate-300">
          <span className="text-sm font-bold text-slate-900">MRI Suite &amp; Metal Screening (Staff Items)</span>
        </div>
        {MRI_STAFF_ITEMS.map((item, idx) =>
          renderChecklistRow(
            `staff-${idx}`,
            item,
            formB.staffChecks[idx] || '',
            (v) => setMapAnswer('staffChecks', idx, v),
            {
              noIsBlock: (MRI_BLOCKING_STAFF_INDICES as readonly number[]).includes(idx),
            }
          )
        )}
      </div>

      {/* Verification wording & Technician sign */}
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 leading-relaxed">
        I have verified the above Information. As MRI has a very strong magnetic field that may be hazardous to individuals entering the MR room if they have certain metallic, electronic, magnetic, or mechanical implants, devices or object, it has been ensured that all metallic objects are removed before entering into MRI.
      </div>

      <div className="grid grid-cols-2 gap-5 items-start">
        <div className="space-y-4">
          <div>
            <label htmlFor="fb-tech" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Verified By: Technician Name *
            </label>
            <input
              id="fb-tech"
              type="text"
              disabled={disabled}
              value={formB.verifiedByTechnician}
              onChange={(e) => handleTechnicianChange(e.target.value)}
              placeholder="Type technician full name"
              className="w-full min-h-[56px] px-3.5 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <span className="block text-sm font-semibold text-slate-700 mb-1.5">Date &amp; Time (Auto)</span>
            <div className="min-h-[56px] px-3.5 flex items-center bg-slate-100 border border-slate-200 rounded-lg font-mono-tabular text-sm text-slate-700">
              {formB.verifiedDateTime ? formatDateTimeDDMMYYYY(formB.verifiedDateTime) : 'Will auto-fill on technician entry'}
            </div>
          </div>
        </div>

        <TabletPenPad
          id="fb-tech-pen"
          label="Technician Signature (Tablet Pen) *"
          value={formB.technicianSignatureDataUrl}
          disabled={disabled}
          onChange={handleTechnicianPenChange}
          helperText="Technician signs here with tablet pen / stylus"
          timestampDisplay={
            formB.verifiedDateTime ? formatDateTimeDDMMYYYY(formB.verifiedDateTime) : undefined
          }
          heightClass="h-32"
        />
      </div>

      <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-xl text-sm text-slate-800 space-y-1">
        <p className="font-bold text-blue-900">
          Next Step: Patient Animated Video Explanation, MRI Declaration &amp; e-Sign
        </p>
        <p>
          Once <span className="font-semibold">Procedure *</span>, all MRI Safety Checklist items, and Technician verification &amp; signature are completed, tap{' '}
          <span className="font-semibold">Next Page</span> below to play the MRI explanation video in the patient&apos;s language, complete the MRI Patient Declaration, and capture e-Signature.
        </p>
      </div>
    </div>
  );
}
