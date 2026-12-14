import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eraser,
  Fingerprint,
  KeyRound,
  Lock,
  PenTool,
  RotateCcw,
  ScanFace,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ESignMethod, ESignatureRecord } from '../types/consent';
import {
  DEMO_OTP,
  STAFF_PASSWORD_PIN,
  formatDateTimeDDMMYYYY,
  formatESignMethodLabel,
  generateMockBiometricRefId,
  maskMobileLast4,
} from '../utils/rules';
import { TabletPenPad } from './TabletPenPad';

export function ESignMethodSelect() {
  const {
    activeSession,
    selectedESignMethod,
    setSelectedESignMethod,
    navigateTo,
  } = useApp();

  if (!activeSession) return null;

  const targetPhone = activeSession.signer.isSurrogate
    ? activeSession.signer.guardianMobile || activeSession.demographics.contactNo
    : activeSession.demographics.contactNo;

  const handleLaunch = (method: ESignMethod) => {
    setSelectedESignMethod(method);
    navigateTo('esign_esp', activeSession.id);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            e-Signature Verification
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">Choose e-Signature Method</h1>
          <p className="text-sm text-slate-600 mt-1">
            Signing {activeSession.selectedForms.map((f) => `Form ${f}`).join(', ')} for signer{' '}
            <span className="font-semibold text-slate-900">{activeSession.signer.signerName}</span>.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigateTo('patient_summary', activeSession.id)}
          className="min-h-[56px] px-4 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 inline-flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back
        </button>
      </div>

      <div className="grid grid-cols-2 gap-5">
        <button
          type="button"
          onClick={() => handleLaunch('mobile_otp')}
          className={`p-6 rounded-xl border-2 text-left transition-colors min-h-[196px] flex flex-col justify-between ${
            selectedESignMethod === 'mobile_otp'
              ? 'border-blue-700 bg-blue-50/40'
              : 'border-slate-200 hover:border-blue-700 bg-white'
          }`}
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 text-blue-700 font-bold text-lg">
              <Smartphone className="w-6 h-6 shrink-0" aria-hidden="true" />
              <span>Simple mobile OTP</span>
            </div>
            <p className="text-sm text-slate-600">
              First capture the patient&apos;s signature in the signature box, then verify the simulated 6-digit OTP sent to registered mobile ({maskMobileLast4(targetPhone)}).
            </p>
          </div>
          <span className="text-sm font-semibold text-blue-700 mt-4">Select Simple mobile OTP →</span>
        </button>

        <button
          type="button"
          onClick={() => handleLaunch('biometric')}
          className={`p-6 rounded-xl border-2 text-left transition-colors min-h-[196px] flex flex-col justify-between ${
            selectedESignMethod === 'biometric'
              ? 'border-blue-700 bg-blue-50/40'
              : 'border-slate-200 hover:border-blue-700 bg-white'
          }`}
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 text-blue-700 font-bold text-lg">
              <Fingerprint className="w-6 h-6 shrink-0" aria-hidden="true" />
              <span>Biometric Authentication</span>
            </div>
            <p className="text-sm text-slate-600">
              Verify signer identity using Fingerprint or Facial Biometric scan (simulated), followed by Tablet Pen signature (or Skip if patient is unable to sign).
            </p>
          </div>
          <span className="text-sm font-semibold text-blue-700 mt-4">
            Select Biometric Authentication →
          </span>
        </button>
      </div>
    </div>
  );
}

