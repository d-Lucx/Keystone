import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Copy } from 'lucide-react';
import {
  CalculatorInputs,
  LoanTermYears,
  calculateMortgageAndRentVsBuy,
  formatCurrency,
} from '../utils/mortgageMath';
import { loadUserPresets } from '../utils/userPresets';
import { SliderControl } from './ControlPanel';

interface PropertyComparisonModeProps {
  scenarioA: CalculatorInputs;
  scenarioB: CalculatorInputs;
  onChangeA: (next: CalculatorInputs) => void;
  onChangeB: (next: CalculatorInputs) => void;
  selectedYear: number;
  onSelectYear: (year: number) => void;
}

interface ComparisonTemplate {
  id: string;
  label: string;
  apply: (base: CalculatorInputs) => { a: CalculatorInputs; b: CalculatorInputs };
}

const COMPARISON_TEMPLATES: ComparisonTemplate[] = [
  {
    id: 'rate-spread',
    label: 'Rate Comparison (6.75% vs. 5.75%)',
    apply: (base) => ({
      a: { ...base, interestRate: 6.75, loanTermYears: 30 },
      b: { ...base, interestRate: 5.75, loanTermYears: 30 },
    }),
  },
  {
    id: 'price-tier',
    label: 'Price Tier ($450k vs. $625k)',
    apply: (base) => ({
      a: { ...base, homePrice: 450000, hoaMonthly: 0 },
      b: { ...base, homePrice: 625000, hoaMonthly: 150 },
    }),
  },
  {
    id: 'term-split',
    label: '30-Yr vs. 15-Yr Payoff',
    apply: (base) => ({
      a: { ...base, loanTermYears: 30, interestRate: 6.5 },
      b: { ...base, loanTermYears: 15, interestRate: 5.85 },
    }),
  },
  {
    id: 'down-payment',
    label: '5% Down + PMI vs. 20% Down',
    apply: (base) => ({
      a: { ...base, downPaymentPercent: 5 },
      b: { ...base, downPaymentPercent: 20 },
    }),
  },
];

interface ScenarioColumnProps {
  badge: string;
  title: string;
  accentColor: string;
  accentBgClass: string;
  inputs: CalculatorInputs;
  onChange: (next: CalculatorInputs) => void;
  idPrefix: string;
}

