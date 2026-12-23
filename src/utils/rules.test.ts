import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_RED_ALERT_CONFIG,
  applyAdminApprovalDecision,
  authenticateAdminUser,
  authenticateStaffUser,
  calculateEgfr,
  canHandToPatient,
  canSubmitFormBChecklist,
  computeSessionStatus,
  createEmptyFormA,
  createEmptyFormB,
  createEmptyFormC,
  createNewVersionFromSigned,
  determineSignerRules,
  evaluateFormBCompletionBlocks,
  evaluateRedAlerts,
  formatESignMethodLabel,
  generateMockBiometricRefId,
  getFormAMissingFields,
  getFormBMissingFields,
  getFormCMissingFields,
  maskAadhaarLast4,
  resolveEffectiveFormsList,
  reviewSignUpRequest,
  toggleStaffAccountRevocation,
  validateFormADemographics,
  validateStaffSignUp,
} from './rules';
import {
  DEMO_ADULT_PATIENT,
  DEMO_GUARDIAN_DATA,
  buildDemoFormAData,
  buildDemoFormBData,
  buildDemoFormCData,
} from '../data/demoSampleData';
import {
  ConsentSession,
  MRI_IMPLANT_ITEMS,
  MRI_STAFF_ITEMS,
  StaffAccount,
  StaffSignUpRequest,
} from '../types/consent';

