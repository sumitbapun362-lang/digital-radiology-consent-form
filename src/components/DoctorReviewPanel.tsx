import React, { useState } from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DoctorReviewDecision } from '../types/consent';
import { evaluateRedAlerts, formatDateTimeDDMMYYYY } from '../utils/rules';
import { SpeechToTextField } from './SpeechToTextField';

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
      navigateTo(isFormBSession ? 'session_clinical' : 'explanation_capture', activeSession.id);
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-6 py-4 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigateTo('session_clinical', activeSession.id)}
          className="min-h-[56px] px-4 inline-flex items-center gap-2 bg-white border border-slate-300 rounded-lg text-slate-800 font-medium"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          Back to Clinical Forms
        </button>
        <div className="text-right">
          <div className="text-sm font-semibold text-slate-900">
            {activeSession.demographics.name} ({activeSession.demographics.uhid})
          </div>
          <div className="text-xs text-slate-600">Status: {activeSession.status}</div>
        </div>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-start gap-3 border-b border-slate-200 pb-3">
          <AlertTriangle className="w-6 h-6 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Doctor / Radiologist Review Gate
            </h1>
            <p className="text-sm text-slate-600">
              {isFormBSession
                ? 'MRI Safety Checklist submission is blocked until a reviewing doctor or radiologist clears all active safety alerts.'
                : 'Patient hand-over is blocked until a reviewing doctor or radiologist clears all active safety alerts.'}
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
                ? 'No active red alerts remain. Return to Form B to complete and submit.'
                : 'No active red alerts remain. You may proceed to Video Hand-Over.'}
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
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-blue-700 shrink-0" aria-hidden="true" />
            <div>
              <span className="font-semibold text-slate-900">
                Last Review Recorded ({formatDateTimeDDMMYYYY(activeSession.doctorReview.timestamp)}):
              </span>{' '}
              {activeSession.doctorReview.decision} by {activeSession.doctorReview.reviewerName}
              {activeSession.doctorReview.comments ? ` — "${activeSession.doctorReview.comments}"` : ''}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 pt-2 border-t border-slate-200">
          <div>
            <label htmlFor="dr-reviewer" className="block text-sm font-semibold text-slate-800 mb-1">
              Reviewing Doctor / Radiologist Name *
            </label>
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
            <div className="grid grid-cols-3 gap-3">
              {(
                [
                  'Cleared to proceed',
                  'Not cleared',
                  'Needs further evaluation',
                ] as const
              ).map((opt) => {
                const selected = decision === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setDecision(opt)}
                    className={`min-h-[56px] px-4 rounded-lg font-semibold text-sm border-2 transition-colors ${
                      selected
                        ? opt === 'Cleared to proceed'
                          ? 'bg-blue-700 text-white border-blue-700'
                          : 'bg-red-700 text-white border-red-700'
                        : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {opt}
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
              className="min-h-[56px] px-8 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg"
            >
              Save Doctor Review Decision
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
