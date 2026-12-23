import {
  AuthenticatedStaffUser,
  ConsentSession,
  ESignMethod,
  FormAData,
  FormBData,
  FormCData,
  FormId,
  MRI_BLOCKING_STAFF_INDICES,
  MRI_CLINICAL_QUESTIONS,
  MRI_IMPLANT_ITEMS,
  MRI_STAFF_ITEMS,
  PatientDemographics,
  RedAlert,
  RedAlertConfig,
  SessionStatus,
  SessionVersionSnapshot,
  SignerInfo,
  StaffAccount,
  StaffSignUpRequest,
} from '../types/consent';

export const DEFAULT_RED_ALERT_CONFIG: RedAlertConfig = {
  creatinineThresholdMgDl: 1.5,
  egfrThresholdMlMin: 60,
  flagEgfr: true,
  flagImplants: true,
  flagPainReliefPump: true,
  flagPregnancy: true,
  flagDrugAllergies: true,
  flagKidneyDisease: true,
  flagAsthma: true,
  flagOperationLast6Weeks: true,
};

export const DEMO_OTP = '123456';
export const STAFF_USERNAME = 'staff';
export const STAFF_PASSWORD_PIN = '1234';
export const ADMIN_USERNAME = 'admin';
export const ADMIN_PASSWORD_PIN = '1234';

