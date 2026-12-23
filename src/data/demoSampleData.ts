import {
  DoctorReviewDecision,
  FormAData,
  FormBData,
  FormCData,
  GuardianRelationship,
  MRI_CLINICAL_QUESTIONS,
  MRI_IMPLANT_ITEMS,
  MRI_STAFF_ITEMS,
  PatientDemographics,
} from '../types/consent';
import { formatDateDDMMYYYY } from '../utils/rules';

const FALLBACK_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

let cachedSignaturePng: string | null = null;

/**
 * Generates a realistic handwritten stylus signature rendered as a PNG data URL
 * so it displays in TabletPenPad previews AND embeds cleanly in exported jsPDF A4 PDFs.
 */
export function generateDemoPenSignatureDataUrl(): string {
  if (cachedSignaturePng) return cachedSignaturePng;
  if (typeof document === 'undefined') {
    return FALLBACK_PNG_DATA_URL;
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 180;
    const ctx = canvas.getContext('2d');
    if (!ctx) return FALLBACK_PNG_DATA_URL;

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(48, 124);
    ctx.bezierCurveTo(72, 40, 118, 38, 140, 108);
    ctx.bezierCurveTo(158, 148, 198, 52, 236, 98);
    ctx.bezierCurveTo(268, 134, 302, 64, 356, 96);
    ctx.bezierCurveTo(404, 124, 464, 72, 542, 88);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(96, 136);
    ctx.quadraticCurveTo(280, 118, 520, 126);
    ctx.stroke();

    cachedSignaturePng = canvas.toDataURL('image/png');
    return cachedSignaturePng;
  } catch {
    return FALLBACK_PNG_DATA_URL;
  }
}

export const DEMO_SIGNIN_CREDENTIALS = {
  username: 'staff',
  password: '1234',
} as const;

export const DEMO_ADMIN_CREDENTIALS = {
  username: 'admin',
  password: '1234',
} as const;

export const DEMO_SIGNUP_STAFF = {
  employeeId: 'EMP-204',
  name: 'Dr. Rohan Deshmukh',
  designation: 'Senior Radiologist',
  password: '1234',
  confirmPassword: '1234',
} as const;

export const DEMO_ADULT_PATIENT: PatientDemographics = {
  uhid: 'UHID-1001',
  billNo: 'BL-2026-4410',
  name: 'Rajesh Kumar',
  age: 45,
  sex: 'Male',
  weight: '74 kg',
  contactNo: '9876543210',
  serumCreatinine: '1.1',
  heightCm: '172',
};

export const DEMO_PEDIATRIC_HEIGHT_CM = '130';

export const DEMO_GUARDIAN_DATA: {
  guardianName: string;
  guardianRelationship: GuardianRelationship;
  guardianMobile: string;
  unableToSignReason: string;
} = {
  guardianName: 'Meena Patel',
  guardianRelationship: 'Parent',
  guardianMobile: '9822334455',
  unableToSignReason: 'Severe hand tremor / unable to hold tablet stylus',
};

