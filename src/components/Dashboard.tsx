import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, FileText, Search, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ConsentSession, SessionStatus } from '../types/consent';
import { evaluateRedAlerts, formatDateTimeDDMMYYYY } from '../utils/rules';

const STATUS_FILTERS: Array<'All' | SessionStatus> = [
  'All',
  'Draft',
  'Awaiting doctor review',
  'Pending',
  'Rejected',
  'Signed',
];

export function Dashboard() {
  const { sessions, redAlertConfig, navigateTo, resetDemoData } = useApp();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | SessionStatus>('All');

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (statusFilter !== 'All') {
        if (statusFilter === 'Draft') {
          if (s.status !== 'Draft' && s.status !== 'Awaiting patient') return false;
        } else if (s.status !== statusFilter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        s.demographics.name.toLowerCase().includes(q) ||
        s.demographics.uhid.toLowerCase().includes(q) ||
        s.demographics.billNo.toLowerCase().includes(q)
      );
    });
  }, [sessions, searchQuery, statusFilter]);

  const counts = useMemo(() => {
    return {
      total: sessions.length,
      review: sessions.filter((s) => s.status === 'Awaiting doctor review').length,
      pending: sessions.filter((s) => s.status === 'Pending').length,
      rejected: sessions.filter((s) => s.status === 'Rejected').length,
      signed: sessions.filter((s) => s.status === 'Signed').length,
    };
  }, [sessions]);

  const openSession = (session: ConsentSession) => {
    if (session.status === 'Signed') {
      navigateTo('signed_outputs', session.id);
    } else if (
      session.status === 'Awaiting doctor review' ||
      session.status === 'Pending' ||
      session.status === 'Rejected'
    ) {
      navigateTo('doctor_review', session.id);
    } else {
      navigateTo('session_clinical', session.id);
    }
  };

  const renderStatusLabel = (session: ConsentSession) => {
    const alertCount = evaluateRedAlerts(session, redAlertConfig).length;
    if (session.status === 'Rejected') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs xl:text-sm font-semibold text-red-700">
          <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Rejected</span>
        </span>
      );
    }
    if (session.status === 'Pending') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs xl:text-sm font-semibold text-amber-700">
          <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Pending</span>
        </span>
      );
    }
    if (session.status === 'Awaiting doctor review') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs xl:text-sm font-semibold text-red-700">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Awaiting doctor review ({alertCount})</span>
        </span>
      );
    }
    if (session.status === 'Signed') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs xl:text-sm font-semibold text-slate-900">
          <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
          <span>Signed (v{session.version})</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs xl:text-sm font-medium text-slate-600">
        <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Draft (v{session.version})</span>
      </span>
    );
  };

  return (
    <main className="max-w-7xl mx-auto px-4 xl:px-6 py-5 xl:py-6 space-y-5 xl:space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Consent Sessions</h1>
          <p className="text-sm text-slate-600 mt-1">
            {counts.total} total sessions · {counts.review} awaiting doctor review · {counts.pending} pending · {counts.rejected} rejected · {counts.signed} signed
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={resetDemoData}
            className="min-h-[56px] px-5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-medium text-base rounded-lg transition-colors whitespace-nowrap"
          >
            Reset demo data
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[260px]">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <label htmlFor="session-search" className="sr-only">
            Search by patient name or UHID
          </label>
          <input
            id="session-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search patient name, UHID, or bill number..."
            className="w-full min-h-[56px] pl-11 pr-4 text-base bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
          />
        </div>

        <div className="flex items-center gap-1 bg-slate-100 p-1.5 rounded-lg overflow-x-auto">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-[56px] px-3.5 text-sm font-medium rounded-md whitespace-nowrap transition-colors ${
                statusFilter === st
                  ? 'bg-white text-blue-700 font-semibold border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Sessions Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredSessions.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <p className="text-lg font-semibold text-slate-800">No consent sessions match your filter</p>
            <p className="text-sm text-slate-600">Start a new consent session or clear your search filter.</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('All');
              }}
              className="min-h-[56px] px-6 bg-blue-700 text-white font-semibold rounded-lg"
            >
              Show all sessions
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto" data-testid="sessions-table-wrapper">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="py-3.5 px-2.5 xl:px-5">Patient Name</th>
                  <th className="py-3.5 px-2.5 xl:px-4">UHID</th>
                  <th className="py-3.5 px-2.5 xl:px-4">Forms</th>
                  <th className="py-3.5 px-2.5 xl:px-4">Last Updated</th>
                  <th className="py-3.5 px-2.5 xl:px-4">Status</th>
                  <th className="py-3.5 px-2.5 xl:px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm xl:text-base">
                {filteredSessions.map((session) => (
                  <tr key={session.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-2.5 xl:px-4 max-w-[185px] xl:max-w-[230px]">
                      <div className="font-semibold text-slate-900 truncate">{session.demographics.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5 leading-snug line-clamp-2">
                        {session.demographics.age} yrs · {session.demographics.sex}
                        {session.signer.isSurrogate
                          ? ` · Signer: ${session.signer.signerName} (${session.signer.guardianRelationship})`
                          : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-2.5 xl:px-4 font-mono-tabular text-xs xl:text-sm text-slate-800 whitespace-nowrap">
                      {session.demographics.uhid}
                    </td>
                    <td className="py-3.5 px-2.5 xl:px-4 text-xs xl:text-sm font-medium text-slate-800 whitespace-nowrap">
                      {session.selectedForms.map((f) => `Form ${f}`).join(' · ')}
                    </td>
                    <td className="py-3.5 px-2.5 xl:px-4 font-mono-tabular text-xs xl:text-sm text-slate-600 whitespace-nowrap">
                      {formatDateTimeDDMMYYYY(session.updatedAt)}
                    </td>
                    <td className="py-3.5 px-2.5 xl:px-4 whitespace-nowrap">{renderStatusLabel(session)}</td>
                    <td className="py-3.5 px-2.5 xl:px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openSession(session)}
                        className={`min-h-[56px] px-4 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                          session.status === 'Rejected'
                            ? 'bg-red-700 hover:bg-red-800'
                            : session.status === 'Pending'
                              ? 'bg-amber-600 hover:bg-amber-700'
                              : 'bg-blue-700 hover:bg-blue-800'
                        }`}
                      >
                        {session.status === 'Signed'
                          ? 'View / PDF'
                          : session.status === 'Rejected'
                            ? 'View Rejected'
                            : session.status === 'Pending'
                              ? 'Review Pending'
                              : session.status === 'Awaiting doctor review'
                                ? 'Doctor Review'
                                : 'Open'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
