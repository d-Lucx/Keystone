import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  ExternalLink,
  Info,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  CalculatorInputs,
  DEFAULT_INPUTS,
  FilingStatus,
  LoanTermYears,
  PRESET_SCENARIOS,
  PresetScenario,
  calculateMortgageAndRentVsBuy,
  formatCurrency,
} from '../utils/mortgageMath';
import {
  UserPreset,
  createUserPreset,
  loadUserPresets,
  saveUserPresets,
} from '../utils/userPresets';
import { LiveMortgageRates, fetchLiveMortgageRates } from '../utils/liveRates';
import {
  RegionalAppreciationData,
  fetchRegionalAppreciation,
} from '../utils/regionalAppreciation';

interface InlineTooltipProps {
  label: string;
  text: string;
}

function InlineTooltip({ label, text }: InlineTooltipProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <div
      ref={containerRef}
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`About ${label}`}
        aria-expanded={open}
        className="p-0.5 text-slate-400 hover:text-teal-700 focus-visible:text-teal-700 rounded transition-colors cursor-pointer"
      >
        <Info className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      {open && (
        <div
          role="tooltip"
          className="absolute left-0 bottom-full mb-2 z-30 w-60 p-2.5 text-xs leading-relaxed text-slate-100 bg-slate-900 rounded-lg shadow-lg pointer-events-none"
        >
          {text}
        </div>
      )}
    </div>
  );
}

export interface SliderControlProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  subline?: string;
  minLabel?: string;
  maxLabel?: string;
  accentColor?: string;
  tooltip?: string;
}

export function SliderControl({
  id,
  label,
  value,
  min,
  max,
  step,
  onChange,
  prefix = '',
  suffix = '',
  decimals = 0,
  subline,
  minLabel,
  maxLabel,
  accentColor = '#0F766E',
  tooltip,
}: SliderControlProps) {
  const [draft, setDraft] = useState<string>(
    decimals > 0 ? value.toFixed(decimals) : String(Math.round(value))
  );
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(
        decimals > 0
          ? value.toFixed(decimals)
          : Math.round(value).toLocaleString('en-US')
      );
    }
  }, [value, decimals, isFocused]);

  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));

  const commitDraft = () => {
    const cleaned = draft.replace(/[^0-9.]/g, '');
    const parsed = parseFloat(cleaned);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.max(min, Math.min(max * 2, parsed));
      onChange(decimals > 0 ? Number(clamped.toFixed(decimals)) : Math.round(clamped));
    } else {
      setDraft(
        decimals > 0
          ? value.toFixed(decimals)
          : Math.round(value).toLocaleString('en-US')
      );
    }
    setIsFocused(false);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex items-center gap-1.5 min-w-0">
          <label htmlFor={id} className="text-sm font-medium text-slate-800 truncate">
            {label}
          </label>
          {tooltip && <InlineTooltip label={label} text={tooltip} />}
        </div>
        <div className="flex items-center border border-slate-200 bg-slate-50/70 rounded-md px-2.5 py-1 focus-within:border-teal-700 focus-within:bg-white transition-colors">
          {prefix && (
            <span className="text-xs font-mono text-slate-500 mr-1 select-none">
              {prefix}
            </span>
          )}
          <input
            id={`${id}-input`}
            type="text"
            inputMode="decimal"
            aria-label={`${label} numeric value`}
            value={draft}
            onFocus={() => {
              setIsFocused(true);
              setDraft(decimals > 0 ? value.toFixed(decimals) : String(Math.round(value)));
            }}
            onChange={(e) => {
              const raw = e.target.value;
              setDraft(raw);
              const cleaned = raw.replace(/[^0-9.]/g, '');
              const parsed = parseFloat(cleaned);
              if (!Number.isNaN(parsed) && parsed >= min && parsed <= max * 2) {
                onChange(decimals > 0 ? Number(parsed.toFixed(decimals)) : Math.round(parsed));
              }
            }}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitDraft();
                (e.target as HTMLInputElement).blur();
              }
            }}
            className="w-24 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums bg-transparent outline-none"
          />
          {suffix && (
            <span className="text-xs font-mono text-slate-500 ml-1 select-none">
              {suffix}
            </span>
          )}
        </div>
      </div>

      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="keystone-slider"
        style={{
          background: `linear-gradient(to right, ${accentColor} 0%, ${accentColor} ${pct}%, #E2E8F0 ${pct}%, #E2E8F0 100%)`,
        }}
      />

      <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
        <span>{subline || minLabel || ''}</span>
        {maxLabel && !subline ? <span>{maxLabel}</span> : null}
      </div>
    </div>
  );
}

