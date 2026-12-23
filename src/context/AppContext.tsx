import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AuthenticatedStaffUser,
  ConsentSession,
  DoctorReview,
  ESignMethod,
  ESignatureRecord,
  FormId,
  LanguageCode,
  RedAlertConfig,
  StaffAccount,
  StaffSignUpRequest,
  ZoomLevel,
} from '../types/consent';
import { createInitialSeedSessions, createInitialStaffAccounts } from '../data/mockPatients';
import {
  DEFAULT_RED_ALERT_CONFIG,
  STAFF_PASSWORD_PIN,
  applyAdminApprovalDecision,
  authenticateAdminUser,
  authenticateStaffUser,
  computeSessionStatus,
  createNewVersionFromSigned,
  formatDateTimeDDMMYYYY,
  toggleStaffAccountRevocation,
} from '../utils/rules';

const STORAGE_KEYS = {
  SESSIONS: 'radiology_econsent_sessions_v1',
  ALERT_CONFIG: 'radiology_econsent_alert_config_v1',
  ZOOM: 'radiology_econsent_zoom_v1',
  STAFF_AUTH: 'radiology_econsent_staff_auth_v1',
  STAFF_USER: 'radiology_econsent_staff_user_v1',
  PATIENT_LOCK: 'radiology_econsent_patient_lock_v1',
  ACTIVE_SESSION: 'radiology_econsent_active_session_v1',
  ACTIVE_SCREEN: 'radiology_econsent_active_screen_v1',
  SIGNUP_REQUESTS: 'radiology_econsent_signup_requests_v1',
  STAFF_ACCOUNTS: 'radiology_econsent_staff_accounts_v1',
};

export type AppScreen =
  | 'dashboard'
  | 'new_session'
  | 'session_clinical'
  | 'doctor_review'
  | 'explanation_capture'
  | 'patient_language'
  | 'patient_form'
  | 'patient_summary'
  | 'esign_method'
  | 'esign_esp'
  | 'signed_outputs'
  | 'admin'
  | 'about';

