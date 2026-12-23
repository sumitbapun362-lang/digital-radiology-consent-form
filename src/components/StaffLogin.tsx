import React, { useState } from 'react';
import { CheckCircle2, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  DEMO_ADMIN_CREDENTIALS,
  DEMO_SIGNIN_CREDENTIALS,
  DEMO_SIGNUP_STAFF,
} from '../data/demoSampleData';
import { validateStaffSignUp } from '../utils/rules';

type AuthTab = 'signin' | 'signup' | 'admin';

export function StaffLogin() {
  const {
    loginStaff,
    loginAdmin,
    staffAccounts,
    signUpRequests,
    submitSignUpRequest,
    resetDemoData,
  } = useApp();
  const [activeTab, setActiveTab] = useState<AuthTab>('signin');

  // Sign In state
  const [username, setUsername] = useState('staff');
  const [password, setPassword] = useState('');
  const [signInError, setSignInError] = useState('');

  // Admin Login state
  const [adminUsername, setAdminUsername] = useState('admin');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminError, setAdminError] = useState('');

  // Sign Up state
  const [employeeId, setEmployeeId] = useState('');
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [signUpError, setSignUpError] = useState('');
  const [signUpSuccess, setSignUpSuccess] = useState('');

  const handleSignInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = loginStaff(username, password);
    if (!res.ok) {
      setSignInError(res.error || 'Invalid credentials.');
      return;
    }
    setSignInError('');
  };

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = loginAdmin(adminUsername, adminPassword);
    if (!res.ok) {
      setAdminError(res.error || 'Invalid Admin credentials.');
      return;
    }
    setAdminError('');
  };

  const handleSignUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSignUpSuccess('');
    const validationError = validateStaffSignUp({
      employeeId,
      name,
      designation,
      password: signUpPassword,
      confirmPassword,
      existingEmployeeIds: [
        ...staffAccounts.map((a) => a.employeeId),
        ...signUpRequests.map((r) => r.employeeId),
      ],
    });

    if (validationError) {
      setSignUpError(validationError);
      return;
    }

    const created = submitSignUpRequest({
      employeeId,
      name,
      designation,
      password: signUpPassword,
    });

    setSignUpError('');
    setSignUpSuccess(
      `Account request sent for approval for ${created.name} (${created.employeeId}, ${created.designation}).`
    );
    setEmployeeId('');
    setName('');
    setDesignation('');
    setSignUpPassword('');
    setConfirmPassword('');
  };

  const switchTab = (tab: AuthTab) => {
    setActiveTab(tab);
    setSignInError('');
    setSignUpError('');
    setAdminError('');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between px-8 py-5">
      <div className="border-b border-slate-200 pb-3">
        <p className="text-xl font-bold tracking-wide text-slate-900">RADIOLOGY DEPARTMENT</p>
      </div>

      <main className="max-w-2xl w-full mx-auto bg-white border border-slate-200 rounded-xl p-8 my-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {activeTab === 'signin' && (
              <Lock className="w-6 h-6 text-blue-700" aria-hidden="true" />
            )}
            {activeTab === 'signup' && (
              <UserPlus className="w-6 h-6 text-blue-700" aria-hidden="true" />
            )}
            {activeTab === 'admin' && (
              <ShieldCheck className="w-6 h-6 text-blue-700" aria-hidden="true" />
            )}
            <h1 className="text-2xl font-bold text-slate-900">Radiology e-Consent</h1>
          </div>

          {/* Sign In / Sign Up / Admin Switcher */}
          <div
            role="tablist"
            aria-label="Authentication Mode"
            className="inline-flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'signin'}
              onClick={() => switchTab('signin')}
              className={`min-h-[56px] px-5 rounded-md text-sm font-semibold transition-colors ${
                activeTab === 'signin'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'signup'}
              onClick={() => switchTab('signup')}
              className={`min-h-[56px] px-5 rounded-md text-sm font-semibold transition-colors ${
                activeTab === 'signup'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Sign Up
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'admin'}
              onClick={() => switchTab('admin')}
              className={`min-h-[56px] px-5 rounded-md text-sm font-semibold transition-colors ${
                activeTab === 'admin'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Admin
            </button>
          </div>
        </div>

        {activeTab === 'signin' && (
          <section aria-label="Sign In">
            <form onSubmit={handleSignInSubmit} className="space-y-4">
              <div>
                <label htmlFor="staff-username" className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Username / Employee ID
                </label>
                <input
                  id="staff-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  className="w-full min-h-[56px] px-4 text-base bg-white border border-slate-300 rounded-lg text-slate-900"
                  placeholder="staff or Employee ID"
                  required
                />
              </div>

              <div>
                <label htmlFor="staff-password" className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Password / PIN
                </label>
                <input
                  id="staff-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className="w-full min-h-[56px] px-4 text-base bg-white border border-slate-300 rounded-lg text-slate-900"
                  placeholder="Enter password or 1234"
                  required
                />
              </div>

              {signInError && (
                <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm font-medium">
                  {signInError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  data-testid="fill-demo-signin"
                  onClick={() => {
                    setUsername(DEMO_SIGNIN_CREDENTIALS.username);
                    setPassword(DEMO_SIGNIN_CREDENTIALS.password);
                    setSignInError('');
                  }}
                  className="min-h-[56px] px-5 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-semibold text-sm rounded-lg transition-colors whitespace-nowrap"
                >
                  Fill Demo Credentials
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[56px] bg-blue-700 hover:bg-blue-800 text-white font-semibold text-base rounded-lg transition-colors"
                >
                  Sign in to Staff Console
                </button>
              </div>
            </form>
          </section>
        )}

        {activeTab === 'signup' && (
          <section aria-label="Create New Account" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">Create New Account</h2>
              <button
                type="button"
                data-testid="fill-demo-signup"
                onClick={() => {
                  setEmployeeId(DEMO_SIGNUP_STAFF.employeeId);
                  setName(DEMO_SIGNUP_STAFF.name);
                  setDesignation(DEMO_SIGNUP_STAFF.designation);
                  setSignUpPassword(DEMO_SIGNUP_STAFF.password);
                  setConfirmPassword(DEMO_SIGNUP_STAFF.confirmPassword);
                  setSignUpError('');
                  setSignUpSuccess('');
                }}
                className="min-h-[44px] px-4 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-semibold text-xs rounded-lg transition-colors"
              >
                Fill Demo Account
              </button>
            </div>

            <form onSubmit={handleSignUpSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="signup-employee-id" className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Employee ID
                  </label>
                  <input
                    id="signup-employee-id"
                    type="text"
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    placeholder="e.g. EMP-1042"
                    className="w-full min-h-[56px] px-4 text-base bg-white border border-slate-300 rounded-lg text-slate-900 font-mono-tabular"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="signup-name" className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Name
                  </label>
                  <input
                    id="signup-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="w-full min-h-[56px] px-4 text-base bg-white border border-slate-300 rounded-lg text-slate-900"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="signup-designation" className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Designation
                </label>
                <input
                  id="signup-designation"
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="e.g. Radiographer / Staff Nurse / Radiologist"
                  className="w-full min-h-[56px] px-4 text-base bg-white border border-slate-300 rounded-lg text-slate-900"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="signup-password" className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <input
                    id="signup-password"
                    type="password"
                    value={signUpPassword}
                    onChange={(e) => setSignUpPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Minimum 4 characters"
                    className="w-full min-h-[56px] px-4 text-base bg-white border border-slate-300 rounded-lg text-slate-900"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="signup-confirm-password" className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    id="signup-confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Re-enter password"
                    className="w-full min-h-[56px] px-4 text-base bg-white border border-slate-300 rounded-lg text-slate-900"
                    required
                  />
                </div>
              </div>

              {signUpError && (
                <div role="alert" className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm font-medium">
                  {signUpError}
                </div>
              )}

              {signUpSuccess && (
                <div role="status" className="p-3.5 bg-blue-50 border border-blue-200 rounded-lg text-blue-900 text-sm font-medium flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-blue-700 shrink-0" aria-hidden="true" />
                  <span>{signUpSuccess}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[56px] bg-blue-700 hover:bg-blue-800 text-white font-semibold text-base rounded-lg transition-colors"
              >
                Send for Approval
              </button>
            </form>

            {signUpRequests.length > 0 && (
              <div className="pt-2 border-t border-slate-200 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Submitted Account Approval Requests ({signUpRequests.length})
                </p>
                <ul className="space-y-1.5 max-h-28 overflow-y-auto text-sm">
                  {signUpRequests.map((req) => (
                    <li
                      key={req.id}
                      className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <span className="text-slate-900 font-medium">
                        <span className="font-mono-tabular font-semibold">{req.employeeId}</span> · {req.name} ({req.designation})
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          req.status === 'Rejected' || req.status === 'Revoked'
                            ? 'text-red-700'
                            : 'text-blue-700'
                        }`}
                      >
                        {req.status === 'Approved'
                          ? 'Approved (Can log in)'
                          : req.status === 'Rejected'
                            ? 'Rejected (Access denied)'
                            : req.status === 'Revoked'
                              ? 'Revoked (Access denied)'
                              : req.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {activeTab === 'admin' && (
          <section aria-label="Admin Login" className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Admin Login</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Access active app users, pending account approvals, and user access revocation.
              </p>
            </div>

            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <div>
                <label htmlFor="admin-username" className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Admin Username
                </label>
                <input
                  id="admin-username"
                  type="text"
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  className="w-full min-h-[56px] px-4 text-base bg-white border border-slate-300 rounded-lg text-slate-900"
                  placeholder="admin"
                  required
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Admin Password / PIN
                </label>
                <input
                  id="admin-password"
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="w-full min-h-[56px] px-4 text-base bg-white border border-slate-300 rounded-lg text-slate-900"
                  placeholder="Enter 1234"
                  required
                />
              </div>

              {adminError && (
                <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm font-medium">
                  {adminError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  data-testid="fill-demo-admin"
                  onClick={() => {
                    setAdminUsername(DEMO_ADMIN_CREDENTIALS.username);
                    setAdminPassword(DEMO_ADMIN_CREDENTIALS.password);
                    setAdminError('');
                  }}
                  className="min-h-[56px] px-5 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-semibold text-sm rounded-lg transition-colors whitespace-nowrap"
                >
                  Fill Demo Admin
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[56px] bg-blue-700 hover:bg-blue-800 text-white font-semibold text-base rounded-lg transition-colors"
                >
                  Sign in to Admin Section
                </button>
              </div>
            </form>
          </section>
        )}

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-sm text-slate-500">
          <span>Demo: staff / 1234 · Admin: admin / 1234</span>
          <button
            type="button"
            onClick={() => {
              resetDemoData();
              setSignUpSuccess('');
              setSignUpError('');
              setSignInError('');
              setAdminError('');
            }}
            className="min-h-[56px] px-3 text-slate-600 hover:text-slate-900 font-medium underline"
          >
            Reset demo data
          </button>
        </div>
      </main>

      <footer className="text-xs text-slate-500 flex items-center justify-between border-t border-slate-200 pt-3">
        <span>Radiology e-Consent Prototype · Landscape Tablet Mode</span>
        <span>Simulated eSign &amp; Mock HIS/RIS</span>
      </footer>
    </div>
  );
}
