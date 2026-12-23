import React, { useState } from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEMO_DOCTOR_REVIEW } from '../data/demoSampleData';
import { DoctorReviewDecision } from '../types/consent';
import { evaluateRedAlerts, formatDateTimeDDMMYYYY } from '../utils/rules';
import { SpeechToTextField } from './SpeechToTextField';

const DECISION_OPTIONS: Array<{
  value: DoctorReviewDecision;
  sublabel: string;
}> = [
  { value: 'Cleared to proceed', sublabel: 'Unlock further form completion' },
  { value: 'Not cleared', sublabel: 'Reject this form' },
  { value: 'Needs further evaluation', sublabel: 'Put form on Pending' },
];

export function DoctorReviewPanel() {
  const { activeSession, redAlertConfig, submitDoctorReview, navigateTo } = useApp();

  const [reviewerName, setReviewerName] = useState(
    activeSession?.doctorReview.reviewerName || ''
  );
  const [decision, setDecision] = useState<DoctorReviewDecision | ''>(
    activeSession?.doctorReview.decision || ''
  );
  const [comments, setComments] = useState(activeSession?.doctorReview.comments || '');
  const [error, setError] = useState('');

  if (!activeSession) {
    return null;
  }

  const alerts = evaluateRedAlerts(activeSession, redAlertConfig);
  const isFormBSession = activeSession.selectedForms.includes('B');
  const isRejected = activeSession.doctorReview.decision === 'Not cleared';
  const isPending = activeSession.doctorReview.decision === 'Needs further evaluation';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewerName.trim()) {
      setError('Reviewer typed name is required.');
      return;
    }
    if (!decision) {
      setError('Select a review decision.');
      return;
    }
    const nowIso = new Date().toISOString();
    submitDoctorReview(activeSession.id, {
      reviewerName: reviewerName.trim(),
      decision,
      comments: comments.trim(),
      timestamp: nowIso,
      alertSnapshotIds: alerts.map((a) => a.id),
    });
    setError('');
    if (decision === 'Cleared to proceed') {
      navigateTo('session_clinical', activeSession.id);
    } else {
      navigateTo('dashboard', null);
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-6 py-4 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigateTo('dashboard', null)}
            className="min-h-[56px] px-4 inline-flex items-center gap-2 bg-white border border-slate-300 rounded-lg text-slate-800 font-medium"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            Dashboard
          </button>
          <button
            type="button"
            onClick={() => navigateTo('session_clinical', activeSession.id)}
            className="min-h-[56px] px-4 inline-flex items-center gap-2 bg-white border border-slate-300 rounded-lg text-slate-800 font-medium"
          >
            View Form
          </button>
        </div>
        <div className="text-right">
          <div className="text-sm font-semibold text-slate-900">
            {activeSession.demographics.name} ({activeSession.demographics.uhid})
          </div>
          <div
            className={`text-xs font-semibold ${
              isRejected
                ? 'text-red-700'
                : isPending
                  ? 'text-amber-700'
                  : 'text-slate-600'
            }`}
          >
            Status: {activeSession.status}
          </div>
        </div>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-start gap-3 border-b border-slate-200 pb-3">
          {isRejected ? (
            <XCircle className="w-6 h-6 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          ) : isPending ? (
            <Clock className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-6 h-6 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Doctor / Radiologist Review Gate
            </h1>
            <p className="text-sm text-slate-600">
              {isFormBSession
                ? 'MRI Safety Checklist submission is blocked until a reviewing doctor or radiologist clears all active safety alerts.'
                : 'Further form completion is allowed only when Cleared to proceed. Not cleared rejects the form; Needs further evaluation places it on Pending.'}
            </p>
          </div>
        </div>

        {/* All Alerts Listed */}
        <div className="space-y-2">
          <h2 className="text-sm font-bold text-red-900">
            Active Safety Alerts ({alerts.length})
          </h2>
          {alerts.length === 0 ? (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700">
              {isFormBSession
                ? 'No active red alerts remain. Return to Form B to complete and continue.'
                : 'No active red alerts remain. Return to the form to continue filling and click Next Page.'}
            </div>
          ) : (
            <ul className="space-y-2">
              {alerts.map((alert) => (
                <li
                  key={alert.id}
                  className="p-3.5 bg-red-50 border border-red-300 rounded-lg text-sm"
                >
                  <div className="font-bold text-red-900">
                    [{alert.formId}] {alert.question} — Answer: {alert.answer}
                  </div>
                  <div className="text-red-800 mt-0.5">{alert.reason}</div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {activeSession.doctorReview.timestamp && (
          <div
            data-testid="doctor-review-last-status"
            className={`p-3.5 border rounded-lg text-sm flex items-center gap-3 ${
              isRejected
                ? 'bg-red-50 border-red-300 text-red-900'
                : isPending
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
          >
            {isRejected ? (
              <XCircle className="w-5 h-5 text-red-700 shrink-0" aria-hidden="true" />
            ) : isPending ? (
              <Clock className="w-5 h-5 text-amber-600 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-blue-700 shrink-0" aria-hidden="true" />
            )}
            <div>
              <span className="font-semibold">
                {isRejected
                  ? 'Form Rejected'
                  : isPending
                    ? 'Pending Further Evaluation'
                    : 'Last Review Recorded'}{' '}
                ({formatDateTimeDDMMYYYY(activeSession.doctorReview.timestamp)}):
              </span>{' '}
              {activeSession.doctorReview.decision} by {activeSession.doctorReview.reviewerName}
              {activeSession.doctorReview.comments ? ` — "${activeSession.doctorReview.comments}"` : ''}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 pt-2 border-t border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="dr-reviewer" className="block text-sm font-semibold text-slate-800">
              Reviewing Doctor / Radiologist Name *
            </label>
            <button
              type="button"
              data-testid="fill-demo-doctor-review"
              onClick={() => {
                setReviewerName(DEMO_DOCTOR_REVIEW.reviewerName);
                setDecision(DEMO_DOCTOR_REVIEW.decision);
                setComments(DEMO_DOCTOR_REVIEW.comments);
                setError('');
              }}
              className="min-h-[44px] px-4 bg-blue-50 hover:bg-blue-100 border border-blue-300 text-blue-800 font-semibold text-xs rounded-lg whitespace-nowrap"
            >
              Fill Demo Review
            </button>
          </div>
          <div>
            <input
              id="dr-reviewer"
              type="text"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              placeholder="e.g. Dr. Anand Mehta, MD Radiodiagnosis"
              className="w-full min-h-[56px] px-4 border border-slate-300 rounded-lg text-base"
              required
            />
          </div>

          <div>
            <span className="block text-sm font-semibold text-slate-800 mb-1.5">
              Clinical Decision *
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {DECISION_OPTIONS.map((opt) => {
                const selected = decision === opt.value;
                const activeClasses =
                  opt.value === 'Cleared to proceed'
                    ? 'bg-blue-700 text-white border-blue-700'
                    : opt.value === 'Not cleared'
                      ? 'bg-red-700 text-white border-red-700'
                      : 'bg-amber-600 text-white border-amber-600';
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDecision(opt.value)}
                    className={`min-h-[64px] px-4 py-2.5 rounded-lg font-semibold text-sm border-2 transition-colors flex flex-col items-center justify-center gap-0.5 ${
                      selected
                        ? activeClasses
                        : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span>{opt.value}</span>
                    <span
                      className={`text-xs font-medium ${
                        selected ? 'text-white/90' : 'text-slate-500'
                      }`}
                    >
                      {opt.sublabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <SpeechToTextField
              id="dr-comments"
              label="Clinical Comments / Instructions"
              rows={2}
              value={comments}
              onChange={setComments}
              placeholder="e.g. Pre-medication with oral steroid ordered; hydration protocol advised."
            />
          </div>

          {error && (
            <div role="alert" className="p-4 bg-red-50 border border-red-300 rounded-lg text-red-800 font-medium text-sm">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-4">
            <button
              type="button"
              onClick={() => navigateTo('session_clinical', activeSession.id)}
              className="min-h-[56px] px-6 border border-slate-300 rounded-lg text-slate-800 font-medium"
            >
              Return to Forms
            </button>
            <button
              type="submit"
              className={`min-h-[56px] px-8 text-white font-semibold rounded-lg ${
                decision === 'Not cleared'
                  ? 'bg-red-700 hover:bg-red-800'
                  : decision === 'Needs further evaluation'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-blue-700 hover:bg-blue-800'
              }`}
            >
              {decision === 'Not cleared'
                ? 'Reject Form'
                : decision === 'Needs further evaluation'
                  ? 'Save as Pending'
                  : 'Save Doctor Review Decision'}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