export function buildDemoFormAData(
  demographics: PatientDemographics,
  existingNatureOfRelation: string = 'Self',
  nowIso: string = new Date().toISOString()
): { demographics: PatientDemographics; formA: FormAData } {
  const sig = generateDemoPenSignatureDataUrl();
  const nextAge =
    demographics.age === '' || Number.isNaN(Number(demographics.age)) ? 45 : demographics.age;
  const nextSex = demographics.sex || 'Male';
  const scrNum = parseFloat(demographics.serumCreatinine);
  const nextScr =
    demographics.serumCreatinine.trim() && !Number.isNaN(scrNum) && scrNum > 0
      ? demographics.serumCreatinine
      : '1.0';
  const isMinor = typeof nextAge === 'number' && nextAge < 18;

  const filledDemographics: PatientDemographics = {
    uhid: demographics.uhid.trim() || 'UHID-1001',
    billNo: demographics.billNo.trim() || 'BL-2026-4410',
    name: demographics.name.trim() || 'Rajesh Kumar',
    age: nextAge,
    sex: nextSex,
    weight: demographics.weight.trim() || '70 kg',
    contactNo: demographics.contactNo.trim() || '9876543210',
    serumCreatinine: nextScr,
    heightCm:
      demographics.heightCm?.trim() || (isMinor ? DEMO_PEDIATRIC_HEIGHT_CM : ''),
  };

  const formA: FormAData = {
    relevantClinicalHistory:
      'Suspected ureteric colic with right flank pain; contrast CT requested for evaluation.',
    previousRadiologicalScans: 'Ultrasound KUB (Nov 2026)',
    examinationRequested: 'CECT Abdomen & Pelvis',
    refByDoctor: 'Dr. R. Subramanian',
    relationPrefix: nextSex === 'Female' ? 'D/o' : 'S/o',
    relativeName: 'Mohan Kumar',
    address: '42 MG Road, Indiranagar, Bengaluru',
    investigationName: 'CECT Abdomen & Pelvis',
    contrastMediumName: 'Iohexol 350 mgI/mL (Non-ionic IV Contrast)',
    pregnancyPossibility: nextSex === 'Male' ? 'Not applicable' : 'No',
    drugAllergies: 'No',
    drugAllergiesSpecify: '',
    fastingStatus: 'Yes',
    fastingDuration: '4 hours',
    witness1Name: '',
    witness1SignatureDataUrl: '',
    witness1Timestamp: '',
    witness2Name: '',
    witness2SignatureDataUrl: '',
    witness2Timestamp: '',
    natureOfRelation: existingNatureOfRelation || 'Self',
    doctorNote: 'Pre-scan oral hydration advised; renal function checked prior to contrast.',
    doctorSignatureDataUrl: sig,
    doctorDateTime: nowIso,
  };

  return { demographics: filledDemographics, formA };
}

export function buildDemoFormBData(nowIso: string = new Date().toISOString()): FormBData {
  const sig = generateDemoPenSignatureDataUrl();
  const initialChecks: Record<number, 'Yes' | 'No' | ''> = { 0: 'Yes', 1: 'Yes', 2: 'Yes' };
  const implantChecks: Record<number, 'Yes' | 'No' | ''> = {};
  MRI_IMPLANT_ITEMS.forEach((_, idx) => {
    implantChecks[idx] = 'No';
  });
  const clinicalQuestions: Record<number, 'Yes' | 'No' | ''> = {};
  MRI_CLINICAL_QUESTIONS.forEach((_, idx) => {
    clinicalQuestions[idx] = 'No';
  });
  const staffChecks: Record<number, 'Yes' | 'No' | ''> = {};
  MRI_STAFF_ITEMS.forEach((_, idx) => {
    staffChecks[idx] = idx === 1 ? 'No' : 'Yes';
  });

  return {
    procedure: 'MRI Brain (Plain & Contrast)',
    initialChecks,
    implantChecks,
    clinicalQuestions,
    staffChecks,
    verifiedByTechnician: 'Arjun Menon (Senior MRI Technologist)',
    technicianSignatureDataUrl: sig,
    verifiedDateTime: nowIso,
  };
}

export function buildDemoFormCData(
  existingDate: string = '',
  nowIso: string = new Date().toISOString()
): FormCData {
  const sig = generateDemoPenSignatureDataUrl();
  return {
    date: existingDate || formatDateDDMMYYYY(nowIso),
    referredDoctor: 'Dr. S. Kulkarni',
    referredHospitalName: 'City Specialty Hospital',
    studyName: 'MRI Brain under Conscious Sedation',
    relevantClinicalHistory:
      'Evaluation of headache with severe claustrophobia; monitored conscious sedation requested.',
    witnessName: '',
    witnessSignatureDataUrl: '',
    doctorNote:
      'Patient assessed (ASA II, 6h fasting confirmed); cleared for monitored conscious sedation.',
    doctorSignatureDataUrl: sig,
    doctorDateTime: nowIso,
  };
}

export const DEMO_DOCTOR_REVIEW: {
  reviewerName: string;
  decision: DoctorReviewDecision;
  comments: string;
} = {
  reviewerName: 'Dr. Anand Mehta, MD Radiodiagnosis',
  decision: 'Cleared to proceed',
  comments:
    'Reviewed renal parameters and safety screening responses; cleared to proceed under standard precaution protocol.',
};

export const DEMO_OTP_DIGITS = ['1', '2', '3', '4', '5', '6'];
export const DEMO_EMAIL_RECIPIENT = 'patient.demo@hospital-consent.example';
export const DEMO_ADMIN_REVOKE_REASON = 'Transferred to external imaging unit';
export const DEMO_ADMIN_REVIEW_NOTE = 'Verified hospital employee ID and department credentials';
