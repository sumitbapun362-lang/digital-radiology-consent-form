import {
  ConsentSession,
  MockHisPatient,
  MRI_IMPLANT_ITEMS,
  MRI_STAFF_ITEMS,
  StaffAccount,
} from '../types/consent';
import { createEmptyFormA, createEmptyFormB, createEmptyFormC } from '../utils/rules';

export function createInitialStaffAccounts(): StaffAccount[] {
  return [
    {
      id: 'staff-0',
      employeeId: 'staff',
      name: 'Radiology Console Staff',
      designation: 'Radiology Staff (Default)',
      password: '1234',
      role: 'Staff',
      status: 'Active',
      source: 'Pre-existing',
    },
    {
      id: 'staff-1',
      employeeId: 'EMP-101',
      name: 'Dr. Ananya Sen',
      designation: 'Consultant Radiologist',
      password: '1234',
      role: 'Staff',
      status: 'Active',
      source: 'Pre-existing',
    },
    {
      id: 'staff-2',
      employeeId: 'EMP-102',
      name: 'Arjun Menon',
      designation: 'Senior MRI Technologist',
      password: '1234',
      role: 'Staff',
      status: 'Active',
      source: 'Pre-existing',
    },
    {
      id: 'staff-3',
      employeeId: 'EMP-103',
      name: 'Kavita Nair',
      designation: 'Radiology Staff Nurse',
      password: '1234',
      role: 'Staff',
      status: 'Active',
      source: 'Pre-existing',
    },
    {
      id: 'staff-4',
      employeeId: 'EMP-104',
      name: 'Dr. Vikram Patel',
      designation: 'Radiologist',
      password: '1234',
      role: 'Staff',
      status: 'Active',
      source: 'Pre-existing',
    },
  ];
}

export const MOCK_HIS_PATIENTS: MockHisPatient[] = [
  {
    uhid: 'UHID-1001',
    billNo: 'BL-2026-4410',
    name: 'Rajesh Kumar',
    age: 45,
    sex: 'Male',
    weight: '74 kg',
    contactNo: '9876543210',
    serumCreatinine: '1.1',
    note: 'Adult male · Normal renal function',
  },
  {
    uhid: 'UHID-1002',
    billNo: 'BL-2026-4411',
    name: 'Priya Sharma',
    age: 29,
    sex: 'Female',
    weight: '58 kg',
    contactNo: '9811223344',
    serumCreatinine: '0.8',
    note: 'Adult female (29 yrs) · Pregnancy screening applicable',
  },
  {
    uhid: 'UHID-1003',
    billNo: 'BL-2026-4412',
    name: 'Aarav Patel',
    age: 9,
    sex: 'Male',
    weight: '28 kg',
    contactNo: '9822334455',
    serumCreatinine: '0.6',
    note: '9-year-old child · Parent / Legal Guardian signature mandatory',
  },
  {
    uhid: 'UHID-1004',
    billNo: 'BL-2026-4413',
    name: 'Narayana Rao',
    age: 78,
    sex: 'Male',
    weight: '64 kg',
    contactNo: '9844556677',
    serumCreatinine: '1.7',
    defaultUnableToSign: true,
    defaultUnableReason: 'Severe hand tremor and post-stroke cognitive impairment',
    note: 'Elderly adult unable to sign · Surrogate guardian & elevated creatinine (1.7 mg/dL)',
  },
];

const MOCK_PEN_SIGNATURE_DATA_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="220" height="60" viewBox="0 0 220 60"><path d="M14 42 C 30 14, 46 14, 54 36 C 62 48, 76 18, 92 34 C 106 46, 128 22, 152 32 C 170 40, 186 24, 206 30" fill="none" stroke="#0F172A" stroke-width="2.6" stroke-linecap="round"/></svg>'
  );

function buildCompleteNoFormB(procedure: string, technician: string, ts: string) {
  const b = createEmptyFormB();
  b.procedure = procedure;
  b.initialChecks = { 0: 'Yes', 1: 'Yes', 2: 'Yes' };
  MRI_IMPLANT_ITEMS.forEach((_, idx) => {
    b.implantChecks[idx] = 'No';
  });
  [0, 1, 2, 3, 4, 5].forEach((idx) => {
    b.clinicalQuestions[idx] = 'No';
  });
  MRI_STAFF_ITEMS.forEach((_, idx) => {
    b.staffChecks[idx] = idx === 1 ? 'No' : 'Yes';
  });
  b.verifiedByTechnician = technician;
  b.technicianSignatureDataUrl = MOCK_PEN_SIGNATURE_DATA_URL;
  b.verifiedDateTime = ts;
  return b;
}

