import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import {
  CalculatorInputs,
  FINANCIAL_ASSUMPTIONS_GUIDE,
} from '../utils/mortgageMath';

interface AssumptionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  inputs: CalculatorInputs;
}

export function AssumptionsModal({
  isOpen,
  onClose,
  inputs,
}: AssumptionsModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/45 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="assumptions-modal-title"
    >
      <div
        className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200">
          <div>
            <h2
              id="assumptions-modal-title"
              className="font-display text-lg font-semibold text-slate-900"
            >
              Financial Assumptions &amp; Model Guide
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              How each parameter shapes monthly cashflow, equity buildup, and rent-vs-buy break-even
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Financial Assumptions"
            className="p-2 -mr-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-2 divide-y divide-slate-100">
          {FINANCIAL_ASSUMPTIONS_GUIDE.map((item) => {
            const currentVal = item.inputKey ? inputs[item.inputKey] : null;
            return (
              <div key={item.id} className="py-4 space-y-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  {currentVal !== null && (
                    <span className="font-mono text-xs font-medium text-teal-800 tabular-nums shrink-0">
                      Current: {Number(currentVal).toFixed(item.unit === '%' ? 1 : 2)}
                      {item.unit}
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {item.explanation}
                </p>
                <p className="text-xs text-slate-500">
                  <span className="font-medium text-slate-700">Model impact:</span>{' '}
                  {item.modelImpact}
                </p>
              </div>
            );
          })}
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-4">
          <span className="text-xs text-slate-500">
            All figures compound monthly across your selected {inputs.loanTermYears}-year term.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