interface ControlPanelProps {
  inputs: CalculatorInputs;
  onChange: (next: CalculatorInputs) => void;
  onReset: () => void;
  onOpenAssumptions: () => void;
  regionalAppreciation?: RegionalAppreciationData | null;
  onRegionalAppreciationChange?: (data: RegionalAppreciationData | null) => void;
  rateStressDelta?: number;
  onRateStressDeltaChange?: (delta: number) => void;
}

function matchesPreset(inputs: CalculatorInputs, preset: PresetScenario): boolean {
  return (Object.keys(preset.inputs) as (keyof CalculatorInputs)[]).every(
    (key) => inputs[key] === preset.inputs[key]
  );
}

function matchesFullInputs(a: CalculatorInputs, b: CalculatorInputs): boolean {
  return (Object.keys(DEFAULT_INPUTS) as (keyof CalculatorInputs)[]).every(
    (key) => a[key] === b[key]
  );
}

export function ControlPanel({
  inputs,
  onChange,
  onReset,
  onOpenAssumptions,
  regionalAppreciation = null,
  onRegionalAppreciationChange,
  rateStressDelta = 1.0,
  onRateStressDeltaChange,
}: ControlPanelProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [syncTermRate, setSyncTermRate] = useState(true);
  const [compareProductsOpen, setCompareProductsOpen] = useState(false);
  const [altTerm, setAltTerm] = useState<LoanTermYears>(15);
  const [altRate, setAltRate] = useState<number>(5.85);
  const [liveRates, setLiveRates] = useState<LiveMortgageRates | null>(null);
  const [isFetchingRates, setIsFetchingRates] = useState(false);
  const [ratesError, setRatesError] = useState<string | null>(null);
  const [regionQuery, setRegionQuery] = useState('');
  const [isFetchingRegion, setIsFetchingRegion] = useState(false);
  const [regionError, setRegionError] = useState<string | null>(null);
  const [userPresets, setUserPresets] = useState<UserPreset[]>(() => loadUserPresets());
  const [isSavingPreset, setIsSavingPreset] = useState(false);
  const [presetNameDraft, setPresetNameDraft] = useState('');
  const presetNameInputRef = useRef<HTMLInputElement | null>(null);

  const TERM_RATE_OFFSET: Record<LoanTermYears, number> = {
    15: -0.65,
    20: -0.25,
    30: 0,
  };

  useEffect(() => {
    if (isSavingPreset) {
      presetNameInputRef.current?.focus();
    }
  }, [isSavingPreset]);

  const handleSavePreset = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName =
      presetNameDraft.trim() || `Saved Scenario ${userPresets.length + 1}`;
    const nextPreset = createUserPreset(finalName, inputs);
    const updated = [nextPreset, ...userPresets];
    setUserPresets(updated);
    saveUserPresets(updated);
    setPresetNameDraft('');
    setIsSavingPreset(false);
  };

  const handleDeletePreset = (id: string) => {
    const updated = userPresets.filter((p) => p.id !== id);
    setUserPresets(updated);
    saveUserPresets(updated);
  };

  const getRateForTerm = (term: LoanTermYears, rates: LiveMortgageRates): number => {
    if (term === 30) return rates.rate30;
    if (term === 15) return rates.rate15;
    return Number(((rates.rate30 + rates.rate15) / 2).toFixed(2));
  };

  const handleFetchLiveRates = async () => {
    setIsFetchingRates(true);
    setRatesError(null);
    try {
      const fetched = await fetchLiveMortgageRates();
      setLiveRates(fetched);
      const nextRate = getRateForTerm(inputs.loanTermYears, fetched);
      onChange({ ...inputs, interestRate: nextRate });
    } catch {
      setRatesError('Live rate feed unavailable right now. Please try again or adjust manually.');
    } finally {
      setIsFetchingRates(false);
    }
  };

  const handleLookupRegionAppreciation = async (customQuery?: string) => {
    const queryToUse = (customQuery ?? regionQuery).trim();
    if (queryToUse.length < 2) {
      setRegionError('Enter a city, metro area, state, or ZIP code.');
      return;
    }
    if (customQuery) {
      setRegionQuery(customQuery);
    }
    setIsFetchingRegion(true);
    setRegionError(null);
    try {
      const data = await fetchRegionalAppreciation(queryToUse);
      onRegionalAppreciationChange?.(data);
      const appliedRate = Math.max(0, Math.min(12, Number(data.annualAppreciationRate.toFixed(2))));
      onChange({ ...inputs, homeAppreciationRate: appliedRate });
    } catch (err) {
      setRegionError(
        err instanceof Error
          ? err.message
          : 'Unable to look up regional home appreciation right now.'
      );
    } finally {
      setIsFetchingRegion(false);
    }
  };

  const handleFixedTermChange = (nextTerm: LoanTermYears) => {
    if (nextTerm === inputs.loanTermYears) return;
    if (syncTermRate) {
      if (liveRates) {
        onChange({
          ...inputs,
          loanTermYears: nextTerm,
          interestRate: getRateForTerm(nextTerm, liveRates),
        });
        return;
      }
      const currentOffset = TERM_RATE_OFFSET[inputs.loanTermYears];
      const nextOffset = TERM_RATE_OFFSET[nextTerm];
      const adjustedRate = Math.max(
        2.5,
        Math.min(10.5, Number((inputs.interestRate - currentOffset + nextOffset).toFixed(2)))
      );
      onChange({ ...inputs, loanTermYears: nextTerm, interestRate: adjustedRate });
    } else {
      onChange({ ...inputs, loanTermYears: nextTerm });
    }
  };

  const productComparison = useMemo(() => {
    if (!compareProductsOpen) return null;
    const resultA = calculateMortgageAndRentVsBuy(inputs);
    const resultB = calculateMortgageAndRentVsBuy({
      ...inputs,
      loanTermYears: altTerm,
      interestRate: altRate,
    });
    return { resultA, resultB };
  }, [compareProductsOpen, inputs, altTerm, altRate]);

  const handleToggleCompareProducts = () => {
    const next = !compareProductsOpen;
    if (next) {
      const defaultAltTerm: LoanTermYears = inputs.loanTermYears === 30 ? 15 : 30;
      const defaultAltRate = liveRates
        ? getRateForTerm(defaultAltTerm, liveRates)
        : Math.max(
            2.5,
            Math.min(
              10.5,
              Number(
                (
                  inputs.interestRate -
                  TERM_RATE_OFFSET[inputs.loanTermYears] +
                  TERM_RATE_OFFSET[defaultAltTerm]
                ).toFixed(2)
              )
            )
          );
      setAltTerm(defaultAltTerm);
      setAltRate(defaultAltRate);
    }
    setCompareProductsOpen(next);
  };

  const handleAltTermChange = (nextTerm: LoanTermYears) => {
    if (nextTerm === altTerm) return;
    if (liveRates) {
      setAltRate(getRateForTerm(nextTerm, liveRates));
    } else {
      const offsetDelta = TERM_RATE_OFFSET[nextTerm] - TERM_RATE_OFFSET[altTerm];
      setAltRate((prev) =>
        Math.max(2.5, Math.min(10.5, Number((prev + offsetDelta).toFixed(2))))
      );
    }
    setAltTerm(nextTerm);
  };

  const update = <K extends keyof CalculatorInputs>(key: K, val: CalculatorInputs[K]) => {
    onChange({ ...inputs, [key]: val });
  };

  const downPaymentDollars = Math.round(inputs.homePrice * (inputs.downPaymentPercent / 100));
  const annualPropertyTaxDollars = Math.round(inputs.homePrice * (inputs.propertyTaxRate / 100));
  const monthlyPropertyTaxDollars = Math.round(annualPropertyTaxDollars / 12);

  const isDefault = JSON.stringify(inputs) === JSON.stringify(DEFAULT_INPUTS);
  const activePreset = PRESET_SCENARIOS.find((p) => matchesPreset(inputs, p)) ?? null;

  return (
    <aside className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6">
      <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Scenario Parameters</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Drag sliders or type exact figures
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          disabled={isDefault}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 disabled:opacity-40 disabled:pointer-events-none rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Reset
        </button>
      </div>

      {/* Market Scenario Preset Toggle */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600">Market Scenario</span>
          <button
            type="button"
            onClick={onOpenAssumptions}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 hover:underline transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Info className="w-3.5 h-3.5" aria-hidden="true" />
            Financial Assumptions
          </button>
        </div>
        <div
          role="group"
          aria-label="Market scenario presets"
          className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {PRESET_SCENARIOS.map((preset) => {
            const isActive = activePreset?.id === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => onChange({ ...inputs, ...preset.inputs })}
                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-slate-500 leading-snug">
          {activePreset
            ? activePreset.summary
            : 'Custom mix active · Select a preset above to benchmark market conditions'}
        </p>
      </div>

      {/* Saved User Presets (localStorage) */}
      <div className="space-y-2.5 pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600">
            User Presets{userPresets.length > 0 ? ` · ${userPresets.length}` : ''}
          </span>
          {!isSavingPreset && (
            <button
              type="button"
              onClick={() => setIsSavingPreset(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
              Save Current
            </button>
          )}
        </div>

        {isSavingPreset && (
          <form onSubmit={handleSavePreset} className="space-y-2">
            <input
              ref={presetNameInputRef}
              type="text"
              value={presetNameDraft}
              onChange={(e) => setPresetNameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setIsSavingPreset(false);
                  setPresetNameDraft('');
                }
              }}
              placeholder={`e.g., Oak St Condo (or Saved Scenario ${userPresets.length + 1})`}
              maxLength={48}
              aria-label="User preset name"
              className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsSavingPreset(false);
                  setPresetNameDraft('');
                }}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Save Preset
              </button>
            </div>
          </form>
        )}

        {userPresets.length === 0 && !isSavingPreset ? (
          <p className="text-xs text-slate-400 leading-snug">
            Save your current sliders to toggle between personal home-buying scenarios.
          </p>
        ) : (
          userPresets.length > 0 && (
            <div
              role="group"
              aria-label="Saved user presets"
              className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5"
            >
              {userPresets.map((preset) => {
                const isSelected = matchesFullInputs(inputs, preset.inputs);
                return (
                  <div
                    key={preset.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border transition-colors ${
                      isSelected
                        ? 'border-teal-700 bg-teal-50/70'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onChange({ ...preset.inputs })}
                      className="flex-1 min-w-0 px-3 py-2 text-left cursor-pointer"
                    >
                      <div
                        className={`text-xs font-medium truncate ${
                          isSelected ? 'text-teal-950' : 'text-slate-800'
                        }`}
                      >
                        {preset.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 tabular-nums truncate mt-0.5">
                        {formatCurrency(preset.inputs.homePrice, true)} ·{' '}
                        {preset.inputs.downPaymentPercent.toFixed(0)}% down ·{' '}
                        {preset.inputs.interestRate.toFixed(2)}% ·{' '}
                        {formatCurrency(preset.inputs.monthlyRent)}/mo rent
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePreset(preset.id)}
                      aria-label={`Delete ${preset.name}`}
                      title={`Delete ${preset.name}`}
                      className="p-2 mr-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )
        )}
      </div>

      {/* 5 Core Interactive Sliders */}
      <div className="space-y-5 pt-1">
        <SliderControl
          id="slider-home-price"
          label="Home Price"
          value={inputs.homePrice}
          min={150000}
          max={2000000}
          step={5000}
          prefix="$"
          onChange={(v) => update('homePrice', v)}
          subline={`Loan: ${formatCurrency(inputs.homePrice - downPaymentDollars)}`}
        />

        <SliderControl
          id="slider-down-payment"
          label="Down Payment"
          value={inputs.downPaymentPercent}
          min={0}
          max={50}
          step={1}
          suffix="%"
          decimals={1}
          onChange={(v) => update('downPaymentPercent', v)}
          subline={`${formatCurrency(downPaymentDollars)}${
            inputs.downPaymentPercent < 20 ? ' · PMI applies (<20%)' : ' · No PMI'
          }`}
          tooltip="Down payments under 20% add Private Mortgage Insurance (0.55%/yr) until your loan balance drops to 78% of the purchase price."
        />

        <SliderControl
          id="slider-opportunity-cost"
          label="Opportunity Cost of Down Payment"
          value={inputs.opportunityCostRate}
          min={0}
          max={12}
          step={0.25}
          suffix="%/yr"
          decimals={2}
          accentColor="#D97706"
          onChange={(v) => update('opportunityCostRate', v)}
          subline={`${formatCurrency(
            (downPaymentDollars * (inputs.opportunityCostRate / 100)) / 12
          )}/mo foregone initial yield on ${formatCurrency(downPaymentDollars, true)} down`}
          tooltip="Annual investment return foregone by locking up your down payment and upfront closing cash in home equity instead of an alternative portfolio."
        />

        <div className="space-y-2">
          <SliderControl
            id="slider-interest-rate"
            label="Mortgage Interest Rate"
            value={inputs.interestRate}
            min={2.5}
            max={10.5}
            step={0.05}
            suffix="%"
            decimals={2}
            onChange={(v) => update('interestRate', v)}
            minLabel="2.50%"
            maxLabel="10.50%"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleFetchLiveRates}
              disabled={isFetchingRates}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50/80 border border-teal-200/80 hover:bg-teal-100/80 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isFetchingRates ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {isFetchingRates ? 'Fetching Live Rates...' : 'Use Live Mortgage Rates'}
            </button>
            {liveRates && !ratesError && (
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                US Avg ({liveRates.asOfDate}): 30Y {liveRates.rate30.toFixed(2)}% · 15Y{' '}
                {liveRates.rate15.toFixed(2)}%
              </span>
            )}
          </div>
          {ratesError && (
            <p role="alert" className="text-xs text-rose-600 leading-snug">
              {ratesError}
            </p>
          )}

          {onRateStressDeltaChange && (
            <div className="pt-2.5 mt-1 border-t border-slate-100 space-y-2">
              <SliderControl
                id="slider-rate-stress"
                label="Interest Rate Stress Test"
                value={rateStressDelta}
                min={0}
                max={2.5}
                step={0.25}
                prefix="+"
                suffix="%"
                decimals={2}
                accentColor="#E11D48"
                onChange={onRateStressDeltaChange}
                subline={
                  rateStressDelta > 0
                    ? `Stressed APR: ${(inputs.interestRate + rateStressDelta).toFixed(2)}% (+${rateStressDelta.toFixed(2)}% shock)`
                    : 'Off · Drag to +1.0% or +2.0% to test break-even sensitivity'
                }
                tooltip="Models a +1% to +2% interest rate increase in the Equity Projection section to visualize how higher mortgage rates shift your rent-vs-buy break-even year."
              />
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span>Quick shock:</span>
                {[
                  { label: 'Off', val: 0 },
                  { label: '+1.0%', val: 1.0 },
                  { label: '+1.5%', val: 1.5 },
                  { label: '+2.0%', val: 2.0 },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => onRateStressDeltaChange(opt.val)}
                    className={`font-mono transition-colors cursor-pointer ${
                      Math.abs(rateStressDelta - opt.val) < 0.01
                        ? 'text-rose-700 font-semibold underline'
                        : 'text-slate-600 hover:text-rose-700 hover:underline'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <SliderControl
          id="slider-property-tax"
          label="Property Tax Rate"
          value={inputs.propertyTaxRate}
          min={0.2}
          max={3.5}
          step={0.05}
          suffix="%/yr"
          decimals={2}
          onChange={(v) => update('propertyTaxRate', v)}
          subline={`${formatCurrency(monthlyPropertyTaxDollars)}/mo · ${formatCurrency(
            annualPropertyTaxDollars
          )}/yr`}
          tooltip="Annual municipal property tax as a percentage of home value. Scales gradually as the home appreciates."
        />

        <div className="pt-3 border-t border-slate-100 space-y-5">
          <SliderControl
            id="slider-monthly-rent"
            label="Comparable Monthly Rent"
            value={inputs.monthlyRent}
            min={800}
            max={9000}
            step={50}
            prefix="$"
            suffix="/mo"
            accentColor="#D97706"
            onChange={(v) => update('monthlyRent', v)}
            subline={`${formatCurrency(inputs.monthlyRent * 12)}/yr initial lease`}
          />

          <SliderControl
            id="slider-inflation-rate"
            label="Inflation Rate"
            value={inputs.inflationRate}
            min={0}
            max={8}
            step={0.25}
            suffix="%/yr"
            decimals={2}
            accentColor="#475569"
            onChange={(v) =>
              onChange({
                ...inputs,
                inflationRate: v,
                rentGrowthRate: v,
              })
            }
            subline={`Rent ${inputs.rentGrowthRate.toFixed(2)}% · Maint. ${inputs.inflationRate.toFixed(2)}% · HOA ${inputs.inflationRate.toFixed(2)}%`}
            tooltip="Dynamically adjusts the annual cost inflation applied to rent renewals, property maintenance reserves, insurance, and HOA dues over the full loan term."
          />

          <div className="pt-3 border-t border-slate-100 space-y-3">
            <SliderControl
              id="slider-appreciation"
              label="Asset Appreciation (Annual)"
              value={inputs.homeAppreciationRate}
              min={0}
              max={10}
              step={0.1}
              suffix="%/yr"
              decimals={2}
              onChange={(v) => update('homeAppreciationRate', v)}
              subline={
                regionalAppreciation
                  ? `Benchmark: ${regionalAppreciation.resolvedRegion} (${regionalAppreciation.annualAppreciationRate.toFixed(2)}%/yr avg)`
                  : 'Expected yearly compound home value growth'
              }
              tooltip="Expected yearly compound growth in the property's market value. Use the regional lookup below to fetch historical local appreciation via Google Search."
            />

            {/* Regional Historical Appreciation Lookup (Google Search Grounding) */}
            <div className="border border-slate-200 bg-slate-50/60 rounded-lg p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  <MapPin className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                  Regional Historical Appreciation
                </span>
                <span className="text-[11px] text-slate-400">Google Search</span>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleLookupRegionAppreciation();
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  id="region-appreciation-input"
                  type="text"
                  value={regionQuery}
                  onChange={(e) => setRegionQuery(e.target.value)}
                  placeholder="City, metro, state, or ZIP (e.g., Austin, TX)"
                  maxLength={100}
                  aria-label="Region for historical home appreciation lookup"
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                />
                <button
                  type="submit"
                  disabled={isFetchingRegion}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isFetchingRegion ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Search className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {isFetchingRegion ? 'Searching...' : 'Look Up'}
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500">
                <span>Try:</span>
                {['Austin, TX', 'Seattle, WA', 'Chicago, IL', 'United States'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    disabled={isFetchingRegion}
                    onClick={() => void handleLookupRegionAppreciation(sample)}
                    className="text-teal-700 hover:text-teal-900 hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>

              {regionError && (
                <p role="alert" className="text-xs text-rose-600 leading-snug">
                  {regionError}
                </p>
              )}

              {regionalAppreciation && !regionError && (
                <div className="pt-2 border-t border-slate-200/80 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {regionalAppreciation.resolvedRegion}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {regionalAppreciation.timeframe}
                        {regionalAppreciation.rangeLow !== null &&
                        regionalAppreciation.rangeHigh !== null
                          ? ` · Range ${regionalAppreciation.rangeLow.toFixed(1)}%–${regionalAppreciation.rangeHigh.toFixed(1)}%`
                          : ''}
                      </div>
                    </div>
                    <span className="font-mono text-sm font-semibold text-teal-800 tabular-nums shrink-0">
                      {regionalAppreciation.annualAppreciationRate.toFixed(2)}%/yr
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {regionalAppreciation.summary}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    {Math.abs(
                      inputs.homeAppreciationRate -
                        Math.max(0, Math.min(12, regionalAppreciation.annualAppreciationRate))
                    ) < 0.05 ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Applied to Asset Appreciation
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          update(
                            'homeAppreciationRate',
                            Math.max(
                              0,
                              Math.min(
                                12,
                                Number(regionalAppreciation.annualAppreciationRate.toFixed(2))
                              )
                            )
                          )
                        }
                        className="px-2 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded transition-colors cursor-pointer"
                      >
                        Apply {regionalAppreciation.annualAppreciationRate.toFixed(2)}%/yr
                      </button>
                    )}
                  </div>

                  {regionalAppreciation.sources.length > 0 && (
                    <div className="pt-1.5 border-t border-slate-200/70 space-y-1">
                      <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                        Sources
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {regionalAppreciation.sources.map((src) => (
                          <a
                            key={src.uri}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-slate-600 hover:text-teal-800 hover:underline max-w-full truncate"
                          >
                            <span className="truncate max-w-[190px]">{src.title}</span>
                            <ExternalLink className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Fixed-Rate Mortgage Scenario Toggle */}
      <div className="space-y-2.5 pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-sm font-medium text-slate-800">
              Fixed-Rate Scenario
            </span>
            <InlineTooltip
              label="Fixed-Rate Scenario"
              text="Toggle between 15-, 20-, and 30-year fixed-rate mortgages to compare monthly amortization speed and long-term equity."
            />
          </div>
          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer select-none whitespace-nowrap shrink-0">
            <input
              type="checkbox"
              checked={syncTermRate}
              onChange={(e) => setSyncTermRate(e.target.checked)}
              className="w-3.5 h-3.5 accent-teal-700 rounded cursor-pointer"
            />
            Sync term APR
          </label>
        </div>
        <div
          role="group"
          aria-label="Fixed-rate mortgage term scenarios"
          className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {([15, 20, 30] as LoanTermYears[]).map((term) => (
            <button
              key={term}
              type="button"
              aria-pressed={inputs.loanTermYears === term}
              onClick={() => handleFixedTermChange(term)}
              className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                inputs.loanTermYears === term
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {term}-Yr Fixed
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
          <span>
            {inputs.loanTermYears}-year fixed @{' '}
            <span className="font-mono text-slate-700">{inputs.interestRate.toFixed(2)}%</span>
          </span>
          <span className="font-mono">{inputs.loanTermYears * 12} payments</span>
        </div>
      </div>

      {/* Compare Mortgage Products Side-by-Side Toggle */}
      <div className="space-y-3 pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-sm font-medium text-slate-800">
              Compare Mortgage Products
            </span>
            <InlineTooltip
              label="Compare Mortgage Products"
              text="Compare your active rate and term side by side against a second mortgage product for the exact same home price and down payment."
            />
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={compareProductsOpen}
            aria-label="Toggle Compare Mortgage Products"
            onClick={handleToggleCompareProducts}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 ${
              compareProductsOpen ? 'bg-teal-700' : 'bg-slate-200'
            }`}
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${
                compareProductsOpen ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {compareProductsOpen && productComparison && (
          <div className="border border-slate-200 bg-slate-50/70 rounded-lg p-3.5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Option B Term &amp; Rate
              </span>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...inputs,
                    loanTermYears: altTerm,
                    interestRate: altRate,
                  })
                }
                className="px-2 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Apply Option B
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 rounded-md">
              {([15, 20, 30] as LoanTermYears[]).map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => handleAltTermChange(term)}
                  className={`py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    altTerm === term
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {term}-Yr
                </button>
              ))}
            </div>

            <SliderControl
              id="slider-alt-product-rate"
              label="Option B Rate"
              value={altRate}
              min={2.5}
              max={10.5}
              step={0.05}
              suffix="%"
              decimals={2}
              accentColor="#4338CA"
              onChange={setAltRate}
            />

            {/* Compact Side-by-Side Comparison Readout */}
            <div className="pt-1 border-t border-slate-200/80">
              <div className="grid grid-cols-3 text-[11px] font-medium text-slate-500 pb-1.5 border-b border-slate-200/80">
                <span>Metric</span>
                <span className="text-right text-teal-800">
                  Active ({inputs.loanTermYears}Y)
                </span>
                <span className="text-right text-indigo-800">
                  Option B ({altTerm}Y)
                </span>
              </div>

              <div className="divide-y divide-slate-200/70 text-xs tabular-nums">
                <div className="py-1.5 grid grid-cols-3 items-baseline">
                  <span className="text-slate-600">Rate</span>
                  <span className="text-right font-mono text-slate-900">
                    {inputs.interestRate.toFixed(2)}%
                  </span>
                  <span className="text-right font-mono text-slate-900">
                    {altRate.toFixed(2)}%
                  </span>
                </div>

                <div className="py-1.5 grid grid-cols-3 items-baseline">
                  <span className="text-slate-600">Monthly P&amp;I</span>
                  <span className="text-right font-mono font-medium text-slate-900">
                    {formatCurrency(productComparison.resultA.monthly.principalAndInterest)}
                  </span>
                  <span className="text-right font-mono font-medium text-slate-900">
                    {formatCurrency(productComparison.resultB.monthly.principalAndInterest)}
                  </span>
                </div>

                <div className="py-1.5 grid grid-cols-3 items-baseline">
                  <span className="text-slate-600">PITI + HOA</span>
                  <span className="text-right font-mono text-slate-900">
                    {formatCurrency(productComparison.resultA.monthly.totalMortgagePayment)}
                  </span>
                  <span className="text-right font-mono text-slate-900">
                    {formatCurrency(productComparison.resultB.monthly.totalMortgagePayment)}
                  </span>
                </div>

                <div className="py-1.5 grid grid-cols-3 items-baseline">
                  <span className="text-slate-600">Total Interest</span>
                  <span className="text-right font-mono text-slate-900">
                    {formatCurrency(productComparison.resultA.totalInterestOverLoan, true)}
                  </span>
                  <span className="text-right font-mono text-slate-900">
                    {formatCurrency(productComparison.resultB.totalInterestOverLoan, true)}
                  </span>
                </div>

                <div className="py-1.5 grid grid-cols-3 items-baseline">
                  <span className="text-slate-600">5-Yr Balance</span>
                  <span className="text-right font-mono text-slate-900">
                    {formatCurrency(
                      productComparison.resultA.yearly[
                        Math.min(4, productComparison.resultA.yearly.length - 1)
                      ].loanBalance,
                      true
                    )}
                  </span>
                  <span className="text-right font-mono text-slate-900">
                    {formatCurrency(
                      productComparison.resultB.yearly[
                        Math.min(4, productComparison.resultB.yearly.length - 1)
                      ].loanBalance,
                      true
                    )}
                  </span>
                </div>
              </div>

              {/* Delta Summary */}
              {(() => {
                const piDelta =
                  productComparison.resultB.monthly.principalAndInterest -
                  productComparison.resultA.monthly.principalAndInterest;
                const intDelta =
                  productComparison.resultB.totalInterestOverLoan -
                  productComparison.resultA.totalInterestOverLoan;
                return (
                  <div className="pt-2 mt-1 border-t border-slate-200/80 text-[11px] text-slate-600 flex items-center justify-between gap-2 tabular-nums">
                    <span>
                      P&amp;I:{' '}
                      <strong className="font-mono text-slate-900">
                        {piDelta >= 0 ? '+' : ''}
                        {formatCurrency(piDelta)}/mo
                      </strong>
                    </span>
                    <span>
                      Interest:{' '}
                      <strong
                        className={`font-mono ${
                          intDelta <= 0 ? 'text-teal-700' : 'text-amber-700'
                        }`}
                      >
                        {intDelta >= 0 ? '+' : ''}
                        {formatCurrency(intDelta, true)}
                      </strong>
                    </span>
                  </div>
                );
              })()}
            </div>
          </div>
        )}
      </div>

      {/* Toggleable Federal Tax Deduction Switch */}
      <div className="space-y-3 pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-sm font-medium text-slate-800">
              Federal Tax Deduction
            </span>
            <InlineTooltip
              label="Federal Tax Deduction"
              text="Estimates federal tax savings from itemized mortgage interest ($750k loan cap) and property taxes ($10k SALT cap) exceeding the standard deduction."
            />
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={inputs.includeTaxDeduction}
            aria-label="Include federal tax deduction savings in model"
            onClick={() => update('includeTaxDeduction', !inputs.includeTaxDeduction)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 ${
              inputs.includeTaxDeduction ? 'bg-teal-700' : 'bg-slate-200'
            }`}
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${
                inputs.includeTaxDeduction ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {inputs.includeTaxDeduction ? (
          <div className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">Filing Status</span>
                <span className="font-mono text-slate-500 tabular-nums">
                  Std. Ded: {inputs.filingStatus === 'married' ? '$30,000' : '$15,000'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                {(['single', 'married'] as FilingStatus[]).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => update('filingStatus', status)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      inputs.filingStatus === status
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {status === 'single' ? 'Single' : 'Married Jointly'}
                  </button>
                ))}
              </div>
            </div>

            <SliderControl
              id="slider-marginal-tax"
              label="Marginal Tax Bracket"
              value={inputs.marginalTaxRate}
              min={10}
              max={37}
              step={1}
              suffix="%"
              decimals={0}
              onChange={(v) => update('marginalTaxRate', v)}
              minLabel="10%"
              maxLabel="37%"
            />
          </div>
        ) : (
          <p className="text-xs text-slate-500 leading-snug">
            Off · Toggle on to apply itemized interest &amp; property tax savings to net costs.
          </p>
        )}
      </div>

      {/* Expandable Ownership & Market Assumptions */}
      <div className="pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          aria-expanded={showAdvanced}
          className="w-full flex items-center justify-between py-1.5 text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <span>Growth &amp; Ownership Assumptions</span>
          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform duration-150 ${
              showAdvanced ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {showAdvanced && (
          <div className="pt-4 space-y-4">
            <SliderControl
              id="slider-rent-growth"
              label="Expected Annual Rent Increase"
              value={inputs.rentGrowthRate}
              min={0}
              max={8}
              step={0.25}
              suffix="%/yr"
              decimals={2}
              accentColor="#D97706"
              onChange={(v) => update('rentGrowthRate', v)}
              minLabel="0%"
              maxLabel="8%"
              tooltip="Yearly lease inflation rate applied annually. Higher rent increases favor locking in a fixed mortgage."
            />
            <SliderControl
              id="slider-inv-return"
              label="Monthly Savings Return (Renter)"
              value={inputs.investmentReturnRate}
              min={1}
              max={12}
              step={0.25}
              suffix="%/yr"
              decimals={2}
              accentColor="#D97706"
              onChange={(v) => update('investmentReturnRate', v)}
              subline="Annual yield on ongoing monthly cashflow savings"
              tooltip="Expected market return earned on ongoing monthly cashflow savings when renting costs less than owning (or vice versa)."
            />
            <SliderControl
              id="slider-maintenance"
              label="Annual Maintenance"
              value={inputs.maintenanceRate}
              min={0}
              max={2.5}
              step={0.1}
              suffix="%/yr"
              decimals={1}
              onChange={(v) => update('maintenanceRate', v)}
              subline={`${formatCurrency((inputs.homePrice * (inputs.maintenanceRate / 100)) / 12)}/mo reserve`}
              tooltip="Estimated annual budget for repairs and upkeep (typically ~1% of home value per year)."
            />
            <SliderControl
              id="slider-insurance"
              label="Homeowners Insurance"
              value={inputs.homeInsuranceAnnual}
              min={400}
              max={6000}
              step={100}
              prefix="$"
              suffix="/yr"
              onChange={(v) => update('homeInsuranceAnnual', v)}
              subline={`${formatCurrency(inputs.homeInsuranceAnnual / 12)}/mo`}
            />
            <SliderControl
              id="slider-hoa"
              label="HOA / Condo Dues"
              value={inputs.hoaMonthly}
              min={0}
              max={1500}
              step={25}
              prefix="$"
              suffix="/mo"
              onChange={(v) => update('hoaMonthly', v)}
              minLabel="$0"
              maxLabel="$1,500"
            />
            <SliderControl
              id="slider-selling-cost"
              label="Closing & Selling Costs"
              value={inputs.sellingCostRate}
              min={0}
              max={10}
              step={0.5}
              suffix="%"
              decimals={1}
              onChange={(v) => update('sellingCostRate', v)}
              subline={`Buying closing: ${inputs.buyingClosingCostRate.toFixed(1)}% · Selling: ${inputs.sellingCostRate.toFixed(1)}%`}
              tooltip="Agent commissions and transfer fees deducted from home equity when calculating net proceeds at sale."
            />
          </div>
        )}
      </div>
    </aside>
  );
}
