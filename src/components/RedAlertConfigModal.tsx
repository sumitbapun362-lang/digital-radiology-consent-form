import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { RedAlertConfig } from '../types/consent';
import { DEFAULT_RED_ALERT_CONFIG } from '../utils/rules';

interface RedAlertConfigModalProps {
  open: boolean;
  onClose: () => void;
}

export function RedAlertConfigModal({ open, onClose }: RedAlertConfigModalProps) {
  const { redAlertConfig, updateRedAlertConfig } = useApp();
  const [draft, setDraft] = useState<RedAlertConfig>(redAlertConfig);

  useEffect(() => {
    if (open) {
      setDraft(redAlertConfig);
    }
  }, [open, redAlertConfig]);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateRedAlertConfig(draft);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="alert-config-title"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-6"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-8 space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 id="alert-config-title" className="text-xl font-bold text-slate-900">
              Red Alert Rules Configuration
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Defaults are clinical baselines to be confirmed by the department&apos;s radiologist.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close alert configuration"
            className="min-h-[56px] min-w-[56px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          {/* Creatinine & eGFR Clinical Review Sections */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 border border-slate-200 rounded-lg bg-slate-50 space-y-2">
              <label htmlFor="creat-threshold" className="block text-sm font-bold text-slate-900">
                Serum Creatinine Threshold (mg/dL)
              </label>
              <input
                id="creat-threshold"
                type="number"
                step="0.1"
                min="0.5"
                max="10"
                value={draft.creatinineThresholdMgDl}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    creatinineThresholdMgDl: parseFloat(e.target.value) || 1.5,
                  })
                }
                className="w-full min-h-[56px] px-4 text-base border border-slate-300 rounded-lg bg-white font-mono-tabular"
              />
              <p className="text-xs text-slate-600">
                Triggers review when Serum Creatinine &gt; {draft.creatinineThresholdMgDl} mg/dL.
              </p>
            </div>

            <div className="p-4 border border-blue-200 rounded-lg bg-blue-50/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="egfr-threshold" className="text-sm font-bold text-slate-900">
                  eGFR Review Section (mL/min/1.73 m²)
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    id="egfr-flag-toggle"
                    type="checkbox"
                    checked={draft.flagEgfr}
                    onChange={(e) => setDraft({ ...draft, flagEgfr: e.target.checked })}
                    className="w-5 h-5 accent-blue-700"
                  />
                  <span>Enabled</span>
                </label>
              </div>
              <input
                id="egfr-threshold"
                type="number"
                step="1"
                min="15"
                max="120"
                disabled={!draft.flagEgfr}
                value={draft.egfrThresholdMlMin}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    egfrThresholdMlMin: parseInt(e.target.value, 10) || 60,
                  })
                }
                className="w-full min-h-[56px] px-4 text-base border border-slate-300 rounded-lg bg-white font-mono-tabular disabled:bg-slate-100 disabled:text-slate-400"
              />
              <p className="text-xs text-slate-700">
                Default &lt; 60. If eGFR ≥ {draft.egfrThresholdMlMin}, proceed with form; if &lt; {draft.egfrThresholdMlMin}, requires Clinical Review.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ['flagImplants', 'MRI implants / foreign body items (Yes)'],
                ['flagPainReliefPump', 'Implanted pain relief pump (Yes)'],
                ['flagPregnancy', 'Pregnancy possibility (Yes)'],
                ['flagDrugAllergies', 'Drug allergies (Yes)'],
                ['flagKidneyDisease', 'Kidney disease (Yes)'],
                ['flagAsthma', 'Asthma (Yes)'],
                ['flagOperationLast6Weeks', 'Operation in last 6 weeks (Yes)'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center gap-3 p-3 border border-slate-200 rounded-lg min-h-[56px] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={draft[key]}
                  onChange={(e) => setDraft({ ...draft, [key]: e.target.checked })}
                  className="w-5 h-5 accent-blue-700"
                />
                <span className="text-sm font-medium text-slate-800">{label}</span>
              </label>
            ))}
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setDraft(DEFAULT_RED_ALERT_CONFIG)}
              className="min-h-[56px] px-5 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Restore Defaults (1.5 mg/dL · eGFR &lt; 60)
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[56px] px-5 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[56px] px-6 bg-blue-700 hover:bg-blue-800 text-white font-semibold rounded-lg text-sm"
              >
                Save Rules
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