function ScenarioEditorCard({
  badge,
  title,
  accentColor,
  accentBgClass,
  inputs,
  onChange,
  idPrefix,
}: ScenarioColumnProps) {
  const userPresets = useMemo(() => loadUserPresets(), []);
  const downPaymentDollars = Math.round(inputs.homePrice * (inputs.downPaymentPercent / 100));
  const annualPropertyTax = Math.round(inputs.homePrice * (inputs.propertyTaxRate / 100));

  const update = <K extends keyof CalculatorInputs>(key: K, val: CalculatorInputs[K]) => {
    onChange({ ...inputs, [key]: val });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-2.5 h-2.5 rounded-sm shrink-0 ${accentBgClass}`}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">{badge}</div>
            <h3 className="text-base font-semibold text-slate-900 truncate">{title}</h3>
          </div>
        </div>

        {userPresets.length > 0 && (
          <select
            aria-label={`Load saved preset into ${title}`}
            defaultValue=""
            onChange={(e) => {
              const found = userPresets.find((p) => p.id === e.target.value);
              if (found) onChange({ ...found.inputs });
              e.target.value = '';
            }}
            className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 max-w-[160px] cursor-pointer focus:outline-none focus:border-slate-400"
          >
            <option value="" disabled>
              Load Saved Preset...
            </option>
            {userPresets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="space-y-4">
        <SliderControl
          id={`${idPrefix}-price`}
          label="Home Price"
          value={inputs.homePrice}
          min={150000}
          max={2000000}
          step={5000}
          prefix="$"
          accentColor={accentColor}
          onChange={(v) => update('homePrice', v)}
          subline={`Loan: ${formatCurrency(inputs.homePrice - downPaymentDollars)}`}
        />

        <SliderControl
          id={`${idPrefix}-down`}
          label="Down Payment"
          value={inputs.downPaymentPercent}
          min={0}
          max={50}
          step={1}
          suffix="%"
          decimals={1}
          accentColor={accentColor}
          onChange={(v) => update('downPaymentPercent', v)}
          subline={`${formatCurrency(downPaymentDollars)}${
            inputs.downPaymentPercent < 20 ? ' · PMI applies' : ' · No PMI'
          }`}
        />

        <SliderControl
          id={`${idPrefix}-rate`}
          label="Mortgage Interest Rate"
          value={inputs.interestRate}
          min={2.5}
          max={10.5}
          step={0.05}
          suffix="%"
          decimals={2}
          accentColor={accentColor}
          onChange={(v) => update('interestRate', v)}
          minLabel="2.50%"
          maxLabel="10.50%"
        />

        <SliderControl
          id={`${idPrefix}-tax`}
          label="Property Tax Rate"
          value={inputs.propertyTaxRate}
          min={0.2}
          max={3.5}
          step={0.05}
          suffix="%/yr"
          decimals={2}
          accentColor={accentColor}
          onChange={(v) => update('propertyTaxRate', v)}
          subline={`${formatCurrency(annualPropertyTax / 12)}/mo · ${formatCurrency(annualPropertyTax)}/yr`}
        />

        <SliderControl
          id={`${idPrefix}-hoa`}
          label="HOA / Condo Dues"
          value={inputs.hoaMonthly}
          min={0}
          max={1500}
          step={25}
          prefix="$"
          suffix="/mo"
          accentColor={accentColor}
          onChange={(v) => update('hoaMonthly', v)}
          minLabel="$0"
          maxLabel="$1,500"
        />
      </div>

      {/* Term & Tax Deduction */}
      <div className="pt-3 border-t border-slate-100 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-700">Loan Term</span>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {([15, 20, 30] as LoanTermYears[]).map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => update('loanTermYears', term)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  inputs.loanTermYears === term
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {term}Y
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-700">
            Include Federal Tax Deduction ({inputs.marginalTaxRate}%)
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={inputs.includeTaxDeduction}
            aria-label={`Toggle tax deduction for ${title}`}
            onClick={() => update('includeTaxDeduction', !inputs.includeTaxDeduction)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 ${
              inputs.includeTaxDeduction ? accentBgClass : 'bg-slate-200'
            }`}
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${
                inputs.includeTaxDeduction ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}

export function PropertyComparisonMode({
  scenarioA,
  scenarioB,
  onChangeA,
  onChangeB,
  selectedYear,
  onSelectYear,
}: PropertyComparisonModeProps) {
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);
  const [showRentBaseline, setShowRentBaseline] = useState<boolean>(true);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const resultA = useMemo(() => calculateMortgageAndRentVsBuy(scenarioA), [scenarioA]);
  const resultB = useMemo(() => calculateMortgageAndRentVsBuy(scenarioB), [scenarioB]);

  const maxYears = Math.max(resultA.yearly.length, resultB.yearly.length);
  const clampedSelectedYear = Math.min(maxYears, Math.max(1, selectedYear));
  const activeYear = hoveredYear ?? clampedSelectedYear;

  const getPointAtYear = (yearly: typeof resultA.yearly, yr: number) => {
    const idx = Math.min(yearly.length - 1, Math.max(0, yr - 1));
    return yearly[idx];
  };

  const activeA = getPointAtYear(resultA.yearly, activeYear);
  const activeB = getPointAtYear(resultB.yearly, activeYear);
  const horizonA = getPointAtYear(resultA.yearly, clampedSelectedYear);
  const horizonB = getPointAtYear(resultB.yearly, clampedSelectedYear);

  const width = 880;
  const height = 320;
  const pad = { top: 24, right: 20, bottom: 38, left: 68 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const { yMin, yMax, ticks } = useMemo(() => {
    let minVal = 0;
    let maxVal = 100000;
    for (let y = 1; y <= maxYears; y++) {
      const pA = getPointAtYear(resultA.yearly, y);
      const pB = getPointAtYear(resultB.yearly, y);
      minVal = Math.min(minVal, pA.buyerTotalWealth, pB.buyerTotalWealth);
      maxVal = Math.max(
        maxVal,
        pA.buyerTotalWealth,
        pB.buyerTotalWealth,
        showRentBaseline ? pA.renterPortfolio : 0
      );
    }
    const paddedMax = maxVal * 1.1;
    const paddedMin = minVal < 0 ? minVal * 1.15 : 0;
    const range = Math.max(1, paddedMax - paddedMin);
    const step = range / 4;
    const niceTicks = Array.from({ length: 5 }, (_, i) => paddedMin + step * i);
    return { yMin: paddedMin, yMax: paddedMax, ticks: niceTicks };
  }, [resultA.yearly, resultB.yearly, maxYears, showRentBaseline]);

  const xForYear = (year: number) =>
    pad.left + ((year - 1) / Math.max(1, maxYears - 1)) * plotW;

  const yForValue = (val: number) =>
    pad.top + plotH - ((val - yMin) / Math.max(1, yMax - yMin)) * plotH;

  const buildYearSeriesPath = (accessor: (yr: number) => number) =>
    Array.from({ length: maxYears }, (_, i) => {
      const yr = i + 1;
      const x = xForYear(yr);
      const y = yForValue(accessor(yr));
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');

  const pathA = buildYearSeriesPath((yr) => getPointAtYear(resultA.yearly, yr).buyerTotalWealth);
  const pathB = buildYearSeriesPath((yr) => getPointAtYear(resultB.yearly, yr).buyerTotalWealth);
  const pathRent = buildYearSeriesPath((yr) => getPointAtYear(resultA.yearly, yr).renterPortfolio);

  const handlePointerMove = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * width;
    const clampedX = Math.max(pad.left, Math.min(pad.left + plotW, relX));
    const ratio = (clampedX - pad.left) / plotW;
    const yr = Math.round(ratio * (maxYears - 1)) + 1;
    setHoveredYear(Math.max(1, Math.min(maxYears, yr)));
  };

  const xTicks = useMemo(() => {
    if (maxYears <= 15) return [1, 3, 5, 8, 10, 12, 15].filter((y) => y <= maxYears);
    if (maxYears <= 20) return [1, 5, 10, 15, 20];
    return [1, 5, 10, 15, 20, 25, 30];
  }, [maxYears]);

  const horizonOptions = [5, 10, 15, 20, 30].filter((y) => y <= maxYears);

  const activeX = xForYear(activeYear);
  const activeYA = yForValue(activeA.buyerTotalWealth);
  const activeYB = yForValue(activeB.buyerTotalWealth);

  const wealthDiffHorizon = horizonB.buyerTotalWealth - horizonA.buyerTotalWealth;
  const paymentDiff =
    resultB.monthly.totalMortgagePayment - resultA.monthly.totalMortgagePayment;
  const effectiveDiff =
    resultB.monthly.effectiveOwnershipOutflow - resultA.monthly.effectiveOwnershipOutflow;
  const interestDiff = resultB.totalInterestOverLoan - resultA.totalInterestOverLoan;

  const updateSharedMarket = (patch: Partial<CalculatorInputs>) => {
    onChangeA({ ...scenarioA, ...patch });
    onChangeB({ ...scenarioB, ...patch });
  };

  return (
    <div className="space-y-6">
      {/* Quick Comparison Templates & Shared Actions */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1">
            Quick Comparisons:
          </span>
          {COMPARISON_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                const { a, b } = tpl.apply(scenarioA);
                onChangeA(a);
                onChangeB(b);
              }}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {tpl.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onChangeB({ ...scenarioA })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            Copy A → B
          </button>
          <button
            type="button"
            onClick={() => {
              const prevA = { ...scenarioA };
              onChangeA({ ...scenarioB });
              onChangeB(prevA);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
            Swap A ↔ B
          </button>
        </div>
      </div>

      {/* 4-Column Side-by-Side KPI Summary */}
      <section
        aria-label="Scenario A versus Scenario B comparison metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            Monthly Mortgage (PITI + HOA)
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 font-mono text-lg font-semibold tabular-nums">
            <span className="text-teal-700">
              {formatCurrency(resultA.monthly.totalMortgagePayment)}
            </span>
            <span className="text-xs text-slate-400 font-sans">vs</span>
            <span className="text-indigo-700">
              {formatCurrency(resultB.monthly.totalMortgagePayment)}
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            Scenario B is {paymentDiff >= 0 ? '+' : ''}
            {formatCurrency(paymentDiff)}/mo
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            Effective Ownership Cost
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 font-mono text-lg font-semibold tabular-nums">
            <span className="text-teal-700">
              {formatCurrency(resultA.monthly.effectiveOwnershipOutflow)}
            </span>
            <span className="text-xs text-slate-400 font-sans">vs</span>
            <span className="text-indigo-700">
              {formatCurrency(resultB.monthly.effectiveOwnershipOutflow)}
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            Delta (B − A): {effectiveDiff >= 0 ? '+' : ''}
            {formatCurrency(effectiveDiff)}/mo
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            Lifetime Loan Interest
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 font-mono text-lg font-semibold tabular-nums">
            <span className="text-teal-700">
              {formatCurrency(resultA.totalInterestOverLoan, true)}
            </span>
            <span className="text-xs text-slate-400 font-sans">vs</span>
            <span className="text-indigo-700">
              {formatCurrency(resultB.totalInterestOverLoan, true)}
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {interestDiff <= 0
              ? `B saves ${formatCurrency(Math.abs(interestDiff), true)} interest`
              : `A saves ${formatCurrency(interestDiff, true)} interest`}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            Year {clampedSelectedYear} Net Wealth Lead
          </div>
          <div
            className={`font-mono text-2xl font-semibold mt-1.5 tabular-nums ${
              wealthDiffHorizon >= 0 ? 'text-indigo-700' : 'text-teal-700'
            }`}
          >
            {wealthDiffHorizon >= 0 ? 'B +' : 'A +'}
            {formatCurrency(Math.abs(wealthDiffHorizon), true)}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            A: {formatCurrency(horizonA.buyerTotalWealth, true)} · B:{' '}
            {formatCurrency(horizonB.buyerTotalWealth, true)}
          </div>
        </div>
      </section>

      {/* Side-by-Side Scenario Editors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ScenarioEditorCard
          badge="Property / Mortgage A"
          title="Scenario A"
          accentColor="#0F766E"
          accentBgClass="bg-teal-700"
          inputs={scenarioA}
          onChange={onChangeA}
          idPrefix="cmp-a"
        />
        <ScenarioEditorCard
          badge="Property / Mortgage B"
          title="Scenario B"
          accentColor="#4338CA"
          accentBgClass="bg-indigo-700"
          inputs={scenarioB}
          onChange={onChangeB}
          idPrefix="cmp-b"
        />
      </div>

      {/* Shared Market Assumptions Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="text-xs font-semibold text-slate-700">
            Shared Market Baseline (Applied to Both Scenarios)
          </div>
          <div className="text-xs text-slate-500">
            Ensures an apples-to-apples long-term net wealth comparison
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-4">
          <SliderControl
            id="cmp-shared-appreciation"
            label="Home Appreciation"
            value={scenarioA.homeAppreciationRate}
            min={0}
            max={8}
            step={0.25}
            suffix="%/yr"
            decimals={2}
            onChange={(v) => updateSharedMarket({ homeAppreciationRate: v })}
          />
          <SliderControl
            id="cmp-shared-opp-cost"
            label="Down Pmt Opportunity Cost"
            value={scenarioA.opportunityCostRate}
            min={0}
            max={12}
            step={0.25}
            suffix="%/yr"
            decimals={2}
            accentColor="#D97706"
            onChange={(v) => updateSharedMarket({ opportunityCostRate: v })}
          />
          <SliderControl
            id="cmp-shared-inv"
            label="Monthly Savings Return"
            value={scenarioA.investmentReturnRate}
            min={1}
            max={12}
            step={0.25}
            suffix="%/yr"
            decimals={2}
            accentColor="#D97706"
            onChange={(v) => updateSharedMarket({ investmentReturnRate: v })}
          />
          <SliderControl
            id="cmp-shared-rent"
            label="Benchmark Monthly Rent"
            value={scenarioA.monthlyRent}
            min={800}
            max={9000}
            step={50}
            prefix="$"
            suffix="/mo"
            accentColor="#D97706"
            onChange={(v) => updateSharedMarket({ monthlyRent: v })}
          />
        </div>
      </div>

      {/* Dual-Scenario Net Wealth Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Scenario A vs. Scenario B — Long-Term Net Wealth
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Compares net home equity (after selling costs) plus cashflow savings over time
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowRentBaseline((prev) => !prev)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showRentBaseline
                ? 'border-amber-600/40 bg-amber-50/70 text-amber-900'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {showRentBaseline ? 'Showing Rent Baseline' : 'Show Rent Baseline'}
          </button>
        </div>

        {/* Live Year Readout Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 px-4 bg-slate-50/80 border border-slate-200/80 rounded-lg">
          <div>
            <div className="text-xs text-slate-500">Year {activeYear}</div>
            <div className="text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
              {activeB.buyerTotalWealth >= activeA.buyerTotalWealth
                ? `B leads +${formatCurrency(activeB.buyerTotalWealth - activeA.buyerTotalWealth, true)}`
                : `A leads +${formatCurrency(activeA.buyerTotalWealth - activeB.buyerTotalWealth, true)}`}
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className="w-2 h-2 rounded-sm bg-teal-700" aria-hidden="true" />
              <span>Scenario A Wealth</span>
            </div>
            <div className="font-mono text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
              {formatCurrency(activeA.buyerTotalWealth)}
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className="w-2 h-2 rounded-sm bg-indigo-700" aria-hidden="true" />
              <span>Scenario B Wealth</span>
            </div>
            <div className="font-mono text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
              {formatCurrency(activeB.buyerTotalWealth)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Equity Spread (A vs B)</div>
            <div className="font-mono text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
              {formatCurrency(activeA.netHomeEquity, true)} /{' '}
              {formatCurrency(activeB.netHomeEquity, true)}
            </div>
          </div>
        </div>

        <div className="relative w-full select-none">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto overflow-visible touch-none cursor-crosshair"
            onMouseMove={(e) => handlePointerMove(e.clientX)}
            onMouseLeave={() => setHoveredYear(null)}
            onClick={(e) => {
              handlePointerMove(e.clientX);
              if (hoveredYear !== null) onSelectYear(hoveredYear);
            }}
            onTouchMove={(e) => {
              if (e.touches[0]) handlePointerMove(e.touches[0].clientX);
            }}
            onTouchEnd={() => setHoveredYear(null)}
            role="img"
            aria-label="Side-by-side Scenario A versus Scenario B net wealth projection"
          >
            {ticks.map((t, i) => {
              const y = yForValue(t);
              return (
                <g key={i}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={pad.left + plotW}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeWidth="1"
                    strokeDasharray={t === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={pad.left - 10}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-500 text-[11px] font-mono tabular-nums"
                  >
                    {formatCurrency(t, true)}
                  </text>
                </g>
              );
            })}

            {xTicks.map((yr) => {
              const x = xForYear(yr);
              return (
                <g key={yr}>
                  <line
                    x1={x}
                    y1={pad.top + plotH}
                    x2={x}
                    y2={pad.top + plotH + 5}
                    stroke="#CBD5E1"
                    strokeWidth="1"
                  />
                  <text
                    x={x}
                    y={pad.top + plotH + 22}
                    textAnchor="middle"
                    className="fill-slate-500 text-[11px] font-mono tabular-nums"
                  >
                    Yr {yr}
                  </text>
                </g>
              );
            })}

            {showRentBaseline && (
              <path
                d={pathRent}
                fill="none"
                stroke="#D97706"
                strokeWidth="2"
                strokeDasharray="5 4"
                strokeLinecap="round"
              />
            )}

            <path
              d={pathA}
              fill="none"
              stroke="#0F766E"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={pathB}
              fill="none"
              stroke="#4338CA"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            <line
              x1={activeX}
              y1={pad.top}
              x2={activeX}
              y2={pad.top + plotH}
              stroke="#64748B"
              strokeWidth="1"
            />
            <circle
              cx={activeX}
              cy={activeYA}
              r="5"
              fill="#FFFFFF"
              stroke="#0F766E"
              strokeWidth="2.5"
            />
            <circle
              cx={activeX}
              cy={activeYB}
              r="5"
              fill="#FFFFFF"
              stroke="#4338CA"
              strokeWidth="2.5"
            />
          </svg>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-teal-700 inline-block" aria-hidden="true" />
              Scenario A Net Wealth
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-indigo-700 inline-block" aria-hidden="true" />
              Scenario B Net Wealth
            </span>
            {showRentBaseline && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-3 h-0.5 border-t-2 border-dashed border-amber-600 inline-block"
                  aria-hidden="true"
                />
                Renter Portfolio Baseline
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-500 mr-1">Pin Horizon:</span>
            {horizonOptions.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => onSelectYear(yr)}
                className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  clampedSelectedYear === yr
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {yr}Y
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Side-by-Side Comparison Ledger Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Side-by-Side Breakdown (Year {clampedSelectedYear} Horizon)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Direct comparison of upfront cash, monthly payments, tax savings, and net equity
          </p>
        </div>

        <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
          <table className="w-full text-left border-collapse min-w-[540px]">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4">Metric</th>
                <th className="py-2.5 px-4 text-right text-teal-800">Scenario A</th>
                <th className="py-2.5 px-4 text-right text-indigo-800">Scenario B</th>
                <th className="py-2.5 pl-4 text-right">Difference (B − A)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {[
                {
                  label: 'Upfront Cash (Down + Closing)',
                  a: resultA.monthly.upfrontCashRequired,
                  b: resultB.monthly.upfrontCashRequired,
                },
                {
                  label: 'Initial Loan Principal',
                  a: resultA.monthly.loanAmount,
                  b: resultB.monthly.loanAmount,
                },
                {
                  label: 'Monthly Principal & Interest',
                  a: resultA.monthly.principalAndInterest,
                  b: resultB.monthly.principalAndInterest,
                },
                {
                  label: 'Monthly Property Tax & Insurance',
                  a: resultA.monthly.propertyTax + resultA.monthly.homeInsurance,
                  b: resultB.monthly.propertyTax + resultB.monthly.homeInsurance,
                },
                {
                  label: 'Monthly PMI + HOA',
                  a: resultA.monthly.pmi + resultA.monthly.hoa,
                  b: resultB.monthly.pmi + resultB.monthly.hoa,
                },
                {
                  label: 'Est. Federal Tax Savings / mo',
                  a: scenarioA.includeTaxDeduction ? -resultA.monthly.estimatedMonthlyTaxSavings : 0,
                  b: scenarioB.includeTaxDeduction ? -resultB.monthly.estimatedMonthlyTaxSavings : 0,
                },
                {
                  label: `Year ${clampedSelectedYear} Home Value`,
                  a: horizonA.homeValue,
                  b: horizonB.homeValue,
                },
                {
                  label: `Year ${clampedSelectedYear} Remaining Loan`,
                  a: horizonA.loanBalance,
                  b: horizonB.loanBalance,
                },
                {
                  label: `Year ${clampedSelectedYear} Net Home Equity`,
                  a: horizonA.netHomeEquity,
                  b: horizonB.netHomeEquity,
                },
                {
                  label: `Year ${clampedSelectedYear} Total Net Wealth`,
                  a: horizonA.buyerTotalWealth,
                  b: horizonB.buyerTotalWealth,
                  bold: true,
                },
              ].map((row) => {
                const diff = row.b - row.a;
                return (
                  <tr
                    key={row.label}
                    className={`h-10 ${row.bold ? 'bg-slate-50/80 font-semibold' : ''}`}
                  >
                    <td className="py-2 pr-4 text-xs sm:text-sm text-slate-700">
                      {row.label}
                    </td>
                    <td className="py-2 px-4 text-right font-mono text-xs tabular-nums text-slate-900">
                      {formatCurrency(row.a)}
                    </td>
                    <td className="py-2 px-4 text-right font-mono text-xs tabular-nums text-slate-900">
                      {formatCurrency(row.b)}
                    </td>
                    <td className="py-2 pl-4 text-right font-mono text-xs tabular-nums text-slate-600">
                      {diff > 0 ? '+' : ''}
                      {formatCurrency(diff)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
