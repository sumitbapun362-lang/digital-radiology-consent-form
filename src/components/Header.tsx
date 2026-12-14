import React from 'react';
import { useApp } from '../context/AppContext';

interface HeaderProps {
  onOpenAlertConfig: () => void;
}

export function Header({ onOpenAlertConfig }: HeaderProps) {
  const {
    isStaffLoggedIn,
    isPatientMode,
    activeScreen,
    signUpRequests,
    navigateTo,
    logoutStaff,
  } = useApp();

  const pendingApprovals = signUpRequests.filter((r) => r.status === 'Pending approval').length;

  if (!isStaffLoggedIn || isPatientMode) {
    return null;
  }

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 xl:px-6 h-20 flex items-center justify-between gap-2 xl:gap-8 no-print">
      {/* Zone 1: Text-only RADIOLOGY DEPARTMENT wordmark */}
      <button
        type="button"
        onClick={() => navigateTo('dashboard', null)}
        className="text-base xl:text-xl font-bold tracking-wide text-slate-900 whitespace-nowrap shrink-0 min-h-[56px] flex items-center text-left"
      >
        RADIOLOGY DEPARTMENT
      </button>

      {/* Zone 2: Concise single-line nav links */}
      <nav className="flex items-center gap-2.5 xl:gap-5 text-sm xl:text-base font-medium text-slate-600">
        <button
          type="button"
          onClick={() => navigateTo('dashboard', null)}
          className={`min-h-[56px] px-1.5 xl:px-2 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
            activeScreen === 'dashboard'
              ? 'border-blue-700 text-blue-700 font-semibold'
              : 'border-transparent hover:text-slate-900'
          }`}
        >
          Sessions
        </button>
        <button
          type="button"
          onClick={() => navigateTo('admin', null)}
          className={`min-h-[56px] px-1.5 xl:px-2 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
            activeScreen === 'admin'
              ? 'border-blue-700 text-blue-700 font-semibold'
              : 'border-transparent hover:text-slate-900'
          }`}
        >
          {pendingApprovals > 0 ? `Admin (${pendingApprovals})` : 'Admin'}
        </button>
        <button
          type="button"
          onClick={onOpenAlertConfig}
          className="min-h-[56px] px-1.5 xl:px-2 whitespace-nowrap shrink-0 border-b-2 border-transparent hover:text-slate-900 transition-colors"
        >
          Alert Rules
        </button>
        <button
          type="button"
          onClick={() => navigateTo('about', null)}
          className={`min-h-[56px] px-1.5 xl:px-2 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
            activeScreen === 'about'
              ? 'border-blue-700 text-blue-700 font-semibold'
              : 'border-transparent hover:text-slate-900'
          }`}
        >
          About
        </button>
        <button
          type="button"
          onClick={logoutStaff}
          className="min-h-[56px] px-1.5 xl:px-2 whitespace-nowrap shrink-0 border-b-2 border-transparent text-slate-600 hover:text-slate-900 transition-colors"
        >
          Sign out
        </button>
      </nav>

      {/* Zone 3: Primary CTA */}
      <div className="shrink-0">
        <button
          type="button"
          onClick={() => navigateTo('new_session', null)}
          className="min-h-[56px] px-3.5 xl:px-5 bg-blue-700 hover:bg-blue-800 active:bg-blue-900 text-white font-semibold text-sm xl:text-base rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          New consent session
        </button>
      </div>
    </header>
  );
}
