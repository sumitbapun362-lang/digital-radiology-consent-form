import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { RedAlert } from '../types/consent';

interface RedAlertBannerProps {
  alerts: RedAlert[];
  blocks?: string[];
  onOpenDoctorReview?: () => void;
}

export function RedAlertBanner({ alerts, blocks = [], onOpenDoctorReview }: RedAlertBannerProps) {
  if (alerts.length === 0 && blocks.length === 0) return null;

  return (
    <div
      role="alert"
      className="bg-red-50 border-2 border-red-600 rounded-xl p-5 space-y-3 text-red-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <AlertTriangle className="w-6 h-6 text-red-700 shrink-0" aria-hidden="true" />
          <h2 className="text-lg font-bold text-red-900">
            Safety Alert ({alerts.length + blocks.length} active)
          </h2>
        </div>
        {alerts.length > 0 && onOpenDoctorReview && (
          <button
            type="button"
            onClick={onOpenDoctorReview}
            className="min-h-[56px] px-5 bg-red-700 hover:bg-red-800 text-white font-semibold rounded-lg text-sm"
          >
            Open Doctor / Radiologist Review Gate
          </button>
        )}
      </div>

      {blocks.length > 0 && (
        <ul className="space-y-1.5 text-sm font-semibold text-red-800">
          {blocks.map((blk, i) => (
            <li key={i} className="bg-white/80 border border-red-300 rounded-lg px-3.5 py-2.5">
              {blk}
            </li>
          ))}
        </ul>
      )}

      {alerts.length > 0 && (
        <ul className="space-y-2">
          {alerts.map((alert) => (
            <li
              key={alert.id}
              className="bg-white border border-red-200 rounded-lg px-4 py-3 text-sm leading-snug"
            >
              <span className="font-bold text-red-900">[{alert.formId}] {alert.question}:</span>{' '}
              <span className="font-semibold text-red-700">{alert.answer}</span> —{' '}
              <span className="text-slate-800">{alert.reason}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