export function createInitialSeedSessions(): ConsentSession[] {
  // 1. Rajesh Kumar - Signed (Form A)
  const s1FormA = createEmptyFormA({
    uhid: 'UHID-1001',
    billNo: 'BL-2026-4410',
    name: 'Rajesh Kumar',
    age: 45,
    sex: 'Male',
    weight: '74 kg',
    contactNo: '9876543210',
    serumCreatinine: '1.1',
  });
  s1FormA.relevantClinicalHistory = 'Chronic lower back pain with radiculopathy';
  s1FormA.previousRadiologicalScans = 'Lumbar Spine X-Ray (Jan 2026)';
  s1FormA.examinationRequested = 'CECT Abdomen & Pelvis';
  s1FormA.refByDoctor = 'Dr. R. Subramanian';
  s1FormA.relationPrefix = 'S/o';
  s1FormA.relativeName = 'Mohan Kumar';
  s1FormA.address = '42 MG Road, Indiranagar, Bengaluru';
  s1FormA.investigationName = 'CECT Abdomen & Pelvis';
  s1FormA.contrastMediumName = 'Iohexol 350 mgI/mL';
  s1FormA.fastingStatus = 'Yes';
  s1FormA.fastingDuration = '4 hours';
  s1FormA.witness1Name = 'S. Venkat';
  s1FormA.witness1SignatureDataUrl = MOCK_PEN_SIGNATURE_DATA_URL;
  s1FormA.witness1Timestamp = '2026-12-07T08:15:00.000Z';
  s1FormA.witness2Name = 'K. Nair';
  s1FormA.witness2SignatureDataUrl = MOCK_PEN_SIGNATURE_DATA_URL;
  s1FormA.witness2Timestamp = '2026-12-07T08:16:00.000Z';
  s1FormA.natureOfRelation = 'Self';
  s1FormA.doctorNote = 'Hydration protocol advised prior to contrast administration.';
  s1FormA.doctorSignatureDataUrl = MOCK_PEN_SIGNATURE_DATA_URL;
  s1FormA.doctorDateTime = '2026-12-07T08:18:00.000Z';

  const s1: ConsentSession = {
    id: 'sess-1001',
    version: 1,
    previousVersions: [],
    createdAt: '2026-12-07T08:05:00.000Z',
    updatedAt: '2026-12-07T08:30:00.000Z',
    status: 'Signed',
    selectedForms: ['A'],
    demographics: {
      uhid: 'UHID-1001',
      billNo: 'BL-2026-4410',
      name: 'Rajesh Kumar',
      age: 45,
      sex: 'Male',
      weight: '74 kg',
      contactNo: '9876543210',
      serumCreatinine: '1.1',
    },
    signer: {
      isSurrogate: false,
      unableToSign: false,
      unableToSignReason: '',
      signerName: 'Rajesh Kumar',
      guardianRelationship: '',
      guardianMobile: '',
      surrogateConsentReason: '',
    },
    formA: s1FormA,
    formB: buildCompleteNoFormB('MRI Lumbar Spine with Contrast', 'Arjun Menon (RT)', '2026-12-07T08:14:00.000Z'),
    formC: createEmptyFormC('2026-12-07T08:05:00.000Z'),
    doctorReview: {
      reviewerName: '',
      decision: '',
      comments: '',
      timestamp: '',
      alertSnapshotIds: [],
    },
    explanation: {
      language: 'en',
      explainerName: 'Nurse Kavita Nair',
      capturedAt: '2026-12-07T08:20:00.000Z',
    },
    patientLanguage: 'en',
    patientProgress: {
      A: { videoCompleted: true, acks: [true, true, true] },
      B: { videoCompleted: true, acks: [true, true, true] },
      C: { videoCompleted: false, acks: [false, false, false] },
    },
    eSignature: {
      method: 'mobile_otp',
      signerName: 'Rajesh Kumar',
      mobileMasked: 'XXXXXX3210',
      signatureDataUrl: MOCK_PEN_SIGNATURE_DATA_URL,
      signedAtIso: '2026-12-07T08:30:00.000Z',
      signedAtDisplay: '07-12-2026 08:30',
    },
    emailLogs: [],
  };

  // 2. Priya Sharma - Awaiting doctor review (Form A, Drug allergy Yes)
  const s2FormA = createEmptyFormA({
    uhid: 'UHID-1002',
    billNo: 'BL-2026-4411',
    name: 'Priya Sharma',
    age: 29,
    sex: 'Female',
    weight: '58 kg',
    contactNo: '9811223344',
    serumCreatinine: '0.8',
  });
  s2FormA.relevantClinicalHistory = 'Persistent migraine, rule out sinusitis';
  s2FormA.examinationRequested = 'CECT Paranasal Sinuses';
  s2FormA.refByDoctor = 'Dr. Meera Iyer';
  s2FormA.relationPrefix = 'D/o';
  s2FormA.relativeName = 'Ramesh Sharma';
  s2FormA.address = '18 Park Street, Bhubaneswar';
  s2FormA.pregnancyPossibility = 'No';
  s2FormA.drugAllergies = 'Yes';
  s2FormA.drugAllergiesSpecify = 'Sulfa drugs (rash)';
  s2FormA.fastingStatus = 'Yes';
  s2FormA.fastingDuration = '4 hours';
  s2FormA.witness1Name = 'P. Das';
  s2FormA.witness1SignatureDataUrl = MOCK_PEN_SIGNATURE_DATA_URL;
  s2FormA.witness1Timestamp = '2026-12-07T08:42:00.000Z';
  s2FormA.witness2Name = 'M. Mohanty';
  s2FormA.witness2SignatureDataUrl = MOCK_PEN_SIGNATURE_DATA_URL;
  s2FormA.witness2Timestamp = '2026-12-07T08:43:00.000Z';
  s2FormA.natureOfRelation = 'Self';
  s2FormA.doctorNote = 'Monitor for sulfa cross-reactivity; standby antihistamine.';
  s2FormA.doctorSignatureDataUrl = MOCK_PEN_SIGNATURE_DATA_URL;
  s2FormA.doctorDateTime = '2026-12-07T08:44:00.000Z';

  const s2: ConsentSession = {
    id: 'sess-1002',
    version: 1,
    previousVersions: [],
    createdAt: '2026-12-07T08:35:00.000Z',
    updatedAt: '2026-12-07T08:45:00.000Z',
    status: 'Awaiting doctor review',
    selectedForms: ['A'],
    demographics: {
      uhid: 'UHID-1002',
      billNo: 'BL-2026-4411',
      name: 'Priya Sharma',
      age: 29,
      sex: 'Female',
      weight: '58 kg',
      contactNo: '9811223344',
      serumCreatinine: '0.8',
    },
    signer: {
      isSurrogate: false,
      unableToSign: false,
      unableToSignReason: '',
      signerName: 'Priya Sharma',
      guardianRelationship: '',
      guardianMobile: '',
      surrogateConsentReason: '',
    },
    formA: s2FormA,
    formB: createEmptyFormB(),
    formC: createEmptyFormC('2026-12-07T08:35:00.000Z'),
    doctorReview: {
      reviewerName: '',
      decision: '',
      comments: '',
      timestamp: '',
      alertSnapshotIds: [],
    },
    explanation: {
      language: 'hi',
      explainerName: 'Nurse Sunita Verma',
      capturedAt: '',
    },
    patientLanguage: 'hi',
    patientProgress: {
      A: { videoCompleted: false, acks: [false, false, false] },
      B: { videoCompleted: false, acks: [false, false, false] },
      C: { videoCompleted: false, acks: [false, false, false] },
    },
    eSignature: null,
    emailLogs: [],
  };

  // 3. Aarav Patel (9-year-old child) - Awaiting patient (Form C Conscious Sedation)
  const s3FormC = createEmptyFormC('2026-12-07T08:50:00.000Z');
  s3FormC.referredDoctor = 'Dr. S. Kulkarni';
  s3FormC.referredHospitalName = 'City Pediatric Care';
  s3FormC.studyName = 'MRI Brain under Conscious Sedation';
  s3FormC.relevantClinicalHistory = 'Febrile seizures evaluation; requires sedation to lie still.';
  s3FormC.witnessName = 'R. Joshi';
  s3FormC.witnessSignatureDataUrl = MOCK_PEN_SIGNATURE_DATA_URL;
  s3FormC.doctorNote = 'Pediatric weight-based sedation protocol cleared.';
  s3FormC.doctorSignatureDataUrl = MOCK_PEN_SIGNATURE_DATA_URL;
  s3FormC.doctorDateTime = '2026-12-07T08:56:00.000Z';

  const s3: ConsentSession = {
    id: 'sess-1003',
    version: 1,
    previousVersions: [],
    createdAt: '2026-12-07T08:50:00.000Z',
    updatedAt: '2026-12-07T09:00:00.000Z',
    status: 'Awaiting patient',
    selectedForms: ['C'],
    demographics: {
      uhid: 'UHID-1003',
      billNo: 'BL-2026-4412',
      name: 'Aarav Patel',
      age: 9,
      sex: 'Male',
      weight: '28 kg',
      contactNo: '9822334455',
      serumCreatinine: '0.6',
    },
    signer: {
      isSurrogate: true,
      unableToSign: false,
      unableToSignReason: '',
      signerName: 'Meena Patel',
      guardianRelationship: 'Parent',
      guardianMobile: '9822334455',
      surrogateConsentReason: 'Patient is a minor (9 years, under 18)',
    },
    formA: createEmptyFormA({
      uhid: 'UHID-1003',
      billNo: 'BL-2026-4412',
      name: 'Aarav Patel',
      age: 9,
      sex: 'Male',
      weight: '28 kg',
      contactNo: '9822334455',
      serumCreatinine: '0.6',
    }),
    formB: buildCompleteNoFormB('MRI Brain (Paediatric)', 'Arjun Menon (RT)', '2026-12-07T08:55:00.000Z'),
    formC: s3FormC,
    doctorReview: {
      reviewerName: '',
      decision: '',
      comments: '',
      timestamp: '',
      alertSnapshotIds: [],
    },
    explanation: {
      language: 'en',
      explainerName: 'Dr. N. Deshmukh',
      capturedAt: '2026-12-07T09:00:00.000Z',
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

  // 4. Narayana Rao (Elderly adult unable to sign) - Draft
  const s4FormA = createEmptyFormA({
    uhid: 'UHID-1004',
    billNo: 'BL-2026-4413',
    name: 'Narayana Rao',
    age: 78,
    sex: 'Male',
    weight: '64 kg',
    contactNo: '9844556677',
    serumCreatinine: '1.7',
  });
  s4FormA.relevantClinicalHistory = 'Acute ischemic stroke workup; post-stroke tremor';
  s4FormA.examinationRequested = 'CT Angiogram Brain & Neck';
  s4FormA.refByDoctor = 'Dr. K. Reddy';
  s4FormA.relationPrefix = 'S/o';
  s4FormA.relativeName = 'Venkatesh Rao';
  s4FormA.address = '12 Jubilee Hills, Hyderabad';
  s4FormA.investigationName = 'CT Angiogram Brain & Neck';
  s4FormA.fastingStatus = 'Yes';
  s4FormA.fastingDuration = '4 hours';
  s4FormA.natureOfRelation = 'Legal Guardian';

  const s4: ConsentSession = {
    id: 'sess-1004',
    version: 1,
    previousVersions: [],
    createdAt: '2026-12-07T09:10:00.000Z',
    updatedAt: '2026-12-07T09:12:00.000Z',
    status: 'Draft',
    selectedForms: ['A'],
    demographics: {
      uhid: 'UHID-1004',
      billNo: 'BL-2026-4413',
      name: 'Narayana Rao',
      age: 78,
      sex: 'Male',
      weight: '64 kg',
      contactNo: '9844556677',
      serumCreatinine: '1.7',
    },
    signer: {
      isSurrogate: true,
      unableToSign: true,
      unableToSignReason: 'Severe hand tremor and post-stroke cognitive impairment',
      signerName: 'Suresh Rao',
      guardianRelationship: 'Legal Guardian',
      guardianMobile: '9844556688',
      surrogateConsentReason: 'Severe hand tremor and post-stroke cognitive impairment',
    },
    formA: s4FormA,
    formB: createEmptyFormB(),
    formC: createEmptyFormC('2026-12-07T09:10:00.000Z'),
    doctorReview: {
      reviewerName: '',
      decision: '',
      comments: '',
      timestamp: '',
      alertSnapshotIds: [],
    },
    explanation: {
      language: 'te',
      explainerName: '',
      capturedAt: '',
    },
    patientLanguage: 'te',
    patientProgress: {
      A: { videoCompleted: false, acks: [false, false, false] },
      B: { videoCompleted: false, acks: [false, false, false] },
      C: { videoCompleted: false, acks: [false, false, false] },
    },
    eSignature: null,
    emailLogs: [],
  };

  return [s2, s3, s4, s1];
}