function makeBaseSession(): ConsentSession {
  const formB = createEmptyFormB();
  [0, 1, 2].forEach((i) => {
    formB.initialChecks[i] = 'Yes';
  });
  MRI_IMPLANT_ITEMS.forEach((_, i) => {
    formB.implantChecks[i] = 'No';
  });
  [0, 1, 2, 3, 4, 5].forEach((i) => {
    formB.clinicalQuestions[i] = 'No';
  });
  MRI_STAFF_ITEMS.forEach((_, i) => {
    formB.staffChecks[i] = i === 1 ? 'No' : 'Yes';
  });
  formB.procedure = 'MRI Brain';
  formB.verifiedByTechnician = 'Tech Arjun';
  formB.technicianSignatureDataUrl = 'data:image/png;base64,iVBORw0KGgo=';
  formB.verifiedDateTime = '2026-12-07T09:00:00.000Z';

  const formA = createEmptyFormA({
    uhid: 'UHID-1001',
    billNo: 'BL-101',
    name: 'Rajesh Kumar',
    age: 45,
    sex: 'Male',
    weight: '74 kg',
    contactNo: '9876543210',
    serumCreatinine: '1.1',
  });
  formA.relevantClinicalHistory = 'Right flank pain for 3 days';
  formA.examinationRequested = 'CECT KUB';
  formA.refByDoctor = 'Dr. Vivek Nair';
  formA.relativeName = 'Mohan Kumar';
  formA.address = 'Indiranagar, Bengaluru';
  formA.fastingStatus = 'Yes';
  formA.fastingDuration = '4 hours';

  return {
    id: 'sess-test-1',
    version: 1,
    previousVersions: [],
    createdAt: '2026-12-07T09:00:00.000Z',
    updatedAt: '2026-12-07T09:00:00.000Z',
    status: 'Draft',
    selectedForms: ['A'],
    demographics: {
      uhid: 'UHID-1001',
      billNo: 'BL-101',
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
    formA,
    formB,
    formC: createEmptyFormC('2026-12-07T09:00:00.000Z'),
    doctorReview: {
      reviewerName: '',
      decision: '',
      comments: '',
      timestamp: '',
      alertSnapshotIds: [],
    },
    explanation: {
      language: 'en',
      explainerName: 'Nurse Kavita',
      capturedAt: '2026-12-07T09:10:00.000Z',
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
}

test('determineSignerRules enforces Parent/Legal Guardian for minors and unable-to-sign adults', () => {
  const adult = determineSignerRules(29, false, '', 'Priya Sharma', '');
  assert.equal(adult.requiresGuardian, false);
  assert.equal(adult.effectiveSignerName, 'Priya Sharma');
  assert.equal(adult.validationError, null);

  const minor = determineSignerRules(9, false, '', 'Aarav Patel', 'Meena Patel');
  assert.equal(minor.requiresGuardian, true);
  assert.equal(minor.effectiveSignerName, 'Meena Patel');
  assert.match(minor.surrogateConsentReason, /minor/i);
  assert.equal(minor.validationError, null);

  const unableNoReason = determineSignerRules(78, true, '', 'Narayana Rao', 'Suresh Rao');
  assert.equal(unableNoReason.requiresGuardian, true);
  assert.ok(unableNoReason.validationError?.includes('Reason is mandatory'));

  const unableValid = determineSignerRules(
    78,
    true,
    'Post-stroke tremor',
    'Narayana Rao',
    'Suresh Rao'
  );
  assert.equal(unableValid.requiresGuardian, true);
  assert.equal(unableValid.surrogateConsentReason, 'Post-stroke tremor');
  assert.equal(unableValid.validationError, null);
});

test('evaluateRedAlerts triggers for creatinine > threshold, eGFR < threshold, pregnancy, drug allergy, MRI implants, asthma, kidney, and 6-wk operation', () => {
  const s = makeBaseSession();
  s.selectedForms = ['A', 'B'];
  assert.equal(evaluateRedAlerts(s).length, 0);

  s.demographics.serumCreatinine = '1.8'; // 45M -> CKD-EPI 2021 eGFR ~47.4 (< 60)
  s.formA.pregnancyPossibility = 'Yes';
  s.formA.drugAllergies = 'Yes';
  s.formA.drugAllergiesSpecify = 'Penicillin';
  s.formB.implantChecks[0] = 'Yes'; // Pacemaker
  s.formB.clinicalQuestions[0] = 'Yes'; // Pain relief pump
  s.formB.clinicalQuestions[1] = 'Yes'; // Asthma
  s.formB.clinicalQuestions[3] = 'Yes'; // Kidney disease
  s.formB.clinicalQuestions[5] = 'Yes'; // Operation last 6 weeks

  const alerts = evaluateRedAlerts(s, DEFAULT_RED_ALERT_CONFIG);
  assert.equal(alerts.length, 9);
  assert.ok(alerts.some((a) => a.id === 'alert-egfr'));
  assert.ok(alerts.some((a) => a.id === 'alert-creatinine'));

  // Configurable threshold overrides creatinine & eGFR alerts
  const higherThreshold = evaluateRedAlerts(s, {
    ...DEFAULT_RED_ALERT_CONFIG,
    creatinineThresholdMgDl: 2.0,
    egfrThresholdMlMin: 40,
  });
  assert.equal(higherThreshold.length, 7);
});

test('evaluateFormBCompletionBlocks blocks when any of the 4 critical staff safety items is No', () => {
  const s = makeBaseSession();
  assert.equal(evaluateFormBCompletionBlocks(s.formB).length, 0);

  s.formB.staffChecks[3] = 'No'; // Metal detector screening
  const blocks = evaluateFormBCompletionBlocks(s.formB);
  assert.equal(blocks.length, 1);
  assert.match(blocks[0], /metal detector/i);
});

test('canHandToPatient gates on Doctor review clearance when red alerts exist', () => {
  const s = makeBaseSession();
  assert.equal(canHandToPatient(s).allowed, true);

  s.formA.drugAllergies = 'Yes';
  assert.equal(computeSessionStatus(s), 'Awaiting doctor review');
  assert.equal(canHandToPatient(s).allowed, false);

  s.doctorReview = {
    reviewerName: 'Dr. Anand Mehta',
    decision: 'Not cleared',
    comments: 'Alternative non-contrast study advised.',
    timestamp: '2026-12-07T09:10:00.000Z',
    alertSnapshotIds: ['alert-formA-allergy'],
  };
  assert.equal(computeSessionStatus(s), 'Rejected');
  assert.equal(canHandToPatient(s).allowed, false);

  s.doctorReview = {
    reviewerName: 'Dr. Anand Mehta',
    decision: 'Needs further evaluation',
    comments: 'Repeat renal panel and allergy consult needed.',
    timestamp: '2026-12-07T09:12:00.000Z',
    alertSnapshotIds: ['alert-formA-allergy'],
  };
  assert.equal(computeSessionStatus(s), 'Pending');
  assert.equal(canHandToPatient(s).allowed, false);

  s.doctorReview = {
    reviewerName: 'Dr. Anand Mehta',
    decision: 'Cleared to proceed',
    comments: 'Pre-medication protocol ordered.',
    timestamp: '2026-12-07T09:15:00.000Z',
    alertSnapshotIds: ['alert-formA-allergy'],
  };

  assert.equal(computeSessionStatus(s), 'Awaiting patient');
  assert.equal(canHandToPatient(s).allowed, true);
});

test('maskAadhaarLast4 never exposes full 12 digits and validates length', () => {
  const bad = maskAadhaarLast4('12345');
  assert.equal(bad.isValid, false);

  const ok = maskAadhaarLast4('4321 8765 9012');
  assert.equal(ok.isValid, true);
  assert.equal(ok.last4, '9012');
  assert.equal(ok.maskedDisplay, 'XXXX-XXXX-9012');
});

test('createNewVersionFromSigned archives v1 read-only and resets v2 to Draft requiring fresh OTP', () => {
  const s = makeBaseSession();
  s.eSignature = {
    method: 'mobile_otp',
    signerName: 'Rajesh Kumar',
    mobileMasked: 'XXXXXX3210',
    signedAtIso: '2026-12-07T09:20:00.000Z',
    signedAtDisplay: '07-12-2026 09:20',
  };
  s.status = 'Signed';

  const v2 = createNewVersionFromSigned(s, 'staff');
  assert.equal(v2.version, 2);
  assert.equal(v2.status, 'Draft');
  assert.equal(v2.eSignature, null);
  assert.equal(v2.previousVersions.length, 1);
  assert.equal(v2.previousVersions[0].version, 1);
  assert.equal(v2.previousVersions[0].eSignature.signerName, 'Rajesh Kumar');
});

test('validateStaffSignUp validates required fields, password match, and duplicate employee IDs', () => {
  assert.equal(
    validateStaffSignUp({
      employeeId: '',
      name: 'Kavita',
      designation: 'Nurse',
      password: 'pass',
      confirmPassword: 'pass',
    }),
    'Employee ID is required.'
  );
  assert.equal(
    validateStaffSignUp({
      employeeId: 'EMP-101',
      name: 'Kavita',
      designation: 'Nurse',
      password: 'pass',
      confirmPassword: 'wrong',
    }),
    'Password and Confirm Password do not match.'
  );
  assert.equal(
    validateStaffSignUp({
      employeeId: 'EMP-101',
      name: 'Kavita',
      designation: 'Nurse',
      password: 'pass',
      confirmPassword: 'pass',
      existingEmployeeIds: ['emp-101'],
    }),
    'An approval request for Employee ID "EMP-101" has already been submitted.'
  );
  assert.equal(
    validateStaffSignUp({
      employeeId: 'EMP-102',
      name: 'Kavita',
      designation: 'Senior Radiographer',
      password: 'pass',
      confirmPassword: 'pass',
    }),
    null
  );
});

test('Admin review approves or rejects sign-up requests and gates login accordingly', () => {
  const initialRequests: StaffSignUpRequest[] = [
    {
      id: 'req-1',
      employeeId: 'EMP-301',
      name: 'Dr. Kavita Rao',
      designation: 'Radiologist',
      password: 'secret',
      createdAt: '2026-12-07T10:00:00.000Z',
      status: 'Pending approval',
    },
    {
      id: 'req-2',
      employeeId: 'EMP-302',
      name: 'Ravi Verma',
      designation: 'Trainee',
      password: 'secret',
      createdAt: '2026-12-07T10:05:00.000Z',
      status: 'Pending approval',
    },
  ];

  // Pending user cannot log in yet
  const pendingAuth = authenticateStaffUser('EMP-301', 'secret', initialRequests);
  assert.equal(pendingAuth.ok, false);
  if (!pendingAuth.ok) {
    assert.match(pendingAuth.error, /pending Admin approval/i);
  }

  // Admin approves EMP-301 and rejects EMP-302
  const afterApprove = reviewSignUpRequest(
    initialRequests,
    'req-1',
    'Approved',
    'Department Admin',
    'Verified employee badge'
  );
  const afterReject = reviewSignUpRequest(
    afterApprove,
    'req-2',
    'Rejected',
    'Department Admin',
    'Incomplete department clearance'
  );

  const approvedAuth = authenticateStaffUser('EMP-301', 'secret', afterReject);
  assert.equal(approvedAuth.ok, true);
  if (approvedAuth.ok) {
    assert.equal(approvedAuth.user.name, 'Dr. Kavita Rao');
    assert.equal(approvedAuth.user.employeeId, 'EMP-301');
  }

  const rejectedAuth = authenticateStaffUser('EMP-302', 'secret', afterReject);
  assert.equal(rejectedAuth.ok, false);
  if (!rejectedAuth.ok) {
    assert.match(rejectedAuth.error, /Access denied/i);
    assert.match(rejectedAuth.error, /Incomplete department clearance/i);
  }

  // Default admin login works
  const adminAuth = authenticateStaffUser('admin', '1234', afterReject);
  assert.equal(adminAuth.ok, true);
  if (adminAuth.ok) {
    assert.equal(adminAuth.user.role, 'Admin');
  }
});

test('Admin can revoke and restore working staff users and promote approved sign-ups', () => {
  const existingAccounts: StaffAccount[] = [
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
  ];
  const pendingReqs: StaffSignUpRequest[] = [
    {
      id: 'req-9',
      employeeId: 'EMP-909',
      name: 'Meera Iyer',
      designation: 'Radiographer',
      password: 'pass',
      createdAt: '2026-12-07T12:00:00.000Z',
      status: 'Pending approval',
    },
  ];

  assert.equal(authenticateAdminUser('staff', '1234').ok, false);
  assert.equal(authenticateAdminUser('admin', '1234').ok, true);

  // Approve EMP-909 -> added to active accounts
  const approved = applyAdminApprovalDecision(
    pendingReqs,
    existingAccounts,
    'req-9',
    'Approved',
    'Department Admin'
  );
  assert.equal(approved.accounts.length, 2);
  assert.equal(
    authenticateStaffUser('EMP-909', 'pass', approved.requests, approved.accounts).ok,
    true
  );

  // Revoke existing user EMP-101 -> login denied
  const revoked = toggleStaffAccountRevocation(
    approved.accounts,
    approved.requests,
    'staff-1',
    'Revoked',
    'Department Admin',
    'Transferred department'
  );
  const blocked = authenticateStaffUser('EMP-101', '1234', revoked.requests, revoked.accounts);
  assert.equal(blocked.ok, false);
  if (!blocked.ok) {
    assert.match(blocked.error, /revoked by Admin/i);
    assert.match(blocked.error, /Transferred department/i);
  }

  // Restore EMP-101 -> login allowed again
  const restored = toggleStaffAccountRevocation(
    revoked.accounts,
    revoked.requests,
    'staff-1',
    'Active',
    'Department Admin'
  );
  assert.equal(
    authenticateStaffUser('EMP-101', '1234', restored.requests, restored.accounts).ok,
    true
  );
});

test('single-form selection, video hand-over without verbal explainer, and biometric helpers work', () => {
  assert.deepEqual(resolveEffectiveFormsList(['A', 'B']), ['A']);
  assert.deepEqual(resolveEffectiveFormsList(['C']), ['C']);

  const s = makeBaseSession();
  s.explanation.explainerName = '';
  assert.equal(canHandToPatient(s).allowed, true);
  assert.equal(computeSessionStatus(s), 'Awaiting patient');

  const multi = makeBaseSession();
  multi.selectedForms = ['A', 'B'];
  assert.equal(canHandToPatient(multi).allowed, false);

  const fpRef = generateMockBiometricRefId('Fingerprint', '2026-12-07T18:15:30.000Z');
  assert.ok(fpRef.startsWith('BIO-FP-'));
  assert.match(formatESignMethodLabel('biometric'), /Biometric Authentication/i);
  assert.match(formatESignMethodLabel('technician_submit'), /Technician Verified/i);
});

test('MRI Form B enforces compulsory Procedure, gates on red alerts, and proceeds to Step 2 patient hand-over', () => {
  const mri = makeBaseSession();
  mri.selectedForms = ['B'];
  assert.deepEqual(getFormBMissingFields(mri.formB), []);
  assert.equal(canSubmitFormBChecklist(mri).allowed, true);
  assert.equal(canHandToPatient(mri).allowed, true);

  // Missing Procedure blocks Form B completion and patient hand-over
  mri.formB.procedure = '   ';
  assert.ok(getFormBMissingFields(mri.formB).includes('Procedure'));
  assert.equal(canSubmitFormBChecklist(mri).allowed, false);
  assert.equal(canHandToPatient(mri).allowed, false);
  assert.match(canHandToPatient(mri).reason || '', /Procedure/i);

  // Restore Procedure, trigger an MRI implant red alert -> blocks hand-over until Doctor Review clearance
  mri.formB.procedure = 'MRI Lumbar Spine';
  mri.formB.implantChecks[0] = 'Yes';
  assert.equal(computeSessionStatus(mri), 'Awaiting doctor review');
  assert.equal(canHandToPatient(mri).allowed, false);

  mri.doctorReview = {
    reviewerName: 'Dr. Anand Mehta',
    decision: 'Cleared to proceed',
    comments: 'MRI-conditional pacemaker cleared per cardiology note.',
    timestamp: '2026-12-07T09:30:00.000Z',
    alertSnapshotIds: ['alert-formB-implant-0'],
  };
  assert.equal(canHandToPatient(mri).allowed, true);

  // Missing Technician signature still blocks hand-over
  mri.formB.technicianSignatureDataUrl = '';
  assert.equal(canHandToPatient(mri).allowed, false);
  assert.equal(canSubmitFormBChecklist(mri).allowed, false);
});

test('calculateEgfr implements regulatory CKD-EPI 2021 (adults) and Bedside Schwartz (pediatric)', () => {
  // 45M, SCr 1.1 -> ~84 mL/min/1.73 m² (>60, proceed)
  const adultMale = calculateEgfr({ serumCreatinine: '1.1', age: 45, sex: 'Male' });
  assert.ok(adultMale && !adultMale.isPediatric);
  assert.ok(adultMale.value > 80 && adultMale.value < 90);
  assert.equal(adultMale.formulaName, 'CKD-EPI 2021 (Race-Free)');

  // 29F, SCr 0.8 -> ~102 mL/min/1.73 m²
  const adultFemale = calculateEgfr({ serumCreatinine: '0.8', age: 29, sex: 'Female' });
  assert.ok(adultFemale && adultFemale.value > 95 && adultFemale.value < 110);

  // 78M, SCr 1.4 (below 1.5 SCr cutoff, yet eGFR ~51 < 60!) -> clinical review needed via eGFR alert
  const elderlyNormalScr = calculateEgfr({ serumCreatinine: '1.4', age: 78, sex: 'Male' });
  assert.ok(elderlyNormalScr && elderlyNormalScr.value < 60);

  // Pediatric 9y with height 130 cm, SCr 0.6 -> Bedside Schwartz = 0.413 * 130 / 0.6 = 89.5
  const pedMissingHeight = calculateEgfr({ serumCreatinine: '0.6', age: 9, sex: 'Male' });
  assert.ok(pedMissingHeight && pedMissingHeight.needsHeightForPediatric);

  const pedWithHeight = calculateEgfr({
    serumCreatinine: '0.6',
    age: 9,
    sex: 'Male',
    heightCm: '130',
  });
  assert.ok(pedWithHeight && !pedWithHeight.needsHeightForPediatric);
  assert.equal(pedWithHeight.formulaName, 'Bedside Schwartz (Pediatric)');
  assert.ok(Math.abs(pedWithHeight.value - 89.48) < 0.2);

  // Check independent eGFR alert on elderly patient with SCr 1.4
  const s = makeBaseSession();
  s.demographics.age = 78;
  s.demographics.serumCreatinine = '1.4';
  const alerts = evaluateRedAlerts(s, DEFAULT_RED_ALERT_CONFIG);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].id, 'alert-egfr');
});

test('Form A compulsory demographics, clinical fields, declaration fields, and fasting sub-question block proceeding until filled', () => {
  const s = makeBaseSession();
  assert.deepEqual(validateFormADemographics(s.demographics), []);
  assert.deepEqual(getFormAMissingFields(s), []);
  assert.equal(canHandToPatient(s).allowed, true);

  // Optional fields remain optional
  s.formA.previousRadiologicalScans = '';
  s.formA.doctorNote = '';
  s.formA.doctorSignatureDataUrl = '';
  assert.deepEqual(getFormAMissingFields(s), []);

  // Missing Sex, Weight, Contact No., Serum Creatinine block demographics & hand-over
  s.demographics.sex = '';
  s.demographics.weight = '';
  s.demographics.contactNo = '';
  s.demographics.serumCreatinine = '';
  assert.equal(validateFormADemographics(s.demographics).length, 4);
  assert.equal(canHandToPatient(s).allowed, false);

  // Restore demographics, clear clinical, declaration, and fasting fields
  s.demographics.sex = 'Male';
  s.demographics.weight = '74 kg';
  s.demographics.contactNo = '9876543210';
  s.demographics.serumCreatinine = '1.1';
  s.formA.relevantClinicalHistory = '';
  s.formA.examinationRequested = '';
  s.formA.refByDoctor = '';
  s.formA.relativeName = '';
  s.formA.address = '';
  s.formA.fastingStatus = 'Yes';
  s.formA.fastingDuration = '';

  const missing = getFormAMissingFields(s);
  assert.ok(missing.includes('Relevant Clinical History'));
  assert.ok(missing.includes('Examination Requested'));
  assert.ok(missing.includes('Ref. by Doctor'));
  assert.ok(missing.includes("Declaration Relative's Name"));
  assert.ok(missing.includes('Declaration Address'));
  assert.ok(missing.includes('Safety Screening Q3 (Fasting duration: 4 hours or 6 hours)'));
  assert.equal(canHandToPatient(s).allowed, false);

  // Selecting Fasting No does not require fastingDuration
  s.formA.relevantClinicalHistory = 'Pain abdomen';
  s.formA.examinationRequested = 'CECT Abdomen';
  s.formA.refByDoctor = 'Dr. Mehta';
  s.formA.relativeName = 'Mohan Kumar';
  s.formA.address = 'Bengaluru';
  s.formA.fastingStatus = 'No';
  s.formA.fastingDuration = '';
  assert.deepEqual(getFormAMissingFields(s), []);
  assert.equal(canHandToPatient(s).allowed, true);
});

test('Anesthesia Form C requires Doctor Note before proceeding to patient hand-over', () => {
  const s = makeBaseSession();
  s.selectedForms = ['C'];
  s.formC.doctorNote = '   ';
  assert.deepEqual(getFormCMissingFields(s.formC), ["Doctor's Note"]);
  const blocked = canHandToPatient(s);
  assert.equal(blocked.allowed, false);
  assert.match(blocked.reason || '', /Doctor's Note/i);

  s.formC.doctorNote = 'Cleared for monitored sedation with 6h NPO.';
  assert.deepEqual(getFormCMissingFields(s.formC), []);
  assert.equal(canHandToPatient(s).allowed, true);
});

test('Demo sample data builders satisfy all compulsory rules for Form A, Form B, Form C, and surrogate guardian', () => {
  const base = makeBaseSession();

  // Form A demo fill from completely blank demographics & formA passes all compulsory gates
  const blankDemo = {
    uhid: '',
    billNo: '',
    name: '',
    age: '' as const,
    sex: '' as const,
    weight: '',
    contactNo: '',
    serumCreatinine: '',
  };
  const demoA = buildDemoFormAData(blankDemo);
  assert.deepEqual(validateFormADemographics(demoA.demographics), []);
  assert.deepEqual(
    getFormAMissingFields({ demographics: demoA.demographics, formA: demoA.formA }),
    []
  );
  assert.equal(evaluateRedAlerts({ selectedForms: ['A'], demographics: demoA.demographics, formA: demoA.formA, formB: base.formB }).length, 0);
  // Witness details must NOT be auto-filled in demo sample data
  assert.equal(demoA.formA.witness1Name, '');
  assert.equal(demoA.formA.witness1SignatureDataUrl, '');
  assert.equal(demoA.formA.witness1Timestamp, '');
  assert.equal(demoA.formA.witness2Name, '');
  assert.equal(demoA.formA.witness2SignatureDataUrl, '');
  assert.equal(demoA.formA.witness2Timestamp, '');

  // Form B demo fill passes all compulsory checklist, blocking-staff, and signature checks
  const demoB = buildDemoFormBData();
  assert.deepEqual(getFormBMissingFields(demoB), []);
  assert.equal(evaluateFormBCompletionBlocks(demoB).length, 0);
  const bSession: ConsentSession = { ...base, selectedForms: ['B'], formB: demoB };
  assert.equal(canSubmitFormBChecklist(bSession).allowed, true);
  assert.equal(canHandToPatient(bSession).allowed, true);

  // Form C demo fill passes compulsory Doctor's Note and hand-over checks
  const demoC = buildDemoFormCData('18-12-2026');
  assert.deepEqual(getFormCMissingFields(demoC), []);
  assert.equal(demoC.witnessName, '');
  assert.equal(demoC.witnessSignatureDataUrl, '');
  const cSession: ConsentSession = { ...base, selectedForms: ['C'], formC: demoC };
  assert.equal(canHandToPatient(cSession).allowed, true);

  // Demo adult patient and guardian data satisfy signer validation rules
  assert.deepEqual(validateFormADemographics(DEMO_ADULT_PATIENT), []);
  const guardianRule = determineSignerRules(
    9,
    false,
    '',
    'Aarav Patel',
    DEMO_GUARDIAN_DATA.guardianName
  );
  assert.equal(guardianRule.validationError, null);
  assert.equal(guardianRule.effectiveSignerName, DEMO_GUARDIAN_DATA.guardianName);
});

