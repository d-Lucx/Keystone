import React, { useMemo, useState } from 'react';
import { Download, Info } from 'lucide-react';
import {
  CalculatorInputs,
  DEFAULT_INPUTS,
  calculateMortgageAndRentVsBuy,
  exportScheduleToCSV,
  formatCurrency,
} from './utils/mortgageMath';
import { ControlPanel } from './components/ControlPanel';
import { PaymentBreakdown } from './components/PaymentBreakdown';
import { EquityChart } from './components/EquityChart';
import { AmortizationSchedule } from './components/AmortizationSchedule';
import { AssumptionsModal } from './components/AssumptionsModal';
import { RoiComparison } from './components/RoiComparison';
import { PropertyComparisonMode } from './components/PropertyComparisonMode';
import { WhatIfManager } from './components/WhatIfManager';
import { RegionalAppreciationData } from './utils/regionalAppreciation';

type WorkspaceMode = 'single' | 'compare';

export default function App() {
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('single');
  const [inputs, setInputs] = useState<CalculatorInputs>(DEFAULT_INPUTS);
  const [scenarioBInputs, setScenarioBInputs] = useState<CalculatorInputs>({
    ...DEFAULT_INPUTS,
    homePrice: 560000,
    interestRate: 5.75,
  });
  const [selectedYear, setSelectedYear] = useState<number>(10);
  const [isAssumptionsOpen, setIsAssumptionsOpen] = useState<boolean>(false);
  const [rateStressDelta, setRateStressDelta] = useState<number>(1.0);
  const [regionalAppreciation, setRegionalAppreciation] =
    useState<RegionalAppreciationData | null>(null);

  const handleInputsChange = (next: CalculatorInputs) => {
    setInputs(next);
    if (workspaceMode === 'single' && selectedYear > next.loanTermYears) {
      setSelectedYear(next.loanTermYears);
    }
  };

  const handleReset = () => {
    setInputs(DEFAULT_INPUTS);
    setSelectedYear(10);
    setRateStressDelta(1.0);
  };

  const handleApplyWhatIf = (nextInputs: CalculatorInputs, nextYear: number) => {
    setInputs(nextInputs);
    setSelectedYear(Math.max(1, Math.min(nextInputs.loanTermYears, nextYear)));
  };

  const result = useMemo(() => calculateMortgageAndRentVsBuy(inputs), [inputs]);
  const horizonPoint =
    result.yearly[Math.min(result.yearly.length - 1, Math.max(0, selectedYear - 1))];

  const netHorizonAdvantage = horizonPoint.netBuyAdvantage;
  const buyLeadsAtHorizon = netHorizonAdvantage >= 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-slate-900">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#overview"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Keystone
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#overview"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#equity-projection"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Equity Projection
            </a>
            <a
              href="#roi-comparison"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              ROI Comparison
            </a>
            <a
              href="#payment-breakdown"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Payment Breakdown
            </a>
            <a
              href="#amortization-schedule"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Amortization
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => exportScheduleToCSV(inputs, result)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export CSV
            </button>
          </div>
        </div>
      </header>

      <main id="overview" className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Page Heading & Mode Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              Home Mortgage &amp; Rent-vs-Buy Calculator
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {workspaceMode === 'single'
                ? 'Compare monthly housing payments, mortgage amortization, and long-term net wealth in real time.'
                : 'Compare two distinct property and mortgage scenarios side by side across monthly cashflow and long-term net wealth.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Calculator workspace mode"
              className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg"
            >
              <button
                type="button"
                aria-pressed={workspaceMode === 'single'}
                onClick={() => setWorkspaceMode('single')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  workspaceMode === 'single'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Rent vs. Buy
              </button>
              <button
                type="button"
                aria-pressed={workspaceMode === 'compare'}
                onClick={() => setWorkspaceMode('compare')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  workspaceMode === 'compare'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Compare Two Properties
              </button>
            </div>
            <button
              type="button"
              onClick={() => setIsAssumptionsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Info className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
              Financial Assumptions
            </button>
          </div>
        </div>

        {workspaceMode === 'compare' ? (
          <PropertyComparisonMode
            scenarioA={inputs}
            scenarioB={scenarioBInputs}
            onChangeA={handleInputsChange}
            onChangeB={setScenarioBInputs}
            selectedYear={selectedYear}
            onSelectYear={setSelectedYear}
          />
        ) : (
          <>
            {/* 4-Column KPI Summary Strip */}
            <section
              aria-label="Key financial comparison metrics"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
            >
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                <div className="text-xs font-medium text-slate-500">
                  Monthly Mortgage (PITI + HOA)
                </div>
                <div className="font-mono text-2xl font-semibold text-slate-900 mt-1.5 tabular-nums">
                  {formatCurrency(result.monthly.totalMortgagePayment)}
                  <span className="text-sm font-normal text-slate-500">/mo</span>
                </div>
                <div className="text-xs text-slate-500 mt-1 tabular-nums">
                  P&amp;I {formatCurrency(result.monthly.principalAndInterest)} · Tax &amp; Ins{' '}
                  {formatCurrency(result.monthly.propertyTax + result.monthly.homeInsurance)}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                <div className="text-xs font-medium text-slate-500">
                  {inputs.includeTaxDeduction && result.monthly.estimatedMonthlyTaxSavings > 0
                    ? 'After-Tax Ownership vs. Rent'
                    : 'All-In Ownership vs. Rent'}
                </div>
                <div className="font-mono text-2xl font-semibold text-slate-900 mt-1.5 tabular-nums">
                  {formatCurrency(result.monthly.effectiveOwnershipOutflow)}
                  <span className="text-sm font-normal text-slate-500">/mo</span>
                </div>
                <div className="text-xs text-slate-500 mt-1 tabular-nums">
                  vs. {formatCurrency(result.monthly.totalRentOutflow)}/mo rent (
                  {result.monthly.monthlyCashDifference >= 0 ? '+' : ''}
                  {formatCurrency(result.monthly.monthlyCashDifference)})
                </div>
              </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs font-medium text-slate-500">
              Rent-vs-Buy Break-Even
            </div>
            <div className="font-mono text-2xl font-semibold text-slate-900 mt-1.5 tabular-nums">
              {result.breakEvenYear !== null
                ? `Year ${result.breakEvenYear}`
                : `>${inputs.loanTermYears} Years`}
            </div>
            <div className="text-xs text-slate-500 mt-1 tabular-nums">
              {result.breakEvenMonth !== null
                ? `Month ${result.breakEvenMonth} · Buying wealth surpasses renting`
                : `Renting + investing stays ahead over ${inputs.loanTermYears} yrs`}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs font-medium text-slate-500">
              Year {selectedYear} Net Wealth Lead
            </div>
            <div
              className={`font-mono text-2xl font-semibold mt-1.5 tabular-nums ${
                buyLeadsAtHorizon ? 'text-teal-700' : 'text-amber-700'
              }`}
            >
              {buyLeadsAtHorizon ? 'Buy +' : 'Rent +'}
              {formatCurrency(Math.abs(netHorizonAdvantage), true)}
            </div>
            <div className="text-xs text-slate-500 mt-1 tabular-nums">
              Buyer {formatCurrency(horizonPoint.buyerTotalWealth, true)} vs. Renter{' '}
              {formatCurrency(horizonPoint.renterPortfolio, true)}
            </div>
          </div>
        </section>

        {/* Main Interactive Workspace: Controls + Charts & Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4">
            <ControlPanel
              inputs={inputs}
              onChange={handleInputsChange}
              onReset={handleReset}
              onOpenAssumptions={() => setIsAssumptionsOpen(true)}
              regionalAppreciation={regionalAppreciation}
              onRegionalAppreciationChange={setRegionalAppreciation}
              rateStressDelta={rateStressDelta}
              onRateStressDeltaChange={setRateStressDelta}
            />
          </div>

          <div className="lg:col-span-8 space-y-6">
            <WhatIfManager
              inputs={inputs}
              selectedYear={selectedYear}
              currentNetBuyAdvantage={horizonPoint.netBuyAdvantage}
              onApplyProfile={handleApplyWhatIf}
            />

            <EquityChart
              inputs={inputs}
              result={result}
              selectedYear={selectedYear}
              onSelectYear={setSelectedYear}
              rateStressDelta={rateStressDelta}
            />

            <RoiComparison
              inputs={inputs}
              result={result}
              selectedYear={selectedYear}
              onSelectYear={setSelectedYear}
              regionalAppreciation={regionalAppreciation}
            />

            <PaymentBreakdown
              inputs={inputs}
              result={result}
              onToggleTaxDeduction={(enabled) =>
                setInputs((prev) => ({ ...prev, includeTaxDeduction: enabled }))
              }
            />

            <AmortizationSchedule
              result={result}
              selectedYear={selectedYear}
              onSelectYear={setSelectedYear}
            />
          </div>
        </div>
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500">
          <span>
            Keystone Mortgage &amp; Rent-vs-Buy Model · Figures compound monthly; PMI automatically drops at 78% original LTV.
          </span>
          <span>For educational financial modeling only.</span>
        </div>
      </footer>

      <AssumptionsModal
        isOpen={isAssumptionsOpen}
        onClose={() => setIsAssumptionsOpen(false)}
        inputs={inputs}
      />
    </div>
  );
}