interface AppContextValue {
  isStaffLoggedIn: boolean;
  currentStaffUser: AuthenticatedStaffUser | null;
  isPatientMode: boolean;
  activeScreen: AppScreen;
  activeSessionId: string | null;
  activeSession: ConsentSession | null;
  activeFormIndex: number;
  activePatientSubStep: 'video' | 'consent';
  selectedESignMethod: ESignMethod;
  sessions: ConsentSession[];
  redAlertConfig: RedAlertConfig;
  zoomLevel: ZoomLevel;
  setZoomLevel: (zoom: ZoomLevel) => void;
  stepZoom: (delta: -1 | 1) => void;
  loginStaff: (username: string, password: string) => { ok: boolean; error?: string };
  loginAdmin: (username: string, password: string) => { ok: boolean; error?: string };
  logoutStaff: () => void;
  navigateTo: (screen: AppScreen, sessionId?: string | null) => void;
  setActiveFormIndex: (idx: number) => void;
  setActivePatientSubStep: (sub: 'video' | 'consent') => void;
  setSelectedESignMethod: (method: ESignMethod) => void;
  createSession: (session: ConsentSession) => void;
  updateSession: (
    sessionId: string,
    updater: (prev: ConsentSession) => ConsentSession
  ) => void;
  submitDoctorReview: (sessionId: string, review: DoctorReview) => void;
  handToPatient: (sessionId: string, language: LanguageCode, explainerName?: string) => void;
  unlockPatientModeWithPin: (pin: string) => boolean;
  completeESignature: (sessionId: string, record: ESignatureRecord) => void;
  submitFormBChecklist: (sessionId: string) => void;
  createNewVersion: (sessionId: string) => void;
  logEmailSent: (sessionId: string, formId: FormId, recipientEmail: string) => void;
  updateRedAlertConfig: (config: RedAlertConfig) => void;
  staffAccounts: StaffAccount[];
  signUpRequests: StaffSignUpRequest[];
  submitSignUpRequest: (req: {
    employeeId: string;
    name: string;
    designation: string;
    password: string;
  }) => StaffSignUpRequest;
  reviewAccountRequest: (
    requestId: string,
    decision: 'Approved' | 'Rejected',
    reviewComment?: string
  ) => void;
  setStaffAccountStatus: (
    accountId: string,
    nextStatus: 'Active' | 'Revoked',
    reason?: string
  ) => void;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const ZOOM_STEPS: ZoomLevel[] = [100, 125, 150, 200];

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isStaffLoggedIn, setIsStaffLoggedIn] = useState<boolean>(() =>
    readStorage(STORAGE_KEYS.STAFF_AUTH, false)
  );
  const [currentStaffUser, setCurrentStaffUser] = useState<AuthenticatedStaffUser | null>(() =>
    readStorage(STORAGE_KEYS.STAFF_USER, null)
  );
  const [isPatientMode, setIsPatientMode] = useState<boolean>(() =>
    readStorage(STORAGE_KEYS.PATIENT_LOCK, false)
  );
  const [sessions, setSessions] = useState<ConsentSession[]>(() =>
    readStorage(STORAGE_KEYS.SESSIONS, createInitialSeedSessions())
  );
  const [redAlertConfig, setRedAlertConfig] = useState<RedAlertConfig>(() => ({
    ...DEFAULT_RED_ALERT_CONFIG,
    ...readStorage<Partial<RedAlertConfig>>(STORAGE_KEYS.ALERT_CONFIG, {}),
  }));
  const [zoomLevel, setZoomLevelState] = useState<ZoomLevel>(() =>
    readStorage(STORAGE_KEYS.ZOOM, 100)
  );
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() =>
    readStorage(STORAGE_KEYS.ACTIVE_SESSION, null)
  );
  const [activeScreen, setActiveScreen] = useState<AppScreen>(() => {
    const saved = readStorage<string>(STORAGE_KEYS.ACTIVE_SCREEN, 'dashboard');
    if (saved === 'audit_trail') return 'dashboard';
    if (saved === 'approvals') return 'admin';
    return saved as AppScreen;
  });
  const [activeFormIndex, setActiveFormIndex] = useState(0);
  const [activePatientSubStep, setActivePatientSubStep] = useState<'video' | 'consent'>('video');
  const [selectedESignMethod, setSelectedESignMethod] = useState<ESignMethod>('mobile_otp');
  const [signUpRequests, setSignUpRequests] = useState<StaffSignUpRequest[]>(() =>
    readStorage(STORAGE_KEYS.SIGNUP_REQUESTS, [])
  );
  const [staffAccounts, setStaffAccounts] = useState<StaffAccount[]>(() =>
    readStorage(STORAGE_KEYS.STAFF_ACCOUNTS, createInitialStaffAccounts())
  );

  // Support ?autostart=1 for fast visual verification if needed
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && !isStaffLoggedIn) {
      setIsStaffLoggedIn(true);
    }
  }, [isStaffLoggedIn]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ALERT_CONFIG, JSON.stringify(redAlertConfig));
  }, [redAlertConfig]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ZOOM, JSON.stringify(zoomLevel));
  }, [zoomLevel]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.STAFF_AUTH, JSON.stringify(isStaffLoggedIn));
  }, [isStaffLoggedIn]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.STAFF_USER, JSON.stringify(currentStaffUser));
  }, [currentStaffUser]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PATIENT_LOCK, JSON.stringify(isPatientMode));
  }, [isPatientMode]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SESSION, JSON.stringify(activeSessionId));
  }, [activeSessionId]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SCREEN, JSON.stringify(activeScreen));
  }, [activeScreen]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SIGNUP_REQUESTS, JSON.stringify(signUpRequests));
  }, [signUpRequests]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.STAFF_ACCOUNTS, JSON.stringify(staffAccounts));
  }, [staffAccounts]);

  const activeSession = sessions.find((s) => s.id === activeSessionId) || null;

  const setZoomLevel = (z: ZoomLevel) => {
    setZoomLevelState(z);
  };

  const stepZoom = (delta: -1 | 1) => {
    const idx = ZOOM_STEPS.indexOf(zoomLevel);
    const nextIdx = Math.min(ZOOM_STEPS.length - 1, Math.max(0, idx + delta));
    setZoomLevelState(ZOOM_STEPS[nextIdx]);
  };

  const loginStaff = (username: string, password: string): { ok: boolean; error?: string } => {
    const authResult = authenticateStaffUser(
      username,
      password,
      signUpRequests,
      staffAccounts
    );
    if (!authResult.ok) {
      return { ok: false, error: authResult.error };
    }
    setIsStaffLoggedIn(true);
    setCurrentStaffUser(authResult.user);
    setIsPatientMode(false);
    setActiveScreen(authResult.user.role === 'Admin' ? 'admin' : 'dashboard');
    return { ok: true };
  };

  const loginAdmin = (username: string, password: string): { ok: boolean; error?: string } => {
    const authResult = authenticateAdminUser(username, password);
    if (!authResult.ok) {
      return { ok: false, error: authResult.error };
    }
    setIsStaffLoggedIn(true);
    setCurrentStaffUser(authResult.user);
    setIsPatientMode(false);
    setActiveScreen('admin');
    return { ok: true };
  };

  const logoutStaff = () => {
    setIsStaffLoggedIn(false);
    setCurrentStaffUser(null);
    setIsPatientMode(false);
    setActiveSessionId(null);
    setActiveScreen('dashboard');
  };

  const navigateTo = (screen: AppScreen, sessionId?: string | null) => {
    if (sessionId !== undefined) {
      setActiveSessionId(sessionId);
    }
    setActiveScreen(screen);
  };

  const createSession = (session: ConsentSession) => {
    const computedStatus = computeSessionStatus(session, redAlertConfig);
    const finalSession: ConsentSession = { ...session, status: computedStatus };
    setSessions((prev) => [finalSession, ...prev]);
    setActiveSessionId(finalSession.id);
    setActiveScreen(
      computedStatus === 'Awaiting doctor review' ? 'doctor_review' : 'session_clinical'
    );
  };

  const updateSession = (
    sessionId: string,
    updater: (prev: ConsentSession) => ConsentSession
  ) => {
    const nowIso = new Date().toISOString();
    setSessions((prev) =>
      prev.map((sess) => {
        if (sess.id !== sessionId) return sess;
        const updated = updater(sess);
        const computedStatus = computeSessionStatus(updated, redAlertConfig);
        return {
          ...updated,
          status: computedStatus,
          updatedAt: nowIso,
        };
      })
    );
  };

  const submitDoctorReview = (sessionId: string, review: DoctorReview) => {
    updateSession(sessionId, (prev) => ({
      ...prev,
      doctorReview: review,
    }));
  };

  const handToPatient = (
    sessionId: string,
    language: LanguageCode,
    explainerName = 'Animated Video Explainer'
  ) => {
    const nowIso = new Date().toISOString();
    updateSession(sessionId, (prev) => ({
      ...prev,
      explanation: {
        language,
        explainerName: explainerName.trim() || 'Animated Video Explainer',
        capturedAt: nowIso,
      },
      patientLanguage: language,
    }));
    setActiveSessionId(sessionId);
    setActiveFormIndex(0);
    setActivePatientSubStep('video');
    setIsPatientMode(true);
    setActiveScreen('patient_language');
  };

  const unlockPatientModeWithPin = (pin: string): boolean => {
    if (pin === STAFF_PASSWORD_PIN) {
      setIsPatientMode(false);
      setActiveScreen('dashboard');
      return true;
    }
    return false;
  };

  const completeESignature = (sessionId: string, record: ESignatureRecord) => {
    const nowIso = new Date().toISOString();
    setSessions((prev) =>
      prev.map((sess) => {
        if (sess.id !== sessionId) return sess;
        return {
          ...sess,
          updatedAt: nowIso,
          status: 'Signed',
          eSignature: record,
        };
      })
    );
    setIsPatientMode(false);
    setActiveScreen('signed_outputs');
  };

  const submitFormBChecklist = (sessionId: string) => {
    const nowIso = new Date().toISOString();
    setSessions((prev) =>
      prev.map((sess) => {
        if (sess.id !== sessionId) return sess;
        const techName = sess.formB.verifiedByTechnician.trim() || 'MRI Technician';
        const record: ESignatureRecord = {
          method: 'technician_submit',
          signerName: techName,
          signatureDataUrl: sess.formB.technicianSignatureDataUrl,
          signedAtIso: nowIso,
          signedAtDisplay: formatDateTimeDDMMYYYY(nowIso),
        };
        return {
          ...sess,
          updatedAt: nowIso,
          status: 'Signed',
          eSignature: record,
        };
      })
    );
  };

  const createNewVersion = (sessionId: string) => {
    setSessions((prev) =>
      prev.map((sess) =>
        sess.id === sessionId ? createNewVersionFromSigned(sess, 'staff') : sess
      )
    );
    setActiveScreen('session_clinical');
  };

  const logEmailSent = (sessionId: string, formId: FormId, recipientEmail: string) => {
    const nowIso = new Date().toISOString();
    setSessions((prev) =>
      prev.map((sess) => {
        if (sess.id !== sessionId) return sess;
        return {
          ...sess,
          emailLogs: [
            ...sess.emailLogs,
            {
              id: `email-${Date.now()}`,
              formId,
              recipientEmail,
              sentAt: nowIso,
              sentBy: 'staff',
            },
          ],
        };
      })
    );
  };

  const updateRedAlertConfig = (config: RedAlertConfig) => {
    setRedAlertConfig(config);
  };

  const submitSignUpRequest = (req: {
    employeeId: string;
    name: string;
    designation: string;
    password: string;
  }): StaffSignUpRequest => {
    const newReq: StaffSignUpRequest = {
      id: `req-${Date.now()}`,
      employeeId: req.employeeId.trim(),
      name: req.name.trim(),
      designation: req.designation.trim(),
      password: req.password,
      createdAt: new Date().toISOString(),
      status: 'Pending approval',
    };
    setSignUpRequests((prev) => [newReq, ...prev]);
    return newReq;
  };

  const reviewAccountRequest = (
    requestId: string,
    decision: 'Approved' | 'Rejected',
    reviewComment = ''
  ) => {
    const reviewer = currentStaffUser?.name || 'Department Admin';
    const next = applyAdminApprovalDecision(
      signUpRequests,
      staffAccounts,
      requestId,
      decision,
      reviewer,
      reviewComment
    );
    setSignUpRequests(next.requests);
    setStaffAccounts(next.accounts);
  };

  const setStaffAccountStatus = (
    accountId: string,
    nextStatus: 'Active' | 'Revoked',
    reason = ''
  ) => {
    const actor = currentStaffUser?.name || 'Department Admin';
    const next = toggleStaffAccountRevocation(
      staffAccounts,
      signUpRequests,
      accountId,
      nextStatus,
      actor,
      reason
    );
    setStaffAccounts(next.accounts);
    setSignUpRequests(next.requests);
  };

  const resetDemoData = () => {
    const seeded = createInitialSeedSessions();
    setSessions(seeded);
    setRedAlertConfig(DEFAULT_RED_ALERT_CONFIG);
    setSignUpRequests([]);
    setStaffAccounts(createInitialStaffAccounts());
    setCurrentStaffUser(null);
    setZoomLevelState(100);
    setIsPatientMode(false);
    setActiveSessionId(null);
    setActiveScreen('dashboard');
    localStorage.removeItem(STORAGE_KEYS.SESSIONS);
    localStorage.removeItem(STORAGE_KEYS.ALERT_CONFIG);
    localStorage.removeItem(STORAGE_KEYS.SIGNUP_REQUESTS);
    localStorage.removeItem(STORAGE_KEYS.STAFF_ACCOUNTS);
    localStorage.removeItem(STORAGE_KEYS.STAFF_USER);
    localStorage.removeItem(STORAGE_KEYS.ZOOM);
    localStorage.removeItem(STORAGE_KEYS.PATIENT_LOCK);
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_SESSION);
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_SCREEN);
  };

  return (
    <AppContext.Provider
      value={{
        isStaffLoggedIn,
        currentStaffUser,
        isPatientMode,
        activeScreen,
        activeSessionId,
        activeSession,
        activeFormIndex,
        activePatientSubStep,
        selectedESignMethod,
        sessions,
        redAlertConfig,
        zoomLevel,
        setZoomLevel,
        stepZoom,
        loginStaff,
        loginAdmin,
        logoutStaff,
        navigateTo,
        setActiveFormIndex,
        setActivePatientSubStep,
        setSelectedESignMethod,
        createSession,
        updateSession,
        submitDoctorReview,
        handToPatient,
        unlockPatientModeWithPin,
        completeESignature,
        submitFormBChecklist,
        createNewVersion,
        logEmailSent,
        updateRedAlertConfig,
        staffAccounts,
        signUpRequests,
        submitSignUpRequest,
        reviewAccountRequest,
        setStaffAccountStatus,
        resetDemoData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
