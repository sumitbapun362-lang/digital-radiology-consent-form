export type LanguageCode = 'en' | 'hi' | 'or' | 'te' | 'ta' | 'bn' | 'kn' | 'ml' | 'mr' | 'pa' | 'as' | 'gu';

export type FormId = 'A' | 'B' | 'C';

export type SessionStatus =
  | 'Draft'
  | 'Awaiting patient'
  | 'Awaiting doctor review'
  | 'Pending'
  | 'Rejected'
  | 'Signed';

export type SexOption = 'Male' | 'Female' | 'Other';

export type GuardianRelationship = 'Parent' | 'Legal Guardian';

export type YesNoAnswer = 'Yes' | 'No' | '';

export type DoctorReviewDecision =
  | 'Cleared to proceed'
  | 'Not cleared'
  | 'Needs further evaluation';

export type ESignMethod = 'mobile_otp' | 'biometric' | 'technician_submit';

export type ZoomLevel = 100 | 125 | 150 | 200;

export interface PatientDemographics {
  uhid: string;
  billNo: string;
  name: string;
  age: number | '';
  sex: SexOption | '';
  weight: string;
  contactNo: string;
  serumCreatinine: string;
  heightCm?: string;
}

export interface SignerInfo {
  isSurrogate: boolean;
  unableToSign: boolean;
  unableToSignReason: string;
  signerName: string;
  guardianRelationship: GuardianRelationship | '';
  guardianMobile: string;
  surrogateConsentReason: string;
}

export interface FormAData {
  relevantClinicalHistory: string;
  previousRadiologicalScans: string;
  examinationRequested: string;
  refByDoctor: string;
  relationPrefix: 'S/o' | 'D/o' | 'W/o';
  relativeName: string;
  address: string;
  investigationName: string;
  contrastMediumName: string;
  pregnancyPossibility: 'Yes' | 'No' | 'Not applicable' | '';
  drugAllergies: YesNoAnswer;
  drugAllergiesSpecify: string;
  fastingStatus: YesNoAnswer;
  fastingDuration: '4 hours' | '6 hours' | '';
  witness1Name: string;
  witness1SignatureDataUrl?: string;
  witness1Timestamp: string;
  witness2Name: string;
  witness2SignatureDataUrl?: string;
  witness2Timestamp: string;
  natureOfRelation: string;
  doctorNote: string;
  doctorSignatureDataUrl?: string;
  doctorDateTime: string;
}

export const MRI_IMPLANT_ITEMS = [
  'Pacemaker',
  'Pacing Wires/defibrillator',
  'Brain aneurysm clip',
  'Cochlear Implant',
  'Artificial heart valve',
  'Neurostimulator / Biostimulator',
  'IVC filter',
  'Any type of intravascular coils, filters or stents',
  'Swan-Ganz catheter',
  'Vascular clips or wires',
  'Brain shunt tube',
  'Metal pin, plates, rods, screws, prosthesis',
  'Ocular (eye) prosthesis',
  'Stapes (ear) implant',
  'Any other form of implant Hearing Aid',
  'Dentures, braces (including magnetically activates dentures)',
  'Transdermal (skin) patches eg. Nicotine patches',
  'Shrapnel or bullet wounds',
  'Wig, toupee, hairpiece',
] as const;

export const MRI_CLINICAL_QUESTIONS = [
  'Do you have an implanted pain relief pump ?',
  'Do you have asthma ?',
  'Do you have anaemia ?',
  'Do you have kidney disease ?',
  'Have you ever had an angiogram ?',
  'Have you had any operations in the last six (6) weeks ?',
] as const;

export const MRI_INITIAL_ITEMS = [
  'Requisition form for MRI received',
  'Procedure to be done with contrast',
  'Patients has been explained about the MRI procedure & consent taken',
] as const;

export const MRI_STAFF_ITEMS = [
  'Patient shifted to MRI compatible stretcher required in all cases.',
  'Patient is received with any external metallic or partially metallic devices (e.g. oxygen cylinders / ecg leads etc.)',
  'Instructions given to patient to remove all metallic / semi metallic items such as pen / jewelry / hair pins / hearing aid etc.',
  'Complete screening of patient done with metal detector.',
  'All metal/semi metallic items received with patient or found during screening to be remove.',
  'Complete screening of all persons entering the MRI suite done (Doctors/ Nurses/ HK / Pt. relatives)',
] as const;

export const MRI_BLOCKING_STAFF_INDICES = [2, 3, 4, 5] as const;