export function SimulatedEspFlow() {
  const {
    activeSession,
    selectedESignMethod,
    completeESignature,
    navigateTo,
  } = useApp();

  const effectiveMethod: 'mobile_otp' | 'biometric' =
    selectedESignMethod === 'biometric' ? 'biometric' : 'mobile_otp';

  // Mobile OTP flow: 'summary' -> 'pen_sign' -> 'otp' -> 'success'
  // Biometric flow:  'summary' -> 'biometric' -> 'pen_sign' -> 'success'
  const [espStep, setEspStep] = useState<'summary' | 'pen_sign' | 'otp' | 'biometric' | 'success'>('summary');

  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [attempts, setAttempts] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const [staffResetPin, setStaffResetPin] = useState('');
  const [otpError, setOtpError] = useState('');
  const [resendCooldown, setResendCooldown] = useState(30);
  const [expirySeconds, setExpirySeconds] = useState(300);

  // Biometric state
  const [biometricModality, setBiometricModality] = useState<'Fingerprint' | 'Facial Biometric'>('Fingerprint');
  const [biometricScanning, setBiometricScanning] = useState(false);
  const [biometricProgress, setBiometricProgress] = useState(0);
  const [biometricVerified, setBiometricVerified] = useState(false);
  const [biometricRefId, setBiometricRefId] = useState('');

  // Patient signature state
  const [patientSignatureDataUrl, setPatientSignatureDataUrl] = useState('');
  const [signatureSaved, setSignatureSaved] = useState(false);
  const [penError, setPenError] = useState('');

  const [signedRecord, setSignedRecord] = useState<ESignatureRecord | null>(null);

  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (espStep !== 'otp') return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      setExpirySeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [espStep]);

  useEffect(() => {
    if (!biometricScanning) return;
    const interval = window.setInterval(() => {
      setBiometricProgress((prev) => {
        const next = Math.min(100, prev + 25);
        if (next >= 100) {
          window.clearInterval(interval);
          setBiometricScanning(false);
          setBiometricVerified(true);
          setBiometricRefId(generateMockBiometricRefId(biometricModality));
        }
        return next;
      });
    }, 200);
    return () => window.clearInterval(interval);
  }, [biometricScanning, biometricModality]);

  if (!activeSession) return null;

  const targetPhone = activeSession.signer.isSurrogate
    ? activeSession.signer.guardianMobile || activeSession.demographics.contactNo
    : activeSession.demographics.contactNo;

  const handleSummaryProceed = () => {
    setPenError('');
    setOtpError('');
    if (effectiveMethod === 'biometric') {
      setBiometricVerified(false);
      setBiometricProgress(0);
      setBiometricScanning(false);
      setPatientSignatureDataUrl('');
      setSignatureSaved(false);
      setEspStep('biometric');
    } else {
      // Mobile OTP: First patient signature, then OTP verification
      setPatientSignatureDataUrl('');
      setSignatureSaved(false);
      setEspStep('pen_sign');
    }
  };

  const handleClearMobileSignature = () => {
    setPatientSignatureDataUrl('');
    setSignatureSaved(false);
    setPenError('');
  };

  const handleSaveMobileSignature = () => {
    if (!patientSignatureDataUrl) {
      setPenError('Please draw the patient signature in the box before saving.');
      return;
    }
    setPenError('');
    setSignatureSaved(true);
  };

  const handleProceedToOtpFromSignature = () => {
    if (!signatureSaved || !patientSignatureDataUrl) {
      setPenError('Please sign and tap Save before continuing to Mobile OTP.');
      return;
    }
    setPenError('');
    setOtpError('');
    setResendCooldown(30);
    setExpirySeconds(300);
    setEspStep('otp');
  };

  const handleOtpBoxChange = (idx: number, val: string) => {
    if (isLocked) return;
    const digit = val.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[idx] = digit;
    setOtpDigits(next);
    if (digit && idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  const handleResendOtp = () => {
    if (resendCooldown > 0 || isLocked) return;
    setResendCooldown(30);
    setExpirySeconds(300);
    setOtpError('');
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    if (expirySeconds <= 0) {
      setOtpError('OTP expired after 5 minutes. Tap Resend OTP.');
      return;
    }
    const entered = otpDigits.join('');
    if (entered.length < 6) {
      setOtpError('Enter all 6 OTP digits.');
      return;
    }

    if (entered !== DEMO_OTP) {
      const nextAttempts = attempts + 1;
      setAttempts(nextAttempts);
      setOtpDigits(['', '', '', '', '', '']);
      otpRefs.current[0]?.focus();
      if (nextAttempts >= 3) {
        setIsLocked(true);
        setOtpError('OTP verification locked after 3 wrong attempts. Staff must reset.');
      } else {
        setOtpError(`Incorrect OTP (${nextAttempts}/3 attempts used). Demo OTP is 123456.`);
      }
      return;
    }

    setOtpError('');
    const nowIso = new Date().toISOString();
    const record: ESignatureRecord = {
      method: 'mobile_otp',
      signerName: activeSession.signer.signerName,
      mobileMasked: maskMobileLast4(targetPhone),
      signatureDataUrl: patientSignatureDataUrl,
      signedAtIso: nowIso,
      signedAtDisplay: formatDateTimeDDMMYYYY(nowIso),
    };
    setSignedRecord(record);
    setEspStep('success');
  };

  const handleStaffUnlockOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (staffResetPin !== STAFF_PASSWORD_PIN) {
      setOtpError('Invalid staff PIN (use 1234).');
      return;
    }
    setIsLocked(false);
    setAttempts(0);
    setStaffResetPin('');
    setOtpDigits(['', '', '', '', '', '']);
    setOtpError('');
    setResendCooldown(0);
    setExpirySeconds(300);
  };

  const handleStartBiometricScan = () => {
    setBiometricVerified(false);
    setBiometricProgress(0);
    setBiometricScanning(true);
  };

  const handleProceedFromBiometric = () => {
    if (!biometricVerified) return;
    setPenError('');
    setEspStep('pen_sign');
  };

  const handleCompleteBiometricPenSignature = () => {
    if (!patientSignatureDataUrl) {
      setPenError('Please sign using the tablet pen or tap Skip if patient is unable to sign.');
      return;
    }
    setPenError('');
    const nowIso = new Date().toISOString();
    const record: ESignatureRecord = {
      method: 'biometric',
      signerName: activeSession.signer.signerName,
      biometricModality,
      biometricRefId,
      signatureDataUrl: patientSignatureDataUrl,
      signatureSkipped: false,
      signedAtIso: nowIso,
      signedAtDisplay: formatDateTimeDDMMYYYY(nowIso),
    };
    setSignedRecord(record);
    setEspStep('success');
  };

  const handleSkipBiometricPenSignature = () => {
    setPenError('');
    const nowIso = new Date().toISOString();
    const record: ESignatureRecord = {
      method: 'biometric',
      signerName: activeSession.signer.signerName,
      biometricModality,
      biometricRefId,
      signatureDataUrl: undefined,
      signatureSkipped: true,
      signatureSkipReason: 'Patient unable to sign via tablet pen',
      signedAtIso: nowIso,
      signedAtDisplay: formatDateTimeDDMMYYYY(nowIso),
    };
    setSignedRecord(record);
    setEspStep('success');
  };

  const formatTimer = (secs: number) => {
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  return (
    <div className="bg-white border-2 border-slate-300 rounded-xl max-w-3xl mx-auto overflow-hidden">
      {/* Header */}
      <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-6 h-6 text-blue-400 shrink-0" aria-hidden="true" />
          <span className="font-bold text-base tracking-wide">
            {effectiveMethod === 'biometric'
              ? 'Biometric e-Signature Gateway - SIMULATED'
              : 'eSign Service Provider (CCA-empaneled) - SIMULATED'}
          </span>
        </div>
        <span className="text-xs font-mono-tabular text-slate-300 whitespace-nowrap">
          {formatESignMethodLabel(effectiveMethod)}
        </span>
      </div>

      <div className="p-8 space-y-6">
        {espStep === 'summary' && (
          <>
            <h1 className="text-2xl font-bold text-slate-900">1. Document Summary</h1>
            <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <div className="text-sm text-slate-600">
                Signer Name:{' '}
                <span className="font-bold text-slate-900 text-base">
                  {activeSession.signer.signerName}
                </span>
                {activeSession.signer.isSurrogate
                  ? ` (${activeSession.signer.guardianRelationship} of ${activeSession.demographics.name})`
                  : ' (Self)'}
              </div>
              <div className="text-sm text-slate-600">
                Patient / UHID:{' '}
                <span className="font-semibold text-slate-900">
                  {activeSession.demographics.name} ({activeSession.demographics.uhid})
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200">
                <span className="text-xs font-semibold uppercase text-slate-500 block mb-2">
                  Consent Form Being Signed
                </span>
                <ul className="space-y-1.5 text-base font-semibold text-slate-900">
                  {activeSession.selectedForms.map((fid) => (
                    <li key={fid}>
                      • Form {fid}:{' '}
                      {fid === 'A'
                        ? 'Consent for Contrast Procedure (CT / X-Ray)'
                        : fid === 'B'
                          ? 'MRI Safety Checklist'
                          : 'Consent for Anesthesia / Analgesia / Sedation'}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => navigateTo('esign_method', activeSession.id)}
                className="min-h-[56px] px-5 border border-slate-300 rounded-lg font-medium text-slate-700"
              >
                Change Method
              </button>
              <button
                type="button"
                onClick={handleSummaryProceed}
                className="min-h-[56px] px-8 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg"
              >
                {effectiveMethod === 'biometric'
                  ? 'Continue to Biometric Verification'
                  : 'Continue to Patient Signature'}
              </button>
            </div>
          </>
        )}

        {/* MOBILE OTP STEP 2: Patient Signature Box (First) with Clear and Save buttons */}
        {espStep === 'pen_sign' && effectiveMethod === 'mobile_otp' && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">2. Patient Signature</h1>
              <p className="text-sm text-slate-600 mt-1">
                Sign inside the patient signature box for{' '}
                <span className="font-semibold text-slate-900">{activeSession.signer.signerName}</span>,
                tap <span className="font-semibold text-slate-900">Save</span>, then verify the Mobile OTP.
              </p>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
              <TabletPenPad
                id="patient-mobile-signature-box"
                label={`Patient Signature Box (${activeSession.signer.signerName}) *`}
                value={patientSignatureDataUrl}
                onChange={(dataUrl) => {
                  setPatientSignatureDataUrl(dataUrl);
                  setSignatureSaved(false);
                  setPenError('');
                }}
                hideClearButton={true}
                helperText="Sign here using tablet pen or touch"
                heightClass="h-44"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleClearMobileSignature}
                    className="min-h-[56px] px-6 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-semibold rounded-lg inline-flex items-center gap-2"
                  >
                    <Eraser className="w-4 h-4" aria-hidden="true" />
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveMobileSignature}
                    className="min-h-[56px] px-6 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg inline-flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Save
                  </button>
                </div>

                {signatureSaved && patientSignatureDataUrl && (
                  <div
                    role="status"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-blue-800 bg-blue-50 border border-blue-200 px-4 py-2.5 rounded-lg"
                  >
                    <CheckCircle2 className="w-4 h-4 text-blue-700" aria-hidden="true" />
                    <span>Signature saved</span>
                  </div>
                )}
              </div>
            </div>

            {penError && (
              <div role="alert" className="p-3.5 bg-red-50 border border-red-300 rounded-lg text-red-800 text-sm font-medium">
                {penError}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setEspStep('summary')}
                className="min-h-[56px] px-5 border border-slate-300 rounded-lg font-medium text-slate-700"
              >
                Back
              </button>
              <button
                type="button"
                disabled={!signatureSaved || !patientSignatureDataUrl}
                onClick={handleProceedToOtpFromSignature}
                className="min-h-[56px] px-8 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:text-slate-500 text-white font-semibold rounded-lg inline-flex items-center gap-2 text-base"
              >
                <span>Next: Verify Mobile OTP</span>
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* MOBILE OTP STEP 3: Verify 6-Digit OTP (After signature) */}
        {espStep === 'otp' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">3. Verify 6-Digit Mobile OTP</h1>
              <p className="text-base text-slate-700 mt-1">
                OTP sent to {maskMobileLast4(targetPhone)}.{' '}
                <span className="text-slate-500 text-sm">(Demo OTP: 123456)</span>
              </p>
            </div>

            <div className="flex items-center justify-between text-sm bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 font-mono-tabular">
              <span>OTP Expires In: {formatTimer(expirySeconds)}</span>
              <span>Attempts: {attempts} / 3</span>
            </div>

            {!isLocked ? (
              <form onSubmit={handleVerifyOtp} className="space-y-6">
                <div className="flex items-center justify-center gap-3">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      aria-label={`OTP digit ${idx + 1}`}
                      value={digit}
                      onChange={(e) => handleOtpBoxChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      className="w-16 h-16 text-center text-2xl font-bold font-mono-tabular border-2 border-slate-300 rounded-xl focus:border-blue-700 bg-white"
                    />
                  ))}
                </div>

                {otpError && (
                  <div role="alert" className="p-3.5 bg-red-50 border border-red-300 rounded-lg text-red-800 text-sm font-medium">
                    {otpError}
                  </div>
                )}

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setEspStep('pen_sign')}
                      className="min-h-[56px] px-5 border border-slate-300 rounded-lg font-medium text-slate-700"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={resendCooldown > 0}
                      onClick={handleResendOtp}
                      className="min-h-[56px] px-5 border border-slate-300 rounded-lg text-sm font-semibold text-slate-800 disabled:opacity-50 inline-flex items-center gap-2"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      {resendCooldown > 0 ? `Resend OTP (${resendCooldown}s)` : 'Resend OTP'}
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="min-h-[56px] px-8 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg text-base inline-flex items-center gap-2"
                  >
                    <KeyRound className="w-5 h-5" aria-hidden="true" />
                    Verify OTP &amp; Complete Sign
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleStaffUnlockOtp} className="p-5 bg-red-50 border-2 border-red-400 rounded-xl space-y-4">
                <div className="flex items-center gap-2.5 text-red-900 font-bold">
                  <AlertTriangle className="w-6 h-6 text-red-700" aria-hidden="true" />
                  <span>Locked after 3 wrong OTP attempts</span>
                </div>
                <p className="text-sm text-red-800">
                  Staff must enter the staff PIN (1234) to reset OTP verification and allow a fresh attempt.
                </p>
                <div className="flex items-center gap-3">
                  <input
                    type="password"
                    inputMode="numeric"
                    value={staffResetPin}
                    onChange={(e) => setStaffResetPin(e.target.value)}
                    placeholder="Staff PIN (1234)"
                    aria-label="Staff PIN to reset OTP lock"
                    className="min-h-[56px] px-4 border border-red-300 rounded-lg bg-white font-mono-tabular"
                    required
                  />
                  <button
                    type="submit"
                    className="min-h-[56px] px-6 bg-red-700 hover:bg-red-800 text-white font-semibold rounded-lg inline-flex items-center gap-2"
                  >
                    <Lock className="w-4 h-4" aria-hidden="true" />
                    Staff Reset OTP Lock
                  </button>
                </div>
                {otpError && <p className="text-sm font-semibold text-red-900">{otpError}</p>}
              </form>
            )}
          </div>
        )}

        {/* BIOMETRIC STEP 2 */}
        {espStep === 'biometric' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                2. Biometric Authentication (Simulated)
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Verify identity for <span className="font-semibold text-slate-900">{activeSession.signer.signerName}</span> using a tablet biometric sensor.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {(
                [
                  ['Fingerprint', Fingerprint, 'Touch tablet fingerprint reader'],
                  ['Facial Biometric', ScanFace, 'Align signer face with tablet camera'],
                ] as const
              ).map(([modality, Icon, desc]) => {
                const active = biometricModality === modality;
                return (
                  <button
                    key={modality}
                    type="button"
                    disabled={biometricScanning}
                    onClick={() => {
                      setBiometricModality(modality);
                      setBiometricVerified(false);
                      setBiometricProgress(0);
                    }}
                    className={`min-h-[84px] p-4 rounded-xl border-2 text-left flex items-start gap-3 ${
                      active
                        ? 'border-blue-700 bg-blue-50/50 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <Icon className="w-6 h-6 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <div className="font-bold text-base">{modality}</div>
                      <div className="text-xs text-slate-600 mt-0.5">{desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="p-6 border border-slate-200 rounded-xl bg-slate-50 text-center space-y-4">
              {biometricModality === 'Fingerprint' ? (
                <Fingerprint
                  className={`w-16 h-16 mx-auto ${
                    biometricVerified
                      ? 'text-blue-700'
                      : biometricScanning
                        ? 'text-blue-600 animate-pulse'
                        : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
              ) : (
                <ScanFace
                  className={`w-16 h-16 mx-auto ${
                    biometricVerified
                      ? 'text-blue-700'
                      : biometricScanning
                        ? 'text-blue-600 animate-pulse'
                        : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
              )}

              <div className="max-w-md mx-auto space-y-2">
                <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-700 transition-[width] duration-200"
                    style={{ width: `${biometricProgress}%` }}
                  />
                </div>
                <p className="text-sm font-medium text-slate-700">
                  {biometricVerified
                    ? `${biometricModality} Verified · Reference ID: ${biometricRefId}`
                    : biometricScanning
                      ? `Capturing ${biometricModality.toLowerCase()} template... ${biometricProgress}%`
                      : `Ready to scan ${biometricModality.toLowerCase()}`}
                </p>
              </div>

              <button
                type="button"
                disabled={biometricScanning}
                onClick={handleStartBiometricScan}
                className="min-h-[56px] px-6 bg-white border-2 border-blue-700 text-blue-700 hover:bg-blue-50 font-semibold rounded-lg text-sm"
              >
                {biometricVerified
                  ? `Re-scan ${biometricModality}`
                  : biometricScanning
                    ? 'Scanning...'
                    : `Start ${biometricModality} Scan`}
              </button>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setEspStep('summary')}
                className="min-h-[56px] px-5 border border-slate-300 rounded-lg font-medium text-slate-700"
              >
                Back
              </button>
              <button
                type="button"
                disabled={!biometricVerified}
                onClick={handleProceedFromBiometric}
                className="min-h-[56px] px-8 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:text-slate-500 text-white font-semibold rounded-lg text-base"
              >
                Continue to Tablet Pen Signature
              </button>
            </div>
          </div>
        )}

        {/* BIOMETRIC STEP 3: Sign with Tablet Pen OR Skip if patient not able to sign */}
        {espStep === 'pen_sign' && effectiveMethod === 'biometric' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                3. Sign with Tablet Pen
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Identity verified for{' '}
                <span className="font-semibold text-slate-900">{activeSession.signer.signerName}</span>
                {biometricRefId ? ` (${biometricModality} · ${biometricRefId})` : ''}. Sign below using the tablet pen, or tap <span className="font-semibold text-slate-900">Skip</span> if the patient is not able to sign.
              </p>
            </div>

            <TabletPenPad
              id="patient-esign-pen"
              label={`Tablet Pen Signature (${activeSession.signer.signerName})`}
              value={patientSignatureDataUrl}
              onChange={(val) => {
                setPatientSignatureDataUrl(val);
                setPenError('');
              }}
              helperText="Patient or Parent/Legal Guardian signs here with tablet pen"
              heightClass="h-44"
            />

            {penError && (
              <div role="alert" className="p-3.5 bg-red-50 border border-red-300 rounded-lg text-red-800 text-sm font-medium">
                {penError}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEspStep('biometric')}
                className="min-h-[56px] px-5 border border-slate-300 rounded-lg font-medium text-slate-700"
              >
                Back
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleSkipBiometricPenSignature}
                  className="min-h-[56px] px-6 bg-white border-2 border-slate-300 hover:bg-slate-100 text-slate-800 font-semibold rounded-lg text-base"
                >
                  Skip
                </button>
                <button
                  type="button"
                  onClick={handleCompleteBiometricPenSignature}
                  className="min-h-[56px] px-8 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg inline-flex items-center gap-2 text-base"
                >
                  <PenTool className="w-5 h-5" aria-hidden="true" />
                  Complete &amp; Sign Form
                </button>
              </div>
            </div>
          </div>
        )}

        {espStep === 'success' && signedRecord && (
          <div className="text-center space-y-6 py-4">
            <CheckCircle2 className="w-16 h-16 text-blue-700 mx-auto" aria-hidden="true" />
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-slate-900">e-Signature Verified</h1>
              <p className="text-xl font-semibold text-blue-800">
                Signed by {signedRecord.signerName} on {signedRecord.signedAtDisplay}
              </p>
              <p className="text-sm text-slate-600">
                Method: {formatESignMethodLabel(signedRecord.method)}
                {signedRecord.biometricRefId ? ` (${signedRecord.biometricRefId})` : ''}
              </p>
              {signedRecord.signatureSkipped ? (
                <div className="max-w-md mx-auto p-3.5 border border-slate-200 rounded-lg bg-slate-50 text-sm font-medium text-slate-700">
                  Tablet Pen signature skipped (Patient unable to sign) — completed via {signedRecord.biometricModality}.
                </div>
              ) : (
                signedRecord.signatureDataUrl && (
                  <div className="max-w-xs mx-auto p-3 border border-slate-200 rounded-lg bg-slate-50">
                    <img
                      src={signedRecord.signatureDataUrl}
                      alt="Captured tablet pen signature"
                      className="h-20 mx-auto object-contain"
                    />
                  </div>
                )
              )}
              <p className="text-sm text-slate-600">
                The consent form is now locked and ready for PDF preview, download, and printing.
              </p>
            </div>

            <button
              type="button"
              onClick={() => completeESignature(activeSession.id, signedRecord)}
              className="min-h-[60px] px-8 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-xl text-base"
            >
              Finish &amp; View Signed PDFs
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
