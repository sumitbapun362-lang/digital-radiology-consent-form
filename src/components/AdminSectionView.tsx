import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Lock,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEMO_ADMIN_CREDENTIALS } from '../data/demoSampleData';
import { SignUpApprovalStatus } from '../types/consent';
import { formatDateTimeDDMMYYYY } from '../utils/rules';

const APPROVAL_TABS: Array<'All' | SignUpApprovalStatus> = [
  'All',
  'Pending approval',
  'Approved',
  'Rejected',
  'Revoked',
];

export function AdminSectionView() {
  const {
    currentStaffUser,
    loginAdmin,
    staffAccounts,
    signUpRequests,
    reviewAccountRequest,
    setStaffAccountStatus,
    navigateTo,
  } = useApp();

  // Admin Login Gate (shown when signed in as non-Admin staff)
  const [adminUser, setAdminUser] = useState('admin');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminLoginError, setAdminLoginError] = useState('');

  // Admin Dashboard & Approval state
  const [adminSubTab, setAdminSubTab] = useState<'directory' | 'approvals'>('directory');
  const [userSearch, setUserSearch] = useState('');
  const [approvalFilter, setApprovalFilter] = useState<'All' | SignUpApprovalStatus>('All');
  const [comments, setComments] = useState<Record<string, string>>({});
  const [revokeReasons, setRevokeReasons] = useState<Record<string, string>>({});

  const counts = useMemo(() => {
    return {
      totalUsers: staffAccounts.length,
      activeUsers: staffAccounts.filter((a) => a.status === 'Active').length,
      revokedUsers: staffAccounts.filter((a) => a.status === 'Revoked').length,
      pendingApprovals: signUpRequests.filter((r) => r.status === 'Pending approval').length,
    };
  }, [staffAccounts, signUpRequests]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return staffAccounts;
    return staffAccounts.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.employeeId.toLowerCase().includes(q) ||
        a.designation.toLowerCase().includes(q)
    );
  }, [staffAccounts, userSearch]);

  const filteredRequests = useMemo(() => {
    if (approvalFilter === 'All') return signUpRequests;
    return signUpRequests.filter((r) => r.status === approvalFilter);
  }, [signUpRequests, approvalFilter]);

  const handleAdminGateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = loginAdmin(adminUser, adminPassword);
    if (!res.ok) {
      setAdminLoginError(res.error || 'Invalid Admin credentials.');
      return;
    }
    setAdminLoginError('');
    setAdminPassword('');
  };

  if (currentStaffUser?.role !== 'Admin') {
    return (
      <main className="max-w-xl mx-auto px-6 py-10 space-y-6">
        <button
          type="button"
          onClick={() => navigateTo('dashboard', null)}
          className="min-h-[56px] px-4 inline-flex items-center gap-2 bg-white border border-slate-300 rounded-lg text-slate-800 font-medium"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          Back to Sessions
        </button>

        <section className="bg-white border border-slate-200 rounded-xl p-8 space-y-5">
          <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
            <Lock className="w-6 h-6 text-blue-700" aria-hidden="true" />
            <div>
              <h1 className="text-xl font-bold text-slate-900">Admin Login</h1>
              <p className="text-sm text-slate-600">
                Sign in with Admin credentials to manage app users, approvals, and access revocation.
              </p>
            </div>
          </div>

          <form onSubmit={handleAdminGateSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-gate-user" className="block text-sm font-semibold text-slate-700 mb-1.5">
                Admin Username
              </label>
              <input
                id="admin-gate-user"
                type="text"
                value={adminUser}
                onChange={(e) => setAdminUser(e.target.value)}
                className="w-full min-h-[56px] px-4 border border-slate-300 rounded-lg text-slate-900"
                placeholder="admin"
                required
              />
            </div>

            <div>
              <label htmlFor="admin-gate-pass" className="block text-sm font-semibold text-slate-700 mb-1.5">
                Admin Password / PIN
              </label>
              <input
                id="admin-gate-pass"
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="w-full min-h-[56px] px-4 border border-slate-300 rounded-lg text-slate-900"
                placeholder="Enter 1234"
                required
              />
            </div>

            {adminLoginError && (
              <div role="alert" className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm font-medium">
                {adminLoginError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setAdminUser(DEMO_ADMIN_CREDENTIALS.username);
                  setAdminPassword(DEMO_ADMIN_CREDENTIALS.password);
                  setAdminLoginError('');
                }}
                className="min-h-[56px] px-4 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-semibold text-sm rounded-lg whitespace-nowrap"
              >
                Fill Demo Admin
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[56px] bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg text-base"
              >
                Sign in as Admin
              </button>
            </div>
          </form>

          <p className="text-xs text-slate-500 pt-2 border-t border-slate-200">
            Demo Admin credentials: admin / 1234
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-4 xl:px-6 py-6 space-y-6 pb-14">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigateTo('dashboard', null)}
            className="min-h-[56px] px-4 inline-flex items-center gap-2 bg-white border border-slate-300 rounded-lg text-slate-800 font-medium"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            Sessions
          </button>
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-blue-700" aria-hidden="true" />
              <h1 className="text-2xl font-bold text-slate-900">Admin Console</h1>
            </div>
            <p className="text-sm text-slate-600 mt-0.5">
              {counts.activeUsers} active users · {counts.revokedUsers} revoked · {counts.pendingApprovals} pending approvals
            </p>
          </div>
        </div>

        {/* Admin Sub-Section Switcher */}
        <div
          role="tablist"
          aria-label="Admin Sections"
          className="inline-flex items-center bg-slate-100 p-1.5 rounded-lg border border-slate-200"
        >
          <button
            type="button"
            role="tab"
            aria-selected={adminSubTab === 'directory'}
            onClick={() => setAdminSubTab('directory')}
            className={`min-h-[56px] px-5 rounded-md text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap ${
              adminSubTab === 'directory'
                ? 'bg-blue-700 text-white'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Users className="w-4 h-4" aria-hidden="true" />
            <span>Users Dashboard ({counts.totalUsers})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={adminSubTab === 'approvals'}
            onClick={() => setAdminSubTab('approvals')}
            className={`min-h-[56px] px-5 rounded-md text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap ${
              adminSubTab === 'approvals'
                ? 'bg-blue-700 text-white'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Clock className="w-4 h-4" aria-hidden="true" />
            <span>
              Approval Section
              {counts.pendingApprovals > 0 ? ` (${counts.pendingApprovals})` : ''}
            </span>
          </button>
        </div>
      </div>

      {/* SECTION 1: Users Already in the App Dashboard (Active + Revoke) */}
      {adminSubTab === 'directory' && (
        <section aria-label="Users Dashboard" className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="relative flex-1 min-w-[260px]">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <label htmlFor="admin-user-search" className="sr-only">
                Search staff by name, employee ID, or designation
              </label>
              <input
                id="admin-user-search"
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by employee ID, name, or designation..."
                className="w-full min-h-[56px] pl-11 pr-4 text-base bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              />
            </div>

            {counts.pendingApprovals > 0 && (
              <button
                type="button"
                onClick={() => setAdminSubTab('approvals')}
                className="min-h-[56px] px-5 bg-blue-50 border border-blue-300 hover:bg-blue-100 text-blue-800 font-semibold rounded-lg text-sm whitespace-nowrap"
              >
                Review {counts.pendingApprovals} Pending Request{counts.pendingApprovals > 1 ? 's' : ''} →
              </button>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-600">
                    <th className="py-3.5 px-4">Employee ID</th>
                    <th className="py-3.5 px-4">Name &amp; Designation</th>
                    <th className="py-3.5 px-4">Origin</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Access Control</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredUsers.map((acct) => (
                    <tr key={acct.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3.5 px-4 font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                        {acct.employeeId}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{acct.name}</div>
                        <div className="text-xs text-slate-500">{acct.designation}</div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                        {acct.source}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {acct.status === 'Active' ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-blue-700">
                            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Active (Working)</span>
                          </span>
                        ) : (
                          <div>
                            <span className="inline-flex items-center gap-1.5 font-semibold text-red-700">
                              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>Revoked (Blocked)</span>
                            </span>
                            {acct.revokeReason && (
                              <div className="text-xs text-red-700 mt-0.5">{acct.revokeReason}</div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {acct.status === 'Active' ? (
                          <div className="inline-flex items-center gap-2">
                            <label htmlFor={`revoke-reason-${acct.id}`} className="sr-only">
                              Reason to revoke {acct.name}
                            </label>
                            <input
                              id={`revoke-reason-${acct.id}`}
                              type="text"
                              value={revokeReasons[acct.id] || ''}
                              onChange={(e) =>
                                setRevokeReasons((prev) => ({
                                  ...prev,
                                  [acct.id]: e.target.value,
                                }))
                              }
                              placeholder="Optional reason..."
                              className="min-h-[56px] w-40 px-3 text-xs border border-slate-300 rounded-lg bg-slate-50 text-slate-900"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setStaffAccountStatus(
                                  acct.id,
                                  'Revoked',
                                  revokeReasons[acct.id] || ''
                                )
                              }
                              className="min-h-[56px] px-4 bg-white border-2 border-red-300 hover:bg-red-50 text-red-700 font-semibold rounded-lg text-xs xl:text-sm whitespace-nowrap"
                            >
                              Revoke Access
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setStaffAccountStatus(acct.id, 'Active', '')}
                            className="min-h-[56px] px-4 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg text-xs xl:text-sm inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <RotateCcw className="w-4 h-4" aria-hidden="true" />
                            Restore Access
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* SECTION 2: Approval Section */}
      {adminSubTab === 'approvals' && (
        <section aria-label="Approval Section" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">Sign-Up Account Approvals</h2>
            <div className="flex items-center gap-1.5 bg-slate-100 p-1.5 rounded-lg border border-slate-200 overflow-x-auto">
              {APPROVAL_TABS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setApprovalFilter(st)}
                  className={`min-h-[56px] px-3.5 text-sm font-medium rounded-md whitespace-nowrap ${
                    approvalFilter === st
                      ? 'bg-white text-blue-700 font-semibold border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {filteredRequests.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
              <p className="text-lg font-semibold text-slate-800">
                No account approval requests {approvalFilter !== 'All' ? `with status "${approvalFilter}"` : 'yet'}
              </p>
              <p className="text-sm text-slate-600">
                New accounts submitted from the Sign Up tab on the login screen appear here for Admin review.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredRequests.map((req) => (
                <article
                  key={req.id}
                  aria-label={`Account request for ${req.name}`}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular text-sm font-bold text-blue-700">
                          {req.employeeId}
                        </span>
                        <h3 className="text-lg font-bold text-slate-900">{req.name}</h3>
                      </div>
                      <p className="text-sm text-slate-600 mt-0.5">
                        Designation: <span className="font-medium text-slate-800">{req.designation}</span> · Submitted{' '}
                        <span className="font-mono-tabular">{formatDateTimeDDMMYYYY(req.createdAt)}</span>
                      </p>
                    </div>

                    <div>
                      {req.status === 'Pending approval' && (
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700">
                          <Clock className="w-4 h-4" aria-hidden="true" />
                          Pending approval
                        </span>
                      )}
                      {req.status === 'Approved' && (
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-800">
                          <CheckCircle2 className="w-4 h-4 text-blue-700" aria-hidden="true" />
                          Approved (Can log in)
                        </span>
                      )}
                      {req.status === 'Rejected' && (
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700">
                          <XCircle className="w-4 h-4 text-red-700" aria-hidden="true" />
                          Rejected (Access denied)
                        </span>
                      )}
                      {req.status === 'Revoked' && (
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700">
                          <ShieldAlert className="w-4 h-4 text-red-700" aria-hidden="true" />
                          Revoked (Access denied)
                        </span>
                      )}
                    </div>
                  </div>

                  {req.status === 'Pending approval' ? (
                    <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center gap-3">
                      <div className="flex-1 min-w-[260px]">
                        <label htmlFor={`comment-${req.id}`} className="sr-only">
                          Admin review comment for {req.name}
                        </label>
                        <input
                          id={`comment-${req.id}`}
                          type="text"
                          value={comments[req.id] || ''}
                          onChange={(e) =>
                            setComments((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          placeholder="Optional Admin review note / rejection reason..."
                          className="w-full min-h-[56px] px-4 text-sm border border-slate-300 rounded-lg bg-slate-50 text-slate-900"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          reviewAccountRequest(req.id, 'Approved', comments[req.id] || '')
                        }
                        className="min-h-[56px] px-6 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg inline-flex items-center gap-2 text-sm"
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          reviewAccountRequest(req.id, 'Rejected', comments[req.id] || '')
                        }
                        className="min-h-[56px] px-6 bg-white border-2 border-red-300 hover:bg-red-50 text-red-700 font-semibold rounded-lg inline-flex items-center gap-2 text-sm"
                      >
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                        Reject
                      </button>
                    </div>
                  ) : (
                    <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
                      <div>
                        Reviewed by <span className="font-semibold text-slate-800">{req.reviewedBy}</span>
                        {req.reviewedAt ? ` on ${formatDateTimeDDMMYYYY(req.reviewedAt)}` : ''}
                        {req.reviewComment ? ` · Note: "${req.reviewComment}"` : ''}
                      </div>
                      {req.status === 'Rejected' && (
                        <button
                          type="button"
                          onClick={() =>
                            reviewAccountRequest(req.id, 'Approved', req.reviewComment || '')
                          }
                          className="min-h-[56px] px-4 border border-slate-300 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700"
                        >
                          Approve Instead
                        </button>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
