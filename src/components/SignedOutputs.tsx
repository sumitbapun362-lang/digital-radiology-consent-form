import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  Lock,
  Mail,
  Printer,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEMO_EMAIL_RECIPIENT } from '../data/demoSampleData';
import { LANGUAGE_OPTIONS } from '../i18n/translations';
import {
  ConsentSession,
  FormId,
  MRI_CLINICAL_QUESTIONS,
  MRI_IMPLANT_ITEMS,
  MRI_INITIAL_ITEMS,
  MRI_STAFF_ITEMS,
  SessionVersionSnapshot,
} from '../types/consent';
import { downloadFormPdf, printFormPdf } from '../utils/pdfGenerator';
import { calculateEgfr, formatDateTimeDDMMYYYY, formatESignMethodLabel } from '../utils/rules';

export function SignedOutputs() {
  const { activeSession, createNewVersion, logEmailSent, navigateTo } = useApp();
  const [previewForm, setPreviewForm] = useState<{
    formId: FormId;
    snapshot?: SessionVersionSnapshot;
  } | null>(null);
  const [emailModalForm, setEmailModalForm] = useState<FormId | null>(null);
  const [emailAddress, setEmailAddress] = useState('');
  const [emailSuccessMsg, setEmailSuccessMsg] = useState('');

  if (!activeSession) return null;

  const effectiveLangCode = activeSession.patientLanguage || activeSession.explanation.language;
  const langEnglish =
    LANGUAGE_OPTIONS.find((l) => l.code === effectiveLangCode)?.englishName ||
    effectiveLangCode;

  const handleSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailModalForm || !emailAddress.trim()) return;
    logEmailSent(activeSession.id, emailModalForm, emailAddress.trim());
    setEmailSuccessMsg(
      `Simulated email sent for Form ${emailModalForm} (v${activeSession.version}) to ${emailAddress.trim()}.`
    );
    setEmailModalForm(null);
    setEmailAddress('');
  };

  const renderPaperMasterPreview = (formId: FormId, snapshot?: SessionVersionSnapshot) => {
    const s: Pick<
      ConsentSession,
      'demographics' | 'signer' | 'formA' | 'formB' | 'formC' | 'explanation' | 'eSignature' | 'version'
    > & { patientLanguage?: ConsentSession['patientLanguage'] } = snapshot || activeSession;
    const footerLangCode = s.patientLanguage || s.explanation.language;
    const footerLang =
      LANGUAGE_OPTIONS.find((l) => l.code === footerLangCode)?.englishName ||
      footerLangCode;

    return (
      <div className="bg-white border border-slate-300 p-8 max-w-3xl mx-auto text-slate-900 space-y-4 text-sm leading-relaxed">
        {formId === 'A' && (
          <>
            <div className="text-center border-b border-slate-300 pb-3">
              <div className="font-bold tracking-wider">RADIOLOGY DEPARTMENT</div>
              <div className="font-bold text-base">Consent for Contrast Procedure (CT / X-Ray)</div>
            </div>
            <div className="grid grid-cols-3 border border-slate-400 text-xs">
              <div className="p-2 border-b border-r border-slate-400">UHID No.: {s.demographics.uhid}</div>
              <div className="p-2 border-b border-r border-slate-400">Bill No.: {s.demographics.billNo}</div>
              <div className="p-2 border-b border-slate-400">Contact No.: {s.demographics.contactNo}</div>
              <div className="p-2 border-b border-r border-slate-400">Patient&apos;s Name: {s.demographics.name}</div>
              <div className="p-2 border-b border-r border-slate-400">Age: {s.demographics.age}</div>
              <div className="p-2 border-b border-slate-400">Sex: {s.demographics.sex}</div>
              <div className="p-2 border-r border-slate-400">Weight: {s.demographics.weight}</div>
              <div className="p-2 col-span-2">
                Serum Creatinine: {s.demographics.serumCreatinine} mg/dL
                {(() => {
                  const egfr = calculateEgfr({
                    serumCreatinine: s.demographics.serumCreatinine,
                    age: s.demographics.age,
                    sex: s.demographics.sex,
                    heightCm: s.demographics.heightCm,
                  });
                  return egfr && !egfr.needsHeightForPediatric
                    ? ` · eGFR: ${egfr.value.toFixed(1)} mL/min/1.73 m² (${egfr.formulaName})`
                    : '';
                })()}
              </div>
            </div>
            <p><span className="font-semibold">Relevant Clinical History:</span> {s.formA.relevantClinicalHistory || '-'}</p>
            <p><span className="font-semibold">Previous Radiological Scans (if any):</span> {s.formA.previousRadiologicalScans || '-'}</p>
            <p><span className="font-semibold">Examination Requested:</span> {s.formA.examinationRequested || '-'} | <span className="font-semibold">Ref. by Doctor:</span> {s.formA.refByDoctor || '-'}</p>
            <p className="text-xs">
              All Radiological Investigation requiring contrast media carry a risk of endangering the health / life of the patient. The risk is due to adverse effects of contrast - media and procedure and these are as follows: 1. Allergoid skin reactions like rash, itching and formation of weals etc. 2. Mild general reactions like nausea, itching, warmth, sneezing, yawning, tickling in throat, urge to cough, tinnitus. 3. Severe general reactions like vomiting, generalised urticaria, pruritus, sneezing, unconsciousness, bronchospasm, arrhythmia, cardiovascular shock, hypotension and death. 4. Complications specific to the procedure.
            </p>
            <p>
              I <span className="font-semibold">{s.signer.signerName}</span> {s.formA.relationPrefix} {s.formA.relativeName || '___'}, Address {s.formA.address || '___'}, hereby consent to undergo {s.formA.investigationName} investigations involving use of contrast medium {s.formA.contrastMediumName} for self or the Patient {s.demographics.name} (Name of the Patient).
            </p>
            <p className="font-semibold">Notes: IV Contrast Studies require - 4hrs fasting. If patient requires anaesthesia - 6hrs fasting.</p>
            <div>
              <p className="font-bold">Safety Screening Questionaire</p>
              <p>1. Is there any possibility that you might be pregnant? — <span className="font-semibold">{s.demographics.sex === 'Male' ? 'Not applicable' : s.formA.pregnancyPossibility || '-'}</span></p>
              <p>2. Any drug allergies? — <span className="font-semibold">{s.formA.drugAllergies || '-'}{s.formA.drugAllergies === 'Yes' && s.formA.drugAllergiesSpecify ? ` (${s.formA.drugAllergiesSpecify})` : ''}</span></p>
              <p>3. Fasting completed before procedure? — <span className="font-semibold">{s.formA.fastingStatus || '-'}{s.formA.fastingStatus === 'Yes' && s.formA.fastingDuration ? ` (${s.formA.fastingDuration})` : ''}</span></p>
            </div>
            <p className="text-xs">
              The above mentioned adverse effects of contrast medium have been explained to me. I acknowledge and appreciate the seriousness of the examination / procedure. Inspite of the above mentioned risks, I, in my full sense and orientation give consent to the above examination to facilitate the diagnosis. I also empower the doctors attending, to start any intensive life saving procedure, should any of the adverse reactions set in. I shall not hold the institute, its staff and / or doctors responsible for any consequences arising out of and in the course of such procedure.
            </p>
            {s.signer.surrogateConsentReason && (
              <p><span className="font-semibold">Reason for taking surrogate consent:</span> {s.signer.surrogateConsentReason}</p>
            )}
            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-300 text-xs">
              <div className="space-y-2">
                <div>
                  <p className="font-semibold">1. Witness 1: {s.formA.witness1Name || '-'}</p>
                  {s.formA.witness1SignatureDataUrl && (
                    <img
                      src={s.formA.witness1SignatureDataUrl}
                      alt="Witness 1 tablet pen signature"
                      className="h-10 border border-slate-200 bg-slate-50 mt-1"
                    />
                  )}
                </div>
                <div>
                  <p className="font-semibold">2. Witness 2: {s.formA.witness2Name || '-'}</p>
                  {s.formA.witness2SignatureDataUrl && (
                    <img
                      src={s.formA.witness2SignatureDataUrl}
                      alt="Witness 2 tablet pen signature"
                      className="h-10 border border-slate-200 bg-slate-50 mt-1"
                    />
                  )}
                </div>
                <p>Nature of Relation: {s.signer.isSurrogate ? s.signer.guardianRelationship : s.formA.natureOfRelation}</p>
                <div className="mt-2 p-2.5 border border-slate-400 space-y-1">
                  <p className="font-bold">Signature of Patient / Parent / Legal Guardian</p>
                  <p>Signed by {s.eSignature?.signerName} on {s.eSignature?.signedAtDisplay}</p>
                  {s.eSignature && (
                    <p className="text-[11px] text-slate-600">
                      Method: {formatESignMethodLabel(s.eSignature.method)}
                      {s.eSignature.biometricRefId ? ` (${s.eSignature.biometricRefId})` : ''}
                    </p>
                  )}
                  {s.eSignature?.signatureSkipped ? (
                    <p className="text-[11px] text-slate-600 italic">
                      Tablet Pen signature skipped (Patient unable to sign)
                    </p>
                  ) : (
                    s.eSignature?.signatureDataUrl && (
                      <img
                        src={s.eSignature.signatureDataUrl}
                        alt="Patient tablet pen signature"
                        className="h-12 border border-slate-200 bg-slate-50"
                      />
                    )
                  )}
                </div>
              </div>
              <div className="p-2.5 border border-slate-400 self-end space-y-1.5">
                <p className="font-bold">Doctor&apos;s Note and Signature (if any)</p>
                <p>Doctor&apos;s Note (if any): {s.formA.doctorNote || 'None'}</p>
                {s.formA.doctorSignatureDataUrl ? (
                  <img
                    src={s.formA.doctorSignatureDataUrl}
                    alt="Doctor tablet pen signature"
                    className="h-12 border border-slate-200 bg-slate-50"
                  />
                ) : (
                  <p className="text-slate-500">Doctor Signature: -</p>
                )}
                <p>Date &amp; Time: {s.formA.doctorDateTime ? formatDateTimeDDMMYYYY(s.formA.doctorDateTime) : '-'}</p>
              </div>
            </div>
          </>
        )}

        {formId === 'B' && (
          <>
            <div className="text-center border-b border-slate-300 pb-3">
              <div className="font-bold tracking-wider">RADIOLOGY DEPARTMENT</div>
              <div className="font-bold text-base">MRI SAFETY CHECKLIST</div>
            </div>
            <div className="grid grid-cols-2 gap-2 border border-slate-300 p-3 text-xs">
              <div>Name: {s.demographics.name}</div>
              <div>Age / Sex: {s.demographics.age} / {s.demographics.sex}</div>
              <div>UHID: {s.demographics.uhid}</div>
              <div>Procedure: {s.formB.procedure || '-'}</div>
            </div>
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 p-1.5 text-left">Checklist Item</th>
                  <th className="border border-slate-300 p-1.5 text-center w-14">Yes</th>
                  <th className="border border-slate-300 p-1.5 text-center w-14">No</th>
                </tr>
              </thead>
              <tbody>
                {MRI_INITIAL_ITEMS.map((item, idx) => (
                  <tr key={`pi-${idx}`}>
                    <td className="border border-slate-300 p-1.5">{idx + 1}. {item}</td>
                    <td className="border border-slate-300 p-1.5 text-center font-bold">{s.formB.initialChecks[idx] === 'Yes' ? '✓' : ''}</td>
                    <td className="border border-slate-300 p-1.5 text-center font-bold">{s.formB.initialChecks[idx] === 'No' ? '✓' : ''}</td>
                  </tr>
                ))}
                <tr className="bg-slate-100 font-bold">
                  <td colSpan={3} className="border border-slate-300 p-1.5">Check if the patient have any of these</td>
                </tr>
                {MRI_IMPLANT_ITEMS.map((item, idx) => (
                  <tr key={`pimp-${idx}`}>
                    <td className="border border-slate-300 p-1.5">{item}</td>
                    <td className="border border-slate-300 p-1.5 text-center font-bold">{s.formB.implantChecks[idx] === 'Yes' ? '✓' : ''}</td>
                    <td className="border border-slate-300 p-1.5 text-center font-bold">{s.formB.implantChecks[idx] === 'No' ? '✓' : ''}</td>
                  </tr>
                ))}
                {MRI_CLINICAL_QUESTIONS.map((item, idx) => (
                  <tr key={`pclin-${idx}`}>
                    <td className="border border-slate-300 p-1.5">{item}</td>
                    <td className="border border-slate-300 p-1.5 text-center font-bold">{s.formB.clinicalQuestions[idx] === 'Yes' ? '✓' : ''}</td>
                    <td className="border border-slate-300 p-1.5 text-center font-bold">{s.formB.clinicalQuestions[idx] === 'No' ? '✓' : ''}</td>
                  </tr>
                ))}
                {MRI_STAFF_ITEMS.map((item, idx) => (
                  <tr key={`pstaff-${idx}`}>
                    <td className="border border-slate-300 p-1.5">{item}</td>
                    <td className="border border-slate-300 p-1.5 text-center font-bold">{s.formB.staffChecks[idx] === 'Yes' ? '✓' : ''}</td>
                    <td className="border border-slate-300 p-1.5 text-center font-bold">{s.formB.staffChecks[idx] === 'No' ? '✓' : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs">
              I have verified the above Information. As MRI has a very strong magnetic field that may be hazardous to individuals entering the MR room if they have certain metallic, electronic, magnetic, or mechanical implants, devices or object, it has been ensured that all metallic objects are removed before entering into MRI.
            </p>
            <div className="border border-slate-300 bg-slate-50 p-3 space-y-1 text-xs">
              <p className="font-bold">MRI Patient Declaration &amp; Voluntary Consent</p>
              <p>
                I <span className="font-semibold">{s.signer.signerName || s.demographics.name}</span> hereby declare that the{' '}
                <span className="font-semibold">{s.formB.procedure || 'MRI'}</span> MRI scan for{' '}
                <span className="font-semibold">{s.demographics.name}</span> (UHID: {s.demographics.uhid}) has been explained to me in a language I understand. I have disclosed any pacemaker, metal implant, surgical clips, cochlear implant, or other electronic device, as well as pregnancy, kidney disease, liver disease, asthma, epilepsy, allergies, claustrophobia, or previous reactions to MRI contrast. I understand that jewellery, watches, and all metallic objects must be removed before entering the MRI room, that the scan takes approximately 45 minutes to 1 hour with loud knocking sounds (for which ear protection will be provided), and that gadolinium contrast—if required—carries mild or rarely serious allergic reaction risks. Undergoing MRI is voluntary, I have the right to withdraw consent before the examination, and I sign willingly to undergo this procedure.
              </p>
              {s.signer.surrogateConsentReason && (
                <p>
                  <span className="font-semibold">Reason for taking surrogate consent:</span>{' '}
                  {s.signer.surrogateConsentReason}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4 text-xs pt-2">
              <div className="p-2.5 border border-slate-400 space-y-1">
                <p className="font-bold">
                  {s.eSignature?.method === 'technician_submit'
                    ? 'Submission Status'
                    : 'Signature of Patient / Parent / Legal Guardian'}
                </p>
                {s.eSignature?.method === 'technician_submit' ? (
                  <p className="text-slate-700">
                    Submitted directly by Technician ({s.formB.verifiedByTechnician || s.eSignature.signerName}) on {s.eSignature.signedAtDisplay}. Patient hand-over not required.
                  </p>
                ) : (
                  <>
                    <p>Signed by {s.eSignature?.signerName} on {s.eSignature?.signedAtDisplay}</p>
                    {s.eSignature && (
                      <p className="text-[11px] text-slate-600">
                        Method: {formatESignMethodLabel(s.eSignature.method)}
                        {s.eSignature.biometricRefId ? ` (${s.eSignature.biometricRefId})` : ''}
                      </p>
                    )}
                    {s.eSignature?.signatureSkipped ? (
                      <p className="text-[11px] text-slate-600 italic">
                        Tablet Pen signature skipped (Patient unable to sign)
                      </p>
                    ) : (
                      s.eSignature?.signatureDataUrl && (
                        <img
                          src={s.eSignature.signatureDataUrl}
                          alt="Patient tablet pen signature"
                          className="h-12 border border-slate-200 bg-slate-50"
                        />
                      )
                    )}
                  </>
                )}
              </div>
              <div className="p-2.5 border border-slate-400 space-y-1">
                <p className="font-bold">Verified By: Technician Name &amp; Tablet Pen Signature</p>
                <p>{s.formB.verifiedByTechnician || '-'}</p>
                {s.formB.technicianSignatureDataUrl && (
                  <img
                    src={s.formB.technicianSignatureDataUrl}
                    alt="Technician tablet pen signature"
                    className="h-12 border border-slate-200 bg-slate-50"
                  />
                )}
                <p>Date &amp; Time: {s.formB.verifiedDateTime ? formatDateTimeDDMMYYYY(s.formB.verifiedDateTime) : '-'}</p>
              </div>
            </div>
          </>
        )}

        {formId === 'C' && (
          <>
            <div className="text-center border-b border-slate-300 pb-3">
              <div className="font-bold tracking-wider">DEPARTMENT OF RADIOLOGY AND IMAGING SCIENCES</div>
              <div className="font-bold text-base">CONSENT FOR ANESTHESIA / ANALGESIA / SEDATION (CONSCIOUS SEDATION FORM)</div>
            </div>
            <div className="grid grid-cols-3 gap-2 border border-slate-300 p-3 text-xs">
              <div>Date: {s.formC.date}</div>
              <div>Name: {s.demographics.name}</div>
              <div>Age / Sex: {s.demographics.age} / {s.demographics.sex}</div>
              <div>Weight: {s.demographics.weight}</div>
              <div>UHID: {s.demographics.uhid}</div>
              <div>Phone no.: {s.demographics.contactNo}</div>
              <div>Referred Doctor: {s.formC.referredDoctor || '-'}</div>
              <div>Referred Hospital: {s.formC.referredHospitalName || '-'}</div>
              <div>Study Name: {s.formC.studyName || '-'}</div>
            </div>
            <p><span className="font-semibold">Relevant clinical history:</span> {s.formC.relevantClinicalHistory || '-'}</p>
            <p>
              Here by consent for self / above mentioned patient for the ADMINISTRATION OF ANAESTHESIA/SEDATION by the anesthesiologist as deemed appropriate for the proposed procedure. I have been explained in detail about the risks and complication associated with administration of anesthesia like headache, post-operative nausea, drug reaction, irregular heart beat and possible death. I have also been explained all the various options and alternatives.
            </p>
            <p>I solemnly affirm that all the above have been read over and explained to me in the language I understand.</p>
            <p>I certify that this consent is given by me in my full sense and on my own free will.</p>
            <p>
              Authorization of patient: I acknowledge that I have an opportunity to discuss the procedure, as stated above with my anesthetists or his/her designees, and I hereby consent to the use of the anesthesia discussed.
            </p>
            {s.signer.surrogateConsentReason && (
              <p><span className="font-semibold">Reason for taking surrogate consent:</span> {s.signer.surrogateConsentReason}</p>
            )}
            <div className="grid grid-cols-2 gap-4 text-xs pt-2">
              <div className="p-2.5 border border-slate-400 space-y-1">
                <p className="font-bold">{s.signer.isSurrogate ? 'Patient attendant sign (Parent / Legal Guardian)' : 'Patient Signature'}</p>
                <p>Signed by {s.eSignature?.signerName} on {s.eSignature?.signedAtDisplay}</p>
                {s.eSignature && (
                  <p className="text-[11px] text-slate-600">
                    Method: {formatESignMethodLabel(s.eSignature.method)}
                  </p>
                )}
                {s.eSignature?.signatureSkipped ? (
                  <p className="text-[11px] text-slate-600 italic">
                    Tablet Pen signature skipped (Patient unable to sign)
                  </p>
                ) : (
                  s.eSignature?.signatureDataUrl && (
                    <img
                      src={s.eSignature.signatureDataUrl}
                      alt="Patient tablet pen signature"
                      className="h-12 border border-slate-200 bg-slate-50"
                    />
                  )
                )}
                <p>Relationship: {s.signer.isSurrogate ? s.signer.guardianRelationship : 'Self'}</p>
                <p>Witness: {s.formC.witnessName || '-'}</p>
                {s.formC.witnessSignatureDataUrl && (
                  <img
                    src={s.formC.witnessSignatureDataUrl}
                    alt="Witness tablet pen signature"
                    className="h-10 border border-slate-200 bg-slate-50"
                  />
                )}
              </div>
              <div className="p-2.5 border border-slate-400 space-y-1.5">
                <p className="font-bold">Doctor&apos;s Note &amp; Signature</p>
                <p>Note: {s.formC.doctorNote || 'None'}</p>
                {s.formC.doctorSignatureDataUrl ? (
                  <img
                    src={s.formC.doctorSignatureDataUrl}
                    alt="Doctor tablet pen signature"
                    className="h-12 border border-slate-200 bg-slate-50"
                  />
                ) : (
                  <p className="text-slate-500">Doctor Signature: -</p>
                )}
                <p>Date &amp; Time: {s.formC.doctorDateTime ? formatDateTimeDDMMYYYY(s.formC.doctorDateTime) : '-'}</p>
              </div>
            </div>
          </>
        )}

        <div className="border-t border-slate-300 pt-2 text-xs text-slate-600 flex justify-between">
          <span>
            {s.eSignature?.method === 'technician_submit'
              ? 'Technician Verified MRI Safety Checklist (No patient hand-over)'
              : `Animated video explanation in ${footerLang}`}
          </span>
          <span>Legal Master (English) · v{s.version}</span>
        </div>
      </div>
    );
  };

  return (
    <main className="max-w-6xl mx-auto px-6 py-6 space-y-6 pb-14">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigateTo('dashboard', null)}
            className="min-h-[56px] px-4 inline-flex items-center gap-2 bg-white border border-slate-300 rounded-lg text-slate-800 font-medium"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            Dashboard
          </button>
          <div>
            <div className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-blue-700" aria-hidden="true" />
              <h1 className="text-2xl font-bold text-slate-900">
                Signed Consent Outputs ({activeSession.demographics.name} · v{activeSession.version})
              </h1>
            </div>
            <p className="text-sm text-slate-600 mt-0.5">
              {activeSession.eSignature?.method === 'technician_submit'
                ? `Submitted by Technician ${activeSession.eSignature.signerName} on ${activeSession.eSignature.signedAtDisplay} · MRI Safety Checklist`
                : `Signed by ${activeSession.eSignature?.signerName} on ${activeSession.eSignature?.signedAtDisplay}${activeSession.eSignature ? ` · ${formatESignMethodLabel(activeSession.eSignature.method)}` : ''} · Video explanation in ${langEnglish}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => createNewVersion(activeSession.id)}
            className="min-h-[56px] px-5 bg-white border-2 border-blue-700 text-blue-700 hover:bg-blue-50 rounded-lg text-sm font-semibold inline-flex items-center gap-2"
          >
            <Edit3 className="w-4 h-4" aria-hidden="true" />
            Edit &amp; Create v{activeSession.version + 1}
          </button>
        </div>
      </div>

      {emailSuccessMsg && (
        <div role="status" className="p-4 bg-blue-50 border border-blue-300 rounded-xl text-blue-900 font-medium flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-blue-700 shrink-0" aria-hidden="true" />
          <span>{emailSuccessMsg}</span>
        </div>
      )}

      {/* One PDF Card Per Form */}
      <div className="space-y-4">
        {activeSession.selectedForms.map((fid) => {
          const title =
            fid === 'A'
              ? 'Form A · Consent for Contrast Procedure (CT / X-Ray)'
              : fid === 'B'
                ? 'Form B · MRI Safety Checklist'
                : 'Form C · Consent for Anesthesia / Analgesia / Sedation';
          return (
            <div
              key={fid}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <h2 className="text-lg font-bold text-slate-900">{title}</h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  A4 Legal Master (English) · Version v{activeSession.version} · Locked
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPreviewForm({ formId: fid })}
                  className="min-h-[56px] px-4 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg text-sm font-semibold text-slate-800 inline-flex items-center gap-2"
                >
                  <Eye className="w-4 h-4" aria-hidden="true" />
                  Preview
                </button>
                <button
                  type="button"
                  onClick={() => downloadFormPdf(activeSession, fid)}
                  className="min-h-[56px] px-4 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-sm font-semibold inline-flex items-center gap-2"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => printFormPdf(activeSession, fid)}
                  className="min-h-[56px] px-4 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg text-sm font-semibold text-slate-800 inline-flex items-center gap-2"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmailModalForm(fid);
                    setEmailAddress('');
                  }}
                  className="min-h-[56px] px-4 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg text-sm font-semibold text-slate-800 inline-flex items-center gap-2"
                >
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  Send by email (simulated)
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Archived Read-Only Versions */}
      {activeSession.previousVersions.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Previous Archived Versions (Read-Only)</h2>
          <div className="space-y-3">
            {activeSession.previousVersions.map((snap) => (
              <div
                key={snap.version}
                className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-4"
              >
                <div className="text-sm">
                  <span className="font-bold text-slate-900">Version v{snap.version}</span> · Signed by{' '}
                  {snap.eSignature.signerName} on {snap.eSignature.signedAtDisplay} · Archived{' '}
                  {formatDateTimeDDMMYYYY(snap.archivedAt)}
                </div>
                <div className="flex items-center gap-2">
                  {snap.selectedForms.map((fid) => (
                    <button
                      key={fid}
                      type="button"
                      onClick={() => setPreviewForm({ formId: fid, snapshot: snap })}
                      className="min-h-[56px] px-4 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700"
                    >
                      Preview v{snap.version} Form {fid}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Paper Layout Preview Modal */}
      {previewForm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Paper Layout Preview"
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-6"
        >
          <div className="bg-slate-100 rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <h2 className="font-bold text-slate-900">
                A4 Legal Master Preview · Form {previewForm.formId} (v
                {previewForm.snapshot?.version || activeSession.version})
              </h2>
              <button
                type="button"
                onClick={() => setPreviewForm(null)}
                aria-label="Close preview"
                className="min-h-[56px] min-w-[56px] flex items-center justify-center border border-slate-300 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              {renderPaperMasterPreview(previewForm.formId, previewForm.snapshot)}
            </div>
          </div>
        </div>
      )}

      {/* Simulated Email Modal */}
      {emailModalForm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="email-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-6"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-7 space-y-5">
            <div className="flex items-center justify-between">
              <h2 id="email-modal-title" className="text-xl font-bold text-slate-900">
                Send Form {emailModalForm} by Email (Simulated)
              </h2>
              <button
                type="button"
                onClick={() => setEmailModalForm(null)}
                aria-label="Close email dialog"
                className="min-h-[56px] min-w-[56px] flex items-center justify-center border border-slate-200 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSendEmail} className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="sim-email" className="block text-sm font-semibold text-slate-700">
                    Recipient Email Address
                  </label>
                  <button
                    type="button"
                    data-testid="fill-demo-email"
                    onClick={() => setEmailAddress(DEMO_EMAIL_RECIPIENT)}
                    className="min-h-[36px] px-3 bg-blue-50 hover:bg-blue-100 border border-blue-300 text-blue-800 font-semibold text-xs rounded-lg"
                  >
                    Fill Demo Email
                  </button>
                </div>
                <input
                  id="sim-email"
                  type="email"
                  value={emailAddress}
                  onChange={(e) => setEmailAddress(e.target.value)}
                  placeholder="patient@example.com"
                  className="w-full min-h-[56px] px-4 border border-slate-300 rounded-lg"
                  required
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEmailModalForm(null)}
                  className="min-h-[56px] px-5 border border-slate-300 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[56px] px-6 bg-blue-700 text-white font-semibold rounded-lg"
                >
                  Send Simulated Email
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
