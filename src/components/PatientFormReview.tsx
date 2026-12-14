import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CHECKLIST_TRANSLATIONS } from '../i18n/checklistTranslations';
import { PATIENT_TRANSLATIONS } from '../i18n/translations';
import { FormId } from '../types/consent';

interface PatientFormReviewProps {
  formId: FormId;
  formIndex: number;
  totalForms: number;
  onBackToVideo: () => void;
  onContinue: () => void;
}

export function PatientFormReview({
  formId,
  formIndex,
  totalForms,
  onBackToVideo,
  onContinue,
}: PatientFormReviewProps) {
  const { activeSession, updateSession } = useApp();
  if (!activeSession) return null;

  const t = PATIENT_TRANSLATIONS.en;
  const cl = CHECKLIST_TRANSLATIONS.en;

  const progress = activeSession.patientProgress[formId];
  const acks = progress?.acks || [];

  const videoAckLabel =
    'I have watched the animated video explanation and understood the procedure and risks.';

  const formBAck2 =
    t.formB.ackCheck2 ||
    'I have read the MRI Patient Declaration above, clarified any doubts, and voluntarily consent to undergo the MRI procedure (understanding my right to withdraw consent before the scan).';

  const requiredAckLabels: string[] =
    formId === 'A'
      ? [t.formA.ackCheck1, t.formA.ackCheck2, videoAckLabel]
      : formId === 'B'
        ? [t.formB.ackCheck1, formBAck2, videoAckLabel]
        : [t.formC.ackCheck1, t.formC.ackCheck2, videoAckLabel];

  const allAcked = requiredAckLabels.every((_, idx) => Boolean(acks[idx]));

  const toggleAck = (idx: number, checked: boolean) => {
    const nextAcks = requiredAckLabels.map((_, i) => (i === idx ? checked : Boolean(acks[i])));
    updateSession(activeSession.id, (prev) => ({
      ...prev,
      patientProgress: {
        ...prev.patientProgress,
        [formId]: {
          ...prev.patientProgress[formId],
          acks: nextAcks,
        },
      },
    }));
  };

  const formTitle =
    formId === 'A' ? t.ui.formTitleA : formId === 'B' ? t.ui.formTitleB : t.ui.formTitleC;

  const formatAnswer = (ans: string) => {
    if (ans === 'Yes') return t.ui.yes;
    if (ans === 'No') return t.ui.no;
    return t.ui.notApplicable;
  };

  const declarationFilled = t.formA.declarationTemplate
    .replace('{signer}', activeSession.signer.signerName || activeSession.demographics.name)
    .replace('{relation}', activeSession.formA.relationPrefix)
    .replace('{relative}', activeSession.formA.relativeName || '—')
    .replace('{address}', activeSession.formA.address || '—')
    .replace('{investigation}', activeSession.formA.investigationName || '—')
    .replace('{contrast}', activeSession.formA.contrastMediumName || '—')
    .replace('{patient}', activeSession.demographics.name);

  const mriDeclarationFilled = (
    t.formB.declarationTemplate ||
    'I {signer} hereby declare that the {procedure} MRI scan for {patient} (UHID: {uhid}) has been explained to me in a language I understand. Undergoing MRI is voluntary, I have the right to withdraw consent before the examination, and I sign willingly to undergo this procedure.'
  )
    .replace('{signer}', activeSession.signer.signerName || activeSession.demographics.name)
    .replace('{procedure}', activeSession.formB.procedure || 'MRI')
    .replace('{patient}', activeSession.demographics.name)
    .replace('{uhid}', activeSession.demographics.uhid);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <p className="text-[0.8em] font-semibold uppercase tracking-wider text-blue-700">
            Form {formId} · Step 2: Consent Form Review (English)
          </p>
          <h1 className="text-[1.4em] font-bold text-slate-900 mt-0.5">{formTitle}</h1>
        </div>
        <button
          type="button"
          onClick={onBackToVideo}
          className="min-h-[56px] px-4 border border-slate-300 rounded-lg text-[0.9em] font-medium text-slate-700 inline-flex items-center gap-2"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          {t.ui.back}
        </button>
      </div>

      {/* Scrollable Consent Text Honouring Zoom */}
      <div className="max-h-[430px] overflow-y-auto border border-slate-200 rounded-xl p-6 bg-slate-50 space-y-4 leading-relaxed text-[1em] text-slate-900">
        {formId === 'A' && (
          <>
            <p className="font-semibold">{t.formA.riskIntro}</p>
            <ul className="space-y-2 pl-2">
              <li>{t.formA.risk1}</li>
              <li>{t.formA.risk2}</li>
              <li>{t.formA.risk3}</li>
              <li>{t.formA.risk4}</li>
            </ul>
            <p className="p-4 bg-white border border-slate-200 rounded-lg">{declarationFilled}</p>
            <p className="font-semibold text-blue-900">{t.formA.fastingNote}</p>
            <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-2">
              <p className="font-bold">{t.formA.screeningHeading}</p>
              <p>
                {t.formA.pregnancyQuestion}{' '}
                <span className="font-bold">
                  {activeSession.demographics.sex === 'Male'
                    ? t.ui.notApplicable
                    : formatAnswer(activeSession.formA.pregnancyPossibility)}
                </span>
              </p>
              <p>
                {t.formA.allergyQuestion}{' '}
                <span className="font-bold">
                  {formatAnswer(activeSession.formA.drugAllergies)}
                  {activeSession.formA.drugAllergies === 'Yes' &&
                  activeSession.formA.drugAllergiesSpecify
                    ? ` (${activeSession.formA.drugAllergiesSpecify})`
                    : ''}
                </span>
              </p>
              <p>
                3. Fasting completed before procedure?{' '}
                <span className="font-bold">
                  {activeSession.formA.fastingStatus
                    ? formatAnswer(activeSession.formA.fastingStatus)
                    : 'Not answered'}
                  {activeSession.formA.fastingStatus === 'Yes' &&
                  activeSession.formA.fastingDuration
                    ? ` (${activeSession.formA.fastingDuration})`
                    : ''}
                </span>
              </p>
            </div>
            <p>{t.formA.acknowledgementText}</p>
            {activeSession.signer.surrogateConsentReason && (
              <p className="p-3 bg-white border border-slate-200 rounded-lg">
                <span className="font-bold">{t.formA.surrogateReasonLabel}: </span>
                {activeSession.signer.surrogateConsentReason}
              </p>
            )}
          </>
        )}

        {formId === 'B' && (
          <>
            <p className="font-bold text-[1.05em]">{t.ui.readonlyChecklistHeading}</p>
            <div className="bg-white border border-slate-300 rounded-lg overflow-hidden divide-y divide-slate-200">
              <div className="bg-slate-100 px-4 py-2.5 font-bold text-[0.9em] flex justify-between">
                <span>{t.formB.initialHeading}</span>
                <span>
                  {t.ui.yes} / {t.ui.no}
                </span>
              </div>
              {cl.initialItems.map((label, idx) => (
                <div key={`r-init-${idx}`} className="px-4 py-2.5 flex justify-between gap-4">
                  <span>
                    {idx + 1}. {label}
                  </span>
                  <span className="font-bold shrink-0">
                    {formatAnswer(activeSession.formB.initialChecks[idx] || '')}
                  </span>
                </div>
              ))}

              <div className="bg-slate-100 px-4 py-2.5 font-bold text-[0.9em]">
                {t.formB.implantsHeading}
              </div>
              {cl.implantItems.map((label, idx) => (
                <div key={`r-imp-${idx}`} className="px-4 py-2.5 flex justify-between gap-4">
                  <span>{label}</span>
                  <span className="font-bold shrink-0">
                    {formatAnswer(activeSession.formB.implantChecks[idx] || '')}
                  </span>
                </div>
              ))}

              <div className="bg-slate-100 px-4 py-2.5 font-bold text-[0.9em]">
                {t.formB.clinicalHeading}
              </div>
              {cl.clinicalQuestions.map((label, idx) => (
                <div key={`r-clin-${idx}`} className="px-4 py-2.5 flex justify-between gap-4">
                  <span>{label}</span>
                  <span className="font-bold shrink-0">
                    {formatAnswer(activeSession.formB.clinicalQuestions[idx] || '')}
                  </span>
                </div>
              ))}

              <div className="bg-slate-100 px-4 py-2.5 font-bold text-[0.9em]">
                {t.formB.staffHeading}
              </div>
              {cl.staffItems.map((label, idx) => (
                <div key={`r-staff-${idx}`} className="px-4 py-2.5 flex justify-between gap-4">
                  <span>{label}</span>
                  <span className="font-bold shrink-0">
                    {formatAnswer(activeSession.formB.staffChecks[idx] || '')}
                  </span>
                </div>
              ))}
            </div>
            <p className="p-4 bg-white border border-slate-200 rounded-lg font-medium">
              {t.formB.verificationText}
            </p>
            <div className="p-4 bg-white border-2 border-blue-200 rounded-lg space-y-2">
              <p className="font-bold text-blue-900">
                {t.formB.declarationHeading || 'MRI Patient Declaration & Voluntary Consent'}
              </p>
              <p className="text-slate-900">{mriDeclarationFilled}</p>
            </div>
            {activeSession.signer.surrogateConsentReason && (
              <p className="p-3 bg-white border border-slate-200 rounded-lg">
                <span className="font-bold">{t.formA.surrogateReasonLabel}: </span>
                {activeSession.signer.surrogateConsentReason}
              </p>
            )}
          </>
        )}

        {formId === 'C' && (
          <>
            <p>{t.formC.consentPara1}</p>
            <p className="font-semibold">{t.formC.consentPara2}</p>
            <p>{t.formC.consentPara3}</p>
            <p className="p-4 bg-white border border-slate-200 rounded-lg">{t.formC.authorizationPara}</p>
            {activeSession.signer.surrogateConsentReason && (
              <p className="p-3 bg-white border border-slate-200 rounded-lg">
                <span className="font-bold">{t.formC.surrogateReasonLabel}: </span>
                {activeSession.signer.surrogateConsentReason}
              </p>
            )}
          </>
        )}
      </div>

      {/* Required Acknowledgement Checkboxes */}
      <div className="space-y-3">
        <h2 className="text-[1.1em] font-bold text-slate-900">{t.ui.acknowledgementsHeading}</h2>
        {requiredAckLabels.map((label, idx) => (
          <label
            key={idx}
            className="flex items-start gap-4 p-4 border-2 border-slate-200 rounded-xl cursor-pointer hover:border-blue-700 min-h-[64px] bg-white"
          >
            <input
              type="checkbox"
              checked={Boolean(acks[idx])}
              onChange={(e) => toggleAck(idx, e.target.checked)}
              className="w-6 h-6 mt-0.5 accent-blue-700 shrink-0"
            />
            <span className="text-[1em] font-medium text-slate-900 leading-snug">{label}</span>
          </label>
        ))}
      </div>

      <div className="flex items-center justify-end pt-2">
        <button
          type="button"
          disabled={!allAcked}
          onClick={onContinue}
          className="min-h-[56px] px-8 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:text-slate-500 text-white font-semibold rounded-xl inline-flex items-center gap-2 text-[1em]"
        >
          <span>{t.ui.nextForm}</span>
          <ArrowRight className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