export function formatDateTimeDDMMYYYY(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}-${mm}-${yyyy} ${hh}:${min}`;
}

export function formatDateDDMMYYYY(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export function determineSignerRules(
  age: number | '',
  unableToSign: boolean,
  unableToSignReason: string,
  patientName: string,
  guardianName: string
): {
  requiresGuardian: boolean;
  effectiveSignerName: string;
  surrogateConsentReason: string;
  validationError: string | null;
} {
  const numericAge = typeof age === 'number' ? age : Number(age);
  const isMinor = !Number.isNaN(numericAge) && age !== '' && numericAge < 18;
  const requiresGuardian = isMinor || unableToSign;

  let surrogateReason = '';
  if (unableToSign && unableToSignReason.trim()) {
    surrogateReason = unableToSignReason.trim();
    if (isMinor) {
      surrogateReason = `Patient is a minor (${numericAge} yrs); ${surrogateReason}`;
    }
  } else if (isMinor) {
    surrogateReason = `Patient is a minor (${numericAge} years, under 18)`;
  }

  let validationError: string | null = null;
  if (unableToSign && !unableToSignReason.trim()) {
    validationError = 'Reason is mandatory when patient is unable to sign.';
  } else if (requiresGuardian && !guardianName.trim()) {
    validationError = 'Parent or Legal Guardian full name is required.';
  }

  return {
    requiresGuardian,
    effectiveSignerName: requiresGuardian ? guardianName.trim() : patientName.trim(),
    surrogateConsentReason: surrogateReason,
    validationError,
  };
}

export interface EgfrResult {
  value: number;
  rounded: number;
  formulaName: 'CKD-EPI 2021 (Race-Free)' | 'Bedside Schwartz (Pediatric)';
  isPediatric: boolean;
  needsHeightForPediatric?: boolean;
  femaleEquivalent?: number;
  maleEquivalent?: number;
}

/**
 * Regulatory-standard eGFR calculator:
 * - Adults (>= 18 yrs): CKD-EPI 2021 Creatinine (Race-Free) equation (NKF/ASN/KDIGO/ACR).
 * - Pediatric (< 18 yrs): Bedside Schwartz (2009) equation = 0.413 * heightCm / SCr.
 */
export function calculateEgfr(params: {
  serumCreatinine: string;
  age: number | '';
  sex: PatientDemographics['sex'];
  heightCm?: string;
}): EgfrResult | null {
  const scr = parseFloat(params.serumCreatinine);
  if (Number.isNaN(scr) || scr <= 0) return null;

  const ageNum = typeof params.age === 'number' ? params.age : Number(params.age);
  if (params.age === '' || Number.isNaN(ageNum) || ageNum < 0) return null;

  if (ageNum < 18) {
    const height = parseFloat(params.heightCm || '');
    if (Number.isNaN(height) || height <= 0) {
      return {
        value: 0,
        rounded: 0,
        formulaName: 'Bedside Schwartz (Pediatric)',
        isPediatric: true,
        needsHeightForPediatric: true,
      };
    }
    const egfr = (0.413 * height) / scr;
    return {
      value: egfr,
      rounded: Math.round(egfr),
      formulaName: 'Bedside Schwartz (Pediatric)',
      isPediatric: true,
      needsHeightForPediatric: false,
    };
  }

  if (!params.sex) return null;

  const computeCkdEpi2021 = (isFemale: boolean): number => {
    const kappa = isFemale ? 0.7 : 0.9;
    const alpha = isFemale ? -0.241 : -0.302;
    const sexFactor = isFemale ? 1.012 : 1.0;
    const ratio = scr / kappa;
    return (
      142 *
      Math.pow(Math.min(ratio, 1), alpha) *
      Math.pow(Math.max(ratio, 1), -1.2) *
      Math.pow(0.9938, ageNum) *
      sexFactor
    );
  };

  if (params.sex === 'Other') {
    const maleVal = computeCkdEpi2021(false);
    const femaleVal = computeCkdEpi2021(true);
    return {
      value: maleVal,
      rounded: Math.round(maleVal),
      formulaName: 'CKD-EPI 2021 (Race-Free)',
      isPediatric: false,
      femaleEquivalent: Math.round(femaleVal),
      maleEquivalent: Math.round(maleVal),
    };
  }

  const egfr = computeCkdEpi2021(params.sex === 'Female');
  return {
    value: egfr,
    rounded: Math.round(egfr),
    formulaName: 'CKD-EPI 2021 (Race-Free)',
    isPediatric: false,
  };
}

export function validateFormADemographics(demographics: PatientDemographics): string[] {
  const missing: string[] = [];
  if (!demographics.uhid.trim()) missing.push('UHID No.');
  if (!demographics.name.trim()) missing.push("Patient's Name");
  if (demographics.age === '' || Number.isNaN(Number(demographics.age))) {
    missing.push('Age');
  }
  if (!demographics.sex) missing.push('Sex');
  if (!demographics.weight.trim()) missing.push('Weight');
  if (!demographics.contactNo.trim()) missing.push('Contact No.');
  const scr = parseFloat(demographics.serumCreatinine);
  if (!demographics.serumCreatinine.trim() || Number.isNaN(scr) || scr <= 0) {
    missing.push('Serum Creatinine (valid positive mg/dL)');
  }
  return missing;
}

export function getFormAMissingFields(
  session: Pick<ConsentSession, 'demographics' | 'formA'>
): string[] {
  const missing = validateFormADemographics(session.demographics);
  const { formA, demographics } = session;

  if (!formA.relevantClinicalHistory.trim()) missing.push('Relevant Clinical History');
  if (!formA.examinationRequested.trim()) missing.push('Examination Requested');
  if (!formA.refByDoctor.trim()) missing.push('Ref. by Doctor');

  if (!formA.relationPrefix) missing.push('Relation (S/o | D/o | W/o)');
  if (!formA.relativeName.trim()) missing.push("Declaration Relative's Name");
  if (!formA.address.trim()) missing.push('Declaration Address');
  if (!formA.investigationName.trim()) missing.push('Declaration Investigation Name');
  if (!formA.contrastMediumName.trim()) missing.push('Declaration Contrast Medium Name');

  if (demographics.sex !== 'Male' && !formA.pregnancyPossibility) {
    missing.push('Safety Screening Q1 (Pregnancy possibility)');
  }
  if (!formA.drugAllergies) {
    missing.push('Safety Screening Q2 (Drug allergies)');
  }
  if (!formA.fastingStatus) {
    missing.push('Safety Screening Q3 (Fasting completed)');
  } else if (formA.fastingStatus === 'Yes' && !formA.fastingDuration) {
    missing.push('Safety Screening Q3 (Fasting duration: 4 hours or 6 hours)');
  }

  return missing;
}

export function evaluateRedAlerts(
  session: Pick<ConsentSession, 'selectedForms' | 'demographics' | 'formA' | 'formB'>,
  config: RedAlertConfig = DEFAULT_RED_ALERT_CONFIG
): RedAlert[] {
  const alerts: RedAlert[] = [];

  const creat = parseFloat(session.demographics.serumCreatinine);
  if (!Number.isNaN(creat) && creat > config.creatinineThresholdMgDl) {
    alerts.push({
      id: 'alert-creatinine',
      formId: 'Demographics',
      question: `Serum Creatinine (${creat.toFixed(2)} mg/dL)`,
      answer: `${creat} mg/dL (> ${config.creatinineThresholdMgDl} mg/dL)`,
      reason: 'Elevated creatinine increases risk of contrast-induced nephropathy; radiologist clearance required.',
    });
  }

  if (config.flagEgfr) {
    const egfr = calculateEgfr({
      serumCreatinine: session.demographics.serumCreatinine,
      age: session.demographics.age,
      sex: session.demographics.sex,
      heightCm: session.demographics.heightCm,
    });
    if (egfr && !egfr.needsHeightForPediatric && egfr.value < config.egfrThresholdMlMin) {
      alerts.push({
        id: 'alert-egfr',
        formId: 'Demographics',
        question: `eGFR (${egfr.value.toFixed(1)} mL/min/1.73 m²)`,
        answer: `${egfr.value.toFixed(1)} mL/min/1.73 m² (< ${config.egfrThresholdMlMin})`,
        reason: `eGFR below ${config.egfrThresholdMlMin} mL/min/1.73 m² requires Doctor / Radiologist clinical review before proceeding.`,
      });
    }
  }

  if (session.selectedForms.includes('A')) {
    if (config.flagPregnancy && session.formA.pregnancyPossibility === 'Yes') {
      alerts.push({
        id: 'alert-formA-pregnancy',
        formId: 'A',
        question: 'Is there any possibility that you might be pregnant?',
        answer: 'Yes',
        reason: 'Ionizing radiation and contrast media carry fetal risk; radiologist justification required.',
      });
    }
    if (config.flagDrugAllergies && session.formA.drugAllergies === 'Yes') {
      const detail = session.formA.drugAllergiesSpecify.trim();
      alerts.push({
        id: 'alert-formA-allergy',
        formId: 'A',
        question: 'Any drug allergies?',
        answer: detail ? `Yes (${detail})` : 'Yes',
        reason: 'Prior drug allergy raises risk of severe contrast hypersensitivity reaction.',
      });
    }
  }

  if (session.selectedForms.includes('B')) {
    if (config.flagImplants) {
      MRI_IMPLANT_ITEMS.forEach((item, idx) => {
        if (session.formB.implantChecks[idx] === 'Yes') {
          alerts.push({
            id: `alert-formB-implant-${idx}`,
            formId: 'B',
            question: item,
            answer: 'Yes',
            reason: 'Metallic, electronic, or magnetic implant/object poses projectile, heating, or malfunction hazard in MRI.',
          });
        }
      });
    }

    if (config.flagPainReliefPump && session.formB.clinicalQuestions[0] === 'Yes') {
      alerts.push({
        id: 'alert-formB-pump',
        formId: 'B',
        question: MRI_CLINICAL_QUESTIONS[0],
        answer: 'Yes',
        reason: 'Implanted pain relief pump may malfunction or cause thermal injury inside the MRI magnetic field.',
      });
    }

    if (config.flagAsthma && session.formB.clinicalQuestions[1] === 'Yes') {
      alerts.push({
        id: 'alert-formB-asthma',
        formId: 'B',
        question: MRI_CLINICAL_QUESTIONS[1],
        answer: 'Yes',
        reason: 'Asthma increases risk of bronchospasm during contrast administration or anxiety inside scanner.',
      });
    }

    if (config.flagKidneyDisease && session.formB.clinicalQuestions[3] === 'Yes') {
      alerts.push({
        id: 'alert-formB-kidney',
        formId: 'B',
        question: MRI_CLINICAL_QUESTIONS[3],
        answer: 'Yes',
        reason: 'Kidney disease increases risk of gadolinium-associated nephrogenic systemic fibrosis.',
      });
    }

    if (config.flagOperationLast6Weeks && session.formB.clinicalQuestions[5] === 'Yes') {
      alerts.push({
        id: 'alert-formB-recent-op',
        formId: 'B',
        question: MRI_CLINICAL_QUESTIONS[5],
        answer: 'Yes',
        reason: 'Recent surgery (< 6 weeks) may involve unhealed surgical clips or fragile sutures.',
      });
    }
  }

  return alerts;
}

export function evaluateFormBCompletionBlocks(formB: FormBData): string[] {
  const blocks: string[] = [];
  for (const idx of MRI_BLOCKING_STAFF_INDICES) {
    if (formB.staffChecks[idx] === 'No') {
      blocks.push(`Cannot complete Form B: "${MRI_STAFF_ITEMS[idx]}" is marked No.`);
    }
  }
  return blocks;
}

export function getFormBMissingFields(formB: FormBData): string[] {
  const missing: string[] = [];
  if (!formB.procedure.trim()) {
    missing.push('Procedure');
  }
  const initialComplete = [0, 1, 2].every(
    (i) => formB.initialChecks[i] === 'Yes' || formB.initialChecks[i] === 'No'
  );
  if (!initialComplete) {
    missing.push('Preliminary Checklist (items 1–3)');
  }
  const implantsComplete = MRI_IMPLANT_ITEMS.every(
    (_, i) => formB.implantChecks[i] === 'Yes' || formB.implantChecks[i] === 'No'
  );
  if (!implantsComplete) {
    missing.push('Implant & Device Screening');
  }
  const clinicalComplete = MRI_CLINICAL_QUESTIONS.every(
    (_, i) => formB.clinicalQuestions[i] === 'Yes' || formB.clinicalQuestions[i] === 'No'
  );
  if (!clinicalComplete) {
    missing.push('Clinical Safety Questions');
  }
  const staffComplete = MRI_STAFF_ITEMS.every(
    (_, i) => formB.staffChecks[i] === 'Yes' || formB.staffChecks[i] === 'No'
  );
  if (!staffComplete) {
    missing.push('MRI Suite & Metal Screening (Staff Items)');
  }
  if (!formB.verifiedByTechnician.trim()) {
    missing.push('Verified By: Technician Name');
  }
  if (!formB.technicianSignatureDataUrl) {
    missing.push('Technician Signature (Tablet Pen)');
  }
  return missing;
}

export function isFormBStaffChecklistComplete(formB: FormBData): boolean {
  return (
    getFormBMissingFields(formB).length === 0 &&
    evaluateFormBCompletionBlocks(formB).length === 0
  );
}

export function getFormCMissingFields(formC: FormCData): string[] {
  const missing: string[] = [];
  if (!formC.doctorNote.trim()) {
    missing.push("Doctor's Note");
  }
  return missing;
}

export function canSubmitFormBChecklist(
  session: ConsentSession,
  config: RedAlertConfig = DEFAULT_RED_ALERT_CONFIG
): { allowed: boolean; reason: string | null } {
  if (!session.selectedForms.includes('B')) {
    return { allowed: false, reason: 'Session does not use Form B (MRI Safety Checklist).' };
  }

  const blocks = evaluateFormBCompletionBlocks(session.formB);
  if (blocks.length > 0) {
    return { allowed: false, reason: blocks[0] };
  }

  const missingFormB = getFormBMissingFields(session.formB);
  if (missingFormB.length > 0) {
    return {
      allowed: false,
      reason: `Complete compulsory Form B fields first: ${missingFormB.join(', ')}.`,
    };
  }

  if (session.doctorReview.decision === 'Not cleared') {
    return {
      allowed: false,
      reason: 'Form rejected by Doctor/Radiologist: Not cleared to proceed.',
    };
  }
  if (session.doctorReview.decision === 'Needs further evaluation') {
    return {
      allowed: false,
      reason: 'Form is Pending: Needs further evaluation by Doctor/Radiologist before proceeding.',
    };
  }

  const alerts = evaluateRedAlerts(session, config);
  if (alerts.length > 0) {
    const alertsChanged =
      alerts.some((a) => !session.doctorReview.alertSnapshotIds.includes(a.id)) ||
      !session.doctorReview.decision;

    if (alertsChanged || session.doctorReview.decision !== 'Cleared to proceed') {
      return {
        allowed: false,
        reason: 'Red alert present. Doctor/Radiologist clearance is required before proceeding.',
      };
    }
  }

  return { allowed: true, reason: null };
}

export function canHandToPatient(
  session: ConsentSession,
  config: RedAlertConfig = DEFAULT_RED_ALERT_CONFIG
): { allowed: boolean; reason: string | null } {
  if (session.selectedForms.length === 0) {
    return { allowed: false, reason: 'Select one consent form.' };
  }
  if (session.selectedForms.length > 1) {
    return { allowed: false, reason: 'Only one consent form can be selected per session.' };
  }

  if (session.selectedForms.includes('B')) {
    const blocks = evaluateFormBCompletionBlocks(session.formB);
    if (blocks.length > 0) {
      return { allowed: false, reason: blocks[0] };
    }
    const missingFormB = getFormBMissingFields(session.formB);
    if (missingFormB.length > 0) {
      return {
        allowed: false,
        reason: `Complete compulsory Form B fields first: ${missingFormB.join(', ')}.`,
      };
    }
  }

  if (session.selectedForms.includes('A')) {
    const missingFormA = getFormAMissingFields(session);
    if (missingFormA.length > 0) {
      return {
        allowed: false,
        reason: `Complete compulsory Form A fields first: ${missingFormA.join(', ')}.`,
      };
    }
  }

  if (session.selectedForms.includes('C')) {
    const missingFormC = getFormCMissingFields(session.formC);
    if (missingFormC.length > 0) {
      return {
        allowed: false,
        reason: `Complete compulsory Form C fields first: ${missingFormC.join(', ')}.`,
      };
    }
  }

  if (session.doctorReview.decision === 'Not cleared') {
    return {
      allowed: false,
      reason: 'Form rejected by Doctor/Radiologist: Not cleared to proceed.',
    };
  }
  if (session.doctorReview.decision === 'Needs further evaluation') {
    return {
      allowed: false,
      reason: 'Form is Pending: Needs further evaluation by Doctor/Radiologist before proceeding.',
    };
  }

  const alerts = evaluateRedAlerts(session, config);
  if (alerts.length > 0) {
    const alertsChanged =
      alerts.some((a) => !session.doctorReview.alertSnapshotIds.includes(a.id)) ||
      !session.doctorReview.decision;

    if (alertsChanged || session.doctorReview.decision !== 'Cleared to proceed') {
      return {
        allowed: false,
        reason: 'Red alert present. Doctor/Radiologist clearance is required before patient hand-over.',
      };
    }
  }

  return { allowed: true, reason: null };
}

export function computeSessionStatus(
  session: ConsentSession,
  config: RedAlertConfig = DEFAULT_RED_ALERT_CONFIG
): SessionStatus {
  if (session.eSignature) {
    return 'Signed';
  }
  if (session.doctorReview.decision === 'Not cleared') {
    return 'Rejected';
  }
  if (session.doctorReview.decision === 'Needs further evaluation') {
    return 'Pending';
  }
  const alerts = evaluateRedAlerts(session, config);
  if (alerts.length > 0) {
    const allReviewed =
      session.doctorReview.decision === 'Cleared to proceed' &&
      alerts.every((a) => session.doctorReview.alertSnapshotIds.includes(a.id));
    if (!allReviewed) {
      return 'Awaiting doctor review';
    }
  }
  if (session.explanation.capturedAt) {
    return 'Awaiting patient';
  }
  return 'Draft';
}

export function maskAadhaarLast4(rawInput: string): {
  digits: string;
  isValid: boolean;
  last4: string;
  maskedDisplay: string;
} {
  const digits = rawInput.replace(/\D/g, '').slice(0, 12);
  const isValid = digits.length === 12;
  const last4 = digits.slice(-4);
  const maskedDisplay = isValid ? `XXXX-XXXX-${last4}` : '';
  return { digits, isValid, last4, maskedDisplay };
}

export function maskMobileLast4(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return 'XXXXXX';
  return `XXXXXX${digits.slice(-4)}`;
}

export function createNewVersionFromSigned(
  session: ConsentSession,
  actor: string,
  nowIso: string = new Date().toISOString()
): ConsentSession {
  if (!session.eSignature) {
    return session;
  }

  const snapshot: SessionVersionSnapshot = {
    version: session.version,
    archivedAt: nowIso,
    archivedBy: actor,
    selectedForms: [...session.selectedForms],
    demographics: { ...session.demographics },
    signer: { ...session.signer },
    formA: { ...session.formA },
    formB: {
      ...session.formB,
      initialChecks: { ...session.formB.initialChecks },
      implantChecks: { ...session.formB.implantChecks },
      clinicalQuestions: { ...session.formB.clinicalQuestions },
      staffChecks: { ...session.formB.staffChecks },
    },
    formC: { ...session.formC },
    explanation: { ...session.explanation },
    patientLanguage: session.patientLanguage,
    eSignature: { ...session.eSignature },
  };

  const nextVersion = session.version + 1;

  return {
    ...session,
    version: nextVersion,
    previousVersions: [...session.previousVersions, snapshot],
    updatedAt: nowIso,
    status: 'Draft',
    eSignature: null,
    patientProgress: {
      A: { videoCompleted: false, acks: [false, false, false] },
      B: { videoCompleted: false, acks: [false, false, false] },
      C: { videoCompleted: false, acks: [false, false, false] },
    },
  };
}

export function createEmptyFormA(demographics?: PatientDemographics): FormAData {
  return {
    relevantClinicalHistory: '',
    previousRadiologicalScans: '',
    examinationRequested: '',
    refByDoctor: '',
    relationPrefix: 'S/o',
    relativeName: '',
    address: '',
    investigationName: 'CECT Scan',
    contrastMediumName: 'Iohexol (Non-ionic IV Contrast)',
    pregnancyPossibility: demographics?.sex === 'Male' ? 'Not applicable' : '',
    drugAllergies: 'No',
    drugAllergiesSpecify: '',
    fastingStatus: '',
    fastingDuration: '',
    witness1Name: '',
    witness1SignatureDataUrl: '',
    witness1Timestamp: '',
    witness2Name: '',
    witness2SignatureDataUrl: '',
    witness2Timestamp: '',
    natureOfRelation: 'Self',
    doctorNote: '',
    doctorSignatureDataUrl: '',
    doctorDateTime: '',
  };
}

export function createEmptyFormB(): FormBData {
  const initialChecks: Record<number, 'Yes' | 'No' | ''> = { 0: '', 1: '', 2: '' };
  const implantChecks: Record<number, 'Yes' | 'No' | ''> = {};
  MRI_IMPLANT_ITEMS.forEach((_, idx) => {
    implantChecks[idx] = '';
  });
  const clinicalQuestions: Record<number, 'Yes' | 'No' | ''> = {};
  MRI_CLINICAL_QUESTIONS.forEach((_, idx) => {
    clinicalQuestions[idx] = '';
  });
  const staffChecks: Record<number, 'Yes' | 'No' | ''> = {};
  MRI_STAFF_ITEMS.forEach((_, idx) => {
    staffChecks[idx] = '';
  });

  return {
    procedure: '',
    initialChecks,
    implantChecks,
    clinicalQuestions,
    staffChecks,
    verifiedByTechnician: '',
    technicianSignatureDataUrl: '',
    verifiedDateTime: '',
  };
}

export function createEmptyFormC(nowIso: string = new Date().toISOString()): FormCData {
  return {
    date: formatDateDDMMYYYY(nowIso),
    referredDoctor: '',
    referredHospitalName: '',
    studyName: '',
    relevantClinicalHistory: '',
    witnessName: '',
    witnessSignatureDataUrl: '',
    doctorNote: '',
    doctorSignatureDataUrl: '',
    doctorDateTime: '',
  };
}

export function createBlankSigner(age: number | '' = '', patientName = ''): SignerInfo {
  const isMinor = typeof age === 'number' && age < 18;
  return {
    isSurrogate: isMinor,
    unableToSign: false,
    unableToSignReason: '',
    signerName: isMinor ? '' : patientName,
    guardianRelationship: isMinor ? 'Parent' : '',
    guardianMobile: '',
    surrogateConsentReason: isMinor ? `Patient is a minor (${age} years, under 18)` : '',
  };
}

export function resolveEffectiveFormsList(forms: FormId[]): FormId[] {
  const order: FormId[] = ['A', 'B', 'C'];
  const ordered = order.filter((f) => forms.includes(f));
  return ordered.length > 0 ? [ordered[0]] : [];
}

export function formatESignMethodLabel(method: ESignMethod): string {
  if (method === 'technician_submit') return 'MRI Safety Checklist · Technician Verified';
  if (method === 'mobile_otp') return 'Mobile OTP + Tablet Pen';
  if (method === 'biometric') return 'Biometric Authentication + Tablet Pen';
  return 'Mobile OTP + Tablet Pen';
}

export function generateMockBiometricRefId(
  _modality: 'Fingerprint' = 'Fingerprint',
  nowIso: string = new Date().toISOString()
): string {
  const suffix = nowIso.replace(/\D/g, '').slice(-6);
  return `BIO-FP-${suffix}`;
}

export function validateStaffSignUp(input: {
  employeeId: string;
  name: string;
  designation: string;
  password: string;
  confirmPassword: string;
  existingEmployeeIds?: string[];
}): string | null {
  const empId = input.employeeId.trim();
  const name = input.name.trim();
  const designation = input.designation.trim();

  if (!empId) return 'Employee ID is required.';
  if (!name) return 'Name is required.';
  if (!designation) return 'Designation is required.';
  if (!input.password) return 'Password is required.';
  if (input.password.length < 4) return 'Password must be at least 4 characters.';
  if (input.password !== input.confirmPassword) {
    return 'Password and Confirm Password do not match.';
  }
  if (
    input.existingEmployeeIds?.some(
      (id) => id.trim().toLowerCase() === empId.toLowerCase()
    )
  ) {
    return `An approval request for Employee ID "${empId}" has already been submitted.`;
  }
  return null;
}

export function reviewSignUpRequest(
  requests: StaffSignUpRequest[],
  requestId: string,
  decision: 'Approved' | 'Rejected',
  reviewedBy: string,
  reviewComment = '',
  nowIso: string = new Date().toISOString()
): StaffSignUpRequest[] {
  return requests.map((req) =>
    req.id === requestId
      ? {
          ...req,
          status: decision,
          reviewedBy: reviewedBy.trim() || 'Department Admin',
          reviewedAt: nowIso,
          reviewComment: reviewComment.trim(),
        }
      : req
  );
}

export function applyAdminApprovalDecision(
  requests: StaffSignUpRequest[],
  accounts: StaffAccount[],
  requestId: string,
  decision: 'Approved' | 'Rejected',
  reviewedBy: string,
  reviewComment = '',
  nowIso: string = new Date().toISOString()
): { requests: StaffSignUpRequest[]; accounts: StaffAccount[] } {
  const nextRequests = reviewSignUpRequest(
    requests,
    requestId,
    decision,
    reviewedBy,
    reviewComment,
    nowIso
  );

  const target = requests.find((r) => r.id === requestId);
  if (!target) {
    return { requests: nextRequests, accounts };
  }

  if (decision === 'Approved') {
    const existingIdx = accounts.findIndex(
      (a) => a.employeeId.trim().toLowerCase() === target.employeeId.trim().toLowerCase()
    );
    const approvedAccount: StaffAccount = {
      id: `staff-req-${target.id}`,
      employeeId: target.employeeId,
      name: target.name,
      designation: target.designation,
      password: target.password,
      role: 'Staff',
      status: 'Active',
      source: 'Approved Sign-Up',
    };
    const nextAccounts =
      existingIdx >= 0
        ? accounts.map((a, idx) => (idx === existingIdx ? approvedAccount : a))
        : [approvedAccount, ...accounts];
    return { requests: nextRequests, accounts: nextAccounts };
  }

  // If rejected, remove from active directory if present
  const nextAccounts = accounts.filter(
    (a) => a.employeeId.trim().toLowerCase() !== target.employeeId.trim().toLowerCase()
  );
  return { requests: nextRequests, accounts: nextAccounts };
}

export function toggleStaffAccountRevocation(
  accounts: StaffAccount[],
  requests: StaffSignUpRequest[],
  accountId: string,
  nextStatus: 'Active' | 'Revoked',
  actorName: string,
  reason = '',
  nowIso: string = new Date().toISOString()
): { accounts: StaffAccount[]; requests: StaffSignUpRequest[] } {
  const target = accounts.find((a) => a.id === accountId);
  const nextAccounts = accounts.map((acct) =>
    acct.id === accountId
      ? {
          ...acct,
          status: nextStatus,
          revokedAt: nextStatus === 'Revoked' ? nowIso : undefined,
          revokedBy: nextStatus === 'Revoked' ? actorName : undefined,
          revokeReason: nextStatus === 'Revoked' ? reason.trim() : undefined,
        }
      : acct
  );

  const nextRequests = target
    ? requests.map((req) =>
        req.employeeId.trim().toLowerCase() === target.employeeId.trim().toLowerCase()
          ? {
              ...req,
              status: nextStatus === 'Revoked' ? ('Revoked' as const) : ('Approved' as const),
              reviewedBy: actorName,
              reviewedAt: nowIso,
              reviewComment:
                nextStatus === 'Revoked' ? reason.trim() || req.reviewComment : req.reviewComment,
            }
          : req
      )
    : requests;

  return { accounts: nextAccounts, requests: nextRequests };
}

export function authenticateAdminUser(
  username: string,
  password: string
): { ok: true; user: AuthenticatedStaffUser } | { ok: false; error: string } {
  const normalized = username.trim().toLowerCase();
  if (normalized === ADMIN_USERNAME && password === ADMIN_PASSWORD_PIN) {
    return {
      ok: true,
      user: {
        employeeId: ADMIN_USERNAME,
        name: 'Department Admin',
        designation: 'Administrator',
        role: 'Admin',
      },
    };
  }
  return {
    ok: false,
    error: 'Invalid Admin credentials. Use Admin username "admin" and PIN "1234".',
  };
}

export function authenticateStaffUser(
  username: string,
  password: string,
  signUpRequests: StaffSignUpRequest[],
  staffAccounts: StaffAccount[] = []
): { ok: true; user: AuthenticatedStaffUser } | { ok: false; error: string } {
  const normalized = username.trim().toLowerCase();

  if (normalized === ADMIN_USERNAME && password === ADMIN_PASSWORD_PIN) {
    return {
      ok: true,
      user: {
        employeeId: ADMIN_USERNAME,
        name: 'Department Admin',
        designation: 'Administrator',
        role: 'Admin',
      },
    };
  }

  const matchedAccount = staffAccounts.find(
    (acct) => acct.employeeId.trim().toLowerCase() === normalized
  );
  if (matchedAccount && matchedAccount.password === password) {
    if (matchedAccount.status === 'Active') {
      return {
        ok: true,
        user: {
          employeeId: matchedAccount.employeeId,
          name: matchedAccount.name,
          designation: matchedAccount.designation,
          role: 'Staff',
        },
      };
    }
    return {
      ok: false,
      error: `Access denied: Your account access has been revoked by Admin.${
        matchedAccount.revokeReason ? ` Reason: ${matchedAccount.revokeReason}` : ''
      }`,
    };
  }

  // Fallback for default 'staff' only when staffAccounts directory is not supplied
  const hasStaffInDirectory = staffAccounts.some(
    (a) => a.employeeId.trim().toLowerCase() === STAFF_USERNAME
  );
  if (!hasStaffInDirectory && normalized === STAFF_USERNAME && password === STAFF_PASSWORD_PIN) {
    return {
      ok: true,
      user: {
        employeeId: STAFF_USERNAME,
        name: 'Radiology Staff',
        designation: 'Staff',
        role: 'Staff',
      },
    };
  }

  const matched = signUpRequests.find(
    (req) => req.employeeId.trim().toLowerCase() === normalized
  );
  if (matched && matched.password === password) {
    if (matched.status === 'Approved') {
      return {
        ok: true,
        user: {
          employeeId: matched.employeeId,
          name: matched.name,
          designation: matched.designation,
          role: 'Staff',
        },
      };
    }
    if (matched.status === 'Pending approval') {
      return {
        ok: false,
        error: 'Account pending Admin approval. You can log in after an Admin approves your request.',
      };
    }
    if (matched.status === 'Revoked') {
      return {
        ok: false,
        error: `Access denied: Your account access has been revoked by Admin.${
          matched.reviewComment ? ` Reason: ${matched.reviewComment}` : ''
        }`,
      };
    }
    return {
      ok: false,
      error: `Access denied: Your account request was rejected by Admin.${
        matched.reviewComment ? ` Reason: ${matched.reviewComment}` : ''
      }`,
    };
  }

  return {
    ok: false,
    error: 'Invalid credentials. Use staff / 1234, or an active Employee ID.',
  };
}
