import React from 'react';
import { AlertTriangle, Calculator, CheckCircle2 } from 'lucide-react';
import { PatientDemographics, RedAlertConfig } from '../types/consent';
import { calculateEgfr } from '../utils/rules';

interface EgfrCalculatorPanelProps {
  demographics: PatientDemographics;
  redAlertConfig: RedAlertConfig;
  onHeightChange?: (heightCm: string) => void;
  disabled?: boolean;
}

export function EgfrCalculatorPanel({
  demographics,
  redAlertConfig,
  onHeightChange,
  disabled = false,
}: EgfrCalculatorPanelProps) {
  const numericAge =
    typeof demographics.age === 'number' ? demographics.age : Number(demographics.age);
  const isPediatric =
    demographics.age !== '' && !Number.isNaN(numericAge) && numericAge < 18;

  const egfr = calculateEgfr({
    serumCreatinine: demographics.serumCreatinine,
    age: demographics.age,
    sex: demographics.sex,
    heightCm: demographics.heightCm,
  });

  const threshold = redAlertConfig.egfrThresholdMlMin;
  const needsClinicalReview =
    Boolean(egfr && !egfr.needsHeightForPediatric && redAlertConfig.flagEgfr && egfr.value < threshold);

  return (
    <div
      data-testid="egfr-calculator-panel"
      className={`border rounded-lg p-3.5 flex flex-col justify-between gap-2 min-h-[82px] ${
        needsClinicalReview
          ? 'bg-red-50 border-red-300'
          : egfr && !egfr.needsHeightForPediatric
            ? 'bg-emerald-50/70 border-emerald-300'
            : 'bg-slate-50 border-slate-300'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-700">
          <Calculator className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
          <span>eGFR Calculator</span>
        </div>
      </div>

      {isPediatric && onHeightChange && (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="egfr-height-cm" className="text-xs font-semibold text-slate-700 shrink-0">
            Height (cm) for Pediatric eGFR:
          </label>
          <input
            id="egfr-height-cm"
            type="number"
            min={30}
            max={220}
            step="0.5"
            disabled={disabled}
            value={demographics.heightCm || ''}
            onChange={(e) => onHeightChange(e.target.value)}
            placeholder="e.g. 130"
            className="w-28 min-h-[40px] px-2.5 text-sm border border-slate-300 rounded-md bg-white font-mono-tabular"
          />
          {!disabled && (
            <button
              type="button"
              onClick={() => onHeightChange('130')}
              className="min-h-[40px] px-3 bg-white hover:bg-blue-50 border border-blue-300 text-blue-800 text-xs font-semibold rounded-md"
            >
              Use Demo (130 cm)
            </button>
          )}
        </div>
      )}

      {!egfr ? (
        <p className="text-xs text-slate-600">
          Enter valid Age, Sex, and Serum Creatinine (mg/dL) to calculate eGFR automatically.
        </p>
      ) : egfr.needsHeightForPediatric ? (
        <p className="text-xs font-medium text-amber-800">
          Patient is under 18 years — enter Height (cm) above to calculate eGFR.
        </p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <span
              data-testid="egfr-numeric-value"
              className={`text-xl font-bold font-mono-tabular ${
                needsClinicalReview ? 'text-red-800' : 'text-slate-900'
              }`}
            >
              {egfr.value.toFixed(1)}
            </span>
            <span className="text-xs font-medium text-slate-600">mL/min/1.73 m²</span>
            {egfr.femaleEquivalent !== undefined && egfr.maleEquivalent !== undefined && (
              <span className="text-[11px] text-slate-600 ml-1">
                (Female eq: {egfr.femaleEquivalent} / Male eq: {egfr.maleEquivalent})
              </span>
            )}
          </div>

          {redAlertConfig.flagEgfr ? (
            needsClinicalReview ? (
              <div
                data-testid="egfr-status-review"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-700 text-white text-xs font-semibold"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>eGFR &lt; {threshold} — Needs Clinical Review</span>
              </div>
            ) : (
              <div
                data-testid="egfr-status-proceed"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-700 text-white text-xs font-semibold"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>eGFR ≥ {threshold} — Can Proceed</span>
              </div>
            )
          ) : (
            <span className="text-xs text-slate-600">eGFR review rule disabled</span>
          )}
        </div>
      )}
    </div>
  );
}