export interface FormBData {
  procedure: string;
  initialChecks: Record<number, YesNoAnswer>;
  implantChecks: Record<number, YesNoAnswer>;
  clinicalQuestions: Record<number, YesNoAnswer>;
  staffChecks: Record<number, YesNoAnswer>;
  verifiedByTechnician: string;
  technicianSignatureDataUrl?: string;
  verifiedDateTime: string;
}

export interface FormCData {
  date: string;
  referredDoctor: string;
  referredHospitalName: string;
  studyName: string;
  relevantClinicalHistory: string;
  witnessName: string;
  witnessSignatureDataUrl?: string;
  doctorNote: string;
  doctorSignatureDataUrl?: string;
  doctorDateTime: string;
}

export interface RedAlert {
  id: string;
  formId: FormId | 'Demographics';
  question: string;
  answer: string;
  reason: string;
}

export interface RedAlertConfig {
  creatinineThresholdMgDl: number;
  egfrThresholdMlMin: number;
  flagEgfr: boolean;
  flagImplants: boolean;
  flagPainReliefPump: boolean;
  flagPregnancy: boolean;
  flagDrugAllergies: boolean;
  flagKidneyDisease: boolean;
  flagAsthma: boolean;
  flagOperationLast6Weeks: boolean;
}

export interface DoctorReview {
  reviewerName: string;
  decision: DoctorReviewDecision | '';
  comments: string;
  timestamp: string;
  alertSnapshotIds: string[];
}

export interface ExplanationCaptureData {
  language: LanguageCode;
  explainerName?: string;
  capturedAt: string;
}

export interface PatientFormAckState {
  videoCompleted: boolean;
  acks: boolean[];
}

export interface ESignatureRecord {
  method: ESignMethod;
  signerName: string;
  aadhaarLast4?: string;
  mobileMasked?: string;
  biometricModality?: 'Fingerprint';
  biometricRefId?: string;
  signatureDataUrl?: string;
  signatureSkipped?: boolean;
  signatureSkipReason?: string;
  signedAtIso: string;
  signedAtDisplay: string;
}

export interface EmailLogEntry {
  id: string;
  formId: FormId;
  recipientEmail: string;
  sentAt: string;
  sentBy: string;
}

export interface SessionVersionSnapshot {
  version: number;
  archivedAt: string;
  archivedBy: string;
  selectedForms: FormId[];
  demographics: PatientDemographics;
  signer: SignerInfo;
  formA: FormAData;
  formB: FormBData;
  formC: FormCData;
  explanation: ExplanationCaptureData;
  patientLanguage: LanguageCode;
  eSignature: ESignatureRecord;
}

export interface ConsentSession {
  id: string;
  version: number;
  previousVersions: SessionVersionSnapshot[];
  createdAt: string;
  updatedAt: string;
  status: SessionStatus;
  selectedForms: FormId[];
  demographics: PatientDemographics;
  signer: SignerInfo;
  formA: FormAData;
  formB: FormBData;
  formC: FormCData;
  doctorReview: DoctorReview;
  explanation: ExplanationCaptureData;
  patientLanguage: LanguageCode;
  patientProgress: Record<FormId, PatientFormAckState>;
  eSignature: ESignatureRecord | null;
  emailLogs: EmailLogEntry[];
}

export interface MockHisPatient {
  uhid: string;
  billNo: string;
  name: string;
  age: number;
  sex: SexOption;
  weight: string;
  contactNo: string;
  serumCreatinine: string;
  defaultUnableToSign?: boolean;
  defaultUnableReason?: string;
  note: string;
}

export type SignUpApprovalStatus =
  | 'Pending approval'
  | 'Approved'
  | 'Rejected'
  | 'Revoked';

export interface StaffSignUpRequest {
  id: string;
  employeeId: string;
  name: string;
  designation: string;
  password: string;
  createdAt: string;
  status: SignUpApprovalStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewComment?: string;
}

export interface StaffAccount {
  id: string;
  employeeId: string;
  name: string;
  designation: string;
  password: string;
  role: 'Staff';
  status: 'Active' | 'Revoked';
  source: 'Pre-existing' | 'Approved Sign-Up';
  revokedAt?: string;
  revokedBy?: string;
  revokeReason?: string;
}

export interface AuthenticatedStaffUser {
  employeeId: string;
  name: string;
  designation: string;
  role: 'Staff' | 'Admin';
}
