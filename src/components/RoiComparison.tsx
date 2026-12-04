import React, { useMemo, useRef, useState } from 'react';
import {
  CalculationResult,
  CalculatorInputs,
  YearlyProjection,
  formatCurrency,
} from '../utils/mortgageMath';
import { RegionalAppreciationData } from '../utils/regionalAppreciation';

interface RoiComparisonProps {
  inputs: CalculatorInputs;
  result: CalculationResult;
  selectedYear: number;
  onSelectYear: (year: number) => void;
  regionalAppreciation?: RegionalAppreciationData | null;
}

type RoiViewMode = 'curve' | 'stack';

export function RoiComparison({
  inputs,
  result,
  selectedYear,
  onSelectYear,
  regionalAppreciation = null,
}: RoiComparisonProps) {
  const [viewMode, setViewMode] = useState<RoiViewMode>('curve');
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const { yearly, monthly } = result;
  const activeYear = hoveredYear ?? selectedYear;
  const activePoint: YearlyProjection =
    yearly[Math.min(yearly.length - 1, Math.max(0, activeYear - 1))];

  const width = 820;
  const height = 290;
  const pad = { top: 20, right: 20, bottom: 36, left: 68 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const { yMin, yMax, ticks } = useMemo(() => {
    let maxVal = 50000;
    for (const d of yearly) {
      maxVal = Math.max(maxVal, d.cumulativeAppreciation, d.renterInvestmentGains);
    }
    const paddedMax = maxVal * 1.12;
    const tickCount = 5;
    const step = paddedMax / (tickCount - 1);
    const niceTicks = Array.from({ length: tickCount }, (_, i) => step * i);
    return { yMin: 0, yMax: paddedMax, ticks: niceTicks };
  }, [yearly]);

  const totalYears = yearly.length;
  const xForYear = (year: number) =>
    pad.left + ((year - 1) / Math.max(1, totalYears - 1)) * plotW;

  const yForValue = (val: number) =>
    pad.top + plotH - ((val - yMin) / Math.max(1, yMax - yMin)) * plotH;

  const buildPath = (accessor: (d: YearlyProjection) => number) =>
    yearly
      .map((d, idx) => {
        const x = xForYear(d.year);
        const y = yForValue(accessor(d));
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const buildArea = (accessor: (d: YearlyProjection) => number) => {
    if (yearly.length === 0) return '';
    const baseY = yForValue(0);
    const line = buildPath(accessor);
    const lastX = xForYear(yearly[yearly.length - 1].year);
    const firstX = xForYear(yearly[0].year);
    return `${line} L${lastX.toFixed(1)},${baseY.toFixed(1)} L${firstX.toFixed(1)},${baseY.toFixed(1)} Z`;
  };

  const handlePointerMove = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || yearly.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * width;
    const clampedX = Math.max(pad.left, Math.min(pad.left + plotW, relX));
    const ratio = (clampedX - pad.left) / plotW;
    const yearIndex = Math.round(ratio * (totalYears - 1)) + 1;
    setHoveredYear(Math.max(1, Math.min(totalYears, yearIndex)));
  };

  const xTicks = useMemo(() => {
    if (totalYears <= 15) return [1, 3, 5, 8, 10, 12, 15].filter((y) => y <= totalYears);
    if (totalYears <= 20) return [1, 5, 10, 15, 20];
    return [1, 5, 10, 15, 20, 25, 30];
  }, [totalYears]);

  const appreciationPath = buildPath((d) => d.cumulativeAppreciation);
  const appreciationArea = buildArea((d) => d.cumulativeAppreciation);
  const compoundPath = buildPath((d) => d.renterInvestmentGains);
  const compoundArea = buildArea((d) => d.renterInvestmentGains);

  const activeX = xForYear(activePoint.year);
  const activeAppY = yForValue(activePoint.cumulativeAppreciation);
  const activeCompY = yForValue(activePoint.renterInvestmentGains);

  // ROI metrics at activeYear
  const upfrontCash = Math.max(1, monthly.upfrontCashRequired);
  const homePricePctGrowth =
    inputs.homePrice > 0 ? (activePoint.cumulativeAppreciation / inputs.homePrice) * 100 : 0;
  const leveragedAppreciationRoi = (activePoint.cumulativeAppreciation / upfrontCash) * 100;
  const netBuyerRoiOnUpfront = ((activePoint.buyerTotalWealth - upfrontCash) / upfrontCash) * 100;

  const renterContribs = Math.max(1, activePoint.renterContributions);
  const renterMonthlyAdded = Math.max(0, activePoint.renterContributions - monthly.upfrontCashRequired);
  const renterGainOnContributions = (activePoint.renterInvestmentGains / renterContribs) * 100;
  const renterGainOnUpfront = (activePoint.renterInvestmentGains / upfrontCash) * 100;

  // Capital stack comparison bars for 'stack' view
  const buyerGrossAssetTotal =
    monthly.downPaymentAmount +
    activePoint.cumulativePrincipalPaid +
    activePoint.cumulativeAppreciation +
    activePoint.buyerSideSavings;
  const renterPortfolioTotal = activePoint.renterPortfolio;
  const maxStackTotal = Math.max(buyerGrossAssetTotal, renterPortfolioTotal, 1);

  const appreciationLeads =
    activePoint.cumulativeAppreciation >= activePoint.renterInvestmentGains;
  const gainDelta = Math.abs(
    activePoint.cumulativeAppreciation - activePoint.renterInvestmentGains
  );

  return (
    <section
      id="roi-comparison"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Return on Investment (ROI) Comparison
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Cumulative home appreciation ({inputs.homeAppreciationRate.toFixed(2)}%/yr
            {regionalAppreciation
              ? ` · ${regionalAppreciation.resolvedRegion} hist. ${regionalAppreciation.annualAppreciationRate.toFixed(2)}%`
              : ''}
            ) vs. compounding portfolio returns ({inputs.opportunityCostRate.toFixed(2)}% upfront · {inputs.investmentReturnRate.toFixed(2)}% savings)
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('curve')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'curve'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Appreciation vs. Interest
          </button>
          <button
            type="button"
            onClick={() => setViewMode('stack')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'stack'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Capital Source Breakdown
          </button>
        </div>
      </div>

      {/* Side-by-Side ROI Summary Strip (single hairline container, no nested cards) */}
      <div className="grid grid-cols-1 md:grid-cols-2 border border-slate-200 rounded-lg bg-slate-50/50 divide-y md:divide-y-0 md:divide-x divide-slate-200">
        {/* Home Appreciation ROI Column */}
        <div className="p-4 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-teal-700 shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold text-slate-700">
                Buying · Cumulative Home Appreciation (Yr {activePoint.year})
              </span>
            </div>
            <span className="font-mono text-xs font-medium text-teal-800 tabular-nums">
              +{homePricePctGrowth.toFixed(1)}% home value
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-4">
            <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              +{formatCurrency(activePoint.cumulativeAppreciation)}
            </div>
            <div className="text-right">
              <div className="text-[11px] text-slate-500">Leveraged ROI on Upfront Cash</div>
              <div className="font-mono text-sm font-semibold text-teal-700 tabular-nums">
                +{leveragedAppreciationRoi.toFixed(0)}%
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200/80 grid grid-cols-2 gap-2 text-xs text-slate-600 tabular-nums">
            <div>
              <span className="text-slate-500">Principal Paid:</span>{' '}
              <span className="font-mono font-medium text-slate-800">
                +{formatCurrency(activePoint.cumulativePrincipalPaid)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-slate-500">Net Wealth ROI:</span>{' '}
              <span className="font-mono font-medium text-slate-800">
                {netBuyerRoiOnUpfront >= 0 ? '+' : ''}
                {netBuyerRoiOnUpfront.toFixed(0)}%
              </span>
            </div>
          </div>
        </div>

        {/* Renter Portfolio Compounding ROI Column */}
        <div className="p-4 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-600 shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold text-slate-700">
                Renting · Compounding Investment Interest (Yr {activePoint.year})
              </span>
            </div>
            <span className="font-mono text-xs font-medium text-amber-800 tabular-nums">
              +{renterGainOnContributions.toFixed(1)}% on capital
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-4">
            <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              +{formatCurrency(activePoint.renterInvestmentGains)}
            </div>
            <div className="text-right">
              <div className="text-[11px] text-slate-500">Gain vs. Initial Outlay</div>
              <div className="font-mono text-sm font-semibold text-amber-700 tabular-nums">
                +{renterGainOnUpfront.toFixed(0)}%
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200/80 grid grid-cols-2 gap-2 text-xs text-slate-600 tabular-nums">
            <div>
              <span className="text-slate-500">Total Contributed:</span>{' '}
              <span className="font-mono font-medium text-slate-800">
                {formatCurrency(activePoint.renterContributions)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-slate-500">Ending Portfolio:</span>{' '}
              <span className="font-mono font-medium text-slate-800">
                {formatCurrency(activePoint.renterPortfolio)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Chart OR Capital Stack */}
      {viewMode === 'curve' ? (
        <div className="space-y-3">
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
              aria-label="Cumulative home appreciation versus compounding portfolio interest chart"
            >
              <defs>
                <linearGradient id="roiTealGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0F766E" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#0F766E" stopOpacity="0.01" />
                </linearGradient>
                <linearGradient id="roiAmberGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#D97706" stopOpacity="0.12" />
                  <stop offset="100%" stopColor="#D97706" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Y Gridlines */}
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
                      strokeDasharray={i === 0 ? undefined : '3 3'}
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

              {/* X Axis */}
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

              {/* Area Fills */}
              <path d={compoundArea} fill="url(#roiAmberGrad)" />
              <path d={appreciationArea} fill="url(#roiTealGrad)" />

              {/* Curves */}
              <path
                d={compoundPath}
                fill="none"
                stroke="#D97706"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={appreciationPath}
                fill="none"
                stroke="#0F766E"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Crosshair */}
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
                cy={activeCompY}
                r="4.5"
                fill="#FFFFFF"
                stroke="#D97706"
                strokeWidth="2.5"
              />
              <circle
                cx={activeX}
                cy={activeAppY}
                r="4.5"
                fill="#FFFFFF"
                stroke="#0F766E"
                strokeWidth="2.5"
              />
            </svg>
          </div>
        </div>
      ) : (
        /* Stacked Capital Source Breakdown at Selected Year */
        <div className="space-y-5 py-2">
          {/* Buyer Asset Stack */}
          <div className="space-y-2">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium text-slate-800">
                Buying Gross Asset Value Sources (Yr {activePoint.year})
              </span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatCurrency(buyerGrossAssetTotal)}
                <span className="text-xs font-normal text-slate-500 ml-1.5">
                  (Net after selling: {formatCurrency(activePoint.buyerTotalWealth)})
                </span>
              </span>
            </div>
            <div className="h-8 w-full bg-slate-100 rounded-md overflow-hidden flex">
              <div
                className="h-full flex overflow-hidden rounded-md transition-[width] duration-150"
                style={{ width: `${(buyerGrossAssetTotal / maxStackTotal) * 100}%` }}
              >
                <div
                  title={`Down Payment: ${formatCurrency(monthly.downPaymentAmount)}`}
                  className="h-full bg-slate-800 border-r border-white/60"
                  style={{
                    width: `${(monthly.downPaymentAmount / buyerGrossAssetTotal) * 100}%`,
                  }}
                />
                <div
                  title={`Principal Paid Down: ${formatCurrency(activePoint.cumulativePrincipalPaid)}`}
                  className="h-full bg-sky-600 border-r border-white/60"
                  style={{
                    width: `${(activePoint.cumulativePrincipalPaid / buyerGrossAssetTotal) * 100}%`,
                  }}
                />
                <div
                  title={`Cumulative Home Appreciation: ${formatCurrency(activePoint.cumulativeAppreciation)}`}
                  className="h-full bg-teal-700 border-r border-white/60"
                  style={{
                    width: `${(activePoint.cumulativeAppreciation / buyerGrossAssetTotal) * 100}%`,
                  }}
                />
                {activePoint.buyerSideSavings > 0 && (
                  <div
                    title={`Invested Cashflow Savings: ${formatCurrency(activePoint.buyerSideSavings)}`}
                    className="h-full bg-teal-400"
                    style={{
                      width: `${(activePoint.buyerSideSavings / buyerGrossAssetTotal) * 100}%`,
                    }}
                  />
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-800" aria-hidden="true" />
                Down Payment {formatCurrency(monthly.downPaymentAmount)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-sky-600" aria-hidden="true" />
                Principal Paydown {formatCurrency(activePoint.cumulativePrincipalPaid)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-teal-700" aria-hidden="true" />
                Home Appreciation {formatCurrency(activePoint.cumulativeAppreciation)}
              </span>
              {activePoint.buyerSideSavings > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-teal-400" aria-hidden="true" />
                  Rent-Savings Surplus {formatCurrency(activePoint.buyerSideSavings)}
                </span>
              )}
            </div>
          </div>

          {/* Renter Portfolio Stack */}
          <div className="space-y-2">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium text-slate-800">
                Renting Investment Portfolio Sources (Yr {activePoint.year})
              </span>
              <span className="font-mono font-semibold text-amber-800 tabular-nums">
                {formatCurrency(renterPortfolioTotal)}
              </span>
            </div>
            <div className="h-8 w-full bg-slate-100 rounded-md overflow-hidden flex">
              <div
                className="h-full flex overflow-hidden rounded-md transition-[width] duration-150"
                style={{ width: `${(renterPortfolioTotal / maxStackTotal) * 100}%` }}
              >
                <div
                  title={`Initial Capital Invested: ${formatCurrency(monthly.upfrontCashRequired)}`}
                  className="h-full bg-slate-800 border-r border-white/60"
                  style={{
                    width: `${(monthly.upfrontCashRequired / renterPortfolioTotal) * 100}%`,
                  }}
                />
                <div
                  title={`Monthly Cashflow Savings Added: ${formatCurrency(renterMonthlyAdded)}`}
                  className="h-full bg-slate-400 border-r border-white/60"
                  style={{
                    width: `${(renterMonthlyAdded / renterPortfolioTotal) * 100}%`,
                  }}
                />
                <div
                  title={`Compounding Investment Interest: ${formatCurrency(activePoint.renterInvestmentGains)}`}
                  className="h-full bg-amber-600"
                  style={{
                    width: `${(activePoint.renterInvestmentGains / renterPortfolioTotal) * 100}%`,
                  }}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-800" aria-hidden="true" />
                Upfront Cash {formatCurrency(monthly.upfrontCashRequired)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-400" aria-hidden="true" />
                Monthly Savings Added {formatCurrency(renterMonthlyAdded)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-600" aria-hidden="true" />
                Compounding Interest {formatCurrency(activePoint.renterInvestmentGains)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Footer Legend & Spread Readout */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-3 border-t border-slate-100 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-teal-700 inline-block" aria-hidden="true" />
            Cumulative Home Appreciation
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-amber-600 inline-block" aria-hidden="true" />
            Compounding Portfolio Interest
          </span>
        </div>
        <div className="tabular-nums">
          At Year {activePoint.year}:{' '}
          <span
            className={`font-mono font-semibold ${
              appreciationLeads ? 'text-teal-700' : 'text-amber-700'
            }`}
          >
            {appreciationLeads ? 'Appreciation leads' : 'Portfolio interest leads'} by{' '}
            {formatCurrency(gainDelta)}
          </span>
        </div>
      </div>
    </section>
  );
}
