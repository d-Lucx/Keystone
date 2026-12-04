import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Layers, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  CalculatorInputs,
  DEFAULT_INPUTS,
  calculateMortgageAndRentVsBuy,
  formatCurrency,
} from '../utils/mortgageMath';
import {
  MAX_WHATIF_PROFILES,
  WhatIfProfile,
  createWhatIfProfile,
  loadWhatIfProfiles,
  saveWhatIfProfiles,
} from '../utils/whatIfProfiles';

interface WhatIfManagerProps {
  inputs: CalculatorInputs;
  selectedYear: number;
  currentNetBuyAdvantage: number;
  onApplyProfile: (inputs: CalculatorInputs, selectedYear: number) => void;
}

function inputsMatch(a: CalculatorInputs, b: CalculatorInputs): boolean {
  return (Object.keys(DEFAULT_INPUTS) as (keyof CalculatorInputs)[]).every(
    (key) => a[key] === b[key]
  );
}

export function WhatIfManager({
  inputs,
  selectedYear,
  currentNetBuyAdvantage,
  onApplyProfile,
}: WhatIfManagerProps) {
  const [profiles, setProfiles] = useState<WhatIfProfile[]>(() => loadWhatIfProfiles());
  const [isCreating, setIsCreating] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isCreating) {
      nameInputRef.current?.focus();
    }
  }, [isCreating]);

  const atCapacity = profiles.length >= MAX_WHATIF_PROFILES;

  const computedProfiles = useMemo(() => {
    return profiles.map((profile) => {
      const calc = calculateMortgageAndRentVsBuy(profile.inputs);
      const idx = Math.min(calc.yearly.length - 1, Math.max(0, profile.selectedYear - 1));
      const point = calc.yearly[idx];
      return {
        profile,
        point,
        breakEvenYear: calc.breakEvenYear,
      };
    });
  }, [profiles]);

  const handleSaveNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (atCapacity) return;
    const finalName = nameDraft.trim() || `What-If #${profiles.length + 1}`;
    const created = createWhatIfProfile(finalName, inputs, selectedYear);
    const updated = [...profiles, created].slice(0, MAX_WHATIF_PROFILES);
    setProfiles(updated);
    saveWhatIfProfiles(updated);
    setNameDraft('');
    setIsCreating(false);
  };

  const handleQuickCreateFirst = () => {
    if (atCapacity) return;
    const created = createWhatIfProfile(`What-If #${profiles.length + 1}`, inputs, selectedYear);
    const updated = [...profiles, created].slice(0, MAX_WHATIF_PROFILES);
    setProfiles(updated);
    saveWhatIfProfiles(updated);
  };

  const handleOverwrite = (id: string) => {
    const updated = profiles.map((p) =>
      p.id === id
        ? {
            ...p,
            inputs: { ...inputs },
            selectedYear: Math.max(1, Math.min(inputs.loanTermYears, selectedYear)),
          }
        : p
    );
    setProfiles(updated);
    saveWhatIfProfiles(updated);
  };

  const handleDelete = (id: string) => {
    const updated = profiles.filter((p) => p.id !== id);
    setProfiles(updated);
    saveWhatIfProfiles(updated);
  };

  return (
    <section
      id="what-if-manager"
      aria-label="What-If scenario manager"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-start gap-2.5 min-w-0">
          <Layers className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900">
              What-If Scenario Manager
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Save up to {MAX_WHATIF_PROFILES} profiles (all sliders + Year {selectedYear} horizon) and switch to compare net wealth
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {profiles.length}/{MAX_WHATIF_PROFILES} slots
          </span>
          {!isCreating && (
            <button
              type="button"
              onClick={() => setIsCreating(true)}
              disabled={atCapacity}
              title={
                atCapacity
                  ? 'Maximum 3 What-If profiles saved. Update or delete a slot first.'
                  : 'Save current inputs and selected year as a What-If profile'
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Save What-If
            </button>
          )}
        </div>
      </div>

      {isCreating && (
        <form
          onSubmit={handleSaveNew}
          className="border border-slate-200 bg-slate-50/70 rounded-lg p-3.5 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <input
              ref={nameInputRef}
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setIsCreating(false);
                  setNameDraft('');
                }
              }}
              placeholder={`e.g., 15Y Fast Payoff (or What-If #${profiles.length + 1})`}
              maxLength={42}
              aria-label="What-If profile name"
              className="flex-1 px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
            <div className="flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsCreating(false);
                  setNameDraft('');
                }}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                Save Profile
              </button>
            </div>
          </div>
          <div className="text-[11px] font-mono text-slate-500 tabular-nums">
            Captures Year {selectedYear} · {formatCurrency(inputs.homePrice, true)} ·{' '}
            {inputs.downPaymentPercent.toFixed(0)}% down · {inputs.interestRate.toFixed(2)}% ·{' '}
            {inputs.loanTermYears}Y · Opp {inputs.opportunityCostRate.toFixed(2)}%
          </div>
        </form>
      )}

      {profiles.length === 0 && !isCreating ? (
        <div className="border border-dashed border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/40">
          <div className="text-xs text-slate-600">
            No What-If profiles saved yet. Capture your current setup (Year {selectedYear},{' '}
            {formatCurrency(inputs.homePrice, true)}, {inputs.interestRate.toFixed(2)}%) to benchmark alternative scenarios.
          </div>
          <button
            type="button"
            onClick={handleQuickCreateFirst}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Capture What-If #1
          </button>
        </div>
      ) : (
        profiles.length > 0 && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {computedProfiles.map(({ profile, point }) => {
                const isActive =
                  inputsMatch(inputs, profile.inputs) &&
                  selectedYear === profile.selectedYear;
                const buyLeads = point.netBuyAdvantage >= 0;
                const wealthDeltaVsCurrent = point.netBuyAdvantage - currentNetBuyAdvantage;

                return (
                  <div
                    key={profile.id}
                    className={`rounded-lg border transition-colors flex flex-col justify-between ${
                      isActive
                        ? 'border-teal-700 bg-teal-50/50'
                        : 'border-slate-200 bg-slate-50/40 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => onApplyProfile(profile.inputs, profile.selectedYear)}
                      className="w-full p-3.5 text-left space-y-2.5 cursor-pointer flex-1"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className={`text-xs font-semibold truncate ${
                            isActive ? 'text-teal-950' : 'text-slate-900'
                          }`}
                        >
                          {profile.name}
                        </span>
                        <span className="font-mono text-[11px] font-medium text-slate-600 tabular-nums shrink-0">
                          Yr {profile.selectedYear}
                        </span>
                      </div>

                      <div className="text-[11px] font-mono text-slate-500 tabular-nums truncate">
                        {formatCurrency(profile.inputs.homePrice, true)} ·{' '}
                        {profile.inputs.downPaymentPercent.toFixed(0)}% dn ·{' '}
                        {profile.inputs.interestRate.toFixed(2)}% · {profile.inputs.loanTermYears}Y ·{' '}
                        Opp {profile.inputs.opportunityCostRate.toFixed(1)}%
                      </div>

                      <div className="pt-2 border-t border-slate-200/70 space-y-1 tabular-nums">
                        <div className="flex items-baseline justify-between text-xs">
                          <span className="text-slate-500">Net Wealth Lead</span>
                          <span
                            className={`font-mono font-semibold ${
                              buyLeads ? 'text-teal-700' : 'text-amber-700'
                            }`}
                          >
                            {buyLeads ? 'Buy +' : 'Rent +'}
                            {formatCurrency(Math.abs(point.netBuyAdvantage), true)}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between text-[11px] text-slate-500">
                          <span>Buyer {formatCurrency(point.buyerTotalWealth, true)}</span>
                          <span>Renter {formatCurrency(point.renterPortfolio, true)}</span>
                        </div>
                      </div>
                    </button>

                    <div className="px-3.5 py-2 border-t border-slate-200/70 flex items-center justify-between gap-2 text-[11px] tabular-nums">
                      <span
                        className={
                          isActive
                            ? 'font-medium text-teal-800'
                            : 'text-slate-600'
                        }
                      >
                        {isActive
                          ? 'Active profile'
                          : `Net lead ${wealthDeltaVsCurrent >= 0 ? '+' : ''}${formatCurrency(
                              wealthDeltaVsCurrent,
                              true
                            )} vs. now`}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOverwrite(profile.id)}
                          title={`Update "${profile.name}" with current inputs and Year ${selectedYear}`}
                          aria-label={`Update ${profile.name} with current state`}
                          className="p-1 text-slate-400 hover:text-teal-700 rounded transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(profile.id)}
                          title={`Delete ${profile.name}`}
                          aria-label={`Delete ${profile.name}`}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {atCapacity && (
              <p className="text-[11px] text-slate-500">
                All 3 What-If slots are filled. Click any card to switch to it, use the refresh icon to overwrite with current inputs, or delete a slot.
              </p>
            )}
          </div>
        )
      )}
    </section>
  );
}
